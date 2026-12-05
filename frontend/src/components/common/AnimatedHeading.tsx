import React, { useEffect, useRef, useState } from 'react';

interface AnimatedHeadingProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  id?: string;
  text: string;
  className?: string;
  immediate?: boolean;
}

/**
 * Reveals a heading letter by letter (translateY 14px -> 0, blur 6px -> 0, 40ms stagger, total < 1.2s).
 * Words stay grouped so line wrapping stays natural at all viewport widths.
 */
export const AnimatedHeading: React.FC<AnimatedHeadingProps> = ({
  as: Tag = 'h2',
  id,
  text,
  className = '',
  immediate = false,
}) => {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) {
      setVisible(true);
      return;
    }

    if (immediate) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    if (typeof IntersectionObserver === 'undefined') {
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
      { threshold: 0.01, rootMargin: '0px 0px 40px 0px' }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [visible, immediate]);

  const words = text.split(' ');
  const nonSpaceCount = Math.max(1, text.replace(/\s+/g, '').length);
  const perLetterDelay = nonSpaceCount > 19 ? Math.floor(760 / nonSpaceCount) : 40;
  let globalIdx = 0;

  return (
    <Tag ref={ref} id={id} aria-label={text} className={className}>
      {words.map((word, wIdx) => (
        <React.Fragment key={`${word}-${wIdx}`}>
          <span className="inline-block whitespace-nowrap" aria-hidden="true">
            {Array.from(word).map((ch, cIdx) => {
              const delayMs = globalIdx * perLetterDelay;
              globalIdx += 1;
              return (
                <span
                  key={`${wIdx}-${cIdx}`}
                  className="heading-letter"
                  data-visible={visible ? 'true' : 'false'}
                  style={{ transitionDelay: `${delayMs}ms` }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
          {wIdx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
};
