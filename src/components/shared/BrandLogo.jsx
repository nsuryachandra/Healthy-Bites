import { cn } from '@/lib/cn';
import { BRAND } from '@/utils/constants';

export function BrandMark({ className = 'h-8 w-8', title = BRAND.name }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={title}
      className={cn('shrink-0', className)}
    >
      <rect width="64" height="64" rx="18" fill="#062C1E" />
      <path d="M32 16C23.5 17 17.5 24 17.5 32C17.5 40 24 46.5 32 48.5C32 39 32 28 32 16Z" fill="#00A859" />
      <path d="M32 23C39.5 24 46.5 29.5 46.5 36.5C46.5 42.5 40.5 47 32 48.5C32 41 32 32 32 23Z" fill="#FFC700" />
      <circle cx="40" cy="18" r="4" fill="#FF551A" />
    </svg>
  );
}

/**
 * Bold HEALTHY BITES. wordmark with a puffy Citrus Orange clay dot.
 */
export function BrandLogo({ className, showSubline = false, inverted = false }) {
  return (
    <span className={cn('inline-flex items-baseline select-none', className)}>
      <span
        className={cn(
          'font-display text-[1.18rem] leading-none font-extrabold tracking-[-0.04em] uppercase sm:text-[1.3rem]',
          inverted ? 'text-white' : 'text-[#062C1E] dark:text-white'
        )}
      >
        HEALTHY BITES
      </span>
      <span
        aria-hidden="true"
        className="ml-0.5 inline-block h-[9px] w-[9px] rounded-full bg-gradient-to-b from-[#FF6B35] to-[#F24B16] shadow-[0_3px_6px_rgba(242,75,22,0.45),inset_0_1.5px_2px_rgba(255,255,255,0.55)]"
      />
      {showSubline && (
        <span
          className={cn(
            'ml-2.5 hidden text-[10px] font-semibold tracking-[0.06em] uppercase sm:inline',
            inverted ? 'text-white/65' : 'text-[#3F5C50] dark:text-white/60'
          )}
        >
          by {BRAND.publisher}
        </span>
      )}
    </span>
  );
}
