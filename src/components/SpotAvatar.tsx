import { cn } from '../lib/utils';
import { SpotMascotIcon } from './SpotMascotIcon';

type SpotAvatarSize = 'sidebar' | 'chat' | 'card' | 'hero';

const sizeClasses: Record<SpotAvatarSize, string> = {
  sidebar: 'h-14 w-14',
  chat: 'h-12 w-12',
  card: 'h-16 w-16',
  hero: 'h-32 w-32',
};

export function SpotAvatar({
  size = 'chat',
  className,
}: {
  size?: SpotAvatarSize;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label="Spot mascot"
      className={cn(
        'shrink-0',
        sizeClasses[size],
        className,
      )}
    >
      <SpotMascotIcon className="spot-avatar-image" />
    </div>
  );
}
