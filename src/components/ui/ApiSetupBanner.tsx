import { describeApiSetupIssue, type SpotHealth } from '@/lib/spotHealth';
import { cn } from '@/lib/utils';

export function ApiSetupBanner({
  health,
  className,
}: {
  health: SpotHealth | null;
  className?: string;
}) {
  const message = describeApiSetupIssue(health);
  if (!message) return null;

  return (
    <div
      role="status"
      className={cn(
        'rounded-xl border border-amber-500/35 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950',
        className,
      )}
    >
      {message}
    </div>
  );
}
