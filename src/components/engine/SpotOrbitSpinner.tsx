import { cn } from '../../lib/utils';

export function SpotOrbitSpinner({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  return (
    <div className={cn('relative flex items-center justify-center', dim, className)} aria-hidden>
      <span className="spot-orbit-gradient-ring absolute inset-0 rounded-full spot-orbit-spin opacity-90" />
      <span className="absolute inset-0 rounded-full border-2 border-accent/15" />
      <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-accent spot-orbit-spin" />
      <span
        className="absolute inset-[22%] rounded-full border-2 border-transparent border-b-accent/70 spot-orbit-spin-reverse"
      />
      <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_12px_rgba(217,119,87,0.55)]" />
    </div>
  );
}
