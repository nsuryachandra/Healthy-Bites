import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bike, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import {
  approveRiderApplicationAdmin,
  fetchAllRidersAdmin,
  rejectRiderApplicationAdmin,
  updateRiderAdmin,
} from '@/services/riderService';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminRidersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data: riders = [] } = useQuery({
    queryKey: ['admin-riders'],
    queryFn: fetchAllRidersAdmin,
  });

  const pendingRiders = riders.filter((r) => r.approval_status === 'PENDING');
  const otherRiders = riders.filter((r) => r.approval_status !== 'PENDING');

  const approveMutation = useMutation({
    mutationFn: (riderId) => approveRiderApplicationAdmin({ riderId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-riders'] });
      toast.success('Rider approved', 'They can now sign in under the Rider tab.');
    },
    onError: (err) => toast.error('Approval failed', toUserFriendlyError(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectRiderApplicationAdmin({
        riderId: rejectTarget.id,
        reason: rejectReason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-riders'] });
      setRejectTarget(null);
      setRejectReason('');
      toast.success('Rider application rejected');
    },
    onError: (err) => toast.error('Rejection failed', toUserFriendlyError(err)),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateRiderAdmin(id, { is_active: isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-riders'] });
      toast.success('Rider status updated');
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Riders" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Rider management</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Approve or reject rider sign-ups directly — no invite tokens needed. Deliveries are assigned manually in Admin → Deliveries.
        </p>
      </div>

      {/* Pending Rider Applications */}
      {pendingRiders.length > 0 && (
        <Card variant="clay" className="space-y-4 border border-[#FFC700]/50 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Clock className="h-5 w-5 text-[#B87A14]" />
            Pending rider applications ({pendingRiders.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pendingRiders.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4"
              >
                <div>
                  <Badge label="Pending approval" tone="warning" />
                  <h3 className="mt-2 font-display text-lg font-bold text-ink">{r.full_name}</h3>
                  <p className="text-xs text-ink-secondary">
                    {r.profiles?.email} · {r.phone || r.profiles?.phone || 'No phone'}
                  </p>
                  <p className="text-xs text-ink-muted">{r.vehicle_type || 'Two-Wheeler'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    loading={approveMutation.isPending && approveMutation.variables === r.id}
                    onClick={() => approveMutation.mutate(r.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Approve rider
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setRejectTarget(r);
                      setRejectReason('');
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Approved / Rejected Riders */}
      {otherRiders.length === 0 && pendingRiders.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">
          <Bike className="mx-auto h-8 w-8 text-ink-muted" />
          <p className="mt-2 font-semibold text-ink">No riders signed up yet</p>
          <p className="mt-1">
            Riders can register directly on <strong>/register</strong> under the <strong>Rider</strong> tab. Their accounts show up here as Pending until you approve them.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {otherRiders.map((r) => {
            const activeCount = (r.delivery_assignments || []).filter((a) => a.is_active).length;
            const isRejected = r.approval_status === 'REJECTED';
            return (
              <Card key={r.id} className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-2">
                      {isRejected ? (
                        <Badge label="Rejected" tone="danger" />
                      ) : (
                        <>
                          <Badge label={r.is_active ? 'Approved · Active' : 'Disabled'} tone={r.is_active ? 'success' : 'neutral'} />
                          <Badge label={r.is_available ? 'Online' : 'Offline'} tone={r.is_available ? 'info' : 'neutral'} />
                        </>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold text-ink">{r.full_name}</h2>
                    <p className="text-xs text-ink-secondary">
                      {r.profiles?.email} · {r.phone || r.profiles?.phone || 'No phone'}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {r.vehicle_type}{r.vehicle_number ? ` · ${r.vehicle_number}` : ''} · Active deliveries: {activeCount}
                    </p>
                    {r.review_note && (
                      <p className="mt-1 text-xs text-ink-muted">Note: {r.review_note}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {isRejected ? (
                    <Button
                      size="sm"
                      loading={approveMutation.isPending && approveMutation.variables === r.id}
                      onClick={() => approveMutation.mutate(r.id)}
                    >
                      Approve now
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant={r.is_active ? 'outline' : 'secondary'}
                      onClick={() => toggleActiveMutation.mutate({ id: r.id, isActive: !r.is_active })}
                    >
                      {r.is_active ? 'Deactivate rider' : 'Activate rider'}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject rider — ${rejectTarget?.full_name || ''}`}
      >
        <div className="space-y-4">
          <Textarea
            label="Reason (optional)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Share why this application could not be approved..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={rejectMutation.isPending} onClick={() => rejectMutation.mutate()}>
              Confirm rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
