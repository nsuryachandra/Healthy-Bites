import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MapPin,
  QrCode,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { PageLoader } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { useProductBySlug, usePublicBusinessSettings } from '@/hooks/useBusinessData';
import { fetchMyAddresses } from '@/services/profileService';
import { createSubscriptionOrder, fetchSubscriptionById } from '@/services/subscriptionsService';
import { submitManualPayment } from '@/services/paymentsService';
import { buildUpiIntentUrl } from '@/lib/native';
import { formatINR } from '@/utils/money';
import { getTodayInTimezone } from '@/utils/dates';
import { paymentSubmissionSchema, validateEvidenceFile } from '@/utils/validation';
import { PAYMENT_STATUS_META } from '@/utils/constants';
import { toUserFriendlyError } from '@/lib/supabase';

/**
 * Step 1: Select delivery address & optional start date -> creates PENDING_PAYMENT order.
 */
export function CheckoutPage() {
  const { planSlug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isConfigured } = useAuth();
  const queryClient = useQueryClient();

  const { data: product, isLoading: productLoading } = useProductBySlug(planSlug);
  const { data: addresses = [], isLoading: addrLoading } = useQuery({
    queryKey: ['my-addresses', user?.id],
    queryFn: () => fetchMyAddresses(user?.id),
    enabled: Boolean(user?.id),
  });

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [preferredStartDate, setPreferredStartDate] = useState('');

  const activeAddressId =
    selectedAddressId || addresses.find((a) => a.is_default)?.id || addresses[0]?.id || '';

  const orderMutation = useMutation({
    mutationFn: () =>
      createSubscriptionOrder({
        productId: product.id,
        addressId: activeAddressId,
        preferredStartDate: preferredStartDate || null,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['my-subscriptions', user?.id] });
      toast.success('Order reserved', 'Now complete UPI payment and submit your UTR.');
      navigate(`/app/subscriptions/${result.subscription_id}/pay`, { replace: true });
    },
    onError: (err) => toast.error('Could not create subscription', toUserFriendlyError(err)),
  });

  if (productLoading || addrLoading) return <PageLoader label="Preparing checkout..." />;

  if (!product) {
    return (
      <EmptyState
        title="Plan not found"
        description="Please pick a valid 26-day subscription plan."
        action={<Link to="/plans"><Button>Browse plans</Button></Link>}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageMeta title={`Subscribe — ${product.name}`} />
      <Link to={`/plans/${product.slug}`} className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to plan details
      </Link>

      <h1 className="font-display text-3xl font-extrabold text-ink">
        Subscription checkout
      </h1>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <Card variant="clay" className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <MapPin className="h-5 w-5 text-forest dark:text-accent" />
                Delivery address
              </h2>
              <Link to="/app/profile" className="text-xs font-semibold text-forest hover:underline dark:text-accent">
                Manage addresses
              </Link>
            </div>

            {addresses.length === 0 ? (
              <div className="rounded-2xl bg-surface-tint p-5 text-sm text-ink-secondary">
                <p>No saved delivery address found. Add one in your Profile first.</p>
                <Link to="/app/profile" className="mt-3 inline-block">
                  <Button size="sm">Add delivery address</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {addresses.map((addr) => {
                  const selected = activeAddressId === addr.id;
                  return (
                    <label
                      key={addr.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                        selected
                          ? 'border-brand bg-surface-tint'
                          : 'border-border bg-surface hover:border-border-strong'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={selected}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 accent-[#234B37]"
                      />
                      <div className="text-sm">
                        <p className="font-bold text-ink">
                          {addr.label} · {addr.recipient_name}
                        </p>
                        <p className="text-ink-secondary">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} —{' '}
                          {addr.postal_code}
                        </p>
                        <p className="text-xs text-ink-muted">Phone: {addr.phone}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>

          <Card variant="soft" className="p-6 space-y-3">
            <Input
              label="Preferred start date (optional)"
              type="date"
              min={getTodayInTimezone()}
              value={preferredStartDate}
              onChange={(e) => setPreferredStartDate(e.target.value)}
              hint="Actual 26-day dates are confirmed by the owner when approving your UPI payment."
            />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card variant="clay" className="p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-ink">Order summary</h2>
            <dl className="space-y-3 text-sm border-b border-border pb-4">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Plan</dt>
                <dd className="font-semibold text-ink">{product.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Portion</dt>
                <dd className="font-semibold text-ink">{product.quantity_label}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Service period</dt>
                <dd className="font-semibold text-ink">{product.service_period_days || 26} days</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Payment method</dt>
                <dd className="font-semibold text-ink">Manual UPI (owner verified)</dd>
              </div>
            </dl>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-ink">Total payable</span>
              <span className="font-display text-3xl font-extrabold text-forest dark:text-accent">
                {formatINR(product.price_paise)}
              </span>
            </div>

            <Button
              size="lg"
              className="w-full"
              loading={orderMutation.isPending}
              disabled={!isConfigured || !activeAddressId}
              onClick={() => orderMutation.mutate()}
            >
              Proceed to UPI payment
            </Button>

            <p className="flex items-start gap-2 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-accent" />
              <span>
                Your subscription will stay pending until the owner manually checks your incoming
                UPI transaction and approves payment.
              </span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 2: Display configured owner UPI QR + UPI ID, accept UTR + optional private receipt upload.
 */
export function SubscriptionPaymentPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: settings } = usePublicBusinessSettings();
  const [receiptFile, setReceiptFile] = useState(null);
  const [fileError, setFileError] = useState('');

  const { data: subscription, isLoading } = useQuery({
    queryKey: ['subscription-detail', id],
    queryFn: () => fetchSubscriptionById(id),
    enabled: Boolean(id),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(paymentSubmissionSchema),
    defaultValues: { utrReference: '', payerNote: '' },
  });

  const submitMutation = useMutation({
    mutationFn: async (values) => {
      const payment = subscription?.payment_records?.[0];
      if (!payment) throw new Error('Payment record not found.');
      return submitManualPayment({
        paymentRecordId: payment.id,
        utrReference: values.utrReference,
        payerNote: values.payerNote,
        file: receiptFile,
        userId: user?.id,
      });
    },
    onSuccess: () => {
      toast.success(
        'Payment submitted for review',
        'The owner will verify your UTR against the incoming transaction.'
      );
      queryClient.invalidateQueries({ queryKey: ['subscription-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['my-subscriptions', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['my-payments', user?.id] });
    },
    onError: (err) => toast.error('Submission failed', toUserFriendlyError(err)),
  });

  if (isLoading) return <PageLoader label="Loading UPI payment details..." />;

  if (!subscription) {
    return (
      <EmptyState
        title="Subscription not found"
        description="Return to your subscriptions list to continue."
        action={<Link to="/app/subscriptions"><Button>My subscriptions</Button></Link>}
      />
    );
  }

  const payment = subscription.payment_records?.[0];
  const item = subscription.subscription_items?.[0];
  const canSubmit = payment && ['AWAITING_PAYMENT', 'REJECTED'].includes(payment.status);

  const upiIntentUrl = buildUpiIntentUrl({
    upiId: settings?.upi_id,
    payeeName: settings?.upi_display_name || 'Healthy Bites',
    amountPaise: subscription.total_amount_paise,
    note: `${item?.product_name || 'Healthy Bites'} 26-day plan`,
    ref: payment?.id?.slice(0, 12),
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    const check = validateEvidenceFile(file);
    if (!check.valid) {
      setFileError(check.error);
      setReceiptFile(null);
      return;
    }
    setFileError('');
    setReceiptFile(file);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageMeta title="UPI Payment Instructions" />
      <Link to="/app/subscriptions" className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to my subscriptions
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Manual UPI Payment</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {item?.product_name} ({item?.quantity_label}) · 26-day service period
          </p>
        </div>
        {payment && <Badge {...(PAYMENT_STATUS_META[payment.status] || { label: payment.status })} />}
      </div>

      {!canSubmit ? (
        <Card variant="clay" className="p-8 text-center space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-forest dark:text-accent" />
          <h2 className="font-display text-2xl font-bold text-ink">
            {payment?.status === 'APPROVED'
              ? 'Payment verified & approved!'
              : 'Pending owner verification'}
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-secondary">
            {payment?.status === 'APPROVED'
              ? 'Your 26-day subscription is active. Open your calendar to inspect your confirmed dates.'
              : `Submitted UTR: ${payment?.utr_reference || '—'}. An uploaded screenshot alone does not verify payment — the owner will confirm receipt before activating your subscription.`}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/app/payments">
              <Button variant="outline">View payment history</Button>
            </Link>
            {payment?.status === 'APPROVED' && (
              <Link to="/app/calendar">
                <Button>Open calendar</Button>
              </Link>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* UPI QR + ID */}
          <Card variant="clay" className="p-6 space-y-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink">1. Pay exact amount</h2>
              <span className="font-display text-2xl font-extrabold text-forest dark:text-accent">
                {formatINR(subscription.total_amount_paise)}
              </span>
            </div>

            {settings?.upi_qr_url ? (
              <div className="overflow-hidden rounded-2xl border border-border bg-white p-3">
                <img
                  src={settings.upi_qr_url}
                  alt="Owner UPI QR code for Healthy Bites"
                  className="mx-auto max-h-64 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface-tint px-5 py-10 text-center">
                <QrCode className="h-12 w-12 text-ink-muted" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-ink">UPI QR awaiting owner setup</p>
                <p className="mt-1 text-xs text-ink-secondary">
                  The owner must upload the official UPI QR image and UPI ID in Admin → Business Settings.
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-surface-tint p-4 text-sm">
              <p className="text-xs font-semibold text-ink-muted">Configured UPI ID</p>
              <p className="mt-1 font-mono text-sm font-bold text-ink break-all">
                {settings?.upi_id || 'Not configured yet'}
              </p>
            </div>

            {upiIntentUrl && (
              <a href={upiIntentUrl} className="block">
                <Button variant="accent" className="w-full">
                  Open UPI app
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Button>
              </a>
            )}

            <p className="text-xs text-ink-muted">
              Never enter or share your UPI PIN, OTP, or banking password on this website. Pay only
              inside your trusted UPI app.
            </p>
          </Card>

          {/* UTR Submission Form */}
          <Card variant="clay" className="p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-ink">2. Submit transaction reference</h2>
            {payment?.status === 'REJECTED' && payment.review_note && (
              <div className="mt-3 rounded-2xl border border-red-400/40 bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger-ink)]">
                <strong>Previous rejection reason:</strong> {payment.review_note}
              </div>
            )}

            <form
              onSubmit={handleSubmit((values) => submitMutation.mutate(values))}
              noValidate
              className="mt-5 space-y-4"
            >
              <Input
                label="UPI transaction reference / UTR number"
                required
                placeholder="e.g., 423189456012"
                hint="Found in your UPI app transaction receipt. Must be unique."
                error={errors.utrReference?.message}
                {...register('utrReference')}
              />

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  Payment screenshot (optional)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border-strong bg-surface-tint px-4 py-5 text-sm text-ink-secondary transition hover:border-brand">
                  <Upload className="h-4 w-4 text-forest dark:text-accent" aria-hidden="true" />
                  <span>{receiptFile ? receiptFile.name : 'Upload JPG, PNG, WebP, or PDF (max 5 MB)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                {fileError && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                    {fileError}
                  </p>
                )}
                <p className="text-xs text-ink-muted">
                  Stored in private encrypted storage. A screenshot alone never marks a payment verified.
                </p>
              </div>

              <Textarea
                label="Optional note for the owner"
                rows={3}
                placeholder="Any helpful reference info (payer name, time of payment)"
                error={errors.payerNote?.message}
                {...register('payerNote')}
              />

              <Button type="submit" size="lg" className="w-full" loading={submitMutation.isPending}>
                Submit payment for owner verification
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
