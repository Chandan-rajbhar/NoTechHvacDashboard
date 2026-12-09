import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import nodemailer from 'npm:nodemailer@6.9.13';

// Read SMTP credentials from Supabase Secrets, with fallback to configured defaults
const getSmtpConfig = () => {
  const host = Deno.env.get('SMTP_HOST') || 'smtp.gmail.com';
  const port = Number(Deno.env.get('SMTP_PORT') || 587);
  const secureEnv = Deno.env.get('SMTP_SECURE');
  const secure = secureEnv !== undefined ? secureEnv === 'true' : port === 465;
  const user = Deno.env.get('SMTP_USER') || 'highlandergoldsilver@gmail.com';
  const pass = Deno.env.get('SMTP_PASS') || 'ulcbcknqxtivddqd';
  const fromEmail = Deno.env.get('FROM_EMAIL') || Deno.env.get('SMTP_FROM') || 'highlandergoldsilver@gmail.com';
  const from = `"No-Tech HVAC Support" <${fromEmail}>`;
  return { host, port, secure, user, pass, from };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { to, subject, message, customerName } = await req.json();

    if (!to || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, message' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const SMTP_CONFIG = getSmtpConfig();
    if (!SMTP_CONFIG.user || !SMTP_CONFIG.pass) {
      return new Response(
        JSON.stringify({ error: 'SMTP_USER or SMTP_PASS secret is not configured in Supabase.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const transporter = nodemailer.createTransport({
      host: SMTP_CONFIG.host,
      port: SMTP_CONFIG.port,
      secure: SMTP_CONFIG.secure,
      auth: {
        user: SMTP_CONFIG.user,
        pass: SMTP_CONFIG.pass,
      },
    });

    await transporter.sendMail({
      from: SMTP_CONFIG.from,
      to,
      subject: subject || 'No-Tech HVAC Support Reply',
      text: message,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #121417;">
          <p>Hello ${customerName || 'there'},</p>
          <p>${message.replace(/\n/g, '<br/>')}</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #64748b;">No-Tech HVAC Support Team</p>
        </div>
      `,
    });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Failed to send email' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
