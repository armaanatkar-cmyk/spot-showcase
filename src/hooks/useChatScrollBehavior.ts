import { useCallback, useEffect, useRef, useState } from 'react';

const NEAR_BOTTOM_THRESHOLD_PX = 100;
const BOTTOM_SENTINEL_ROOT_MARGIN = '0px 0px 100px 0px';

export function useChatScrollBehavior(options: {
  scrollDeps: unknown[];
  freezeScroll: boolean;
}) {
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [pendingActivityCount, setPendingActivityCount] = useState(0);

  const applyNearBottom = useCallback((near: boolean) => {
    isNearBottomRef.current = near;
    setIsNearBottom(near);
    if (near) setPendingActivityCount(0);
  }, []);

  const readNearBottomFromScroll = useCallback(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return true;
    const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    return distance <= NEAR_BOTTOM_THRESHOLD_PX;
  }, []);

  const handleScroll = useCallback(() => {
    applyNearBottom(readNearBottomFromScroll());
  }, [applyNearBottom, readNearBottomFromScroll]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const viewport = scrollViewportRef.current;
    if (viewport) {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior });
    } else {
      chatBottomRef.current?.scrollIntoView({ behavior, block: 'end' });
    }
    applyNearBottom(true);
  }, [applyNearBottom]);

  const bindScrollViewport = useCallback(
    (node: HTMLDivElement | null) => {
      scrollViewportRef.current = node;
      if (node) handleScroll();
    },
    [handleScroll],
  );

  useEffect(() => {
    const root = scrollViewportRef.current;
    const sentinel = chatBottomRef.current;
    if (!root || !sentinel) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) applyNearBottom(entry.isIntersecting);
      },
      { root, rootMargin: BOTTOM_SENTINEL_ROOT_MARGIN, threshold: 0 },
    );

    observer.observe(sentinel);
    root.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    const resizeObserver = new ResizeObserver(handleScroll);
    resizeObserver.observe(root);
    if (sentinel.parentElement) resizeObserver.observe(sentinel.parentElement);

    return () => {
      observer.disconnect();
      root.removeEventListener('scroll', handleScroll);
      resizeObserver.disconnect();
    };
  }, [applyNearBottom, handleScroll, ...options.scrollDeps]);

  useEffect(() => {
    if (isNearBottomRef.current) {
      setPendingActivityCount(0);
      if (!options.freezeScroll) {
        const viewport = scrollViewportRef.current;
        if (viewport) {
          viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
        } else {
          chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
      }
      return;
    }

    setPendingActivityCount(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scrollDeps is the intentional trigger bundle
  }, [...options.scrollDeps, options.freezeScroll]);

  const showNewActivityPill = pendingActivityCount > 0 && !isNearBottom;

  return {
    chatBottomRef,
    bindScrollViewport,
    isNearBottom,
    showNewActivityPill,
    pendingActivityCount,
    scrollToBottom,
    handleScroll,
  };
}
