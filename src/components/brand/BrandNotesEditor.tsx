import { useState } from 'react';
import { Pin, Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { createBrandNote, formatNoteTimestamp } from '../../lib/brandNotes';
import { BrandNote } from '../../types';
import { cn } from '../../lib/utils';

type BrandNotesEditorProps = {
  notes: BrandNote[];
  onAddNote: (note: BrandNote) => void;
  onDeleteNote: (id: string) => void;
};

export function BrandNotesEditor({ notes, onAddNote, onDeleteNote }: BrandNotesEditorProps) {
  const [draft, setDraft] = useState('');
  const canSave = draft.trim().length > 0;

  const handleSave = () => {
    const content = draft.trim();
    if (!content) return;
    onAddNote(createBrandNote(content));
    setDraft('');
  };

  return (
    <div className="spot-fade-in flex flex-col gap-4">
      <div className="max-w-[92%] flex-1 rounded-3xl border border-amber-500/30 bg-[linear-gradient(165deg,rgba(255,255,255,0.99),rgba(255,244,235,0.92))] px-5 py-4 shadow-[0_12px_40px_-18px_rgba(245,158,11,0.35)]">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 text-amber-700">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">New brand note</p>
          </div>
          <p className="mt-2 text-sm text-text-300">
            Positioning, launches, dos and don&apos;ts — each save becomes its own card Spot remembers.
          </p>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSave();
              }
            }}
            placeholder="e.g. Lead with the Magic Moment demo, then the CRM payoff — keep under 45s for LinkedIn."
            className="mt-3 min-h-[100px] resize-y border-amber-200/60 bg-white/90 text-sm shadow-inner"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-text-300">⌘↵ to save</p>
            <Button
              type="button"
              disabled={!canSave}
              onClick={handleSave}
              className="bg-accent text-white shadow-sm hover:bg-accent-hover"
            >
              Save note
            </Button>
          </div>
        </div>

      {notes.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-300">
            Saved for Spot ({notes.length})
          </p>
          {notes.map((note, index) => (
            <SavedBrandNoteCard
              key={note.id}
              note={note}
              index={index}
              onDelete={() => onDeleteNote(note.id)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-text-300">No saved notes yet — add one above.</p>
      )}
    </div>
  );
}

function SavedBrandNoteCard({
  note,
  index,
  onDelete,
}: {
  note: BrandNote;
  index: number;
  onDelete: () => void;
}) {
  return (
    <article
      className={cn(
        'spot-fade-in group relative overflow-hidden rounded-2xl border border-amber-400/25 bg-white/95 p-4 shadow-[0_8px_30px_-12px_rgba(180,83,9,0.25)] transition hover:border-amber-400/45 hover:shadow-[0_14px_36px_-14px_rgba(180,83,9,0.35)]',
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
    >
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br from-amber-300/25 to-orange-200/10 blur-2xl"
        aria-hidden
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-400/10 text-amber-800 ring-1 ring-amber-500/20">
            <Pin className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-800/80">
              {formatNoteTimestamp(note.createdAt)}
            </p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-text-100">{note.content}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 rounded-lg p-2 text-text-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
          aria-label="Delete note"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
