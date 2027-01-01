import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

// In-memory flag: plays once per app open/refresh, NEVER replays when switching pages inside the app.
let hasPlayedIntro = false;

const SILK_EASE = [0.16, 1, 0.3, 1];
const CURTAIN_EASE = [0.78, 0, 0.16, 1];

/**
 * Cinema-grade mobile launch intro (< 768px only):
 * Precision botanical emblem draw + light-sweep sheen + masked wordmark tracking reveal
 * + automatic curved curtain slide-UP. Zero cartoon bounce, zero click required.
 */
export function MobileAppIntro({ enabled = true }) {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(() => {
    if (!enabled) return false;
    if (typeof window === 'undefined' || window.innerWidth >= 768) return false;
    // Play strictly when opening the app root `/`, never when opening subpages directly.
    if (window.location.pathname !== '/') return false;
    return !hasPlayedIntro;
  });

  const dismiss = useCallback(() => {
    hasPlayedIntro = true;
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = window.setTimeout(dismiss, prefersReduced ? 650 : 2200);
    return () => window.clearTimeout(timer);
  }, [visible, dismiss, prefersReduced]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="hb-mobile-intro"
          role="dialog"
          aria-label="Healthy Bites"
          onClick={dismiss}
          initial={{ y: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
          exit={
            prefersReduced
              ? { opacity: 0 }
              : { y: '-102%', borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }
          }
          transition={{ duration: 0.68, ease: CURTAIN_EASE }}
          className="fixed inset-0 z-[100] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_85%_60%_at_50%_42%,#0A3826_0%,#051F15_55%,#02100B_100%)] px-8 text-center md:hidden hb-safe-top hb-safe-bottom will-change-transform"
        >
          {/* Ambient radial aura */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={prefersReduced ? { opacity: 0.3 } : { opacity: [0, 0.35, 0.2], scale: [0.7, 1.15, 1.05] }}
            transition={{ duration: 1.8, ease: SILK_EASE }}
            className="pointer-events-none absolute h-[340px] w-[340px] rounded-full bg-[#00A859]/25 blur-[90px]"
          />

          {/* Subtle expanding concentric architectural ring */}
          {!prefersReduced && (
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1.55, opacity: [0, 0.22, 0] }}
              transition={{ duration: 1.9, delay: 0.25, ease: SILK_EASE }}
              className="pointer-events-none absolute h-44 w-44 rounded-full border border-[#A8C49A]/40"
            />
          )}

          {/* Center Composition */}
          <div className="relative z-10 flex flex-col items-center">
            {/* Precision Drawn Emblem with Light Sheen */}
            <div className="relative flex h-[96px] w-[96px] items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 96 96"
                fill="none"
                role="img"
                aria-label="Healthy Bites emblem"
                className="h-full w-full"
              >
                <defs>
                  <linearGradient id="hb-intro-ring" x1="0" y1="0" x2="96" y2="96" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#A8C49A" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#F4FAF6" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#FF551A" stopOpacity="0.85" />
                  </linearGradient>
                  <linearGradient id="hb-intro-leaf-l" x1="48" y1="24" x2="26" y2="70" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#00854A" />
                  </linearGradient>
                  <linearGradient id="hb-intro-leaf-r" x1="48" y1="34" x2="70" y2="70" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFE066" />
                    <stop offset="100%" stopColor="#E5A800" />
                  </linearGradient>
                </defs>

                {/* Subtle glass base disc */}
                <motion.circle
                  cx="48"
                  cy="48"
                  r="43"
                  fill="rgba(255,255,255,0.035)"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.55, ease: SILK_EASE }}
                />

                {/* Outer precision hairline ring draw */}
                <motion.circle
                  cx="48"
                  cy="48"
                  r="43"
                  stroke="url(#hb-intro-ring)"
                  strokeWidth="1.5"
                  initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0, rotate: -90 }}
                  animate={{ pathLength: 1, rotate: 0 }}
                  transition={{ duration: 0.9, ease: SILK_EASE }}
                  style={{ transformOrigin: '48px 48px' }}
                />

                {/* Left botanical leaf — crisp silhouette reveal */}
                <motion.path
                  d="M48 25C35.5 26.8 27 36.8 27 48.5C27 60.2 36 69.5 48 72C48 58 48 42 48 25Z"
                  fill="url(#hb-intro-leaf-l)"
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scaleY: 0.6, y: 6 }}
                  animate={{ opacity: 1, scaleY: 1, y: 0 }}
                  transition={{ duration: 0.62, delay: 0.22, ease: SILK_EASE }}
                  style={{ transformOrigin: '48px 72px' }}
                />

                {/* Right golden leaf — staggered reveal */}
                <motion.path
                  d="M48 35C59 36.5 69 44.5 69 54.5C69 63.2 60.2 70 48 72C48 61 48 48 48 35Z"
                  fill="url(#hb-intro-leaf-r)"
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scaleY: 0.6, y: 6 }}
                  animate={{ opacity: 1, scaleY: 1, y: 0 }}
                  transition={{ duration: 0.62, delay: 0.34, ease: SILK_EASE }}
                  style={{ transformOrigin: '48px 72px' }}
                />

                {/* Minimal Citrus accent dot */}
                <motion.circle
                  cx="59.5"
                  cy="27"
                  r="4.5"
                  fill="#FF551A"
                  initial={prefersReduced ? { opacity: 1 } : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.42, delay: 0.62, ease: SILK_EASE }}
                  style={{ transformOrigin: '59.5px 27px' }}
                />
              </svg>

              {/* Diagonal luxury light sheen sweep */}
              {!prefersReduced && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                  <motion.div
                    initial={{ x: '-140%' }}
                    animate={{ x: '240%' }}
                    transition={{ duration: 0.85, delay: 0.78, ease: [0.25, 0.1, 0.25, 1] }}
                    className="h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/22 to-transparent"
                  />
                </div>
              )}
            </div>

            {/* Monumental Masked Wordmark with Smooth Tracking Settle */}
            <div className="mt-7 overflow-hidden py-1">
              <motion.h1
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { y: '108%', letterSpacing: '0.16em', opacity: 0 }
                }
                animate={{ y: 0, letterSpacing: '-0.035em', opacity: 1 }}
                transition={{ duration: 0.75, delay: 0.48, ease: SILK_EASE }}
                className="inline-flex items-baseline font-display text-[2.3rem] leading-none font-extrabold text-[#F4FAF6] uppercase"
              >
                <span>Healthy</span>
                <span className="ml-2 font-light tracking-[-0.02em] text-[#D9EAE0]">Bites</span>
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, delay: 0.92, ease: SILK_EASE }}
                  className="ml-1 inline-block h-[10px] w-[10px] rounded-full bg-[#FF551A] shadow-[0_0_14px_rgba(255,85,26,0.75)]"
                />
              </motion.h1>
            </div>

            {/* Center hairline divider expanding outward */}
            <motion.div
              aria-hidden="true"
              initial={prefersReduced ? { opacity: 0 } : { scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.78, ease: SILK_EASE }}
              style={{ transformOrigin: '50% 50%' }}
              className="mt-4 h-px w-28 bg-gradient-to-r from-transparent via-[#A8C49A]/55 to-transparent"
            />

            {/* Crisp Editorial Tagline */}
            <div className="mt-3.5 overflow-hidden">
              <motion.p
                initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.55, delay: 0.92, ease: SILK_EASE }}
                className="font-display text-[10.5px] font-semibold tracking-[0.3em] text-[#A8C49A]/75 uppercase"
              >
                26-Day Fresh Plans
              </motion.p>
            </div>
          </div>

          {/* Quiet Publisher Credit */}
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.55, delay: 1.05 }}
            className="absolute bottom-8 font-display text-[9.5px] font-semibold tracking-[0.26em] text-white/30 uppercase"
          >
            by AiRus Solutions
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
