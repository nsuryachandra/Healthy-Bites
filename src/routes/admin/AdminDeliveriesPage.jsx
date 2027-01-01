import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { fetchDeliveriesAdmin, updateDeliveryStatusAdmin } from '@/services/deliveriesService';
import {
  assignDeliveryRiderAdmin,
  completeDeliveryOverrideAdmin,
  fetchAllRidersAdmin,
} from '@/services/riderService';
import { DELIVERY_STATUS, DELIVERY_STATUS_META } from '@/utils/constants';
import { formatDisplayDate } from '@/utils/dates';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminDeliveriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');

  const [editing, setEditing] = useState(null);
  const [nextStatus, setNextStatus] = useState('COMPLETED');
  const [rescheduledDate, setRescheduledDate] = useState('');
  const [notes, setNotes] = useState('');

  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [assignReason, setAssignReason] = useState('');

  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');

  const { data: deliveries = [] } = useQuery({
    queryKey: ['admin-deliveries', statusFilter, dateFilter],
    queryFn: () => fetchDeliveriesAdmin({ status: statusFilter, date: dateFilter }),
  });

  const { data: riders = [] } = useQuery({
    queryKey: ['admin-riders'],
    queryFn: fetchAllRidersAdmin,
  });

  const activeRiders = useMemo(() => riders.filter((r) => r.is_active), [riders]);

  const filteredDeliveries = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return deliveries;
    return deliveries.filter((del) => {
      const cust = `${del.profiles?.full_name || ''} ${del.profiles?.email || ''} ${del.profiles?.phone || ''}`.toLowerCase();
      const meal = (del.subscriptions?.subscription_items?.[0]?.product_name || '').toLowerCase();
      const subId = (del.subscription_id || '').toLowerCase();
      return cust.includes(q) || meal.includes(q) || subId.includes(q);
    });
  }, [deliveries, searchFilter]);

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

  const assignMutation = useMutation({
    mutationFn: () =>
      assignDeliveryRiderAdmin({
        deliveryId: assignTarget.id,
        riderId: selectedRiderId,
        reason: assignReason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['admin-riders'] });
      setAssignTarget(null);
      setSelectedRiderId('');
      setAssignReason('');
      toast.success('Rider assigned', 'Delivery offer sent to rider portal.');
    },
    onError: (err) => toast.error('Assignment failed', toUserFriendlyError(err)),
  });

  const overrideMutation = useMutation({
    mutationFn: () =>
      completeDeliveryOverrideAdmin({
        deliveryId: overrideTarget.id,
        reason: overrideReason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview-metrics'] });
      setOverrideTarget(null);
      setOverrideReason('');
      toast.success('Delivery completed via override', 'Action recorded in audit log.');
    },
    onError: (err) => toast.error('Override failed', toUserFriendlyError(err)),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Delivery Management" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Delivery management</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Filter daily deliveries, assign or reassign riders, update status, or perform audited OTP overrides.
        </p>
      </div>

      <Card variant="soft" className="grid gap-4 p-4 sm:grid-cols-4">
        <Input
          label="Customer / meal / sub ID"
          placeholder="Search..."
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
        />
        <Input label="Filter by date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        <Select label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {Object.keys(DELIVERY_STATUS).map((k) => (
            <option key={k} value={k}>{DELIVERY_STATUS_META[k]?.label || k}</option>
          ))}
        </Select>
        <div className="flex items-end">
          <Button
            variant="outline"
            onClick={() => {
              setDateFilter('');
              setStatusFilter('');
              setSearchFilter('');
            }}
          >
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
                <th className="px-5 py-3.5">Plan / Window</th>
                <th className="px-5 py-3.5">Rider</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDeliveries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-ink-secondary">
                    No delivery records match this filter.
                  </td>
                </tr>
              ) : (
                filteredDeliveries.map((del) => {
                  const activeAssignment = (del.delivery_assignments || []).find((a) => a.is_active);
                  const isFinal = ['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(del.status);
                  return (
                    <tr key={del.id} className="hover:bg-surface-tint/40">
                      <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap">
                        {formatDisplayDate(del.scheduled_date)}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-ink">{del.profiles?.full_name}</p>
                        <p className="text-xs text-ink-muted">{del.profiles?.phone || del.profiles?.email}</p>
                      </td>
                      <td className="px-5 py-4 text-ink-secondary">
                        <p>{del.subscriptions?.subscription_items?.[0]?.product_name || '—'}</p>
                        {del.subscriptions?.delivery_window && (
                          <p className="text-[11px] text-ink-muted">{del.subscriptions.delivery_window}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-ink-secondary">
                        {activeAssignment?.riders?.full_name ? (
                          <span className="font-semibold text-ink">{activeAssignment.riders.full_name}</span>
                        ) : (
                          <span className="text-ink-muted">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <Badge {...(DELIVERY_STATUS_META[del.status] || { label: del.status })} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {!isFinal && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setAssignTarget(del);
                                  setSelectedRiderId(activeAssignment?.rider_id || '');
                                  setAssignReason('');
                                }}
                              >
                                <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                                {activeAssignment ? 'Reassign' : 'Assign'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setOverrideTarget(del);
                                  setOverrideReason('');
                                }}
                              >
                                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                Override
                              </Button>
                            </>
                          )}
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
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Update Status Modal */}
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

      {/* Assign / Reassign Rider Modal */}
      <Modal open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} title="Assign or reassign rider">
        <div className="space-y-4">
          <Select
            label="Select active rider"
            value={selectedRiderId}
            onChange={(e) => setSelectedRiderId(e.target.value)}
          >
            <option value="">Choose a rider...</option>
            {activeRiders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.full_name} {r.is_available ? '(Available)' : '(Offline)'} · {r.vehicle_type || 'Rider'}
              </option>
            ))}
          </Select>
          {activeRiders.length === 0 && (
            <p className="text-xs text-ink-muted">
              No active riders yet. Invite a rider in Admin → Settings or manage riders in Admin → Riders.
            </p>
          )}
          <Textarea
            label="Assignment / reassignment note (optional)"
            value={assignReason}
            onChange={(e) => setAssignReason(e.target.value)}
            placeholder="e.g., Reassigned due to route delay"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button
              disabled={!selectedRiderId}
              loading={assignMutation.isPending}
              onClick={() => assignMutation.mutate()}
            >
              Confirm assignment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual OTP Override Modal */}
      <Modal open={Boolean(overrideTarget)} onClose={() => setOverrideTarget(null)} title="Manual delivery OTP override">
        <div className="space-y-4">
          <p className="rounded-2xl bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-ink)]">
            This marks the delivery as <strong>DELIVERED</strong> without customer OTP verification. A mandatory
            reason is permanently written to <code>admin_audit_logs</code>.
          </p>
          <Textarea
            label="Mandatory override reason"
            required
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Explain why OTP could not be verified (min 5 characters)"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOverrideTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={overrideReason.trim().length < 5}
              loading={overrideMutation.isPending}
              onClick={() => overrideMutation.mutate()}
            >
              Complete with override
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
