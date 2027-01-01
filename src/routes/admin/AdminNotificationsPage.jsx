import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Send } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import {
  fetchAdminCustomers,
  fetchSupportMessages,
  resolveSupportMessage,
  sendAdminAnnouncement,
} from '@/services/adminService';
import { formatTimestamp } from '@/utils/dates';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminNotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState('ALL_CUSTOMERS');
  const [targetUserId, setTargetUserId] = useState('');

  const { data: supportMessages = [] } = useQuery({
    queryKey: ['admin-support-messages'],
    queryFn: fetchSupportMessages,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['admin-customers-for-notify'],
    queryFn: () => fetchAdminCustomers(''),
    enabled: target === 'SPECIFIC_USER',
  });

  const sendMutation = useMutation({
    mutationFn: () => sendAdminAnnouncement({ title, body, target, targetUserId }),
    onSuccess: (count) => {
      toast.success('Notification dispatched', `Delivered to ${count} customer account(s).`);
      setTitle('');
      setBody('');
      setTargetUserId('');
    },
    onError: (err) => toast.error('Send failed', toUserFriendlyError(err)),
  });

  const resolveMsgMutation = useMutation({
    mutationFn: ({ id, status }) => resolveSupportMessage(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-support-messages'] });
      toast.success('Message status updated');
    },
    onError: (err) => toast.error('Update failed', toUserFriendlyError(err)),
  });

  return (
    <div className="space-y-6">
      <PageMeta title="Notifications & Support Inbox" />
      <h1 className="font-display text-3xl font-extrabold text-ink">Notifications &amp; inbox</h1>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card variant="clay" className="p-6 space-y-4 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-ink">Send announcement</h2>
          <Select label="Audience" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="ALL_CUSTOMERS">All active customer accounts</option>
            <option value="ACTIVE_SUBSCRIBERS">Customers with active subscriptions</option>
            <option value="SPECIFIC_USER">Specific user</option>
          </Select>
          {target === 'SPECIFIC_USER' && (
            customers.length > 0 ? (
              <Select label="Select customer" value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
                <option value="">Choose recipient...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || 'Customer'} ({c.email})
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                label="Recipient user UUID"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="Paste customer user ID"
              />
            )
          )}
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday delivery notice" />
          <Textarea label="Message" required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a clear update..." />
          <Button
            loading={sendMutation.isPending}
            disabled={
              title.trim().length < 3 ||
              body.trim().length < 5 ||
              (target === 'SPECIFIC_USER' && !targetUserId.trim())
            }
            onClick={() => sendMutation.mutate()}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Send in-app notification
          </Button>
        </Card>

        <Card variant="soft" className="p-6 space-y-4 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-ink">Contact form messages</h2>
          {supportMessages.length === 0 ? (
            <p className="text-sm text-ink-secondary">No customer inquiries yet.</p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {supportMessages.map((msg) => (
                <div key={msg.id} className="rounded-2xl border border-border bg-surface p-4 text-sm space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{msg.subject}</p>
                      <p className="text-xs text-ink-muted">{msg.name} · {msg.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        label={msg.status || 'OPEN'}
                        tone={msg.status === 'RESOLVED' ? 'success' : 'warning'}
                      />
                      <span className="text-[11px] text-ink-muted shrink-0">{formatTimestamp(msg.created_at)}</span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-secondary">{msg.message}</p>
                  {msg.status !== 'RESOLVED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={resolveMsgMutation.isPending && resolveMsgMutation.variables?.id === msg.id}
                      onClick={() => resolveMsgMutation.mutate({ id: msg.id, status: 'RESOLVED' })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark resolved
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
