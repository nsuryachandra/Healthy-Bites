-- ============================================================
-- Healthy Bites — 0008_batch_approval_and_invites.sql
-- Multi-subscription batch approval/rejection + holiday-aware
-- delivery generation + rider role invitation support.
-- ============================================================

-- Approve an entire multi-subscription payment batch atomically & idempotently.
-- Every subscription in the batch activates independently with its own 26-day schedule!
CREATE OR REPLACE FUNCTION public.approve_batch_and_activate(
  p_batch_id UUID,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_batch public.payment_batches%ROWTYPE;
  v_pay public.payment_records%ROWTYPE;
  v_sub public.subscriptions%ROWTYPE;
  v_settings public.business_settings%ROWTYPE;
  v_allowed_days INTEGER[];
  v_start DATE;
  v_cursor DATE;
  v_created_count INTEGER;
  v_total_deliveries INTEGER := 0;
  v_activated_subs INTEGER := 0;
  v_safety INTEGER;
BEGIN
  IF NOT public.is_admin(v_admin_id) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.';
  END IF;

  SELECT * INTO v_batch FROM public.payment_batches WHERE id = p_batch_id FOR UPDATE;
  IF v_batch.id IS NULL THEN RAISE EXCEPTION 'Payment batch not found.'; END IF;

  IF v_batch.status = 'APPROVED' THEN
    RETURN jsonb_build_object('already_approved', TRUE, 'batch_id', v_batch.id);
  END IF;
  IF v_batch.status NOT IN ('SUBMITTED', 'UNDER_REVIEW') THEN
    RAISE EXCEPTION 'Only SUBMITTED or UNDER_REVIEW batches can be approved.';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE singleton_key = 'default';

  UPDATE public.payment_batches
  SET status = 'APPROVED',
      reviewed_by = v_admin_id,
      reviewed_at = NOW(),
      review_note = NULLIF(TRIM(COALESCE(p_review_note, '')), '')
  WHERE id = v_batch.id;

  FOR v_pay IN SELECT * FROM public.payment_records WHERE payment_batch_id = v_batch.id FOR UPDATE LOOP
    IF v_pay.status IN ('SUBMITTED', 'UNDER_REVIEW') THEN
      UPDATE public.payment_records
      SET status = 'APPROVED',
          reviewed_by = v_admin_id,
          reviewed_at = NOW(),
          review_note = NULLIF(TRIM(COALESCE(p_review_note, '')), '')
      WHERE id = v_pay.id;
    END IF;

    SELECT * INTO v_sub FROM public.subscriptions WHERE id = v_pay.subscription_id FOR UPDATE;
    IF v_sub.id IS NOT NULL AND v_sub.status IN ('PENDING_VERIFICATION', 'PENDING_PAYMENT') THEN
      v_start := COALESCE(
        v_sub.preferred_start_date,
        (NOW() AT TIME ZONE COALESCE(v_settings.timezone, 'Asia/Kolkata'))::DATE + 1
      );

      v_created_count := 0;
      v_safety := 0;
      v_cursor := v_start;

      IF COALESCE(v_settings.delivery_frequency, 'PENDING_CONFIRMATION') <> 'PENDING_CONFIRMATION' THEN
        v_allowed_days := CASE v_settings.delivery_frequency
          WHEN 'DAILY' THEN ARRAY[0,1,2,3,4,5,6]
          WHEN 'MON_SAT' THEN ARRAY[1,2,3,4,5,6]
          WHEN 'MON_FRI' THEN ARRAY[1,2,3,4,5]
          WHEN 'CUSTOM' THEN v_settings.delivery_days
          ELSE ARRAY[]::INTEGER[]
        END;

        IF COALESCE(array_length(v_allowed_days, 1), 0) > 0 THEN
          INSERT INTO public.delivery_schedules (
            subscription_id, delivery_frequency, delivery_days, timezone
          ) VALUES (
            v_sub.id, v_settings.delivery_frequency, v_allowed_days,
            COALESCE(v_settings.timezone, 'Asia/Kolkata')
          ) ON CONFLICT (subscription_id) DO NOTHING;

          WHILE v_created_count < v_sub.service_period_days AND v_safety < 180 LOOP
            IF EXTRACT(DOW FROM v_cursor)::INTEGER = ANY(v_allowed_days)
               AND NOT EXISTS (
                 SELECT 1 FROM public.holidays h
                 WHERE h.holiday_date = v_cursor AND h.skip_delivery = TRUE
               ) THEN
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

      UPDATE public.subscriptions
      SET status = 'ACTIVE',
          start_date = v_start,
          end_date = CASE WHEN v_created_count > 0 THEN v_cursor - 1 ELSE v_start + (v_sub.service_period_days - 1) END,
          activated_at = NOW()
      WHERE id = v_sub.id;

      v_total_deliveries := v_total_deliveries + v_created_count;
      v_activated_subs := v_activated_subs + 1;
    END IF;
  END LOOP;

  INSERT INTO public.notifications (user_id, category, title, body, action_url, idempotency_key)
  VALUES (
    v_batch.user_id,
    'SUBSCRIPTION',
    'Payment approved — ' || v_activated_subs || ' subscription(s) active!',
    'All subscriptions in your checkout are now active independently. Check your calendar for confirmed delivery dates.',
    '/app/subscriptions',
    'batch-approved-' || v_batch.id
  ) ON CONFLICT (idempotency_key) DO NOTHING;

  PERFORM public.write_audit_log(
    v_admin_id, 'APPROVE_BATCH_ACTIVATE', 'payment_batches', v_batch.id::TEXT,
    NULL, jsonb_build_object('subscriptions_activated', v_activated_subs, 'deliveries_created', v_total_deliveries)
  );

  RETURN jsonb_build_object(
    'already_approved', FALSE,
    'batch_id', v_batch.id,
    'subscriptions_activated', v_activated_subs,
    'deliveries_created', v_total_deliveries
  );
END;
$$;

-- Extend accept_admin_invitation so accepting a 'rider' invitation also creates a `riders` row!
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
  v_prof public.profiles%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT email, email_confirmed_at INTO v_email, v_confirmed FROM auth.users WHERE id = v_user_id;
  IF v_confirmed IS NULL THEN
    RAISE EXCEPTION 'Verify your email before accepting an invitation.';
  END IF;

  SELECT * INTO v_inv
  FROM public.admin_invitations
  WHERE invite_token = TRIM(COALESCE(p_token, ''))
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

  IF v_inv.role = 'rider' THEN
    SELECT * INTO v_prof FROM public.profiles WHERE id = v_user_id;
    INSERT INTO public.riders (user_id, full_name, phone, is_active, is_available)
    VALUES (v_user_id, COALESCE(v_prof.full_name, split_part(v_email, '@', 1)), v_prof.phone, TRUE, FALSE)
    ON CONFLICT (user_id) DO UPDATE SET is_active = TRUE;
  END IF;

  UPDATE public.admin_invitations SET accepted_at = NOW() WHERE id = v_inv.id;

  PERFORM public.write_audit_log(
    v_user_id,
    'ACCEPT_ROLE_INVITATION',
    'admin_invitations',
    v_inv.id::TEXT,
    NULL,
    jsonb_build_object('role', v_inv.role, 'email', v_inv.email)
  );
END;
$$;
