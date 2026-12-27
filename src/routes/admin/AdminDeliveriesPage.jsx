import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { fetchDeliveriesAdmin, updateDeliveryStatusAdmin } from '@/services/deliveriesService';
import { DELIVERY_STATUS, DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminDeliveriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const [nextStatus, setNextStatus] = useState('COMPLETED');
  const [rescheduledDate, setRescheduledDate] = useState('');
  const [notes, setNotes] = useState('');

  const { data: deliveries = [] } = useQuery({
    queryKey: ['admin-deliveries', statusFilter, dateFilter],
    queryFn: () => fetchDeliveriesAdmin({ status: statusFilter, date: dateFilter }),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateDeliveryStatusAdmin({
        deliveryId: editing.id,
        status: nextStatus,
        notes,
        rescheduledDate: nextStatus === 'RESCHEDULED' ? rescheduledDate : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview-metrics'] });
      setEditing(null);
      toast.success('Delivery updated', 'Customer has been notified.');
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Delivery Management" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Delivery management</h1>

      <Card variant="soft" className="grid gap-4 p-4 sm:grid-cols-3">
        <Input label="Filter by date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        <Select label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {Object.keys(DELIVERY_STATUS).map((k) => (
            <option key={k} value={k}>{DELIVERY_STATUS_META[k]?.label || k}</option>
          ))}
        </Select>
        <div className="flex items-end">
          <Button variant="outline" onClick={() => { setDateFilter(''); setStatusFilter(''); }}>
            Clear filters
          </Button>
        </div>
      </Card>

      <Card variant="clay" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-tint text-xs font-bold tracking-wider text-ink-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {deliveries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-ink-secondary">
                    No delivery records match this filter.
                  </td>
                </tr>
              ) : (
                deliveries.map((del) => (
                  <tr key={del.id} className="hover:bg-surface-tint/40">
                    <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap">
                      {formatDisplayDate(del.scheduled_date)}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-ink">{del.profiles?.full_name}</p>
                      <p className="text-xs text-ink-muted">{del.profiles?.phone || del.profiles?.email}</p>
                    </td>
                    <td className="px-5 py-4 text-ink-secondary">
                      {del.subscriptions?.subscription_items?.[0]?.product_name || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <Badge {...(DELIVERY_STATUS_META[del.status] || { label: del.status })} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(del);
                          setNextStatus(del.status);
                          setNotes(del.notes || '');
                          setRescheduledDate(del.scheduled_date || '');
                        }}
                      >
                        Update
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Update delivery status">
        <div className="space-y-4">
          <Select label="Status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
            {Object.keys(DELIVERY_STATUS).map((k) => (
              <option key={k} value={k}>{DELIVERY_STATUS_META[k]?.label || k}</option>
            ))}
          </Select>
          {nextStatus === 'RESCHEDULED' && (
            <Input
              label="New delivery date"
              type="date"
              required
              value={rescheduledDate}
              onChange={(e) => setRescheduledDate(e.target.value)}
            />
          )}
          <Textarea label="Delivery notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
              Save &amp; notify customer
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
