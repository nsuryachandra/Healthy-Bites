import { useState } from 'react';
import { motion } from 'motion/react';
import { Bell, CalendarDays, CheckCircle2, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { CANONICAL_PRODUCTS } from '@/utils/constants';
import { formatINR } from '@/utils/money';
import { cn } from '@/lib/cn';
import { MOTION_PHYSICS } from './onboardingConfig';

/**
 * Interactive layered UI preview cards representing the 4 Healthy Bites features.
 * Built strictly from existing palette tokens, hairline 1px borders, nested
 * corner radii (inner = outer - padding), and tabular numerals.
 */
export function FeaturePreviewCard({ featureId, interactive = true, className }) {
  switch (featureId) {
    case 'plans':
      return <PlansMiniUi interactive={interactive} className={className} />;
    case 'calendar':
      return <CalendarMiniUi className={className} />;
    case 'checkout':
      return <CheckoutMiniUi className={className} />;
    case 'sync':
      return <SyncMiniUi className={className} />;
    default:
      return <PlansMiniUi interactive={interactive} className={className} />;
  }
}

function PlansMiniUi({ interactive, className }) {
  const [picked, setPicked] = useState(0);
  const active = CANONICAL_PRODUCTS[picked];

  return (
    <div
      className={cn(
        'rounded-xl border border-white/12 bg-black/20 p-4',
        className
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-accent uppercase">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Active plan
          </span>
          <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[10px] font-bold text-accent tabular-nums">
            26 DAYS
          </span>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <div>
            <p className="font-display text-lg font-extrabold text-[#F3F5EA] tracking-tight">
              {active.name}
            </p>
            <p className="text-xs text-[#B7C7B5]">{active.quantity_label}</p>
          </div>
          <p className="font-display text-2xl font-extrabold text-accent tabular-nums">
            {formatINR(active.price_paise)}
          </p>
        </div>

        <div className="mt-3.5 grid grid-cols-4 gap-1.5">
          {CANONICAL_PRODUCTS.map((p, idx) => (
            <button
              key={p.slug}
              type="button"
              disabled={!interactive}
              onClick={() => setPicked(idx)}
              className={cn(
                'relative rounded-lg border px-1.5 py-2 text-[10px] font-bold transition-colors cursor-pointer tabular-nums',
                idx === picked
                  ? 'border-accent/60 bg-accent text-accent-ink'
                  : 'border-white/10 bg-white/5 text-[#C7D7C5] hover:bg-white/10'
              )}
            >
              {p.name.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function CalendarMiniUi({ className }) {
  const days = Array.from({ length: 14 }, (_, i) => i + 1);
  return (
    <div
      className={cn(
        'rounded-[1.5rem] border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xl shadow-[0_24px_54px_-18px_rgba(0,0,0,0.4)]',
        className
      )}
    >
      <div className="rounded-[1rem] border border-white/12 bg-black/20 p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F3F5EA]">
            <CalendarDays className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Cycle Schedule
          </span>
          <span className="text-[11px] font-bold text-accent tabular-nums">DAY 09 / 26</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((d) => {
            const done = d < 9;
            const today = d === 9;
            return (
              <motion.div
                key={d}
                whileHover={{ scale: 1.08 }}
                transition={MOTION_PHYSICS.spring}
                className={cn(
                  'flex h-8 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums',
                  done && 'bg-secondary/28 text-[#F3F5EA] border border-secondary/35',
                  today && 'bg-accent text-accent-ink shadow-[0_0_16px_rgba(215,237,138,0.45)]',
                  !done && !today && 'bg-white/5 text-[#A8B9A6] border border-white/10'
                )}
              >
                {String(d).padStart(2, '0')}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CheckoutMiniUi({ className }) {
  const rows = [
    { label: 'Plan rate locked', status: 'Confirmed', done: true },
    { label: 'Private receipt vault', status: 'Encrypted', done: true },
    { label: 'Activation status', status: 'Protected', done: false },
  ];
  return (
    <div
      className={cn(
        'rounded-[1.5rem] border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xl shadow-[0_24px_54px_-18px_rgba(0,0,0,0.4)]',
        className
      )}
    >
      <div className="rounded-[1rem] border border-white/12 bg-black/20 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F3F5EA]">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Protected Checkout
          </span>
          <Lock className="h-3.5 w-3.5 text-[#A8B9A6]" aria-hidden="true" />
        </div>
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs"
          >
            <span className="inline-flex items-center gap-2 text-[#D7E2D5]">
              <CheckCircle2
                className={cn('h-3.5 w-3.5', r.done ? 'text-accent' : 'text-peach')}
                aria-hidden="true"
              />
              {r.label}
            </span>
            <span className={cn('text-[10px] font-bold uppercase', r.done ? 'text-accent' : 'text-peach')}>
              {r.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SyncMiniUi({ className }) {
  const alerts = [
    { title: 'Cycle active', sub: 'Schedule updated live', tag: 'NOW' },
    { title: 'Delivery completed', sub: 'Marked in calendar', tag: '2M' },
  ];
  return (
    <div
      className={cn(
        'rounded-[1.5rem] border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xl shadow-[0_24px_54px_-18px_rgba(0,0,0,0.4)]',
        className
      )}
    >
      <div className="rounded-[1rem] border border-white/12 bg-black/20 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F3F5EA]">
            <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Realtime Alerts
          </span>
          <span className="inline-flex h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgba(215,237,138,0.9)]" />
        </div>
        {alerts.map((a) => (
          <div
            key={a.title}
            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5"
          >
            <div>
              <p className="text-xs font-bold text-[#F3F5EA]">{a.title}</p>
              <p className="text-[11px] text-[#B7C7B5]">{a.sub}</p>
            </div>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent tabular-nums">
              {a.tag}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
