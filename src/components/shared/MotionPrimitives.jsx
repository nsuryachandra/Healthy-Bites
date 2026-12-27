import { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import { cn } from '@/lib/cn';

/**
 * Razor-thin Citrus Lime reading progress bar attached to top edge.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="fixed top-0 right-0 left-0 z-[70] h-[2.5px] bg-gradient-to-r from-forest via-secondary to-accent"
    />
  );
}

/**
 * Linear / Stripe style mouse-tracked radial spotlight card.
 * Keeps editorial restraint while delivering silky interactive depth.
 */
export function SpotlightCard({ children, className, tone = 'dark' }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const glow = useMotionTemplate`radial-gradient(380px circle at ${mouseX}px ${mouseY}px, ${
    tone === 'dark' ? 'rgba(215, 237, 138, 0.14)' : 'rgba(35, 75, 55, 0.07)'
  }, transparent 70%)`;

  const handleMove = (e) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleLeave = () => {
    mouseX.set(-300);
    mouseY.set(-300);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={cn(
        'group relative overflow-hidden rounded-2xl transition-all duration-300',
        tone === 'dark'
          ? 'border border-white/12 bg-white/[0.045] hover:border-accent/35 hover:-translate-y-1'
          : 'hb-lux-card',
        className
      )}
    >
      <motion.div
        aria-hidden="true"
        style={{ background: glow }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="relative z-10 flex h-full flex-col justify-between gap-6">
        {children}
      </div>
    </div>
  );
}

/**
 * Smooth spring-animated INR price counter.
 */
export function CountUpINR({ paise, className }) {
  const target = Math.round(Number(paise) / 100);
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = target;
    const controls = animate(from, target, {
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [target]);

  return <span className={cn('tabular-nums', className)}>₹{display.toLocaleString('en-IN')}</span>;
}

/**
 * Subtle editorial reveal container respecting reduced motion.
 */
export function RevealSection({ children, className, delay = 0 }) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AmbientAura() {
  return null;
}

export function FloatingClay({ children, className }) {
  return <div className={className}>{children}</div>;
}

export function TiltClayCard({ children, className }) {
  return <div className={cn('hb-lux-card rounded-2xl', className)}>{children}</div>;
}

export function EditorialMarquee() {
  return null;
}
