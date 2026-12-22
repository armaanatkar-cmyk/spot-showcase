import { useEffect, useState } from 'react';
import { ENGINE_STAGE_BEATS } from '../../lib/engineStageBeats';
import { StepId } from '../../types';
import { cn } from '../../lib/utils';

const BEAT_INTERVAL_MS = 2800;

type EngineStageBeatLineProps = {
  stageId: StepId;
  className?: string;
};

export function EngineStageBeatLine({ stageId, className }: EngineStageBeatLineProps) {
  const beats = ENGINE_STAGE_BEATS[stageId];
  const [beatIndex, setBeatIndex] = useState(0);
  const [displayed, setDisplayed] = useState(beats[0] ?? '');

  useEffect(() => {
    setBeatIndex(0);
    setDisplayed(beats[0] ?? '');
  }, [stageId, beats]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setBeatIndex((index) => (index + 1) % beats.length);
    }, BEAT_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [beats.length]);

  useEffect(() => {
    const target = beats[beatIndex] ?? '';
    let frame: number | null = null;

    const animate = () => {
      setDisplayed((current) => {
        if (current === target) {
          return current;
        }
        const step = Math.max(1, Math.ceil((target.length - current.length) / 5));
        return target.slice(0, Math.min(target.length, current.length + step));
      });
      frame = window.setTimeout(animate, 26) as unknown as number;
    };

    animate();

    return () => {
      if (frame !== null) {
        window.clearTimeout(frame);
      }
    };
  }, [beatIndex, beats]);

  return (
    <p className={cn('mt-0.5 text-xs leading-5 spot-shimmer-text text-text-300', className)}>{displayed}</p>
  );
}
