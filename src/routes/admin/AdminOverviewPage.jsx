import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  PackageCheck,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageMeta } from '@/components/ui/PageMeta';
import { Skeleton } from '@/components/ui/Skeleton';
import { fetchAdminOverviewMetrics, fetchAuditLogs } from '@/services/adminService';
import { formatINR } from '@/utils/money';
import { formatTimestamp } from '@/utils/dates';

export function AdminOverviewPage() {
  const { data: metrics, isLoading } = useQuery({
    queryKey: ['admin-overview-metrics'],
    queryFn: fetchAdminOverviewMetrics,
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit-logs-recent'],
    queryFn: () => fetchAuditLogs(8),
  });

  const kpis = [
    { label: 'Registered customers', value: metrics?.total_customers ?? 0, icon: Users },
    { label: 'Active subscriptions', value: metrics?.active_subscriptions ?? 0, icon: PackageCheck },
    { label: 'Pending payment reviews', value: metrics?.pending_payments ?? 0, icon: CreditCard, highlight: (metrics?.pending_payments ?? 0) > 0 },
    { label: 'Approved revenue', value: formatINR(Number(metrics?.approved_revenue_paise ?? 0)), icon: IndianRupee },
    { label: 'Approved payments', value: metrics?.approved_payments ?? 0, icon: CheckCircle2 },
    { label: 'Rejected payments', value: metrics?.rejected_payments ?? 0, icon: XCircle },
    { label: "Today's deliveries", value: metrics?.todays_deliveries ?? 0, icon: CalendarClock },
    { label: 'Upcoming deliveries', value: metrics?.upcoming_deliveries ?? 0, icon: Truck },
    { label: 'Completed deliveries', value: metrics?.completed_deliveries ?? 0, icon: CheckCircle2 },
    { label: 'Failed deliveries', value: metrics?.failed_deliveries ?? 0, icon: AlertTriangle, highlight: (metrics?.failed_deliveries ?? 0) > 0 },
    { label: 'Active riders', value: metrics?.active_riders ?? 0, icon: Bike },
  ];

  return (
    <div className="space-y-6">
      <PageMeta title="Admin Overview" />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-forest uppercase dark:text-accent">
            Healthy Bites Operations
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-ink">Overview</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Live metrics computed directly from PostgreSQL records. Zero fabricated numbers.
          </p>
        </div>
        <Link to="/admin/payments">
          <Button>
            Review payment queue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((item) => (
            <Card
              key={item.label}
              variant={item.highlight ? 'elevated' : 'clay'}
              className={`p-5 ${item.highlight ? 'ring-2 ring-peach' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-muted">{item.label}</span>
                <item.icon className="h-4 w-4 text-forest dark:text-accent" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-2xl font-extrabold text-ink">{item.value}</p>
            </Card>
          ))}
        </div>
      )}

      <Card variant="soft" className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ink">Recent admin activity</h2>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-forest hover:underline dark:text-accent">
            Full audit log →
          </Link>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-ink-secondary">No administrative actions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {auditLogs.map((log) => (
              <li key={log.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold text-ink">{log.action.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-ink-secondary">
                    {log.actor?.email || 'System'} · {log.target_table}
                  </p>
                </div>
                <span className="text-xs text-ink-muted">{formatTimestamp(log.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
