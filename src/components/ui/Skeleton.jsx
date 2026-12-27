import { cn } from '@/lib/cn';

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('hb-skeleton rounded-2xl', className)} />;
}

export function PageLoader({ label = 'Loading Healthy Bites...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[45vh] flex-col items-center justify-center gap-3 px-4 py-12"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-3 border-secondary/40 border-t-brand" />
      <p className="text-sm font-medium text-ink-secondary">{label}</p>
    </div>
  );
}
