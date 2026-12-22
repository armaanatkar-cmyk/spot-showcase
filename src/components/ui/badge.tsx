import { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-[rgba(117,82,57,0.14)] bg-white/92 px-2.5 py-1 text-xs font-medium text-text-300 shadow-[0_6px_18px_rgba(31,30,29,0.04)]',
        className,
      )}
      {...props}
    />
  );
}
