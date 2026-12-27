import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

const VARIANTS = {
  primary: 'clay-btn-primary',
  emerald:
    'rounded-full bg-gradient-to-b from-[#0A422E] to-[#062C1E] text-white shadow-[0_12px_24px_-8px_rgba(6,44,30,0.45),inset_0_2px_4px_rgba(255,255,255,0.18),inset_0_-3px_6px_rgba(0,0,0,0.25)] hover:-translate-y-0.5 active:scale-[0.96] transition-all duration-200 dark:from-[#FFD333] dark:to-[#F0B800] dark:text-[#062C1E]',
  accent:
    'rounded-full bg-gradient-to-b from-[#FFD433] to-[#F5BC00] text-[#062C1E] shadow-[0_12px_24px_-8px_rgba(255,199,0,0.5),inset_0_2px_4px_rgba(255,255,255,0.6),inset_0_-3px_5px_rgba(180,120,0,0.18)] hover:-translate-y-0.5 active:scale-[0.96] transition-all duration-200 font-bold',
  secondary: 'clay-btn-secondary',
  outline:
    'rounded-full bg-white/95 text-[#062C1E] shadow-[6px_8px_16px_rgba(6,44,30,0.07),inset_2px_2px_4px_rgba(255,255,255,0.95),inset_-2px_-2px_4px_rgba(6,44,30,0.04)] hover:-translate-y-0.5 active:scale-[0.96] transition-all duration-200 dark:bg-[#103828] dark:text-[#f3faf5]',
  ghost:
    'rounded-full bg-transparent text-ink-secondary hover:bg-[#EFF7F2] hover:text-ink transition-colors duration-150 dark:hover:bg-white/10',
  danger:
    'rounded-full bg-gradient-to-b from-[#FF5C7F] to-[#EA2C54] text-white shadow-[0_12px_22px_-8px_rgba(255,64,102,0.5),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-3px_6px_rgba(140,10,40,0.25)] hover:-translate-y-0.5 active:scale-[0.96] transition-all duration-200',
};

const SIZES = {
  sm: 'h-9 px-4 text-xs gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-[50px] px-7 text-sm font-semibold gap-2',
  icon: 'h-10 w-10 p-0',
};

export const Button = forwardRef(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    children,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-display font-semibold select-none cursor-pointer',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
});
