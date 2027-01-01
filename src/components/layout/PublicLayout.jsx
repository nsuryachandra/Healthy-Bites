import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  ShoppingBag,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { MobileBottomDock } from '@/components/layout/MobileBottomDock';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/features/cart/CartContext';
import { fetchMyAddresses } from '@/services/profileService';
import { BRAND } from '@/utils/constants';
import { cn } from '@/lib/cn';

const DESKTOP_NAV_LINKS = [
  { to: '/plans', label: 'Menu' },
  { to: '/plans/medium-fruit-box', label: 'Boxes' },
  { to: '/plans/fresh-juice', label: 'Juices' },
  { to: '/how-it-works', label: 'How It Works' },
];

export function PublicLayout() {
  const { isAuthenticated, user } = useAuth();
  const { count: cartCount } = useCart();
  const location = useLocation();
  const orderHref = isAuthenticated ? '/app' : '/plans';
  const [hoveredNav, setHoveredNav] = useState(null);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);

  const { data: addresses = [] } = useQuery({
    queryKey: ['my-addresses', user?.id],
    queryFn: () => fetchMyAddresses(user?.id),
    enabled: Boolean(isAuthenticated && user?.id),
  });
  const defaultAddr = addresses.find((a) => a.is_default) || addresses[0] || null;
  const locationTitle = defaultAddr?.label || 'Set location';
  const locationSub = defaultAddr?.city
    ? `${defaultAddr.city}${defaultAddr.postal_code ? ` · ${defaultAddr.postal_code}` : ''}`
    : 'Choose delivery area';

  useEffect(() => {
    setLocationSheetOpen(false);
  }, [location.pathname]);

  return (
    <div className="clay-canvas flex min-h-dvh flex-col text-ink">
      <a href="#main-content" className="hb-skip-link">
        Skip to main content
      </a>

      {/* ============================================================
          DESKTOP (>= 768px): Floating Claymorphic Pill Navbar (UNCHANGED)
          ============================================================ */}
      <div className="fixed top-4 right-0 left-0 z-50 hidden px-4 md:block hb-safe-top pointer-events-none">
        <header className="pointer-events-auto mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 rounded-full bg-white/85 px-5 backdrop-blur-xl shadow-[10px_14px_28px_rgba(6,44,30,0.09),inset_2px_2px_5px_rgba(255,255,255,0.95),inset_-2px_-2px_6px_rgba(6,44,30,0.04)] dark:bg-[#0e2e21]/88 dark:shadow-[0_18px_36px_-12px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.1)]">
          <Link to="/" className="shrink-0 py-1 pl-1">
            <BrandLogo />
          </Link>

          <nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNav(null)}
            className="flex items-center gap-1"
          >
            {DESKTOP_NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              const showPill = hoveredNav === item.label || (hoveredNav === null && active);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onMouseEnter={() => setHoveredNav(item.label)}
                  onFocus={() => setHoveredNav(item.label)}
                  onBlur={() => setHoveredNav(null)}
                  className={cn(
                    'relative rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors duration-200',
                    active
                      ? 'text-[#062C1E] dark:text-white'
                      : 'text-[#3F5C50] hover:text-[#062C1E] dark:text-[#bdd8c9] dark:hover:text-white'
                  )}
                >
                  {showPill && (
                    <motion.span
                      layoutId="hb-clay-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.75 }}
                      className="clay-pill-active pointer-events-none absolute inset-0"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <ThemeToggle className="h-10 w-10" />
            <Link
              to={orderHref}
              className="group clay-btn-primary inline-flex h-10 items-center gap-1.5 px-5 font-display text-[13px]"
            >
              <span>{isAuthenticated ? 'My Box' : 'Order Now'}</span>
              <ArrowUpRight
                className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </header>
      </div>

      {/* ============================================================
          MOBILE (< 768px): Native App Top Bar (Location Left, Cart/Theme Right, NO Hamburger)
          ============================================================ */}
      <header className="fixed top-0 right-0 left-0 z-50 flex h-[64px] items-center justify-between gap-3 border-b border-[#062C1E]/6 bg-white/90 px-4 backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-[#0e2e21]/92 hb-safe-top">
        {isAuthenticated ? (
          <Link to="/app/profile" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF1EE] text-[#FF551A]">
              <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="flex items-center gap-0.5 font-display text-sm font-extrabold text-[#062C1E] dark:text-white">
                <span className="truncate">{locationTitle}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#3F5C50] dark:text-[#bdd8c9]" aria-hidden="true" />
              </span>
              <span className="block truncate text-[11px] font-medium text-[#3F5C50] dark:text-[#bdd8c9]">
                {locationSub}
              </span>
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setLocationSheetOpen((prev) => !prev)}
            className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF1EE] text-[#FF551A]">
              <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="flex items-center gap-0.5 font-display text-sm font-extrabold text-[#062C1E] dark:text-white">
                <span className="truncate">{locationTitle}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#3F5C50] dark:text-[#bdd8c9]" aria-hidden="true" />
              </span>
              <span className="block truncate text-[11px] font-medium text-[#3F5C50] dark:text-[#bdd8c9]">
                {locationSub}
              </span>
            </span>
          </button>
        )}

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="h-9 w-9" />
          <Link
            to="/app/cart"
            aria-label={`Subscription cart (${cartCount} items)`}
            className="clay-btn-primary relative inline-flex h-9 w-9 items-center justify-center rounded-full"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#062C1E] px-1 text-[10px] font-extrabold text-white">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Lightweight Mobile Location Prompt Sheet (when logged out) */}
      {locationSheetOpen && !isAuthenticated && (
        <>
          <div
            onClick={() => setLocationSheetOpen(false)}
            className="fixed inset-0 z-50 bg-[#062C1E]/30 backdrop-blur-[2px] md:hidden"
            aria-hidden="true"
          />
          <div className="fixed right-3 bottom-20 left-3 z-[60] rounded-[28px] bg-white p-5 shadow-2xl md:hidden dark:bg-[#0e2e21]">
            <p className="font-display text-base font-extrabold text-[#062C1E] dark:text-white">
              Set your delivery location
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#3F5C50] dark:text-[#bdd8c9]">
              Sign in to drop a map pin, save Home or Work addresses, and check service availability for your area.
            </p>
            <div className="mt-4 flex gap-2.5">
              <Link
                to="/login"
                onClick={() => setLocationSheetOpen(false)}
                className="clay-btn-primary inline-flex h-10 flex-1 items-center justify-center font-display text-xs"
              >
                Sign in to set address
              </Link>
              <button
                type="button"
                onClick={() => setLocationSheetOpen(false)}
                className="clay-btn-secondary inline-flex h-10 cursor-pointer items-center justify-center px-4 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}

      <main id="main-content" className="flex-1 pt-[64px] pb-24 md:pt-[88px] md:pb-0">
        <Outlet />
      </main>

      {/* Deep Forest Clay Footer */}
      <footer className="mt-8 rounded-t-[36px] bg-gradient-to-b from-[#0A422E] to-[#062C1E] text-white shadow-[0_-12px_32px_-12px_rgba(6,44,30,0.22),inset_0_2px_4px_rgba(255,255,255,0.12)]">
        <div className="mx-auto max-w-[1280px] px-4 py-12 pb-28 sm:px-6 md:py-14 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-5">
              <BrandLogo inverted />
              <p className="max-w-sm text-sm leading-relaxed text-white/75">
                Chef-cooked chicken bowls, cold-pressed juices &amp; orchard fruit boxes on flexible
                26-day plans.
              </p>
              <p className="text-xs font-semibold text-[#FFC700]">
                Developed &amp; published by {BRAND.publisher}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <h3 className="text-xs font-bold tracking-wider text-white/50 uppercase">Menu</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                  <li><Link to="/plans" className="hover:text-[#FFC700] transition-colors">Full Menu</Link></li>
                  <li><Link to="/plans/chicken-bowl" className="hover:text-[#FFC700] transition-colors">Chicken Bowls</Link></li>
                  <li><Link to="/plans/fresh-juice" className="hover:text-[#FFC700] transition-colors">Cold-Pressed Juices</Link></li>
                  <li><Link to="/plans/medium-fruit-box" className="hover:text-[#FFC700] transition-colors">Medium Fruit Box</Link></li>
                  <li><Link to="/plans/large-fruit-box" className="hover:text-[#FFC700] transition-colors">Large Fruit Box</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-wider text-white/50 uppercase">Company</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                  <li><Link to="/about" className="hover:text-[#FFC700] transition-colors">About</Link></li>
                  <li><Link to="/how-it-works" className="hover:text-[#FFC700] transition-colors">How It Works</Link></li>
                  <li><Link to="/faq" className="hover:text-[#FFC700] transition-colors">FAQ</Link></li>
                  <li><Link to="/contact" className="hover:text-[#FFC700] transition-colors">Contact</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-wider text-white/50 uppercase">Legal</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                  <li><Link to="/privacy" className="hover:text-[#FFC700] transition-colors">Privacy Policy</Link></li>
                  <li><Link to="/terms" className="hover:text-[#FFC700] transition-colors">Terms &amp; Conditions</Link></li>
                  <li><Link to="/account-deletion" className="hover:text-[#FFC700] transition-colors">Account Deletion</Link></li>
                  <li><Link to="/login" className="hover:text-[#FFC700] transition-colors">Member Sign In</Link></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col justify-between gap-2 border-t border-white/12 pt-6 text-xs text-white/55 sm:flex-row">
            <p>© {new Date().getFullYear()} {BRAND.name}. Published by {BRAND.publisher}.</p>
            <p>All listed prices are in INR for complete 26-day plans.</p>
          </div>
        </div>
      </footer>

      {/* Single Unified Mobile Emerald Dock */}
      <MobileBottomDock breakpointClass="md:hidden" />
    </div>
  );
}
