# Healthy Bites — Brevo Transactional Email Templates

All 10 email templates share the **Fresh Botanical** identity (Forest Green `#234B37`, Citrus Lime `#D7ED8A`, Warm Ivory `#F8F7EF`, Earth Charcoal `#26332B`).

## Template Inventory
1. `01-welcome.html` — Welcome email after account creation
2. `02-verify-email.html` — Supabase Auth custom SMTP verification template (`{{ .ConfirmationURL }}`)
3. `03-password-recovery.html` — Supabase Auth custom SMTP password reset (`{{ .ConfirmationURL }}`)
4. `04-payment-submitted.html` — Manual UPI UTR submitted (`PENDING_VERIFICATION`)
5. `05-payment-approved.html` — Owner verified & approved UPI payment
6. `06-payment-rejected.html` — Owner rejected payment with review note
7. `07-subscription-activated.html` — 26-day period active with start/end dates
8. `08-delivery-notification.html` — Delivery scheduled / completed / rescheduled
9. `09-subscription-reminder.html` — Upcoming renewal / period ending reminder
10. `10-account-notification.html` — Security, suspension, or account deletion updates

## Supabase Auth Custom SMTP (Brevo)
1. Go to **Supabase Dashboard → Authentication → SMTP Settings**.
2. Host: `smtp-relay.brevo.com`
3. Port: `587` (TLS)
4. Username: Your Brevo SMTP login email
5. Password: Your Brevo SMTP Master Key (never commit or place in Vite!)
6. Sender email: Verified domain sender (e.g. `hello@YOUR_PRODUCTION_DOMAIN`)
7. Sender name: `Healthy Bites`

## DNS Records (Domain Authentication in Brevo)
- **SPF**: Add `include:spf.brevo.com` to your domain TXT record.
- **DKIM**: Add the two CNAME/TXT keys generated inside Brevo > Senders & IP > Domains.
- **DMARC**: Add `_dmarc.yourdomain.com` TXT `v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com`.

## Security Rules
- Never send passwords in email.
- Never place `BREVO_API_KEY` inside client-side `.env.local` (`VITE_*`).
- Always use expiring verification and recovery links.
