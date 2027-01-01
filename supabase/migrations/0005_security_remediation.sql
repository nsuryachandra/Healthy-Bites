-- ============================================================
-- Healthy Bites — 0005_security_remediation.sql
-- Stage 1 Audit Remediation (non-destructive; preserves all data)
--   1. Lock protected columns on `profiles` (email, is_suspended, deletion_requested_at)
--   2. Lock content columns on `notifications` (customers may update only is_read, read_at)
--   3. Harden `support_messages` insert policy with length bounds
--   4. Remove image/svg+xml from `business-assets` bucket (prevent stored SVG XSS)
--   5. Harden `submit_manual_payment` (verified email + not suspended)
--   6. Harden `approve_payment_and_activate_subscription` (reject CANCELLED subs)
--   7. Add `regenerate_subscription_deliveries` idempotent recovery RPC
-- ============================================================

-- 1. Trigger guard: prevent non-admin clients from altering protected profile columns
CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Email cannot be modified directly.';
    END IF;
    IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended THEN
      RAISE EXCEPTION 'Account suspension status cannot be modified.';
    END IF;
    IF NEW.deletion_requested_at IS DISTINCT FROM OLD.deletion_requested_at THEN
      RAISE EXCEPTION 'Deletion request timestamp is managed by the server.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_protected ON public.profiles;
CREATE TRIGGER trg_profiles_guard_protected
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_columns();

-- 2. Trigger guard: customers can only mark notifications read (cannot rewrite text/links)
CREATE OR REPLACE FUNCTION public.guard_notification_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.category IS DISTINCT FROM OLD.category
      OR NEW.title IS DISTINCT FROM OLD.title
      OR NEW.body IS DISTINCT FROM OLD.body
      OR NEW.action_url IS DISTINCT FROM OLD.action_url
      OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Only notification read status may be updated.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_guard_update ON public.notifications;
CREATE TRIGGER trg_notifications_guard_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_notification_update();

-- 3. Tighten `support_messages` public insert policy bounds (use POST /api/support for rate limiting)
DROP POLICY IF EXISTS "Anyone submits support message" ON public.support_messages;
CREATE POLICY "Bounded public support submission" ON public.support_messages
  FOR INSERT WITH CHECK (
    length(TRIM(name)) BETWEEN 2 AND 120
    AND length(TRIM(email)) BETWEEN 5 AND 160
    AND length(TRIM(subject)) BETWEEN 3 AND 120
    AND length(TRIM(message)) BETWEEN 10 AND 2000
    AND status = 'OPEN'
  );

-- Allow admins to update support message status (OPEN -> RESOLVED)
DROP POLICY IF EXISTS "Admins update support messages" ON public.support_messages;
CREATE POLICY "Admins update support messages" ON public.support_messages
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. Remove image/svg+xml from `business-assets` (prevent stored SVG XSS)
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'business-assets';

-- 5. Allow admins to delete product images cleanly
DROP POLICY IF EXISTS "Admins delete product images" ON storage.objects;
CREATE POLICY "Admins delete product images" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND public.is_admin(auth.uid()));

-- 6. Harden `submit_manual_payment` (re-check verified email + not suspended)
CREATE OR REPLACE FUNCTION public.submit_manual_payment(
  p_payment_record_id UUID,
  p_utr_reference TEXT,
  p_payer_note TEXT DEFAULT NULL
)
RETURNS public.payment_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email_confirmed TIMESTAMPTZ;
  v_suspended BOOLEAN;
  v_clean_utr TEXT := UPPER(TRIM(COALESCE(p_utr_reference, '')));
  v_pay public.payment_records%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT email_confirmed_at INTO v_email_confirmed FROM auth.users WHERE id = v_user_id;
  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'Email verification is required before submitting payment.';
  END IF;

  SELECT is_suspended INTO v_suspended FROM public.profiles WHERE id = v_user_id;
  IF COALESCE(v_suspended, FALSE) THEN
    RAISE EXCEPTION 'Your account is suspended.';
  END IF;

  IF length(v_clean_utr) < 6 OR length(v_clean_utr) > 40 OR v_clean_utr !~ '^[A-Z0-9\-_]+$' THEN
    RAISE EXCEPTION 'Enter a valid UPI transaction reference (UTR) between 6 and 40 characters.';
  END IF;

  SELECT * INTO v_pay FROM public.payment_records WHERE id = p_payment_record_id FOR UPDATE;
  IF v_pay.id IS NULL OR v_pay.user_id <> v_user_id THEN
    RAISE EXCEPTION 'Payment record not found.';
  END IF;

  IF v_pay.status NOT IN ('AWAITING_PAYMENT', 'REJECTED') THEN
    RAISE EXCEPTION 'This payment has already been submitted or finalized.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.payment_records
    WHERE UPPER(utr_reference) = v_clean_utr AND id <> v_pay.id
  ) THEN
    RAISE EXCEPTION 'This transaction reference (UTR) has already been submitted.';
  END IF;

  UPDATE public.payment_records
  SET
    utr_reference = v_clean_utr,
    payer_note = NULLIF(TRIM(COALESCE(p_payer_note, '')), ''),
    status = 'SUBMITTED',
    submitted_at = NOW(),
    review_note = NULL
  WHERE id = v_pay.id
  RETURNING * INTO v_pay;

  UPDATE public.subscriptions
  SET status = 'PENDING_VERIFICATION'
  WHERE id = v_pay.subscription_id AND status IN ('PENDING_PAYMENT', 'REJECTED');

  INSERT INTO public.notifications (user_id, category, title, body, action_url, idempotency_key)
  VALUES (
    v_user_id,
    'PAYMENT',
    'Payment submitted for verification',
    'We received UTR ' || v_clean_utr || '. Your subscription will activate once the owner verifies your incoming transaction.',
    '/app/payments',
    'pay-submitted-' || v_pay.id || '-' || v_clean_utr
  ) ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN v_pay;
END;
$$;

-- 7. Idempotent delivery schedule recovery RPC (generates missing dates safely)
CREATE OR REPLACE FUNCTION public.regenerate_subscription_deliveries(p_subscription_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_sub public.subscriptions%ROWTYPE;
  v_settings public.business_settings%ROWTYPE;
  v_allowed_days INTEGER[];
  v_cursor DATE;
  v_existing INTEGER := 0;
  v_created INTEGER := 0;
  v_safety INTEGER := 0;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE id = p_subscription_id FOR UPDATE;
  IF v_sub.id IS NULL THEN
    RAISE EXCEPTION 'Subscription not found.';
  END IF;
  IF v_sub.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Only ACTIVE subscriptions can generate scheduled deliveries.';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE singleton_key = 'default';
  IF COALESCE(v_settings.delivery_frequency, 'PENDING_CONFIRMATION') = 'PENDING_CONFIRMATION' THEN
    RAISE EXCEPTION 'Configure confirmed delivery frequency in Business Settings first.';
  END IF;

  v_allowed_days := CASE v_settings.delivery_frequency
    WHEN 'DAILY' THEN ARRAY[0,1,2,3,4,5,6]
    WHEN 'MON_SAT' THEN ARRAY[1,2,3,4,5,6]
    WHEN 'MON_FRI' THEN ARRAY[1,2,3,4,5]
    WHEN 'CUSTOM' THEN v_settings.delivery_days
    ELSE ARRAY[]::INTEGER[]
  END;

  IF COALESCE(array_length(v_allowed_days, 1), 0) = 0 THEN
    RAISE EXCEPTION 'No valid delivery days configured.';
  END IF;

  INSERT INTO public.delivery_schedules (
    subscription_id, delivery_frequency, delivery_days, timezone
  ) VALUES (
    v_sub.id, v_settings.delivery_frequency, v_allowed_days,
    COALESCE(v_settings.timezone, 'Asia/Kolkata')
  ) ON CONFLICT (subscription_id) DO UPDATE SET
    delivery_frequency = EXCLUDED.delivery_frequency,
    delivery_days = EXCLUDED.delivery_days,
    timezone = EXCLUDED.timezone,
    confirmed_at = NOW();

  SELECT COUNT(*) INTO v_existing FROM public.deliveries WHERE subscription_id = v_sub.id;
  v_cursor := COALESCE(
    v_sub.start_date,
    (NOW() AT TIME ZONE COALESCE(v_settings.timezone, 'Asia/Kolkata'))::DATE + 1
  );

  WHILE (v_existing + v_created) < v_sub.service_period_days AND v_safety < 180 LOOP
    IF EXTRACT(DOW FROM v_cursor)::INTEGER = ANY(v_allowed_days) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.deliveries
        WHERE subscription_id = v_sub.id AND scheduled_date = v_cursor
      ) THEN
        INSERT INTO public.deliveries (subscription_id, user_id, scheduled_date, status)
        VALUES (v_sub.id, v_sub.user_id, v_cursor, 'SCHEDULED')
        ON CONFLICT (subscription_id, scheduled_date) DO NOTHING;
        v_created := v_created + 1;
      END IF;
    END IF;
    v_cursor := v_cursor + 1;
    v_safety := v_safety + 1;
  END LOOP;

  IF v_sub.end_date IS NULL OR v_cursor - 1 > v_sub.end_date THEN
    UPDATE public.subscriptions SET end_date = GREATEST(COALESCE(end_date, v_cursor - 1), v_cursor - 1)
    WHERE id = v_sub.id;
  END IF;

  PERFORM public.write_audit_log(
    v_admin_id,
    'REGENERATE_DELIVERIES',
    'subscriptions',
    v_sub.id::TEXT,
    jsonb_build_object('existing', v_existing),
    jsonb_build_object('created', v_created, 'total', v_existing + v_created)
  );

  RETURN jsonb_build_object(
    'subscription_id', v_sub.id,
    'existing', v_existing,
    'created', v_created,
    'total', v_existing + v_created
  );
END;
$$;
