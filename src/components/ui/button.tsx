import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'default' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'default' | 'sm' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, type = 'button', variant = 'default', size = 'default', ...props }, ref) => (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[transform,box-shadow,background-color,border-color,color] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:pointer-events-none disabled:opacity-50',
        variant === 'default' &&
          'bg-gradient-to-b from-accent to-accent-hover text-white shadow-[0_14px_24px_rgba(217,119,87,0.24)] hover:-translate-y-[1px] hover:shadow-[0_18px_30px_rgba(217,119,87,0.28)]',
        variant === 'secondary' &&
          'border border-[rgba(117,82,57,0.16)] bg-white/88 text-text-100 shadow-[0_10px_24px_rgba(31,30,29,0.05)] hover:-translate-y-[1px] hover:border-[rgba(217,119,87,0.28)] hover:bg-white',
        variant === 'ghost' &&
          'text-text-300 hover:bg-white/80 hover:text-text-100',
        variant === 'danger' &&
          'bg-red-600 text-white shadow-[0_12px_24px_rgba(185,28,28,0.22)] hover:-translate-y-[1px] hover:bg-red-700',
        size === 'default' && 'h-10 px-4 py-2',
        size === 'sm' && 'h-8 rounded-lg px-3 text-xs',
        size === 'icon' && 'h-9 w-9 rounded-xl',
        className,
      )}
      ref={ref}
      type={type}
      {...props}
    />
  ),
);

Button.displayName = 'Button';
