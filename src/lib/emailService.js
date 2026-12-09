import { isSupabaseConfigured } from './supabase';

/**
 * Reusable helper to send an email via the `send-support-email` Supabase Edge Function.
 * Can be imported and called from any module in the dashboard.
 *
 * @param {Object} params
 * @param {string} params.to - Recipient email address
 * @param {string} [params.subject] - Email subject
 * @param {string} params.message - Plain text / body message
 * @param {string} [params.customerName] - Recipient name for greeting
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export const sendSupportEmail = async ({ to, subject, message, customerName }) => {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

  if (!isSupabaseConfigured || !supabaseUrl) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!to || !message) {
    return { ok: false, error: 'Recipient email and message are required.' };
  }

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/send-support-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(supabaseAnonKey ? { apikey: supabaseAnonKey } : {}),
      },
      body: JSON.stringify({ to, subject, message, customerName }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.error) {
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unexpected error sending email.' };
  }
};
