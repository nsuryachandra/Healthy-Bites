import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { fetchSupportMessages, sendAdminAnnouncement } from '@/services/adminService';
import { formatTimestamp } from '@/utils/dates';
import { toUserFriendlyError } from '@/lib/supabase';

export function AdminNotificationsPage() {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState('ALL_CUSTOMERS');

  const { data: supportMessages = [] } = useQuery({
    queryKey: ['admin-support-messages'],
    queryFn: fetchSupportMessages,
  });

  const sendMutation = useMutation({
    mutationFn: () => sendAdminAnnouncement({ title, body, target }),
    onSuccess: (count) => {
      toast.success('Notification dispatched', `Delivered to ${count} customer account(s).`);
      setTitle('');
      setBody('');
    },
    onError: (err) => toast.error('Send failed', toUserFriendlyError(err)),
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
          </Select>
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday delivery notice" />
          <Textarea label="Message" required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a clear update..." />
          <Button
            loading={sendMutation.isPending}
            disabled={title.trim().length < 3 || body.trim().length < 5}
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
                <div key={msg.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
                  <div className="flex justify-between gap-2">
                    <p className="font-bold text-ink">{msg.subject}</p>
                    <span className="text-[11px] text-ink-muted shrink-0">{formatTimestamp(msg.created_at)}</span>
                  </div>
                  <p className="text-xs text-ink-muted">{msg.name} · {msg.email}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{msg.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
