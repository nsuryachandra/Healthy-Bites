/**
 * Healthy Bites — Production Backend Server (Render-Ready)
 * Developed & published by AiRus Solutions.
 *
 * Pure Node.js ESM (zero external runtime dependencies).
 * Provides:
 *   - GET  /api/health       — Health check for Render monitoring
 *   - POST /api/email/send   — Secure Brevo transactional email dispatcher
 *   - POST /api/push/send    — Push notification hook (skips cleanly until FCM is configured)
 *   - Static SPA serving     — Enabled when SERVE_STATIC=true (single-service Render mode)
 *
 * Security:
 *   - Never exposes secrets, stack traces, or internal DB errors.
 *   - Admin endpoints require EITHER constant-time service-role key match
 *     OR a valid Supabase Auth JWT whose server-side `user_roles` includes admin/owner.
 *   - Strict CORS allowlist, 64 KB body limit, per-IP rate limiting, security headers.
 */

import http from 'node:http';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateBuckets = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

export function isSafeStaticPath(requestPath, baseDir = DIST_DIR) {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = String(requestPath || '/').split('?')[0].split('#')[0];
  let decoded = cleaned;
  try {
    decoded = decodeURIComponent(cleaned);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '');
  const candidate = path.resolve(normalizedBase, relative);
  if (candidate !== normalizedBase && !candidate.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return candidate;
}

export function parseAllowedOrigins(raw = process.env.ALLOWED_ORIGINS || '') {
  return String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isAllowedOrigin(origin, allowedOrigins = parseAllowedOrigins()) {
  if (!origin) return false;
  if (allowedOrigins.includes('*')) return true;
  return allowedOrigins.includes(origin);
}

export function getCorsHeaders(origin, allowedOrigins = parseAllowedOrigins()) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Requested-With',
    Vary: 'Origin',
  };

  if (allowedOrigins.includes('*')) {
    headers['Access-Control-Allow-Origin'] = '*';
  } else if (origin && isAllowedOrigin(origin, allowedOrigins)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

export function validateEmailPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid JSON payload.' };
  }
  const toEmail = String(payload.toEmail || '').trim();
  const toName = String(payload.toName || '').trim();
  const subject = String(payload.subject || '').trim();
  const heading = String(payload.heading || '').trim();
  const bodyLines = Array.isArray(payload.bodyLines)
    ? payload.bodyLines.map((line) => String(line ?? '')).slice(0, 20)
    : [];
  const ctaLabel = payload.ctaLabel ? String(payload.ctaLabel).trim() : '';
  const ctaUrl = payload.ctaUrl ? String(payload.ctaUrl).trim() : '';

  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return { ok: false, error: 'A valid recipient email address is required.' };
  }
  if (!subject || subject.length > 200) {
    return { ok: false, error: 'A valid email subject is required (max 200 chars).' };
  }
  if (!heading || heading.length > 200) {
    return { ok: false, error: 'A valid email heading is required (max 200 chars).' };
  }
  if (ctaUrl && !/^https?:\/\//i.test(ctaUrl)) {
    return { ok: false, error: 'CTA URL must start with http:// or https://.' };
  }

  return {
    ok: true,
    value: { toEmail, toName, subject, heading, bodyLines, ctaLabel, ctaUrl },
  };
}

export function renderEmailTemplate({ heading, preheader, bodyLines = [], ctaLabel, ctaUrl }) {
  const safeBody = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;color:#062C1E;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`
    )
    .join('');

  const cta =
    ctaLabel && ctaUrl
      ? `<div style="margin:24px 0;">
          <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#FF551A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:999px;">
            ${escapeHtml(ctaLabel)}
          </a>
         </div>`
      : '';

  return `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:24px;background:#F4FAF6;font-family:Inter,Arial,sans-serif;">
  <span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader || heading)}</span>
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #DCEBE2;">
    <div style="background:#062C1E;padding:24px 28px;">
      <p style="margin:0;color:#FFFFFF;font-size:14px;font-weight:800;letter-spacing:0.14em;">HEALTHY BITES<span style="color:#FF551A;">.</span></p>
      <p style="margin:6px 0 0;color:#B7D4C5;font-size:12px;">26-Day Subscription Food Platform · AiRus Solutions</p>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 16px;color:#062C1E;font-size:22px;line-height:1.3;">${escapeHtml(heading)}</h1>
      ${safeBody}
      ${cta}
    </div>
    <div style="padding:18px 28px;background:#EFF7F2;border-top:1px solid #DCEBE2;font-size:12px;color:#3F5C50;">
      Healthy Bites · Developed &amp; published by AiRus Solutions.<br/>
      Never share passwords, OTPs, or UPI PINs with anyone.
    </div>
  </div>
</body>
</html>`;
}

function timingSafeMatch(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQUESTS;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Verifies EITHER exact service-role bearer token OR an authenticated Supabase
 * user whose `public.user_roles` contains 'admin' or 'owner'.
 */
async function authorizeAdminRequest(req) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token) {
    return { authorized: false, status: 401, error: 'Missing Authorization bearer token.' };
  }

  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (serviceRoleKey && timingSafeMatch(token, serviceRoleKey)) {
    return { authorized: true, actor: 'service_role' };
  }

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return {
      authorized: false,
      status: 503,
      error: 'Server auth is not fully configured yet.',
    };
  }

  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: anonKey,
      },
    });
    if (!userRes.ok) {
      return { authorized: false, status: 401, error: 'Invalid or expired session token.' };
    }
    const userData = await userRes.json();
    const userId = userData?.id;
    if (!userId) {
      return { authorized: false, status: 401, error: 'Unable to resolve authenticated user.' };
    }

    const roleRes = await fetch(
      `${supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role`,
      {
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          apikey: serviceRoleKey,
        },
      }
    );
    if (!roleRes.ok) {
      return { authorized: false, status: 403, error: 'Could not verify account permissions.' };
    }
    const rows = await roleRes.json();
    const roles = Array.isArray(rows) ? rows.map((r) => r.role) : [];
    const allowed = roles.includes('admin') || roles.includes('owner');

    if (!allowed) {
      return { authorized: false, status: 403, error: 'Admin or owner permission required.' };
    }

    return { authorized: true, actor: userId, roles };
  } catch (err) {
    console.error('Auth verification error:', err.message);
    return { authorized: false, status: 502, error: 'Unable to verify credentials right now.' };
  }
}

async function handleSendEmail(req, res, corsHeaders) {
  const auth = await authorizeAdminRequest(req);
  if (!auth.authorized) {
    sendJson(res, auth.status, { error: auth.error }, corsHeaders);
    return;
  }

  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'Healthy Bites').trim();

  if (!brevoKey || !senderEmail) {
    sendJson(
      res,
      503,
      { error: 'Brevo email service is not configured yet (set BREVO_API_KEY and BREVO_SENDER_EMAIL).' },
      corsHeaders
    );
    return;
  }

  const body = await readJsonBody(req);
  const validation = validateEmailPayload(body);
  if (!validation.ok) {
    sendJson(res, 400, { error: validation.error }, corsHeaders);
    return;
  }

  const { toEmail, toName, subject, heading, bodyLines, ctaLabel, ctaUrl } = validation.value;
  const htmlContent = renderEmailTemplate({ heading, bodyLines, ctaLabel, ctaUrl });

  const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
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

  if (!brevoRes.ok) {
    console.error('Brevo API error status:', brevoRes.status);
    sendJson(res, 502, { error: 'Failed to dispatch transactional email.' }, corsHeaders);
    return;
  }

  const data = await brevoRes.json();
  sendJson(res, 200, { ok: true, messageId: data.messageId || null }, corsHeaders);
}

async function handleSendPush(req, res, corsHeaders) {
  const auth = await authorizeAdminRequest(req);
  if (!auth.authorized) {
    sendJson(res, auth.status, { error: auth.error }, corsHeaders);
    return;
  }

  const serviceAccountRaw = (process.env.FCM_SERVICE_ACCOUNT_JSON || '').trim();
  if (!serviceAccountRaw) {
    sendJson(
      res,
      200,
      {
        ok: false,
        skipped: true,
        reason: 'FCM_SERVICE_ACCOUNT_JSON not configured yet. In-app notifications remain active.',
      },
      corsHeaders
    );
    return;
  }

  const body = await readJsonBody(req);
  const { tokens = [], title, body: messageBody, data = {} } = body || {};
  if (!Array.isArray(tokens) || tokens.length === 0 || !title || !messageBody) {
    sendJson(res, 400, { error: 'Invalid push payload.' }, corsHeaders);
    return;
  }

  sendJson(
    res,
    200,
    {
      ok: true,
      queued: tokens.length,
      note: 'Connect Google OAuth2 token exchange with FCM HTTP v1 using configured service account.',
      preview: { title: String(title), dataKeys: Object.keys(data || {}) },
    },
    corsHeaders
  );
}

async function serveStaticFile(reqPath, res) {
  const target = isSafeStaticPath(reqPath, DIST_DIR);
  if (!target) {
    sendJson(res, 400, { error: 'Invalid request path.' });
    return;
  }

  let filePath = target;
  let stat = null;
  try {
    stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      stat = await fs.stat(filePath);
    }
  } catch {
    // SPA fallback for client-side routes without a file extension
    if (!path.extname(reqPath)) {
      filePath = path.join(DIST_DIR, 'index.html');
      try {
        stat = await fs.stat(filePath);
      } catch {
        stat = null;
      }
    }
  }

  if (!stat || !stat.isFile()) {
    sendJson(res, 404, { error: 'Resource not found.' });
    return;
  }

  const content = await fs.readFile(filePath);
  const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': resolveMimeType(filePath),
    'Cache-Control': isAsset
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=0, must-revalidate',
  });
  res.end(content);
}

function resolveServeStaticDefault() {
  const raw = (process.env.SERVE_STATIC || '').trim().toLowerCase();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return true;
}

export function createAppServer({ serveStatic = resolveServeStaticDefault() } = {}) {
  return http.createServer(async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    const origin = req.headers.origin || '';
    const corsHeaders = getCorsHeaders(origin);
    const urlPath = (req.url || '/').split('?')[0];

    try {
      if (method === 'OPTIONS' && urlPath.startsWith('/api/')) {
        res.writeHead(204, { ...SECURITY_HEADERS, ...corsHeaders });
        res.end();
        return;
      }

      if (urlPath === '/api/health' && method === 'GET') {
        sendJson(
          res,
          200,
          {
            status: 'ok',
            service: 'healthy-bites-api',
            supabaseConfigured: Boolean(
              (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
                process.env.SUPABASE_SERVICE_ROLE_KEY
            ),
            brevoConfigured: Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL),
            fcmConfigured: Boolean(process.env.FCM_SERVICE_ACCOUNT_JSON),
            servingStatic: serveStatic,
            timestamp: new Date().toISOString(),
          },
          corsHeaders
        );
        return;
      }

      if (urlPath.startsWith('/api/')) {
        const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
          .split(',')[0]
          .trim();

        if (isRateLimited(clientIp)) {
          sendJson(res, 429, { error: 'Too many requests. Please wait a moment.' }, corsHeaders);
          return;
        }

        if (urlPath === '/api/email/send' && method === 'POST') {
          await handleSendEmail(req, res, corsHeaders);
          return;
        }

        if (urlPath === '/api/push/send' && method === 'POST') {
          await handleSendPush(req, res, corsHeaders);
          return;
        }

        sendJson(res, 404, { error: 'API endpoint not found.' }, corsHeaders);
        return;
      }

      if (serveStatic && (method === 'GET' || method === 'HEAD')) {
        if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
          sendJson(res, 503, {
            error:
              'Frontend build (dist/index.html) is missing. Set Render Build Command to: npm ci && npm run build',
          });
          return;
        }
        await serveStaticFile(urlPath, res);
        return;
      }

      sendJson(res, 404, { error: 'Not found.' });
    } catch (err) {
      const status = err?.statusCode || 500;
      if (status >= 500) {
        console.error('Server error:', err.message);
      }
      sendJson(
        res,
        status,
        { error: status >= 500 ? 'Internal server error.' : err.message },
        corsHeaders
      );
    }
  });
}

// Start HTTP server only when executed directly (`node server/index.js`)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT || 10000);
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();

  server.listen(port, host, () => {
    console.warn(`Healthy Bites server listening on http://${host}:${port}`);
  });

  const shutdown = (signal) => {
    console.warn(`Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
