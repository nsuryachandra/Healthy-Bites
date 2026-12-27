# Owner Decisions & External Inputs Required Before Launch

Healthy Bites intentionally avoids inventing business policies, nutrition facts, testimonials, or credentials. Provide these configurable items before production launch:

| Item | Where to configure | Current Status |
| --- | --- | --- |
| Official logo SVG/PNG | Replace `public/favicon.svg` & `src/components/shared/BrandLogo.jsx` | Temporary original botanical SVG active |
| Real product photography | Upload via **Admin → Products → Upload real product photo** | Temporary botanical SVG artwork active |
| Owner UPI ID & QR code | **Admin → Business Settings** | Empty / awaiting owner |
| Service locations | **Admin → Business Settings** | Empty / awaiting owner |
| Exact delivery frequency | **Admin → Business Settings** | `PENDING_CONFIRMATION` (no premature dates generated) |
| Pause / skip / resume rules | **Admin → Business Settings** & Terms | Disabled by default until confirmed |
| Start-date cut-off rules | **Admin → Business Settings** | Default: next day after owner approval |
| Ingredients & nutrition facts | **Admin → Products → Owner-confirmed ingredients note** | Intentionally omitted (never invented) |
| Support email & phone | **Admin → Business Settings** | Empty / awaiting owner |
| Supabase production credentials | `.env.local` & hosting env vars | Placeholder `.env.example` created |
| Brevo SMTP & API key + DNS | Supabase Auth SMTP + Edge Function secrets + SPF/DKIM/DMARC | Templates & Edge Function ready |
| Production domain | Hosting, `robots.txt`, `sitemap.xml`, Supabase Redirect URLs | Placeholder `YOUR_PRODUCTION_DOMAIN` |
| Firebase Cloud Messaging (`google-services.json` & service account) | Android project & Edge Function secrets | Optional; in-app notifications work without FCM |
| Legal counsel review of Privacy Policy & Terms | `src/routes/public/LegalPages.jsx` | Draft templates ready for review |
