import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_REF') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY')
);

/**
 * Public Supabase client using ONLY the anon/publishable key.
 * NEVER pass or expose a service-role key here.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

export function getAuthRedirectUrl(path = '/verify-email') {
  const mobileRedirect = import.meta.env.VITE_MOBILE_REDIRECT_URL?.trim();
  const isCapacitor =
    typeof window !== 'undefined' &&
    Boolean(window.Capacitor?.isNativePlatform?.());

  if (isCapacitor && mobileRedirect) {
    return mobileRedirect;
  }

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_URL || '';

  return `${origin}${path}`;
}

/**
 * Maps raw Supabase/network errors into safe, user-friendly messages.
 * Never exposes stack traces, SQL errors, or internal secrets.
 */
export function toUserFriendlyError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const msg = typeof error === 'string' ? error : error.message || '';

  if (/invalid login credentials/i.test(msg)) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (/email not confirmed/i.test(msg)) {
    return 'Please verify your email address before signing in.';
  }
  if (/user already registered/i.test(msg)) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (/duplicate|unique constraint|already submitted/i.test(msg)) {
    return 'This transaction reference (UTR) has already been submitted.';
  }
  if (/row-level security|permission denied|not authorized|forbidden/i.test(msg)) {
    return 'You do not have permission to perform this action.';
  }
  if (/rate limit|too many requests/i.test(msg)) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (/network|fetch failed/i.test(msg)) {
    return 'Network connection error. Please check your internet and retry.';
  }

  return msg && msg.length < 180 && !/select |insert |update |pg_|sql/i.test(msg)
    ? msg
    : fallback;
}
