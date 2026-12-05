import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ScrollFadeContainerProps {
  children: React.ReactNode;
  className?: string;
  fadeToColor?: string;
  lenisPrevent?: boolean;
}

/**
 * Scrollable container with hidden scrollbars and a soft 40px bottom fade
 * shown only while additional content remains below.
 */
export const ScrollFadeContainer: React.FC<ScrollFadeContainerProps> = ({
  children,
  className = '',
  fadeToColor = 'var(--bg)',
  lenisPrevent = true,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
    setHasMoreBelow(remaining > 6);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkScroll) : null;
    resizeObserver?.observe(el);

    const raf = requestAnimationFrame(checkScroll);
    return () => {
      cancelAnimationFrame(raf);
      resizeObserver?.disconnect();
    };
  }, [checkScroll, children]);

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        {...(lenisPrevent ? { 'data-lenis-prevent': true } : {})}
        className={`overflow-y-auto overscroll-contain ${className}`}
      >
        {children}
      </div>

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 transition-opacity duration-300 ${
          hasMoreBelow ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: `linear-gradient(to bottom, transparent 0%, ${fadeToColor} 95%)`,
        }}
      />
    </div>
  );
};
