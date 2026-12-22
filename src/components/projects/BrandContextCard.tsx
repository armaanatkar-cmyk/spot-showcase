import { Palette } from 'lucide-react';
import { SpotProject } from '../../types';
import { cn } from '../../lib/utils';

type BrandContextCardProps = {
  project: SpotProject;
  onOpen: () => void;
  compact?: boolean;
};

export function BrandContextCard({ project, onOpen, compact = false }: BrandContextCardProps) {
  const complete = project.onboardingStatus === 'complete';
  const summary =
    project.brandProfile?.summary?.trim() ||
    'Upload brand media or a website URL so Spot understands this business.';

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'w-full rounded-xl border border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-amber-600/5 text-left transition hover:border-amber-400/55 hover:from-amber-500/18',
        compact ? 'px-3 py-3' : 'px-5 py-4',
      )}
    >
      <div className={cn('flex items-start gap-3', compact && 'gap-2.5')}>
        <div
          className={cn(
            'flex shrink-0 items-center justify-center rounded-lg bg-amber-500/25 text-amber-200',
            compact ? 'h-8 w-8' : 'h-9 w-9',
          )}
        >
          <Palette className={cn(compact ? 'h-3.5 w-3.5' : 'h-4 w-4')} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-200/90">Brand context</p>
          {!compact ? (
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-white/75">{summary}</p>
          ) : null}
          <p className={cn('text-xs text-amber-200/50', compact ? 'mt-0.5' : 'mt-2')}>
            {complete ? 'Edit brand profile & notes' : 'Continue setup'}
          </p>
        </div>
      </div>
    </button>
  );
}
