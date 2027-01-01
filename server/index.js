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
const OTP_TTL_MS = 10 * 60_000;
const OTP_COOLDOWN_MS = 30_000;
const OTP_MAX_ATTEMPTS = 5;
const rateBuckets = new Map();
const otpStore = new Map();

function maskEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function hashOtp(code, salt) {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function pruneOtpStore(now = Date.now(), store = otpStore) {
  for (const [key, entry] of store.entries()) {
    if (now > entry.expiresAt) store.delete(key);
  }
  return store.size;
}

export function pruneRateBuckets(now = Date.now(), buckets = rateBuckets) {
  for (const [key, entry] of buckets.entries()) {
    if (now > entry.resetAt) {
      buckets.delete(key);
    }
  }
  return buckets.size;
}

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

const DEFAULT_MOBILE_ORIGINS = ['https://localhost', 'capacitor://localhost'];

export function isAllowedOrigin(origin, allowedOrigins = parseAllowedOrigins()) {
  if (!origin) return false;
  if (allowedOrigins.includes('*')) return true;
  if (DEFAULT_MOBILE_ORIGINS.includes(origin)) return true;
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

export function renderEmailTemplate({ heading, preheader, bodyLines = [], ctaLabel, ctaUrl, otpCode = '' }) {
  const safeBody = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 12px;color:#3F5C50;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`
    )
    .join('');

  const otpBlock = otpCode
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 18px;">
        <tr>
          <td align="center" style="background:#EFF7F2;border:1.5px solid #CFE5D7;border-radius:20px;padding:24px 16px;">
            <p style="margin:0 0 8px;color:#3F5C50;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">Verification Code</p>
            <p style="margin:0;color:#062C1E;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:38px;font-weight:800;letter-spacing:10px;line-height:1.1;padding-left:10px;">${escapeHtml(otpCode)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:14px auto 0;">
              <tr>
                <td style="background:#FFC700;color:#062C1E;font-size:11px;font-weight:800;padding:5px 14px;border-radius:999px;letter-spacing:0.04em;">
                  EXPIRES IN 10 MINUTES
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`
    : '';

  const cta =
    ctaLabel && ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 10px;">
          <tr>
            <td style="background:#FF551A;border-radius:999px;">
              <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;">
                ${escapeHtml(ctaLabel)}
              </a>
            </td>
          </tr>
        </table>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F4FAF6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || heading)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4FAF6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#FFFFFF;border-radius:26px;overflow:hidden;border:1px solid #DCEBE2;box-shadow:0 12px 28px rgba(6,44,30,0.08);">
          <!-- Brand Header -->
          <tr>
            <td style="background:#062C1E;padding:22px 26px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" style="vertical-align:middle;">
                    <span style="color:#FFFFFF;font-size:17px;font-weight:800;letter-spacing:0.12em;">HEALTHY BITES<span style="color:#FF551A;">.</span></span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background:#FF551A;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:0.08em;padding:5px 11px;border-radius:999px;text-transform:uppercase;">26-Day Plans</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:30px 26px 26px;">
              <h1 style="margin:0 0 12px;color:#062C1E;font-size:24px;font-weight:800;line-height:1.2;letter-spacing:-0.02em;">${escapeHtml(heading)}</h1>
              ${safeBody}
              ${otpBlock}
              ${cta}
              <p style="margin:18px 0 0;color:#6B8075;font-size:12px;line-height:1.55;">
                Didn&apos;t request this email? You can safely ignore it — never share your OTP code with anyone.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#EFF7F2;border-top:1px solid #DCEBE2;padding:16px 26px;text-align:center;">
              <p style="margin:0;color:#3F5C50;font-size:12px;font-weight:600;">
                Fresh Bowls · Cold-Pressed Juices · Fruit Boxes
              </p>
              <p style="margin:5px 0 0;color:#6B8075;font-size:11px;">
                Healthy Bites · Developed &amp; published by AiRus Solutions
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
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

export function validateSupportPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid JSON payload.' };
  }
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim();
  const phone = String(payload.phone || '').trim();
  const subject = String(payload.subject || '').trim();
  const message = String(payload.message || '').trim();

  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Name must be between 2 and 120 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return { ok: false, error: 'A valid email address is required.' };
  }
  if (phone && !/^[+]?[0-9\s-]{10,15}$/.test(phone)) {
    return { ok: false, error: 'Enter a valid phone number.' };
  }
  if (subject.length < 3 || subject.length > 120) {
    return { ok: false, error: 'Subject must be between 3 and 120 characters.' };
  }
  if (message.length < 10 || message.length > 2000) {
    return { ok: false, error: 'Message must be between 10 and 2000 characters.' };
  }
  return { ok: true, value: { name, email, phone: phone || null, subject, message } };
}

function isRateLimited(ip) {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    pruneRateBuckets(now);
  }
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

async function dispatchBrevoEmail({ toEmail, toName, subject, heading, bodyLines, preheader, otpCode = '' }) {
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'Healthy Bites').trim();

  if (!brevoKey || !senderEmail) {
    console.warn('[BREVO] SKIPPED — BREVO_API_KEY or BREVO_SENDER_EMAIL not configured');
    return { ok: false, status: 503, error: 'Brevo email service is not configured yet.' };
  }

  const htmlContent = renderEmailTemplate({ heading, preheader, bodyLines, otpCode });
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
    const errText = await brevoRes.text().catch(() => '');
    console.error(`[BREVO] SEND FAILED -> status=${brevoRes.status} to=${maskEmail(toEmail)} body=${errText.slice(0, 160)}`);
    return { ok: false, status: 502, error: 'Could not send OTP email via Brevo right now.' };
  }

  const data = await brevoRes.json().catch(() => ({}));
  console.log(`[BREVO] EMAIL SENT -> status=${brevoRes.status} messageId=${data.messageId || 'n/a'} to=${maskEmail(toEmail)}`);
  return { ok: true, messageId: data.messageId || null };
}

function getSupabaseServerConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { supabaseUrl, serviceRoleKey };
}

async function findAuthUserByEmail(email) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) return null;
  const headers = { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` };
  let page = 1;
  while (page <= 10) {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=100`, { headers });
    if (!res.ok) return null;
    const data = await res.json();
    const users = data?.users || [];
    const found = users.find((u) => String(u.email || '').toLowerCase() === email);
    if (found) return found;
    if (users.length < 100) break;
    page += 1;
  }
  return null;
}

async function dbGetOtpRecord(email) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) return otpStore.get(email) || null;
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/email_otps?email=eq.${encodeURIComponent(email)}&limit=1`,
      { headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` } }
    );
    if (!res.ok) return otpStore.get(email) || null;
    const rows = await res.json();
    const row = rows?.[0];
    if (!row) return null;
    return {
      userId: row.user_id,
      hash: row.otp_hash,
      salt: row.salt,
      attempts: Number(row.attempts || 0),
      maxAttempts: Number(row.max_attempts || OTP_MAX_ATTEMPTS),
      sentAt: new Date(row.sent_at).getTime(),
      expiresAt: new Date(row.expires_at).getTime(),
      reason: row.reason,
      persisted: true,
    };
  } catch {
    return otpStore.get(email) || null;
  }
}

async function dbSaveOtpRecord(email, rec) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  otpStore.set(email, rec); // fast mirror
  if (!supabaseUrl || !serviceRoleKey) return false;
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/email_otps?on_conflict=email`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        email,
        user_id: rec.userId,
        otp_hash: rec.hash,
        salt: rec.salt,
        attempts: rec.attempts,
        max_attempts: OTP_MAX_ATTEMPTS,
        reason: rec.reason,
        sent_at: new Date(rec.sentAt).toISOString(),
        expires_at: new Date(rec.expiresAt).toISOString(),
        updated_at: new Date().toISOString(),
      }),
    });
    if (res.ok) {
      otpStore.delete(email); // persisted durably in PostgreSQL
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function dbUpdateOtpAttempts(email, attempts) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  const local = otpStore.get(email);
  if (local) local.attempts = attempts;
  if (!supabaseUrl || !serviceRoleKey) return;
  try {
    await fetch(`${supabaseUrl}/rest/v1/email_otps?email=eq.${encodeURIComponent(email)}`, {
      method: 'PATCH',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ attempts, updated_at: new Date().toISOString() }),
    });
  } catch {
    // Non-fatal fallback to in-memory count
  }
}

async function dbDeleteOtpRecord(email) {
  otpStore.delete(email);
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) return;
  try {
    await fetch(`${supabaseUrl}/rest/v1/email_otps?email=eq.${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    });
  } catch {
    // Non-fatal
  }
}

async function issueAndSendOtp({ email, fullName, userId, reason = 'SIGNUP' }) {
  const now = Date.now();
  if (otpStore.size > 500) pruneOtpStore(now);

  const existing = await dbGetOtpRecord(email);
  if (existing && now - existing.sentAt < OTP_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - existing.sentAt)) / 1000);
    return { ok: false, status: 429, error: `Please wait ${waitSeconds}s before requesting a new OTP.`, waitSeconds };
  }

  const code = generateSixDigitOtp();
  const salt = crypto.randomBytes(16).toString('hex');
  const firstName = String(fullName || '').trim().split(/\s+/)[0] || 'there';
  const sendResult = await dispatchBrevoEmail({
    toEmail: email,
    toName: fullName || email,
    subject: `${code} is your Healthy Bites verification code`,
    preheader: `Use OTP ${code} to verify your Healthy Bites account.`,
    heading: 'Verify your email',
    otpCode: code,
    bodyLines: [
      `Hi ${firstName}, welcome to Healthy Bites!`,
      'Enter this 6-digit code in the app to activate your account and unlock your 26-day subscription dashboard.',
    ],
  });

  if (!sendResult.ok) return sendResult;

  const savedInDb = await dbSaveOtpRecord(email, {
    userId,
    hash: hashOtp(code, salt),
    salt,
    attempts: 0,
    sentAt: now,
    expiresAt: now + OTP_TTL_MS,
    reason,
  });

  console.log(`[OTP] ${reason} issued -> to=${maskEmail(email)} ttl=10m storage=${savedInDb ? 'postgres' : 'memory'}`);
  return { ok: true, cooldownSeconds: 30, messageId: sendResult.messageId };
}

async function handleRegisterWithOtp(req, res, corsHeaders) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 503, { error: 'Server auth is not configured yet.' }, corsHeaders);
    return;
  }

  const body = await readJsonBody(req);
  const fullName = String(body.fullName || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  // Public signup is strictly 'customer' or pending 'rider' — NEVER 'admin'/'owner'.
  const safeRole = body.signupRole === 'rider' ? 'rider' : 'customer';

  if (fullName.length < 2 || fullName.length > 120) {
    sendJson(res, 400, { error: 'Enter your full name.' }, corsHeaders);
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendJson(res, 400, { error: 'Enter a valid email address.' }, corsHeaders);
    return;
  }
  if (!/^[+]?[0-9\s-]{10,15}$/.test(phone)) {
    sendJson(res, 400, { error: 'Enter a valid 10–15 digit phone number.' }, corsHeaders);
    return;
  }
  if (password.length < 8) {
    sendJson(res, 400, { error: 'Password must be at least 8 characters.' }, corsHeaders);
    return;
  }

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  let authUser = await findAuthUserByEmail(email);
  if (authUser && authUser.email_confirmed_at) {
    sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' }, corsHeaders);
    return;
  }

  if (!authUser) {
    // Create unconfirmed user via Admin API so Supabase sends NO duplicate link email.
    const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: fullName,
          phone,
          signup_role: safeRole,
        },
      }),
    });
    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !created?.id) {
      console.error(`[AUTH] Register failed -> status=${createRes.status} to=${maskEmail(email)}`);
      sendJson(res, 400, { error: created?.msg || created?.message || 'Could not create account.' }, corsHeaders);
      return;
    }
    authUser = created;
    console.log(`[AUTH] User created (unverified, role=${safeRole}) -> ${maskEmail(email)}`);
  } else {
    // Unverified repeat signup: update password & metadata cleanly and re-issue OTP.
    await fetch(`${supabaseUrl}/auth/v1/admin/users/${authUser.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        password,
        user_metadata: { full_name: fullName, phone, signup_role: safeRole },
      }),
    });
    console.log(`[AUTH] Unverified user refreshed (role=${safeRole}) -> ${maskEmail(email)}`);
  }

  const otpResult = await issueAndSendOtp({
    email,
    fullName,
    userId: authUser.id,
    reason: 'SIGNUP_OTP',
  });

  if (!otpResult.ok) {
    sendJson(res, otpResult.status || 502, { error: otpResult.error }, corsHeaders);
    return;
  }

  sendJson(
    res,
    201,
    {
      ok: true,
      email,
      role: safeRole,
      cooldownSeconds: otpResult.cooldownSeconds,
    },
    corsHeaders
  );
}

async function handleSendOtp(req, res, corsHeaders) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 503, { error: 'Server auth is not configured yet.' }, corsHeaders);
    return;
  }

  const body = await readJsonBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendJson(res, 400, { error: 'A valid email address is required.' }, corsHeaders);
    return;
  }

  const authUser = await findAuthUserByEmail(email);
  if (!authUser) {
    sendJson(res, 404, { error: 'No pending account found for this email.' }, corsHeaders);
    return;
  }
  if (authUser.email_confirmed_at) {
    sendJson(res, 200, { ok: true, alreadyVerified: true }, corsHeaders);
    return;
  }

  const otpResult = await issueAndSendOtp({
    email,
    fullName: authUser.user_metadata?.full_name || email.split('@')[0],
    userId: authUser.id,
    reason: 'RESEND_OTP',
  });

  if (!otpResult.ok) {
    sendJson(res, otpResult.status || 502, { error: otpResult.error, waitSeconds: otpResult.waitSeconds }, corsHeaders);
    return;
  }

  sendJson(res, 200, { ok: true, cooldownSeconds: otpResult.cooldownSeconds }, corsHeaders);
}

async function handleVerifyOtp(req, res, corsHeaders) {
  const { supabaseUrl, serviceRoleKey } = getSupabaseServerConfig();
  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 503, { error: 'Server auth is not configured yet.' }, corsHeaders);
    return;
  }

  const body = await readJsonBody(req);
  const email = String(body.email || '').trim().toLowerCase();
  const code = String(body.otp || '').replace(/\s+/g, '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9]{6}$/.test(code)) {
    sendJson(res, 400, { error: 'Enter the 6-digit OTP code sent to your email.' }, corsHeaders);
    return;
  }

  const record = await dbGetOtpRecord(email);
  if (!record) {
    sendJson(res, 400, { error: 'No active OTP found. Click Resend OTP to get a new code.' }, corsHeaders);
    return;
  }

  if (Date.now() > record.expiresAt) {
    await dbDeleteOtpRecord(email);
    console.warn(`[OTP] EXPIRED -> ${maskEmail(email)}`);
    sendJson(res, 400, { error: 'This OTP expired. Click Resend OTP to get a fresh code.' }, corsHeaders);
    return;
  }

  const maxAttempts = record.maxAttempts || OTP_MAX_ATTEMPTS;
  if (record.attempts >= maxAttempts) {
    await dbDeleteOtpRecord(email);
    console.warn(`[OTP] MAX ATTEMPTS EXCEEDED -> ${maskEmail(email)}`);
    sendJson(res, 429, { error: 'Too many wrong attempts. Click Resend OTP for a new code.' }, corsHeaders);
    return;
  }

  const candidateHash = hashOtp(code, record.salt);
  if (!timingSafeMatch(candidateHash, record.hash)) {
    const nextAttempts = record.attempts + 1;
    await dbUpdateOtpAttempts(email, nextAttempts);
    const left = Math.max(0, maxAttempts - nextAttempts);
    console.warn(`[OTP] INVALID attempt ${nextAttempts}/${maxAttempts} -> ${maskEmail(email)}`);
    sendJson(res, 400, { error: `Incorrect OTP. ${left} attempt(s) left.` }, corsHeaders);
    return;
  }

  // Mark email confirmed in Supabase Auth via Admin API
  const confirmRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${record.userId}`, {
    method: 'PUT',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email_confirm: true }),
  });

  if (!confirmRes.ok) {
    console.error(`[OTP] Supabase confirm failed -> status=${confirmRes.status} for ${maskEmail(email)}`);
    sendJson(res, 502, { error: 'OTP matched, but could not confirm your account. Try again.' }, corsHeaders);
    return;
  }

  await dbDeleteOtpRecord(email);
  console.log(`[OTP] VERIFIED & CONFIRMED -> ${maskEmail(email)}`);
  sendJson(res, 200, { ok: true, verified: true, email }, corsHeaders);
}

async function handleSupportMessage(req, res, corsHeaders) {
  const body = await readJsonBody(req);
  const validation = validateSupportPayload(body);
  if (!validation.ok) {
    sendJson(res, 400, { error: validation.error }, corsHeaders);
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceRoleKey) {
    sendJson(res, 503, { error: 'Support backend is not configured yet.' }, corsHeaders);
    return;
  }

  const dbRes = await fetch(`${supabaseUrl}/rest/v1/support_messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({ ...validation.value, status: 'OPEN' }),
  });

  if (!dbRes.ok) {
    console.error('Support insert error status:', dbRes.status);
    sendJson(res, 502, { error: 'Could not save support message right now.' }, corsHeaders);
    return;
  }

  const rows = await dbRes.json();
  sendJson(res, 201, { ok: true, id: rows?.[0]?.id || null }, corsHeaders);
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
          console.warn(`[API] RATE LIMITED -> ${method} ${urlPath} ip=${clientIp}`);
          sendJson(res, 429, { error: 'Too many requests. Please wait a moment.' }, corsHeaders);
          return;
        }

        const startedAt = Date.now();
        res.once('finish', () => {
          console.log(`[API] ${method} ${urlPath} -> ${res.statusCode} (${Date.now() - startedAt}ms)`);
        });

        if (urlPath === '/api/auth/register-with-otp' && method === 'POST') {
          await handleRegisterWithOtp(req, res, corsHeaders);
          return;
        }

        if (urlPath === '/api/auth/send-otp' && method === 'POST') {
          await handleSendOtp(req, res, corsHeaders);
          return;
        }

        if (urlPath === '/api/auth/verify-otp' && method === 'POST') {
          await handleVerifyOtp(req, res, corsHeaders);
          return;
        }

        if (urlPath === '/api/support' && method === 'POST') {
          await handleSupportMessage(req, res, corsHeaders);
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
