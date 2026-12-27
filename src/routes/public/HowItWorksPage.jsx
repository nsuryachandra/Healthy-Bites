import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';

const STEPS = [
  ['01', 'Create & verify account', 'Sign up in under a minute and verify your email using the secure link sent to your inbox.'],
  ['02', 'Pick your plan', 'Choose Medium Fruit Box, Large Fruit Box, Fresh Juice, or Chicken Bowl with locked INR cycle pricing.'],
  ['03', 'Add delivery address', 'Save your preferred delivery address cleanly inside your profile for fast checkout.'],
  ['04', 'Complete checkout', 'Follow checkout payment instructions and attach an optional receipt stored inside your private vault.'],
  ['05', 'Track confirmed schedule', 'Once verified, your plan goes live and confirmed delivery dates appear inside your interactive calendar.'],
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta
        title="How it works"
        description="Five clear steps from creating your account to tracking confirmed deliveries."
      />

      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-forest uppercase dark:text-accent">
          How it works
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
          Simple from start to schedule.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-ink-secondary sm:text-base">
          Five clear steps designed so you always know exactly where your subscription stands.
        </p>
      </div>

      <div className="mt-14 divide-y divide-border border-t border-b border-border">
        {STEPS.map(([num, title, body]) => (
          <div key={num} className="grid gap-4 py-8 sm:grid-cols-12 sm:items-baseline">
            <span className="font-display text-sm font-bold text-forest tabular-nums sm:col-span-2 dark:text-accent">
              {num}
            </span>
            <h2 className="font-display text-xl font-bold text-ink sm:col-span-4">{title}</h2>
            <p className="text-sm leading-relaxed text-ink-secondary sm:col-span-6">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-forest p-8 text-[#F3F5EA]">
        <div>
          <h3 className="font-display text-xl font-bold">Ready to pick your plan?</h3>
          <p className="mt-1 text-sm text-[#C4D3C2]">
            Explore our four curated 26-day subscriptions.
          </p>
        </div>
        <Link to="/plans">
          <Button variant="accent" size="lg">
            Explore plans
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
