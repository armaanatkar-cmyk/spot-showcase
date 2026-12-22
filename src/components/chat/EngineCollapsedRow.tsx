import { CheckCircle2, Lightbulb, MessageSquare } from 'lucide-react';
import { AssistantMessage, EngineCheckpointPayload } from '../../types';
import { stageLabel } from '../../lib/videoEngine';

type EngineCollapsedRowProps = {
  message: AssistantMessage;
};

export function EngineCollapsedRow({ message }: EngineCollapsedRowProps) {
  if (message.kind === 'engine_timeline') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-bg-300/60 bg-white/50 px-3 py-2 text-xs text-text-400">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        <span>Video engine timeline — all stages recorded</span>
      </div>
    );
  }

  if (message.kind === 'engine_checkpoint') {
    const payload = message.payload as EngineCheckpointPayload | undefined;
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-gradient-to-r from-amber-500/[0.06] to-transparent px-3 py-2 text-xs text-amber-900/80">
        <Lightbulb className="h-3.5 w-3.5 text-accent" />
        <span>{payload?.resolved ? 'Ideas direction chosen' : 'Ideas checkpoint'}</span>
      </div>
    );
  }

  if (message.kind === 'production_clarification') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-bg-300/60 bg-white/50 px-3 py-2 text-xs text-text-400">
        <MessageSquare className="h-3.5 w-3.5 text-accent" />
        <span>Production check-in answered</span>
      </div>
    );
  }

  if (message.kind === 'visual_reference') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-violet-400/20 bg-violet-500/[0.05] px-3 py-2 text-xs text-violet-800/80">
        <span>Visual reference added — {stageLabel('visuals')} continued</span>
      </div>
    );
  }

  return null;
}
