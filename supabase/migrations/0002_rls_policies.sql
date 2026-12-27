-- ============================================================
-- Healthy Bites — 0002_rls_policies.sql
-- Strict Row Level Security on every application table.
-- Never rely on client-side role checks for authorization.
-- ============================================================

-- Security-definer role check helpers
CREATE OR REPLACE FUNCTION public.has_role(p_user_id UUID, p_role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role = p_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role IN ('admin', 'owner')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(p_user_id, 'owner');
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cancellation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile basic fields" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND is_suspended = (SELECT is_suspended FROM public.profiles WHERE id = auth.uid())
  );

-- user_roles (read own or admin; NO direct client insert/update/delete!)
CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- admin_invitations (owner only)
CREATE POLICY "Owner manages invitations" ON public.admin_invitations
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- products (public reads available; admins manage)
CREATE POLICY "Public reads available products" ON public.products
  FOR SELECT USING (is_available = TRUE OR public.is_admin());
CREATE POLICY "Admins insert products" ON public.products
  FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admins update products" ON public.products
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Owner deletes products" ON public.products
  FOR DELETE USING (public.is_owner());

-- product_images
CREATE POLICY "Public reads product images" ON public.product_images
  FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage product images" ON public.product_images
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- addresses (strictly customer-owned or admin read)
CREATE POLICY "Users manage own addresses" ON public.addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins view addresses" ON public.addresses
  FOR SELECT USING (public.is_admin());

-- subscriptions (read own or admin; writes strictly via trusted RPCs!)
CREATE POLICY "Users read own subscriptions" ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- subscription_items
CREATE POLICY "Users read own subscription items" ON public.subscription_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.id = subscription_id AND (s.user_id = auth.uid() OR public.is_admin())
    )
  );

-- payment_records (read own or admin; status changes strictly via RPC!)
CREATE POLICY "Users read own payments" ON public.payment_records
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- payment_evidence (customer attaches to own non-approved payment; admin reads)
CREATE POLICY "Users read own payment evidence" ON public.payment_evidence
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.payment_records pr
      WHERE pr.id = payment_record_id AND (pr.user_id = auth.uid() OR public.is_admin())
    )
  );
CREATE POLICY "Users attach evidence to own submitted payment" ON public.payment_evidence
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.payment_records pr
      WHERE pr.id = payment_record_id
        AND pr.user_id = auth.uid()
        AND pr.status IN ('SUBMITTED', 'UNDER_REVIEW', 'AWAITING_PAYMENT')
    )
  );

-- delivery_schedules
CREATE POLICY "Users read own delivery schedule" ON public.delivery_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.id = subscription_id AND (s.user_id = auth.uid() OR public.is_admin())
    )
  );

-- deliveries (read own or admin; modifications strictly via admin RPC!)
CREATE POLICY "Users read own deliveries" ON public.deliveries
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- notifications
CREATE POLICY "Users read own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users mark own notifications read" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- notification_preferences
CREATE POLICY "Users manage own notification prefs" ON public.notification_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- device_tokens
CREATE POLICY "Users manage own device tokens" ON public.device_tokens
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- business_settings (sensitive financial/security config restricted to OWNER!)
CREATE POLICY "Admins read business settings" ON public.business_settings
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Owner updates business settings" ON public.business_settings
  FOR UPDATE USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "Owner inserts business settings" ON public.business_settings
  FOR INSERT WITH CHECK (public.is_owner());

-- admin_audit_logs (read-only for admins; NO client update/delete!)
CREATE POLICY "Admins read audit logs" ON public.admin_audit_logs
  FOR SELECT USING (public.is_admin());

-- cancellation_requests
CREATE POLICY "Users read own cancellation requests" ON public.cancellation_requests
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users create own cancellation requests" ON public.cancellation_requests
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND status = 'PENDING'
    AND EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.id = subscription_id AND s.user_id = auth.uid()
    )
  );

-- support_messages (anyone can submit; only admins can read)
CREATE POLICY "Anyone submits support message" ON public.support_messages
  FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admins read support messages" ON public.support_messages
  FOR SELECT USING (public.is_admin());

-- account_deletion_requests
CREATE POLICY "Users read own deletion requests" ON public.account_deletion_requests
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
