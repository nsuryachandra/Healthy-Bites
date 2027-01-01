import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { evaluateServiceZonesLocal } from './geoService';

export async function fetchActiveServiceZones() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('service_zones')
    .select('*')
    .eq('is_active', true)
    .order('priority', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchAllServiceZonesAdmin() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('service_zones')
    .select('*')
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function upsertServiceZoneAdmin(payload) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { id, ...fields } = payload;
  if (id) {
    const { data, error } = await supabase
      .from('service_zones')
      .update(fields)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from('service_zones')
    .insert(fields)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteServiceZoneAdmin(zoneId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('service_zones').delete().eq('id', zoneId);
  if (error) throw error;
}

/**
 * Checks serviceability authoritatively via PostgreSQL RPC when Supabase is configured.
 */
export async function checkServiceability({ lat = null, lng = null, postalCode = '' }) {
  if (!isSupabaseConfigured || !supabase) {
    return evaluateServiceZonesLocal({ lat, lng, postalCode, zones: [] });
  }
  const { data, error } = await supabase.rpc('check_delivery_serviceability', {
    p_lat: lat != null ? Number(lat) : null,
    p_lng: lng != null ? Number(lng) : null,
    p_postal_code: postalCode?.trim() || null,
  });
  if (error) throw error;
  return data;
}
