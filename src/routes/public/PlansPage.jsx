import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { ProductArtwork } from '@/components/shared/ProductArtwork';
import { useToast } from '@/components/shared/ToastProvider';
import { useCart } from '@/features/cart/CartContext';
import { usePublicProducts } from '@/hooks/useBusinessData';
import { formatINR } from '@/utils/money';
import { cn } from '@/lib/cn';

const EASE_OUT = [0.22, 1, 0.36, 1];

/**
 * Unified Claymorphism card styling harmonized to each dish's photography.
 */
const CARD_THEMES = {
  'chicken-bowl': {
    dark: true,
    surfaceClass: 'clay-card-dark',
    tagClass: 'bg-[#FF551A] text-white',
    tagText: '200 g · 26-Day Plan',
    mutedClass: 'text-white/65',
    bodyClass: 'text-white/80',
    dividerClass: 'border-white/12',
    dailyBadgeClass: 'bg-white/14 text-[#FFC700]',
    cornerBadge: 'Signature',
    cornerBadgeClass: 'bg-[#FFC700] text-[#062C1E]',
  },
  'fresh-juice': {
    dark: false,
    surfaceClass: 'clay-card',
    tagClass: 'bg-[#00A859] text-white',
    tagText: '350 ml · Cold-Pressed',
    mutedClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    bodyClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    dividerClass: 'border-[#062C1E]/8 dark:border-white/10',
    dailyBadgeClass: 'bg-[#E6F4EC] text-[#007A42] dark:bg-[#103828] dark:text-[#79f2b6]',
  },
  'medium-fruit-box': {
    dark: false,
    surfaceClass: 'clay-card',
    tagClass: 'bg-[#FF4066] text-white',
    tagText: '390 g · Fruit Box',
    mutedClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    bodyClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    dividerClass: 'border-[#062C1E]/8 dark:border-white/10',
    dailyBadgeClass: 'bg-[#FFF1F4] text-[#BE1843] dark:bg-[#FF4066]/20 dark:text-[#ffadc0]',
  },
  'large-fruit-box': {
    dark: false,
    surfaceClass: 'clay-card',
    tagClass: 'bg-[#FFC700] text-[#062C1E]',
    tagText: '550–600 g · Large Box',
    mutedClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    bodyClass: 'text-[#3F5C50] dark:text-[#bdd8c9]',
    dividerClass: 'border-[#062C1E]/8 dark:border-white/10',
    dailyBadgeClass: 'bg-[#FFF4CC] text-[#8A5600] dark:bg-[#FFC700]/20 dark:text-[#ffe082]',
  },
};

const DEFAULT_THEME = CARD_THEMES['medium-fruit-box'];

export function PlansPage() {
  const prefersReduced = useReducedMotion();
  const { data: products = [], isLoading, error } = usePublicProducts();
  const { addItem, count: cartCount } = useCart();
  const toast = useToast();
  const [selectedCategory, setSelectedCategory] = useState('All');

  const handleAddToCart = (plan) => {
    addItem(plan);
    toast.success('Added to 26-day cart', `${plan.name} added. Combine multiple plans at checkout.`);
  };

  const categories = ['All', ...new Set(products.map((p) => p.category).filter(Boolean))];
  const filtered =
    selectedCategory === 'All'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  return (
    <div className="mx-auto max-w-[1260px] px-4 pt-7 pb-14 sm:px-6 lg:px-8 lg:pt-8">
      <PageMeta
        title="Menu"
        description="Chicken bowls, cold-pressed juices & orchard fruit boxes on 26-day plans."
      />

      {/* Compact Header + Puffy Filter Pills */}
      <div className="flex flex-col justify-between gap-4 pb-6 md:flex-row md:items-end">
        <div>
          <span className="clay-sticker inline-block bg-[#FFC700] px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.1em] text-[#062C1E] uppercase">
            Full Menu
          </span>
          <h1
            className="mt-2.5 font-display font-extrabold tracking-[-0.04em] text-[#062C1E] dark:text-white"
            style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.25rem)', lineHeight: 0.96 }}
          >
            26-Day <span className="hb-italic-accent font-normal text-[#FF551A]">Plans</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter menu">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  'cursor-pointer px-4 py-2 font-display text-xs font-bold transition-all',
                  active ? 'clay-btn-primary' : 'clay-btn-secondary'
                )}
              >
                {cat}
              </button>
            );
          })}
          {cartCount > 0 && (
            <Link
              to="/app/cart"
              className="clay-btn-primary inline-flex items-center gap-1.5 px-4 py-2 font-display text-xs font-bold"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              Cart ({cartCount})
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="clay-card mb-6 bg-[#FFF1F4] p-4 text-sm font-semibold text-[#BE1843]">
          Could not load plans right now. Please refresh and try again.
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[400px] rounded-[28px]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-7 md:grid-cols-2">
          {filtered.map((plan, idx) => {
            const theme = CARD_THEMES[plan.slug] || DEFAULT_THEME;
            const days = plan.service_period_days || 26;
            const perDay = Math.round(plan.price_paise / 100 / days);

            return (
              <motion.article
                key={plan.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE_OUT }}
                className={cn(
                  'group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5',
                  theme.surfaceClass
                )}
              >
                {/* Inset Puffy Rounded Photo Frame */}
                <div className="p-3 pb-0">
                  <Link
                    to={`/plans/${plan.slug}`}
                    className="relative block aspect-[16/9.4] overflow-hidden rounded-[22px] bg-[#EFF7F2]"
                  >
                    <ProductArtwork
                      imageUrl={plan.image_url}
                      imageKey={plan.image_key}
                      alt={plan.name}
                      className="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                    />
                    {theme.cornerBadge && (
                      <span
                        className={cn(
                          'clay-sticker absolute top-3 left-3 px-3 py-1 font-display text-[10.5px] font-extrabold tracking-[0.08em] uppercase',
                          theme.cornerBadgeClass
                        )}
                      >
                        {theme.cornerBadge}
                      </span>
                    )}
                  </Link>
                </div>

                <div className="flex flex-1 flex-col px-6 pt-5 pb-6">
                  <div>
                    <span
                      className={cn(
                        'clay-sticker inline-flex items-center px-3 py-1 font-display text-[11px] font-bold',
                        theme.tagClass
                      )}
                    >
                      {theme.tagText}
                    </span>
                  </div>

                  <h2 className="mt-3.5 font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.03em] sm:text-[1.8rem]">
                    <Link to={`/plans/${plan.slug}`} className="transition-opacity hover:opacity-85">
                      {plan.name}
                    </Link>
                  </h2>

                  <p className={cn('mt-1.5 flex-1 text-[14px] leading-relaxed', theme.bodyClass)}>
                    {plan.short_description}
                  </p>

                  {/* Pricing Lockup + Squishy Clay CTA */}
                  <div
                    className={cn(
                      'mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-4',
                      theme.dividerClass
                    )}
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="font-display text-[1.95rem] font-extrabold leading-none tracking-[-0.035em] tabular-nums">
                        {formatINR(plan.price_paise)}
                      </span>
                      <span className={cn('text-xs font-semibold', theme.mutedClass)}>
                        / {days} days
                      </span>
                      <span
                        className={cn(
                          'clay-sticker inline-flex items-center px-2.5 py-0.5 font-display text-[11px] font-bold tabular-nums',
                          theme.dailyBadgeClass
                        )}
                      >
                        ~₹{perDay}/day
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddToCart(plan)}
                        aria-label={`Add ${plan.name} to 26-day cart`}
                        className={cn(
                          'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform hover:-translate-y-0.5 active:scale-95',
                          theme.dark
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : 'clay-btn-secondary'
                        )}
                      >
                        <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <Link
                        to={`/plans/${plan.slug}`}
                        className="clay-btn-primary inline-flex h-11 shrink-0 items-center gap-2 px-6 font-display text-[13px]"
                      >
                        <span>Pick Plan</span>
                        <ArrowRight
                          className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
