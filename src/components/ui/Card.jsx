import { cn } from '@/lib/cn';

export function Card({ className, variant = 'clay', children, ...props }) {
  return (
    <div
      className={cn(
        'transition-all duration-200',
        (variant === 'clay' || variant === 'soft' || variant === 'flat') && 'clay-card',
        variant === 'elevated' &&
          'clay-card shadow-[var(--shadow-card-hover)]',
        variant === 'forest' && 'clay-card-dark',
        variant === 'lime' &&
          'rounded-[28px] bg-gradient-to-b from-[#FFD433] to-[#F5BC00] text-[#062C1E] shadow-[0_18px_34px_-12px_rgba(255,199,0,0.45),inset_0_2px_4px_rgba(255,255,255,0.6),inset_0_-3px_6px_rgba(180,120,0,0.16)]',
        variant === 'peach' &&
          'rounded-[28px] bg-gradient-to-b from-[#FF6B35] to-[#F24B16] text-white shadow-[0_18px_34px_-12px_rgba(242,75,22,0.45),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-3px_6px_rgba(160,35,0,0.2)]',
        variant === 'tint' &&
          'rounded-[28px] bg-[#E6F4EC] text-[#062C1E] shadow-[8px_12px_24px_rgba(6,44,30,0.06),inset_2px_2px_5px_rgba(255,255,255,0.9),inset_-2px_-2px_5px_rgba(6,44,30,0.04)] dark:bg-[#103828] dark:text-[#e6f4ec]',
        variant === 'inset' && 'rounded-2xl hb-clay-inset',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div className={cn('p-6 pb-3', className)} {...props}>
      {children}
    </div>
  );
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('p-6 pt-3', className)} {...props}>
      {children}
    </div>
  );
}
