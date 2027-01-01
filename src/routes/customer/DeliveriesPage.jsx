import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Navigation, Truck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchMyDeliveries } from '@/services/deliveriesService';
import { DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';
import { cn } from '@/lib/cn';

const STATUS_TABS = [
  'ALL',
  'SCHEDULED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'PENDING',
  'RESCHEDULED',
  'FAILED',
];

export function DeliveriesPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState('ALL');

  const { data: deliveries = [], isLoading } = useQuery({
    queryKey: ['my-deliveries', user?.id],
    queryFn: () => fetchMyDeliveries(user?.id),
    enabled: Boolean(user?.id),
  });

  const filtered =
    filter === 'ALL' ? deliveries : deliveries.filter((d) => d.status === filter);

  return (
    <div className="space-y-6">
      <PageMeta title="Delivery History" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Delivery history</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Track scheduled, completed, rescheduled, and missed deliveries.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              filter === key
                ? 'bg-brand text-brand-ink'
                : 'border border-border-strong bg-surface text-ink-secondary hover:bg-surface-tint'
            )}
          >
            {key === 'ALL' ? 'All' : DELIVERY_STATUS_META[key]?.label || key}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-56" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No delivery records found"
          description="Confirmed delivery records appear once your subscription is approved and delivery rules are configured."
        />
      ) : (
        <Card variant="clay" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-tint text-xs font-bold tracking-wider text-ink-muted uppercase">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Plan</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Notes</th>
                  <th className="px-5 py-3.5 text-right">Tracking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((del) => {
                  const isFinal = ['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(del.status);
                  return (
                    <tr key={del.id} className="hover:bg-surface-tint/40">
                      <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap">
                        {formatDisplayDate(del.scheduled_date)}
                      </td>
                      <td className="px-5 py-4 text-ink-secondary">
                        {del.subscriptions?.subscription_items?.[0]?.product_name || '—'}
                      </td>
                      <td className="px-5 py-4">
                        <Badge {...(DELIVERY_STATUS_META[del.status] || { label: del.status })} />
                      </td>
                      <td className="px-5 py-4 text-xs text-ink-secondary">
                        {del.notes || '—'}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        {!isFinal ? (
                          <Link
                            to={`/app/deliveries/${del.id}/track`}
                            className="inline-flex items-center gap-1 rounded-full bg-surface-tint px-3 py-1.5 text-xs font-bold text-forest hover:bg-brand hover:text-brand-ink dark:text-accent"
                          >
                            <Navigation className="h-3 w-3" aria-hidden="true" />
                            Track / OTP
                          </Link>
                        ) : (
                          <Link
                            to={`/app/deliveries/${del.id}/track`}
                            className="text-xs font-semibold text-ink-muted hover:text-ink"
                          >
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
