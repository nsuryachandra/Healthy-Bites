import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';
import { ProductArtwork } from '@/components/shared/ProductArtwork';
import { BRAND } from '@/utils/constants';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta
        title="About"
        description="About Healthy Bites — modern healthy food subscriptions built by AiRus Solutions."
      />

      <div className="grid items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold tracking-[0.14em] text-forest uppercase dark:text-accent">
            About
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
            Quiet structure for everyday nourishment.
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Healthy Bites was created to make healthy eating steady and effortless. Instead of
            endless menus and scattered orders, we offer four curated subscriptions managed cleanly
            across Web and Android.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/plans">
              <Button size="lg">
                Explore plans
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/contact">
              <Button variant="outline" size="lg">
                Contact us
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-tint">
            <ProductArtwork imageKey="fresh-juice" alt="Fresh green juice with mint and kiwi" />
          </div>
        </div>
      </div>

      <div className="mt-20 grid gap-10 border-t border-border pt-12 md:grid-cols-3">
        {[
          ['Focused menu', 'Four curated plans — Medium Fruit Box, Large Fruit Box, Fresh Juice, and Chicken Bowl — with transparent INR pricing.'],
          ['Verified operations', 'Every order, payment confirmation, and schedule update is recorded clearly with zero guesswork.'],
          ['One connected app', 'Use Healthy Bites from desktop, mobile browser, or the Android app with synced calendars and alerts.'],
        ].map(([title, body]) => (
          <div key={title}>
            <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-16 rounded-2xl border border-border bg-surface p-8 sm:p-10">
        <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">
          Brand &amp; Publisher
        </p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
          <strong className="text-ink">{BRAND.name}</strong> is the food-service brand. The web
          platform, Android application, and operations dashboard are developed and published by{' '}
          <strong className="text-ink">{BRAND.publisher}</strong>.
        </p>
      </div>
    </div>
  );
}
