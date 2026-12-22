import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

type ProjectsMenuShellProps = {
  children: ReactNode;
  className?: string;
  /** Full-page dark menu screens vs studio split layout */
  variant?: 'page' | 'studio';
  /** Dark project menu vs warm chat/brand surfaces */
  tone?: 'dark' | 'warm';
};

export function ProjectsMenuShell({
  children,
  className,
  variant = 'page',
  tone = 'dark',
}: ProjectsMenuShellProps) {
  const isWarm = tone === 'warm';

  return (
    <div
      className={cn(
        'spot-projects-shell relative',
        variant === 'page' && 'flex min-h-screen min-h-[100dvh] flex-col',
        variant === 'page' && (isWarm ? 'spot-projects-shell--warm text-text-100' : 'text-white'),
        variant === 'studio' && 'spot-projects-shell--studio flex h-screen min-h-[100dvh] overflow-hidden',
        className,
      )}
    >
      {!isWarm ? (
        <div
          className={cn(
            'spot-projects-shell-glow pointer-events-none',
            variant === 'studio' && 'spot-projects-shell-glow--sidebar',
          )}
          aria-hidden
        />
      ) : null}
      {children}
    </div>
  );
}
