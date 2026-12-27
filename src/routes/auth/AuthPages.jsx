import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import heroJuiceImg from '@/assets/images/fresh-juice.jpg';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { supabase, toUserFriendlyError } from '@/lib/supabase';
import { cn } from '@/lib/cn';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/utils/validation';
import { MOTION_PHYSICS, ONBOARDING_CONFIG } from '@/features/onboarding/onboardingConfig';
import {
  AnimatedBrandIntro,
  AuthField,
  MagneticCta,
  MorphSubmitButton,
  PasswordField,
  SocialAuthButtons,
} from '@/features/onboarding/FlagshipMotion';
import { MobileOnboardingFlow } from '@/features/onboarding/MobileOnboardingFlow';

/**
 * Dedicated mobile-first Intro -> 4-page Swipeable Walkthrough -> Register route (`/welcome`).
 */
export function WelcomeOnboardingPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageMeta title="Welcome" />
      <MobileOnboardingFlow
        defaultStage="intro"
        onCompleteToAuth={() => navigate('/register', { replace: true })}
      />
    </>
  );
}

/**
 * Zero-scroll 100vh Split-Screen Auth Shell:
 * Full-bleed food photography on the left, vertically centered form on the right.
 */
function AuthShell({
  title,
  subtitle,
  badge,
  sideHeadline,
  sideCopy,
  sideMeta,
  children,
  footer,
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="clay-canvas min-h-dvh text-[#062C1E] dark:text-white grid grid-cols-1 lg:h-screen lg:max-h-screen lg:grid-cols-12 lg:overflow-hidden p-3 lg:p-4 gap-4">
      {/* LEFT: Full-Bleed Food Photography Inside Puffy Rounded Frame */}
      <div className="hidden lg:col-span-6 lg:block h-full min-h-0">
        <div className="relative h-full w-full overflow-hidden rounded-[32px] bg-[#062C1E] shadow-[12px_18px_36px_rgba(6,44,30,0.18)]">
          <motion.img
            src={heroJuiceImg}
            alt="Fresh cold-pressed green juice"
            initial={prefersReduced ? { opacity: 1 } : { scale: 1.03 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 via-black/12 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/75 via-black/28 to-transparent"
          />

          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-6 pt-5">
            <Link to="/" className="transition-opacity hover:opacity-90">
              <BrandLogo inverted />
            </Link>
            <span className="clay-sticker rotate-[4deg] bg-[#FFC700] px-3.5 py-1 font-display text-[10.5px] font-extrabold tracking-[0.08em] text-[#062C1E] uppercase">
              Fresh Daily
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 z-10 px-7 pb-6 text-white">
            <h2 className="font-display text-[2rem] font-extrabold leading-[1.06] tracking-[-0.03em] xl:text-[2.3rem]">
              {sideHeadline || 'Fresh mornings start here.'}
            </h2>
            <p className="mt-1.5 max-w-[44ch] text-[13px] leading-relaxed text-white/85">
              {sideCopy ||
                'Chef-prepped chicken bowls, cold-pressed juices & orchard fruit boxes—delivered on your 26-day cycle.'}
            </p>
            <p className="mt-2.5 text-[11px] font-semibold tracking-[0.04em] text-white/80">
              {sideMeta || 'Subscription plans  •  26-day cycle'}
            </p>
          </div>
        </div>
      </div>

      {/* RIGHT: Floating Pills + Centered Tactile Clay Card */}
      <div className="relative flex min-h-dvh flex-col items-center justify-center lg:col-span-6 lg:h-full lg:min-h-0">
        {/* Floating Top-Left Pill & Top-Right Circular Clay Toggle */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between">
          <Link
            to="/"
            className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <ThemeToggle className="h-9 w-9" />
        </div>

        {/* Centered Puffy Clay Form Card (Zero Scroll on Desktop) */}
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="clay-card mx-auto mt-12 w-full max-w-[430px] p-5 sm:p-6 lg:mt-0"
        >
          {badge && (
            <span className="clay-sticker mb-2 inline-flex items-center gap-1.5 bg-[#FFF1EE] px-3 py-1 text-[10.5px] font-bold tracking-[0.1em] text-[#FF551A] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {badge}
            </span>
          )}

          <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em] text-[#062C1E] dark:text-white mb-1">
            {title}
          </h1>
          {subtitle && (
            <p className="mb-3.5 text-sm leading-snug text-[#3F5C50] dark:text-[#bdd8c9]">
              {subtitle}
            </p>
          )}

          <div>{children}</div>

          {footer && (
            <div className="mt-3 text-center text-xs text-[#3F5C50] dark:text-[#bdd8c9]">
              {footer}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

export function LoginPage({ adminMode = false }) {
  const { signIn, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const [submitState, setSubmitState] = useState('idle');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const handleOAuth = async (provider) => {
    if (!isConfigured || !supabase) {
      toast.info(
        'Setup pending',
        `Configure Supabase and enable ${provider} OAuth in the dashboard first.`
      );
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/app` },
    });
    if (error) toast.error('Sign in failed', toUserFriendlyError(error));
  };

  const onSubmit = async (values) => {
    setFormError('');
    if (!isConfigured) {
      setFormError('Connect Supabase credentials in .env.local to enable live sign in.');
      return;
    }
    setSubmitState('loading');
    try {
      await signIn(values);
      setSubmitState('success');
      toast.success('Welcome back', 'Signed in to Healthy Bites.');
      const next = location.state?.from || (adminMode ? '/admin' : '/app');
      window.setTimeout(() => navigate(next, { replace: true }), 420);
    } catch (err) {
      setSubmitState('idle');
      setFormError(toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title={adminMode ? ONBOARDING_CONFIG.auth.adminTitle : ONBOARDING_CONFIG.auth.loginTitle}
      subtitle={
        adminMode ? ONBOARDING_CONFIG.auth.adminSubtitle : ONBOARDING_CONFIG.auth.loginSubtitle
      }
      badge={adminMode ? 'Operations Portal' : null}
      sideTag={adminMode ? 'Admin Control' : 'Member Access'}
      sideHeadline={
        adminMode
          ? 'Manage every plan, review & delivery cleanly.'
          : 'Your daily nourishment, right where you left it.'
      }
      sideCopy={
        adminMode
          ? 'Approve payments, update live delivery schedules, adjust product pricing, and monitor audit logs securely.'
          : 'Sign in to check your active cycle calendar, review receipts, and follow realtime delivery updates.'
      }
      footer={
        adminMode ? (
          <Link to="/login" className="font-semibold text-forest hover:underline dark:text-accent">
            ← Customer sign in
          </Link>
        ) : (
          <p>
            New to Healthy Bites?{' '}
            <Link to="/register" className="font-semibold text-forest hover:underline dark:text-accent">
              Create account
            </Link>
          </p>
        )
      }
    >
      <PageMeta title={adminMode ? 'Admin Login' : 'Sign In'} />

      {!adminMode && (
        <>
          <SocialAuthButtons onSocialClick={handleOAuth} />
          <div className="my-4 flex items-center gap-3 text-[11px] font-medium text-ink-muted">
            <span className="h-px flex-1 bg-border-strong" />
            <span>or continue with email</span>
            <span className="h-px flex-1 bg-border-strong" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
        {formError && (
          <motion.div
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            role="alert"
            className="rounded-2xl border border-[#B84739]/35 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger-ink)]"
          >
            {formError}
          </motion.div>
        )}

        <AuthField
          label="Email address"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-forest hover:underline dark:text-accent"
          >
            Forgot password?
          </Link>
        </div>

        <MorphSubmitButton
          state={submitState}
          idleLabel={
            <>
              <span>{adminMode ? 'Enter Control Centre' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          }
          loadingLabel="Signing in…"
          successLabel="Signed in"
        />
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { signUp, isConfigured } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const [submitState, setSubmitState] = useState('idle');

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptedTerms: false,
    },
  });

  const watchedPassword = watch('password');

  const handleOAuth = async (provider) => {
    if (!isConfigured || !supabase) {
      toast.info(
        'Setup pending',
        `Configure Supabase and enable ${provider} OAuth in the dashboard first.`
      );
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/app` },
    });
    if (error) toast.error('Sign up failed', toUserFriendlyError(error));
  };

  const onSubmit = async (values) => {
    setFormError('');
    if (!isConfigured) {
      setFormError('Connect Supabase credentials in .env.local to create live accounts.');
      return;
    }
    setSubmitState('loading');
    try {
      await signUp(values);
      setSubmitState('success');
      toast.success('Account created', 'Check your inbox to verify your email.');
      window.setTimeout(
        () => navigate('/verify-email', { state: { email: values.email }, replace: true }),
        480
      );
    } catch (err) {
      setSubmitState('idle');
      setFormError(toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Build your custom 26-day meal & juice plan in under a minute."
      sideHeadline="Fresh mornings start here."
      sideCopy="Chef-prepped chicken bowls, cold-pressed juices & orchard fruit boxes—delivered on your 26-day cycle."
      sideMeta="Subscription plans  •  26-day cycle"
      footer={
        <p>
          Already a member?{' '}
          <Link
            to="/login"
            className="font-bold text-[#FF521B] transition-colors hover:text-[#05261A] dark:hover:text-white"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <PageMeta title="Create Account" />

      <SocialAuthButtons onSocialClick={handleOAuth} />

      <div className="my-2.5 flex items-center gap-3 text-xs font-medium text-[#05261A]/45 dark:text-white/45">
        <span className="h-px flex-1 bg-[#05261A]/10 dark:bg-white/10" />
        <span>or continue with email</span>
        <span className="h-px flex-1 bg-[#05261A]/10 dark:bg-white/10" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-2">
        {formError && (
          <motion.div
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            role="alert"
            className="rounded-lg bg-[#FFF1F4] px-3 py-1.5 text-xs font-medium text-[#BE1843] ring-1 ring-[#FF3B66]/20"
          >
            {formError}
          </motion.div>
        )}

        <AuthField
          label="Full name"
          autoComplete="name"
          required
          placeholder="Your full name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
          <AuthField
            label="Email address"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <AuthField
            label="Phone number"
            type="tel"
            autoComplete="tel"
            required
            placeholder="10-digit mobile"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>

        <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
          <PasswordField
            label="Password"
            autoComplete="new-password"
            required
            placeholder="Min 8 chars"
            value={watchedPassword}
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            required
            placeholder="Repeat password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        {watchedPassword && <PasswordStrengthBarOnly value={watchedPassword} />}

        <div className="mt-2.5 mb-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs leading-snug text-[#05261A]/70 dark:text-white/70">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 rounded border-black/20 accent-[#FF521B]"
              {...register('acceptedTerms')}
            />
            <span>
              I accept the{' '}
              <Link to="/terms" className="font-semibold text-[#05261A] underline dark:text-white">
                Terms
              </Link>{' '}
              &amp;{' '}
              <Link to="/privacy" className="font-semibold text-[#05261A] underline dark:text-white">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.acceptedTerms && (
            <p role="alert" className="mt-1 text-[11px] font-medium text-[#BE1843] dark:text-[#ffb5ab]">
              {errors.acceptedTerms.message}
            </p>
          )}
        </div>

        <MorphSubmitButton
          state={submitState}
          idleLabel={
            <>
              <span>Create Account</span>
              <ArrowRight
                className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </>
          }
          loadingLabel="Creating account…"
          successLabel="Account created"
        />
      </form>
    </AuthShell>
  );
}

function PasswordStrengthBarOnly({ value }) {
  const checks = [
    value.length >= 8,
    /[A-Z]/.test(value) && /[a-z]/.test(value),
    /[0-9]/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ];
  const score = checks.filter(Boolean).length;
  const label = ['Weak', 'Fair', 'Good', 'Strong'][Math.max(0, score - 1)];

  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1.5 overflow-hidden rounded-full bg-surface-tint">
            <motion.div
              initial={false}
              animate={{ scaleX: i < score ? 1 : 0 }}
              transition={MOTION_PHYSICS.spring}
              style={{ transformOrigin: '0% 50%' }}
              className={cn(
                'h-full w-full rounded-full',
                score <= 1 && 'bg-peach',
                score === 2 && 'bg-secondary',
                score >= 3 && 'bg-brand'
              )}
            />
          </div>
        ))}
      </div>
      <span className="min-w-[44px] text-right text-[11px] font-semibold text-ink-muted tabular-nums">
        {label}
      </span>
    </div>
  );
}

export function VerifyEmailPage() {
  const { user, isEmailVerified, resendVerificationEmail, isConfigured } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState(location.state?.email || user?.email || '');
  const [sending, setSending] = useState(false);

  const handleResend = async () => {
    if (!email) {
      toast.error('Enter your email address first.');
      return;
    }
    if (!isConfigured) {
      toast.info('Setup required', 'Connect Supabase + email SMTP to send verification links.');
      return;
    }
    setSending(true);
    try {
      await resendVerificationEmail(email);
      toast.success('Verification sent', `Check ${email} (and spam folder).`);
    } catch (err) {
      toast.error('Could not resend email', toUserFriendlyError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      title={isEmailVerified ? 'Email verified' : 'Check your inbox'}
      subtitle={
        isEmailVerified
          ? 'Your account is confirmed and ready to explore plans.'
          : 'Click the secure verification link we sent to your email.'
      }
      sideTag="Account Security"
      footer={
        <Link to="/login" className="font-semibold text-forest hover:underline dark:text-accent">
          ← Back to sign in
        </Link>
      }
    >
      <PageMeta title="Verify Email" />
      {isEmailVerified ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-accent text-accent-ink">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <Link to="/plans" className="block">
            <MagneticCta>Explore plans</MagneticCta>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-tint p-3.5 text-xs leading-relaxed text-ink-secondary">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-accent" />
            <p>Didn&apos;t receive the link? Enter your email and resend below.</p>
          </div>
          <AuthField
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <MagneticCta loading={sending} onClick={handleResend}>
            {sending ? 'Sending…' : 'Resend verification link'}
          </MagneticCta>
        </div>
      )}
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset, isConfigured } = useAuth();
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const [submitState, setSubmitState] = useState('idle');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async ({ email }) => {
    if (!isConfigured) {
      toast.info('Setup required', 'Connect Supabase + email SMTP to send recovery links.');
      return;
    }
    setSubmitState('loading');
    try {
      await requestPasswordReset(email);
      setSubmitState('success');
      setSent(true);
      toast.success('Recovery link requested', 'Check your inbox if an account matches.');
    } catch (err) {
      setSubmitState('idle');
      toast.error('Request failed', toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title="Reset password"
      subtitle="Enter your email address and we will send a secure recovery link."
      sideTag="Recovery"
      footer={
        <Link to="/login" className="font-semibold text-forest hover:underline dark:text-accent">
          ← Back to sign in
        </Link>
      }
    >
      <PageMeta title="Forgot Password" />
      {sent ? (
        <div className="space-y-4 text-center">
          <div className="py-2">
            <AnimatedBrandIntro size={64} showWordmark={false} />
          </div>
          <p className="text-sm text-ink-secondary">
            If an account matches that email, a recovery link is on its way.
          </p>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setSubmitState('idle');
            }}
            className="inline-flex h-10 items-center justify-center rounded-full border border-border-strong px-5 text-xs font-semibold text-ink hover:bg-surface-tint cursor-pointer"
          >
            Try another email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <AuthField
            label="Email address"
            type="email"
            required
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <MorphSubmitButton
            state={submitState}
            idleLabel="Send recovery link"
            loadingLabel="Sending…"
            successLabel="Sent"
          />
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { updatePassword, isConfigured } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [submitState, setSubmitState] = useState('idle');

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(resetPasswordSchema) });

  const watched = watch('password');

  const onSubmit = async ({ password }) => {
    if (!isConfigured) return;
    setSubmitState('loading');
    try {
      await updatePassword(password);
      setSubmitState('success');
      toast.success('Password updated', 'Sign in anytime with your new password.');
      window.setTimeout(() => navigate('/app', { replace: true }), 450);
    } catch (err) {
      setSubmitState('idle');
      toast.error('Could not update password', toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password to keep your account protected."
      sideTag="Account Security"
    >
      <PageMeta title="Reset Password" />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3.5">
        <PasswordField
          label="New password"
          required
          value={watched}
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Confirm new password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        {watched && <PasswordStrengthBarOnly value={watched} />}
        <MorphSubmitButton
          state={submitState}
          idleLabel="Update password"
          loadingLabel="Updating…"
          successLabel="Updated"
        />
      </form>
    </AuthShell>
  );
}
