import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import Stripe from 'npm:stripe@14.25.0';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getStripeClient, getSupabaseAdmin, syncPaymentIntentToDatabase } from '../_shared/stripeSync.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const signature = req.headers.get('stripe-signature');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')?.trim();

  if (!signature || !webhookSecret) {
    return jsonResponse({ error: 'Missing Stripe webhook signature or STRIPE_WEBHOOK_SECRET.' }, 400);
  }

  try {
    const rawBody = await req.text();
    const stripe = getStripeClient();
    const admin = getSupabaseAdmin();

    const event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret
    );

    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object as Stripe.PaymentIntent;
      const expandedPi = await stripe.paymentIntents.retrieve(pi.id, { expand: ['latest_charge'] });
      await syncPaymentIntentToDatabase(admin, expandedPi, 'Paid');
    } else if (event.type === 'payment_intent.payment_failed') {
      const pi = event.data.object as Stripe.PaymentIntent;
      await syncPaymentIntentToDatabase(admin, pi, 'Failed');
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
      if (piId) {
        const nowIso = new Date().toISOString();
        await admin
          .from('payments')
          .update({
            status: 'Refunded',
            refunded_at: nowIso,
            updated_at: nowIso,
          })
          .eq('transaction_ref', piId);
      }
    }

    return jsonResponse({ received: true, type: event.type });
  } catch (err) {
    return jsonResponse({ error: (err as Error)?.message || 'Webhook processing error.' }, 400);
  }
});
