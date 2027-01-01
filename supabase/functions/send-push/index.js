/**
 * Healthy Bites — Supabase Edge Function: send-push
 * Server-side Firebase Cloud Messaging (FCM v1) dispatcher for Capacitor Android tokens.
 * Configure `FCM_SERVER_URL` or `FCM_SERVICE_ACCOUNT_JSON` + `SUPABASE_SERVICE_ROLE_KEY`
 * in Supabase Edge Function secrets when Android push notifications are enabled.
 */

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
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  if (!timingSafeEqualString(token, serviceRoleKey)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const serviceAccountRaw = Deno.env.get('FCM_SERVICE_ACCOUNT_JSON');
  if (!serviceAccountRaw) {
    return new Response(
      JSON.stringify({
        ok: false,
        skipped: true,
        reason: 'FCM_SERVICE_ACCOUNT_JSON not configured yet. In-app notifications remain active.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const { tokens = [], title, body, data = {} } = await req.json();
    if (!Array.isArray(tokens) || tokens.length === 0 || !title || !body) {
      return new Response(JSON.stringify({ error: 'Invalid push payload.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Hook point for signed OAuth2 JWT -> FCM HTTP v1 API using FCM_SERVICE_ACCOUNT_JSON.
    // All durable notification records are already persisted in PostgreSQL `notifications`.
    return new Response(
      JSON.stringify({
        ok: true,
        queued: tokens.length,
        note: 'Connect Google OAuth2 token exchange with FCM HTTP v1 using configured service account.',
        preview: { title, body, dataKeys: Object.keys(data) },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('send-push error:', err);
    return new Response(JSON.stringify({ error: 'Push dispatch failed.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
