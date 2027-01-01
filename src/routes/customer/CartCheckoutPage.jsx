import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/features/cart/CartContext';
import { usePublicProducts } from '@/hooks/useBusinessData';
import { fetchMyAddresses } from '@/services/profileService';
import { checkServiceability } from '@/services/zonesService';
import { createMultiSubscriptionBatch } from '@/services/paymentsService';
import { DELIVERY_WINDOWS } from '@/utils/constants';
import { getTodayInTimezone } from '@/utils/dates';
import { formatINR } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';

export function CartCheckoutPage() {
  const { user, isConfigured } = useAuth();
  const { items, totalPaise, addItem, updateItem, removeItem, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: products = [] } = usePublicProducts();
  const { data: addresses = [] } = useQuery({
    queryKey: ['my-addresses', user?.id],
    queryFn: () => fetchMyAddresses(user?.id),
    enabled: Boolean(user?.id),
  });

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const activeAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.is_default) ||
    addresses[0] ||
    null;

  const { data: zoneStatus } = useQuery({
    queryKey: ['serviceability', activeAddress?.id, activeAddress?.latitude, activeAddress?.longitude, activeAddress?.postal_code],
    queryFn: () =>
      checkServiceability({
        lat: activeAddress?.latitude,
        lng: activeAddress?.longitude,
        postalCode: activeAddress?.postal_code,
      }),
    enabled: Boolean(activeAddress),
  });

  const batchMutation = useMutation({
    mutationFn: () =>
      createMultiSubscriptionBatch({
        items,
        addressId: activeAddress.id,
      }),
    onSuccess: (res) => {
      clearCart();
      queryClient.invalidateQueries({ queryKey: ['my-subscriptions', user?.id] });
      toast.success(
        `${res.count} independent subscription(s) reserved`,
        'Submit your shared UPI transaction reference to request activation.'
      );
      const firstSub = res.subscription_ids?.[0];
      navigate(firstSub ? `/app/subscriptions/${firstSub}/pay` : '/app/subscriptions');
    },
    onError: (err) => toast.error('Checkout blocked', toUserFriendlyError(err)),
  });

  const blockedByZone =
    Boolean(zoneStatus?.zones_configured) && !zoneStatus?.serviceable;

  return (
    <div className="space-y-6">
      <PageMeta title="Subscription Cart" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#FF551A] uppercase">
            Multi-Subscription Checkout
          </p>
          <h1 className="font-display text-3xl font-extrabold text-ink">Your 26-day plan cart</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Combine multiple plans (e.g., Fruit Box morning, Juice afternoon, Chicken Bowl evening) in one checkout. Each subscription keeps its own independent schedule and history.
          </p>
        </div>
      </div>

      {/* Quick add bar from live database catalogue */}
      {products.length > 0 && (
        <Card variant="soft" className="p-4">
          <p className="mb-3 text-xs font-bold tracking-wider text-ink-muted uppercase">
            Add a 26-day plan
          </p>
          <div className="flex flex-wrap gap-2">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  addItem(p);
                  toast.success('Added to cart', `${p.name} (26-day plan)`);
                }}
                className="clay-btn-secondary inline-flex h-9 cursor-pointer items-center gap-1.5 px-4 text-xs"
              >
                <Plus className="h-3.5 w-3.5 text-[#FF551A]" />
                <span>{p.name}</span>
                <span className="opacity-70">{formatINR(p.price_paise)}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your subscription cart is empty"
          description="Add one or more 26-day plans above (or from the Menu) to check out together."
          action={
            <Link to="/plans">
              <Button>Explore 26-day plans</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {items.map((item) => (
              <Card key={item.cartKey} className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-ink">{item.name}</h2>
                    <p className="text-xs text-ink-secondary">
                      {item.quantityLabel} · {item.servicePeriodDays} days ·{' '}
                      <strong className="text-ink">{formatINR(item.pricePaise)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.cartKey)}
                    className="rounded-full p-2 text-ink-muted hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-ink)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Delivery window"
                    value={item.deliveryWindow}
                    onChange={(e) => updateItem(item.cartKey, { deliveryWindow: e.target.value })}
                  >
                    {DELIVERY_WINDOWS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label="Preferred start date"
                    type="date"
                    min={getTodayInTimezone()}
                    value={item.preferredStartDate}
                    onChange={(e) => updateItem(item.cartKey, { preferredStartDate: e.target.value })}
                  />
                </div>
              </Card>
            ))}

            {/* Address + Serviceability Verification */}
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                  <MapPin className="h-5 w-5 text-[#00A859]" />
                  Delivery address &amp; serviceability
                </h2>
                <Link to="/app/profile" className="text-xs font-semibold text-[#FF551A] hover:underline">
                  Manage addresses
                </Link>
              </div>

              {addresses.length === 0 ? (
                <div className="rounded-2xl bg-[#EFF7F2] p-4 text-sm text-ink-secondary dark:bg-[#0c2b1f]">
                  Add a saved delivery address in your Profile first.
                </div>
              ) : (
                <div className="space-y-2">
                  {addresses.map((addr) => {
                    const selected = activeAddress?.id === addr.id;
                    return (
                      <label
                        key={addr.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm transition-colors ${
                          selected
                            ? 'border-[#FF551A] bg-[#EFF7F2] dark:bg-[#0c2b1f]'
                            : 'border-border bg-surface'
                        }`}
                      >
                        <input
                          type="radio"
                          checked={selected}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-1 accent-[#FF551A]"
                        />
                        <div>
                          <p className="font-bold text-ink">{addr.label} · {addr.recipient_name}</p>
                          <p className="text-xs text-ink-secondary">
                            {addr.line1}, {addr.city} — {addr.postal_code}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {activeAddress && zoneStatus && (
                <div
                  className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-xs ${
                    zoneStatus.serviceable
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                      : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]'
                  }`}
                >
                  {zoneStatus.serviceable ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <p>
                    {zoneStatus.serviceable
                      ? `Serviceable zone: ${zoneStatus.zone_name}`
                      : zoneStatus.reason || 'Awaiting service zone configuration.'}
                  </p>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card className="sticky top-24 space-y-5 p-6">
              <h2 className="font-display text-lg font-bold text-ink">Batch summary</h2>
              <ul className="space-y-2 border-b border-border pb-4 text-sm">
                {items.map((item) => (
                  <li key={item.cartKey} className="flex justify-between gap-2">
                    <span className="text-ink-secondary">
                      {item.name} ({item.deliveryWindow.toLowerCase()})
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatINR(item.pricePaise)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-ink">Total (26-day plans)</span>
                <span className="font-display text-3xl font-extrabold text-[#062C1E] tabular-nums dark:text-[#FFC700]">
                  {formatINR(totalPaise)}
                </span>
              </div>

              <Button
                size="lg"
                className="w-full"
                loading={batchMutation.isPending}
                disabled={!isConfigured || !activeAddress || blockedByZone}
                onClick={() => batchMutation.mutate()}
              >
                <span>Reserve {items.length} subscription(s)</span>
                <ArrowRight className="h-4 w-4" />
              </Button>

              <p className="flex items-start gap-2 text-xs text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00A859]" />
                <span>
                  Prices are always re-verified and locked server-side. Subscriptions activate only after manual owner payment approval.
                </span>
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
