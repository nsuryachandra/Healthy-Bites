import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bike, ClipboardList, History, LogOut, User } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { ConfigBanner } from '@/components/shared/ConfigBanner';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/cn';

const RIDER_NAV = [
  { to: '/rider', label: 'Dashboard', icon: Bike, end: true },
  { to: '/rider/history', label: 'History', icon: History },
  { to: '/rider/profile', label: 'Profile', icon: User },
];

export function RiderLayout() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="clay-canvas flex min-h-dvh flex-col text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-white/88 backdrop-blur-xl dark:bg-[#0e2e21]/90">
        <div className="mx-auto flex h-[64px] max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/rider">
              <BrandLogo />
            </Link>
            <span className="clay-sticker hidden bg-[#00A859] px-2.5 py-0.5 font-display text-[10px] font-bold text-white uppercase sm:inline-flex">
              Rider
            </span>
          </div>

          <nav aria-label="Rider navigation" className="hidden items-center gap-1 sm:flex">
            {RIDER_NAV.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-3.5 py-1.5 font-display text-xs font-bold transition-colors',
                    isActive
                      ? 'clay-pill-active text-[#FF551A]'
                      : 'text-ink-secondary hover:text-ink'
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:pb-10">
        <ConfigBanner className="mb-5" compact />
        <Outlet />
      </main>

      {/* Mobile Rider Bottom Pill */}
      <nav
        aria-label="Rider mobile navigation"
        className="fixed right-4 bottom-3 left-4 z-40 flex h-14 items-center rounded-full bg-white/92 px-2 backdrop-blur-xl shadow-[10px_14px_28px_rgba(6,44,30,0.12),inset_2px_2px_5px_rgba(255,255,255,0.95)] sm:hidden dark:bg-[#0e2e21]/92"
      >
        <div className="grid w-full grid-cols-3">
          {RIDER_NAV.map(({ to, label, icon: TabIcon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold',
                  isActive ? 'text-[#FF551A]' : 'text-ink-muted'
                )
              }
            >
              <TabIcon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <footer className="hidden border-t border-border py-4 text-center text-[11px] text-ink-muted sm:block">
        <ClipboardList className="mr-1 inline h-3 w-3" aria-hidden="true" />
        Signed in as {profile?.full_name || user?.email}
      </footer>
    </div>
  );
}
