import { useState } from 'react';
import { ChevronDown, ChevronRight, ListChecks } from 'lucide-react';
import { cn } from '../../lib/utils';

type EngineActivityBatchProps = {
  labels: string[];
};

export function EngineActivityBatch({ labels }: EngineActivityBatchProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="spot-fade-in rounded-2xl border border-bg-300/70 bg-white/60 px-4 py-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 text-left text-sm text-text-300 transition hover:text-text-200"
      >
        <ListChecks className="h-4 w-4 shrink-0 text-accent/80" />
        <span className="flex-1 font-medium">
          {labels.length} stage{labels.length === 1 ? '' : 's'} completed during this run
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
        )}
      </button>
      <ul className={cn('mt-2 space-y-1 border-t border-bg-300/50 pt-2', !open && 'hidden')}>
        {labels.map((label) => (
          <li key={label} className="text-xs leading-5 text-text-400">
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
