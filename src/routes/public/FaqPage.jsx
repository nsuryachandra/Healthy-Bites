import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';
import { cn } from '@/lib/cn';

const FAQ_GROUPS = [
  {
    key: 'plans',
    title: 'Plans & Pricing',
    items: [
      {
        q: 'What does each listed plan price cover?',
        a: 'Every listed price covers a complete 26-day subscription cycle in INR — Medium Fruit Box ₹1,999, Large Fruit Box ₹2,499, Fresh Juice ₹1,999, and Chicken Bowl ₹3,800.',
      },
      {
        q: 'Does my rate change if prices update later?',
        a: 'No. Your subscription always preserves the exact rate locked when you subscribed.',
      },
      {
        q: 'Where can I check ingredients and allergens?',
        a: 'Contact Healthy Bites anytime before starting for confirmed ingredient and dietary notes.',
      },
    ],
  },
  {
    key: 'billing',
    title: 'Checkout & Billing',
    items: [
      {
        q: 'When does my subscription activate?',
        a: 'Once payment is verified by the Healthy Bites team, your subscription activates and your confirmed schedule appears in your calendar.',
      },
      {
        q: 'Is uploading a receipt screenshot required?',
        a: 'No, it is optional. Any uploaded receipt is kept strictly inside private encrypted storage.',
      },
      {
        q: 'What if a payment needs correction?',
        a: 'You receive a clear note inside your Payments history and can re-submit without starting over.',
      },
    ],
  },
  {
    key: 'app',
    title: 'Calendar & App',
    items: [
      {
        q: 'Can I manage my plan from my phone?',
        a: 'Yes. Healthy Bites works cleanly on desktop browsers, mobile browsers, and as an Android app.',
      },
      {
        q: 'How do I request account deletion?',
        a: 'Open Profile → Account Deletion inside the app, or visit our public Account Deletion page.',
      },
    ],
  },
];

export function FaqPage() {
  const [groupKey, setGroupKey] = useState('plans');
  const [openIdx, setOpenIdx] = useState(0);
  const activeGroup = FAQ_GROUPS.find((g) => g.key === groupKey) || FAQ_GROUPS[0];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <PageMeta title="FAQ" description="Frequently asked questions about Healthy Bites." />

      <p className="text-xs font-semibold tracking-[0.14em] text-forest uppercase dark:text-accent">
        Help Centre
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl">
        Frequently asked questions
      </h1>

      <div className="mt-8 flex flex-wrap gap-2 border-b border-border pb-4">
        {FAQ_GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => {
              setGroupKey(g.key);
              setOpenIdx(0);
            }}
            className={cn(
              'rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              groupKey === g.key
                ? 'bg-brand text-brand-ink'
                : 'text-ink-secondary hover:bg-surface-tint hover:text-ink'
            )}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="mt-4 divide-y divide-border border-b border-border">
        {activeGroup.items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 py-5 text-left font-display text-base font-semibold text-ink cursor-pointer"
              >
                <span>{item.q}</span>
                <motion.span
                  animate={{ rotate: isOpen ? 45 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0 text-ink-muted"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <p className="pb-5 text-sm leading-relaxed text-ink-secondary max-w-2xl">
                      {item.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-surface p-8 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Still have a question?</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Send us a message and our team will respond directly.
          </p>
        </div>
        <Link to="/contact">
          <Button>Contact support</Button>
        </Link>
      </div>
    </div>
  );
}
