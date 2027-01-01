-- ============================================================
-- Healthy Bites — 0011_email_otps_acid_storage.sql
-- Durable PostgreSQL storage for Brevo email signup OTP hashes.
-- Survives Node/Render restarts & outages (true ACID persistence).
-- RLS enabled with ZERO client policies -> service-role only!
-- ============================================================

CREATE TABLE IF NOT EXISTS public.email_otps (
  email TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  otp_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  reason TEXT NOT NULL DEFAULT 'SIGNUP_OTP',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_otps_expires_at ON public.email_otps (expires_at);

ALTER TABLE public.email_otps ENABLE ROW LEVEL SECURITY;

-- Zero SELECT/INSERT/UPDATE/DELETE policies for anon/authenticated:
-- ONLY the backend server (service_role) may read or mutate OTP hashes.

-- Optional cleanup helper for expired OTP rows
CREATE OR REPLACE FUNCTION public.prune_expired_email_otps()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM public.email_otps WHERE expires_at < NOW();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;
