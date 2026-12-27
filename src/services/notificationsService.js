import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function fetchMyNotifications(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(notificationId) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markAllNotificationsRead(userId) {
  if (!supabase || !userId) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}

export async function fetchNotificationPreferences(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return {
      email_enabled: true,
      in_app_enabled: true,
      push_enabled: false,
      delivery_updates: true,
      payment_updates: true,
      announcements: true,
    };
  }
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (
    data || {
      email_enabled: true,
      in_app_enabled: true,
      push_enabled: false,
      delivery_updates: true,
      payment_updates: true,
      announcements: true,
    }
  );
}

export async function updateNotificationPreferences(userId, prefs) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: userId, ...prefs }, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function saveDeviceToken({ userId, token, platform = 'android' }) {
  if (!supabase || !userId || !token) return;
  const { error } = await supabase
    .from('device_tokens')
    .upsert(
      { user_id: userId, token, platform, last_seen_at: new Date().toISOString() },
      { onConflict: 'token' }
    );
  if (error) throw error;
}

export async function removeDeviceToken(token) {
  if (!supabase || !token) return;
  await supabase.from('device_tokens').delete().eq('token', token);
}
