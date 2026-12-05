import React, { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  formatLocale?: boolean;
  suffix?: string;
  className?: string;
  fromZeroOnMount?: boolean;
}

/**
 * GPU-friendly requestAnimationFrame count-up with IntersectionObserver (once on scroll entry)
 * and re-count when value changes. Respects prefers-reduced-motion.
 */
export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  durationMs = 1200,
  formatLocale = false,
  suffix = '',
  className = '',
  fromZeroOnMount = true,
}) => {
  const elRef = useRef<HTMLSpanElement | null>(null);
  const hasEnteredRef = useRef<boolean>(false);
  const prevValueRef = useRef<number>(fromZeroOnMount ? 0 : value);

  const [inView, setInView] = useState<boolean>(false);
  const [displayValue, setDisplayValue] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return value;
    }
    return fromZeroOnMount ? 0 : value;
  });

  useEffect(() => {
    const el = elRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    const startVal = !hasEnteredRef.current ? (fromZeroOnMount ? 0 : value) : prevValueRef.current;
    hasEnteredRef.current = true;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const duration = isMobile ? Math.min(durationMs, 850) : durationMs;

    if (startVal === value) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3); // easeOut cubic
      const current = Math.round(startVal + (value - startVal) * eased);
      setDisplayValue(current);

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevValueRef.current = value;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      prevValueRef.current = value;
    };
  }, [value, inView, durationMs, fromZeroOnMount]);

  const formatted = formatLocale ? displayValue.toLocaleString() : String(displayValue);

  return (
    <span ref={elRef} className={className}>
      {formatted}
      {suffix}
    </span>
  );
};
