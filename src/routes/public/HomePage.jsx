import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Check, Plus, ShoppingBag } from 'lucide-react';
import { PageMeta } from '@/components/ui/PageMeta';
import { ProductArtwork } from '@/components/shared/ProductArtwork';
import { useToast } from '@/components/shared/ToastProvider';
import { useCart } from '@/features/cart/CartContext';
import { usePublicProducts } from '@/hooks/useBusinessData';
import { formatINR } from '@/utils/money';
import { cn } from '@/lib/cn';
import fruitBoxImg from '@/assets/images/medium-fruit-box.jpg';
import chickenBowlImg from '@/assets/images/chicken-bowl.jpg';
import juiceImg from '@/assets/images/fresh-juice.jpg';
import heroFruitImg from '@/assets/images/hero.jpg';

const EASE_OUT = [0.22, 1, 0.36, 1];

const TICKER_ITEMS = [
  'Chicken Protein Bowls',
  'Cold-Pressed Juices',
  'Orchard Fruit Boxes',
  'Flexible 26-Day Plans',
];

const PLAN_META = {
  'medium-fruit-box': { label: 'Fruit Box', pillClass: 'bg-[#FF4066] text-white' },
  'large-fruit-box': { label: 'Large Box', pillClass: 'bg-[#FFC700] text-[#062C1E]' },
  'fresh-juice': { label: 'Cold-Press', pillClass: 'bg-[#00A859] text-white' },
  'chicken-bowl': { label: 'Signature Bowl', pillClass: 'bg-[#FF551A] text-white' },
};

export function HomePage() {
  const prefersReduced = useReducedMotion();
  const { data: products = [] } = usePublicProducts();
  const { addItem, items: cartItems, count: cartCount, totalPaise: cartTotal } = useCart();
  const toast = useToast();
  const [fruitSize, setFruitSize] = useState('medium');
  const [activeCategory, setActiveCategory] = useState('All');

  const mediumFruit = products.find((p) => p.slug === 'medium-fruit-box');
  const largeFruit = products.find((p) => p.slug === 'large-fruit-box');
  const chickenPlan = products.find((p) => p.slug === 'chicken-bowl');
  const juicePlan = products.find((p) => p.slug === 'fresh-juice');
  const selectedFruit = fruitSize === 'large' ? largeFruit : mediumFruit;

  const categories = ['All', ...new Set(products.map((p) => p.category).filter(Boolean))];
  const exploredProducts =
    activeCategory === 'All'
      ? products
      : products.filter((p) => p.category === activeCategory);

  const handleQuickAdd = (plan) => {
    if (!plan) return;
    addItem(plan);
    toast.success('Added to your box', `${plan.name} added to your 26-day subscription cart.`);
  };

  const tickerText = [...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS];

  return (
    <div className="text-ink">
      <PageMeta
        description="Chef-cooked chicken bowls, cold-pressed juices & orchard fruit boxes—dropped fresh at your door."
      />

      {/* ============================================================
          HERO — Playful Puffy Claymorphism (Fits 100vh Cleanly)
          ============================================================ */}
      <section className="flex flex-col justify-between overflow-x-clip lg:min-h-[calc(100dvh-88px)]">
        <div className="mx-auto flex w-full max-w-[1260px] flex-1 flex-col items-center justify-center px-4 pt-5 pb-6 sm:px-6 lg:px-8 lg:pt-10 lg:pb-5">
          {/* Expressive Headline + Subcopy + Tactile Clay CTAs */}
          <div className="mx-auto max-w-3xl text-center">
            <motion.h1
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              className="mb-3 font-display font-extrabold tracking-[-0.04em] text-[#062C1E] dark:text-white md:mb-4"
              style={{
                fontSize: 'clamp(2.65rem, 5.8vw, 4.75rem)',
                lineHeight: 0.94,
              }}
            >
              REAL FOOD.{' '}
              <span className="hb-italic-accent font-normal text-[#FF551A]">Zero Prep.</span>
            </motion.h1>

            <motion.p
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
              className="mx-auto mb-6 max-w-[54ch] text-balance text-[14.5px] leading-relaxed text-[#3F5C50] dark:text-[#bdd8c9] sm:text-[15.5px] md:mb-7"
            >
              Chef-cooked chicken bowls, cold-pressed juices &amp; orchard fruit boxes, dropped
              fresh at your door.
            </motion.p>

            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16, ease: EASE_OUT }}
              className="mb-8 flex flex-wrap items-center justify-center gap-3 md:mb-7"
            >
              <Link
                to="/plans"
                className="group clay-btn-primary inline-flex h-[48px] items-center gap-2 px-7 font-display text-sm"
              >
                <span>Build My Box</span>
                <ArrowRight
                  className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>

              <a
                href="#plans-board"
                className="group inline-flex h-[48px] items-center gap-1.5 rounded-full border border-[#062C1E]/8 bg-white px-6 font-display text-sm font-semibold text-[#062C1E] shadow-[0_8px_20px_-4px_rgba(6,44,30,0.12),inset_0_2px_3px_rgba(255,255,255,1),inset_0_-2px_4px_rgba(6,44,30,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-4px_rgba(6,44,30,0.16)] active:scale-[0.96] dark:border-white/12 dark:bg-[#123a2a] dark:text-white dark:shadow-[0_10px_22px_-6px_rgba(0,0,0,0.45),inset_0_1.5px_3px_rgba(255,255,255,0.12)]"
              >
                <span>Explore 26-Day Plans</span>
                <ArrowUpRight
                  className="h-4 w-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </motion.div>
          </div>

          {/* DESKTOP (>= 1024px) — 3-Card Puffy White Clay Bezel Food Collage */}
          <div className="mx-auto hidden w-full max-w-[1220px] px-2 lg:grid lg:grid-cols-12 lg:items-center lg:gap-7">
            {/* Left Card: Orchard Fruit Box (-2.5deg resting, clay bezel) */}
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 30, y: 18, rotate: 0 }}
              animate={{ opacity: 1, x: 0, y: 0, rotate: prefersReduced ? 0 : -2.5 }}
              whileHover={
                prefersReduced
                  ? undefined
                  : { rotate: 0, y: -8, scale: 1.02, transition: { duration: 0.32, ease: EASE_OUT } }
              }
              transition={{ duration: 0.65, delay: 0.32, ease: EASE_OUT }}
              className="relative md:col-span-3 will-change-transform"
            >
              <Link
                to="/plans/medium-fruit-box"
                className="clay-card group block rounded-[32px] bg-white p-2.5 transition-shadow duration-300 dark:bg-[#103828]"
              >
                <div className="relative aspect-[4/4.2] overflow-hidden rounded-[24px]">
                  <img
                    src={fruitBoxImg}
                    alt="Orchard Fruit Box"
                    className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                  <span className="clay-sticker absolute bottom-2.5 left-2.5 bg-white/92 px-3 py-1 font-display text-[11px] font-bold text-[#062C1E] backdrop-blur-sm">
                    Orchard Fruit Box
                  </span>
                </div>
              </Link>
              <motion.span
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.75, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: -5 }}
                transition={{ duration: 0.42, delay: 0.5, ease: EASE_OUT }}
                className="clay-sticker pointer-events-none absolute -top-3 -left-2 bg-[#FF4066] px-3.5 py-1 font-display text-[10.5px] font-extrabold tracking-[0.08em] text-white uppercase"
              >
                Morning Drop
              </motion.span>
            </motion.div>

            {/* Center Card: Hero Chicken Bowl (Dominant 0deg, elevated clay bezel) */}
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={prefersReduced ? undefined : { y: -6, transition: { duration: 0.3, ease: EASE_OUT } }}
              transition={{ duration: 0.65, delay: 0.22, ease: EASE_OUT }}
              className="relative z-10 md:col-span-6 will-change-transform"
            >
              <Link
                to="/plans/chicken-bowl"
                className="clay-card group block rounded-[32px] bg-white p-2.5 shadow-[12px_20px_40px_rgba(6,44,30,0.14),inset_2px_2px_5px_rgba(255,255,255,0.95),inset_-2px_-2px_6px_rgba(6,44,30,0.04)] dark:bg-[#103828]"
              >
                <div className="relative aspect-[16/10] overflow-hidden rounded-[24px]">
                  <img
                    src={chickenBowlImg}
                    alt="Chicken Bowl 200 g"
                    className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                  <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
                    <span className="clay-sticker bg-white/92 px-3.5 py-1 font-display text-[11.5px] font-bold text-[#062C1E] backdrop-blur-sm">
                      Herb Chicken Bowl
                    </span>
                    <span className="clay-sticker bg-[#00A859] px-2.5 py-1 font-display text-[10.5px] font-bold text-white">
                      200 g
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Right Card: Cold-Pressed Green Juice (+2.5deg resting, clay bezel) */}
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -30, y: 18, rotate: 0 }}
              animate={{ opacity: 1, x: 0, y: 0, rotate: prefersReduced ? 0 : 2.5 }}
              whileHover={
                prefersReduced
                  ? undefined
                  : { rotate: 0, y: -8, scale: 1.02, transition: { duration: 0.32, ease: EASE_OUT } }
              }
              transition={{ duration: 0.65, delay: 0.35, ease: EASE_OUT }}
              className="relative md:col-span-3 will-change-transform"
            >
              <Link
                to="/plans/fresh-juice"
                className="clay-card group block rounded-[32px] bg-white p-2.5 transition-shadow duration-300 dark:bg-[#103828]"
              >
                <div className="relative aspect-[4/4.2] overflow-hidden rounded-[24px]">
                  <img
                    src={juiceImg}
                    alt="Cold-Pressed Green Juice"
                    className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                  <span className="clay-sticker absolute bottom-2.5 left-2.5 bg-white/92 px-3 py-1 font-display text-[11px] font-bold text-[#062C1E] backdrop-blur-sm">
                    Cold-Pressed Green
                  </span>
                </div>
              </Link>
              <motion.span
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.75, rotate: 10 }}
                animate={{ opacity: 1, scale: 1, rotate: 4 }}
                transition={{ duration: 0.42, delay: 0.54, ease: EASE_OUT }}
                className="clay-sticker pointer-events-none absolute -top-3 -right-2 bg-[#FFC700] px-3.5 py-1 font-display text-[10.5px] font-extrabold tracking-[0.08em] text-[#062C1E] uppercase"
              >
                Fresh Daily
              </motion.span>
            </motion.div>
          </div>

          {/* MOBILE & TABLET (< 1024px) — Clean 2-Column Clay Bento Collage (Zero Slicing) */}
          <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-4 gap-y-6 lg:hidden">
            {/* Hero Chicken Bowl — Full Width Top */}
            <Link
              to="/plans/chicken-bowl"
              className="clay-card col-span-2 block rounded-[24px] bg-white p-2 dark:bg-[#103828]"
            >
              <div className="relative aspect-[16/9] overflow-hidden rounded-[18px]">
                <img
                  src={chickenBowlImg}
                  alt="Herb Chicken Bowl"
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-2 left-2 flex items-center gap-1">
                  <span className="clay-sticker bg-white/92 px-2 py-0.5 font-display text-[10px] font-bold text-[#062C1E] backdrop-blur-sm">
                    Herb Chicken Bowl
                  </span>
                  <span className="clay-sticker bg-[#00A859] px-2 py-0.5 font-display text-[9.5px] font-bold text-white">
                    200 g
                  </span>
                </div>
              </div>
            </Link>

            {/* Orchard Fruit Box — Bottom Left Square */}
            <div className="relative col-span-1">
              <Link
                to="/plans/medium-fruit-box"
                className="clay-card block -rotate-1 rounded-[20px] bg-white p-1.5 dark:bg-[#103828]"
              >
                <div className="relative aspect-square overflow-hidden rounded-[15px]">
                  <img
                    src={fruitBoxImg}
                    alt="Orchard Fruit Box"
                    className="h-full w-full object-cover"
                  />
                  <span className="clay-sticker absolute bottom-2 left-2 bg-white/92 px-2 py-0.5 font-display text-[10px] font-bold text-[#062C1E] backdrop-blur-sm">
                    Orchard Fruit Box
                  </span>
                </div>
              </Link>
              <span className="clay-sticker pointer-events-none absolute -top-2.5 -left-1 -rotate-3 bg-[#FF4066] px-2 py-0.5 font-display text-[9px] font-extrabold tracking-[0.06em] text-white uppercase">
                Morning Drop
              </span>
            </div>

            {/* Cold-Pressed Green — Bottom Right Square */}
            <div className="relative col-span-1">
              <Link
                to="/plans/fresh-juice"
                className="clay-card block rotate-1 rounded-[20px] bg-white p-1.5 dark:bg-[#103828]"
              >
                <div className="relative aspect-square overflow-hidden rounded-[15px]">
                  <img
                    src={juiceImg}
                    alt="Cold-Pressed Green Juice"
                    className="h-full w-full object-cover"
                  />
                  <span className="clay-sticker absolute bottom-2 left-2 bg-white/92 px-2 py-0.5 font-display text-[10px] font-bold text-[#062C1E] backdrop-blur-sm">
                    Cold-Pressed Green
                  </span>
                </div>
              </Link>
              <span className="clay-sticker pointer-events-none absolute -top-2.5 -right-1 rotate-3 bg-[#FFC700] px-2 py-0.5 font-display text-[9px] font-extrabold tracking-[0.06em] text-[#062C1E] uppercase">
                Fresh Daily
              </span>
            </div>
          </div>
        </div>

        {/* Sleek Puffy Deep Forest Ticker Bar */}
        <div
          aria-label="Menu highlights"
          className="hb-ticker-wrap mx-3 mb-2 overflow-hidden rounded-full bg-gradient-to-b from-[#0A422E] to-[#062C1E] py-2.5 text-white shadow-[0_10px_24px_-10px_rgba(6,44,30,0.35),inset_0_1.5px_3px_rgba(255,255,255,0.16)] sm:mx-6 lg:mx-auto lg:w-[calc(100%-3rem)] lg:max-w-[1220px] select-none"
        >
          <div className="hb-ticker-track items-center gap-8">
            {tickerText.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-8 whitespace-nowrap font-display text-[11.5px] font-bold tracking-[0.09em] uppercase"
              >
                <span>{item}</span>
                <span aria-hidden="true" className="text-[#FFC700]">
                  •
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 2 — "Build your daily ritual." (Puffy Clay Bento)
          ============================================================ */}
      <section className="mx-auto max-w-[1260px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="clay-sticker inline-block bg-[#E6F4EC] px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.1em] text-[#00A859] uppercase dark:bg-[#103828] dark:text-[#79f2b6]">
              Daily Menu
            </span>
            <h2
              className="mt-3 font-display font-extrabold tracking-[-0.04em] text-[#062C1E] dark:text-white"
              style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.25rem)', lineHeight: 0.98 }}
            >
              Build your daily{' '}
              <span className="hb-italic-accent font-normal text-[#FF551A]">ritual.</span>
            </h2>
          </div>
          <Link
            to="/plans"
            className="clay-btn-secondary inline-flex h-10 items-center gap-1.5 px-5 font-display text-xs"
          >
            <span>See full menu</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Featured Dark Clay Card — Chicken Bowl */}
          <motion.article
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="clay-card-dark group flex flex-col overflow-hidden lg:col-span-5"
          >
            <div className="p-3 pb-0">
              <div className="aspect-[16/10.5] overflow-hidden rounded-[22px]">
                <img
                  src={chickenBowlImg}
                  alt="Chicken Bowl"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                />
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span className="clay-sticker bg-[#FF551A] px-3 py-1 font-display text-[11px] font-bold text-white">
                    200 g Bowl
                  </span>
                  <span className="clay-sticker bg-white/14 px-3 py-1 font-display text-[11px] font-bold text-white">
                    26-Day Plan
                  </span>
                </div>
                <h3 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.025em]">
                  Protein Chicken Bowls
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/80">
                  Chef-seasoned 200 g chicken bowls freshly prepped for 26 straight days.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-white/12 pt-4">
                <div>
                  <p className="text-[11px] font-semibold text-white/65">26-day plan</p>
                  <p className="font-display text-2xl font-extrabold tabular-nums">₹3,800</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(chickenPlan)}
                  aria-label="Add Chicken Bowl to box"
                  className="clay-btn-primary inline-flex h-11 cursor-pointer items-center gap-1.5 px-4 font-display text-xs"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                  <span>Add to Box</span>
                </button>
              </div>
            </div>
          </motion.article>

          {/* Cold-Pressed Juices — Mint Clay Card */}
          <motion.article
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT }}
            className="clay-card group flex flex-col overflow-hidden lg:col-span-3"
          >
            <div className="p-3 pb-0">
              <div className="aspect-[4/3.4] overflow-hidden rounded-[22px]">
                <img
                  src={juiceImg}
                  alt="Cold-Pressed Green Juice"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                />
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <span className="clay-sticker inline-block bg-[#00A859] px-3 py-1 font-display text-[11px] font-bold text-white">
                  350 ml · Cold-Pressed
                </span>
                <h3 className="mt-3.5 font-display text-xl font-extrabold tracking-[-0.025em] text-[#062C1E] dark:text-white">
                  Fresh Juices
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3F5C50] dark:text-[#bdd8c9]">
                  Cold-pressed morning juices rotated fresh across 26 days.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#062C1E]/8 pt-4 dark:border-white/10">
                <div>
                  <p className="text-[11px] font-semibold text-[#3F5C50] dark:text-[#bdd8c9]">
                    26-day plan
                  </p>
                  <p className="font-display text-xl font-extrabold text-[#062C1E] tabular-nums dark:text-white">
                    ₹1,999
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(juicePlan)}
                  aria-label="Add Fresh Juice to box"
                  className="clay-sticker inline-flex h-10 cursor-pointer items-center gap-1 bg-[#00A859] px-3.5 font-display text-xs font-bold text-white transition-transform hover:scale-105 active:scale-95"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </motion.article>

          {/* Orchard Fruit Boxes — White Clay Card with Recessed Toggle */}
          <motion.article
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, delay: 0.16, ease: EASE_OUT }}
            className="clay-card group flex flex-col overflow-hidden lg:col-span-4"
          >
            <div className="p-3 pb-0">
              <div className="aspect-[16/10.5] overflow-hidden rounded-[22px]">
                <img
                  src={fruitSize === 'large' ? heroFruitImg : fruitBoxImg}
                  alt="Curated seasonal fruit box"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                />
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <div className="clay-input inline-flex rounded-full p-1">
                  <button
                    type="button"
                    onClick={() => setFruitSize('medium')}
                    className={cn(
                      'cursor-pointer rounded-full px-3 py-1 font-display text-[11px] font-bold transition-all',
                      fruitSize === 'medium'
                        ? 'clay-sticker bg-[#FF4066] text-white'
                        : 'text-[#3F5C50] dark:text-[#bdd8c9]'
                    )}
                  >
                    Medium 390g
                  </button>
                  <button
                    type="button"
                    onClick={() => setFruitSize('large')}
                    className={cn(
                      'cursor-pointer rounded-full px-3 py-1 font-display text-[11px] font-bold transition-all',
                      fruitSize === 'large'
                        ? 'clay-sticker bg-[#FF4066] text-white'
                        : 'text-[#3F5C50] dark:text-[#bdd8c9]'
                    )}
                  >
                    Large 550–600g
                  </button>
                </div>
                <h3 className="mt-3.5 font-display text-xl font-extrabold tracking-[-0.025em] text-[#062C1E] dark:text-white">
                  Orchard Fruit Boxes
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3F5C50] dark:text-[#bdd8c9]">
                  {fruitSize === 'large'
                    ? 'Generous 550–600 g fruit boxes built for fuller mornings across 26 days.'
                    : 'Crisp, balanced 390 g seasonal fruit boxes—curated fresh across 26 days.'}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#062C1E]/8 pt-4 dark:border-white/10">
                <div>
                  <p className="text-[11px] font-semibold text-[#3F5C50] dark:text-[#bdd8c9]">
                    26-day plan
                  </p>
                  <p className="font-display text-xl font-extrabold text-[#062C1E] tabular-nums dark:text-white">
                    {formatINR(
                      selectedFruit?.price_paise || (fruitSize === 'large' ? 249900 : 199900)
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(selectedFruit)}
                  aria-label="Add Fruit Box to box"
                  className="clay-sticker inline-flex h-10 cursor-pointer items-center gap-1 bg-[#FF4066] px-3.5 font-display text-xs font-bold text-white transition-transform hover:scale-105 active:scale-95"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      {/* ============================================================
          SECTION 3 — Interactive Product Explorer (Filter + Mix & Match)
          ============================================================ */}
      <section id="plans-board" className="mx-auto max-w-[1260px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="clay-sticker inline-block bg-[#FFC700] px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.1em] text-[#062C1E] uppercase">
              Explore Plans
            </span>
            <h2
              className="mt-3 font-display font-extrabold tracking-[-0.04em] text-[#062C1E] dark:text-white"
              style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.25rem)', lineHeight: 0.98 }}
            >
              Mix &amp; Match{' '}
              <span className="hb-italic-accent font-normal text-[#00A859]">26-Day Plans.</span>
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter menu categories">
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    'cursor-pointer px-4 py-2 font-display text-xs font-bold transition-all',
                    active ? 'clay-btn-primary' : 'clay-btn-secondary'
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {exploredProducts.map((plan) => {
            const isFeatured = plan.slug === 'chicken-bowl';
            const meta = PLAN_META[plan.slug] || {
              label: plan.category,
              pillClass: 'bg-[#00A859] text-white',
            };
            const perDay = Math.round(plan.price_paise / 100 / (plan.service_period_days || 26));
            const inCart = cartItems.some((item) => item.slug === plan.slug);

            return (
              <article
                key={plan.id}
                className={cn(
                  'group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1.5',
                  isFeatured ? 'clay-card-dark' : 'clay-card'
                )}
              >
                <div className="p-2.5 pb-0">
                  <Link
                    to={`/plans/${plan.slug}`}
                    className="block aspect-[4/3] overflow-hidden rounded-[20px] bg-[#EFF7F2]"
                  >
                    <ProductArtwork
                      imageUrl={plan.image_url}
                      imageKey={plan.image_key}
                      alt={plan.name}
                      className="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                    />
                  </Link>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'clay-sticker px-2.5 py-0.5 font-display text-[10px] font-bold',
                          meta.pillClass
                        )}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-semibold tabular-nums',
                          isFeatured ? 'text-white/70' : 'text-[#3F5C50] dark:text-[#bdd8c9]'
                        )}
                      >
                        {plan.quantity_label}
                      </span>
                    </div>

                    <h3 className="mt-3 font-display text-lg font-extrabold tracking-[-0.025em]">
                      <Link to={`/plans/${plan.slug}`} className="hover:opacity-80 transition-opacity">
                        {plan.name}
                      </Link>
                    </h3>
                    <p
                      className={cn(
                        'mt-1 line-clamp-2 text-xs leading-relaxed',
                        isFeatured ? 'text-white/75' : 'text-[#3F5C50] dark:text-[#bdd8c9]'
                      )}
                    >
                      {plan.short_description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-2xl font-extrabold tracking-[-0.03em] tabular-nums">
                        {formatINR(plan.price_paise)}
                      </span>
                      <span
                        className={cn(
                          'clay-sticker px-2 py-0.5 font-display text-[10.5px] font-bold tabular-nums',
                          isFeatured
                            ? 'bg-white/14 text-[#FFC700]'
                            : 'bg-[#E6F4EC] text-[#062C1E] dark:bg-[#103828] dark:text-[#79f2b6]'
                        )}
                      >
                        ~₹{perDay}/day
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(plan)}
                      className={cn(
                        'inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 font-display text-xs',
                        isFeatured || inCart ? 'clay-btn-primary' : 'clay-btn-secondary'
                      )}
                    >
                      {inCart ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Another</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add to Box</span>
                        </>
                      )}
                    </button>
                    <Link
                      to={`/plans/${plan.slug}`}
                      aria-label={`Explore ${plan.name}`}
                      className={cn(
                        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform hover:-translate-y-0.5',
                        isFeatured
                          ? 'bg-white/14 text-white hover:bg-white/24'
                          : 'clay-btn-secondary'
                      )}
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Live Box Summary Bar (appears when items are added) */}
        {cartCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="clay-card-dark mt-7 flex flex-wrap items-center justify-between gap-4 p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF551A] text-white">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-extrabold">
                  {cartCount} plan{cartCount > 1 ? 's' : ''} in your 26-day box
                </p>
                <p className="text-xs text-white/75 tabular-nums">
                  Combined total: {formatINR(cartTotal)} · Each plan keeps its own schedule
                </p>
              </div>
            </div>
            <Link
              to="/app/cart"
              className="clay-btn-primary inline-flex h-11 items-center gap-2 px-6 font-display text-xs"
            >
              <span>Review My Box</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </motion.div>
        )}

        {/* Section 4 — Visual 3-Step Flow */}
        <div className="mt-16">
          <div className="text-center">
            <span className="clay-sticker inline-block bg-[#E6F4EC] px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.1em] text-[#00A859] uppercase dark:bg-[#103828] dark:text-[#79f2b6]">
              How It Rolls
            </span>
            <h2
              className="mt-3 font-display font-extrabold tracking-[-0.04em] text-[#062C1E] dark:text-white"
              style={{ fontSize: 'clamp(1.9rem, 3.8vw, 2.75rem)', lineHeight: 1 }}
            >
              Three simple steps.
            </h2>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Pick your 26-day mix',
                copy: 'Choose a single plan or combine Chicken Bowls, Fresh Juices, and Fruit Boxes in one checkout.',
                pill: 'bg-[#FF551A] text-white',
              },
              {
                step: '02',
                title: 'Verify address & pay once',
                copy: 'Drop a delivery pin, confirm your zone is serviceable, and submit your UPI reference for owner review.',
                pill: 'bg-[#00A859] text-white',
              },
              {
                step: '03',
                title: 'Track & receive with OTP',
                copy: 'Follow your active calendar, watch live rider updates when out for delivery, and confirm handover via OTP.',
                pill: 'bg-[#FFC700] text-[#062C1E]',
              },
            ].map((item) => (
              <div key={item.step} className="clay-card p-6">
                <span className={cn('clay-sticker inline-flex px-3 py-1 font-display text-xs font-extrabold tabular-nums', item.pill)}>
                  {item.step}
                </span>
                <h3 className="mt-4 font-display text-xl font-extrabold tracking-[-0.025em] text-[#062C1E] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3F5C50] dark:text-[#bdd8c9]">
                  {item.copy}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Puffy Mango Closing Banner */}
        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[32px] bg-gradient-to-b from-[#FFD433] to-[#F5BC00] p-8 text-[#062C1E] shadow-[0_20px_42px_-12px_rgba(255,199,0,0.48),inset_0_3px_6px_rgba(255,255,255,0.65),inset_0_-4px_8px_rgba(180,120,0,0.18)] sm:flex-row sm:items-center sm:p-11">
          <div>
            <h3 className="font-display text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              Ready to eat <span className="hb-italic-accent font-normal">better?</span>
            </h3>
            <p className="mt-1.5 text-sm font-medium text-[#062C1E]/80">
              Create your account and start your first 26-day plan in minutes.
            </p>
          </div>
          <Link
            to="/register"
            className="clay-btn-primary inline-flex h-[50px] shrink-0 items-center gap-2 px-8 font-display text-sm"
          >
            <span>Get Started</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
