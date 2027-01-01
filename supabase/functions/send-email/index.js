/**
 * Healthy Bites — Supabase Edge Function: send-email
 * Secure server-side Brevo Transactional Email API sender.
 * JavaScript only. Configure secrets in Supabase Dashboard > Edge Functions Secrets:
 *   - BREVO_API_KEY
 *   - BREVO_SENDER_EMAIL
 *   - BREVO_SENDER_NAME (default: Healthy Bites)
 *   - SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 */

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || '*').split(',');

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes('*')
    ? '*'
    : ALLOWED_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
}

function renderTemplate({ heading, preheader, bodyLines = [], ctaLabel, ctaUrl }) {
  const safeBody = bodyLines
    .map((line) => `<p style="margin:0 0 14px;color:#26332B;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`)
    .join('');

  const cta = ctaLabel && ctaUrl
    ? `<div style="margin:24px 0;">
        <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#234B37;color:#F8F7EF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:999px;">
          ${escapeHtml(ctaLabel)}
        </a>
       </div>`
    : '';

  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:24px;background:#F8F7EF;font-family:Inter,Arial,sans-serif;">
  <span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader || heading)}</span>
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;border:1px solid #DDE5DA;overflow:hidden;">
    <div style="background:#234B37;padding:24px 28px;">
      <p style="margin:0;color:#D7ED8A;font-size:13px;font-weight:800;letter-spacing:0.16em;">HEALTHY BITES</p>
      <p style="margin:6px 0 0;color:#B7C7B5;font-size:12px;">26-Day Healthy Food Subscriptions · AiRus Solutions</p>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 16px;color:#234B37;font-size:22px;line-height:1.3;">${escapeHtml(heading)}</h1>
      ${safeBody}
      ${cta}
    </div>
    <div style="padding:18px 28px;background:#F1F0E6;border-top:1px solid #DDE5DA;font-size:12px;color:#5C685F;">
      Healthy Bites · Developed &amp; published by AiRus Solutions.<br/>
      Never share passwords, OTPs, or UPI PINs with anyone.
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timingSafeEqualString(a, b) {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i += 1) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(origin) });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
    });
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : '';
    const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
    if (!timingSafeEqualString(token, serviceRoleKey)) {
      return new Response(JSON.stringify({ error: 'Unauthorized: server-side invocation required.' }), {
        status: 401,
        headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
      });
    }

    const brevoKey = Deno.env.get('BREVO_API_KEY');
    const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL');
    const senderName = Deno.env.get('BREVO_SENDER_NAME') || 'Healthy Bites';

    if (!brevoKey || !senderEmail) {
      return new Response(JSON.stringify({ error: 'Brevo secrets are not configured.' }), {
        status: 500,
        headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
      });
    }

    const payload = await req.json();
    const { toEmail, toName, subject, heading, bodyLines, ctaLabel, ctaUrl } = payload || {};
    if (!toEmail || !subject || !heading) {
      return new Response(JSON.stringify({ error: 'Missing required email fields.' }), {
        status: 400,
        headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
      });
    }

    const htmlContent = renderTemplate({ heading, bodyLines, ctaLabel, ctaUrl });

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: toEmail, name: toName || toEmail }],
        subject,
        htmlContent,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('Brevo API error:', res.status, errText);
      return new Response(JSON.stringify({ error: 'Failed to dispatch transactional email.' }), {
        status: 502,
        headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
      });
    }

    const data = await res.json();
    return new Response(JSON.stringify({ ok: true, messageId: data.messageId || null }), {
      status: 200,
      headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('send-email error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error.' }), {
      status: 500,
      headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
    });
  }
});
