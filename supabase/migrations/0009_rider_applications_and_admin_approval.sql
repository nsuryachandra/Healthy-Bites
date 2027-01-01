-- ============================================================
-- Healthy Bites — 0009_rider_applications_and_admin_approval.sql
-- Token-free Rider self-signup with Admin approval workflow.
-- Admin CANNOT sign up publicly; only approved riders gain 'rider' role.
-- Rider assignment remains strictly manual by Admin (zero auto-assign).
-- ============================================================

ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'APPROVED'
    CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  ADD COLUMN IF NOT EXISTS review_note TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Prevent riders from self-modifying approval_status, is_active, or review fields
CREATE OR REPLACE FUNCTION public.guard_rider_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.approval_status IS DISTINCT FROM OLD.approval_status
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.review_note IS DISTINCT FROM OLD.review_note
      OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
      OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
    THEN
      RAISE EXCEPTION 'Forbidden: only administrators can change rider approval status.';
    END IF;
    -- Pending/rejected riders cannot toggle themselves online
    IF OLD.approval_status <> 'APPROVED' AND NEW.is_available IS DISTINCT FROM OLD.is_available THEN
      RAISE EXCEPTION 'Rider account must be approved by an admin before going online.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_rider_self_update ON public.riders;
CREATE TRIGGER trg_guard_rider_self_update
  BEFORE UPDATE ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.guard_rider_self_update();

-- Extend handle_new_user(): if signup_role = 'rider', create PENDING riders row.
-- NEVER grants 'rider', 'admin', or 'owner' in public.user_roles on signup!
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_phone TEXT;
  v_signup_role TEXT;
BEGIN
  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
  v_signup_role := LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'signup_role', 'customer')));

  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (NEW.id, v_full_name, LOWER(NEW.email), v_phone)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  IF v_signup_role = 'rider' THEN
    INSERT INTO public.riders (
      user_id,
      full_name,
      phone,
      vehicle_type,
      is_available,
      is_active,
      approval_status
    )
    VALUES (
      NEW.id,
      v_full_name,
      v_phone,
      COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'vehicle_type'), ''), 'Two-Wheeler'),
      FALSE,
      FALSE,
      'PENDING'
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Admin-only: Approve a pending rider application
CREATE OR REPLACE FUNCTION public.approve_rider_application(
  p_rider_id UUID,
  p_note TEXT DEFAULT NULL
)
RETURNS public.riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_rider FROM public.riders WHERE id = p_rider_id FOR UPDATE;
  IF v_rider.id IS NULL THEN
    RAISE EXCEPTION 'Rider application not found.';
  END IF;

  UPDATE public.riders
  SET
    approval_status = 'APPROVED',
    is_active = TRUE,
    review_note = NULLIF(TRIM(COALESCE(p_note, '')), ''),
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = v_rider.id
  RETURNING * INTO v_rider;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_rider.user_id, 'rider')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.notifications (user_id, category, title, body, action_url, idempotency_key)
  VALUES (
    v_rider.user_id,
    'SYSTEM',
    'Rider application approved!',
    'Your Healthy Bites rider account is now active. Sign in under the Rider tab to view assigned deliveries.',
    '/rider',
    'rider-approved-' || v_rider.id
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  PERFORM public.write_audit_log(
    v_admin_id,
    'APPROVE_RIDER',
    'riders',
    v_rider.id::TEXT,
    jsonb_build_object('approval_status', 'PENDING'),
    jsonb_build_object('approval_status', 'APPROVED', 'is_active', TRUE)
  );

  RETURN v_rider;
END;
$$;

-- Admin-only: Reject a rider application (revokes rider role if previously granted)
CREATE OR REPLACE FUNCTION public.reject_rider_application(
  p_rider_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_rider public.riders%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_rider FROM public.riders WHERE id = p_rider_id FOR UPDATE;
  IF v_rider.id IS NULL THEN
    RAISE EXCEPTION 'Rider application not found.';
  END IF;

  UPDATE public.riders
  SET
    approval_status = 'REJECTED',
    is_active = FALSE,
    is_available = FALSE,
    review_note = NULLIF(TRIM(COALESCE(p_reason, '')), ''),
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = v_rider.id
  RETURNING * INTO v_rider;

  DELETE FROM public.user_roles
  WHERE user_id = v_rider.user_id AND role = 'rider';

  INSERT INTO public.notifications (user_id, category, title, body, action_url, idempotency_key)
  VALUES (
    v_rider.user_id,
    'SYSTEM',
    'Rider application update',
    COALESCE(NULLIF(TRIM(COALESCE(p_reason, '')), ''), 'Your rider application was not approved at this time.'),
    '/app',
    'rider-rejected-' || v_rider.id || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  PERFORM public.write_audit_log(
    v_admin_id,
    'REJECT_RIDER',
    'riders',
    v_rider.id::TEXT,
    NULL,
    jsonb_build_object('approval_status', 'REJECTED', 'reason', p_reason)
  );

  RETURN v_rider;
END;
$$;
