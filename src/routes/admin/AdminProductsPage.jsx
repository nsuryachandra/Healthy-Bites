import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Plus, Upload } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { ProductArtwork } from '@/components/shared/ProductArtwork';
import { useToast } from '@/components/shared/ToastProvider';
import {
  fetchAllProductsAdmin,
  uploadProductImage,
  upsertProductAdmin,
} from '@/services/productsService';
import { formatINR, paiseToRupeeInput, rupeesToPaise } from '@/utils/money';
import { toUserFriendlyError } from '@/lib/supabase';

const EMPTY_FORM = {
  id: null,
  name: '',
  slug: '',
  category: 'Fruit Box',
  quantity_label: '',
  price_rupees: '1999',
  short_description: '',
  ingredients_note: '',
  image_url: '',
  is_available: true,
  display_order: 1,
};

export function AdminProductsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);

  const { data: products = [] } = useQuery({
    queryKey: ['admin-products'],
    queryFn: fetchAllProductsAdmin,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        id: form.id || undefined,
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        category: form.category.trim(),
        quantity_label: form.quantity_label.trim(),
        price_paise: rupeesToPaise(form.price_rupees),
        service_period_days: 26,
        short_description: form.short_description.trim(),
        ingredients_note: form.ingredients_note?.trim() || null,
        image_url: form.image_url?.trim() || null,
        is_available: Boolean(form.is_available),
        display_order: Number(form.display_order) || 0,
      };
      return upsertProductAdmin(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['public-products'] });
      setModalOpen(false);
      toast.success('Product saved');
    },
    onError: (err) => toast.error('Could not save product', toUserFriendlyError(err)),
  });

  const openEdit = (p) => {
    setForm({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category,
      quantity_label: p.quantity_label,
      price_rupees: paiseToRupeeInput(p.price_paise),
      short_description: p.short_description,
      ingredients_note: p.ingredients_note || '',
      image_url: p.image_url || '',
      is_available: p.is_available,
      display_order: p.display_order,
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { publicUrl } = await uploadProductImage(file, form.slug || 'product');
      setForm((prev) => ({ ...prev, image_url: publicUrl }));
      toast.success('Product photo uploaded');
    } catch (err) {
      toast.error('Upload failed', toUserFriendlyError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="Manage Products" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Product catalogue</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Updating a price preserves historical pricing on existing subscriptions.
          </p>
        </div>
        <Button onClick={() => { setForm(EMPTY_FORM); setModalOpen(true); }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add product
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {products.map((p) => (
          <Card key={p.id} variant="clay" className="flex flex-col overflow-hidden sm:flex-row">
            <div className="aspect-[4/3] w-full shrink-0 bg-surface-tint sm:w-44">
              <ProductArtwork imageUrl={p.image_url} imageKey={p.image_key} alt={p.name} />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    label={p.is_available ? 'Available' : 'Hidden'}
                    tone={p.is_available ? 'success' : 'neutral'}
                  />
                  <span className="font-display text-lg font-extrabold text-forest dark:text-accent">
                    {formatINR(p.price_paise)}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-ink">{p.name}</h2>
                <p className="text-xs text-ink-muted">{p.quantity_label} · 26 days</p>
              </div>
              <div className="mt-4">
                <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit product' : 'Add product'} size="lg">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Slug" required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="medium-fruit-box" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Category" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Input label="Quantity label" required value={form.quantity_label} onChange={(e) => setForm({ ...form, quantity_label: e.target.value })} placeholder="390 g" />
            <Input label="26-day price (INR ₹)" required value={form.price_rupees} onChange={(e) => setForm({ ...form, price_rupees: e.target.value })} />
          </div>
          <Textarea label="Short description" required value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} />
          <Textarea label="Owner-confirmed ingredients note (optional)" value={form.ingredients_note} onChange={(e) => setForm({ ...form, ingredients_note: e.target.value })} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface-tint px-4 py-2 text-xs font-semibold text-ink">
              <Upload className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Upload real product photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handlePhotoUpload} />
            </label>
            {form.image_url && <span className="truncate text-xs text-ink-muted max-w-xs">{form.image_url}</span>}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <input type="checkbox" className="accent-[#234B37]" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} />
            Visible &amp; available for new 26-day subscriptions
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>Save product</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
