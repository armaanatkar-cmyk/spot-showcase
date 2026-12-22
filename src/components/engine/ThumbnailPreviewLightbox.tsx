import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { ThumbnailVariation } from '../../types';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

type ThumbnailPreviewLightboxProps = {
  option: ThumbnailVariation | null;
  isSelected: boolean;
  onClose: () => void;
  onSelect: (variationId: string) => void;
};

export function ThumbnailPreviewLightbox({
  option,
  isSelected,
  onClose,
  onSelect,
}: ThumbnailPreviewLightboxProps) {
  useEffect(() => {
    if (!option) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [option, onClose]);

  if (!option || typeof document === 'undefined') {
    return null;
  }

  const src = option.displayImageDataUrl || option.imageDataUrl;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-black/92"
      role="dialog"
      aria-modal="true"
      aria-label={`${option.label} thumbnail preview`}
      onClick={onClose}
    >
      <div
        className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{option.label}</p>
          {option.caption ? (
            <p className="mt-0.5 truncate text-xs text-white/60">{option.caption}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={isSelected ? 'secondary' : 'default'}
            className={cn(!isSelected && 'bg-violet-600 text-white hover:bg-violet-700')}
            onClick={() => onSelect(option.id)}
          >
            {isSelected ? 'Selected' : 'Set as primary'}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="text-white hover:bg-white/10 hover:text-white"
            aria-label="Close preview"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div
        className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <img
          src={src}
          alt={`${option.label} thumbnail full size`}
          className="max-h-full max-w-full object-contain"
          style={{ maxHeight: 'calc(100vh - 72px)' }}
        />
      </div>
    </div>,
    document.body,
  );
}
