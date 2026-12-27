import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { AnimatedBrandIntro, MagneticCta } from './FlagshipMotion';
import { FeaturePreviewCard } from './FeaturePreviewCards';
import { MOTION_PHYSICS, ONBOARDING_CONFIG } from './onboardingConfig';
import { cn } from '@/lib/cn';

/**
 * Mode A: Edge-to-edge 100dvh Native Mobile App Onboarding Flow (< 768px).
 * Includes:
 * - Animated SVG stroke-draw logo intro (0.8s) -> Welcome screen
 * - 4-page swipeable feature walkthrough with parallax drag, Arrow-key support,
 *   persistent Skip button, morphing pill indicator, and Next -> Get Started morph
 * - Seamlessly hands off to the mobile auth form (children)
 */
export function MobileOnboardingFlow({
  defaultStage = 'intro', // 'intro' | 'walkthrough' | 'auth'
  onCompleteToAuth,
  children,
}) {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState(defaultStage);
  const [slideIdx, setSlideIdx] = useState(0);
  const [direction, setDirection] = useState(1);

  const features = ONBOARDING_CONFIG.features;
  const isLastSlide = slideIdx === features.length - 1;
  const current = features[slideIdx];

  // Auto-settle Logo Intro after 1.15s into Welcome buttons (no stuck splash)
  const [introSettled, setIntroSettled] = useState(defaultStage !== 'intro');
  useEffect(() => {
    if (stage !== 'intro') return undefined;
    const t = window.setTimeout(() => setIntroSettled(true), prefersReduced ? 200 : 1050);
    return () => window.clearTimeout(t);
  }, [stage, prefersReduced]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape to skip)
  useEffect(() => {
    if (stage !== 'walkthrough') return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') {
        if (slideIdx < features.length - 1) {
          setDirection(1);
          setSlideIdx((i) => i + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (slideIdx > 0) {
          setDirection(-1);
          setSlideIdx((i) => i - 1);
        }
      } else if (e.key === 'Escape') {
        setStage('auth');
        onCompleteToAuth?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, slideIdx, features.length, onCompleteToAuth]);

  const goNext = () => {
    if (isLastSlide) {
      setStage('auth');
      onCompleteToAuth?.();
      return;
    }
    setDirection(1);
    setSlideIdx((i) => i + 1);
  };

  const handleDragEnd = (_event, info) => {
    if (info.offset.x < -55 || info.velocity.x < -400) {
      if (!isLastSlide) {
        setDirection(1);
        setSlideIdx((i) => i + 1);
      }
    } else if (info.offset.x > 55 || info.velocity.x > 400) {
      if (slideIdx > 0) {
        setDirection(-1);
        setSlideIdx((i) => i - 1);
      }
    }
  };

  if (stage === 'auth') {
    return (
      <div className="flex min-h-dvh flex-col bg-bg text-ink hb-safe-top hb-safe-bottom">
        {children}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-bg px-5 py-5 text-ink hb-safe-top hb-safe-bottom">
      {/* Subtle radial ambient glow using existing tokens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/28 blur-3xl dark:bg-accent/14"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -bottom-24 h-72 w-72 rounded-full bg-secondary/24 blur-3xl dark:bg-secondary/12"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between">
        <ThemeToggle className="h-9 w-9" />
        {stage === 'walkthrough' && (
          <button
            type="button"
            onClick={() => {
              setStage('auth');
              onCompleteToAuth?.();
            }}
            className="rounded-full border border-border-strong bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-secondary backdrop-blur-sm transition hover:text-ink cursor-pointer"
          >
            Skip
          </button>
        )}
      </div>

      {/* Stage 1: Animated Logo Intro & Welcome */}
      {stage === 'intro' && (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center py-8 text-center">
          <AnimatedBrandIntro size={88} showWordmark />

          <AnimatePresence>
            {introSettled && (
              <motion.div
                initial={{ opacity: 0, y: prefersReduced ? 0 : 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: MOTION_PHYSICS.ease }}
                className="mt-10 max-w-xs space-y-3"
              >
                <h1 className="font-display text-[1.85rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">
                  {ONBOARDING_CONFIG.brand.welcomeHeadline}
                </h1>
                <p className="text-sm leading-[1.55] text-ink-secondary">
                  {ONBOARDING_CONFIG.brand.welcomeSubcopy}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {stage === 'intro' && (
        <div className="relative z-10 space-y-2.5 pb-2">
          <AnimatePresence>
            {introSettled && (
              <motion.div
                initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.4, ease: MOTION_PHYSICS.ease }}
                className="space-y-2.5"
              >
                <MagneticCta onClick={() => setStage('walkthrough')}>
                  {ONBOARDING_CONFIG.brand.welcomeCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </MagneticCta>
                <button
                  type="button"
                  onClick={() => {
                    setStage('auth');
                    onCompleteToAuth?.();
                  }}
                  className="flex h-11 w-full items-center justify-center rounded-full border border-border-strong bg-surface/75 text-sm font-semibold text-ink transition hover:bg-surface-tint cursor-pointer"
                >
                  {ONBOARDING_CONFIG.brand.welcomeSecondary}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Stage 2: 4-Page Swipeable Feature Walkthrough */}
      {stage === 'walkthrough' && (
        <>
          <div className="relative z-10 my-auto flex flex-1 flex-col justify-center py-4">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={current.id}
                custom={direction}
                drag={prefersReduced ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={handleDragEnd}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: direction * 44, scale: 0.98 }
                }
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: direction * -44, scale: 0.98 }
                }
                transition={MOTION_PHYSICS.spring}
                className="space-y-6 select-none"
              >
                {/* Layered Feature Card on Forest Canvas */}
                <div className="hb-clay-forest rounded-[2rem] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-[0.16em] text-accent uppercase">
                      {current.eyebrow}
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#F3F5EA] tabular-nums">
                      {current.index} / 04
                    </span>
                  </div>
                  <FeaturePreviewCard featureId={current.id} />
                </div>

                {/* Crisp Editorial Copy */}
                <div className="space-y-2.5 px-1 text-center">
                  <h2 className="font-display text-2xl leading-[1.12] font-extrabold tracking-[-0.03em] text-ink">
                    {current.title}
                  </h2>
                  <p className="mx-auto max-w-xs text-sm leading-[1.55] text-ink-secondary">
                    {current.description}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Morphing Progress Indicator + Shared-Element Next -> Get Started */}
          <div className="relative z-10 space-y-5 pb-2">
            <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Onboarding steps">
              {features.map((f, idx) => {
                const active = idx === slideIdx;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Step ${idx + 1}: ${f.eyebrow}`}
                    onClick={() => {
                      setDirection(idx > slideIdx ? 1 : -1);
                      setSlideIdx(idx);
                    }}
                    className={cn(
                      'h-2 rounded-full transition-all duration-300 cursor-pointer',
                      active
                        ? 'w-8 bg-brand'
                        : 'w-2 bg-border-strong hover:bg-secondary'
                    )}
                  />
                );
              })}
            </div>

            <MagneticCta onClick={goNext}>
              <motion.span
                key={isLastSlide ? 'start' : 'next'}
                layoutId="hb-onboarding-cta-label"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.2, ease: MOTION_PHYSICS.ease }}
                className="inline-flex items-center gap-2"
              >
                {isLastSlide ? 'Get Started' : 'Next'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            </MagneticCta>
          </div>
        </>
      )}
    </div>
  );
}
