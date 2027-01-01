import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
  Trash2,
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
                <dd className="font-semibold text-ink">Direct UPI Transfer</dd>
              </div>
            </dl>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-ink">Total payable</span>
              <span className="font-display text-3xl font-extrabold text-forest tabular-nums dark:text-accent">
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
                Your subscription stays pending until the owner verifies your incoming UPI transaction.
              </span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 2: Realistic, trustworthy Direct UPI Transfer screen (no gateway).
 * Generates a live scannable UPI QR code from the owner's configured UPI ID
 * and exact locked INR amount, with one-tap copy controls and receipt preview.
 */
export function SubscriptionPaymentPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: settings } = usePublicBusinessSettings();

  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [fileError, setFileError] = useState('');
  const [generatedQr, setGeneratedQr] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const { data: subscription, isLoading } = useQuery({
    queryKey: ['subscription-detail', id],
    queryFn: () => fetchSubscriptionById(id),
    enabled: Boolean(id),
  });

  const payment = subscription?.payment_records?.[0];
  const item = subscription?.subscription_items?.[0];
  const amountPaise = subscription?.total_amount_paise || 0;
  const amountRupees = (amountPaise / 100).toFixed(2).replace(/\.00$/, '');
  const orderRef = `HB-${String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase()}`;

  const upiIntentUrl = buildUpiIntentUrl({
    upiId: settings?.upi_id,
    payeeName: settings?.upi_display_name || 'Healthy Bites',
    amountPaise,
    note: `${orderRef} ${item?.product_name || 'Healthy Bites'}`,
    ref: orderRef,
  });

  useEffect(() => {
    let active = true;
    if (!upiIntentUrl || settings?.upi_qr_url) {
      setGeneratedQr('');
      return undefined;
    }
    QRCode.toDataURL(upiIntentUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#062C1E', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setGeneratedQr(url);
      })
      .catch(() => {
        if (active) setGeneratedQr('');
      });
    return () => {
      active = false;
    };
  }, [upiIntentUrl, settings?.upi_qr_url]);

  useEffect(() => {
    if (!receiptFile || !receiptFile.type.startsWith('image/')) {
      setReceiptPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(receiptFile);
    setReceiptPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [receiptFile]);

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
      if (!payment) throw new Error('Payment record not found.');
      return submitManualPayment({
        paymentRecordId: payment.id,
        utrReference: values.utrReference,
        payerNote: values.payerNote,
        file: receiptFile,
        userId: user?.id,
      });
    },
    onSuccess: (result) => {
      if (result?.evidenceError) {
        toast.info(
          'UTR submitted — receipt upload failed',
          'Your UTR was saved for review. Retry uploading the screenshot from Payment History.'
        );
      } else {
        toast.success(
          'Payment submitted for verification',
          'We will confirm your UTR against our bank statement shortly.'
        );
      }
      queryClient.invalidateQueries({ queryKey: ['subscription-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['my-subscriptions', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['my-payments', user?.id] });
    },
    onError: (err) => toast.error('Submission failed', toUserFriendlyError(err)),
  });

  const copyText = async (value, label) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      toast.success(`${label} copied`);
      window.setTimeout(() => setCopiedField(''), 1800);
    } catch {
      toast.info('Copy manually', value);
    }
  };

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

  const canSubmit = payment && ['AWAITING_PAYMENT', 'REJECTED'].includes(payment.status);
  const qrImageSrc = settings?.upi_qr_url || generatedQr;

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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageMeta title={`Pay ${formatINR(amountPaise)} — Direct UPI`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/subscriptions" className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to my subscriptions
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tint px-3 py-1 font-mono text-xs font-bold text-ink">
          <Lock className="h-3 w-3 text-[#00A859]" aria-hidden="true" />
          Ref: {orderRef}
        </span>
      </div>

      {/* Header + 3-step honest verification progress */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
            Complete UPI Payment
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {item?.product_name} ({item?.quantity_label}) · 26-day subscription
          </p>
        </div>
        {payment && <Badge {...(PAYMENT_STATUS_META[payment.status] || { label: payment.status })} />}
      </div>

      <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-surface p-2 text-xs font-semibold">
        {[
          { step: '1', label: 'Pay via UPI', active: canSubmit },
          { step: '2', label: 'Submit UTR', active: canSubmit },
          { step: '3', label: 'Bank verification', active: !canSubmit },
        ].map((s) => (
          <li
            key={s.step}
            className={`flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-center ${
              s.active
                ? 'bg-[#062C1E] text-white dark:bg-[#164a35]'
                : 'text-ink-muted'
            }`}
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-extrabold">
              {s.step}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </li>
        ))}
      </ol>

      {!canSubmit ? (
        <Card variant="clay" className="mx-auto max-w-xl p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E6F4EC] text-[#00A859]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-ink">
            {payment?.status === 'APPROVED'
              ? 'Payment confirmed & plan active'
              : 'Submitted for bank verification'}
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {payment?.status === 'APPROVED'
              ? 'Your 26-day subscription is active. Open your calendar to inspect your confirmed delivery schedule.'
              : `We received UTR ${payment?.utr_reference || '—'} for order ${orderRef}. Our team matches every UTR against the incoming UPI credit before activating your plan.`}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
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
          {/* LEFT: Official Direct UPI Transfer Ticket */}
          <Card variant="clay" className="overflow-hidden lg:col-span-5">
            <div className="bg-[#062C1E] px-6 py-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-[0.14em] text-[#A8C49A] uppercase">
                  Amount Payable
                </span>
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10.5px] font-semibold">
                  Zero Gateway Fee
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="font-display text-3xl font-extrabold tracking-[-0.03em] tabular-nums">
                  {formatINR(amountPaise)}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(amountRupees, 'Amount')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/14 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/22"
                >
                  {copiedField === 'Amount' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedField === 'Amount' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-white/65">
                Pay to <strong className="text-white">{settings?.upi_display_name || 'Healthy Bites'}</strong> · Order {orderRef}
              </p>
            </div>

            <div className="space-y-4 p-6">
              {qrImageSrc ? (
                <div className="rounded-2xl border border-border bg-white p-4 text-center">
                  <img
                    src={qrImageSrc}
                    alt={`Scan with any UPI app to pay ${formatINR(amountPaise)}`}
                    className="mx-auto h-52 w-52 object-contain"
                  />
                  <p className="mt-2.5 text-[11px] font-semibold text-[#3F5C50]">
                    Scan with GPay · PhonePe · Paytm · BHIM · Any UPI App
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface-tint px-5 py-8 text-center">
                  <QrCode className="h-11 w-11 text-ink-muted" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-ink">UPI ID not configured yet</p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Add your official UPI ID (and optional QR image) in Admin → Business Settings to enable live scannable QR payments.
                  </p>
                </div>
              )}

              {/* Copyable UPI ID row */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold tracking-wider text-ink-muted uppercase">
                    Official UPI ID
                  </p>
                  <p className="truncate font-mono text-sm font-bold text-ink">
                    {settings?.upi_id || 'Awaiting owner setup'}
                  </p>
                </div>
                {settings?.upi_id && (
                  <button
                    type="button"
                    onClick={() => copyText(settings.upi_id, 'UPI ID')}
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-[#062C1E] shadow-sm hover:bg-[#EFF7F2]"
                  >
                    {copiedField === 'UPI ID' ? <Check className="h-3.5 w-3.5 text-[#00A859]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedField === 'UPI ID' ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>

              {upiIntentUrl && (
                <a href={upiIntentUrl} className="block">
                  <Button variant="primary" size="lg" className="w-full">
                    Pay {formatINR(amountPaise)} in UPI App
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </a>
              )}

              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00A859]" aria-hidden="true" />
                <span>
                  Complete the transfer strictly inside your UPI app. Never share your UPI PIN, OTP, or banking password here.
                </span>
              </p>
            </div>
          </Card>

          {/* RIGHT: Submit Proof Form */}
          <Card variant="clay" className="p-6 lg:col-span-7">
            <h2 className="font-display text-xl font-extrabold text-ink">
              Submit Payment Confirmation
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              After paying <strong>{formatINR(amountPaise)}</strong>, enter the 12-digit UTR / UPI reference number from your payment receipt so we can match it with our bank credit.
            </p>

            {payment?.status === 'REJECTED' && payment.review_note && (
              <div className="mt-4 rounded-2xl border border-red-400/40 bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger-ink)]">
                <strong>Previous submission rejected:</strong> {payment.review_note}
              </div>
            )}

            <form
              onSubmit={handleSubmit((values) => submitMutation.mutate(values))}
              noValidate
              className="mt-5 space-y-4"
            >
              <Input
                label="UPI Transaction ID / UTR Number"
                required
                placeholder="e.g., 423189456012"
                hint="Found in GPay / PhonePe / Paytm → Transaction Details."
                error={errors.utrReference?.message}
                {...register('utrReference')}
              />

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  Payment screenshot (optional)
                </label>

                {receiptFile ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {receiptPreview ? (
                        <img
                          src={receiptPreview}
                          alt="Receipt preview"
                          className="h-12 w-12 shrink-0 rounded-xl border border-border object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-[#062C1E]">
                          PDF
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{receiptFile.name}</p>
                        <p className="text-xs text-ink-muted">
                          {(receiptFile.size / 1024).toFixed(0)} KB · Ready to upload privately
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove screenshot"
                      onClick={() => setReceiptFile(null)}
                      className="rounded-full p-2 text-ink-muted hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-dashed border-border-strong bg-surface-tint px-4 py-6 text-sm text-ink-secondary transition hover:border-[#FF551A]">
                    <Upload className="h-4 w-4 text-[#FF551A]" aria-hidden="true" />
                    <span>Upload JPG, PNG, WebP, or PDF (max 5 MB)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                )}

                {fileError && (
                  <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                    {fileError}
                  </p>
                )}
              </div>

              <Textarea
                label="Note (optional)"
                rows={2}
                placeholder="Payer name or time of transfer (helps faster verification)"
                error={errors.payerNote?.message}
                {...register('payerNote')}
              />

              <Button type="submit" size="lg" className="w-full" loading={submitMutation.isPending}>
                Confirm Payment Submitted
              </Button>

              <p className="text-center text-[11px] text-ink-muted">
                Manual bank verification · Plans activate only after owner approval
              </p>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
