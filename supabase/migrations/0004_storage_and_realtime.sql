-- ============================================================
-- Healthy Bites — 0004_storage_and_realtime.sql
-- Private payment evidence bucket + public asset buckets + Realtime
-- ============================================================

-- Private bucket for payment screenshots / PDFs (5 MB limit)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-evidence',
  'payment-evidence',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Public bucket for approved product photography
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Public bucket for brand assets / UPI QR display image
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'business-assets',
  'business-assets',
  TRUE,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- Payment evidence RLS: private folder per userId, admin read via signed URLs
CREATE POLICY "Users upload own payment evidence" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'payment-evidence'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "Users or admins read payment evidence" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'payment-evidence'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR public.is_admin(auth.uid())
    )
  );

-- Product images RLS
CREATE POLICY "Public reads product images bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Admins upload product images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'product-images' AND public.is_admin(auth.uid()));
CREATE POLICY "Admins update product images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.is_admin(auth.uid()));

-- Business assets (UPI QR) RLS: owner only write!
CREATE POLICY "Public reads business assets bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'business-assets');
CREATE POLICY "Owner uploads business assets" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'business-assets' AND public.is_owner(auth.uid()));

-- Enable Supabase Realtime on live customer & admin tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.subscriptions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
