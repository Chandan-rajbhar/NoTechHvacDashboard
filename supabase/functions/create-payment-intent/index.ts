import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getStripeClient, getSupabaseAdmin } from '../_shared/stripeSync.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      reservationId,
      customerId = null,
      paymentType = 'Deposit',
      channel = 'app',
      payerName = '',
      payerEmail = '',
    } = body || {};

    if (!reservationId) {
      return jsonResponse({ error: 'reservationId is required to initiate payment.' }, 400);
    }

    const admin = getSupabaseAdmin();
    const stripe = getStripeClient();

    const { data: resRow, error: resErr } = await admin
      .from('reservations')
      .select('id, customer_id, customer_name, customer_email, deposit_amount, deposit_paid, total_amount, fee_status')
      .eq('id', reservationId)
      .maybeSingle();

    if (resErr || !resRow) {
      return jsonResponse({ error: 'Reservation record not found.' }, 404);
    }

    const normalizedType = /balance/i.test(String(paymentType)) ? 'Balance' : 'Deposit';
    let amountDollars = 200;

    if (normalizedType === 'Balance') {
      const total = Number(resRow.total_amount || 0);
      const deposit = Number(resRow.deposit_paid || 0);
      amountDollars = Math.max(0, Number((total - deposit).toFixed(2)));
      if (amountDollars <= 0) {
        return jsonResponse({ error: 'No remaining balance is due for this reservation.' }, 400);
      }
    } else {
      amountDollars = Number(resRow.deposit_amount || 200) || 200;
    }

    const amountCents = Math.round(amountDollars * 100);
    const resolvedCustomerId = customerId || resRow.customer_id || null;
    const resolvedPayerName = String(payerName || resRow.customer_name || 'Customer').trim();
    const resolvedEmail = String(payerEmail || resRow.customer_email || '').trim();
    const resolvedChannel = String(channel || 'app').toLowerCase() === 'website' ? 'website' : 'app';

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: 'usd',
      payment_method_types: ['card'],
      ...(resolvedEmail ? { receipt_email: resolvedEmail } : {}),
      description: `No-Tech HVAC ${normalizedType} — Reservation #${String(reservationId).slice(0, 8).toUpperCase()}`,
      metadata: {
        reservation_id: String(reservationId),
        ...(resolvedCustomerId ? { customer_id: String(resolvedCustomerId) } : {}),
        payment_type: normalizedType,
        channel: resolvedChannel,
        payer_name: resolvedPayerName,
        ...(resolvedEmail ? { payer_email: resolvedEmail } : {}),
      },
    });

    const nowIso = new Date().toISOString();
    const shortCode = paymentIntent.id.slice(-6).toUpperCase();
    const formattedTxnRef = `NT-TXN-${new Date().getFullYear()}-${shortCode}`;
    await admin.from('payments').upsert(
      {
        reservation_id: reservationId,
        customer_id: resolvedCustomerId,
        payer_name: resolvedPayerName,
        amount: amountDollars,
        currency: 'USD',
        payment_type: normalizedType,
        payment_method: 'Credit Card',
        transaction_ref: paymentIntent.id,
        transaction_reference: formattedTxnRef,
        transaction_id: formattedTxnRef,
        status: 'Pending',
        gateway_response: {
          gateway: 'stripe',
          channel: resolvedChannel,
          payment_intent_id: paymentIntent.id,
        },
        updated_at: nowIso,
      },
      { onConflict: 'transaction_ref' }
    );

    return jsonResponse({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: amountDollars,
      currency: 'USD',
      paymentType: normalizedType,
      channel: resolvedChannel,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error)?.message || 'Unable to create Stripe PaymentIntent.' }, 500);
  }
});
