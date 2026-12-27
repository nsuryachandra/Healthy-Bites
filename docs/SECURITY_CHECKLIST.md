# Healthy Bites — Security Engineering Checklist

## Authentication & Authorization
- [x] Real Supabase Auth with PKCE flow.
- [x] Email verification required before purchasing (`create_subscription_order` RPC checks `auth.users.email_confirmed_at`).
- [x] Public registration cannot assign `admin` or `owner` roles.
- [x] Owner-only admin invitations via expiring hex tokens matching verified email.
- [x] Frontend route guards paired with **backend PostgreSQL RLS** on all 20 tables.

## Payment Security (Manual UPI)
- [x] Zero auto-activation before owner approval.
- [x] Screenshot uploads NEVER verify a payment.
- [x] Monetary values stored strictly in `BIGINT` paise (no floating-point math).
- [x] Case-insensitive unique index prevents duplicate UTR submissions.
- [x] `approve_payment_and_activate_subscription` is transactional (`FOR UPDATE`) and idempotent.
- [x] Private `payment-evidence` bucket with 5 MB limit, MIME allowlist, and short-lived signed URLs.
- [x] Never requests or stores UPI PINs, OTPs, or banking passwords.

## Data Isolation & Auditability
- [x] Customers can read only their own profiles, addresses, subscriptions, payments, deliveries, and notifications.
- [x] `business_settings` writes restricted exclusively to `owner`.
- [x] `admin_audit_logs` is append-only (no update/delete RLS policies).
- [x] CSV export neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
- [x] Friendly error mapping prevents exposing stack traces or raw SQL errors.

## Pre-Launch Manual Verification Matrix (Run in Staging)
- [ ] Unauthenticated request to `payment_records`, `subscriptions`, `profiles` returns 0 rows / 401.
- [ ] Customer A cannot read Customer B's subscription, address, payment, or screenshot.
- [ ] Customer cannot call `approve_payment_and_activate_subscription` or `reject_payment`.
- [ ] Customer cannot insert into `user_roles` or update `profiles.is_suspended`.
- [ ] Non-owner `admin` cannot update `business_settings.upi_id` or invite new admins.
- [ ] Run `npm audit` and resolve any high/critical vulnerabilities.
- [ ] Test malicious file rename (`.exe` renamed `.jpg`) rejection.
