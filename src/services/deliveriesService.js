import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function fetchMyDeliveries(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];

  const { data, error } = await supabase
    .from('deliveries')
    .select(
      `
      *,
      subscriptions (
        id, status, start_date, end_date,
        subscription_items (product_name, quantity_label)
      )
    `
    )
    .eq('user_id', userId)
    .order('scheduled_date', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchDeliveriesAdmin({ status = '', date = '' } = {}) {
  if (!isSupabaseConfigured || !supabase) return [];

  let query = supabase
    .from('deliveries')
    .select(
      `
      *,
      profiles:user_id (id, full_name, phone, email),
      subscriptions (
        id, status, start_date, end_date, delivery_window, delivery_window_label,
        subscription_items (product_name, quantity_label),
        addresses (label, recipient_name, phone, line1, line2, landmark, city, postal_code)
      ),
      delivery_assignments (
        id, status, is_active, rider_id,
        riders (id, full_name, phone, vehicle_type)
      )
    `
    )
    .order('scheduled_date', { ascending: true });

  if (status) query = query.eq('status', status);
  if (date) query = query.eq('scheduled_date', date);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function updateDeliveryStatusAdmin({ deliveryId, status, notes = '', rescheduledDate = null }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('update_delivery_status', {
    p_delivery_id: deliveryId,
    p_status: status,
    p_notes: notes?.trim() || null,
    p_rescheduled_date: rescheduledDate || null,
  });
  if (error) throw error;
  return data;
}
