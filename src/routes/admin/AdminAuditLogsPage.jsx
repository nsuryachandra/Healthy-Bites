import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { PageMeta } from '@/components/ui/PageMeta';
import { fetchAuditLogs } from '@/services/adminService';
import { formatTimestamp } from '@/utils/dates';

export function AdminAuditLogsPage() {
  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => fetchAuditLogs(150),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Audit Logs" />
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">Immutable audit log</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Append-only record of sensitive payment approvals, rejections, delivery changes, and administrative actions.
        </p>
      </div>

      <Card variant="clay" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-tint text-xs font-bold tracking-wider text-ink-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">Time</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Target</th>
                <th className="px-5 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-ink-secondary">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-tint/40">
                    <td className="px-5 py-3.5 text-xs text-ink-muted whitespace-nowrap">
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink">
                      {log.actor?.email || 'System'}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-bold text-ink">
                      {log.action}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {log.target_table}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-ink-secondary max-w-xs truncate">
                      {log.after_state ? JSON.stringify(log.after_state) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
