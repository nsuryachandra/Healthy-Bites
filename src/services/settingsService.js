import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { DEFAULT_BUSINESS_SETTINGS } from '@/utils/constants';

/**
 * Fetches public-safe business settings (never exposes private keys).
 */
export async function fetchPublicBusinessSettings() {
  if (!isSupabaseConfigured || !supabase) {
    return { ...DEFAULT_BUSINESS_SETTINGS };
  }

  const { data, error } = await supabase.rpc('get_public_business_settings');
  if (error) {
    // Graceful fallback if migration isn't applied yet
    return { ...DEFAULT_BUSINESS_SETTINGS };
  }
  const row = Array.isArray(data) ? data[0] : data;
  return { ...DEFAULT_BUSINESS_SETTINGS, ...(row || {}) };
}

export async function fetchAdminBusinessSettings() {
  if (!isSupabaseConfigured || !supabase) return { ...DEFAULT_BUSINESS_SETTINGS };
  const { data, error } = await supabase
    .from('business_settings')
    .select('*')
    .eq('singleton_key', 'default')
    .maybeSingle();
  if (error) throw error;
  return { ...DEFAULT_BUSINESS_SETTINGS, ...(data || {}) };
}

export async function updateBusinessSettings(updates) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('business_settings')
    .upsert({ singleton_key: 'default', ...updates }, { onConflict: 'singleton_key' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function uploadUpiQrImage(file) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const path = `upi-qr/qr-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from('business-assets')
    .upload(path, file, { cacheControl: '300', upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from('business-assets').getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function submitSupportMessage({ name, email, phone, subject, message }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('support_messages')
    .insert({ name, email, phone: phone || null, subject, message })
    .select('id, created_at')
    .single();
  if (error) throw error;
  return data;
}
