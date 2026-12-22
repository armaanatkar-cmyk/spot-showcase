import { useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

type VideoEngineWelcomeCardProps = {
  content: string;
  disabled?: boolean;
  onStart: (videoIntent?: string) => void;
};

export function VideoEngineWelcomeCard({ content, disabled, onStart }: VideoEngineWelcomeCardProps) {
  const [intent, setIntent] = useState('');

  return (
    <div className="spot-fade-in">
      <div className="max-w-[92%] flex-1 overflow-hidden rounded-3xl border border-accent/25 bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(255,247,241,0.92))] px-5 py-4 shadow-[0_12px_40px_rgba(31,30,29,0.08)]">
        <p className="whitespace-pre-wrap text-sm leading-7 text-text-200">{content}</p>

        <div className="mt-4 rounded-2xl border border-accent/20 bg-white/80 p-4">
          <div className="flex items-center gap-2 text-accent">
            <Sparkles className="h-4 w-4" />
            <p className="text-xs font-semibold uppercase tracking-[0.16em]">Video production engine</p>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-text-400">
            Describe the video in your own words — that becomes your brief. Spot runs research → ideas → script →
            visuals → package from there.
          </p>
          <Input
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="e.g. LinkedIn video about our new magic moment — brand awareness and leads"
            className="mt-3 h-10 border-bg-300/80 bg-white text-sm"
            disabled={disabled}
          />
          <Button
            type="button"
            disabled={disabled || !intent.trim()}
            onClick={() => onStart(intent.trim())}
            className="mt-3 w-full gap-2 bg-accent text-white shadow-[0_8px_24px_rgba(217,119,87,0.35)] hover:bg-accent-hover"
          >
            <Play className="h-4 w-4 fill-current" />
            Start video engine
          </Button>
        </div>
      </div>
    </div>
  );
}
