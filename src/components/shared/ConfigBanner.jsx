import { Info } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { cn } from '@/lib/cn';

/**
 * Transparent configuration banner shown only when Supabase credentials
 * have not yet been supplied in `.env.local`.
 */
export function ConfigBanner({ className, compact = false }) {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-border-strong bg-surface-tint px-4 py-3 text-sm text-ink',
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-accent" aria-hidden="true" />
      <p className={cn('leading-relaxed text-ink-secondary', compact && 'text-xs')}>
        <strong className="font-semibold text-ink">Backend setup pending:</strong> Configure{' '}
        <code className="rounded bg-bg px-1.5 py-0.5 text-xs">VITE_SUPABASE_URL</code> and{' '}
        <code className="rounded bg-bg px-1.5 py-0.5 text-xs">VITE_SUPABASE_ANON_KEY</code> in{' '}
        <code className="rounded bg-bg px-1.5 py-0.5 text-xs">.env.local</code> to enable live
        authentication, subscriptions, payments, and admin operations. See{' '}
        <code className="rounded bg-bg px-1.5 py-0.5 text-xs">docs/DEPLOYMENT.md</code>.
      </p>
    </div>
  );
}
