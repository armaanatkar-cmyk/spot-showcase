import { ReactNode } from 'react';
import { ScriptPackage, ScriptSeries } from '../../types';
import { cn } from '../../lib/utils';
import { ExpandableSection } from '../ui/expandable-section';

type ScriptSeriesPanelProps = {
  series: ScriptSeries;
  selectedPartIndex: number;
  onSelectPart: (index: number) => void;
  renderScriptDocument: (script: ScriptPackage) => ReactNode;
  formatDuration: (seconds: number) => string;
};

export function ScriptSeriesPanel({
  series,
  selectedPartIndex,
  onSelectPart,
  renderScriptDocument,
  formatDuration,
}: ScriptSeriesPanelProps) {
  const plannedSlots = Array.from({ length: series.partCount }, (_, i) => {
    const existing = series.parts.find((p) => p.partIndex === i + 1);
    return existing ?? null;
  });
  const safeIndex = Math.min(Math.max(0, selectedPartIndex), Math.max(0, series.partCount - 1));
  const selectedPart = plannedSlots[safeIndex];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-accent/20 bg-gradient-to-r from-accent/[0.04] to-transparent p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Script series · {series.partCount} parts
        </p>
        <p className="mt-1 text-sm text-text-300">
          {series.targetLength || formatDuration(series.targetDurationSeconds)} total — Spot splits long
          videos into focused documents so each segment stays shoot-ready.
        </p>
      </div>

      <div className="relative">
        <div
          className="pointer-events-none absolute top-5 bottom-5 left-[0.3125rem] w-px -translate-x-1/2 bg-accent/25"
          aria-hidden
        />
        <ul className="space-y-2">
        {plannedSlots.map((part, index) => {
          const ready = Boolean(part?.script.sections.length);
          const active = index === safeIndex && ready;
          const writing = !ready;

          return (
            <li
              key={`slot-${index + 1}`}
              className="grid grid-cols-[0.625rem_1fr] items-center gap-3"
            >
              <span
                className={cn(
                  'relative z-10 mx-auto flex h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-bg-0',
                  ready ? 'bg-accent shadow-[0_0_8px_rgba(217,119,87,0.45)]' : 'bg-bg-300',
                  writing && 'animate-pulse',
                )}
                aria-hidden
              />
              <button
                type="button"
                disabled={!ready}
                onClick={() => ready && onSelectPart(index)}
                className={cn(
                  'flex w-full items-center rounded-xl border px-3 py-2.5 text-left transition',
                  ready && active && 'border-accent/35 bg-accent/[0.08] shadow-sm',
                  ready && !active && 'border-bg-300/80 bg-white/70 hover:border-accent/25',
                  writing && 'border-dashed border-bg-300/90 bg-bg-0/50 opacity-80',
                  !ready && 'cursor-default',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-text-100">
                    Part {index + 1}
                    {part ? ` · ${part.title}` : ''}
                  </span>
                  <span className="block text-xs text-text-400">
                    {part?.timeRange ?? 'Queued…'}
                    {ready && part
                      ? ` · ${formatDuration(part.script.estimatedSpokenSeconds)} spoken`
                      : writing
                        ? ' · Writing…'
                        : ''}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        </ul>
      </div>

      {selectedPart ? (
        <ExpandableSection
          title={`Part ${selectedPart.partIndex}: ${selectedPart.title}`}
          badge={selectedPart.timeRange}
          defaultOpen
        >
          <div className="rounded-[30px] border border-[#eaded1] bg-[#fffdf9] p-6 shadow-[0_20px_50px_rgba(181,123,74,0.12)] md:p-8">
            <div className="mx-auto max-w-3xl whitespace-pre-wrap font-[Georgia,ui-serif,serif] text-[15px] leading-8 text-[#2e231b]">
              {renderScriptDocument(selectedPart.script)}
            </div>
          </div>
        </ExpandableSection>
      ) : null}

      {series.combinedScript ? (
        <ExpandableSection title="Full script (assembled)" badge="All parts" defaultOpen={false}>
          <div className="rounded-[30px] border border-[#eaded1] bg-[#fffdf9] p-6 md:p-8">
            <div className="mx-auto max-w-3xl whitespace-pre-wrap font-[Georgia,ui-serif,serif] text-[15px] leading-8 text-[#2e231b]">
              {renderScriptDocument(series.combinedScript)}
            </div>
          </div>
        </ExpandableSection>
      ) : null}
    </div>
  );
}
