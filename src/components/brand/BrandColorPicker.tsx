import { useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { Plus, X } from 'lucide-react';
import { BrandColor } from '../../types';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

interface BrandColorPickerProps {
  colors: BrandColor[];
  onChange: (colors: BrandColor[]) => void;
}

function isValidHex(hex: string) {
  return /^#[0-9a-fA-F]{6}$/.test(hex);
}

function normalizeHex(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith('#')) return trimmed;
  return `#${trimmed}`;
}

export function BrandColorPicker({ colors, onChange }: BrandColorPickerProps) {
  const [pickerColor, setPickerColor] = useState('#d97757');
  const [hexInput, setHexInput] = useState('#d97757');
  const [pickerOpen, setPickerOpen] = useState(false);

  function addColor() {
    const hex = normalizeHex(hexInput);
    if (!isValidHex(hex)) return;
    if (colors.some((c) => c.hex.toLowerCase() === hex.toLowerCase())) return;
    onChange([...colors, { hex }]);
    setPickerOpen(false);
  }

  function removeColor(index: number) {
    onChange(colors.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {colors.map((color, i) => (
          <div key={i} className="group relative flex-shrink-0">
            <div
              className="h-9 w-9 rounded-xl border border-white/40 shadow-sm ring-1 ring-black/8 transition group-hover:ring-2 group-hover:ring-accent/40"
              style={{ backgroundColor: color.hex }}
              title={color.label ? `${color.label}: ${color.hex}` : color.hex}
            />
            <button
              type="button"
              onClick={() => removeColor(i)}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-text-100 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove color"
            >
              <X className="h-2.5 w-2.5" />
            </button>
            {color.label && (
              <p className="mt-1 text-center text-[10px] text-text-400">{color.label}</p>
            )}
          </div>
        ))}

        <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-dashed border-bg-300 text-text-400 transition hover:border-accent/40 hover:text-accent"
              aria-label="Add color"
            >
              <Plus className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-4 space-y-3" align="start">
            <HexColorPicker
              color={pickerColor}
              onChange={(c) => {
                setPickerColor(c);
                setHexInput(c);
              }}
              style={{ width: '100%', height: '160px' }}
            />
            <div className="flex items-center gap-2">
              <div
                className="h-8 w-8 flex-shrink-0 rounded-lg border border-bg-300 shadow-sm"
                style={{ backgroundColor: isValidHex(normalizeHex(hexInput)) ? normalizeHex(hexInput) : '#ffffff' }}
              />
              <input
                type="text"
                value={hexInput}
                onChange={(e) => {
                  setHexInput(e.target.value);
                  const normalized = normalizeHex(e.target.value);
                  if (isValidHex(normalized)) setPickerColor(normalized);
                }}
                placeholder="#000000"
                className="flex-1 rounded-lg border border-bg-300 px-2 py-1.5 text-sm font-mono text-text-100 outline-none focus:border-accent/40"
              />
            </div>
            <button
              type="button"
              onClick={addColor}
              disabled={!isValidHex(normalizeHex(hexInput))}
              className="w-full rounded-xl bg-accent py-2 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-40"
            >
              Add color
            </button>
          </PopoverContent>
        </Popover>
      </div>

      {colors.length === 0 && (
        <p className="text-xs text-text-400">No colors yet — add one above.</p>
      )}
    </div>
  );
}
