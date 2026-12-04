import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import Lenis from 'lenis';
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
  lenis: Lenis | null;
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
 * Single scroll-loop provider wiring Lenis directly into GSAP's ticker and ScrollTrigger.
 * Automatically falls back to native scroll when `prefers-reduced-motion: reduce` is set.
 */
export const SmoothScrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lenisRef = useRef<Lenis | null>(null);
  const [lenisInstance, setLenisInstance] = useState<Lenis | null>(null);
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

    return () => {
      motionQuery.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Respect prefers-reduced-motion: disable Lenis inertia, keep native scroll + ScrollTrigger
    if (isReducedMotion) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
        setLenisInstance(null);
      }
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
    });

    lenisRef.current = lenis;
    setLenisInstance(lenis);

    // Single scroll loop: Lenis emits scroll -> updates ScrollTrigger; GSAP ticker drives Lenis RAF
    const onLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', onLenisScroll);

    const onGsapTick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onGsapTick);
    gsap.ticker.lagSmoothing(0);

    // Pause scroll updates when tab is hidden
    const handleVisibility = () => {
      if (document.hidden) {
        lenis.stop();
      } else {
        lenis.start();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Ensure ScrollTrigger measurements are accurate once Google Fonts finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        ScrollTrigger.refresh();
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      gsap.ticker.remove(onGsapTick);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      lenisRef.current = null;
      setLenisInstance(null);
    };
  }, [isReducedMotion]);

  const scrollTo = useCallback(
    (target: number | string | HTMLElement, options?: ScrollToOptions) => {
      const lenis = lenisRef.current;
      if (lenis && !isReducedMotion) {
        lenis.scrollTo(target, {
          offset: options?.offset ?? 0,
          immediate: options?.immediate ?? false,
          duration: options?.duration,
          easing: options?.easing,
        });
        return;
      }

      if (typeof target === 'number') {
        window.scrollTo({ top: target + (options?.offset ?? 0), behavior: 'auto' });
      } else {
        const el = typeof target === 'string' ? document.querySelector(target) : target;
        if (el instanceof HTMLElement) {
          const top = el.getBoundingClientRect().top + window.scrollY + (options?.offset ?? 0);
          window.scrollTo({ top, behavior: 'auto' });
        }
      }
    },
    [isReducedMotion]
  );

  const pause = useCallback(() => {
    lenisRef.current?.stop();
  }, []);

  const resume = useCallback(() => {
    lenisRef.current?.start();
  }, []);

  const refresh = useCallback(() => {
    ScrollTrigger.refresh();
  }, []);

  return (
    <SmoothScrollContext.Provider
      value={{
        lenis: lenisInstance,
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
