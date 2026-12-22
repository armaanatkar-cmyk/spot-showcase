import type { AppView } from '../types';

export type NavigationDirection = 'forward' | 'back';

const VIEW_DEPTH: Record<AppView, number> = {
  board: 0,
  onboarding: 1,
  hub: 2,
  brand: 2,
  studio: 3,
};

export function getNavigationDirection(from: AppView, to: AppView): NavigationDirection {
  if (from === to) return 'forward';

  if (from === 'hub' && to === 'brand') return 'forward';
  if (from === 'brand' && to === 'hub') return 'back';
  if (from === 'studio' && to === 'brand') return 'forward';
  if (from === 'brand' && to === 'studio') return 'back';
  if (from === 'onboarding' && to === 'studio') return 'back';
  if (from === 'studio' && to === 'onboarding') return 'forward';
  if (to === 'board') return 'back';
  if (from === 'board') return 'forward';

  const fromDepth = VIEW_DEPTH[from];
  const toDepth = VIEW_DEPTH[to];
  if (toDepth !== fromDepth) {
    return toDepth > fromDepth ? 'forward' : 'back';
  }

  return 'forward';
}

export function appViewTransitionKey(view: AppView, projectId: string): string {
  switch (view) {
    case 'board':
      return 'board';
    case 'onboarding':
      return `onboarding:${projectId}`;
    case 'brand':
      return `brand:${projectId}`;
    case 'hub':
      return `hub:${projectId}`;
    case 'studio':
      return `studio:${projectId}`;
    default:
      return view;
  }
}
