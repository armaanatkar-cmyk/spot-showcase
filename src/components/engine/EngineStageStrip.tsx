import { ReactNode } from 'react';
import { Check, Lightbulb, Search, FileText, Image, Package } from 'lucide-react';
import {
  EngineTimelinePayload,
  EngineTimelineStage,
  StepId,
} from '../../types';
import { VIDEO_ENGINE_STAGES } from '../../lib/videoEngine';
import { ENGINE_STAGE_SURFACE } from '../../lib/chatEngineLayout';
import { EngineStageBeatLine } from './EngineStageBeatLine';
import { SpotOrbitSpinner } from './SpotOrbitSpinner';
import { cn } from '../../lib/utils';

const STAGE_ICONS: Record<StepId, typeof Search> = {
  research: Search,
  ideas: Lightbulb,
  scripts: FileText,
  visuals: Image,
  package: Package,
};

type EngineStageStripProps = {
  focusStage: StepId;
  timeline: EngineTimelinePayload | null;
  isEngineRunning: boolean;
  gateSlot?: ReactNode;
  onOpenPanel?: (stage: StepId) => void;
  completionFlash?: boolean;
};

export function EngineStageStrip({
  focusStage,
  timeline,
  isEngineRunning,
  gateSlot,
  onOpenPanel,
  completionFlash,
}: EngineStageStripProps) {
  const surface = ENGINE_STAGE_SURFACE[focusStage];
  const runningStage = timeline?.stages.find((s) => s.status === 'running')?.id ?? null;

  return (
    <div
      className={cn(
        'spot-engine-stage-strip spot-fade-in rounded-[1.35rem] border border-accent/20 p-4 shadow-[0_16px_48px_rgba(217,119,87,0.1)]',
        completionFlash && 'spot-engine-complete-flash',
      )}
      style={{ backgroundImage: surface.glow }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-accent">
            Video engine
          </p>
          <p className="mt-0.5 font-serif text-lg text-text-100">
            {gateSlot ? 'Your turn' : isEngineRunning ? 'Live production run' : 'Production in progress'}
          </p>
        </div>
        {onOpenPanel ? (
          <button
            type="button"
            onClick={() => onOpenPanel(focusStage)}
            className="rounded-full border border-accent/25 bg-white/80 px-3 py-1.5 text-xs font-medium text-accent transition hover:border-accent/40 hover:bg-white"
          >
            Open {surface.label} panel
          </button>
        ) : null}
      </div>

      <nav className="mt-4 flex flex-wrap gap-1.5" aria-label="Production stages">
        {VIDEO_ENGINE_STAGES.map((stageId) => {
          const timelineStage = timeline?.stages.find((s) => s.id === stageId);
          const status = timelineStage?.status ?? 'pending';
          const isFocus = stageId === focusStage;
          const isRunning = status === 'running' || (isEngineRunning && runningStage === stageId);
          const isComplete = status === 'complete';
          const Icon = STAGE_ICONS[stageId];
          const stageSurface = ENGINE_STAGE_SURFACE[stageId];

          return (
            <button
              key={stageId}
              type="button"
              onClick={() => onOpenPanel?.(stageId)}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition',
                isComplete && !isFocus && 'border-emerald-500/25 bg-emerald-500/8 text-emerald-800',
                !isComplete && !isRunning && !isFocus && 'border-bg-300/80 bg-white/50 text-text-400',
                isRunning &&
                  cn(
                    'border-transparent bg-gradient-to-r text-white shadow-[0_8px_20px_rgba(217,119,87,0.2)]',
                    stageSurface.rail,
                  ),
                isFocus &&
                  !isRunning &&
                  !isComplete &&
                  'border-accent/30 bg-accent/8 text-accent',
                isFocus && isComplete && 'ring-2 ring-accent/25',
              )}
            >
              {isComplete ? (
                <Check className="h-3 w-3 shrink-0" />
              ) : isRunning ? (
                <span className="flex h-3.5 w-3.5 items-center justify-center">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                </span>
              ) : (
                <Icon className="h-3 w-3 shrink-0 opacity-70" />
              )}
              <span>{stageSurface.label}</span>
            </button>
          );
        })}
      </nav>

      {timeline && timeline.stages.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {timeline.stages.map((stage) => (
            <StripTimelineRow key={stage.id} stage={stage} compact />
          ))}
        </ul>
      ) : isEngineRunning ? (
        <p className="mt-3 text-sm text-text-300">Starting your production run…</p>
      ) : null}

      {isEngineRunning && runningStage && !gateSlot ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-accent/15 bg-white/70 px-3 py-2">
          <SpotOrbitSpinner size="sm" />
          <EngineStageBeatLine stageId={runningStage} className="text-sm text-text-300" />
        </div>
      ) : null}

      {gateSlot ? <div className="mt-4 border-t border-accent/10 pt-4">{gateSlot}</div> : null}
    </div>
  );
}

export function StripTimelineRow({
  stage,
  compact,
}: {
  stage: EngineTimelineStage;
  compact?: boolean;
}) {
  const running = stage.status === 'running';
  const complete = stage.status === 'complete';
  const error = stage.status === 'error';

  if (compact && complete && !error) {
    return (
      <li className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-emerald-800/90">
        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span className="font-medium">{stage.label}</span>
        <span className="text-emerald-700/70">— done</span>
      </li>
    );
  }

  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-xl px-2.5 py-2 transition-all',
        running && 'border border-accent/25 bg-gradient-to-r from-accent/[0.07] to-transparent',
        complete && !running && 'bg-emerald-500/[0.06]',
        error && 'bg-red-50/80',
        !running && !complete && !error && 'opacity-60',
      )}
    >
      <div className="flex h-7 w-7 shrink-0 items-center justify-center">
        {running ? (
          <SpotOrbitSpinner size="sm" />
        ) : complete ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <span className="h-2 w-2 rounded-full bg-text-400/30" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', complete ? 'text-emerald-800' : 'text-text-100')}>
          {stage.label}
          {running ? ' — in progress' : complete ? ' — complete' : ''}
        </p>
        {running ? (
          <EngineStageBeatLine stageId={stage.id} className="text-xs text-text-400" />
        ) : stage.detail ? (
          <p className="text-xs leading-5 text-text-400">{stage.detail}</p>
        ) : null}
      </div>
    </li>
  );
}
