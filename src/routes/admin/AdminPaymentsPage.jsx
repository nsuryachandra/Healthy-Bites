import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, ExternalLink, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { exportRecordsToCsv, fetchAdminPayments } from '@/services/adminService';
import {
  approvePaymentAdmin,
  getEvidenceSignedUrl,
  rejectPaymentAdmin,
} from '@/services/paymentsService';
import { PAYMENT_STATUS_META } from '@/utils/constants';
import { formatTimestamp, getTodayInTimezone } from '@/utils/dates';
import { formatINR } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';
import { cn } from '@/lib/cn';

const TABS = ['SUBMITTED', 'APPROVED', 'REJECTED', ''];

export function AdminPaymentsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('SUBMITTED');
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [startDate, setStartDate] = useState(() => getTodayInTimezone());

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['admin-payments', statusFilter],
    queryFn: () => fetchAdminPayments(statusFilter),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    queryClient.invalidateQueries({ queryKey: ['admin-overview-metrics'] });
    queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit-logs-recent'] });
  };

  const approveMutation = useMutation({
    mutationFn: () =>
      approvePaymentAdmin({
        paymentRecordId: approveTarget.id,
        reviewNote,
        startDate: startDate || null,
      }),
    onSuccess: (res) => {
      toast.success(
        res?.already_approved ? 'Already approved' : 'Payment approved & activated',
        `Subscription dates active (${res?.start_date} → ${res?.end_date}).`
      );
      setApproveTarget(null);
      setReviewNote('');
      refreshAll();
    },
    onError: (err) => toast.error('Approval failed', toUserFriendlyError(err)),
  });

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectPaymentAdmin({
        paymentRecordId: rejectTarget.id,
        reviewNote,
      }),
    onSuccess: () => {
      toast.success('Payment rejected', 'Customer has been notified with your review note.');
      setRejectTarget(null);
      setReviewNote('');
      refreshAll();
    },
    onError: (err) => toast.error('Rejection failed', toUserFriendlyError(err)),
  });

  const handleViewEvidence = async (path) => {
    try {
      const signed = await getEvidenceSignedUrl(path);
      if (signed) window.open(signed, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error('Could not access private evidence', toUserFriendlyError(err));
    }
  };

  const handleExport = () => {
    exportRecordsToCsv(
      `healthy-bites-payments-${statusFilter || 'all'}.csv`,
      ['Payment ID', 'Customer', 'Email', 'Plan', 'Amount INR', 'UTR', 'Status', 'Submitted At'],
      payments.map((p) => [
        p.id,
        p.profiles?.full_name || '',
        p.profiles?.email || '',
        p.subscriptions?.subscription_items?.[0]?.product_name || '',
        (Number(p.amount_paise) / 100).toFixed(2),
        p.utr_reference || '',
        p.status,
        p.submitted_at || p.created_at,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Payment Review Queue" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Payment verification</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Always verify the incoming bank/UPI transaction before approving. Never trust screenshots alone.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={payments.length === 0}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((key) => (
          <button
            key={key || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer',
              statusFilter === key
                ? 'bg-brand text-brand-ink'
                : 'border border-border-strong bg-surface text-ink-secondary hover:bg-surface-tint'
            )}
          >
            {key === '' ? 'All payments' : PAYMENT_STATUS_META[key]?.label || key}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-ink-secondary">Loading payment records...</Card>
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No payments in this queue"
          description="New customer UPI submissions appear here automatically for verification."
        />
      ) : (
        <div className="space-y-4">
          {payments.map((pay) => {
            const subItem = pay.subscriptions?.subscription_items?.[0];
            const evidence = pay.payment_evidence?.[0];
            const pending = ['SUBMITTED', 'UNDER_REVIEW'].includes(pay.status);
            return (
              <Card key={pay.id} variant="clay" className="p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge {...(PAYMENT_STATUS_META[pay.status] || { label: pay.status })} />
                      <span className="font-mono text-xs font-bold text-ink">
                        UTR: {pay.utr_reference || '—'}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-ink">
                      {pay.profiles?.full_name || 'Customer'} — {subItem?.product_name || 'Subscription'}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      {pay.profiles?.email} · {pay.profiles?.phone || 'No phone'} · Submitted{' '}
                      {formatTimestamp(pay.submitted_at || pay.created_at)}
                    </p>
                    {pay.payer_note && (
                      <p className="text-xs text-ink-secondary">Customer note: {pay.payer_note}</p>
                    )}
                    {pay.review_note && (
                      <p className="text-xs text-ink-secondary">
                        <strong>Review note:</strong> {pay.review_note}
                      </p>
                    )}
                  </div>
                  <div className="lg:text-right">
                    <p className="font-display text-2xl font-extrabold text-forest dark:text-accent">
                      {formatINR(pay.amount_paise)}
                    </p>
                    <p className="text-[11px] text-ink-muted">26-day plan</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
                  {evidence && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewEvidence(evidence.storage_path)}
                    >
                      View private screenshot
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                  {pending && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => {
                          setReviewNote('');
                          setApproveTarget(pay);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve &amp; Activate
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setReviewNote('');
                          setRejectTarget(pay);
                        }}
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Approve Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title="Approve payment & activate subscription"
        description="Confirm that the exact INR amount has settled in your bank/UPI account."
      >
        {approveTarget && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-surface-tint p-4 text-sm">
              <p><strong>Amount:</strong> {formatINR(approveTarget.amount_paise)}</p>
              <p><strong>UTR:</strong> <code className="font-mono">{approveTarget.utr_reference}</code></p>
              <p><strong>Customer:</strong> {approveTarget.profiles?.full_name} ({approveTarget.profiles?.email})</p>
            </div>
            <Input
              label="Subscription start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              hint="26-day end date is calculated automatically inside PostgreSQL."
            />
            <Textarea
              label="Internal review note (optional)"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Matched bank statement entry..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button>
              <Button loading={approveMutation.isPending} onClick={() => approveMutation.mutate()}>
                Confirm approval
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject payment verification"
        description="The customer will see this reason and can retry with a corrected UTR reference."
      >
        <div className="space-y-4">
          <Textarea
            label="Reason for rejection"
            required
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="e.g., UTR not found in incoming transactions or amount mismatch."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={reviewNote.trim().length < 3}
              loading={rejectMutation.isPending}
              onClick={() => rejectMutation.mutate()}
            >
              Reject payment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
