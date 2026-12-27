import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { fetchAdminCustomers, toggleCustomerSuspension } from '@/services/adminService';
import { formatTimestamp } from '@/utils/dates';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminCustomersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers', search],
    queryFn: () => fetchAdminCustomers(search),
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, suspend }) => toggleCustomerSuspension(id, suspend),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      toast.success('Customer status updated');
    },
    onError: (err) => toast.error('Action failed', toUserFriendlyError(err)),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Customers" />
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Customers</h1>
          <p className="mt-1 text-sm text-ink-secondary">Search registered accounts and manage access.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <Input
            aria-label="Search customers"
            placeholder="Search name, email, phone..."
            inputClassName="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card variant="clay" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-tint text-xs font-bold tracking-wider text-ink-muted uppercase">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5">Roles</th>
                <th className="px-5 py-3.5">Subscriptions</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-ink-secondary">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const roleList = (c.user_roles || []).map((r) => r.role);
                  const isOwner = roleList.includes('owner');
                  return (
                    <tr key={c.id} className="hover:bg-surface-tint/40">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-ink">{c.full_name}</p>
                        <p className="text-xs text-ink-muted">{c.email}</p>
                        <p className="text-[11px] text-ink-muted">Joined {formatTimestamp(c.created_at)}</p>
                      </td>
                      <td className="px-5 py-4 text-ink-secondary">{c.phone || '—'}</td>
                      <td className="px-5 py-4 text-xs capitalize text-ink-secondary">
                        {roleList.join(', ') || 'customer'}
                      </td>
                      <td className="px-5 py-4 text-ink-secondary">{c.subscriptions?.length || 0}</td>
                      <td className="px-5 py-4">
                        <Badge
                          label={c.is_suspended ? 'Suspended' : 'Active'}
                          tone={c.is_suspended ? 'danger' : 'success'}
                          icon={c.is_suspended ? 'Ban' : 'CheckCircle2'}
                        />
                      </td>
                      <td className="px-5 py-4 text-right">
                        {!isOwner && (
                          <Button
                            size="sm"
                            variant={c.is_suspended ? 'secondary' : 'outline'}
                            onClick={() =>
                              suspendMutation.mutate({ id: c.id, suspend: !c.is_suspended })
                            }
                          >
                            {c.is_suspended ? 'Restore' : 'Suspend'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
