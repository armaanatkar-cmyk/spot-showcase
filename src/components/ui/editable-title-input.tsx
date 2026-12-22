import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '../../lib/utils';

type EditableTitleInputProps = {
  value: string;
  onCommit: (value: string) => void;
  fallbackTitle: string;
  'aria-label': string;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  disabled?: boolean;
  /** fill = full row width; content = border hugs text and grows while typing */
  sizing?: 'fill' | 'content';
};

function measureTitleWidthCh(draft: string, committed: string, placeholder: string): number {
  const text = draft || committed || placeholder;
  return Math.max(text.length + 1, 8);
}

export function EditableTitleInput({
  value,
  onCommit,
  fallbackTitle,
  'aria-label': ariaLabel,
  className,
  inputClassName,
  placeholder,
  disabled,
  sizing = 'fill',
}: EditableTitleInputProps) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const [savedPulse, setSavedPulse] = useState(false);
  const focusedRef = useRef(false);
  const lastCommittedRef = useRef(value);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hugContent = sizing === 'content';
  const placeholderText = placeholder ?? fallbackTitle;

  useEffect(() => {
    lastCommittedRef.current = value;
    if (!focusedRef.current) {
      setDraft(value);
    }
  }, [value]);

  const commit = useCallback(() => {
    const next = draft.trim() || fallbackTitle;
    setDraft(next);
    focusedRef.current = false;
    setFocused(false);
    if (next === lastCommittedRef.current) return;
    lastCommittedRef.current = next;
    onCommit(next);
    setSavedPulse(true);
    window.setTimeout(() => setSavedPulse(false), 900);
  }, [draft, fallbackTitle, onCommit]);

  const cancel = useCallback(() => {
    setDraft(value);
    focusedRef.current = false;
    setFocused(false);
    inputRef.current?.blur();
  }, [value]);

  const widthCh = hugContent ? measureTitleWidthCh(draft, value, placeholderText) : null;

  return (
    <div
      className={cn(
        hugContent ? 'inline-block max-w-full align-top' : 'relative w-full min-w-0',
        className,
      )}
    >
      <div
        className={cn(
          hugContent &&
            'inline-flex max-w-full -translate-x-0.5 items-center rounded-md py-0.5 pl-1 pr-1.5 transition-[box-shadow]',
          hugContent && focused && 'shadow-[0_0_0_1px_rgba(255,255,255,0.35)]',
          hugContent && savedPulse && 'shadow-[0_0_0_1px_rgba(85,122,93,0.55)]',
          !hugContent && savedPulse && 'rounded-lg shadow-[0_0_0_1px_rgba(85,122,93,0.45)]',
        )}
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          disabled={disabled}
          placeholder={placeholderText}
          aria-label={ariaLabel}
          onFocus={() => {
            focusedRef.current = true;
            setFocused(true);
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
              inputRef.current?.blur();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              cancel();
            }
          }}
          className={cn(
            'm-0 border-0 bg-transparent p-0 font-inherit text-inherit outline-none',
            hugContent
              ? 'spot-title-input-content inline-block max-w-full min-w-0 px-0 text-left'
              : 'block h-auto w-full min-w-0',
            inputClassName,
          )}
          style={
            hugContent
              ? ({
                  width: `${widthCh}ch`,
                  fieldSizing: 'content',
                } as CSSProperties)
              : undefined
          }
        />
      </div>
    </div>
  );
}
