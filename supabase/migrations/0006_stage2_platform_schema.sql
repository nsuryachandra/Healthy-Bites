-- ============================================================
-- Healthy Bites — 0006_stage2_platform_schema.sql
-- Non-destructive Stage 2 extensions preserving ALL 20 tables
-- and existing customer/admin records.
-- ============================================================

-- 1. Extend app_role enum safely with 'rider'
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'rider';

-- 2. Extend delivery_status enum with full operational lifecycle
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'PREPARING';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'READY_FOR_PICKUP';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'AVAILABLE_FOR_ASSIGNMENT';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'ASSIGNED';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'ACCEPTED';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'PICKED_UP';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'OUT_FOR_DELIVERY';
ALTER TYPE delivery_status ADD VALUE IF NOT EXISTS 'DELIVERED';

-- 3. Dynamic product categories table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  default_delivery_window TEXT NOT NULL DEFAULT 'MORNING'
    CHECK (default_delivery_window IN ('MORNING', 'AFTERNOON', 'EVENING', 'CUSTOM')),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.categories (slug, name, default_delivery_window, display_order)
VALUES
  ('fruit-box', 'Fruit Box', 'MORNING', 1),
  ('beverage', 'Beverage', 'AFTERNOON', 2),
  ('protein-bowl', 'Protein Bowl', 'EVENING', 3)
ON CONFLICT (slug) DO NOTHING;

-- 4. Extend `products` non-destructively for dynamic meal management
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delivery_window TEXT NOT NULL DEFAULT 'MORNING',
  ADD COLUMN IF NOT EXISTS delivery_window_label TEXT,
  ADD COLUMN IF NOT EXISTS promo_label TEXT,
  ADD COLUMN IF NOT EXISTS subscription_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS daily_capacity INTEGER CHECK (daily_capacity IS NULL OR daily_capacity > 0),
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

UPDATE public.products p
SET category_id = c.id,
    delivery_window = c.default_delivery_window
FROM public.categories c
WHERE LOWER(p.category) = LOWER(c.name)
  AND p.category_id IS NULL;

-- 5. Configurable Hyderabad delivery service zones
CREATE TABLE IF NOT EXISTS public.service_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Hyderabad',
  zone_type TEXT NOT NULL CHECK (zone_type IN ('PINCODE', 'RADIUS', 'POLYGON')),
  pincodes TEXT[] NOT NULL DEFAULT '{}',
  center_lat NUMERIC(9, 6),
  center_lng NUMERIC(9, 6),
  radius_km NUMERIC(6, 2) CHECK (radius_km IS NULL OR radius_km > 0),
  polygon_geojson JSONB,
  delivery_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  delivery_days INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  priority INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Extend `addresses` with coordinates & zone verification metadata
ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9, 6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9, 6),
  ADD COLUMN IF NOT EXISTS formatted_address TEXT,
  ADD COLUMN IF NOT EXISTS location_source TEXT NOT NULL DEFAULT 'MANUAL'
    CHECK (location_source IN ('MANUAL', 'MAP_PIN', 'GPS')),
  ADD COLUMN IF NOT EXISTS zone_id UUID REFERENCES public.service_zones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_serviceable BOOLEAN;

-- 7. Holidays / exception dates skipped during 26-day delivery generation
CREATE TABLE IF NOT EXISTS public.holidays (
  holiday_date DATE PRIMARY KEY,
  reason TEXT NOT NULL,
  skip_delivery BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Multi-subscription shared checkout batches (each subscription stays independent!)
CREATE TABLE IF NOT EXISTS public.payment_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status payment_status NOT NULL DEFAULT 'AWAITING_PAYMENT',
  utr_reference TEXT,
  payer_note TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_batches_utr_unique
  ON public.payment_batches (UPPER(utr_reference))
  WHERE utr_reference IS NOT NULL;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS payment_batch_id UUID REFERENCES public.payment_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS delivery_window TEXT NOT NULL DEFAULT 'MORNING',
  ADD COLUMN IF NOT EXISTS delivery_window_label TEXT,
  ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pause_reason TEXT;

ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS payment_batch_id UUID REFERENCES public.payment_batches(id) ON DELETE SET NULL;

-- 9. Extend `admin_invitations` role constraint to allow inviting riders safely
ALTER TABLE public.admin_invitations DROP CONSTRAINT IF EXISTS admin_invitations_role_check;
ALTER TABLE public.admin_invitations
  ADD CONSTRAINT admin_invitations_role_check CHECK (role IN ('admin', 'owner', 'rider'));

-- 10. Rider profiles
CREATE TABLE IF NOT EXISTS public.riders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  vehicle_type TEXT NOT NULL DEFAULT 'Two-Wheeler',
  vehicle_number TEXT,
  is_available BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  active_zone_id UUID REFERENCES public.service_zones(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Delivery assignments (strictly prevents double-acceptance!)
CREATE TABLE IF NOT EXISTS public.delivery_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES public.riders(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'OFFERED'
    CHECK (status IN ('OFFERED', 'ACCEPTED', 'REJECTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'REASSIGNED', 'CANCELLED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_assignment_per_delivery
  ON public.delivery_assignments (delivery_id)
  WHERE is_active = TRUE AND status IN ('OFFERED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY');

-- 12. Append-only delivery status history timeline
CREATE TABLE IF NOT EXISTS public.delivery_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Secure hashed delivery OTPs (riders NEVER have SELECT access!)
CREATE TABLE IF NOT EXISTS public.delivery_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL UNIQUE REFERENCES public.deliveries(id) ON DELETE CASCADE,
  otp_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  verified_at TIMESTAMPTZ,
  verified_by_rider_id UUID REFERENCES public.riders(id) ON DELETE SET NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_attempt_at TIMESTAMPTZ
);

-- Isolated customer-only view row so owning customer can reveal their OTP,
-- cleared immediately after verification. ZERO rider or anon access.
CREATE TABLE IF NOT EXISTS public.delivery_otp_customer_views (
  delivery_id UUID PRIMARY KEY REFERENCES public.deliveries(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  otp_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Active delivery rider live locations (cleared on completion/cancel/reassign)
CREATE TABLE IF NOT EXISTS public.rider_locations (
  delivery_id UUID PRIMARY KEY REFERENCES public.deliveries(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  latitude NUMERIC(9, 6) NOT NULL,
  longitude NUMERIC(9, 6) NOT NULL,
  accuracy_m NUMERIC(8, 2),
  heading NUMERIC(6, 2),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Short-retention location audit points (purge older than 30 days via scheduled job)
CREATE TABLE IF NOT EXISTS public.delivery_location_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  latitude NUMERIC(9, 6) NOT NULL,
  longitude NUMERIC(9, 6) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Delivery exceptions (mandatory audit record for OTP override / failed / rescheduled)
CREATE TABLE IF NOT EXISTS public.delivery_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  exception_type TEXT NOT NULL CHECK (exception_type IN ('OTP_OVERRIDE', 'FAILED', 'RESCHEDULE', 'REASSIGN')),
  reason TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Helpful Stage 2 indexes
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_service_zones_active ON public.service_zones(is_active, priority DESC);
CREATE INDEX IF NOT EXISTS idx_addresses_zone ON public.addresses(zone_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_batch ON public.subscriptions(payment_batch_id);
CREATE INDEX IF NOT EXISTS idx_payments_batch ON public.payment_records(payment_batch_id);
CREATE INDEX IF NOT EXISTS idx_assignments_rider_active ON public.delivery_assignments(rider_id, is_active);
CREATE INDEX IF NOT EXISTS idx_assignments_delivery ON public.delivery_assignments(delivery_id);
CREATE INDEX IF NOT EXISTS idx_delivery_history_delivery ON public.delivery_status_history(delivery_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_location_history_delivery ON public.delivery_location_history(delivery_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_riders_active_avail ON public.riders(is_active, is_available);

-- Updated_at triggers on new mutable tables
DROP TRIGGER IF EXISTS trg_categories_updated ON public.categories;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_service_zones_updated ON public.service_zones;
CREATE TRIGGER trg_service_zones_updated BEFORE UPDATE ON public.service_zones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_payment_batches_updated ON public.payment_batches;
CREATE TRIGGER trg_payment_batches_updated BEFORE UPDATE ON public.payment_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_riders_updated ON public.riders;
CREATE TRIGGER trg_riders_updated BEFORE UPDATE ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_delivery_assignments_updated ON public.delivery_assignments;
CREATE TRIGGER trg_delivery_assignments_updated BEFORE UPDATE ON public.delivery_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable Supabase Realtime for live dispatch, tracking & batch updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.delivery_assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rider_locations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_batches;
