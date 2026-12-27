import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, Compass, Home, Layers, User, UtensilsCrossed } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useAuth } from '@/features/auth/AuthContext';
import { BRAND } from '@/utils/constants';
import { cn } from '@/lib/cn';

const NAV_LINKS = [
  { to: '/plans', label: 'Menu' },
  { to: '/plans/medium-fruit-box', label: 'Boxes' },
  { to: '/plans/fresh-juice', label: 'Juices' },
  { to: '/how-it-works', label: 'How It Works' },
];

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home, exact: true },
  { to: '/plans', label: 'Menu', icon: UtensilsCrossed },
  { to: '/plans/medium-fruit-box', label: 'Boxes', icon: Layers },
  { to: '/how-it-works', label: 'How', icon: Compass },
];

export function PublicLayout() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const orderHref = isAuthenticated ? '/app' : '/plans';
  const [hoveredNav, setHoveredNav] = useState(null);

  return (
    <div className="clay-canvas flex min-h-dvh flex-col text-ink">
      <a href="#main-content" className="hb-skip-link">
        Skip to main content
      </a>

      {/* Floating Claymorphic Pill Navbar — always floats 16px below viewport top */}
      <div className="fixed top-4 right-0 left-0 z-50 px-4 hb-safe-top pointer-events-none">
        <header className="pointer-events-auto mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 rounded-full bg-white/85 px-4 sm:px-5 backdrop-blur-xl shadow-[10px_14px_28px_rgba(6,44,30,0.09),inset_2px_2px_5px_rgba(255,255,255,0.95),inset_-2px_-2px_6px_rgba(6,44,30,0.04)] dark:bg-[#0e2e21]/88 dark:shadow-[0_18px_36px_-12px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.1)]">
          {/* Left: Bold wordmark + puffy Citrus dot */}
          <Link to="/" className="shrink-0 py-1 pl-1">
            <BrandLogo />
          </Link>

          {/* Center: Borderless links with soft puffy clay active pill */}
          <nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNav(null)}
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_LINKS.map((item) => {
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
                    active ? 'text-[#062C1E] dark:text-white' : 'text-[#3F5C50] hover:text-[#062C1E] dark:text-[#bdd8c9] dark:hover:text-white'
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

          {/* Right: Circular clay theme toggle + puffy primary CTA */}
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

      <main id="main-content" className="flex-1 pt-[88px] pb-24 md:pb-0">
        <Outlet />
      </main>

      {/* Sleek Floating Claymorphic Pill Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-4 bottom-3 left-4 z-40 flex h-14 items-center rounded-full bg-white/90 px-2 backdrop-blur-xl shadow-[10px_14px_28px_rgba(6,44,30,0.12),inset_2px_2px_5px_rgba(255,255,255,0.95),inset_-2px_-2px_6px_rgba(6,44,30,0.04)] md:hidden dark:bg-[#0e2e21]/92 dark:shadow-[0_18px_36px_-10px_rgba(0,0,0,0.55),inset_0_1.5px_3px_rgba(255,255,255,0.12)]"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid w-full grid-cols-5 items-center">
          {MOBILE_TABS.map(({ to, label, icon: TabIcon }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={label}
                to={to}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors',
                  active
                    ? 'text-[#FF551A]'
                    : 'text-[#3F5C50] hover:text-[#062C1E] dark:text-[#bdd8c9] dark:hover:text-white'
                )}
              >
                <TabIcon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
          <Link
            to={isAuthenticated ? '/app' : '/login'}
            className={cn(
              'relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-colors',
              location.pathname === '/app' || location.pathname === '/login'
                ? 'text-[#FF551A]'
                : 'text-[#3F5C50] hover:text-[#062C1E] dark:text-[#bdd8c9] dark:hover:text-white'
            )}
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span>Account</span>
          </Link>
        </div>
      </nav>

      {/* Deep Forest Clay Footer */}
      <footer className="mt-8 rounded-t-[36px] bg-gradient-to-b from-[#0A422E] to-[#062C1E] text-white shadow-[0_-12px_32px_-12px_rgba(6,44,30,0.22),inset_0_2px_4px_rgba(255,255,255,0.12)]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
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
    </div>
  );
}
