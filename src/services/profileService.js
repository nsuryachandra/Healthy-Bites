import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function fetchProfile(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId, { fullName, phone }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: fullName.trim(), phone: phone.trim() })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchUserRoles(userId, { throwOnError = false } = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  if (error) {
    if (throwOnError) throw error;
    return [];
  }
  return (data || []).map((r) => r.role);
}

export async function fetchMyAddresses(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveAddress(userId, address, addressId = null) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    user_id: userId,
    label: address.label.trim(),
    recipient_name: address.recipientName.trim(),
    phone: address.phone.trim(),
    line1: address.line1.trim(),
    line2: address.line2?.trim() || null,
    landmark: address.landmark?.trim() || null,
    city: address.city.trim(),
    state: address.state.trim(),
    postal_code: address.postalCode.trim(),
    is_default: Boolean(address.isDefault),
    latitude: address.latitude != null && address.latitude !== '' ? Number(address.latitude) : null,
    longitude: address.longitude != null && address.longitude !== '' ? Number(address.longitude) : null,
    location_source: address.locationSource || (address.latitude != null ? 'MAP_PIN' : 'MANUAL'),
    zone_id: address.zoneId || null,
    is_serviceable:
      typeof address.isServiceable === 'boolean' ? address.isServiceable : null,
  };

  if (payload.is_default) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId);
  }

  if (addressId) {
    const { data, error } = await supabase
      .from('addresses')
      .update(payload)
      .eq('id', addressId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase.from('addresses').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function deleteAddress(addressId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('addresses').delete().eq('id', addressId);
  if (error) throw error;
}

export async function submitAccountDeletionRequest({ reason }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('request_account_deletion', {
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
  return data;
}
