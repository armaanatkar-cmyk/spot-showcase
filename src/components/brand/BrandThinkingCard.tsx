import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import { ThinkingPayload, BrandProfile } from '../../types';
import {
  BrandTopicId,
  BrandTopicView,
  BRAND_TOPIC_LABELS,
  BRAND_TOPIC_ORDER,
  buildBrandTopics,
} from '../../lib/brandThinkingTopics';
import { SpotOrbitSpinner } from '../engine/SpotOrbitSpinner';
import { cn } from '../../lib/utils';

const TYPEWRITER_MS = 26;
const HOLD_MS = 2000;
const FADE_MS = 320;
const STEP_HANDOFF_MS = 520;
const PLACEHOLDER_DWELL_MS = 2200;

function useTypewriter(target: string, enabled: boolean, onComplete?: () => void) {
  const [displayed, setDisplayed] = useState(enabled ? '' : target);
  const completeRef = useRef(onComplete);
  const completedTargetRef = useRef<string | null>(null);
  completeRef.current = onComplete;

  useEffect(() => {
    completedTargetRef.current = null;
    if (!enabled) {
      setDisplayed(target);
      return undefined;
    }

    let frame: number | null = null;

    const animate = () => {
      setDisplayed((current) => {
        if (current === target) {
          if (completedTargetRef.current !== target) {
            completedTargetRef.current = target;
            completeRef.current?.();
          }
          return current;
        }
        const step = Math.max(1, Math.ceil((target.length - current.length) / 3));
        return target.slice(0, Math.min(target.length, current.length + step));
      });
      frame = window.setTimeout(animate, TYPEWRITER_MS) as unknown as number;
    };

    animate();

    return () => {
      if (frame !== null) window.clearTimeout(frame);
    };
  }, [target, enabled]);

  return displayed;
}

function TopicFindingRotator({
  sentences,
  active,
  done,
}: {
  sentences: string[];
  active: boolean;
  done: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'hold' | 'fade'>('typing');
  const holdTimer = useRef<number | null>(null);
  const fadeTimer = useRef<number | null>(null);

  const safeIndex = sentences.length ? index % sentences.length : 0;
  const target = sentences[safeIndex] ?? '';
  const shouldType = active && !done && phase === 'typing';

  const handleTyped = useCallback(() => {
    if (!active || done || !target.trim()) return;
    setPhase('hold');
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      if (sentences.length <= 1) return;
      setPhase('fade');
      fadeTimer.current = window.setTimeout(() => {
        setIndex((i) => (i + 1) % sentences.length);
        setPhase('typing');
      }, FADE_MS) as unknown as number;
    }, HOLD_MS) as unknown as number;
  }, [active, done, sentences.length, target]);

  const displayed = useTypewriter(target, shouldType, handleTyped);

  const clearTimers = useCallback(() => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    holdTimer.current = null;
    fadeTimer.current = null;
  }, []);

  useEffect(() => {
    if (!active || done || sentences.length <= 1) return;
    setIndex(sentences.length - 1);
    setPhase('typing');
  }, [sentences.length, active, done]);

  useEffect(() => {
    if (!done) return undefined;
    setIndex(Math.max(0, sentences.length - 1));
    setPhase('hold');
    if (sentences.length <= 1) return undefined;

    const interval = window.setInterval(() => {
      setPhase('fade');
      fadeTimer.current = window.setTimeout(() => {
        setIndex((i) => (i + 1) % sentences.length);
        setPhase('hold');
      }, FADE_MS) as unknown as number;
    }, 3800);

    return () => window.clearInterval(interval);
  }, [done, sentences.length]);

  useEffect(() => clearTimers, [clearTimers]);

  if (sentences.length === 0) return null;

  const showCursor = shouldType && displayed.length < target.length;
  const text = done ? sentences[safeIndex] ?? '' : active ? displayed : sentences[safeIndex] ?? '';

  return (
    <p
      className={cn(
        'min-h-[1.25rem] text-[13px] leading-5 text-text-400 transition-all duration-300',
        phase === 'fade' && 'translate-y-[-3px] opacity-0',
        phase !== 'fade' && 'translate-y-0 opacity-100',
        done && 'text-text-300',
      )}
    >
      {text}
      {showCursor ? <span className="spot-brand-step-cursor" aria-hidden /> : null}
    </p>
  );
}

function hasLaterTopicActivity(topicIndex: number, topicsById: Map<BrandTopicId, BrandTopicView>): boolean {
  return BRAND_TOPIC_ORDER.slice(topicIndex + 1).some((id) => topicsById.has(id));
}

function isTopicStepComplete(
  topicIndex: number,
  topic: BrandTopicView | undefined,
  topicsById: Map<BrandTopicId, BrandTopicView>,
): boolean {
  if (!topic) return hasLaterTopicActivity(topicIndex, topicsById);
  if (topic.findings.length > 0) return true;
  if (!topic.isScanning) return true;
  return hasLaterTopicActivity(topicIndex, topicsById);
}

function shouldAdvancePipeline(
  topicIndex: number,
  topicsById: Map<BrandTopicId, BrandTopicView>,
  payloadDone: boolean,
): boolean {
  if (payloadDone) return true;
  const id = BRAND_TOPIC_ORDER[topicIndex];
  return isTopicStepComplete(topicIndex, topicsById.get(id), topicsById);
}

function resolvePipelineTopic(
  id: BrandTopicId,
  data: BrandTopicView | undefined,
  index: number,
  activeIndex: number,
  revealAll: boolean,
): BrandTopicView {
  const isActive = !revealAll && index === activeIndex;
  const isComplete = revealAll || index < activeIndex;

  if (data) {
    return {
      ...data,
      isScanning: isActive && data.isScanning && data.findings.length === 0,
    };
  }

  return {
    id,
    label: BRAND_TOPIC_LABELS[id],
    statusLine: isActive ? 'Looking into this…' : null,
    findings: [],
    isScanning: isActive && !isComplete,
  };
}

function BrandTopicRow({
  topic,
  isActive,
  isComplete,
  isEntering,
}: {
  topic: BrandTopicView;
  isActive: boolean;
  isComplete: boolean;
  isEntering: boolean;
}) {
  const showStatus = topic.isScanning && topic.findings.length === 0 && topic.statusLine;
  const statusDisplayed = useTypewriter(topic.statusLine ?? '', Boolean(showStatus && isActive));

  return (
    <li
      className={cn(
        'relative z-[1]',
        isEntering && 'spot-brand-topic-row-enter',
        isComplete && !isActive && 'spot-brand-topic-row-done',
      )}
      data-topic-id={topic.id}
    >
      <div
        className={cn(
          'rounded-xl px-3 py-2.5 transition-colors duration-300',
          isComplete && !isActive && 'opacity-80',
        )}
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300',
              isComplete && !isActive
                ? 'bg-accent/45'
                : isActive
                  ? 'bg-accent shadow-[0_0_8px_rgba(217,119,87,0.5)]'
                  : 'bg-accent/30',
            )}
            aria-hidden
          />
          <p
            className={cn(
              'text-[11px] font-semibold uppercase tracking-[0.14em]',
              isActive ? 'text-accent/90' : 'text-accent/70',
            )}
          >
            {topic.label}
          </p>
          {isActive ? (
            <span className="ml-auto h-1 w-8 overflow-hidden rounded-full bg-accent/10">
              <span className="block h-full w-1/2 animate-pulse rounded-full bg-accent/60" />
            </span>
          ) : isComplete ? (
            <CheckCircle2 className="ml-auto h-3.5 w-3.5 shrink-0 text-accent/55" aria-hidden />
          ) : null}
        </div>

        {showStatus ? (
          <p className="mt-1.5 pl-3.5 text-[13px] leading-5 text-text-300 spot-shimmer-text">
            {isActive ? statusDisplayed : topic.statusLine}
            {isActive && statusDisplayed.length < (topic.statusLine?.length ?? 0) ? (
              <span className="spot-brand-step-cursor" aria-hidden />
            ) : null}
          </p>
        ) : null}

        {topic.findings.length > 0 ? (
          <div className="mt-1 pl-3.5">
            <TopicFindingRotator sentences={topic.findings} active={isActive} done={isComplete} />
          </div>
        ) : null}
      </div>
    </li>
  );
}

type BrandThinkingCardProps = {
  payload: ThinkingPayload;
  brandProfile?: BrandProfile | null;
};

type TopicSpotlight = {
  top: number;
  height: number;
  visible: boolean;
};

export function BrandThinkingCard({ payload, brandProfile: _brandProfile = null }: BrandThinkingCardProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { steps, done } = payload;
  const listRef = useRef<HTMLUListElement>(null);
  const openedAlreadyCompleteRef = useRef(done);
  const [activeIndex, setActiveIndex] = useState(0);
  const [revealAll, setRevealAll] = useState(() => done);
  const [spotlight, setSpotlight] = useState<TopicSpotlight>({ top: 0, height: 0, visible: false });

  // Profile fills every topic at once if applied while done — use steps only for the sequential UI.
  const topics = useMemo(() => buildBrandTopics(steps, false, null), [steps]);

  const topicsById = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics]);

  const activeTopicId = BRAND_TOPIC_ORDER[activeIndex];
  const activeTopic = topicsById.get(activeTopicId);

  const activeAdvanceKey = revealAll
    ? 'revealed'
    : done
      ? `playback:${activeIndex}`
      : activeTopic
        ? `${activeTopicId}:${activeTopic.findings.length}:${activeTopic.isScanning ? 1 : 0}`
        : `${activeTopicId}:waiting`;

  useEffect(() => {
    if (steps.length === 0 && !done) {
      setActiveIndex(0);
      setRevealAll(false);
      openedAlreadyCompleteRef.current = false;
    }
  }, [steps.length, done]);

  useEffect(() => {
    if (done && openedAlreadyCompleteRef.current) {
      setRevealAll(true);
      setActiveIndex(Math.max(0, BRAND_TOPIC_ORDER.length - 1));
      return;
    }
    if (!done) {
      setRevealAll(false);
      openedAlreadyCompleteRef.current = false;
    }
  }, [done]);

  const pipelineIds = useMemo(() => {
    if (revealAll) {
      return BRAND_TOPIC_ORDER.filter((id) => topicsById.has(id));
    }
    return BRAND_TOPIC_ORDER.slice(0, activeIndex + 1);
  }, [activeIndex, revealAll, topicsById]);

  const pipelineRows = useMemo(
    () =>
      pipelineIds.map((id, index) => {
        const row = resolvePipelineTopic(id, topicsById.get(id), index, activeIndex, revealAll);
        return {
          topic: row,
          isActive: !revealAll && index === activeIndex,
          isComplete: revealAll || index < activeIndex,
          isEntering: !revealAll && index === activeIndex && index === pipelineIds.length - 1,
        };
      }),
    [pipelineIds, topicsById, activeIndex, revealAll],
  );

  useEffect(() => {
    if (revealAll || openedAlreadyCompleteRef.current) return undefined;

    if (activeIndex >= BRAND_TOPIC_ORDER.length - 1) {
      if (done) {
        const timer = window.setTimeout(() => setRevealAll(true), STEP_HANDOFF_MS);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }

    if (!shouldAdvancePipeline(activeIndex, topicsById, done)) {
      return undefined;
    }

    const delay = done
      ? 420
      : !activeTopic
        ? PLACEHOLDER_DWELL_MS
        : STEP_HANDOFF_MS;

    const timer = window.setTimeout(() => {
      setActiveIndex((index) => Math.min(BRAND_TOPIC_ORDER.length - 1, index + 1));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [activeIndex, activeAdvanceKey, done, revealAll, topicsById]);

  const updateSpotlight = useCallback(() => {
    const list = listRef.current;
    if (!list || collapsed || revealAll || !activeTopicId) {
      setSpotlight((current) => ({ ...current, visible: false }));
      return;
    }

    const row = list.querySelector<HTMLLIElement>(`[data-topic-id="${activeTopicId}"]`);
    if (!row) {
      setSpotlight((current) => ({ ...current, visible: false }));
      return;
    }

    setSpotlight({
      top: row.offsetTop,
      height: row.offsetHeight,
      visible: true,
    });
  }, [activeTopicId, collapsed, revealAll]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(updateSpotlight);
    return () => window.cancelAnimationFrame(frame);
  }, [updateSpotlight, pipelineRows, activeIndex]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;

    const observer = new ResizeObserver(() => updateSpotlight());
    observer.observe(list);
    list.querySelectorAll('[data-topic-id]').forEach((row) => observer.observe(row));

    return () => observer.disconnect();
  }, [updateSpotlight, pipelineRows]);

  useEffect(() => {
    if (collapsed || !listRef.current || !activeTopicId) return;
    const row = listRef.current.querySelector<HTMLLIElement>(`[data-topic-id="${activeTopicId}"]`);
    row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const frame = window.requestAnimationFrame(updateSpotlight);
    return () => window.cancelAnimationFrame(frame);
  }, [activeTopicId, collapsed, pipelineIds.length, updateSpotlight]);

  const analyzing = !revealAll && !done;
  const expandList = revealAll || pipelineRows.length >= 5;

  return (
    <div className="spot-fade-in" data-spot-brand-thinking="v4">
      <div
        className={cn(
          'max-w-[88%] flex-1 rounded-[1.35rem] p-[1.5px] transition-shadow duration-500 ease-out',
          analyzing ? 'spot-brand-thinking-shell--active' : 'bg-accent/25',
        )}
      >
        <div className="flex flex-col rounded-[1.25rem] bg-gradient-to-br from-white via-[#fffaf6] to-[#fff4eb] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {analyzing ? <SpotOrbitSpinner size="sm" className="shrink-0" /> : null}
              <p
                className={cn(
                  'truncate text-xs font-semibold uppercase tracking-[0.18em]',
                  analyzing ? 'spot-brand-thinking-label' : 'text-accent',
                )}
              >
                {revealAll ? 'Brand analysis complete' : 'Analysing your brand…'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {revealAll && <CheckCircle2 className="h-4 w-4 text-accent" />}
              {pipelineIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => !c)}
                  className="rounded-md p-0.5 text-text-400 transition hover:text-text-200"
                  aria-label={collapsed ? 'Expand' : 'Collapse'}
                >
                  {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>

          {!collapsed && pipelineRows.length > 0 && (
            <ul
              ref={listRef}
              className={cn(
                'relative mt-3 space-y-2 pr-0.5',
                expandList ? 'overflow-visible' : 'spot-hide-scrollbar max-h-[min(280px,42vh)] overflow-y-auto',
              )}
            >
              {analyzing && spotlight.visible ? (
                <div
                  aria-hidden
                  className="spot-brand-topic-spotlight pointer-events-none absolute right-0 left-0 z-0 rounded-xl transition-[top,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ top: spotlight.top, height: spotlight.height }}
                />
              ) : null}
              {pipelineRows.map(({ topic, isActive, isComplete, isEntering }) => (
                <BrandTopicRow
                  key={topic.id}
                  topic={topic}
                  isActive={isActive}
                  isComplete={isComplete}
                  isEntering={isEntering}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
