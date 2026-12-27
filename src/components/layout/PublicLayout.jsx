import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useAuth } from '@/features/auth/AuthContext';
import { BRAND } from '@/utils/constants';
import { cn } from '@/lib/cn';

const DESKTOP_NAV_LINKS = [
  { to: '/plans', label: 'Menu' },
  { to: '/plans/medium-fruit-box', label: 'Boxes' },
  { to: '/plans/fresh-juice', label: 'Juices' },
  { to: '/how-it-works', label: 'How It Works' },
];

export function PublicLayout() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const orderHref = isAuthenticated ? '/app' : '/plans';
  const accountHref = isAuthenticated ? '/app' : '/login';
  const [hoveredNav, setHoveredNav] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const mobileDrawerLinks = [
    { to: '/', label: 'Home' },
    { to: '/plans', label: 'Menu' },
    { to: '/plans/medium-fruit-box', label: 'Boxes' },
    { to: '/plans/fresh-juice', label: 'Juices' },
    { to: '/how-it-works', label: 'How It Works' },
    { to: accountHref, label: 'Account' },
  ];

  // Auto-close mobile drawer whenever route changes
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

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

          {/* Center (Desktop): Borderless links with soft puffy clay active pill */}
          <nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNav(null)}
            className="hidden items-center gap-1 md:flex"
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

          {/* Right (Desktop): Circular clay theme toggle + puffy text CTA */}
          <div className="hidden shrink-0 items-center gap-2.5 md:flex">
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

          {/* Right (Mobile): Compact Icon-Only Order Pill + Animated Hamburger Clay Pill */}
          <div className="flex shrink-0 items-center gap-2 md:hidden">
            <Link
              to={orderHref}
              aria-label="Order Now"
              className="group clay-btn-primary relative inline-flex h-10 w-10 items-center justify-center rounded-full"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 28 28"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="text-white transition-transform duration-200 group-hover:-translate-y-0.5"
              >
                <path
                  d="M6.5 13.5C6.5 10.5 9.2 8.5 12.2 9.2C13 7.6 15.2 7.5 16.2 9.1C18.8 8.3 21.5 10.4 21.5 13.5"
                  fill="currentColor"
                  fillOpacity="0.28"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 13.5H24C24 19 19.6 22.5 14 22.5C8.4 22.5 4 19 4 13.5Z"
                  fill="currentColor"
                  fillOpacity="0.22"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M8.5 17.5C9.7 19.1 11.7 20 14 20"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeOpacity="0.7"
                />
                <path
                  d="M10.5 24.5H17.5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M11 5.8C11 4.8 11.8 4.4 11.8 3.4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M16.5 5.3C16.5 4.3 17.3 3.9 17.3 2.9"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="hb-mobile-drawer"
              className="inline-flex h-10 w-10 cursor-pointer flex-col items-center justify-center gap-[5px] rounded-full bg-white text-[#062C1E] shadow-[6px_8px_16px_rgba(6,44,30,0.1),inset_2px_2px_4px_rgba(255,255,255,0.95),inset_-1.5px_-1.5px_4px_rgba(6,44,30,0.05)] transition-transform active:scale-95 dark:bg-[#123a2a] dark:text-white dark:shadow-[0_10px_20px_-6px_rgba(0,0,0,0.45),inset_0_1.5px_3px_rgba(255,255,255,0.12)]"
            >
              <motion.span
                animate={menuOpen ? { rotate: 45, y: 7 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="block h-[2px] w-[18px] rounded-full bg-current"
              />
              <motion.span
                animate={menuOpen ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
                transition={{ duration: 0.16 }}
                className="block h-[2px] w-[18px] rounded-full bg-current"
              />
              <motion.span
                animate={menuOpen ? { rotate: -45, y: -7 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="block h-[2px] w-[18px] rounded-full bg-current"
              />
            </button>
          </div>
        </header>
      </div>

      {/* Mobile Slide-Down Clay Hamburger Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-40 bg-[#062C1E]/20 backdrop-blur-[2px] md:hidden"
              aria-hidden="true"
            />
            <motion.nav
              key="mobile-drawer"
              id="hb-mobile-drawer"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-[80px] right-0 left-0 z-50 mx-4 mt-2 overflow-hidden rounded-[28px] bg-white/95 p-5 shadow-2xl backdrop-blur-xl md:hidden dark:bg-[#0e2e21]/96"
            >
              <ul className="space-y-1">
                {mobileDrawerLinks.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          'flex items-center justify-between rounded-2xl px-4 py-3 font-display text-[15px] font-bold transition-colors',
                          active
                            ? 'clay-pill-active text-[#FF551A]'
                            : 'text-[#062C1E] hover:bg-[#EFF7F2] dark:text-white dark:hover:bg-white/8'
                        )}
                      >
                        <span>{item.label}</span>
                        {active && (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full bg-[#FF551A]"
                          />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex items-center justify-between border-t border-[#062C1E]/8 px-4 pt-3.5 pb-3 dark:border-white/10">
                <span className="text-xs font-semibold text-[#3F5C50] dark:text-[#bdd8c9]">
                  Appearance
                </span>
                <ThemeToggle className="h-9 w-9" />
              </div>

              <Link
                to={orderHref}
                onClick={() => setMenuOpen(false)}
                className="group clay-btn-primary mt-1 inline-flex h-12 w-full items-center justify-center gap-2 font-display text-sm"
              >
                <span>{isAuthenticated ? 'My Box' : 'Order Now'}</span>
                <ArrowUpRight
                  className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      <main id="main-content" className="flex-1 pt-[88px]">
        <Outlet />
      </main>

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
