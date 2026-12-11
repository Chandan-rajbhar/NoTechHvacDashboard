import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getStripeClient, getSupabaseAdmin, syncPaymentIntentToDatabase } from '../_shared/stripeSync.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { paymentIntentId } = await req.json();
    if (!paymentIntentId) {
      return jsonResponse({ error: 'paymentIntentId is required.' }, 400);
    }

    const stripe = getStripeClient();
    const admin = getSupabaseAdmin();

    const paymentIntent = await stripe.paymentIntents.retrieve(String(paymentIntentId), {
      expand: ['latest_charge'],
    });

    const syncResult = await syncPaymentIntentToDatabase(admin, paymentIntent);

    return jsonResponse({
      verified: paymentIntent.status === 'succeeded',
      stripeStatus: paymentIntent.status,
      paymentIntentId: paymentIntent.id,
      payment: syncResult.payment,
      reservation: syncResult.reservation,
      receiptNumber: syncResult.receiptNumber,
      paidAt: syncResult.paidAt,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error)?.message || 'Failed to verify Stripe payment.' }, 500);
  }
});
