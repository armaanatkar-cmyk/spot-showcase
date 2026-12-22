import React, { useEffect, useState } from 'react';
import { Search, Lightbulb, FileText, Image, Package, CheckCircle } from 'lucide-react';
import { StepId } from '../types';
import { SpotOrbitSpinner } from './engine/SpotOrbitSpinner';
import { ENGINE_STAGE_ACTIVITY_LABEL, ENGINE_STAGE_BEATS } from '../lib/engineStageBeats';

const STAGE_ICONS: Record<StepId, { icon: React.ReactNode; color: string }> = {
  research: { icon: <Search className="w-4 h-4" />, color: 'text-blue-600' },
  ideas: { icon: <Lightbulb className="w-4 h-4" />, color: 'text-amber-600' },
  scripts: { icon: <FileText className="w-4 h-4" />, color: 'text-accent' },
  visuals: { icon: <Image className="w-4 h-4" />, color: 'text-purple-600' },
  package: { icon: <Package className="w-4 h-4" />, color: 'text-green-600' },
};

interface SpotThinkingBubbleProps {
  stage: StepId;
  done?: boolean;
  onViewTab?: () => void;
}

export const SpotThinkingBubble: React.FC<SpotThinkingBubbleProps> = ({ stage, done, onViewTab }) => {
  const label = ENGINE_STAGE_ACTIVITY_LABEL[stage];
  const messages = ENGINE_STAGE_BEATS[stage];
  const icons = STAGE_ICONS[stage];
  const [msgIndex, setMsgIndex] = useState(0);
  const [displayedMessage, setDisplayedMessage] = useState(messages[0]);

  useEffect(() => {
    if (done) return undefined;
    const interval = setInterval(() => {
      setMsgIndex((i) => (i + 1) % messages.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [done, messages.length]);

  useEffect(() => {
    if (done) {
      setDisplayedMessage(`${label} complete`);
      return undefined;
    }

    const target = messages[msgIndex] ?? '';
    let frame: number | null = null;

    const animate = () => {
      setDisplayedMessage((current) => {
        if (current === target) {
          return current;
        }
        const nextLength = Math.min(target.length, current.length + Math.max(1, Math.ceil((target.length - current.length) / 5)));
        return target.slice(0, nextLength);
      });
      frame = window.setTimeout(animate, 26) as unknown as number;
    };

    animate();

    return () => {
      if (frame !== null) {
        window.clearTimeout(frame);
      }
    };
  }, [done, label, messages, msgIndex]);

  return (
    <div className="spot-fade-in py-2">
      <div className="min-w-0">
        <div className="flex max-w-full items-start gap-3 rounded-2xl rounded-tl-sm border border-bg-300/90 bg-gradient-to-br from-bg-100 via-white to-[#fff8f2] px-4 py-3 shadow-sm transition-all duration-300">
          {!done ? <SpotOrbitSpinner size="sm" className="mt-0.5 shrink-0" /> : null}
          <div className="min-w-0 flex-1">
            {done ? (
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle className="h-4 w-4 shrink-0 text-green-600" />
                <span className="text-sm font-medium text-text-200">{label} complete</span>
                {onViewTab ? (
                  <button
                    type="button"
                    onClick={onViewTab}
                    className="text-sm font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
                  >
                    Open
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`${icons.color} shrink-0`}>{icons.icon}</span>
                  <span className="text-sm font-medium text-text-200">{label}</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 spot-shimmer-text text-text-300">{displayedMessage}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
