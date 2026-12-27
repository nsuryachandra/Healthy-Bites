import {
  AlertTriangle,
  Ban,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  Hourglass,
  PauseCircle,
  SearchCheck,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/cn';

const ICONS = {
  Clock,
  Hourglass,
  SearchCheck,
  CheckCircle2,
  XCircle,
  Ban,
  Flag,
  PauseCircle,
  CalendarCheck,
  CalendarClock,
  AlertTriangle,
};

const TONES = {
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]',
  danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
  info: 'bg-[var(--status-info-bg)] text-[var(--status-info-ink)]',
  neutral: 'bg-surface-tint text-ink-secondary',
  accent: 'bg-accent text-accent-ink',
};

/**
 * Accessible status badge — always pairs color with an icon and clear text label.
 */
export function Badge({ label, tone = 'neutral', icon, className }) {
  const Icon = icon ? ICONS[icon] : null;
  return (
    <span
      className={cn(
        'clay-sticker inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold tracking-[0.01em] whitespace-nowrap',
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
