# Healthy Bites — Render Hosting Guide

Complete production hosting guide for **Healthy Bites** (developed & published by **AiRus Solutions**).

## Architecture on Render

| Layer | Hosted On | Service / Config |
| --- | --- | --- |
| **Frontend (React + Vite SPA)** | Render Static Site | `healthy-bites-web` (`./dist`, SPA rewrite `/* → /index.html`) |
| **Backend API (Brevo email, push hook, health check)** | Render Web Service (Node 22, zero extra deps) | `healthy-bites-api` (`server/index.js`, `GET /api/health`) |
| **Database, Auth, Storage, Realtime, RLS** | **Supabase** | Migrations `0001`–`0004` + `seed/seed.sql` |
| **Transactional Email & Auth SMTP** | **Brevo** | Connected to Supabase Auth SMTP & `healthy-bites-api` |

> **Single-Service Alternative (Optional):**
> If you prefer **1 Render Web Service** instead of 2 services:
> - Build Command: `npm ci && npm run build`
> - Start Command: `npm start`
> - Set `SERVE_STATIC=true` in Environment Variables (and leave `VITE_API_URL` blank).
> - `server/index.js` will automatically serve both `dist/` (with SPA fallback) and `/api/*`.

---

## Step 1 — Set Up Supabase (Database + Auth + Storage)

1. Create **separate** Supabase projects for `staging` and `production`.
2. In **SQL Editor**, execute in exact order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_functions_and_triggers.sql`
   4. `supabase/migrations/0004_storage_and_realtime.sql`
   5. `supabase/seed/seed.sql`
3. Grab these values from **Project Settings → API**:
   - `Project URL` → `SUPABASE_URL` / `VITE_SUPABASE_URL`
   - `anon public key` → `SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`
   - `service_role secret key` → **SERVER ONLY** (`SUPABASE_SERVICE_ROLE_KEY`)

---

## Step 2 — Deploy to Render via Blueprint (`render.yaml`)

1. Push the `Healthy_Bites` repo to GitHub or GitLab (never commit `.env` or `.env.local`).
2. In Render Dashboard → **New → Blueprint** → connect your repository.
3. Render automatically detects [`render.yaml`](../render.yaml) and creates:
   - **`healthy-bites-web`** (Static Site, Node 22)
   - **`healthy-bites-api`** (Node Web Service, Node 22, Health Check `/api/health`)
4. Fill in the `sync: false` environment variables in Render Dashboard:

### `healthy-bites-web` (Static Site — browser-safe values ONLY)
| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase `anon` key |
| `VITE_APP_URL` | `https://healthy-bites-web.onrender.com` (or your custom domain) |
| `VITE_API_URL` | `https://healthy-bites-api.onrender.com` |

### `healthy-bites-api` (Web Service — server secrets ONLY)
| Variable | Value |
| --- | --- |
| `ALLOWED_ORIGINS` | `https://healthy-bites-web.onrender.com,https://YOUR_CUSTOM_DOMAIN` |
| `SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `SUPABASE_ANON_KEY` | Your Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` key *(secret!)* |
| `BREVO_API_KEY` | Your Brevo v3 API key *(secret!)* |
| `BREVO_SENDER_EMAIL` | Verified sender address, e.g. `hello@yourdomain.com` |
| `BREVO_SENDER_NAME` | `Healthy Bites` |
| `FCM_SERVICE_ACCOUNT_JSON` | Optional Firebase service account JSON *(secret!)* |

> **Security Rule:** Never put `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY`, or `FCM_SERVICE_ACCOUNT_JSON` into any `VITE_*` variable.

---

## Step 3 — Configure Auth Redirects & Brevo SMTP

1. In **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://healthy-bites-web.onrender.com` (or your custom domain)
   - **Additional Redirect URLs:**
     - `https://healthy-bites-web.onrender.com/verify-email`
     - `https://healthy-bites-web.onrender.com/reset-password`
     - `https://healthy-bites-web.onrender.com/app`
     - `com.airussolutions.healthybites://auth/callback`
2. In **Supabase → Authentication → SMTP Settings**:
   - Host: `smtp-relay.brevo.com`, Port: `587`
   - Paste templates from `supabase/email-templates/`.
   - Configure domain **SPF**, **DKIM**, and **DMARC** DNS records.

---

## Step 4 — Verify Deployment

1. Open `https://healthy-bites-api.onrender.com/api/health` → expect HTTP `200` with `status: "ok"`.
2. Open `https://healthy-bites-web.onrender.com` → verify `/`, `/plans`, `/register`, `/login` reload directly with zero 404s (handled by `render.yaml` rewrite rule).
3. Register the owner account normally on `/register`, verify email, then grant owner role in Supabase SQL Editor:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'owner' FROM auth.users WHERE email = 'OWNER_EMAIL_HERE'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
4. Update `public/robots.txt` and `public/sitemap.xml` replacing `YOUR_PRODUCTION_DOMAIN` with your live domain.

---

## Notes on Render Free Tier & Rollback

- Render Free Web Services spin down after 15 minutes of inactivity (first API request may take ~30–50s to wake). Upgrade `healthy-bites-api` to **Starter** for always-on email/API uptime. Static Sites (`healthy-bites-web`) stay fast on the CDN with no cold starts.
- To roll back, use Render Dashboard → **Deploys → Rollback to this deploy** on the affected service. Never run destructive rollbacks against live Supabase payment tables.
