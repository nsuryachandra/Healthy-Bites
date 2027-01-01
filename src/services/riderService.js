import { supabase, isSupabaseConfigured } from '@/lib/supabase';

/* -------------------- RIDER SELF-SERVICE -------------------- */

export async function fetchMyRiderProfile(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('riders')
    .select('*, active_zone:active_zone_id (id, name)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateRiderAvailability(riderId, isAvailable) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('riders')
    .update({ is_available: Boolean(isAvailable) })
    .eq('id', riderId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchMyRiderAssignments(riderId) {
  if (!isSupabaseConfigured || !supabase || !riderId) return [];
  const { data, error } = await supabase
    .from('delivery_assignments')
    .select(
      `
      *,
      deliveries (
        id, scheduled_date, status, notes, delivered_at,
        subscriptions (
          id, delivery_window, delivery_window_label,
          subscription_items (product_name, quantity_label),
          addresses (label, recipient_name, phone, line1, line2, landmark, city, postal_code, latitude, longitude)
        )
      )
    `
    )
    .eq('rider_id', riderId)
    .order('offered_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function respondToAssignment({ assignmentId, accept, reason = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('rider_respond_assignment', {
    p_assignment_id: assignmentId,
    p_accept: Boolean(accept),
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function updateRiderDeliveryStage({ deliveryId, status, note = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('rider_update_delivery_stage', {
    p_delivery_id: deliveryId,
    p_status: status,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function verifyDeliveryOtp({ deliveryId, code }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('verify_delivery_otp', {
    p_delivery_id: deliveryId,
    p_code: String(code || '').trim(),
  });
  if (error) throw error;
  return data;
}

export async function pushRiderLocation({ deliveryId, lat, lng, accuracyM = null, heading = null }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.rpc('rider_push_location', {
    p_delivery_id: deliveryId,
    p_lat: Number(lat),
    p_lng: Number(lng),
    p_accuracy_m: accuracyM != null ? Number(accuracyM) : null,
    p_heading: heading != null ? Number(heading) : null,
  });
  if (error) throw error;
}

/* -------------------- CUSTOMER OTP & TRACKING -------------------- */

export async function fetchMyDeliveryOtp(deliveryId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('get_my_delivery_otp', {
    p_delivery_id: deliveryId,
  });
  if (error) throw error;
  return data;
}

export async function fetchDeliveryTracking(deliveryId) {
  if (!isSupabaseConfigured || !supabase || !deliveryId) return null;
  const { data, error } = await supabase
    .from('deliveries')
    .select(
      `
      *,
      subscriptions (
        id, delivery_window, delivery_window_label,
        subscription_items (product_name, quantity_label),
        addresses (label, line1, landmark, city, postal_code, latitude, longitude)
      ),
      delivery_assignments (
        id, status, is_active, accepted_at, picked_up_at, completed_at,
        riders (id, full_name, vehicle_type, vehicle_number)
      ),
      rider_locations (latitude, longitude, accuracy_m, heading, updated_at),
      delivery_status_history (id, from_status, to_status, note, created_at)
    `
    )
    .eq('id', deliveryId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/* -------------------- ADMIN RIDER & LIVE MAP -------------------- */

export async function fetchAllRidersAdmin() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('riders')
    .select(
      `
      *,
      profiles:user_id (email, phone, is_suspended),
      active_zone:active_zone_id (id, name),
      delivery_assignments (id, status, is_active)
    `
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function updateRiderAdmin(riderId, fields) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('riders')
    .update(fields)
    .eq('id', riderId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function approveRiderApplicationAdmin({ riderId, note = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('approve_rider_application', {
    p_rider_id: riderId,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function rejectRiderApplicationAdmin({ riderId, reason = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('reject_rider_application', {
    p_rider_id: riderId,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function assignDeliveryRiderAdmin({ deliveryId, riderId, reason = '' }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('assign_delivery_to_rider', {
    p_delivery_id: deliveryId,
    p_rider_id: riderId,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
  return data;
}

export async function completeDeliveryOverrideAdmin({ deliveryId, reason }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('admin_complete_delivery_override', {
    p_delivery_id: deliveryId,
    p_reason: reason.trim(),
  });
  if (error) throw error;
  return data;
}

export async function fetchActiveRiderLocationsAdmin() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('rider_locations')
    .select(
      `
      *,
      riders (id, full_name, phone, vehicle_type, vehicle_number),
      deliveries (
        id, status, scheduled_date,
        profiles:user_id (full_name),
        subscriptions (
          subscription_items (product_name, quantity_label),
          addresses (label, city, postal_code, latitude, longitude)
        )
      )
    `
    )
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
