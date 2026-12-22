import { ArrowRight } from 'lucide-react';
import { ENGINE_STAGE_SURFACE } from '../../lib/chatEngineLayout';
import { StepId, WorkspaceTab } from '../../types';
import { cn } from '../../lib/utils';

export type ArtifactChipStage = Extract<WorkspaceTab, StepId | 'strategy'>;

const STRATEGY_SURFACE = {
  rail: 'from-[#d4b896] via-accent to-[#f0b878]',
  glow: 'radial-gradient(ellipse 90% 80% at 15% 0%, rgba(217,119,87,0.4), transparent 62%)',
};

function surfaceForStage(stage: ArtifactChipStage) {
  if (stage === 'strategy') return STRATEGY_SURFACE;
  return ENGINE_STAGE_SURFACE[stage];
}

type ArtifactReadyChipProps = {
  label: string;
  stage: ArtifactChipStage;
  onClick: () => void;
};

export function ArtifactReadyChip({ label, stage, onClick }: ArtifactReadyChipProps) {
  const surface = surfaceForStage(stage);

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden rounded-full border border-white/25 px-4 py-2.5',
        'text-sm font-medium text-white shadow-[0_12px_32px_rgba(31,30,29,0.14)]',
        'transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(31,30,29,0.18)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2',
      )}
      style={{ backgroundImage: surface.glow }}
    >
      <span
        className={cn(
          'absolute inset-0 bg-gradient-to-r opacity-[0.97] transition duration-300 group-hover:opacity-100',
          surface.rail,
        )}
        aria-hidden
      />
      <span className="relative flex items-center gap-2">
        <span className="drop-shadow-sm">
          {label} ready
        </span>
        <span className="flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold tracking-wide backdrop-blur-sm">
          View
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </span>
    </button>
  );
}
