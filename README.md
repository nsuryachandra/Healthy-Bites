# Healthy Bites

**Subscription-based healthy food platform** developed and published by **AiRus Solutions**.

- **Architecture:** React 19 + Vite 6 + JavaScript/JSX + Tailwind CSS v4 + Motion + Supabase + Capacitor Android
- **Design Identity:** Fresh Botanical (`#234B37` Forest Green × `#D7ED8A` Citrus Lime × `#F8F7EF` Warm Ivory), light default with dedicated dark palette
- **Service Period:** 26 days (subscription-only, INR)
- **Payment Workflow:** Manual UPI QR + UTR submission + private screenshot storage + mandatory owner approval before activation

## Quick Start

```bash
npm install
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run dev
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local Vite development server |
| `npm run build` | Production build to `dist/` |
| `npm run lint` | Run ESLint checks across JS/JSX files |
| `npm test` | Run Vitest unit & component tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run cap:sync` | Build web bundle and sync into Capacitor Android project |

## Fixed Initial 26-Day Products

| Product | Quantity | 26-Day Price (INR) | Stored Paise |
| --- | --- | --- | --- |
| Medium Fruit Box | 390 g | ₹1,999 | `199900` |
| Large Fruit Box | 550–600 g | ₹2,499 | `249900` |
| Fresh Juice | 350 ml | ₹1,999 | `199900` |
| Chicken Bowl | 200 g | ₹3,800 | `380000` |

## Documentation

- [Deployment Guide](docs/DEPLOYMENT.md) — Supabase migrations, Brevo SMTP & DNS, hosting, rollback
- [Security Checklist](docs/SECURITY_CHECKLIST.md) — RLS matrix, payment controls, storage security
- [Android & Play Store Guide](docs/ANDROID_PLAYSTORE.md) — Capacitor setup, signed AAB, Play Store readiness
- [Owner Decisions Required](docs/OWNER_DECISIONS_REQUIRED.md) — Remaining business inputs before launch
- [Brevo Email Templates](supabase/email-templates/README.md) — All 10 transactional HTML templates
