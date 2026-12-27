import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Smartphone } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { isNativePlatform, registerPushNotifications } from '@/lib/native';
import {
  fetchMyNotifications,
  fetchNotificationPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  saveDeviceToken,
  updateNotificationPreferences,
} from '@/services/notificationsService';
import { formatTimestamp } from '@/utils/dates';
import { cn } from '@/lib/cn';

export function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications', user?.id],
    queryFn: () => fetchMyNotifications(user?.id),
    enabled: Boolean(user?.id),
  });

  const { data: prefs } = useQuery({
    queryKey: ['notification-prefs', user?.id],
    queryFn: () => fetchNotificationPreferences(user?.id),
    enabled: Boolean(user?.id),
  });

  // Realtime subscription with automatic cleanup
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user?.id) return undefined;
    const channel = supabase
      .channel(`user-notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['my-notifications', user.id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-notifications', user?.id] }),
  });

  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(user?.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-notifications', user?.id] });
      toast.success('All caught up');
    },
  });

  const prefMutation = useMutation({
    mutationFn: (next) => updateNotificationPreferences(user?.id, next),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-prefs', user?.id] });
      toast.success('Preferences saved');
    },
  });

  const handleEnablePush = async () => {
    const res = await registerPushNotifications({
      onToken: async (token) => {
        if (user?.id) await saveDeviceToken({ userId: user.id, token, platform: 'android' });
      },
      onNotification: (n) => toast.info(n.title || 'Healthy Bites', n.body),
    });
    if (res.granted) {
      toast.success('Push notifications enabled');
      prefMutation.mutate({ ...prefs, push_enabled: true });
    } else {
      toast.info('Push unavailable', res.reason);
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Notifications" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Live updates for payment reviews, subscription activation, and deliveries.
          </p>
        </div>
        {notifications.some((n) => !n.is_read) && (
          <Button variant="outline" size="sm" onClick={() => readAllMutation.mutate()}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications yet"
              description="Important payment, activation, and delivery updates will appear here in real time."
            />
          ) : (
            notifications.map((n) => (
              <Card
                key={n.id}
                variant="soft"
                className={cn(
                  'p-5 transition-colors',
                  !n.is_read && 'border-l-4 border-l-brand bg-surface-tint/60'
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                      {n.category} · {formatTimestamp(n.created_at)}
                    </p>
                    <h2 className="mt-1 font-display text-base font-bold text-ink">{n.title}</h2>
                    <p className="mt-1 text-sm text-ink-secondary">{n.body}</p>
                  </div>
                  {!n.is_read && (
                    <Button variant="ghost" size="sm" onClick={() => readMutation.mutate(n.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>

        <Card variant="clay" className="h-fit p-6 space-y-4 lg:col-span-4">
          <h2 className="font-display text-lg font-bold text-ink">Preferences</h2>
          <div className="space-y-3 text-sm">
            {[
              { key: 'email_enabled', label: 'Transactional emails (Brevo)' },
              { key: 'payment_updates', label: 'Payment verification alerts' },
              { key: 'delivery_updates', label: 'Delivery status updates' },
              { key: 'announcements', label: 'Business announcements' },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-ink-secondary">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs?.[item.key])}
                  disabled={!isSupabaseConfigured || !prefs}
                  onChange={(e) =>
                    prefMutation.mutate({ ...prefs, [item.key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#234B37]"
                />
              </label>
            ))}
          </div>

          <div className="border-t border-border pt-4">
            <Button variant="secondary" size="sm" className="w-full" onClick={handleEnablePush}>
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              {isNativePlatform() ? 'Enable Android push alerts' : 'Push alerts (Android app)'}
            </Button>
            <p className="mt-2 text-[11px] text-ink-muted">
              In-app notifications stay durable even when push permission is off.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
