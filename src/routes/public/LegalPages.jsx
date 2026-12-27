import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, ShieldAlert, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';
import { BRAND } from '@/utils/constants';

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta title="Privacy Policy" description="Healthy Bites privacy policy and data handling notice." />
      <span className="text-xs font-bold tracking-[0.14em] text-forest uppercase dark:text-accent">
        Legal Template · Pending Business Review
      </span>
      <h1 className="mt-3 font-display text-3xl font-extrabold text-ink sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-ink-muted">
        Draft policy prepared for {BRAND.name}, developed and published by {BRAND.publisher}. Have legal counsel review before commercial launch.
      </p>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-ink-secondary">
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">1. Information We Collect</h2>
          <p>
            When you create an account or subscribe, we collect your full name, email address, phone
            number, saved delivery addresses, subscription selections, UPI transaction reference (UTR),
            optional payment receipt uploads, notification preferences, and Android push device tokens
            (only when you grant permission).
          </p>
          <p>
            We never collect or store UPI PINs, banking passwords, card CVVs, or OTPs.
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">2. How Information Is Protected</h2>
          <p>
            Data is stored in PostgreSQL (Supabase) with strict Row Level Security so customers can
            only access their own private records. Optional payment screenshots are placed inside a
            private storage bucket accessible only through short-lived authorized signed URLs.
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">3. Transactional Email &amp; Push</h2>
          <p>
            Verification, password recovery, and subscription updates are sent via Brevo SMTP / API
            and, if enabled on Android, Firebase Cloud Messaging.
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">4. Account Deletion &amp; Retention</h2>
          <p>
            You may request deletion of your account at any time from your profile or via the public{' '}
            <Link to="/account-deletion" className="font-semibold text-forest underline dark:text-accent">
              Account Deletion page
            </Link>
            . Personal identifiers are deleted or anonymized while legally required financial payment
            records are retained strictly as required by applicable law.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta title="Terms & Conditions" description="Healthy Bites subscription terms and conditions." />
      <span className="text-xs font-bold tracking-[0.14em] text-forest uppercase dark:text-accent">
        Legal Template · Pending Business Review
      </span>
      <h1 className="mt-3 font-display text-3xl font-extrabold text-ink sm:text-4xl">
        Terms &amp; Conditions
      </h1>
      <p className="mt-2 text-xs text-ink-muted">
        Prepared for {BRAND.name} (software developed &amp; published by {BRAND.publisher}). Confirm final terms with legal counsel before launch.
      </p>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-ink-secondary">
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">1. Subscription-Only Service</h2>
          <p>
            All Healthy Bites offerings cover a 26-day service period. One-time or individual meal
            orders are not supported. Prices are listed in Indian Rupees (INR).
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">2. Manual Payment Verification</h2>
          <p>
            Submitting a UPI transaction reference (UTR) or uploading a screenshot does not constitute
            payment confirmation or activate a subscription. Subscriptions activate only after the
            Healthy Bites owner verifies the incoming transaction and marks the payment approved.
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">3. Delivery Schedule &amp; Cancellations</h2>
          <p>
            Exact delivery days, service locations, pause/skip rules, and cancellation refund policies
            are governed by the owner&apos;s published business settings.
          </p>
        </Card>
        <Card variant="flat" className="p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-ink">4. Account Integrity</h2>
          <p>
            Duplicate UTR submissions, fraudulent receipts, or misuse of the platform may result in
            payment rejection and account suspension.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function AccountDeletionPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta
        title="Account Deletion"
        description="How to request deletion of your Healthy Bites account and personal data."
      />
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-danger-ink)]">
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        Google Play &amp; Privacy Compliance
      </span>
      <h1 className="mt-4 font-display text-3xl font-extrabold text-ink sm:text-4xl">
        Account Deletion Information
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
        Healthy Bites ({BRAND.publisher}) lets customers request full account deletion from both the
        web portal and the Android app.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card variant="clay" className="p-6">
          <h2 className="font-display text-lg font-bold text-ink">Option 1: In-app request</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Sign in to your account, open <strong>Profile → Account Deletion</strong>, verify your
            email, and submit your deletion request.
          </p>
          <Link to="/app/profile" className="mt-5 inline-block">
            <Button>Open Profile Settings</Button>
          </Link>
        </Card>
        <Card variant="clay" className="p-6">
          <h2 className="font-display text-lg font-bold text-ink">Option 2: Support email request</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            If you cannot access your account, use our Contact page with the email address linked to
            your account so our team can verify your identity before deleting personal data.
          </p>
          <Link to="/contact" className="mt-5 inline-block">
            <Button variant="outline">Contact Support</Button>
          </Link>
        </Card>
      </div>

      <Card variant="tint" className="mt-8 p-6 space-y-3 text-sm text-ink-secondary">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-forest dark:text-accent" aria-hidden="true" />
          <div>
            <h3 className="font-display text-base font-bold text-ink">What happens to your data?</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Active sessions and stored Android push device tokens are revoked.</li>
              <li>Profile name, phone, and saved delivery addresses are deleted or anonymized.</li>
              <li>Active subscriptions must be resolved before final removal.</li>
              <li>Financial transaction references and audit entries may be retained as required for accounting and legal obligations.</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center">
      <PageMeta title="Page not found" />
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-surface-tint text-forest dark:text-accent">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="mt-6 font-display text-xs font-bold tracking-[0.18em] text-ink-muted uppercase">
        Error 404
      </p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-ink">Page not found</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
        That page does not exist or may have moved. Head back home or browse our 26-day plans.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/">
          <Button>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return home
          </Button>
        </Link>
        <Link to="/plans">
          <Button variant="outline">Explore plans</Button>
        </Link>
      </div>
    </div>
  );
}
