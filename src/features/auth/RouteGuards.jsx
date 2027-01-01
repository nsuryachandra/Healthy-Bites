import { Link, Navigate, useLocation } from 'react-router-dom';
import { MailWarning, ShieldAlert } from 'lucide-react';
import { useAuth } from './AuthContext';
import { PageLoader } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export function RequireAuth({ children }) {
  const { isAuthenticated, isAdmin, loading, isSuspended, signOut } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Verifying your session..." />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Admins work strictly inside the Admin Control Centre, not the Customer Portal.
  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  if (isSuspended) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon={ShieldAlert}
          title="Account access suspended"
          description="Your Healthy Bites account is currently suspended. Please contact support for assistance."
          action={
            <div className="flex gap-3">
              <Link to="/contact">
                <Button variant="outline">Contact support</Button>
              </Link>
              <Button onClick={signOut}>Sign out</Button>
            </div>
          }
        />
      </div>
    );
  }

  return children;
}

export function RequireVerifiedEmail({ children }) {
  const { isEmailVerified, user } = useAuth();

  if (!isEmailVerified) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon={MailWarning}
          title="Email verification required"
          description={`Please verify ${user?.email || 'your email address'} before purchasing a 26-day subscription or submitting a payment.`}
          action={
            <Link to="/verify-email">
              <Button>Go to verification instructions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return children;
}

/**
 * UI route guard for admin screens.
 * SECURITY NOTE: Real authorization is ALWAYS enforced by Supabase RLS and
 * SECURITY DEFINER PostgreSQL RPC checks — never rely on this alone.
 */
export function RequireAdmin({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking administrator permissions..." />;

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <EmptyState
          icon={ShieldAlert}
          title="Administrator access required"
          description="This area is restricted to authorized Healthy Bites owners and administrators. Your account does not hold an admin role."
          action={
            <Link to="/app">
              <Button>Return to Customer Portal</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return children;
}

/**
 * UI route guard for rider portal screens.
 * SECURITY NOTE: Real authorization is ALWAYS enforced by Supabase RLS and
 * SECURITY DEFINER PostgreSQL RPC checks — never rely on this alone.
 */
export function RequireRider({ children }) {
  const { isAuthenticated, isRider, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking rider permissions..." />;

  if (!isAuthenticated) {
    return <Navigate to="/rider/login" state={{ from: location.pathname }} replace />;
  }

  if (!isRider) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <EmptyState
          icon={ShieldAlert}
          title="Rider access required"
          description="This portal is restricted to invited Healthy Bites riders and administrators."
          action={
            <Link to="/app">
              <Button>Return to Customer Portal</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return children;
}
