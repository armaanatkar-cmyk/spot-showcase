import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { EngineTimelinePayload, EngineTimelineStage } from '../../types';
import { SpotOrbitSpinner } from './SpotOrbitSpinner';
import { EngineStageBeatLine } from './EngineStageBeatLine';
import { cn } from '../../lib/utils';

export function VideoEngineTimelineCard({
  payload,
  variant = 'feed',
}: {
  payload: EngineTimelinePayload;
  variant?: 'feed' | 'compact';
}) {
  const runningStage = payload.stages.find((stage) => stage.status === 'running');
  const compact = variant === 'compact';

  return (
    <div className="spot-fade-in">
      <div
        className={cn(
          'max-w-[92%] flex-1 rounded-3xl border px-4 py-4 shadow-sm',
          compact
            ? 'border-bg-300/70 bg-white/60 py-3'
            : 'border-bg-300/90 bg-gradient-to-br from-bg-100 via-white to-[#fff8f2]',
        )}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Video engine</p>
        <p className="mt-1 text-sm text-text-300">
          {payload.stages.length === 0
            ? 'Starting your production run…'
            : runningStage
              ? 'Working through your production package…'
              : payload.stages.every((s) => s.status === 'complete' || s.status === 'skipped')
                ? 'All stages complete'
                : 'Production stages'}
        </p>
        {payload.stages.length > 0 ? (
          <ul className={cn(compact ? 'mt-2 space-y-1' : 'mt-4 space-y-2')}>
            {payload.stages.map((stage) => (
              <TimelineRow key={stage.id} stage={stage} compact={compact && stage.status === 'complete'} />
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function TimelineRow({ stage, compact }: { stage: EngineTimelineStage; compact?: boolean }) {
  const running = stage.status === 'running';
  const complete = stage.status === 'complete';
  const error = stage.status === 'error';

  if (compact && complete && !error) {
    return (
      <li className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-emerald-800/90">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span className="font-medium">{stage.label}</span>
        <span className="text-emerald-700/70">— done</span>
      </li>
    );
  }

  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-300',
        running && 'border-accent/35 bg-accent/5',
        complete && 'border-emerald-500/25 bg-emerald-500/5',
        error && 'border-red-400/30 bg-red-50/50',
        !running && !complete && !error && 'border-bg-300/70 bg-white/60',
      )}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center">
        {running ? (
          <SpotOrbitSpinner size="sm" />
        ) : complete ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
        ) : error ? (
          <Circle className="h-5 w-5 text-red-400" />
        ) : (
          <Loader2 className="h-4 w-4 text-text-400/40" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-medium', complete ? 'text-emerald-800' : 'text-text-100')}>
          {stage.label}
          {complete ? ' — complete' : running ? ' — in progress' : ''}
        </p>
        {running ? (
          <EngineStageBeatLine stageId={stage.id} />
        ) : stage.detail ? (
          <p className={cn('mt-0.5 text-xs leading-5', error ? 'text-red-600' : 'text-text-400')}>
            {stage.detail}
          </p>
        ) : null}
      </div>
    </li>
  );
}
