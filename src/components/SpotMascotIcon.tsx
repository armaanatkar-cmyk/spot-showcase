import spotMascot from '../assets/spot-mascot-cropped.png';
import { cn } from '../lib/utils';

/** Spot dalmatian mascot. Editable SVG mirror: src/assets/spot-mascot.svg */
export function SpotMascotIcon({ className }: { className?: string }) {
  return (
    <img
      src={spotMascot}
      alt=""
      className={cn('block h-full w-full object-contain object-center', className)}
      aria-hidden
    />
  );
}
