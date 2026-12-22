import type { ReactNode } from 'react';
import type { NavigationDirection } from '../../lib/appNavigation';
import { cn } from '../../lib/utils';

type ViewTransitionProps = {
  viewKey: string;
  direction: NavigationDirection;
  children: ReactNode;
  className?: string;
};

export function ViewTransition({
  viewKey,
  direction,
  children,
  className,
}: ViewTransitionProps) {
  return (
    <div
      key={viewKey}
      className={cn(
        'spot-nav-view relative z-[1] min-h-0 flex-1',
        direction === 'forward' ? 'spot-nav-enter-forward' : 'spot-nav-enter-back',
        className,
      )}
    >
      {children}
    </div>
  );
}

type StudioChatTransitionProps = {
  chatKey: string;
  children: ReactNode;
  className?: string;
};

export function StudioChatTransition({ chatKey, children, className }: StudioChatTransitionProps) {
  return (
    <div key={chatKey} className={cn('spot-chat-panel-enter flex min-h-0 min-w-0 flex-1 flex-col', className)}>
      {children}
    </div>
  );
}
