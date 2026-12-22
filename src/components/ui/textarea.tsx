import { forwardRef, TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        'flex min-h-[96px] w-full rounded-xl border border-[rgba(117,82,57,0.14)] bg-white/90 px-3 py-2 text-sm text-text-100 shadow-[0_10px_24px_rgba(31,30,29,0.04)] transition-[border-color,box-shadow,background-color] placeholder:text-text-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-[rgba(217,119,87,0.34)] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';
