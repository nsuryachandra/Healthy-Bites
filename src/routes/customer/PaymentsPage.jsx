import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, ExternalLink, Upload } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import {
  attachPaymentEvidenceRetry,
  fetchMyPayments,
  getEvidenceSignedUrl,
} from '@/services/paymentsService';
import { validateEvidenceFile } from '@/utils/validation';
import { toUserFriendlyError } from '@/lib/supabase';
import { PAYMENT_STATUS_META } from '@/utils/constants';
import { formatTimestamp } from '@/utils/dates';
import { formatINR } from '@/utils/money';

export function PaymentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [uploadingFor, setUploadingFor] = useState(null);

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['my-payments', user?.id],
    queryFn: () => fetchMyPayments(user?.id),
    enabled: Boolean(user?.id),
  });

  const retryUploadMutation = useMutation({
    mutationFn: ({ paymentRecordId, file }) =>
      attachPaymentEvidenceRetry({ paymentRecordId, userId: user?.id, file }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-payments', user?.id] });
      toast.success('Receipt attached', 'Your screenshot is now stored privately for owner review.');
    },
    onError: (err) => toast.error('Upload failed', toUserFriendlyError(err)),
    onSettled: () => setUploadingFor(null),
  });

  const handleOpenEvidence = async (path) => {
    try {
      const url = await getEvidenceSignedUrl(path);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Could not open receipt', 'Signed link generation failed.');
    }
  };

  const handleRetryFile = (paymentRecordId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateEvidenceFile(file);
    if (!check.valid) {
      toast.error('Invalid file', check.error);
      return;
    }
    setUploadingFor(paymentRecordId);
    retryUploadMutation.mutate({ paymentRecordId, file });
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Payment History" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Payment history</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Track submitted UPI references, owner review status, and rejection notes.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-52" />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payment records yet"
          description="When you subscribe to a 26-day plan, your UPI payment details and verification status appear here."
          action={<Link to="/plans"><Button>Explore plans</Button></Link>}
        />
      ) : (
        <div className="space-y-4">
          {payments.map((pay) => {
            const subItem = pay.subscriptions?.subscription_items?.[0];
            const evidence = pay.payment_evidence?.[0];
            return (
              <Card key={pay.id} variant="clay" className="p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <Badge {...(PAYMENT_STATUS_META[pay.status] || { label: pay.status })} />
                    <h2 className="font-display text-lg font-bold text-ink">
                      {subItem?.product_name || '26-Day Subscription'}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      UTR: <code className="font-mono font-semibold text-ink">{pay.utr_reference || 'Not submitted'}</code>
                      {pay.submitted_at && ` · Submitted ${formatTimestamp(pay.submitted_at)}`}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-display text-2xl font-extrabold text-forest dark:text-accent">
                      {formatINR(pay.amount_paise)}
                    </p>
                    <p className="text-[11px] text-ink-muted">Manual UPI</p>
                  </div>
                </div>

                {pay.review_note && (
                  <div className="mt-4 rounded-2xl bg-surface-tint p-3.5 text-xs text-ink-secondary">
                    <strong className="text-ink">Owner note:</strong> {pay.review_note}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4">
                  {['AWAITING_PAYMENT', 'REJECTED'].includes(pay.status) && (
                    <Link to={`/app/subscriptions/${pay.subscription_id}/pay`}>
                      <Button size="sm">
                        {pay.status === 'REJECTED' ? 'Retry UPI submission' : 'Submit UPI payment'}
                      </Button>
                    </Link>
                  )}
                  {evidence ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEvidence(evidence.storage_path)}
                    >
                      View uploaded receipt
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : ['SUBMITTED', 'UNDER_REVIEW'].includes(pay.status) ? (
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface-tint px-4 py-1.5 text-xs font-semibold text-ink hover:border-brand">
                      <Upload className="h-3.5 w-3.5 text-forest dark:text-accent" aria-hidden="true" />
                      {uploadingFor === pay.id ? 'Uploading...' : 'Attach / retry receipt'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        disabled={uploadingFor === pay.id}
                        onChange={(e) => handleRetryFile(pay.id, e)}
                      />
                    </label>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
