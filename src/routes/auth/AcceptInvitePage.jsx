import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageMeta } from '@/components/ui/PageMeta';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, toUserFriendlyError } from '@/lib/supabase';

/**
 * Consumes `accept_admin_invitation` RPC for admin, owner, and rider invites.
 */
export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const { isAuthenticated, isEmailVerified, user, refreshProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleAccept = async (e) => {
    e.preventDefault();
    if (!supabase) {
      toast.error('Backend not configured', 'Connect Supabase first.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.rpc('accept_admin_invitation', {
        p_token: token.trim(),
      });
      if (error) throw error;
      await refreshProfile();
      setAccepted(true);
      toast.success('Invitation accepted!', 'Your account role has been updated.');
      window.setTimeout(() => navigate('/app', { replace: true }), 1200);
    } catch (err) {
      toast.error('Could not accept invitation', toUserFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="clay-canvas flex min-h-dvh items-center justify-center p-4">
      <PageMeta title="Accept Invitation" />
      <Card className="w-full max-w-md space-y-5 p-7">
        <Link to="/" className="inline-block">
          <BrandLogo />
        </Link>
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#FF551A] uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            Role Invitation
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink">
            Accept team invitation
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sign in with the invited, verified email address to activate your admin or rider access.
          </p>
        </div>

        {accepted ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#00A859]" />
            <p className="font-display font-bold text-ink">Access activated!</p>
            <p className="text-xs text-ink-secondary">Redirecting to your portal...</p>
          </div>
        ) : !isAuthenticated ? (
          <div className="space-y-3">
            <p className="text-xs text-ink-secondary">
              Please sign in first using the exact email address that received this invitation.
            </p>
            <Link to="/login" state={{ from: `/accept-invite${token ? `?token=${encodeURIComponent(token)}` : ''}` }}>
              <Button className="w-full">Sign in to continue</Button>
            </Link>
          </div>
        ) : !isEmailVerified ? (
          <div className="space-y-3">
            <p className="text-xs text-ink-secondary">
              Verify <strong>{user?.email}</strong> before accepting an invitation.
            </p>
            <Link to="/verify-email">
              <Button className="w-full">Go to email verification</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleAccept} className="space-y-4">
            <Input
              label="Invitation token"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your invitation token"
            />
            <Button type="submit" className="w-full" loading={loading} disabled={token.trim().length < 10}>
              Accept invitation
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
