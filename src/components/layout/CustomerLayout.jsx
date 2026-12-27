import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CreditCard,
  Home,
  LogOut,
  Package,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { ConfigBanner } from '@/components/shared/ConfigBanner';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchMyNotifications } from '@/services/notificationsService';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/subscriptions', label: 'Subscriptions', icon: Package },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/deliveries', label: 'Deliveries', icon: Truck },
  { to: '/app/payments', label: 'Payments', icon: CreditCard },
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/app/profile', label: 'Profile', icon: User },
];

const MOBILE_TABS = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/subscriptions', label: 'Plans', icon: Package },
  { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/app/notifications', label: 'Alerts', icon: Bell },
  { to: '/app/profile', label: 'Profile', icon: User },
];

export function CustomerLayout() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => fetchMyNotifications(user?.id),
    enabled: Boolean(user?.id),
  });
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-[72px] items-center px-6">
          <Link to="/">
            <BrandLogo />
          </Link>
        </div>

        <nav aria-label="Customer navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand text-brand-ink hb-btn-shadow font-semibold'
                    : 'text-ink-secondary hover:bg-surface-tint hover:text-ink'
                )
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {label === 'Notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-ink">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}

          {isAdmin && (
            <div className="mt-4 border-t border-border pt-4">
              <NavLink
                to="/admin"
                className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-forest hover:bg-surface-tint dark:text-accent"
              >
                <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
                Admin Control Centre
              </NavLink>
            </div>
          )}
        </nav>

        <div className="border-t border-border p-4">
          <div className="mb-3 rounded-2xl bg-surface-tint px-3.5 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">
              {profile?.full_name || user?.email?.split('@')[0] || 'Customer'}
            </p>
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-sm font-medium text-ink-secondary transition hover:bg-bg-subtle hover:text-ink cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-border bg-bg/90 px-4 backdrop-blur-md sm:px-6 lg:px-8 hb-safe-top">
          <div className="flex items-center gap-3 lg:hidden">
            <Link to="/">
              <BrandLogo markClassName="h-8 w-8" />
            </Link>
          </div>
          <div className="hidden lg:block">
            <Link
              to="/plans"
              className="text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
            >
              Explore 26-day plans →
            </Link>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/app/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-surface-tint"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-forest px-1 text-[10px] font-bold text-accent dark:bg-accent dark:text-accent-ink">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <ConfigBanner className="mb-6" compact />
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Customer mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md lg:hidden hb-safe-bottom"
      >
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-forest dark:text-accent font-semibold' : 'text-ink-muted'
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
              {label === 'Alerts' && unreadCount > 0 && (
                <span className="absolute top-1.5 right-[22%] h-2 w-2 rounded-full bg-peach" />
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
