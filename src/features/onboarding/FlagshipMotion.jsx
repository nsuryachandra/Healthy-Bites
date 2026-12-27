import { forwardRef, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MOTION_PHYSICS, ONBOARDING_CONFIG } from './onboardingConfig';

/**
 * Animated SVG stroke-draw logo reveal (0.8s) with soft accent radial glow
 * pulse and staggered wordmark settlement. Reuses the exact brand silhouette
 * and existing palette tokens.
 */
export function AnimatedBrandIntro({ size = 84, showWordmark = true }) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Radial ambient glow tinted with existing accent token */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{
          opacity: prefersReduced ? 0.32 : [0, 0.55, 0.28],
          scale: prefersReduced ? 1 : [0.75, 1.18, 1],
        }}
        transition={{ duration: prefersReduced ? 0.3 : 1.1, ease: MOTION_PHYSICS.ease }}
        className="pointer-events-none absolute h-40 w-40 rounded-full bg-accent/50 blur-3xl dark:bg-accent/25"
      />

      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        width={size}
        height={size}
        role="img"
        aria-label={ONBOARDING_CONFIG.brand.name}
        className="relative z-10 drop-shadow-[0_14px_28px_rgba(35,75,55,0.28)]"
        initial={{ scale: prefersReduced ? 1 : 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={MOTION_PHYSICS.spring}
      >
        <motion.rect
          width="64"
          height="64"
          rx="18"
          className="fill-forest"
          stroke="rgba(215,237,138,0.28)"
          strokeWidth="1.2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, ease: MOTION_PHYSICS.ease }}
        />
        <motion.path
          d="M32 16C24.5 17 18.5 23.2 18.5 31C18.5 39.2 24.8 45.8 32 48.2C32 40 31.8 29 32 16Z"
          stroke="var(--accent)"
          strokeWidth="1.6"
          className="fill-accent"
          initial={prefersReduced ? { opacity: 1 } : { pathLength: 0, fillOpacity: 0 }}
          animate={{ pathLength: 1, fillOpacity: 1 }}
          transition={{
            pathLength: { duration: MOTION_PHYSICS.duration.logoDraw, ease: MOTION_PHYSICS.ease },
            fillOpacity: { delay: 0.45, duration: 0.35, ease: MOTION_PHYSICS.ease },
          }}
        />
        <motion.path
          d="M32 22C39.2 23 45.5 28.5 45.5 35.8C45.5 42.2 40.2 46.8 32 48.2C32.2 41.2 32.2 31.5 32 22Z"
          stroke="var(--secondary)"
          strokeWidth="1.4"
          className="fill-secondary"
          initial={prefersReduced ? { opacity: 1 } : { pathLength: 0, fillOpacity: 0 }}
          animate={{ pathLength: 1, fillOpacity: 1 }}
          transition={{
            pathLength: {
              duration: MOTION_PHYSICS.duration.logoDraw,
              delay: 0.12,
              ease: MOTION_PHYSICS.ease,
            },
            fillOpacity: { delay: 0.55, duration: 0.35, ease: MOTION_PHYSICS.ease },
          }}
        />
        <motion.path
          d="M32 13V22"
          stroke="var(--accent)"
          strokeWidth="2.8"
          strokeLinecap="round"
          initial={prefersReduced ? { opacity: 1 } : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, delay: 0.25, ease: MOTION_PHYSICS.ease }}
        />
        <motion.circle
          cx="38.5"
          cy="17.5"
          r="3"
          className="fill-peach"
          initial={prefersReduced ? { opacity: 1 } : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...MOTION_PHYSICS.spring, delay: 0.58 }}
        />
      </motion.svg>

      {showWordmark && (
        <motion.div
          initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.45, ease: MOTION_PHYSICS.ease }}
          className="relative z-10 mt-4 text-center"
        >
          <p className="font-display text-lg font-extrabold tracking-[0.18em] text-forest dark:text-ink">
            {ONBOARDING_CONFIG.brand.wordmark}
          </p>
          <p className="mt-1 text-[11px] font-medium tracking-[0.08em] text-ink-muted">
            by {ONBOARDING_CONFIG.brand.publisher}
          </p>
        </motion.div>
      )}
    </div>
  );
}

/**
 * Primary CTA with desktop magnetic hover pull, subtle border shimmer,
 * and tactile 0.97 scale press feedback.
 */
export const MagneticCta = forwardRef(function MagneticCta(
  { children, className, disabled = false, loading = false, type = 'button', onClick, ...props },
  ref
) {
  const wrapRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24 });
  const springY = useSpring(y, { stiffness: 320, damping: 24 });

  const handleMove = (e) => {
    if (prefersReduced || disabled || loading || !wrapRef.current) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * 0.14);
    y.set(dy * 0.18);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={wrapRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ x: springX, y: springY }}
      className={cn('relative inline-flex w-full', className?.includes('w-auto') && 'w-auto')}
    >
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        onClick={onClick}
        whileTap={disabled || loading ? undefined : { scale: 0.97 }}
        transition={MOTION_PHYSICS.spring}
        className={cn(
          'clay-btn-primary group relative inline-flex h-10 w-full items-center justify-center gap-2 overflow-hidden px-6 font-display text-sm cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF551A]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
          'disabled:cursor-not-allowed disabled:opacity-55',
          className
        )}
        {...props}
      >
        {/* Subtle animated border/sheen shimmer across CTA */}
        {!prefersReduced && !disabled && (
          <motion.span
            aria-hidden="true"
            initial={{ x: '-120%' }}
            animate={{ x: ['-120%', '220%'] }}
            transition={{
              duration: 3.4,
              repeat: Infinity,
              repeatDelay: 2.2,
              ease: MOTION_PHYSICS.ease,
            }}
            className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/22 to-transparent"
          />
        )}
        <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
      </motion.button>
    </motion.div>
  );
});

/**
 * Submit button that smoothly morphs between idle -> spinner -> checkmark.
 */
export function MorphSubmitButton({
  state = 'idle', // 'idle' | 'loading' | 'success'
  idleLabel,
  loadingLabel = 'Please wait…',
  successLabel = 'Done',
  className,
  disabled,
  ...props
}) {
  return (
    <MagneticCta
      type="submit"
      disabled={disabled || state !== 'idle'}
      className={cn(
        state === 'success' && 'bg-forest text-accent dark:bg-accent dark:text-accent-ink',
        className
      )}
      {...props}
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === 'loading' && (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={MOTION_PHYSICS.spring}
            className="inline-flex items-center gap-2"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </motion.span>
        )}
        {state === 'success' && (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={MOTION_PHYSICS.spring}
            className="inline-flex items-center gap-2"
          >
            <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
            <span>{successLabel}</span>
          </motion.span>
        )}
        {state === 'idle' && (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: MOTION_PHYSICS.ease }}
            className="inline-flex items-center gap-2"
          >
            {idleLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </MagneticCta>
  );
}

/**
 * Perfectly centered, hairline-crafted input with optional shake-on-error
 * and accent focus-ring expansion.
 */
export const AuthField = forwardRef(function AuthField(
  { label, error, id, required, type = 'text', className, trailing, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const errorId = `${fieldId}-err`;
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      animate={error && !prefersReduced ? { x: [0, -5, 5, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.34, ease: MOTION_PHYSICS.ease }}
      className={cn('space-y-1', className)}
    >
      <label htmlFor={fieldId} className="block text-xs font-semibold text-[#05261A] dark:text-white/90">
        {label}
        {required && (
          <span className="ml-0.5 text-[#FF521B]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div
        className={cn(
          'clay-input flex h-9 items-center px-3',
          error && 'border-[#FF4066]/70 ring-2 ring-[#FF4066]/20'
        )}
      >
        <input
          ref={ref}
          id={fieldId}
          type={type}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-full w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          {...props}
        />
        {trailing && <div className="ml-2 flex shrink-0 items-center">{trailing}</div>}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-[11px] font-medium text-[#9A3327] dark:text-[#ffb5ab]">
          {error}
        </p>
      )}
    </motion.div>
  );
});

/**
 * Live 4-segment animated password strength meter reusing existing tokens.
 */
export function StrengthMeter({ value = '' }) {
  if (!value) return null;
  const checks = [
    value.length >= 8,
    /[A-Z]/.test(value) && /[a-z]/.test(value),
    /[0-9]/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ];
  const score = checks.filter(Boolean).length;
  const label = ['Too short', 'Fair', 'Good', 'Strong'][Math.max(0, score - 1)];

  return (
    <div className="flex items-center gap-3 pt-1" aria-live="polite">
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
      <span className="min-w-[58px] text-right text-[11px] font-semibold text-ink-muted tabular-nums">
        {label}
      </span>
    </div>
  );
}

/**
 * Password field with vertically-centered eye toggle (zero pixel offset bugs).
 */
export const PasswordField = forwardRef(function PasswordField(
  { label, error, value, showStrength = false, ...props },
  ref
) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <AuthField
        ref={ref}
        label={label}
        type={visible ? 'text' : 'password'}
        error={error}
        value={value}
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface-tint hover:text-ink cursor-pointer"
          >
            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        }
        {...props}
      />
      {showStrength && <StrengthMeter value={value} />}
    </div>
  );
});

/**
 * Subtle social sign-in buttons (Google & Apple) matching existing tokens.
 */
export function SocialAuthButtons({ onSocialClick, disabled = false }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <motion.button
        type="button"
        disabled={disabled}
        whileTap={{ scale: 0.96 }}
        onClick={() => onSocialClick?.('google')}
        className="clay-btn-secondary flex h-9 items-center justify-center gap-2 bg-white text-xs font-semibold text-[#062C1E] cursor-pointer disabled:opacity-55 dark:bg-[#103828] dark:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        <span>Google</span>
      </motion.button>

      <motion.button
        type="button"
        disabled={disabled}
        whileTap={{ scale: 0.96 }}
        onClick={() => onSocialClick?.('apple')}
        className="clay-btn-secondary flex h-9 items-center justify-center gap-2 bg-white text-xs font-semibold text-[#062C1E] cursor-pointer disabled:opacity-55 dark:bg-[#103828] dark:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
        </svg>
        <span>Apple</span>
      </motion.button>
    </div>
  );
}
