import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CreditCard,
  MailWarning,
  Package,
  Truck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchMySubscriptions } from '@/services/subscriptionsService';
import { fetchMyDeliveries } from '@/services/deliveriesService';
import { fetchMyNotifications } from '@/services/notificationsService';
import { SUBSCRIPTION_STATUS_META } from '@/utils/constants';
import { calculateSubscriptionProgress, formatDisplayDate, getTodayInTimezone } from '@/utils/dates';
import { formatINR } from '@/utils/money';

export function CustomerHomePage() {
  const { user, profile, isEmailVerified } = useAuth();

  const { data: subscriptions = [], isLoading: subsLoading } = useQuery({
    queryKey: ['my-subscriptions', user?.id],
    queryFn: () => fetchMySubscriptions(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: deliveries = [] } = useQuery({
    queryKey: ['my-deliveries', user?.id],
    queryFn: () => fetchMyDeliveries(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => fetchMyNotifications(user?.id),
    enabled: Boolean(user?.id),
  });

  const activeSub = subscriptions.find((s) => s.status === 'ACTIVE');
  const pendingSub = subscriptions.find(
    (s) => s.status === 'PENDING_VERIFICATION' || s.status === 'PENDING_PAYMENT'
  );
  const todayStr = getTodayInTimezone();
  const nextDelivery = deliveries.find(
    (d) =>
      d.scheduled_date >= todayStr &&
      ['SCHEDULED', 'PENDING', 'RESCHEDULED'].includes(d.status)
  );
  const unreadNotifs = notifications.filter((n) => !n.is_read).slice(0, 3);

  const progress = activeSub
    ? calculateSubscriptionProgress(activeSub.start_date, activeSub.end_date)
    : null;

  const firstName = profile?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      <PageMeta title="My Portal" />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-forest uppercase dark:text-accent">
            Customer Portal
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-ink">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track your 26-day subscriptions, UPI verification status, and confirmed deliveries.
          </p>
        </div>
        <Link to="/plans">
          <Button>
            Browse 26-day plans
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {!isEmailVerified && (
        <Card variant="tint" className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning-ink)]" />
            <div>
              <p className="text-sm font-bold text-ink">Verify your email address</p>
              <p className="text-xs text-ink-secondary">
                Email verification is required before subscribing to any 26-day plan.
              </p>
            </div>
          </div>
          <Link to="/verify-email">
            <Button variant="outline" size="sm">
              Verify now
            </Button>
          </Link>
        </Card>
      )}

      {subsLoading ? (
        <div className="grid gap-5 md:grid-cols-3">
          <Skeleton className="h-44 md:col-span-2" />
          <Skeleton className="h-44" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Active or pending subscription summary */}
          <Card variant="clay" className="p-6 lg:col-span-2">
            {activeSub ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge {...SUBSCRIPTION_STATUS_META[activeSub.status]} />
                    <h2 className="mt-3 font-display text-2xl font-extrabold text-ink">
                      {activeSub.subscription_items?.[0]?.product_name || '26-Day Subscription'}
                    </h2>
                    <p className="text-sm text-ink-secondary">
                      {activeSub.subscription_items?.[0]?.quantity_label} ·{' '}
                      {formatINR(activeSub.total_amount_paise)}
                    </p>
                  </div>
                  <div className="text-right text-xs text-ink-muted">
                    <p>Period</p>
                    <p className="mt-1 font-semibold text-ink">
                      {formatDisplayDate(activeSub.start_date)} – {formatDisplayDate(activeSub.end_date)}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-ink-secondary">
                    <span>
                      Day {progress.elapsedDays} of {progress.totalDays}
                    </span>
                    <span>{progress.remainingDays} days remaining</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-tint">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-500"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link to="/app/calendar">
                    <Button variant="secondary" size="sm">
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      Open calendar
                    </Button>
                  </Link>
                  <Link to="/app/subscriptions">
                    <Button variant="ghost" size="sm">
                      Subscription details
                    </Button>
                  </Link>
                </div>
              </div>
            ) : pendingSub ? (
              <div className="space-y-4">
                <Badge {...SUBSCRIPTION_STATUS_META[pendingSub.status]} />
                <h2 className="font-display text-xl font-bold text-ink">
                  {pendingSub.subscription_items?.[0]?.product_name || 'Pending Subscription'}
                </h2>
                <p className="text-sm text-ink-secondary">
                  {pendingSub.status === 'PENDING_PAYMENT'
                    ? 'Complete your manual UPI transfer and submit your transaction reference (UTR) to request activation.'
                    : 'Your UPI reference is waiting for manual owner verification. Your subscription will activate only after owner approval.'}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link to={pendingSub.status === 'PENDING_PAYMENT' ? `/app/subscriptions/${pendingSub.id}/pay` : '/app/payments'}>
                    <Button size="sm">
                      {pendingSub.status === 'PENDING_PAYMENT' ? 'Complete payment' : 'View payment status'}
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-between gap-4 py-2 sm:flex-row sm:items-center">
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-tint text-forest dark:text-accent">
                    <Package className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-xl font-bold text-ink">
                    No active 26-day subscription yet
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-ink-secondary">
                    Choose a Fruit Box, Fresh Juice, or Chicken Bowl subscription to get started.
                  </p>
                </div>
                <Link to="/plans">
                  <Button>Choose a plan</Button>
                </Link>
              </div>
            )}
          </Card>

          {/* Next confirmed delivery */}
          <Card variant="soft" className="p-6">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-ink-muted uppercase">
              <Truck className="h-4 w-4 text-forest dark:text-accent" aria-hidden="true" />
              Next confirmed delivery
            </div>
            {nextDelivery ? (
              <div className="mt-4 space-y-2">
                <p className="font-display text-2xl font-extrabold text-ink">
                  {formatDisplayDate(nextDelivery.scheduled_date, 'EEE, d MMM')}
                </p>
                <p className="text-sm text-ink-secondary">
                  {nextDelivery.subscriptions?.subscription_items?.[0]?.product_name || 'Subscription'}
                </p>
                <Link to="/app/deliveries" className="inline-block pt-2 text-xs font-semibold text-forest hover:underline dark:text-accent">
                  View delivery history →
                </Link>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-sm font-semibold text-ink">No confirmed dates yet</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  Healthy Bites only displays confirmed schedules generated after owner approval
                  and delivery frequency setup.
                </p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Quick access tiles + recent notifications */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 lg:col-span-1">
          {[
            { to: '/app/subscriptions', label: 'My Plans', icon: Package },
            { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
            { to: '/app/payments', label: 'Payments', icon: CreditCard },
            { to: '/app/notifications', label: 'Alerts', icon: Bell },
          ].map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="block">
              <Card variant="flat" className="flex h-full flex-col justify-between p-4 hover:border-border-strong hover:bg-surface-tint/60">
                <Icon className="h-5 w-5 text-forest dark:text-accent" aria-hidden="true" />
                <span className="mt-4 text-sm font-semibold text-ink">{label}</span>
              </Card>
            </Link>
          ))}
        </div>

        <Card variant="soft" className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-ink">Recent notifications</h2>
            <Link to="/app/notifications" className="text-xs font-semibold text-forest hover:underline dark:text-accent">
              View all
            </Link>
          </div>
          {unreadNotifs.length === 0 ? (
            <p className="text-sm text-ink-secondary">You&apos;re all caught up — no unread notifications.</p>
          ) : (
            <ul className="divide-y divide-border">
              {unreadNotifs.map((n) => (
                <li key={n.id} className="py-3">
                  <p className="text-sm font-semibold text-ink">{n.title}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
