import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import {
  fetchAdminCancellationRequests,
  fetchAdminSubscriptions,
  regenerateSubscriptionDeliveries,
  resolveCancellationRequest,
} from '@/services/adminService';
import { SUBSCRIPTION_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';
import { formatINR } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';
import { cn } from '@/lib/cn';

const STATUS_OPTS = ['', 'ACTIVE', 'PENDING_VERIFICATION', 'PENDING_PAYMENT', 'CANCELLED', 'REJECTED'];

export function AdminSubscriptionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');

  const { data: subscriptions = [] } = useQuery({
    queryKey: ['admin-subscriptions', status],
    queryFn: () => fetchAdminSubscriptions(status),
  });

  const { data: cancellations = [] } = useQuery({
    queryKey: ['admin-cancellations'],
    queryFn: fetchAdminCancellationRequests,
  });

  const resolveMutation = useMutation({
    mutationFn: resolveCancellationRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cancellations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      toast.success('Cancellation request updated');
    },
    onError: (err) => toast.error('Action failed', toUserFriendlyError(err)),
  });

  const regenMutation = useMutation({
    mutationFn: regenerateSubscriptionDeliveries,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      toast.success(
        'Delivery schedule synced',
        `Created ${res?.created ?? 0} missing delivery row(s). Total: ${res?.total ?? 0}.`
      );
    },
    onError: (err) => toast.error('Could not generate deliveries', toUserFriendlyError(err)),
  });

  const pendingCancellations = cancellations.filter((c) => c.status === 'PENDING');

  return (
    <div className="space-y-6">
      <PageMeta title="Manage Subscriptions" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Subscriptions</h1>

      {pendingCancellations.length > 0 && (
        <Card variant="tint" className="p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-ink">
            Pending cancellation requests ({pendingCancellations.length})
          </h2>
          {pendingCancellations.map((req) => (
            <div key={req.id} className="flex flex-col justify-between gap-3 rounded-2xl bg-surface p-4 sm:flex-row sm:items-center">
              <div className="text-sm">
                <p className="font-bold text-ink">
                  {req.profiles?.full_name} — {req.subscriptions?.subscription_items?.[0]?.product_name}
                </p>
                <p className="text-xs text-ink-secondary">Reason: {req.reason}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => resolveMutation.mutate({ requestId: req.id, status: 'APPROVED' })}
                >
                  Approve cancel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => resolveMutation.mutate({ requestId: req.id, status: 'REJECTED' })}
                >
                  Decline
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTS.map((opt) => (
          <button
            key={opt || 'ALL'}
            type="button"
            onClick={() => setStatus(opt)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              status === opt
                ? 'bg-brand text-brand-ink'
                : 'border border-border-strong bg-surface text-ink-secondary hover:bg-surface-tint'
            )}
          >
            {opt === '' ? 'All' : SUBSCRIPTION_STATUS_META[opt]?.label || opt}
          </button>
        ))}
      </div>

      <Card variant="clay" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-tint text-xs font-bold tracking-wider text-ink-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Dates</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Schedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subscriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-ink-secondary">
                    No subscriptions found.
                  </td>
                </tr>
              ) : (
                subscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-surface-tint/40">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-ink">{sub.profiles?.full_name || '—'}</p>
                      <p className="text-xs text-ink-muted">{sub.profiles?.email}</p>
                    </td>
                    <td className="px-5 py-4 text-ink-secondary">
                      {sub.subscription_items?.[0]?.product_name || '—'}
                    </td>
                    <td className="px-5 py-4 font-semibold text-ink">
                      {formatINR(sub.total_amount_paise)}
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-secondary whitespace-nowrap">
                      {sub.start_date
                        ? `${formatDisplayDate(sub.start_date)} – ${formatDisplayDate(sub.end_date)}`
                        : 'Pending approval'}
                    </td>
                    <td className="px-5 py-4">
                      <Badge {...(SUBSCRIPTION_STATUS_META[sub.status] || { label: sub.status })} />
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      {sub.status === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={regenMutation.isPending && regenMutation.variables === sub.id}
                          onClick={() => regenMutation.mutate(sub.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Recover deliveries
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
