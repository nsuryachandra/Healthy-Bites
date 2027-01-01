import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  MailCheck,
  ShieldCheck,
  User,
} from 'lucide-react';
import heroJuiceImg from '@/assets/images/fresh-juice.jpg';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { PageMeta } from '@/components/ui/PageMeta';
import { useToast } from '@/components/shared/ToastProvider';
import { useAuth } from '@/features/auth/AuthContext';
import { getApiUrl } from '@/services/apiService';
import { fetchUserRoles } from '@/services/profileService';
import { fetchMyRiderProfile } from '@/services/riderService';
import { toUserFriendlyError } from '@/lib/supabase';
import { canAccessAdmin, canAccessRider } from '@/utils/permissions';
import { cn } from '@/lib/cn';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/utils/validation';
import { MOTION_PHYSICS } from '@/features/onboarding/onboardingConfig';
import {
  AnimatedBrandIntro,
  AuthField,
  MagneticCta,
  MorphSubmitButton,
  PasswordField,
} from '@/features/onboarding/FlagshipMotion';
import { MobileOnboardingFlow } from '@/features/onboarding/MobileOnboardingFlow';

const LOGIN_ROLE_OPTIONS = [
  { key: 'user', label: 'User', icon: User },
  { key: 'rider', label: 'Rider', icon: Bike },
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
];

// Admin CANNOT sign up publicly — only User & Rider can register.
const REGISTER_ROLE_OPTIONS = [
  { key: 'user', label: 'User', icon: User },
  { key: 'rider', label: 'Rider', icon: Bike },
];

const ROLE_CONTENT = {
  user: {
    loginTitle: 'Welcome back',
    loginSubtitle: 'Sign in to view your 26-day plans, calendar & live deliveries.',
    registerTitle: 'Create your account',
    registerSubtitle: 'Build your custom 26-day meal & juice plan in under a minute.',
    sideHeadline: 'Fresh mornings start here.',
    sideCopy:
      'Chef-prepped chicken bowls, cold-pressed juices & orchard fruit boxes—delivered on your 26-day cycle.',
    sideMeta: 'Subscription plans  •  26-day cycle',
    badge: null,
  },
  rider: {
    loginTitle: 'Rider sign in',
    loginSubtitle: 'Access assigned deliveries, live route sharing & OTP handover.',
    registerTitle: 'Rider sign up',
    registerSubtitle: 'Register as a rider — your account starts Pending until admin approval.',
    sideHeadline: 'Deliver fresh, right on time.',
    sideCopy:
      'View deliveries manually assigned by admin, share foreground delivery progress, and complete handovers with customer OTP.',
    sideMeta: 'Rider portal  •  Admin approval required',
    badge: 'Rider Portal',
  },
  admin: {
    loginTitle: 'Admin sign in',
    loginSubtitle: 'Manage payments, subscriptions, meals, riders & service zones.',
    sideHeadline: 'Run Healthy Bites cleanly.',
    sideCopy:
      'Verify UPI payments, approve riders, assign deliveries, monitor live routes, and review full audit logs.',
    sideMeta: 'Operations control  •  Login only',
    badge: 'Admin Portal',
  },
};

function RoleSwitcher({ options, role, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Account role"
      className={cn(
        'mb-3 grid gap-1.5 rounded-2xl bg-[#EFF7F2] p-1.5 shadow-[inset_2px_2px_5px_rgba(6,44,30,0.08),inset_-2px_-2px_5px_rgba(255,255,255,0.9)] dark:bg-[#0c2d20]',
        options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
      )}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = role === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.key)}
            className={cn(
              'flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl font-display text-xs font-bold transition-all',
              active
                ? 'bg-gradient-to-b from-[#FF6B35] to-[#F24B16] text-white shadow-[0_6px_14px_-4px_rgba(242,75,22,0.5),inset_0_1px_2px_rgba(255,255,255,0.45)]'
                : 'text-[#3F5C50] hover:text-[#062C1E] dark:text-[#bdd8c9] dark:hover:text-white'
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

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
      <div className="relative flex min-h-dvh flex-col items-center justify-center px-1 pt-16 pb-10 lg:col-span-6 lg:h-full lg:min-h-0 lg:px-0 lg:py-0">
        <div className="absolute inset-x-1 top-3 z-10 flex items-center justify-between lg:inset-x-0 lg:top-0">
          <Link
            to="/"
            className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <ThemeToggle className="h-9 w-9" />
        </div>

        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="clay-card mx-auto w-full max-w-[430px] p-5 sm:p-6"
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
            <p className="mb-3 text-sm leading-snug text-[#3F5C50] dark:text-[#bdd8c9]">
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

export function LoginPage({ adminMode = false, initialRole = null }) {
  const resolvedInitial = initialRole || (adminMode ? 'admin' : 'user');
  const [role, setRole] = useState(resolvedInitial);
  const { signIn, signOut, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const [pendingNotice, setPendingNotice] = useState('');
  const [submitState, setSubmitState] = useState('idle');

  const meta = ROLE_CONTENT[role] || ROLE_CONTENT.user;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setFormError('');
    setPendingNotice('');
    if (!isConfigured) {
      setFormError('Connect Supabase credentials in .env to enable live sign in.');
      return;
    }
    setSubmitState('loading');
    try {
      const signedIn = await signIn(values);
      const userId = signedIn?.user?.id;
      const userRoles = userId ? await fetchUserRoles(userId, { throwOnError: true }) : [];

      if (role === 'admin' && !canAccessAdmin(userRoles)) {
        await signOut();
        setSubmitState('idle');
        setFormError('This account does not have Admin access.');
        return;
      }

      if (role === 'rider' && !canAccessRider(userRoles)) {
        const riderRow = userId ? await fetchMyRiderProfile(userId).catch(() => null) : null;
        await signOut();
        setSubmitState('idle');
        if (riderRow?.approval_status === 'PENDING') {
          setPendingNotice(
            'Your rider account status is Pending. Once the Healthy Bites admin approves you, you can sign in to the Rider Portal.'
          );
          return;
        }
        if (riderRow?.approval_status === 'REJECTED') {
          setFormError(
            riderRow.review_note
              ? `Your rider application was not approved: ${riderRow.review_note}`
              : 'Your rider application was not approved.'
          );
          return;
        }
        setFormError('No approved rider account found for this email. Sign up as a Rider first.');
        return;
      }

      setSubmitState('success');
      // Admins always land in the Admin Control Centre, regardless of which login tab was active.
      const isActuallyAdmin = canAccessAdmin(userRoles);
      toast.success(
        'Welcome back',
        isActuallyAdmin
          ? 'Signed in to Admin Control Centre.'
          : `Signed in as ${meta.badge || 'Member'}.`
      );
      const defaultTarget = isActuallyAdmin ? '/admin' : role === 'rider' ? '/rider' : '/app';
      const next =
        isActuallyAdmin && location.state?.from?.startsWith('/app')
          ? '/admin'
          : location.state?.from || defaultTarget;
      window.setTimeout(() => navigate(next, { replace: true }), 420);
    } catch (err) {
      setSubmitState('idle');
      setFormError(toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title={meta.loginTitle}
      subtitle={meta.loginSubtitle}
      badge={meta.badge}
      sideHeadline={meta.sideHeadline}
      sideCopy={meta.sideCopy}
      sideMeta={meta.sideMeta}
      footer={
        role === 'admin' ? (
          <p className="text-ink-muted">
            Admin accounts cannot sign up publicly — login only.
          </p>
        ) : (
          <p>
            New to Healthy Bites?{' '}
            <Link
              to="/register"
              state={{ initialRole: role }}
              className="font-bold text-[#FF521B] transition-colors hover:text-[#05261A] dark:hover:text-white"
            >
              {role === 'rider' ? 'Sign up as Rider' : 'Create account'}
            </Link>
          </p>
        )
      }
    >
      <PageMeta title={meta.loginTitle} />

      <RoleSwitcher
        options={LOGIN_ROLE_OPTIONS}
        role={role}
        onChange={(nextRole) => {
          setRole(nextRole);
          setFormError('');
          setPendingNotice('');
        }}
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
        {pendingNotice && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-[#FFC700]/60 bg-[#FFF8DC] px-3.5 py-2.5 text-xs font-medium text-[#6B4400]"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B87A14]" aria-hidden="true" />
            <span>{pendingNotice}</span>
          </motion.div>
        )}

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

        <div className="flex justify-end text-xs">
          <Link
            to="/forgot-password"
            className="font-semibold text-forest hover:underline dark:text-accent"
          >
            Forgot password?
          </Link>
        </div>

        <MorphSubmitButton
          state={submitState}
          idleLabel={
            <>
              <span>
                {role === 'admin'
                  ? 'Enter Admin Portal'
                  : role === 'rider'
                    ? 'Enter Rider Portal'
                    : 'Sign in'}
              </span>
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
  const location = useLocation();
  // Admin signup is disabled — clamp any unknown state to 'user'.
  const initial = location.state?.initialRole === 'rider' ? 'rider' : 'user';
  const [role, setRole] = useState(initial);
  const { isConfigured } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const [submitState, setSubmitState] = useState('idle');

  const meta = ROLE_CONTENT[role];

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

  const onSubmit = async (values) => {
    setFormError('');
    if (!isConfigured) {
      setFormError('Connect Supabase credentials in .env to create live accounts.');
      return;
    }

    setSubmitState('loading');
    try {
      const cleanEmail = values.email.trim().toLowerCase();
      const signupRole = role === 'rider' ? 'rider' : 'customer';

      const res = await fetch(getApiUrl('/api/auth/register-with-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: values.fullName.trim(),
          email: cleanEmail,
          phone: values.phone.trim(),
          password: values.password,
          signupRole,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || 'Could not send OTP right now. Check backend server logs.');
      }

      try {
        sessionStorage.setItem(
          'hb_pending_otp',
          JSON.stringify({ email: cleanEmail, riderPending: role === 'rider' })
        );
      } catch {
        // Ignore storage errors
      }

      setSubmitState('success');
      toast.success(
        'OTP sent to your email',
        `Enter the 6-digit code sent to ${cleanEmail} to activate your account.`
      );
      window.setTimeout(
        () =>
          navigate('/verify-email', {
            // Password kept strictly in ephemeral router state (never localStorage/sessionStorage)
            // so we can auto sign-in straight to dashboard immediately after OTP matches.
            state: {
              email: cleanEmail,
              riderPending: role === 'rider',
              autoPassword: values.password,
            },
            replace: true,
          }),
        380
      );
    } catch (err) {
      setSubmitState('idle');
      setFormError(toUserFriendlyError(err));
    }
  };

  return (
    <AuthShell
      title={meta.registerTitle}
      subtitle={meta.registerSubtitle}
      badge={meta.badge}
      sideHeadline={meta.sideHeadline}
      sideCopy={meta.sideCopy}
      sideMeta={meta.sideMeta}
      footer={
        <p>
          Already a member?{' '}
          <Link
            to={role === 'rider' ? '/rider/login' : '/login'}
            className="font-bold text-[#FF521B] transition-colors hover:text-[#05261A] dark:hover:text-white"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <PageMeta title={meta.registerTitle} />

      <RoleSwitcher
        options={REGISTER_ROLE_OPTIONS}
        role={role}
        onChange={(nextRole) => {
          setRole(nextRole);
          setFormError('');
        }}
      />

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

        {role === 'rider' && (
          <div className="flex items-start gap-2 rounded-2xl bg-[#FFF8DC] px-3 py-2 text-[11px] leading-snug text-[#6B4400] dark:bg-[#FFC700]/15 dark:text-[#ffe082]">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              No code needed. Your rider status stays <strong>Pending</strong> until the admin approves your account.
            </span>
          </div>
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

        <div className="mt-2 mb-2">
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
              <span>{role === 'rider' ? 'Apply as Rider' : 'Create Account'}</span>
              <ArrowRight
                className="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </>
          }
          loadingLabel="Creating account…"
          successLabel={role === 'rider' ? 'Submitted (Pending)' : 'Account created'}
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

function loadPendingOtpMeta() {
  try {
    const raw = sessionStorage.getItem('hb_pending_otp');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function VerifyEmailPage() {
  const { user, isEmailVerified, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const saved = loadPendingOtpMeta();

  // Strictly uneditable email from registration state or active session.
  const lockedEmail = String(location.state?.email || saved?.email || user?.email || '').trim().toLowerCase();
  const riderPending = Boolean(location.state?.riderPending ?? saved?.riderPending);
  const autoPassword = location.state?.autoPassword || '';

  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifiedDone, setVerifiedDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(lockedEmail ? 30 : 0);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setFormError('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!lockedEmail) {
      setFormError('No pending email found. Please register again.');
      return;
    }
    if (cleanOtp.length !== 6) {
      setFormError('Enter the 6-digit OTP code from your email.');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch(getApiUrl('/api/auth/verify-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: lockedEmail, otp: cleanOtp }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || 'Could not verify OTP.');
      }
      try {
        sessionStorage.removeItem('hb_pending_otp');
      } catch {
        // Ignore storage errors
      }

      if (riderPending) {
        setVerifiedDone(true);
        toast.success('Email verified!', 'Your rider application is now Pending admin approval.');
        return;
      }

      // Auto sign-in straight to the customer dashboard (no returning to login!)
      if (autoPassword) {
        await signIn({ email: lockedEmail, password: autoPassword });
        toast.success('Welcome to Healthy Bites!', 'Your account is active.');
        navigate('/app', { replace: true });
        return;
      }

      setVerifiedDone(true);
      toast.success('Email verified!', 'Your account is active.');
    } catch (err) {
      setFormError(toUserFriendlyError(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (!lockedEmail || cooldown > 0) return;
    setFormError('');
    setSending(true);
    try {
      const res = await fetch(getApiUrl('/api/auth/send-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: lockedEmail }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body?.waitSeconds) setCooldown(Number(body.waitSeconds));
        throw new Error(body?.error || 'Could not resend OTP.');
      }
      setCooldown(Number(body?.cooldownSeconds || 30));
      toast.success('New OTP sent', `Check ${lockedEmail} for a fresh 6-digit code.`);
    } catch (err) {
      setFormError(toUserFriendlyError(err));
    } finally {
      setSending(false);
    }
  };

  const showSuccess = verifiedDone || (isEmailVerified && !riderPending);

  return (
    <AuthShell
      title={showSuccess ? 'Account verified' : 'Enter verification OTP'}
      subtitle={
        showSuccess
          ? riderPending
            ? 'Your email is confirmed. Your rider status is Pending admin approval.'
            : 'Your email is confirmed. Sign in to start your 26-day subscription.'
          : 'Enter the 6-digit code we sent via Brevo to verify your account.'
      }
      footer={
        <Link to={riderPending ? '/rider/login' : '/login'} className="font-semibold text-forest hover:underline dark:text-accent">
          ← Back to sign in
        </Link>
      }
    >
      <PageMeta title="Verify Email OTP" />
      {showSuccess ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-accent text-accent-ink">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          {riderPending && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#FFC700]/60 bg-[#FFF8DC] p-3.5 text-left text-xs leading-relaxed text-[#6B4400]">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B87A14]" />
              <p>
                <strong>Status: Pending approval.</strong> Once admin approves you in Admin → Riders, sign in under the <strong>Rider</strong> tab.
              </p>
            </div>
          )}
          <Link to={riderPending ? '/rider/login' : '/login'} className="block">
            <MagneticCta>Continue to Sign In</MagneticCta>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
          {riderPending && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#FFC700]/60 bg-[#FFF8DC] p-3 text-xs leading-relaxed text-[#6B4400]">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B87A14]" />
              <p>
                After OTP verification, your rider status stays <strong>Pending</strong> until admin approval.
              </p>
            </div>
          )}

          {/* Uneditable email display */}
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-[#3F5C50] dark:text-[#bdd8c9]">
              Email address
            </span>
            <div
              aria-readonly="true"
              className="flex h-10 items-center gap-2 rounded-2xl border border-border bg-[#EFF7F2] px-3.5 text-sm font-semibold text-[#062C1E] select-none dark:bg-[#0c2d20] dark:text-white"
            >
              <MailCheck className="h-4 w-4 shrink-0 text-[#00A859]" aria-hidden="true" />
              <span className="truncate">{lockedEmail || 'No pending email'}</span>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#B84739]/35 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger-ink)]"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="otp-code" className="block text-xs font-semibold text-[#062C1E] dark:text-white">
              6-digit OTP code
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="• • • • • •"
              className="clay-input h-12 w-full text-center font-mono text-2xl font-extrabold tracking-[0.45em]"
            />
          </div>

          <MagneticCta type="submit" loading={verifying} disabled={!lockedEmail || otp.length !== 6}>
            {verifying ? 'Verifying OTP…' : 'Verify OTP & Activate'}
          </MagneticCta>

          <button
            type="button"
            disabled={!lockedEmail || sending || cooldown > 0}
            onClick={handleResendOtp}
            className="w-full cursor-pointer text-center text-xs font-semibold text-[#3F5C50] transition hover:text-[#FF551A] disabled:cursor-not-allowed disabled:opacity-55 dark:text-[#bdd8c9]"
          >
            {sending
              ? 'Sending new OTP…'
              : cooldown > 0
                ? `Resend OTP in ${cooldown}s`
                : 'Resend 6-digit OTP'}
          </button>
        </form>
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
