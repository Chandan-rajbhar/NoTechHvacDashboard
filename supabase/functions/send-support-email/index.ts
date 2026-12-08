import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import nodemailer from 'npm:nodemailer@6.9.13';

// Temporary inline SMTP credentials (replace with your actual SMTP details, or use Deno.env.get(...) in production)
const SMTP_CONFIG = {
  host: 'smtp.gmail.com',
  port: 465,
  secure: true, // true for 465, false for 587
  user: 'your-support-email@gmail.com',
  pass: 'your-app-password',
  from: '"No-Tech HVAC Support" <your-support-email@gmail.com>',
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
