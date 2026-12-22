import { Check, Lightbulb } from 'lucide-react';
import { EngineCheckpointPayload, VideoIdea } from '../../types';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

type IdeaCheckpointCardProps = {
  payload: EngineCheckpointPayload;
  ideas: VideoIdea[];
  selectedIdeaId?: string;
  onSelect: (ideaId: string) => void;
  onContinue: () => void;
  variant?: 'feed' | 'strip';
};

export function IdeaCheckpointCard({
  payload,
  ideas,
  selectedIdeaId,
  onSelect,
  onContinue,
  variant = 'feed',
}: IdeaCheckpointCardProps) {
  const selected = ideas.find((idea) => idea.id === selectedIdeaId) ?? ideas[0];
  const inStrip = variant === 'strip';
  const waiting = !payload.resolved;

  const card = (
    <div
      className={cn(
        'rounded-3xl border px-5 py-4 transition-shadow duration-500',
        waiting && 'spot-idea-checkpoint-glow border-amber-500/35',
        !waiting && 'border-amber-500/20',
        inStrip
          ? 'bg-white/90 shadow-[0_8px_28px_rgba(217,119,87,0.1)]'
          : 'max-w-[92%] flex-1 bg-[linear-gradient(160deg,rgba(255,253,248,1),rgba(255,244,232,0.95))] shadow-[0_10px_32px_rgba(217,119,87,0.12)]',
      )}
    >
        <div className="flex items-center gap-2 text-amber-800">
          <Lightbulb className="h-4 w-4" />
          <p className="text-xs font-semibold uppercase tracking-[0.16em]">Ideas stage complete</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-text-200">
          Pick the direction you want Spot to script. You can still refine later in chat.
        </p>
        <ul className="mt-3 space-y-2">
          {ideas.map((idea) => {
            const active = idea.id === selected?.id;
            return (
              <li key={idea.id}>
                <button
                  type="button"
                  onClick={() => onSelect(idea.id)}
                  className={cn(
                    'w-full rounded-xl border px-4 py-3 text-left transition',
                    active
                      ? 'border-accent bg-white shadow-sm'
                      : 'border-bg-300/80 bg-white/70 hover:border-accent/30',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text-100">{idea.title}</p>
                      <p className="mt-1 text-xs leading-5 text-text-400">{idea.angle}</p>
                    </div>
                    {active ? <Check className="h-4 w-4 shrink-0 text-accent" /> : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          className="mt-4 w-full bg-gradient-to-b from-accent to-accent-hover text-white hover:from-accent-hover hover:to-accent-hover"
          disabled={!selected || payload.resolved}
          onClick={onContinue}
        >
          Continue to script
        </Button>
      </div>
  );

  if (inStrip) {
    return <div className="spot-fade-in">{card}</div>;
  }

  return <div className="spot-fade-in">{card}</div>;
}
