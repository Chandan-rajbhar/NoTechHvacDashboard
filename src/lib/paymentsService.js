import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Normalizes DB payment statuses ('Confirmed', 'Completed', 'Paid', etc.) into UI status labels.
 */
export const normalizePaymentStatus = (rawStatus) => {
  const s = String(rawStatus || '').trim();
  const lower = s.toLowerCase();
  if (lower === 'confirmed' || lower === 'completed' || lower === 'paid' || lower === 'succeeded') {
    return 'Paid';
  }
  if (lower === 'failed' || lower === 'declined' || lower === 'canceled' || lower === 'cancelled') {
    return 'Failed';
  }
  if (lower === 'refunded' || lower === 'partially_refunded') {
    return 'Refunded';
  }
  if (lower === 'pending' || lower === 'processing') {
    return 'Pending';
  }
  return s || 'Pending';
};

/**
 * Formats an ISO timestamp for compact admin tables and detail panels.
 */
export const formatPaymentTimestamp = (value) => {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

/**
 * Formats numeric currency amounts safely ($X,XXX.XX).
 */
export const formatPaymentMoney = (value) =>
  `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * Maps a row from public.payments (plus optional joined reservation) to UI shape.
 */
export const mapDbPaymentToUi = (row, reservationById = new Map()) => {
  const linkedRes = row?.reservation || reservationById.get(row?.reservation_id) || null;
  const gw = row?.gateway_response && typeof row.gateway_response === 'object' ? row.gateway_response : null;

  const brand = gw?.brand ? `${String(gw.brand).charAt(0).toUpperCase()}${String(gw.brand).slice(1)}` : '';
  const last4 = gw?.last4 ? `•••• ${gw.last4}` : '';
  const derivedMethod = brand && last4 ? `${brand} ${last4}` : row?.payment_method || (last4 ? `Card ${last4}` : 'Credit Card');

  const stripeRef =
    gw?.payment_intent_id ||
    gw?.checkout_session_id ||
    gw?.charge_id ||
    row?.transaction_id ||
    row?.transaction_reference ||
    row?.transaction_ref ||
    '—';

  const rawType = String(row?.payment_type || '').trim();
  const txRefRaw = String(row?.transaction_ref || row?.transaction_reference || row?.transaction_id || '').trim();
  let paymentType = 'Deposit';
  if (/balance|final|remaining/i.test(rawType) || /^NT-BAL-/i.test(txRefRaw)) {
    paymentType = 'Balance';
  } else if (/maint|swap|service|repair/i.test(rawType)) {
    paymentType = 'Maintenance';
  } else if (rawType) {
    paymentType = rawType;
  }

  const originHint = String(gw?.channel || gw?.source || gw?.origin || '').trim();
  const gatewayHint = String(gw?.gateway || '').trim();
  let origin = 'App';
  if (/website|web/i.test(originHint)) {
    origin = 'Website';
  } else if (/mobile|app/i.test(originHint)) {
    origin = 'App';
  } else if (/admin|dashboard/i.test(originHint)) {
    origin = 'Admin';
  } else if (/stripe/i.test(originHint) || /stripe/i.test(gatewayHint) || /^(pi|cs|ch)_/i.test(stripeRef)) {
    origin = 'Stripe';
  }

  const transactionCode =
    row?.transaction_id ||
    row?.transaction_reference ||
    row?.receipt_number ||
    row?.transaction_ref ||
    (row?.id ? `TX-${String(row.id).slice(0, 8).toUpperCase()}` : 'TXN');

  const timestampRaw = row?.paid_at || row?.payment_date || row?.created_at || '';

  return {
    id: row?.id,
    transactionCode,
    receiptNumber: row?.receipt_number || '',
    receiptUrl: gw?.receipt_url || '',
    stripeRef,
    date: formatPaymentTimestamp(timestampRaw),
    rawDate: timestampRaw,
    createdAt: row?.created_at ? formatPaymentTimestamp(row.created_at) : '',
    paidAt: row?.paid_at ? formatPaymentTimestamp(row.paid_at) : '',
    refundedAt: row?.refunded_at ? formatPaymentTimestamp(row.refunded_at) : '',
    customer: linkedRes?.customer_name || row?.payer_name || 'Customer',
    customerEmail: linkedRes?.customer_email || '',
    customerId: linkedRes?.customer_id || row?.customer_id || null,
    reservationId: row?.reservation_id || linkedRes?.id || null,
    reservationCode:
      linkedRes?.reservation_code ||
      linkedRes?.reservation_code ||
      (row?.reservation_id ? `NT-RES-${String(row.reservation_id).replace(/-/g, '').slice(0, 6).toUpperCase()}` : ''),
    batch: linkedRes?.batch_code || linkedRes?.batch_number || '—',
    amount: Number(row?.amount || 0),
    currency: String(row?.currency || 'USD').toUpperCase(),
    paymentType,
    origin,
    method: derivedMethod,
    status: normalizePaymentStatus(row?.status),
    rawStatus: row?.status || 'Pending',
    failureReason: row?.failure_reason || gw?.decline_code || '',
    gateway: gw?.gateway || '',
    gatewayResponse: gw,
    note: row?.failure_reason || (gw?.authCode ? `Auth Code: ${gw.authCode}` : ''),
  };
};

/**
 * Fetches all payments from public.payments enriched with linked reservation details.
 */
export async function fetchAllPayments() {
  if (!isSupabaseConfigured || !supabase) return [];

  // Attempt embedded reservation join first; fall back cleanly if FK isn't present in schema cache
  const { data, error } = await supabase
    .from('payments')
    .select('*, reservation:reservations(id, reservation_code, batch_code, batch_number, customer_id, customer_name, customer_email, fee_status, created_at)')
    .order('created_at', { ascending: false });

  if (!error && Array.isArray(data)) {
    return data.map((row) => mapDbPaymentToUi(row));
  }

  const { data: rawRows, error: rawErr } = await supabase
    .from('payments')
    .select('*')
    .order('created_at', { ascending: false });

  if (rawErr || !Array.isArray(rawRows)) return [];

  const reservationIds = Array.from(
    new Set(rawRows.map((r) => r.reservation_id).filter(Boolean))
  );
  const resMap = new Map();
  if (reservationIds.length > 0) {
    const { data: resRows } = await supabase
      .from('reservations')
      .select('id, reservation_code, batch_code, batch_number, customer_id, customer_name, customer_email, fee_status, created_at')
      .in('id', reservationIds);
    (resRows || []).forEach((r) => resMap.set(r.id, r));
  }

  return rawRows.map((row) => mapDbPaymentToUi(row, resMap));
}

/**
 * Fetches all payment records linked to a single reservation UUID.
 */
export async function fetchPaymentsForReservation(reservationId) {
  if (!reservationId || !isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('reservation_id', reservationId)
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) return [];
  return data.map((row) => mapDbPaymentToUi(row));
}

/**
 * Fetches all payment records matching any customer ID / user ID or reservation IDs.
 */
export async function fetchPaymentsForCustomer({ customerIds = [], reservationIds = [] } = {}) {
  if (!isSupabaseConfigured || !supabase) return [];
  const cleanCustomerIds = Array.from(new Set((customerIds || []).filter(Boolean)));
  const cleanReservationIds = Array.from(new Set((reservationIds || []).filter(Boolean)));
  if (cleanCustomerIds.length === 0 && cleanReservationIds.length === 0) return [];

  const collected = new Map();
  const collectRows = (rows) => {
    (rows || []).forEach((row) => {
      if (row?.id && !collected.has(row.id)) {
        collected.set(row.id, row);
      }
    });
  };

  if (cleanReservationIds.length > 0) {
    const { data } = await supabase
      .from('payments')
      .select('*')
      .in('reservation_id', cleanReservationIds)
      .order('created_at', { ascending: false });
    collectRows(data);
  }

  if (cleanCustomerIds.length > 0) {
    const { data } = await supabase
      .from('payments')
      .select('*')
      .in('customer_id', cleanCustomerIds)
      .order('created_at', { ascending: false });
    collectRows(data);
  }

  return Array.from(collected.values())
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .map((row) => mapDbPaymentToUi(row));
}

/**
 * Updates a payment record in public.payments with status-constraint fallback ('Paid'/'Confirmed'/'Completed').
 */
export async function updatePaymentInSupabase(paymentId, { amount, status, method, stripeRef }) {
  if (!paymentId || !isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const basePayload = {
    ...(amount !== undefined ? { amount: Number(amount) || 0 } : {}),
    ...(method !== undefined ? { payment_method: method } : {}),
    ...(stripeRef !== undefined ? { transaction_reference: stripeRef || null } : {}),
  };

  const candidates =
    status === 'Paid'
      ? ['Confirmed', 'Paid', 'Completed']
      : [status];

  let lastError = null;
  for (const statusValue of candidates) {
    const payload = {
      ...basePayload,
      ...(statusValue ? { status: statusValue } : {}),
    };

    const { data, error } = await supabase
      .from('payments')
      .update(payload)
      .eq('id', paymentId)
      .select('*')
      .maybeSingle();

    if (!error) return data;
    lastError = error;

    // Strip transaction_reference if column does not exist on older schema
    if (/transaction_reference/i.test(error.message || '') && 'transaction_reference' in payload) {
      const { transaction_reference: _ignored, ...fallbackPayload } = payload;
      const retry = await supabase
        .from('payments')
        .update({ ...fallbackPayload, transaction_ref: stripeRef || undefined })
        .eq('id', paymentId)
        .select('*')
        .maybeSingle();
      if (!retry.error) return retry.data;
      lastError = retry.error;
    }

    if (!/payments_status_check/i.test(error.message || '')) {
      break;
    }
  }

  throw lastError || new Error('Failed to update payment record.');
}

/**
 * Deletes a payment record from public.payments.
 */
export async function deletePaymentInSupabase(paymentId) {
  if (!paymentId || !isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await supabase.from('payments').delete().eq('id', paymentId);
  if (error) throw error;
}

/**
 * Issues a Stripe refund via the `refund-payment` Edge Function when a Stripe PaymentIntent is linked,
 * or falls back cleanly to updating status in Supabase for legacy non-Stripe records.
 */
export async function refundPaymentViaStripe(paymentRow) {
  if (!paymentRow?.id || !isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.');
  }

  const piId =
    paymentRow?.gatewayResponse?.payment_intent_id ||
    (String(paymentRow?.stripeRef || '').startsWith('pi_') ? paymentRow.stripeRef : null);

  if (piId && String(piId).startsWith('pi_')) {
    const { data, error } = await supabase.functions.invoke('refund-payment', {
      body: { paymentId: paymentRow.id },
    });
    if (error) {
      throw new Error(error.message || 'Stripe refund Edge Function failed.');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return data;
  }

  const updated = await updatePaymentInSupabase(paymentRow.id, { status: 'Refunded' });
  return { refunded: true, stripeRefundId: null, payment: updated };
}
