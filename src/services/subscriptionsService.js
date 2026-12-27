import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function fetchMySubscriptions(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];

  const { data, error } = await supabase
    .from('subscriptions')
    .select(
      `
      *,
      subscription_items (
        id, product_id, product_name, quantity_label, unit_price_paise, service_period_days
      ),
      payment_records (
        id, amount_paise, status, utr_reference, submitted_at, reviewed_at, review_note
      ),
      addresses (
        id, label, recipient_name, phone, line1, line2, landmark, city, state, postal_code
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function fetchSubscriptionById(subscriptionId) {
  if (!isSupabaseConfigured || !supabase || !subscriptionId) return null;

  const { data, error } = await supabase
    .from('subscriptions')
    .select(
      `
      *,
      subscription_items (*),
      payment_records (*, payment_evidence (*)),
      addresses (*),
      deliveries (*),
      cancellation_requests (*)
    `
    )
    .eq('id', subscriptionId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Creates a PENDING_PAYMENT subscription via trusted PostgreSQL RPC.
 * Historical price is locked server-side from the `products` table (never trusted from client!).
 */
export async function createSubscriptionOrder({ productId, addressId, preferredStartDate = null }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase.rpc('create_subscription_order', {
    p_product_id: productId,
    p_address_id: addressId,
    p_preferred_start_date: preferredStartDate || null,
  });

  if (error) throw error;
  return data;
}

export async function requestSubscriptionCancellation({ subscriptionId, reason }) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data, error } = await supabase
    .from('cancellation_requests')
    .insert({
      subscription_id: subscriptionId,
      reason,
      status: 'PENDING',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}
