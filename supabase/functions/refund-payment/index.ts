import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getStripeClient, getSupabaseAdmin } from '../_shared/stripeSync.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse({ error: 'Unauthorized: missing session token.' }, 401);
    }

    const admin = getSupabaseAdmin();
    const { data: userRes, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !userRes?.user) {
      return jsonResponse({ error: 'Unauthorized: invalid session.' }, 401);
    }

    const { data: adminProfile } = await admin
      .from('users')
      .select('role')
      .eq('id', userRes.user.id)
      .maybeSingle();

    const role = String(adminProfile?.role || '');
    if (!['Super Admin', 'Admin', 'Operations Admin', 'Manager', 'Finance Admin'].includes(role)) {
      return jsonResponse({ error: 'Forbidden: admin permissions required.' }, 403);
    }

    const { paymentId } = await req.json();
    if (!paymentId) {
      return jsonResponse({ error: 'paymentId is required.' }, 400);
    }

    const { data: payRow, error: payErr } = await admin
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle();

    if (payErr || !payRow) {
      return jsonResponse({ error: 'Payment record not found.' }, 404);
    }

    const gw = payRow.gateway_response && typeof payRow.gateway_response === 'object' ? payRow.gateway_response : {};
    const piId =
      gw.payment_intent_id ||
      (String(payRow.transaction_reference || '').startsWith('pi_') ? payRow.transaction_reference : null) ||
      (String(payRow.transaction_ref || '').startsWith('pi_') ? payRow.transaction_ref : null);

    let stripeRefundId: string | null = null;
    if (piId && String(piId).startsWith('pi_')) {
      const stripe = getStripeClient();
      const refund = await stripe.refunds.create({ payment_intent: String(piId) });
      stripeRefundId = refund.id;
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateErr } = await admin
      .from('payments')
      .update({
        status: 'Refunded',
        refunded_at: nowIso,
        updated_at: nowIso,
        gateway_response: {
          ...gw,
          ...(stripeRefundId ? { refund_id: stripeRefundId } : {}),
        },
      })
      .eq('id', paymentId)
      .select('*')
      .single();

    if (updateErr) {
      return jsonResponse({ error: updateErr.message || 'Failed to update payment status.' }, 500);
    }

    return jsonResponse({
      refunded: true,
      stripeRefundId,
      payment: updated,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error)?.message || 'Refund failed.' }, 500);
  }
});
