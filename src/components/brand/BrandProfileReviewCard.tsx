import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { BrandColor, BrandProfile } from '../../types';
import { BrandColorPicker } from './BrandColorPicker';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export type EditableField = keyof Pick<
  BrandProfile,
  'summary' | 'whatTheyDo' | 'audience' | 'toneAndVoice' | 'visualStyle' | 'differentiators' | 'websiteInsights'
>;

const EDITABLE_FIELDS: Array<{ label: string; field: EditableField }> = [
  { label: 'Summary', field: 'summary' },
  { label: 'What they do', field: 'whatTheyDo' },
  { label: 'Audience', field: 'audience' },
  { label: 'Tone & voice', field: 'toneAndVoice' },
  { label: 'Visual style', field: 'visualStyle' },
  { label: 'Differentiators', field: 'differentiators' },
  { label: 'Website insights', field: 'websiteInsights' },
];

interface BrandProfileReviewCardProps {
  profile: BrandProfile;
  onUpdateColors: (colors: BrandColor[]) => void;
  onUpdateField?: (field: EditableField, value: string) => void;
  inlineEdit?: boolean;
  variant?: 'chat' | 'panel';
}

export function BrandProfileReviewCard({
  profile,
  onUpdateColors,
  onUpdateField,
  inlineEdit = false,
  variant = 'chat',
}: BrandProfileReviewCardProps) {
  const canEdit = inlineEdit && Boolean(onUpdateField);
  const [colorsExpanded, setColorsExpanded] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [draft, setDraft] = useState(() => pickEditable(profile));
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(pickEditable(profile));
    setDirty(false);
  }, [profile]);

  const confidenceBadge = {
    low: { label: 'Low confidence', className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
    medium: { label: 'Medium confidence', className: 'bg-blue-50 text-blue-700 border-blue-200' },
    high: { label: 'High confidence', className: 'bg-green-50 text-green-700 border-green-200' },
  }[profile.confidence];

  function saveProfile() {
    if (!onUpdateField) return;
    for (const { field } of EDITABLE_FIELDS) {
      if ((draft[field] ?? '').trim() !== (profile[field] ?? '').trim()) {
        onUpdateField(field, draft[field]?.trim() ?? '');
      }
    }
    setDirty(false);
  }

  const card = (
    <div
      className={cn(
        'flex-1 rounded-3xl border border-accent/25 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(255,247,241,0.94))] px-5 py-4 shadow-[0_8px_32px_rgba(31,30,29,0.07)]',
        variant === 'panel' ? 'w-full max-w-none' : 'max-w-[92%]',
      )}
    >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Brand profile</p>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${confidenceBadge.className}`}>
                {confidenceBadge.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-md p-0.5 text-text-400 transition hover:text-text-200"
            >
              {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>

          {canEdit && !collapsed ? (
            <p className="mb-3 text-sm text-text-300">
              Edit any field below, then click Save profile. Changes apply to every video chat.
            </p>
          ) : null}

          {!collapsed && (
            <>
              <div className="space-y-0">
                {EDITABLE_FIELDS.map(({ label, field }) => {
                  const value = profile[field] ?? '';
                  if (!canEdit && !value.trim()) return null;

                  if (canEdit) {
                    return (
                      <div key={field} className="border-b border-bg-300/60 py-3 last:border-0">
                        <label className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">
                          {label}
                        </label>
                        <textarea
                          value={draft[field] ?? ''}
                          onChange={(e) => {
                            setDraft((current) => ({ ...current, [field]: e.target.value }));
                            setDirty(true);
                          }}
                          rows={field === 'summary' || field === 'whatTheyDo' ? 3 : 4}
                          className="mt-1.5 w-full rounded-lg border border-bg-300/80 bg-white px-3 py-2 text-sm leading-6 text-text-100 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15"
                        />
                      </div>
                    );
                  }

                  return (
                      <div
                        key={field}
                        className="flex items-start gap-2 border-b border-bg-300/60 py-2 last:border-0"
                      >
                        <div className="min-w-[120px] shrink-0">
                          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">
                            {label}
                          </span>
                        </div>
                        <p className="flex-1 text-sm leading-6 text-text-100">{value}</p>
                      </div>
                  );
                })}

                {profile.fonts.length > 0 ? (
                  <div className="border-b border-bg-300/60 py-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">Fonts</span>
                    <p className="mt-1 text-sm text-text-100">{profile.fonts.join(', ')}</p>
                  </div>
                ) : null}
              </div>

              {canEdit && dirty ? (
                <div className="mt-4 flex justify-end">
                  <Button type="button" onClick={saveProfile} className="bg-accent text-white hover:bg-accent-hover">
                    Save profile
                  </Button>
                </div>
              ) : null}

              <div className="mt-3 border-t border-bg-300/60 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">Brand colors</span>
                  <button
                    type="button"
                    onClick={() => setColorsExpanded((e) => !e)}
                    className="flex items-center gap-1 text-xs font-medium text-accent transition hover:text-accent-hover"
                  >
                    {colorsExpanded ? 'Hide colors' : 'Edit colors'}
                    {colorsExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                </div>

                {!colorsExpanded && profile.colors.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {profile.colors.map((c, i) => (
                      <div
                        key={i}
                        className="h-7 w-7 rounded-lg border border-white/40 shadow-sm ring-1 ring-black/8"
                        style={{ backgroundColor: c.hex }}
                        title={c.hex}
                      />
                    ))}
                  </div>
                )}

                {colorsExpanded && <BrandColorPicker colors={profile.colors} onChange={onUpdateColors} />}
              </div>
            </>
          )}
    </div>
  );

  if (variant === 'panel') {
    return card;
  }

  return <div className="spot-fade-in">{card}</div>;
}

function pickEditable(profile: BrandProfile): Record<EditableField, string> {
  return {
    summary: profile.summary,
    whatTheyDo: profile.whatTheyDo,
    audience: profile.audience,
    toneAndVoice: profile.toneAndVoice,
    visualStyle: profile.visualStyle,
    differentiators: profile.differentiators,
    websiteInsights: profile.websiteInsights,
  };
}
