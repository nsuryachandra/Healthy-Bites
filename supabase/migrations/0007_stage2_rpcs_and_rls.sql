-- ============================================================
-- Healthy Bites — 0007_stage2_rpcs_and_rls.sql
-- Stage 2 RLS policies + transactional RPCs for:
--   - Serviceability (pincode, Haversine radius, polygon)
--   - Multi-subscription shared checkout batches
--   - Rider role isolation & assignment locking
--   - Server-hashed Delivery OTP generation & verification
--   - Foreground live rider location tracking
--   - Admin exception override & expanded overview metrics
-- ============================================================

-- Helper: is_rider
CREATE OR REPLACE FUNCTION public.is_rider(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role = 'rider'
  );
$$;

-- Enable RLS on ALL Stage 2 tables
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_otp_customer_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_location_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_exceptions ENABLE ROW LEVEL SECURITY;

-- categories
DROP POLICY IF EXISTS "Public reads active categories" ON public.categories;
CREATE POLICY "Public reads active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage categories" ON public.categories;
CREATE POLICY "Admins manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- service_zones (public reads active zones for availability UX; owner/admin writes)
DROP POLICY IF EXISTS "Public reads active service zones" ON public.service_zones;
CREATE POLICY "Public reads active service zones" ON public.service_zones
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
DROP POLICY IF EXISTS "Admins manage service zones" ON public.service_zones;
CREATE POLICY "Admins manage service zones" ON public.service_zones
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- holidays
DROP POLICY IF EXISTS "Public reads holidays" ON public.holidays;
CREATE POLICY "Public reads holidays" ON public.holidays
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Admins manage holidays" ON public.holidays;
CREATE POLICY "Admins manage holidays" ON public.holidays
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- payment_batches
DROP POLICY IF EXISTS "Users read own payment batches" ON public.payment_batches;
CREATE POLICY "Users read own payment batches" ON public.payment_batches
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- riders (rider reads/updates own availability; admin manages all)
DROP POLICY IF EXISTS "Riders read own profile or admin reads all" ON public.riders;
CREATE POLICY "Riders read own profile or admin reads all" ON public.riders
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Riders toggle own availability" ON public.riders;
CREATE POLICY "Riders toggle own availability" ON public.riders
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_active = (SELECT is_active FROM public.riders WHERE user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Admins manage riders" ON public.riders;
CREATE POLICY "Admins manage riders" ON public.riders
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- delivery_assignments (rider sees ONLY own assignments; customer sees active rider assignment on own delivery)
DROP POLICY IF EXISTS "Scoped delivery assignment read" ON public.delivery_assignments;
CREATE POLICY "Scoped delivery assignment read" ON public.delivery_assignments
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.deliveries d WHERE d.id = delivery_id AND d.user_id = auth.uid()
    )
  );

-- Allow riders to read ONLY deliveries actively assigned/offered to them
DROP POLICY IF EXISTS "Riders read assigned deliveries" ON public.deliveries;
CREATE POLICY "Riders read assigned deliveries" ON public.deliveries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.delivery_assignments da
      JOIN public.riders r ON r.id = da.rider_id
      WHERE da.delivery_id = deliveries.id
        AND r.user_id = auth.uid()
    )
  );

-- delivery_status_history
DROP POLICY IF EXISTS "Scoped delivery history read" ON public.delivery_status_history;
CREATE POLICY "Scoped delivery history read" ON public.delivery_status_history
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.deliveries d WHERE d.id = delivery_id AND d.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.delivery_assignments da
      JOIN public.riders r ON r.id = da.rider_id
      WHERE da.delivery_id = delivery_status_history.delivery_id AND r.user_id = auth.uid()
    )
  );

-- delivery_otps (NO direct client read for riders or customers; RPC-only!)
DROP POLICY IF EXISTS "Admins read otp metadata" ON public.delivery_otps;
CREATE POLICY "Admins read otp metadata" ON public.delivery_otps
  FOR SELECT USING (public.is_admin());

-- delivery_otp_customer_views (STRICTLY owning customer ONLY; ZERO rider access!)
DROP POLICY IF EXISTS "Owning customer reads own active OTP" ON public.delivery_otp_customer_views;
CREATE POLICY "Owning customer reads own active OTP" ON public.delivery_otp_customer_views
  FOR SELECT USING (auth.uid() = customer_id);

-- rider_locations (owning customer for their active delivery, assigned rider, or admin)
DROP POLICY IF EXISTS "Scoped live location read" ON public.rider_locations;
CREATE POLICY "Scoped live location read" ON public.rider_locations
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.deliveries d WHERE d.id = delivery_id AND d.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid())
  );

-- delivery_location_history (admin only)
DROP POLICY IF EXISTS "Admins read location history" ON public.delivery_location_history;
CREATE POLICY "Admins read location history" ON public.delivery_location_history
  FOR SELECT USING (public.is_admin());

-- delivery_exceptions (admin only)
DROP POLICY IF EXISTS "Admins read delivery exceptions" ON public.delivery_exceptions;
CREATE POLICY "Admins read delivery exceptions" ON public.delivery_exceptions
  FOR SELECT USING (public.is_admin());

-- ============================================================
-- HELPER: Ray-casting point-in-polygon check (pure SQL/PLpgSQL)
-- ============================================================
CREATE OR REPLACE FUNCTION public.point_in_geojson_polygon(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_geojson JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_ring JSONB;
  v_len INTEGER;
  v_i INTEGER;
  v_j INTEGER;
  v_xi DOUBLE PRECISION;
  v_yi DOUBLE PRECISION;
  v_xj DOUBLE PRECISION;
  v_yj DOUBLE PRECISION;
  v_inside BOOLEAN := FALSE;
BEGIN
  IF p_geojson IS NULL THEN RETURN FALSE; END IF;
  v_ring := CASE
    WHEN p_geojson->>'type' = 'Polygon' THEN p_geojson->'coordinates'->0
    WHEN jsonb_typeof(p_geojson) = 'array' THEN p_geojson
    ELSE NULL
  END;
  IF v_ring IS NULL OR jsonb_typeof(v_ring) <> 'array' THEN RETURN FALSE; END IF;

  v_len := jsonb_array_length(v_ring);
  IF v_len < 3 THEN RETURN FALSE; END IF;

  v_j := v_len - 1;
  FOR v_i IN 0..(v_len - 1) LOOP
    v_xi := (v_ring->v_i->>0)::DOUBLE PRECISION;
    v_yi := (v_ring->v_i->>1)::DOUBLE PRECISION;
    v_xj := (v_ring->v_j->>0)::DOUBLE PRECISION;
    v_yj := (v_ring->v_j->>1)::DOUBLE PRECISION;

    IF ((v_yi > p_lat) <> (v_yj > p_lat))
       AND (p_lng < (v_xj - v_xi) * (p_lat - v_yi) / NULLIF(v_yj - v_yi, 0) + v_xi) THEN
      v_inside := NOT v_inside;
    END IF;
    v_j := v_i;
  END LOOP;

  RETURN v_inside;
END;
$$;

-- Haversine distance in kilometers
CREATE OR REPLACE FUNCTION public.haversine_km(
  lat1 DOUBLE PRECISION,
  lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lng2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT 6371.0 * 2.0 * ASIN(
    SQRT(
      POWER(SIN(RADIANS(lat2 - lat1) / 2.0), 2)
      + COS(RADIANS(lat1)) * COS(RADIANS(lat2))
      * POWER(SIN(RADIANS(lng2 - lng1) / 2.0), 2)
    )
  );
$$;

-- Check delivery serviceability (server-authoritative)
CREATE OR REPLACE FUNCTION public.check_delivery_serviceability(
  p_lat NUMERIC DEFAULT NULL,
  p_lng NUMERIC DEFAULT NULL,
  p_postal_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_active_count INTEGER;
  v_pin TEXT := TRIM(COALESCE(p_postal_code, ''));
  v_zone public.service_zones%ROWTYPE;
BEGIN
  SELECT COUNT(*) INTO v_active_count FROM public.service_zones WHERE is_active = TRUE;
  IF v_active_count = 0 THEN
    RETURN jsonb_build_object(
      'serviceable', FALSE,
      'reason', 'Delivery zones are awaiting owner configuration in Admin → Service Areas.',
      'zones_configured', FALSE
    );
  END IF;

  FOR v_zone IN
    SELECT * FROM public.service_zones
    WHERE is_active = TRUE
    ORDER BY priority DESC, created_at ASC
  LOOP
    IF v_zone.zone_type = 'PINCODE' AND v_pin <> '' AND v_pin = ANY(v_zone.pincodes) THEN
      RETURN jsonb_build_object(
        'serviceable', TRUE,
        'zone_id', v_zone.id,
        'zone_name', v_zone.name,
        'delivery_fee_paise', v_zone.delivery_fee_paise,
        'delivery_days', v_zone.delivery_days,
        'zones_configured', TRUE
      );
    END IF;

    IF v_zone.zone_type = 'RADIUS'
       AND p_lat IS NOT NULL AND p_lng IS NOT NULL
       AND v_zone.center_lat IS NOT NULL AND v_zone.center_lng IS NOT NULL
       AND v_zone.radius_km IS NOT NULL
       AND public.haversine_km(p_lat::DOUBLE PRECISION, p_lng::DOUBLE PRECISION, v_zone.center_lat::DOUBLE PRECISION, v_zone.center_lng::DOUBLE PRECISION) <= v_zone.radius_km::DOUBLE PRECISION THEN
      RETURN jsonb_build_object(
        'serviceable', TRUE,
        'zone_id', v_zone.id,
        'zone_name', v_zone.name,
        'delivery_fee_paise', v_zone.delivery_fee_paise,
        'delivery_days', v_zone.delivery_days,
        'zones_configured', TRUE
      );
    END IF;

    IF v_zone.zone_type = 'POLYGON'
       AND p_lat IS NOT NULL AND p_lng IS NOT NULL
       AND public.point_in_geojson_polygon(p_lat::DOUBLE PRECISION, p_lng::DOUBLE PRECISION, v_zone.polygon_geojson) THEN
      RETURN jsonb_build_object(
        'serviceable', TRUE,
        'zone_id', v_zone.id,
        'zone_name', v_zone.name,
        'delivery_fee_paise', v_zone.delivery_fee_paise,
        'delivery_days', v_zone.delivery_days,
        'zones_configured', TRUE
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'serviceable', FALSE,
    'reason', 'This location is outside our currently active delivery areas.',
    'zones_configured', TRUE
  );
END;
$$;

-- ============================================================
-- MULTI-SUBSCRIPTION CHECKOUT BATCH (independent subscriptions!)
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_multi_subscription_batch(
  p_items JSONB,
  p_address_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email_confirmed TIMESTAMPTZ;
  v_suspended BOOLEAN;
  v_addr public.addresses%ROWTYPE;
  v_zone_check JSONB;
  v_batch_id UUID;
  v_total BIGINT := 0;
  v_elem JSONB;
  v_product public.products%ROWTYPE;
  v_sub_id UUID;
  v_sub_ids UUID[] := ARRAY[]::UUID[];
  v_window TEXT;
  v_window_label TEXT;
  v_pref_start DATE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT email_confirmed_at INTO v_email_confirmed FROM auth.users WHERE id = v_user_id;
  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'Email verification is required before subscribing.';
  END IF;

  SELECT is_suspended INTO v_suspended FROM public.profiles WHERE id = v_user_id;
  IF COALESCE(v_suspended, FALSE) THEN
    RAISE EXCEPTION 'Your account is suspended.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Select at least one subscription plan.';
  END IF;

  SELECT * INTO v_addr FROM public.addresses WHERE id = p_address_id AND user_id = v_user_id;
  IF v_addr.id IS NULL THEN
    RAISE EXCEPTION 'Valid delivery address is required.';
  END IF;

  -- Enforce server-side serviceability when zones exist
  v_zone_check := public.check_delivery_serviceability(v_addr.latitude, v_addr.longitude, v_addr.postal_code);
  IF (v_zone_check->>'zones_configured')::BOOLEAN AND NOT (v_zone_check->>'serviceable')::BOOLEAN THEN
    RAISE EXCEPTION '%', v_zone_check->>'reason';
  END IF;

  INSERT INTO public.payment_batches (user_id, total_amount_paise, currency, status)
  VALUES (v_user_id, 0, 'INR', 'AWAITING_PAYMENT')
  RETURNING id INTO v_batch_id;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_elem->>'product_id')::UUID
      AND is_available = TRUE
      AND subscription_eligible = TRUE
      AND archived_at IS NULL;

    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'One of the selected plans is currently unavailable.';
    END IF;

    v_window := COALESCE(NULLIF(TRIM(v_elem->>'delivery_window'), ''), v_product.delivery_window, 'MORNING');
    v_window_label := COALESCE(NULLIF(TRIM(v_elem->>'delivery_window_label'), ''), v_product.delivery_window_label);
    v_pref_start := NULLIF(v_elem->>'preferred_start_date', '')::DATE;

    INSERT INTO public.subscriptions (
      user_id, address_id, payment_batch_id, status, total_amount_paise, currency,
      service_period_days, preferred_start_date, delivery_window, delivery_window_label
    ) VALUES (
      v_user_id, v_addr.id, v_batch_id, 'PENDING_PAYMENT', v_product.price_paise, 'INR',
      v_product.service_period_days, v_pref_start, v_window, v_window_label
    ) RETURNING id INTO v_sub_id;

    INSERT INTO public.subscription_items (
      subscription_id, product_id, product_name, quantity_label,
      unit_price_paise, service_period_days
    ) VALUES (
      v_sub_id, v_product.id, v_product.name, v_product.quantity_label,
      v_product.price_paise, v_product.service_period_days
    );

    INSERT INTO public.payment_records (
      subscription_id, payment_batch_id, user_id, amount_paise, currency, status
    ) VALUES (
      v_sub_id, v_batch_id, v_user_id, v_product.price_paise, 'INR', 'AWAITING_PAYMENT'
    );

    v_total := v_total + v_product.price_paise;
    v_sub_ids := array_append(v_sub_ids, v_sub_id);
  END LOOP;

  UPDATE public.payment_batches SET total_amount_paise = v_total WHERE id = v_batch_id;

  RETURN jsonb_build_object(
    'payment_batch_id', v_batch_id,
    'subscription_ids', v_sub_ids,
    'total_amount_paise', v_total,
    'count', array_length(v_sub_ids, 1)
  );
END;
$$;

-- Submit shared UTR for a multi-subscription payment batch
CREATE OR REPLACE FUNCTION public.submit_batch_payment(
  p_batch_id UUID,
  p_utr_reference TEXT,
  p_payer_note TEXT DEFAULT NULL
)
RETURNS public.payment_batches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_clean_utr TEXT := UPPER(TRIM(COALESCE(p_utr_reference, '')));
  v_batch public.payment_batches%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF length(v_clean_utr) < 6 OR length(v_clean_utr) > 40 OR v_clean_utr !~ '^[A-Z0-9\-_]+$' THEN
    RAISE EXCEPTION 'Enter a valid UPI transaction reference (UTR).';
  END IF;

  SELECT * INTO v_batch FROM public.payment_batches WHERE id = p_batch_id FOR UPDATE;
  IF v_batch.id IS NULL OR v_batch.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Payment batch not found.';
  END IF;
  IF v_batch.status NOT IN ('AWAITING_PAYMENT', 'REJECTED') THEN
    RAISE EXCEPTION 'This payment batch has already been submitted.';
  END IF;

  UPDATE public.payment_batches
  SET status = 'SUBMITTED', utr_reference = v_clean_utr,
      payer_note = NULLIF(TRIM(COALESCE(p_payer_note, '')), ''),
      submitted_at = NOW(), review_note = NULL
  WHERE id = v_batch.id
  RETURNING * INTO v_batch;

  UPDATE public.payment_records
  SET status = 'SUBMITTED', utr_reference = v_clean_utr,
      payer_note = NULLIF(TRIM(COALESCE(p_payer_note, '')), ''),
      submitted_at = NOW(), review_note = NULL
  WHERE payment_batch_id = v_batch.id AND status IN ('AWAITING_PAYMENT', 'REJECTED');

  UPDATE public.subscriptions
  SET status = 'PENDING_VERIFICATION'
  WHERE payment_batch_id = v_batch.id AND status IN ('PENDING_PAYMENT', 'REJECTED');

  RETURN v_batch;
END;
$$;

-- ============================================================
-- RIDER ASSIGNMENT & DISPATCH (row-locked against double accept)
-- ============================================================
CREATE OR REPLACE FUNCTION public.assign_delivery_to_rider(
  p_delivery_id UUID,
  p_rider_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.delivery_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_del public.deliveries%ROWTYPE;
  v_rider public.riders%ROWTYPE;
  v_assign public.delivery_assignments%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF v_del.id IS NULL THEN RAISE EXCEPTION 'Delivery not found.'; END IF;

  SELECT * INTO v_rider FROM public.riders WHERE id = p_rider_id AND is_active = TRUE;
  IF v_rider.id IS NULL THEN RAISE EXCEPTION 'Active rider not found.'; END IF;

  -- Close any prior active assignment cleanly (reassignment audit)
  UPDATE public.delivery_assignments
  SET is_active = FALSE, status = 'REASSIGNED'
  WHERE delivery_id = p_delivery_id AND is_active = TRUE;

  -- Clear live location from prior rider
  DELETE FROM public.rider_locations WHERE delivery_id = p_delivery_id;

  INSERT INTO public.delivery_assignments (delivery_id, rider_id, status, is_active, assigned_by)
  VALUES (p_delivery_id, p_rider_id, 'OFFERED', TRUE, v_admin_id)
  RETURNING * INTO v_assign;

  UPDATE public.deliveries SET status = 'ASSIGNED', updated_by = v_admin_id WHERE id = p_delivery_id;

  INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
  VALUES (p_delivery_id, v_del.status::TEXT, 'ASSIGNED', v_admin_id, COALESCE(p_reason, 'Assigned to ' || v_rider.full_name));

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (v_rider.user_id, 'DELIVERY', 'New delivery assigned', 'Open your Rider Portal to review and accept delivery for ' || to_char(v_del.scheduled_date, 'DD Mon YYYY') || '.', '/rider/deliveries/' || p_delivery_id);

  PERFORM public.write_audit_log(
    v_admin_id, 'ASSIGN_DELIVERY_RIDER', 'delivery_assignments', v_assign.id::TEXT,
    NULL, jsonb_build_object('delivery_id', p_delivery_id, 'rider_id', p_rider_id)
  );

  RETURN v_assign;
END;
$$;

CREATE OR REPLACE FUNCTION public.rider_respond_assignment(
  p_assignment_id UUID,
  p_accept BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.delivery_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
  v_assign public.delivery_assignments%ROWTYPE;
  v_del public.deliveries%ROWTYPE;
BEGIN
  SELECT * INTO v_rider FROM public.riders WHERE user_id = v_user_id AND is_active = TRUE;
  IF v_rider.id IS NULL THEN RAISE EXCEPTION 'Forbidden: active rider account required.'; END IF;

  SELECT * INTO v_assign FROM public.delivery_assignments WHERE id = p_assignment_id FOR UPDATE;
  IF v_assign.id IS NULL OR v_assign.rider_id <> v_rider.id THEN
    RAISE EXCEPTION 'Assignment not found.';
  END IF;
  IF v_assign.status <> 'OFFERED' OR NOT v_assign.is_active THEN
    RAISE EXCEPTION 'This assignment is no longer open for response.';
  END IF;

  SELECT * INTO v_del FROM public.deliveries WHERE id = v_assign.delivery_id FOR UPDATE;

  IF p_accept THEN
    UPDATE public.delivery_assignments
    SET status = 'ACCEPTED', accepted_at = NOW()
    WHERE id = v_assign.id
    RETURNING * INTO v_assign;

    UPDATE public.deliveries SET status = 'ACCEPTED', updated_by = v_user_id WHERE id = v_del.id;

    INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
    VALUES (v_del.id, v_del.status::TEXT, 'ACCEPTED', v_user_id, 'Accepted by ' || v_rider.full_name);

    INSERT INTO public.notifications (user_id, category, title, body, action_url)
    VALUES (v_del.user_id, 'DELIVERY', 'Rider accepted your delivery', v_rider.full_name || ' accepted your scheduled delivery.', '/app/deliveries/' || v_del.id || '/track');
  ELSE
    UPDATE public.delivery_assignments
    SET status = 'REJECTED', is_active = FALSE, rejection_reason = NULLIF(TRIM(COALESCE(p_reason, '')), '')
    WHERE id = v_assign.id
    RETURNING * INTO v_assign;

    UPDATE public.deliveries SET status = 'AVAILABLE_FOR_ASSIGNMENT', updated_by = v_user_id WHERE id = v_del.id;

    INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
    VALUES (v_del.id, v_del.status::TEXT, 'AVAILABLE_FOR_ASSIGNMENT', v_user_id, COALESCE(p_reason, 'Declined by rider'));
  END IF;

  RETURN v_assign;
END;
$$;

-- Rider stage updates (STRICTLY forbids marking COMPLETED/DELIVERED without OTP!)
CREATE OR REPLACE FUNCTION public.rider_update_delivery_stage(
  p_delivery_id UUID,
  p_status delivery_status,
  p_note TEXT DEFAULT NULL
)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
  v_assign public.delivery_assignments%ROWTYPE;
  v_del public.deliveries%ROWTYPE;
BEGIN
  IF p_status NOT IN ('PICKED_UP', 'OUT_FOR_DELIVERY', 'FAILED') THEN
    RAISE EXCEPTION 'Riders may only update status to PICKED_UP, OUT_FOR_DELIVERY, or FAILED. Completion requires OTP verification.';
  END IF;

  SELECT * INTO v_rider FROM public.riders WHERE user_id = v_user_id AND is_active = TRUE;
  IF v_rider.id IS NULL THEN RAISE EXCEPTION 'Active rider account required.'; END IF;

  SELECT * INTO v_assign FROM public.delivery_assignments
  WHERE delivery_id = p_delivery_id AND rider_id = v_rider.id AND is_active = TRUE
  FOR UPDATE;
  IF v_assign.id IS NULL THEN RAISE EXCEPTION 'You are not assigned to this delivery.'; END IF;

  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;

  UPDATE public.deliveries SET status = p_status, notes = COALESCE(NULLIF(TRIM(COALESCE(p_note, '')), ''), notes), updated_by = v_user_id
  WHERE id = v_del.id RETURNING * INTO v_del;

  UPDATE public.delivery_assignments
  SET status = p_status::TEXT,
      picked_up_at = CASE WHEN p_status = 'PICKED_UP' THEN NOW() ELSE picked_up_at END,
      is_active = CASE WHEN p_status = 'FAILED' THEN FALSE ELSE is_active END
  WHERE id = v_assign.id;

  IF p_status = 'OUT_FOR_DELIVERY' THEN
    -- Ensure a fresh OTP exists when rider starts final delivery leg
    PERFORM public.generate_delivery_otp_internal(v_del.id);
  ELSIF p_status = 'FAILED' THEN
    DELETE FROM public.rider_locations WHERE delivery_id = v_del.id;
    INSERT INTO public.delivery_exceptions (delivery_id, exception_type, reason, actor_id)
    VALUES (v_del.id, 'FAILED', COALESCE(NULLIF(TRIM(COALESCE(p_note, '')), ''), 'Marked failed by rider'), v_user_id);
  END IF;

  INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
  VALUES (v_del.id, v_del.status::TEXT, p_status::TEXT, v_user_id, p_note);

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (
    v_del.user_id, 'DELIVERY',
    'Delivery update: ' || replace(initcap(p_status::TEXT), '_', ' '),
    'Your delivery is now ' || lower(replace(p_status::TEXT, '_', ' ')) || '.',
    '/app/deliveries/' || v_del.id || '/track'
  );

  RETURN v_del;
END;
$$;

-- ============================================================
-- OTP GENERATION & SERVER-SIDE VERIFICATION
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_delivery_otp_internal(p_delivery_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_del public.deliveries%ROWTYPE;
  v_raw_int INTEGER;
  v_otp TEXT;
  v_salt TEXT;
  v_hash TEXT;
BEGIN
  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id;
  IF v_del.id IS NULL THEN RAISE EXCEPTION 'Delivery not found.'; END IF;

  v_raw_int := (get_byte(gen_random_bytes(4), 0)::BIGINT * 16777216
    + get_byte(gen_random_bytes(4), 1)::BIGINT * 65536
    + get_byte(gen_random_bytes(4), 2)::BIGINT * 256
    + get_byte(gen_random_bytes(4), 3)::BIGINT) % 900000 + 100000;
  v_otp := LPAD(v_raw_int::TEXT, 6, '0');
  v_salt := encode(gen_random_bytes(16), 'hex');
  v_hash := encode(digest(v_otp || ':' || v_salt, 'sha256'), 'hex');

  INSERT INTO public.delivery_otps (delivery_id, otp_hash, salt, expires_at, attempts_count, verified_at, generated_at)
  VALUES (v_del.id, v_hash, v_salt, NOW() + INTERVAL '6 hours', 0, NULL, NOW())
  ON CONFLICT (delivery_id) DO UPDATE SET
    otp_hash = EXCLUDED.otp_hash,
    salt = EXCLUDED.salt,
    expires_at = EXCLUDED.expires_at,
    attempts_count = 0,
    verified_at = NULL,
    generated_at = NOW();

  INSERT INTO public.delivery_otp_customer_views (delivery_id, customer_id, otp_code, expires_at)
  VALUES (v_del.id, v_del.user_id, v_otp, NOW() + INTERVAL '6 hours')
  ON CONFLICT (delivery_id) DO UPDATE SET
    otp_code = EXCLUDED.otp_code,
    expires_at = EXCLUDED.expires_at,
    created_at = NOW();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_delivery_otp(p_delivery_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_del public.deliveries%ROWTYPE;
  v_view public.delivery_otp_customer_views%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id AND user_id = v_user_id;
  IF v_del.id IS NULL THEN RAISE EXCEPTION 'Delivery not found.'; END IF;

  IF v_del.status IN ('COMPLETED', 'DELIVERED', 'CANCELLED') THEN
    RETURN jsonb_build_object('available', FALSE, 'reason', 'Delivery already finalized.');
  END IF;

  SELECT * INTO v_view FROM public.delivery_otp_customer_views WHERE delivery_id = v_del.id;
  IF v_view.delivery_id IS NULL OR v_view.expires_at <= NOW() THEN
    PERFORM public.generate_delivery_otp_internal(v_del.id);
    SELECT * INTO v_view FROM public.delivery_otp_customer_views WHERE delivery_id = v_del.id;
  END IF;

  RETURN jsonb_build_object(
    'available', TRUE,
    'otp_code', v_view.otp_code,
    'expires_at', v_view.expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_delivery_otp(p_delivery_id UUID, p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
  v_assign public.delivery_assignments%ROWTYPE;
  v_otp public.delivery_otps%ROWTYPE;
  v_clean TEXT := TRIM(COALESCE(p_code, ''));
  v_calc_hash TEXT;
BEGIN
  SELECT * INTO v_rider FROM public.riders WHERE user_id = v_user_id AND is_active = TRUE;
  IF v_rider.id IS NULL THEN RAISE EXCEPTION 'Active rider account required.'; END IF;

  SELECT * INTO v_assign FROM public.delivery_assignments
  WHERE delivery_id = p_delivery_id AND rider_id = v_rider.id AND is_active = TRUE
  FOR UPDATE;
  IF v_assign.id IS NULL THEN RAISE EXCEPTION 'You are not assigned to this delivery.'; END IF;

  SELECT * INTO v_otp FROM public.delivery_otps WHERE delivery_id = p_delivery_id FOR UPDATE;
  IF v_otp.id IS NULL THEN RAISE EXCEPTION 'No active OTP exists for this delivery yet.'; END IF;
  IF v_otp.verified_at IS NOT NULL THEN RAISE EXCEPTION 'OTP has already been used.'; END IF;
  IF v_otp.expires_at <= NOW() THEN RAISE EXCEPTION 'OTP has expired. Ask customer to refresh OTP.'; END IF;
  IF v_otp.attempts_count >= v_otp.max_attempts THEN
    RAISE EXCEPTION 'Maximum OTP attempts exceeded. Contact admin for override.';
  END IF;
  IF v_otp.last_attempt_at IS NOT NULL AND v_otp.last_attempt_at > NOW() - INTERVAL '2 seconds' THEN
    RAISE EXCEPTION 'Please wait a moment before trying again.';
  END IF;

  v_calc_hash := encode(digest(v_clean || ':' || v_otp.salt, 'sha256'), 'hex');
  IF v_calc_hash <> v_otp.otp_hash THEN
    UPDATE public.delivery_otps
    SET attempts_count = attempts_count + 1, last_attempt_at = NOW()
    WHERE id = v_otp.id;
    RETURN jsonb_build_object(
      'verified', FALSE,
      'attempts_remaining', GREATEST(0, v_otp.max_attempts - (v_otp.attempts_count + 1)),
      'error', 'Incorrect OTP code.'
    );
  END IF;

  UPDATE public.delivery_otps
  SET verified_at = NOW(), verified_by_rider_id = v_rider.id, last_attempt_at = NOW()
  WHERE id = v_otp.id;

  -- Immediately wipe customer plaintext display row
  DELETE FROM public.delivery_otp_customer_views WHERE delivery_id = p_delivery_id;

  -- Stop live location sharing
  DELETE FROM public.rider_locations WHERE delivery_id = p_delivery_id;

  UPDATE public.delivery_assignments
  SET status = 'DELIVERED', is_active = FALSE, completed_at = NOW()
  WHERE id = v_assign.id;

  UPDATE public.deliveries
  SET status = 'DELIVERED', delivered_at = NOW(), updated_by = v_user_id
  WHERE id = p_delivery_id;

  INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
  VALUES (p_delivery_id, 'OUT_FOR_DELIVERY', 'DELIVERED', v_user_id, 'Verified via delivery OTP');

  PERFORM public.write_audit_log(
    v_user_id, 'COMPLETE_DELIVERY_OTP', 'deliveries', p_delivery_id::TEXT,
    NULL, jsonb_build_object('rider_id', v_rider.id)
  );

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  SELECT d.user_id, 'DELIVERY', 'Delivery completed!', 'Your Healthy Bites delivery was verified and handed over.', '/app/deliveries'
  FROM public.deliveries d WHERE d.id = p_delivery_id;

  RETURN jsonb_build_object('verified', TRUE, 'status', 'DELIVERED');
END;
$$;

-- Admin exception override (mandatory reason + audit trail)
CREATE OR REPLACE FUNCTION public.admin_complete_delivery_override(
  p_delivery_id UUID,
  p_reason TEXT
)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_del public.deliveries%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN RAISE EXCEPTION 'Forbidden: admin access required.'; END IF;
  IF length(TRIM(COALESCE(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Provide a clear reason (at least 5 characters) for manual completion override.';
  END IF;

  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF v_del.id IS NULL THEN RAISE EXCEPTION 'Delivery not found.'; END IF;

  DELETE FROM public.delivery_otp_customer_views WHERE delivery_id = p_delivery_id;
  DELETE FROM public.rider_locations WHERE delivery_id = p_delivery_id;

  UPDATE public.delivery_assignments
  SET status = 'DELIVERED', is_active = FALSE, completed_at = NOW()
  WHERE delivery_id = p_delivery_id AND is_active = TRUE;

  UPDATE public.deliveries
  SET status = 'DELIVERED', delivered_at = NOW(), notes = TRIM(p_reason), updated_by = v_admin_id
  WHERE id = p_delivery_id RETURNING * INTO v_del;

  INSERT INTO public.delivery_exceptions (delivery_id, exception_type, reason, actor_id)
  VALUES (p_delivery_id, 'OTP_OVERRIDE', TRIM(p_reason), v_admin_id);

  INSERT INTO public.delivery_status_history (delivery_id, from_status, to_status, actor_id, note)
  VALUES (p_delivery_id, 'OVERRIDE', 'DELIVERED', v_admin_id, 'Admin override: ' || TRIM(p_reason));

  PERFORM public.write_audit_log(
    v_admin_id, 'ADMIN_DELIVERY_OTP_OVERRIDE', 'deliveries', p_delivery_id::TEXT,
    NULL, jsonb_build_object('reason', TRIM(p_reason))
  );

  RETURN v_del;
END;
$$;

-- Foreground live rider location push (only active assigned delivery!)
CREATE OR REPLACE FUNCTION public.rider_push_location(
  p_delivery_id UUID,
  p_lat NUMERIC,
  p_lng NUMERIC,
  p_accuracy_m NUMERIC DEFAULT NULL,
  p_heading NUMERIC DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
BEGIN
  SELECT * INTO v_rider FROM public.riders WHERE user_id = v_user_id AND is_active = TRUE;
  IF v_rider.id IS NULL THEN RAISE EXCEPTION 'Active rider account required.'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.delivery_assignments da
    WHERE da.delivery_id = p_delivery_id
      AND da.rider_id = v_rider.id
      AND da.is_active = TRUE
      AND da.status IN ('PICKED_UP', 'OUT_FOR_DELIVERY')
  ) THEN
    RAISE EXCEPTION 'Location sharing is permitted only during an active pickup/delivery.';
  END IF;

  INSERT INTO public.rider_locations (delivery_id, rider_id, latitude, longitude, accuracy_m, heading, updated_at)
  VALUES (p_delivery_id, v_rider.id, p_lat, p_lng, p_accuracy_m, p_heading, NOW())
  ON CONFLICT (delivery_id) DO UPDATE SET
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    accuracy_m = EXCLUDED.accuracy_m,
    heading = EXCLUDED.heading,
    updated_at = NOW();

  INSERT INTO public.delivery_location_history (delivery_id, rider_id, latitude, longitude)
  VALUES (p_delivery_id, v_rider.id, p_lat, p_lng);
END;
$$;

-- Enhanced admin overview metrics (includes today's deliveries, failed, active riders)
CREATE OR REPLACE FUNCTION public.get_admin_overview_metrics()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  RETURN jsonb_build_object(
    'total_customers', (SELECT COUNT(*) FROM public.profiles),
    'active_subscriptions', (SELECT COUNT(*) FROM public.subscriptions WHERE status = 'ACTIVE'),
    'pending_payments', (SELECT COUNT(*) FROM public.payment_records WHERE status IN ('SUBMITTED', 'UNDER_REVIEW')),
    'approved_payments', (SELECT COUNT(*) FROM public.payment_records WHERE status = 'APPROVED'),
    'rejected_payments', (SELECT COUNT(*) FROM public.payment_records WHERE status = 'REJECTED'),
    'todays_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE scheduled_date = CURRENT_DATE),
    'upcoming_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE status IN ('SCHEDULED', 'PENDING', 'ASSIGNED', 'ACCEPTED', 'RESCHEDULED') AND scheduled_date >= CURRENT_DATE),
    'completed_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE status IN ('COMPLETED', 'DELIVERED')),
    'failed_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE status = 'FAILED'),
    'active_riders', (SELECT COUNT(*) FROM public.riders WHERE is_active = TRUE AND is_available = TRUE),
    'approved_revenue_paise', (SELECT COALESCE(SUM(amount_paise), 0) FROM public.payment_records WHERE status = 'APPROVED')
  );
END;
$$;
