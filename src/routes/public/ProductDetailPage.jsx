import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';
import { PageLoader } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProductArtwork } from '@/components/shared/ProductArtwork';
import { useToast } from '@/components/shared/ToastProvider';
import { useCart } from '@/features/cart/CartContext';
import { useProductBySlug, usePublicBusinessSettings } from '@/hooks/useBusinessData';
import { formatINR } from '@/utils/money';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { addItem } = useCart();
  const { data: product, isLoading } = useProductBySlug(slug);
  const { data: settings } = usePublicBusinessSettings();

  if (isLoading) return <PageLoader label="Loading plan..." />;

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <EmptyState
          title="Plan not found"
          description="The plan you are looking for may have moved or is unavailable."
          action={
            <Link to="/plans">
              <Button>Browse plans</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const frequencyLabel =
    settings?.delivery_frequency && settings.delivery_frequency !== 'PENDING_CONFIRMATION'
      ? settings.delivery_frequency.replace('_', ' ')
      : 'Confirmed upon activation';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <PageMeta
        title={`${product.name} (${product.quantity_label})`}
        description={`${product.name} — ${formatINR(product.price_paise)} for a 26-day cycle from Healthy Bites.`}
      />

      <Link
        to="/plans"
        className="clay-btn-secondary mb-7 inline-flex h-9 items-center gap-1.5 px-4 text-xs"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to plans
      </Link>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        <div className="lg:col-span-6">
          <div className="clay-card rounded-[32px] bg-white p-3 dark:bg-[#103828]">
            <div className="aspect-[4/3] overflow-hidden rounded-[24px] bg-[#EFF7F2]">
              <ProductArtwork
                imageUrl={product.image_url}
                imageKey={product.image_key}
                alt={product.name}
                eager
              />
            </div>
          </div>
        </div>

        <div className="clay-card space-y-5 p-7 lg:col-span-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-forest uppercase dark:text-accent">
              {product.category} · {product.quantity_label}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-4 flex items-baseline gap-2.5 border-b border-border pb-6">
              <span className="font-display text-3xl font-bold text-ink tabular-nums sm:text-4xl">
                {formatINR(product.price_paise)}
              </span>
              <span className="text-sm text-ink-muted">
                INR · Complete {product.service_period_days || 26}-day cycle
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
            {product.short_description}
          </p>

          <dl className="divide-y divide-border border-t border-b border-border text-sm">
            {[
              ['Service cycle', `${product.service_period_days || 26} days`],
              ['Portion', product.quantity_label],
              ['Billing', 'Rate locked per cycle'],
              ['Delivery cadence', frequencyLabel],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3.5">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="font-medium text-ink text-right">{v}</dd>
              </div>
            ))}
          </dl>

          {product.ingredients_note ? (
            <div className="rounded-xl border border-border bg-surface p-4 text-sm text-ink-secondary">
              <p className="font-semibold text-ink">Confirmed details</p>
              <p className="mt-1">{product.ingredients_note}</p>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-4 text-xs text-ink-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-accent" aria-hidden="true" />
              <p>
                Confirmed ingredient and allergen notes are shared directly by Healthy Bites before
                your first delivery.
              </p>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <Link to={`/app/checkout/${product.slug}`} className="block">
                <Button size="lg" className="w-full">
                  Subscribe now
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                onClick={() => {
                  addItem(product);
                  toast.success('Added to 26-day cart', 'Combine multiple plans in one checkout.');
                  navigate('/app/cart');
                }}
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Add to cart
              </Button>
            </div>
            <ul className="grid gap-2 text-xs text-ink-secondary sm:grid-cols-2">
              {[
                'Verified email required',
                'Interactive cycle calendar',
                'Private receipt storage',
                'Live status updates',
              ].map((pt) => (
                <li key={pt} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-forest dark:text-accent" aria-hidden="true" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
