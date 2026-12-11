import Stripe from 'npm:stripe@14.25.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

export function getStripeClient() {
  const secretKey = Deno.env.get('STRIPE_SECRET_KEY')?.trim();
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY secret is not configured in Supabase.');
  }
  return new Stripe(secretKey, {
    apiVersion: '2024-06-20',
    httpClient: Stripe.createFetchHttpClient(),
  });
}

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL')?.trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function updateOrInsertPaymentRow(admin: ReturnType<typeof getSupabaseAdmin>, matchRef: string, payload: Record<string, unknown>) {
  const { data: existing } = await admin
    .from('payments')
    .select('id')
    .eq('transaction_ref', matchRef)
    .maybeSingle();

  const statusCandidates =
    payload.status === 'Paid'
      ? ['Paid', 'Confirmed', 'Completed']
      : [payload.status];

  let lastError: Error | null = null;

  for (const statusVal of statusCandidates) {
    const attemptPayload = { ...payload, status: statusVal };

    if (existing?.id) {
      const { data, error } = await admin
        .from('payments')
        .update(attemptPayload)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (!error) return data;
      lastError = new Error(error.message);
      if (!/payments_status_check/i.test(error.message || '')) break;
    } else {
      const { data, error } = await admin
        .from('payments')
        .insert({ ...attemptPayload, transaction_ref: matchRef })
        .select('*')
        .single();
      if (!error) return data;
      lastError = new Error(error.message);
      if (!/payments_status_check/i.test(error.message || '')) break;
    }
  }

  if (lastError) throw lastError;
  return null;
}

export async function syncPaymentIntentToDatabase(
  admin: ReturnType<typeof getSupabaseAdmin>,
  paymentIntent: Stripe.PaymentIntent,
  statusOverride?: 'Paid' | 'Failed' | 'Refunded' | 'Pending'
) {
  const md = paymentIntent.metadata || {};
  const reservationId = md.reservation_id || null;
  const customerId = md.customer_id || null;
  const paymentType = md.payment_type || 'Deposit';
  const channel = md.channel || 'app';
  const payerName = md.payer_name || 'Customer';

  const charge =
    paymentIntent.latest_charge && typeof paymentIntent.latest_charge === 'object'
      ? (paymentIntent.latest_charge as Stripe.Charge)
      : null;

  const cardDetails = charge?.payment_method_details?.card || null;
  const brandRaw = cardDetails?.brand || '';
  const brand = brandRaw ? brandRaw.charAt(0).toUpperCase() + brandRaw.slice(1) : '';
  const last4 = cardDetails?.last4 || '';
  const derivedMethod = brand && last4 ? `${brand} •••• ${last4}` : 'Credit Card';

  const amountDollars = Number(((paymentIntent.amount_received || paymentIntent.amount || 0) / 100).toFixed(2));
  const currency = String(paymentIntent.currency || 'usd').toUpperCase();
  const nowIso = new Date().toISOString();

  const isSucceeded = statusOverride ? statusOverride === 'Paid' : paymentIntent.status === 'succeeded';
  const isFailed =
    statusOverride === 'Failed' ||
    (!isSucceeded && Boolean(paymentIntent.last_payment_error));

  const resolvedStatus = isSucceeded
    ? 'Paid'
    : isFailed
    ? 'Failed'
    : statusOverride || 'Pending';

  const failureReason = isFailed
    ? paymentIntent.last_payment_error?.message || 'Payment declined or incomplete.'
    : null;

  const year = new Date().getFullYear();
  const shortCode = paymentIntent.id.slice(-6).toUpperCase();
  const formattedTxnRef = `NT-TXN-${year}-${shortCode}`;
  const receiptNumber = `NT-REC-${year}-${shortCode}`;

  const gatewayResponse = {
    gateway: 'stripe',
    channel,
    payment_intent_id: paymentIntent.id,
    charge_id: charge?.id || (typeof paymentIntent.latest_charge === 'string' ? paymentIntent.latest_charge : null),
    brand: brand || null,
    last4: last4 || null,
    receipt_url: charge?.receipt_url || null,
    decline_code: paymentIntent.last_payment_error?.decline_code || null,
  };

  const paymentPayload: Record<string, unknown> = {
    reservation_id: reservationId,
    customer_id: customerId,
    payer_name: payerName,
    amount: amountDollars,
    currency,
    payment_type: paymentType,
    payment_method: derivedMethod,
    transaction_reference: formattedTxnRef,
    transaction_id: formattedTxnRef,
    receipt_number: isSucceeded ? receiptNumber : null,
    status: resolvedStatus,
    failure_reason: failureReason,
    gateway_response: gatewayResponse,
    updated_at: nowIso,
    ...(isSucceeded ? { paid_at: nowIso, payment_date: nowIso } : {}),
  };

  const savedPayment = await updateOrInsertPaymentRow(admin, paymentIntent.id, paymentPayload);

  let updatedReservation = null;
  if (isSucceeded && reservationId) {
    const { data: resRow } = await admin
      .from('reservations')
      .select('id, status, deposit_paid, total_amount, fee_status')
      .eq('id', reservationId)
      .maybeSingle();

    if (resRow) {
      const isBalance = /balance/i.test(paymentType);
      const existingTotal = Number(resRow.total_amount || 0);
      const nextDepositPaid = isBalance
        ? Math.max(existingTotal, Number(resRow.deposit_paid || 0) + amountDollars)
        : amountDollars;

      const coreUpdate: Record<string, unknown> = {
        fee_status: 'Paid',
        deposit_paid: nextDepositPaid,
        updated_at: nowIso,
        ...(!isBalance && (resRow.status === 'Pending Deposit' || resRow.status === 'Pending')
          ? { status: 'In Production' }
          : {}),
      };

      const extendedUpdate: Record<string, unknown> = {
        ...coreUpdate,
        payment_status: 'Paid',
        ...(!isBalance ? { deposit_amount: amountDollars, queue_status: 'Confirmed' } : {}),
      };

      let { data: updated, error: resUpdErr } = await admin
        .from('reservations')
        .update(extendedUpdate)
        .eq('id', reservationId)
        .select('*')
        .maybeSingle();

      if (resUpdErr) {
        ({ data: updated } = await admin
          .from('reservations')
          .update(coreUpdate)
          .eq('id', reservationId)
          .select('*')
          .maybeSingle());
      }

      updatedReservation = updated;
    }
  }

  return {
    payment: savedPayment,
    reservation: updatedReservation,
    receiptNumber: isSucceeded ? receiptNumber : null,
    paidAt: isSucceeded ? nowIso : null,
  };
}
