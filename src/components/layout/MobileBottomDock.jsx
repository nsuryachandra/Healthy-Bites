import { Link, NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { CupSoda, House, Package, User } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/features/cart/CartContext';
import { cn } from '@/lib/cn';

/**
 * Single unified Mobile Emerald Dock (< 1024px) shared across BOTH PublicLayout
 * (Home, Menu, Juices, Plans) and CustomerLayout (/app/*) so the bottom bar
 * never changes shape, icons, or positions as the user navigates.
 */
export function MobileBottomDock({ breakpointClass = 'md:hidden' }) {
  const { isAuthenticated } = useAuth();
  const { count: cartCount } = useCart();

  const leftTabs = [
    { to: '/', label: 'Home', icon: House, end: true },
    { to: '/plans/fresh-juice', label: 'Juices', icon: CupSoda },
  ];

  const rightTabs = [
    { to: isAuthenticated ? '/app/subscriptions' : '/plans', label: 'Plans', icon: Package },
    { to: isAuthenticated ? '/app' : '/login', label: isAuthenticated ? 'My Box' : 'Account', icon: User, end: isAuthenticated },
  ];

  const orbHref = cartCount > 0 ? '/app/cart' : '/plans';

  return (
    <nav
      aria-label="Mobile app navigation"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      className={cn(
        'pointer-events-none fixed right-3 bottom-4 left-3 z-[90]',
        breakpointClass
      )}
    >
      <div className="pointer-events-auto relative mx-auto grid h-[62px] max-w-[420px] grid-cols-5 items-center rounded-[26px] bg-gradient-to-b from-[#0A3A28] to-[#062C1E] px-1.5 shadow-[0_18px_36px_-10px_rgba(6,44,30,0.48),inset_0_1px_0_rgba(255,255,255,0.16)] ring-1 ring-white/10">
        {leftTabs.map(({ to, label, icon: TabIcon, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex h-full flex-col items-center justify-center gap-0.5 transition-transform active:scale-90',
                isActive ? 'text-[#FFC700]' : 'text-white/55 hover:text-white/85'
              )
            }
          >
            {({ isActive }) => (
              <>
                <TabIcon className="h-[20px] w-[20px]" strokeWidth={isActive ? 2.3 : 1.7} aria-hidden="true" />
                <span className="font-display text-[9.5px] font-bold tracking-[0.02em]">{label}</span>
                {isActive && (
                  <motion.span
                    layoutId="hb-unified-dock-dot"
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    className="h-1 w-1 rounded-full bg-[#FFC700] shadow-[0_0_8px_#FFC700]"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}

        {/* Center Raised Puffy Citrus Bowl Orb */}
        <div className="flex items-center justify-center">
          <Link
            to={orbHref}
            aria-label={cartCount > 0 ? `Open cart (${cartCount} items)` : 'Explore 26-day plans'}
            className="group relative -mt-7 flex h-[58px] w-[58px] items-center justify-center rounded-full bg-gradient-to-b from-[#FF6E3A] to-[#EA4612] text-white ring-[5px] ring-[#F4FAF6] shadow-[0_14px_26px_-6px_rgba(234,70,18,0.6),inset_0_2px_4px_rgba(255,255,255,0.45),inset_0_-3px_6px_rgba(140,30,0,0.28)] transition-transform duration-200 active:scale-90 dark:ring-[#0c1d15]"
          >
            <svg
              width="25"
              height="25"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:-translate-y-0.5"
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
              <path d="M10.5 24.5H17.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M11 5.8C11 4.8 11.8 4.4 11.8 3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M16.5 5.3C16.5 4.3 17.3 3.9 17.3 2.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFC700] px-1 font-display text-[10px] font-extrabold text-[#062C1E] shadow-md">
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </Link>
        </div>

        {rightTabs.map(({ to, label, icon: TabIcon, end }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex h-full flex-col items-center justify-center gap-0.5 transition-transform active:scale-90',
                isActive ? 'text-[#FFC700]' : 'text-white/55 hover:text-white/85'
              )
            }
          >
            {({ isActive }) => (
              <>
                <TabIcon className="h-[20px] w-[20px]" strokeWidth={isActive ? 2.3 : 1.7} aria-hidden="true" />
                <span className="font-display text-[9.5px] font-bold tracking-[0.02em]">{label}</span>
                {isActive && (
                  <motion.span
                    layoutId="hb-unified-dock-dot"
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    className="h-1 w-1 rounded-full bg-[#FFC700] shadow-[0_0_8px_#FFC700]"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
