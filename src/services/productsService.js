import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { CANONICAL_PRODUCTS } from '@/utils/constants';

/**
 * Fetches public subscription catalogue.
 * Always reads from Supabase `products` when configured; falls back solely
 * to the owner's 4 fixed canonical products when Supabase is not yet connected.
 */
export async function fetchPublicProducts() {
  if (!isSupabaseConfigured || !supabase) {
    return CANONICAL_PRODUCTS.map((p, idx) => ({
      ...p,
      id: `canonical-${idx + 1}`,
      image_url: null,
      is_canonical_preview: true,
    }));
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, slug, name, category, quantity_label, price_paise, service_period_days, short_description, ingredients_note, image_key, image_url, is_available, display_order, updated_at'
    )
    .eq('is_available', true)
    .order('display_order', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchProductBySlug(slug) {
  if (!isSupabaseConfigured || !supabase) {
    const found = CANONICAL_PRODUCTS.find((p) => p.slug === slug);
    if (!found) return null;
    return {
      ...found,
      id: `canonical-${found.slug}`,
      image_url: null,
      is_canonical_preview: true,
    };
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, slug, name, category, quantity_label, price_paise, service_period_days, short_description, ingredients_note, image_key, image_url, is_available, display_order, updated_at'
    )
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function fetchAllProductsAdmin() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertProductAdmin(payload) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { id, ...fields } = payload;

  if (id) {
    const { data, error } = await supabase
      .from('products')
      .update(fields)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase.from('products').insert(fields).select().single();
  if (error) throw error;
  return data;
}

export async function uploadProductImage(file, slug) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, '');
  const path = `${safeSlug}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(path, file, { cacheControl: '3600', upsert: false });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('product-images').getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

export async function archiveProductAdmin(productId, archive = true) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('products')
    .update({
      is_available: !archive,
      archived_at: archive ? new Date().toISOString() : null,
    })
    .eq('id', productId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function fetchCategories() {
  if (!isSupabaseConfigured || !supabase) {
    return [
      { id: 'cat-1', slug: 'fruit-box', name: 'Fruit Box', default_delivery_window: 'MORNING' },
      { id: 'cat-2', slug: 'beverage', name: 'Beverage', default_delivery_window: 'AFTERNOON' },
      { id: 'cat-3', slug: 'protein-bowl', name: 'Protein Bowl', default_delivery_window: 'EVENING' },
    ];
  }
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertCategoryAdmin(payload) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { id, ...fields } = payload;
  if (id) {
    const { data, error } = await supabase.from('categories').update(fields).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.from('categories').insert(fields).select().single();
  if (error) throw error;
  return data;
}

export async function addProductGalleryImage({ productId, imageUrl, altText = '', displayOrder = 0 }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('product_images')
    .insert({ product_id: productId, image_url: imageUrl, alt_text: altText, display_order: displayOrder })
    .select()
    .single();
  if (error) throw error;
  return data;
}
