# Healthy Bites — Deployment & Environment Guide

## 1. Environments
Use **separate Supabase projects** for `staging` and `production`. Never run destructive tests against production.

## 2. Database Setup (Supabase PostgreSQL)
Apply migrations in order using the Supabase CLI or SQL Editor:
1. `supabase/migrations/0001_initial_schema.sql` — 20 normalized tables, UUID PKs, integer paise (`BIGINT`), UTC timestamps
2. `supabase/migrations/0002_rls_policies.sql` — Strict RLS policies across every table
3. `supabase/migrations/0003_functions_and_triggers.sql` — Transactional, idempotent RPCs
4. `supabase/migrations/0004_storage_and_realtime.sql` — Private `payment-evidence` bucket, public asset buckets, Realtime
5. `supabase/seed/seed.sql` — The 4 fixed canonical products & default `business_settings` row

### Initial Owner Account Provisioning (Secure)
Public registration **never** creates admin privileges.
1. Register the owner email normally through `/register` and verify the email.
2. In **Supabase SQL Editor**, run once:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'owner' FROM auth.users WHERE email = 'OWNER_EMAIL_HERE'
ON CONFLICT (user_id, role) DO NOTHING;
```

## 3. Environment Variables
Frontend (`.env.local` or host environment — safe for browser):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_APP_NAME=Healthy Bites`
- `VITE_PUBLISHER_NAME=AiRus Solutions`
- `VITE_APP_URL=https://YOUR_PRODUCTION_DOMAIN`
- `VITE_APP_TIMEZONE=Asia/Kolkata`
- `VITE_MOBILE_REDIRECT_URL=com.airussolutions.healthybites://auth/callback`

Server-only Edge Function secrets (NEVER put in Vite!):
- `SUPABASE_SERVICE_ROLE_KEY`
- `BREVO_API_KEY`
- `BREVO_SENDER_EMAIL`
- `BREVO_SENDER_NAME=Healthy Bites`
- `FCM_SERVICE_ACCOUNT_JSON` (optional)

## 4. Brevo Custom SMTP & DNS
In **Supabase Dashboard → Authentication → SMTP Settings**:
- Host: `smtp-relay.brevo.com`, Port: `587`
- Configure Brevo SMTP username & key (server-side only).
- Paste HTML from `supabase/email-templates/02-verify-email.html` and `03-password-recovery.html`.
- DNS records: **SPF** (`include:spf.brevo.com`), **DKIM** (Brevo keys), **DMARC** (`v=DMARC1; p=quarantine; ...`).
- Test actual delivery with a dedicated test inbox before launch.

## 5. Edge Functions
Deploy pure JS Edge Functions:
- `supabase/functions/send-email/index.js`
- `supabase/functions/send-push/index.js`

## 6. Hosting, HTTPS & Rollback
Primary Blueprint: **Render** — see [`docs/RENDER_DEPLOYMENT.md`](./RENDER_DEPLOYMENT.md) and root [`render.yaml`](../render.yaml) (Static Site `healthy-bites-web` + Node Web Service `healthy-bites-api` + optional single-service mode `SERVE_STATIC=true`).

Alternative static hosts (Vercel, Netlify, Cloudflare Pages) can deploy `dist/` using `public/_redirects` (`/* /index.html 200`).
- Enforce HTTPS.
- Update `public/robots.txt` and `public/sitemap.xml` with the real production domain.
- Enable **Supabase Point-in-Time Recovery / automated daily backups**.
- Rollback strategy: revert hosting deployment to previous build artifact and apply forward-fix SQL migration (never destructive rollback on live payment tables).
