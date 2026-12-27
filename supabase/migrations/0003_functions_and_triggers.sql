-- ============================================================
-- Healthy Bites — 0003_functions_and_triggers.sql
-- Trusted, transactional, idempotent business logic RPCs.
-- ============================================================

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_addresses_updated BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_subscriptions_updated BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON public.payment_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_deliveries_updated BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- New auth user -> profile + customer role + default notification preferences
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    LOWER(NEW.email),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Public-safe business settings projection
CREATE OR REPLACE FUNCTION public.get_public_business_settings()
RETURNS TABLE (
  business_name TEXT,
  publisher_name TEXT,
  upi_id TEXT,
  upi_display_name TEXT,
  upi_qr_url TEXT,
  support_email TEXT,
  support_phone TEXT,
  service_locations TEXT,
  delivery_frequency TEXT,
  delivery_days INTEGER[],
  service_start_rule TEXT,
  pause_skip_enabled BOOLEAN,
  announcement_text TEXT,
  announcement_active BOOLEAN,
  timezone TEXT
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    business_name, publisher_name, upi_id, upi_display_name, upi_qr_url,
    support_email, support_phone, service_locations, delivery_frequency,
    delivery_days, service_start_rule, pause_skip_enabled,
    announcement_text, announcement_active, timezone
  FROM public.business_settings
  WHERE singleton_key = 'default'
  LIMIT 1;
$$;

-- Helper: internal audit log writer
CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_actor_id UUID,
  p_action TEXT,
  p_target_table TEXT,
  p_target_id TEXT,
  p_before JSONB DEFAULT NULL,
  p_after JSONB DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_audit_logs (
    actor_id, action, target_table, target_id, before_state, after_state
  ) VALUES (
    p_actor_id, p_action, p_target_table, p_target_id, p_before, p_after
  );
END;
$$;

-- Create subscription order (requires verified email; locks historical price!)
CREATE OR REPLACE FUNCTION public.create_subscription_order(
  p_product_id UUID,
  p_address_id UUID,
  p_preferred_start_date DATE DEFAULT NULL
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
  v_product public.products%ROWTYPE;
  v_sub_id UUID;
  v_pay_id UUID;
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

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id AND is_available = TRUE;
  IF v_product.id IS NULL THEN
    RAISE EXCEPTION 'Selected product is unavailable.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.addresses WHERE id = p_address_id AND user_id = v_user_id) THEN
    RAISE EXCEPTION 'Valid delivery address is required.';
  END IF;

  INSERT INTO public.subscriptions (
    user_id, address_id, status, total_amount_paise, currency,
    service_period_days, preferred_start_date
  ) VALUES (
    v_user_id, p_address_id, 'PENDING_PAYMENT', v_product.price_paise, 'INR',
    v_product.service_period_days, p_preferred_start_date
  ) RETURNING id INTO v_sub_id;

  INSERT INTO public.subscription_items (
    subscription_id, product_id, product_name, quantity_label,
    unit_price_paise, service_period_days
  ) VALUES (
    v_sub_id, v_product.id, v_product.name, v_product.quantity_label,
    v_product.price_paise, v_product.service_period_days
  );

  INSERT INTO public.payment_records (
    subscription_id, user_id, amount_paise, currency, status
  ) VALUES (
    v_sub_id, v_user_id, v_product.price_paise, 'INR', 'AWAITING_PAYMENT'
  ) RETURNING id INTO v_pay_id;

  RETURN jsonb_build_object(
    'subscription_id', v_sub_id,
    'payment_record_id', v_pay_id,
    'amount_paise', v_product.price_paise
  );
END;
$$;

-- Submit manual UPI payment reference (NEVER activates subscription!)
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
  v_clean_utr TEXT := UPPER(TRIM(COALESCE(p_utr_reference, '')));
  v_pay public.payment_records%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF length(v_clean_utr) < 6 OR length(v_clean_utr) > 40 THEN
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

-- Transactional + idempotent admin approval & subscription activation
CREATE OR REPLACE FUNCTION public.approve_payment_and_activate_subscription(
  p_payment_record_id UUID,
  p_review_note TEXT DEFAULT NULL,
  p_start_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_pay public.payment_records%ROWTYPE;
  v_sub public.subscriptions%ROWTYPE;
  v_settings public.business_settings%ROWTYPE;
  v_start DATE;
  v_end DATE;
  v_cursor DATE;
  v_allowed_days INTEGER[];
  v_created_count INTEGER := 0;
  v_safety INTEGER := 0;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_pay FROM public.payment_records WHERE id = p_payment_record_id FOR UPDATE;
  IF v_pay.id IS NULL THEN
    RAISE EXCEPTION 'Payment record not found.';
  END IF;

  -- Idempotency: if already approved, return current state cleanly
  IF v_pay.status = 'APPROVED' THEN
    SELECT * INTO v_sub FROM public.subscriptions WHERE id = v_pay.subscription_id;
    RETURN jsonb_build_object(
      'already_approved', TRUE,
      'subscription_id', v_sub.id,
      'status', v_sub.status,
      'start_date', v_sub.start_date,
      'end_date', v_sub.end_date
    );
  END IF;

  IF v_pay.status NOT IN ('SUBMITTED', 'UNDER_REVIEW') THEN
    RAISE EXCEPTION 'Only SUBMITTED or UNDER_REVIEW payments can be approved.';
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE id = v_pay.subscription_id FOR UPDATE;
  SELECT * INTO v_settings FROM public.business_settings WHERE singleton_key = 'default';

  v_start := COALESCE(
    p_start_date,
    v_sub.preferred_start_date,
    (NOW() AT TIME ZONE COALESCE(v_settings.timezone, 'Asia/Kolkata'))::DATE + 1
  );
  v_end := v_start + (v_sub.service_period_days - 1);

  UPDATE public.payment_records
  SET
    status = 'APPROVED',
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    review_note = NULLIF(TRIM(COALESCE(p_review_note, '')), '')
  WHERE id = v_pay.id;

  UPDATE public.subscriptions
  SET
    status = 'ACTIVE',
    start_date = v_start,
    end_date = v_end,
    activated_at = NOW()
  WHERE id = v_sub.id;

  -- Generate confirmed delivery schedule ONLY when owner has configured frequency
  IF COALESCE(v_settings.delivery_frequency, 'PENDING_CONFIRMATION') <> 'PENDING_CONFIRMATION' THEN
    v_allowed_days := CASE v_settings.delivery_frequency
      WHEN 'DAILY' THEN ARRAY[0,1,2,3,4,5,6]
      WHEN 'MON_SAT' THEN ARRAY[1,2,3,4,5,6]
      WHEN 'MON_FRI' THEN ARRAY[1,2,3,4,5]
      WHEN 'CUSTOM' THEN v_settings.delivery_days
      ELSE ARRAY[]::INTEGER[]
    END;

    IF array_length(v_allowed_days, 1) > 0 THEN
      INSERT INTO public.delivery_schedules (
        subscription_id, delivery_frequency, delivery_days, timezone
      ) VALUES (
        v_sub.id, v_settings.delivery_frequency, v_allowed_days,
        COALESCE(v_settings.timezone, 'Asia/Kolkata')
      ) ON CONFLICT (subscription_id) DO NOTHING;

      v_cursor := v_start;
      WHILE v_created_count < v_sub.service_period_days AND v_safety < 180 LOOP
        IF EXTRACT(DOW FROM v_cursor)::INTEGER = ANY(v_allowed_days) THEN
          INSERT INTO public.deliveries (subscription_id, user_id, scheduled_date, status)
          VALUES (v_sub.id, v_sub.user_id, v_cursor, 'SCHEDULED')
          ON CONFLICT (subscription_id, scheduled_date) DO NOTHING;
          v_created_count := v_created_count + 1;
        END IF;
        v_cursor := v_cursor + 1;
        v_safety := v_safety + 1;
      END LOOP;
    END IF;
  END IF;

  INSERT INTO public.notifications (user_id, category, title, body, action_url, idempotency_key)
  VALUES (
    v_sub.user_id,
    'SUBSCRIPTION',
    'Payment approved — subscription active!',
    'Your 26-day subscription is now active from ' || to_char(v_start, 'DD Mon YYYY') || ' to ' || to_char(v_end, 'DD Mon YYYY') || '.',
    '/app/calendar',
    'pay-approved-' || v_pay.id
  ) ON CONFLICT (idempotency_key) DO NOTHING;

  PERFORM public.write_audit_log(
    v_admin_id,
    'APPROVE_PAYMENT_ACTIVATE_SUBSCRIPTION',
    'payment_records',
    v_pay.id::TEXT,
    jsonb_build_object('payment_status', v_pay.status, 'subscription_status', v_sub.status),
    jsonb_build_object('payment_status', 'APPROVED', 'subscription_status', 'ACTIVE', 'start_date', v_start, 'end_date', v_end, 'deliveries_created', v_created_count)
  );

  RETURN jsonb_build_object(
    'already_approved', FALSE,
    'subscription_id', v_sub.id,
    'status', 'ACTIVE',
    'start_date', v_start,
    'end_date', v_end,
    'deliveries_created', v_created_count
  );
END;
$$;

-- Reject manual UPI payment
CREATE OR REPLACE FUNCTION public.reject_payment(
  p_payment_record_id UUID,
  p_review_note TEXT
)
RETURNS public.payment_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_pay public.payment_records%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  IF length(TRIM(COALESCE(p_review_note, ''))) < 3 THEN
    RAISE EXCEPTION 'A clear rejection reason is required.';
  END IF;

  SELECT * INTO v_pay FROM public.payment_records WHERE id = p_payment_record_id FOR UPDATE;
  IF v_pay.id IS NULL THEN
    RAISE EXCEPTION 'Payment record not found.';
  END IF;
  IF v_pay.status NOT IN ('SUBMITTED', 'UNDER_REVIEW') THEN
    RAISE EXCEPTION 'Only pending payments can be rejected.';
  END IF;

  UPDATE public.payment_records
  SET
    status = 'REJECTED',
    reviewed_by = v_admin_id,
    reviewed_at = NOW(),
    review_note = TRIM(p_review_note)
  WHERE id = v_pay.id
  RETURNING * INTO v_pay;

  UPDATE public.subscriptions
  SET status = 'REJECTED'
  WHERE id = v_pay.subscription_id AND status = 'PENDING_VERIFICATION';

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (
    v_pay.user_id,
    'PAYMENT',
    'Payment verification rejected',
    'Reason: ' || TRIM(p_review_note) || '. You may review and re-submit your UTR reference.',
    '/app/payments'
  );

  PERFORM public.write_audit_log(
    v_admin_id,
    'REJECT_PAYMENT',
    'payment_records',
    v_pay.id::TEXT,
    jsonb_build_object('status', 'SUBMITTED'),
    jsonb_build_object('status', 'REJECTED', 'review_note', TRIM(p_review_note))
  );

  RETURN v_pay;
END;
$$;

-- Update delivery status + notify customer
CREATE OR REPLACE FUNCTION public.update_delivery_status(
  p_delivery_id UUID,
  p_status delivery_status,
  p_notes TEXT DEFAULT NULL,
  p_rescheduled_date DATE DEFAULT NULL
)
RETURNS public.deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_del public.deliveries%ROWTYPE;
  v_prev_status delivery_status;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_del FROM public.deliveries WHERE id = p_delivery_id FOR UPDATE;
  IF v_del.id IS NULL THEN
    RAISE EXCEPTION 'Delivery record not found.';
  END IF;
  v_prev_status := v_del.status;

  UPDATE public.deliveries
  SET
    status = p_status,
    original_date = CASE WHEN p_rescheduled_date IS NOT NULL AND original_date IS NULL THEN scheduled_date ELSE original_date END,
    scheduled_date = COALESCE(p_rescheduled_date, scheduled_date),
    notes = COALESCE(NULLIF(TRIM(COALESCE(p_notes, '')), ''), notes),
    delivered_at = CASE WHEN p_status = 'COMPLETED' THEN NOW() ELSE delivered_at END,
    updated_by = v_admin_id
  WHERE id = v_del.id
  RETURNING * INTO v_del;

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (
    v_del.user_id,
    'DELIVERY',
    'Delivery updated: ' || initcap(p_status::TEXT),
    'Delivery for ' || to_char(v_del.scheduled_date, 'DD Mon YYYY') || ' is now marked ' || p_status::TEXT || '.',
    '/app/deliveries'
  );

  PERFORM public.write_audit_log(
    v_admin_id,
    'UPDATE_DELIVERY_STATUS',
    'deliveries',
    v_del.id::TEXT,
    jsonb_build_object('status', v_prev_status),
    jsonb_build_object('status', p_status, 'scheduled_date', v_del.scheduled_date)
  );

  RETURN v_del;
END;
$$;

-- Admin overview live database metrics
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
    'upcoming_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE status IN ('SCHEDULED', 'PENDING', 'RESCHEDULED') AND scheduled_date >= CURRENT_DATE),
    'completed_deliveries', (SELECT COUNT(*) FROM public.deliveries WHERE status = 'COMPLETED'),
    'approved_revenue_paise', (SELECT COALESCE(SUM(amount_paise), 0) FROM public.payment_records WHERE status = 'APPROVED')
  );
END;
$$;

-- Customer account deletion request
CREATE OR REPLACE FUNCTION public.request_account_deletion(p_reason TEXT DEFAULT NULL)
RETURNS public.account_deletion_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_req public.account_deletion_requests%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  INSERT INTO public.account_deletion_requests (user_id, reason)
  VALUES (v_user_id, NULLIF(TRIM(COALESCE(p_reason, '')), ''))
  RETURNING * INTO v_req;

  UPDATE public.profiles SET deletion_requested_at = NOW() WHERE id = v_user_id;
  DELETE FROM public.device_tokens WHERE user_id = v_user_id;

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (
    v_user_id,
    'ACCOUNT',
    'Account deletion request received',
    'Your request has been logged. Our team will verify identity and anonymize personal data while handling any active obligations.',
    '/account-deletion'
  );

  RETURN v_req;
END;
$$;

-- Admin user suspension toggle (owner or admin, cannot suspend self or owner)
CREATE OR REPLACE FUNCTION public.admin_set_user_suspension(p_user_id UUID, p_is_suspended BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;
  IF p_user_id = v_admin_id THEN
    RAISE EXCEPTION 'You cannot suspend your own account.';
  END IF;
  IF public.is_owner(p_user_id) THEN
    RAISE EXCEPTION 'Owner accounts cannot be suspended.';
  END IF;

  UPDATE public.profiles SET is_suspended = p_is_suspended WHERE id = p_user_id;
  PERFORM public.write_audit_log(
    v_admin_id,
    CASE WHEN p_is_suspended THEN 'SUSPEND_USER' ELSE 'RESTORE_USER' END,
    'profiles',
    p_user_id::TEXT,
    NULL,
    jsonb_build_object('is_suspended', p_is_suspended)
  );
END;
$$;

-- Resolve cancellation request
CREATE OR REPLACE FUNCTION public.resolve_cancellation_request(
  p_request_id UUID,
  p_status request_status,
  p_admin_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_req public.cancellation_requests%ROWTYPE;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_req FROM public.cancellation_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN
    RAISE EXCEPTION 'Request not found.';
  END IF;

  UPDATE public.cancellation_requests
  SET status = p_status, admin_note = NULLIF(TRIM(COALESCE(p_admin_note, '')), ''), reviewed_by = v_admin_id, reviewed_at = NOW()
  WHERE id = v_req.id;

  IF p_status = 'APPROVED' THEN
    UPDATE public.subscriptions SET status = 'CANCELLED', cancelled_at = NOW() WHERE id = v_req.subscription_id;
    UPDATE public.deliveries SET status = 'CANCELLED' WHERE subscription_id = v_req.subscription_id AND status IN ('SCHEDULED', 'PENDING');
  END IF;

  INSERT INTO public.notifications (user_id, category, title, body, action_url)
  VALUES (
    v_req.user_id,
    'SUBSCRIPTION',
    'Cancellation request ' || lower(p_status::TEXT),
    COALESCE(NULLIF(TRIM(COALESCE(p_admin_note, '')), ''), 'Your subscription cancellation request has been reviewed.'),
    '/app/subscriptions'
  );

  PERFORM public.write_audit_log(
    v_admin_id,
    'RESOLVE_CANCELLATION_REQUEST',
    'cancellation_requests',
    v_req.id::TEXT,
    jsonb_build_object('status', v_req.status),
    jsonb_build_object('status', p_status)
  );
END;
$$;

-- Admin announcement / targeted notification sender
CREATE OR REPLACE FUNCTION public.admin_send_notification(
  p_title TEXT,
  p_body TEXT,
  p_target TEXT,
  p_target_user_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  IF p_target = 'SPECIFIC_USER' AND p_target_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, category, title, body)
    VALUES (p_target_user_id, 'ANNOUNCEMENT', p_title, p_body);
    v_count := 1;
  ELSIF p_target = 'ACTIVE_SUBSCRIBERS' THEN
    INSERT INTO public.notifications (user_id, category, title, body)
    SELECT DISTINCT s.user_id, 'ANNOUNCEMENT', p_title, p_body
    FROM public.subscriptions s
    WHERE s.status = 'ACTIVE';
    GET DIAGNOSTICS v_count = ROW_COUNT;
  ELSE
    INSERT INTO public.notifications (user_id, category, title, body)
    SELECT p.id, 'ANNOUNCEMENT', p_title, p_body
    FROM public.profiles p
    WHERE p.is_suspended = FALSE;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  END IF;

  PERFORM public.write_audit_log(
    v_admin_id,
    'SEND_NOTIFICATION',
    'notifications',
    p_target,
    NULL,
    jsonb_build_object('title', p_title, 'recipients', v_count)
  );

  RETURN v_count;
END;
$$;

-- Owner-only admin invitation generator
CREATE OR REPLACE FUNCTION public.create_admin_invitation(p_email TEXT, p_role app_role DEFAULT 'admin')
RETURNS public.admin_invitations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_inv public.admin_invitations%ROWTYPE;
BEGIN
  IF NOT public.is_owner(v_owner_id) THEN
    RAISE EXCEPTION 'Forbidden: only the Owner can invite administrators.';
  END IF;
  IF p_role NOT IN ('admin', 'owner') THEN
    RAISE EXCEPTION 'Invalid admin role.';
  END IF;

  INSERT INTO public.admin_invitations (email, role, invited_by)
  VALUES (LOWER(TRIM(p_email)), p_role, v_owner_id)
  RETURNING * INTO v_inv;

  PERFORM public.write_audit_log(
    v_owner_id,
    'CREATE_ADMIN_INVITATION',
    'admin_invitations',
    v_inv.id::TEXT,
    NULL,
    jsonb_build_object('email', v_inv.email, 'role', v_inv.role)
  );

  RETURN v_inv;
END;
$$;

-- Accept an invitation token (must match signed-in verified email!)
CREATE OR REPLACE FUNCTION public.accept_admin_invitation(p_token TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT;
  v_confirmed TIMESTAMPTZ;
  v_inv public.admin_invitations%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmed FROM auth.users WHERE id = v_user_id;
  IF v_confirmed IS NULL THEN
    RAISE EXCEPTION 'Verify your email before accepting an admin invitation.';
  END IF;

  SELECT * INTO v_inv
  FROM public.admin_invitations
  WHERE invite_token = p_token
    AND LOWER(email) = LOWER(v_email)
    AND accepted_at IS NULL
    AND expires_at > NOW()
  FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invitation is invalid, expired, or does not match your email.';
  END IF;

  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (v_user_id, v_inv.role, v_inv.invited_by)
  ON CONFLICT (user_id, role) DO NOTHING;

  UPDATE public.admin_invitations SET accepted_at = NOW() WHERE id = v_inv.id;
END;
$$;
