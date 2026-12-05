import React, { useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactNode;
  delayIndex?: number;
  className?: string;
}

/**
 * Scroll-triggered fade + translateY(10px -> 0) reveal using IntersectionObserver (once only),
 * staggered by 80ms between siblings.
 */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  delayIndex = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const staggerMs =
    typeof window !== 'undefined' && window.innerWidth < 768 ? delayIndex * 50 : delayIndex * 80;

  return (
    <div
      ref={ref}
      data-visible={visible ? 'true' : 'false'}
      style={{ transitionDelay: `${staggerMs}ms` }}
      className={`scroll-reveal-item ${className}`}
    >
      {children}
    </div>
  );
};
