import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bike,
  Boxes,
  CreditCard,
  FileClock,
  LayoutDashboard,
  LogOut,
  Map,
  MapPin,
  Menu,
  PackageCheck,
  Settings,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { ConfigBanner } from '@/components/shared/ConfigBanner';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { fetchAdminOverviewMetrics } from '@/services/adminService';
import { cn } from '@/lib/cn';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/payments', label: 'Payment Queue', icon: CreditCard, badgeKey: 'pending_payments' },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: PackageCheck },
  { to: '/admin/deliveries', label: 'Deliveries', icon: Truck },
  { to: '/admin/riders', label: 'Riders', icon: Bike },
  { to: '/admin/live-map', label: 'Live Map', icon: Map },
  { to: '/admin/zones', label: 'Service Areas', icon: MapPin },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/products', label: 'Products', icon: Boxes },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileClock },
  { to: '/admin/settings', label: 'Business Settings', icon: Settings },
];

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, isOwner, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: metrics } = useQuery({
    queryKey: ['admin-overview-metrics'],
    queryFn: fetchAdminOverviewMetrics,
    refetchInterval: 60000,
  });

  // Realtime updates for admin payment queue & deliveries
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;
    const channel = supabase
      .channel('admin-live-ops')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_records' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-overview-metrics'] });
        queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => {
        queryClient.invalidateQueries({ queryKey: ['admin-overview-metrics'] });
        queryClient.invalidateQueries({ queryKey: ['admin-deliveries'] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const navContent = (
    <>
      <div className="flex h-[72px] items-center justify-between px-5">
        <Link to="/admin" onClick={() => setSidebarOpen(false)}>
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close admin sidebar"
          className="rounded-full p-2 text-ink-muted hover:bg-surface-tint lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pb-3">
        <span className="inline-flex items-center rounded-full bg-forest px-3 py-1 text-[11px] font-bold tracking-wide text-accent uppercase">
          {isOwner ? 'Owner Control Centre' : 'Admin Control Centre'}
        </span>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {ADMIN_NAV.map(({ to, label, icon: Icon, end, badgeKey }) => {
          const badgeVal = badgeKey ? metrics?.[badgeKey] || 0 : 0;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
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
              {badgeVal > 0 && (
                <span className="rounded-full bg-peach px-2 py-0.5 text-[11px] font-bold text-peach-ink">
                  {badgeVal}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="mb-3 rounded-2xl bg-surface-tint px-3.5 py-2.5">
          <p className="truncate text-sm font-semibold text-ink">
            {profile?.full_name || user?.email?.split('@')[0] || 'Admin'}
          </p>
          <p className="truncate text-xs text-ink-muted">{user?.email}</p>
        </div>
        <div className="flex flex-col gap-1">
          <Link
            to="/"
            className="rounded-2xl px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-bg-subtle hover:text-ink"
          >
            View public website ↗
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-sm font-medium text-ink-secondary hover:bg-bg-subtle hover:text-ink cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        {navContent}
      </aside>

      {/* Mobile slide-over */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#122018]/50 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col bg-surface shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-border bg-bg/90 px-4 backdrop-blur-md sm:px-6 lg:px-8 hb-safe-top">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-sm font-bold text-ink">
              Operations Dashboard
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <ConfigBanner className="mb-6" compact />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
