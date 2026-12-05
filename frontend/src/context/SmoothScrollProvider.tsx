import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface ScrollToOptions {
  offset?: number;
  immediate?: boolean;
  duration?: number;
  easing?: (t: number) => number;
}

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

interface SmoothScrollContextValue {
  lenis: null;
  isReducedMotion: boolean;
  scrollTo: (target: number | string | HTMLElement, options?: ScrollToOptions) => void;
  pause: () => void;
  resume: () => void;
  refresh: () => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  lenis: null,
  isReducedMotion: false,
  scrollTo: () => {},
  pause: () => {},
  resume: () => {},
  refresh: () => {},
});

/**
 * Native scroll coordinator wiring window scroll cleanly to GSAP ScrollTrigger,
 * allowing native CSS `scroll-behavior: smooth` + `scroll-snap-type: y proximity`.
 */
export const SmoothScrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReducedMotion, setIsReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionChange = (event: MediaQueryListEvent) => {
      setIsReducedMotion(event.matches);
    };
    motionQuery.addEventListener?.('change', handleMotionChange);

    const onScroll = () => ScrollTrigger.update();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.fonts?.ready?.then(() => ScrollTrigger.refresh());

    return () => {
      motionQuery.removeEventListener?.('change', handleMotionChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scrollTo = useCallback(
    (target: number | string | HTMLElement, options?: ScrollToOptions) => {
      if (typeof window === 'undefined') return;
      const behavior: ScrollBehavior =
        options?.immediate || isReducedMotion ? 'auto' : 'smooth';

      if (typeof target === 'number') {
        window.scrollTo({ top: target + (options?.offset ?? 0), behavior });
        return;
      }

      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el instanceof HTMLElement) {
        if (options?.offset !== undefined) {
          const top = el.getBoundingClientRect().top + window.scrollY + options.offset;
          window.scrollTo({ top, behavior });
        } else {
          // Respects CSS scroll-margin-top: 96px automatically
          el.scrollIntoView({ behavior, block: 'start' });
        }
      }
    },
    [isReducedMotion]
  );

  const pause = useCallback(() => {}, []);
  const resume = useCallback(() => {}, []);
  const refresh = useCallback(() => {
    ScrollTrigger.refresh();
  }, []);

  return (
    <SmoothScrollContext.Provider
      value={{
        lenis: null,
        isReducedMotion,
        scrollTo,
        pause,
        resume,
        refresh,
      }}
    >
      {children}
    </SmoothScrollContext.Provider>
  );
};

export function useSmoothScroll(): SmoothScrollContextValue {
  return useContext(SmoothScrollContext);
}
