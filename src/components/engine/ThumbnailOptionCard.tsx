import { Maximize2 } from 'lucide-react';
import { ThumbnailVariation } from '../../types';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

type ThumbnailOptionCardProps = {
  option: ThumbnailVariation;
  isSelected: boolean;
  isVertical: boolean;
  onExpand: () => void;
  onSelect: () => void;
};

export function ThumbnailOptionCard({
  option,
  isSelected,
  isVertical,
  onExpand,
  onSelect,
}: ThumbnailOptionCardProps) {
  const src = option.displayImageDataUrl || option.imageDataUrl;

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border-2 bg-bg-100 transition',
        isSelected
          ? 'border-violet-500 shadow-[0_0_0_3px_rgba(124,58,237,0.18)]'
          : 'border-bg-300',
      )}
    >
      <button
        type="button"
        className={cn(
          'group relative block w-full shrink-0 overflow-hidden bg-bg-200/70',
          isVertical ? 'aspect-[9/16]' : 'aspect-video',
        )}
        onClick={onExpand}
        aria-label={`Expand ${option.label} thumbnail`}
      >
        <img
          src={src}
          alt={`${option.label} thumbnail`}
          className="h-full w-full object-contain p-1.5"
        />
        <span className="pointer-events-none absolute inset-0 bg-black/0 transition group-hover:bg-black/5" />
        <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/55 p-1 text-white opacity-90 shadow-sm">
          <Maximize2 className="h-3.5 w-3.5" />
        </span>
      </button>
      <div className="flex items-center justify-between gap-2 border-t border-bg-300/80 px-2.5 py-2">
        <span className="text-xs font-semibold text-text-200">{option.label}</span>
        <Button
          type="button"
          size="sm"
          variant={isSelected ? 'secondary' : 'ghost'}
          className={cn('h-7 px-2 text-xs', !isSelected && 'text-violet-700 hover:bg-violet-50')}
          onClick={onSelect}
        >
          {isSelected ? 'Selected' : 'Select'}
        </Button>
      </div>
    </div>
  );
}
