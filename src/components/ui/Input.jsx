import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';

export const Input = forwardRef(function Input(
  { label, error, hint, className, inputClassName, id, required, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-[#FF551A]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <input
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          'clay-input w-full px-4 py-2.5 text-sm placeholder:text-ink-muted',
          error && 'border-[#FF4066]/60 ring-2 ring-[#FF4066]/20',
          'disabled:cursor-not-allowed disabled:opacity-60',
          inputClassName
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#C81E49] dark:text-[#ff9cb0]">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-xs text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, className, textareaClassName, id, required, rows = 4, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-[#FF551A]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          'clay-input w-full px-4 py-2.5 text-sm placeholder:text-ink-muted',
          error && 'border-[#FF4066]/60 ring-2 ring-[#FF4066]/20',
          'disabled:cursor-not-allowed disabled:opacity-60',
          textareaClassName
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#C81E49] dark:text-[#ff9cb0]">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-xs text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, hint, className, selectClassName, id, required, children, ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const errorId = `${fieldId}-error`;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-[#FF551A]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <select
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'clay-input w-full px-4 py-2.5 text-sm',
          error && 'border-[#FF4066]/60 ring-2 ring-[#FF4066]/20',
          selectClassName
        )}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#C81E49] dark:text-[#ff9cb0]">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
});
