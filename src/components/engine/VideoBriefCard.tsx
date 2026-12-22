import { useEffect, useState } from 'react';
import { ProjectBrief } from '../../types';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';

type VideoBriefCardProps = {
  brief: ProjectBrief;
  disabled?: boolean;
  onUpdate: (brief: ProjectBrief) => void;
};

export function VideoBriefCard({ brief, disabled, onUpdate }: VideoBriefCardProps) {
  const [draft, setDraft] = useState(brief.videoBrief);
  const textDirty = draft.trim() !== brief.videoBrief.trim();

  useEffect(() => {
    setDraft(brief.videoBrief);
  }, [brief.videoBrief]);

  function applyText() {
    onUpdate({ ...brief, videoBrief: draft.trim() });
  }

  return (
    <div className="spot-fade-in">
      <div className="max-w-[92%] flex-1 rounded-3xl border border-accent/30 bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(255,247,241,0.92))] px-5 py-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Your video brief</p>
        <p className="mt-1 text-sm text-text-300">
          This is what you asked for — Spot uses your words directly for research, ideas, and the script. Edit anytime.
        </p>

        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (textDirty && draft.trim()) applyText();
          }}
          disabled={disabled}
          placeholder="e.g. LinkedIn video about our new magic moment — brand awareness and leads"
          className="mt-3 min-h-[88px] resize-y border-bg-300/80 bg-white text-sm leading-6"
        />

        {textDirty ? (
          <div className="mt-2 flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={disabled || !draft.trim()}
              onClick={applyText}
              className="bg-accent text-white hover:bg-accent-hover"
            >
              Save brief
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
