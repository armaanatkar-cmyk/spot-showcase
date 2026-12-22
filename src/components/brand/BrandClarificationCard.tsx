import { useState } from 'react';
import { ClarificationQuestion } from '../../types';
const FALLBACK_OPTION = 'Something else…';

interface BrandClarificationCardProps {
  question: ClarificationQuestion;
  onAnswer: (answer: string, otherText?: string) => void;
}

export function BrandClarificationCard({ question, onAnswer }: BrandClarificationCardProps) {
  const [showOther, setShowOther] = useState(false);
  const [otherText, setOtherText] = useState('');
  const answered = Boolean(question.answer?.trim());

  const options = question.options?.length
    ? question.options
    : ['Yes, that\'s right', FALLBACK_OPTION];

  if (answered) {
    const displayAnswer = question.answer === FALLBACK_OPTION
      ? question.otherText ?? question.answer
      : question.answer;
    return (
      <div className="spot-fade-in">
        <div className="max-w-[88%] rounded-3xl border border-bg-300 bg-bg-100 px-4 py-3 shadow-sm opacity-70">
          <p className="text-sm text-text-300 line-through leading-6">{question.question}</p>
          <p className="mt-1 text-xs text-accent font-medium">✓ {displayAnswer}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="spot-fade-in">
      <div className="max-w-[88%] flex-1 rounded-3xl border border-accent/20 bg-bg-100 px-4 py-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent mb-2">Quick check</p>
        <p className="text-sm leading-6 text-text-100 mb-3">{question.question}</p>

        {!showOther && (
          <div className="flex flex-col gap-2">
            {options.map((option) => {
              const isFallback = option === FALLBACK_OPTION;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    if (isFallback) {
                      setShowOther(true);
                    } else {
                      onAnswer(option);
                    }
                  }}
                  className={
                    isFallback
                      ? 'w-full rounded-xl border border-bg-300 bg-white px-4 py-2 text-left text-sm text-text-300 transition hover:border-accent/30 hover:text-accent'
                      : 'w-full rounded-xl border border-accent/20 bg-accent/5 px-4 py-2 text-left text-sm text-text-100 transition hover:bg-accent/12 hover:border-accent/35 hover:text-accent'
                  }
                >
                  {option}
                </button>
              );
            })}
          </div>
        )}

        {showOther && (
          <div className="space-y-2">
            <textarea
              autoFocus
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              placeholder="Describe it in your own words…"
              rows={3}
              className="w-full resize-none rounded-xl border border-bg-300 bg-white px-3 py-2 text-sm text-text-100 outline-none focus:border-accent/40 placeholder:text-text-400"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!otherText.trim()) return;
                  onAnswer(FALLBACK_OPTION, otherText.trim());
                }}
                disabled={!otherText.trim()}
                className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white transition hover:bg-accent-hover disabled:opacity-40"
              >
                Submit
              </button>
              <button
                type="button"
                onClick={() => { setShowOther(false); setOtherText(''); }}
                className="rounded-full border border-bg-300 px-4 py-1.5 text-sm text-text-300 transition hover:text-text-200"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
