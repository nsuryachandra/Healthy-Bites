import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { fetchProfile, fetchUserRoles } from '@/services/profileService';
import { canAccessAdmin, canAccessRider, canModifySensitiveSettings, isEmailVerified } from '@/utils/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const hydrateUser = useCallback(async (activeSession) => {
    setSession(activeSession);
    const nextUser = activeSession?.user || null;
    setUser(nextUser);

    if (!nextUser) {
      setProfile(null);
      setRoles([]);
      setLoading(false);
      return;
    }

    try {
      const [userProfile, userRoles] = await Promise.all([
        fetchProfile(nextUser.id),
        fetchUserRoles(nextUser.id, { throwOnError: true }),
      ]);
      setProfile(userProfile);
      setRoles(userRoles);
    } catch (err) {
      // Do NOT wipe existing roles on transient network failure
      console.error('Failed to hydrate profile/roles:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) hydrateUser(data?.session || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) hydrateUser(nextSession);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [hydrateUser]);

  const signUp = useCallback(async ({ fullName, email, phone, password, signupRole = 'customer' }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured yet. Add credentials to .env.');
    }
    // SECURITY: Public signup can ONLY request 'customer' or pending 'rider' application.
    // 'admin' and 'owner' are strictly forbidden here and enforced in PostgreSQL.
    const safeRole = signupRole === 'rider' ? 'rider' : 'customer';
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/verify-email'),
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          signup_role: safeRole,
        },
      },
    });
    if (error) throw error;
    return data;
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured yet. Add credentials to .env.local.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
  }, []);

  const resendVerificationEmail = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured yet.');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: getAuthRedirectUrl('/verify-email'),
      },
    });
    if (error) throw error;
  }, []);

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured yet.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthRedirectUrl('/reset-password'),
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured yet.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const [p, r] = await Promise.all([fetchProfile(user.id), fetchUserRoles(user.id)]);
    setProfile(p);
    setRoles(r);
  }, [user]);

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      roles,
      loading,
      isAuthenticated: Boolean(user),
      isEmailVerified: isEmailVerified(user),
      isAdmin: canAccessAdmin(roles),
      isOwner: canModifySensitiveSettings(roles),
      isRider: canAccessRider(roles),
      isSuspended: Boolean(profile?.is_suspended),
      isConfigured: isSupabaseConfigured,
      signUp,
      signIn,
      signOut,
      resendVerificationEmail,
      requestPasswordReset,
      updatePassword,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      roles,
      loading,
      signUp,
      signIn,
      signOut,
      resendVerificationEmail,
      requestPasswordReset,
      updatePassword,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
