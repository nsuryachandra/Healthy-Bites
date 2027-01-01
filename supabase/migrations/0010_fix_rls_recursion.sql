-- ============================================================
-- Healthy Bites — 0010_fix_rls_recursion.sql
-- Fixes PostgreSQL 42P17 infinite recursion between `deliveries`,
-- `delivery_assignments`, and `riders` RLS policies using
-- SECURITY DEFINER STABLE helper functions.
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_delivery_owner(
  p_delivery_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.deliveries
    WHERE id = p_delivery_id AND user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_rider_assigned_to_delivery(
  p_delivery_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.delivery_assignments da
    JOIN public.riders r ON r.id = da.rider_id
    WHERE da.delivery_id = p_delivery_id
      AND r.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.get_rider_is_active(
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_active FROM public.riders WHERE user_id = p_user_id LIMIT 1),
    FALSE
  );
$$;

-- Break recursion on `public.riders`
DROP POLICY IF EXISTS "Riders toggle own availability" ON public.riders;
CREATE POLICY "Riders toggle own availability" ON public.riders
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_active = public.get_rider_is_active(auth.uid())
  );

-- Break recursion on `public.delivery_assignments`
DROP POLICY IF EXISTS "Scoped delivery assignment read" ON public.delivery_assignments;
CREATE POLICY "Scoped delivery assignment read" ON public.delivery_assignments
  FOR SELECT USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid()
    )
    OR public.is_delivery_owner(delivery_id, auth.uid())
  );

-- Break recursion on `public.deliveries`
DROP POLICY IF EXISTS "Riders read assigned deliveries" ON public.deliveries;
CREATE POLICY "Riders read assigned deliveries" ON public.deliveries
  FOR SELECT USING (
    public.is_rider_assigned_to_delivery(id, auth.uid())
  );

-- Also use non-recursive helpers on history & live location reads
DROP POLICY IF EXISTS "Scoped delivery history read" ON public.delivery_status_history;
CREATE POLICY "Scoped delivery history read" ON public.delivery_status_history
  FOR SELECT USING (
    public.is_admin(auth.uid())
    OR public.is_delivery_owner(delivery_id, auth.uid())
    OR public.is_rider_assigned_to_delivery(delivery_id, auth.uid())
  );

DROP POLICY IF EXISTS "Scoped live location read" ON public.rider_locations;
CREATE POLICY "Scoped live location read" ON public.rider_locations
  FOR SELECT USING (
    public.is_admin(auth.uid())
    OR public.is_delivery_owner(delivery_id, auth.uid())
    OR EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid())
  );
