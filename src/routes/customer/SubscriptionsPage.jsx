import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, Package } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
  fetchMySubscriptions,
  requestSubscriptionCancellation,
} from '@/services/subscriptionsService';
import { PAYMENT_STATUS_META, SUBSCRIPTION_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';
import { formatINR } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';
import { cn } from '@/lib/cn';

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
];

export function SubscriptionsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('ALL');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reason, setReason] = useState('');

  const { data: subscriptions = [], isLoading } = useQuery({
    queryKey: ['my-subscriptions', user?.id],
    queryFn: () => fetchMySubscriptions(user?.id),
    enabled: Boolean(user?.id),
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      requestSubscriptionCancellation({
        subscriptionId: cancelTarget.id,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      toast.success('Cancellation requested', 'The Healthy Bites owner will review your request.');
      queryClient.invalidateQueries({ queryKey: ['my-subscriptions', user?.id] });
      setCancelTarget(null);
      setReason('');
    },
    onError: (err) => toast.error('Could not submit request', toUserFriendlyError(err)),
  });

  const filtered = subscriptions.filter((sub) => {
    if (filter === 'ALL') return true;
    if (filter === 'PENDING') {
      return sub.status === 'PENDING_PAYMENT' || sub.status === 'PENDING_VERIFICATION';
    }
    return sub.status === filter;
  });

  return (
    <div className="space-y-6">
      <PageMeta title="My Subscriptions" />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">My subscriptions</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            View active, pending, completed, and rejected 26-day plans.
          </p>
        </div>
        <Link to="/plans">
          <Button>
            New 26-day plan
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer',
              filter === tab.key
                ? 'bg-brand text-brand-ink'
                : 'border border-border-strong bg-surface text-ink-secondary hover:bg-surface-tint'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No subscriptions here yet"
          description="Select a 26-day plan to begin your Healthy Bites subscription."
          action={
            <Link to="/plans">
              <Button>Explore 26-day plans</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => {
            const item = sub.subscription_items?.[0];
            const payment = sub.payment_records?.[0];
            return (
              <Card key={sub.id} variant="clay" className="p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge {...(SUBSCRIPTION_STATUS_META[sub.status] || { label: sub.status })} />
                      {payment && (
                        <Badge
                          {...(PAYMENT_STATUS_META[payment.status] || { label: payment.status })}
                        />
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-ink">
                      {item?.product_name || '26-Day Subscription'}
                    </h2>
                    <p className="text-sm text-ink-secondary">
                      {item?.quantity_label} · {sub.service_period_days} days · Locked price:{' '}
                      <strong className="text-ink">{formatINR(sub.total_amount_paise)}</strong>
                    </p>
                  </div>

                  <div className="text-sm sm:text-right">
                    <p className="text-xs text-ink-muted">Service dates</p>
                    <p className="font-semibold text-ink">
                      {sub.start_date
                        ? `${formatDisplayDate(sub.start_date)} – ${formatDisplayDate(sub.end_date)}`
                        : 'Confirmed upon approval'}
                    </p>
                    {payment?.utr_reference && (
                      <p className="mt-1 text-xs text-ink-secondary">
                        UTR: <code className="font-mono font-semibold">{payment.utr_reference}</code>
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  {(sub.status === 'PENDING_PAYMENT' || sub.status === 'REJECTED') && (
                    <Link to={`/app/subscriptions/${sub.id}/pay`}>
                      <Button size="sm">
                        {sub.status === 'REJECTED' ? 'Review & retry payment' : 'Pay via UPI'}
                      </Button>
                    </Link>
                  )}
                  {sub.status === 'ACTIVE' && (
                    <Link to="/app/calendar">
                      <Button variant="secondary" size="sm">
                        <CalendarDays className="h-4 w-4" aria-hidden="true" />
                        View calendar
                      </Button>
                    </Link>
                  )}
                  {['ACTIVE', 'PENDING_VERIFICATION', 'PENDING_PAYMENT'].includes(sub.status) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCancelTarget(sub)}
                    >
                      Request cancellation
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Request subscription cancellation"
        description="Your request will be reviewed by the Healthy Bites owner before changing active status."
      >
        <div className="space-y-4">
          <Textarea
            label="Reason for cancellation"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Share a brief reason..."
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep plan
            </Button>
            <Button
              variant="danger"
              loading={cancelMutation.isPending}
              disabled={reason.trim().length < 5}
              onClick={() => cancelMutation.mutate()}
            >
              Submit request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
