import { ChangeEvent, useRef } from 'react';
import { Camera, ImagePlus, Sparkles } from 'lucide-react';
import { ReferenceImage, VisualReferencePayload } from '../../types';
import { SpotOrbitSpinner } from './SpotOrbitSpinner';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

type VisualReferencePromptCardProps = {
  payload: VisualReferencePayload;
  referenceImages: ReferenceImage[];
  disabled?: boolean;
  onUpload: (files: FileList) => void | Promise<void>;
  onContinue: () => void;
};

export function VisualReferencePromptCard({
  payload,
  referenceImages,
  disabled,
  onUpload,
  onContinue,
}: VisualReferencePromptCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const ready = referenceImages.length > 0;

  return (
    <div className="spot-fade-in">
      <div className="max-w-[92%] flex-1 overflow-hidden rounded-3xl border border-violet-400/30 bg-[linear-gradient(155deg,rgba(250,245,255,1),rgba(237,233,254,0.92))] px-5 py-5 shadow-[0_14px_40px_rgba(124,58,237,0.12)]">
        <div className="flex items-start gap-4">
          <div className="relative">
            <SpotOrbitSpinner size="lg" className="text-violet-500" />
            <Camera className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 text-violet-600" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-violet-700">
              <Sparkles className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-[0.18em]">Visuals need you</p>
            </div>
            <h3 className="mt-1 font-serif text-xl text-text-100">Who should be in the thumbnail?</h3>
            <p className="mt-2 text-sm leading-6 text-text-300">
              Drop a reference photo — usually a founder headshot. Spot sends it to the image model so your
              face is built into the scene with matching light and brand color — not pasted on as a box.
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            if (e.target.files?.length) void onUpload(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            className="gap-2 border-violet-300/60 bg-white/90"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4" />
            Upload reference
          </Button>
          {ready ? (
            <Button
              type="button"
              className="gap-2 bg-violet-600 text-white hover:bg-violet-700"
              disabled={disabled || payload.resolved}
              onClick={onContinue}
            >
              Generate visuals
            </Button>
          ) : null}
        </div>

        {referenceImages.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {referenceImages.map((image) => (
              <div
                key={image.id}
                className={cn(
                  'h-14 w-14 overflow-hidden rounded-lg border-2 border-violet-400/40 shadow-sm',
                  'ring-2 ring-violet-300/30',
                )}
              >
                <img src={image.dataUrl} alt={image.name} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-violet-700/70">At least one image required to continue.</p>
        )}
      </div>
    </div>
  );
}
