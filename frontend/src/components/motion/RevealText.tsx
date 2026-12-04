import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface RevealTextProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'div';
  children?: string | string[];
  lines?: string[];
  className?: string;
  lineClassName?: string;
  /** Animate on mount rather than waiting for scroll entry (use for above-the-fold hero headings) */
  immediate?: boolean;
  delay?: number;
  start?: string;
  once?: boolean;
}

/**
 * Splits a heading into masked lines and slides each line upward via GPU-only
 * transform + opacity (0.9s ease-out, 0.08s stagger on enter).
 * Respects `prefers-reduced-motion: reduce`.
 */
export const RevealText: React.FC<RevealTextProps> = ({
  as = 'h2',
  children,
  lines: explicitLines,
  className = '',
  lineClassName = '',
  immediate = false,
  delay = 0,
  start = 'top 88%',
  once = true,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);

  // Explicit lines from prop, string[], or newline-delimited string
  const preSplitLines = useMemo<string[] | null>(() => {
    if (explicitLines && explicitLines.length > 0) return explicitLines;
    if (Array.isArray(children)) return children.filter(Boolean);
    if (typeof children === 'string' && children.includes('\n')) {
      return children
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }
    return null;
  }, [explicitLines, children]);

  const rawText = useMemo(() => {
    if (preSplitLines) return preSplitLines.join(' ');
    return typeof children === 'string' ? children : '';
  }, [preSplitLines, children]);

  const [measuredLines, setMeasuredLines] = useState<string[]>(() =>
    preSplitLines ?? (rawText ? [rawText] : [])
  );

  // When given a single wrapping string without explicit line breaks, measure visual lines
  useLayoutEffect(() => {
    if (preSplitLines) {
      setMeasuredLines(preSplitLines);
      return;
    }
    if (!rawText) {
      setMeasuredLines([]);
      return;
    }

    const computeWrappedLines = () => {
      const probe = measureRef.current;
      if (!probe) return;
      const wordSpans = Array.from(probe.querySelectorAll<HTMLSpanElement>('[data-word]'));
      if (wordSpans.length === 0) return;

      const grouped: string[] = [];
      let currentTop: number | null = null;
      let currentLine: string[] = [];

      for (const span of wordSpans) {
        const top = Math.round(span.offsetTop);
        const word = span.textContent ?? '';
        if (currentTop === null || Math.abs(top - currentTop) <= 4) {
          currentTop = currentTop ?? top;
          currentLine.push(word);
        } else {
          grouped.push(currentLine.join(' '));
          currentLine = [word];
          currentTop = top;
        }
      }
      if (currentLine.length > 0) {
        grouped.push(currentLine.join(' '));
      }

      setMeasuredLines((prev) => {
        if (prev.length === grouped.length && prev.every((v, idx) => v === grouped[idx])) {
          return prev;
        }
        return grouped;
      });
    };

    computeWrappedLines();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(computeWrappedLines) : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    document.fonts?.ready?.then(computeWrappedLines);

    return () => {
      resizeObserver?.disconnect();
    };
  }, [preSplitLines, rawText]);

  // GSAP ScrollTrigger reveal: transform + opacity only, 0.9s ease-out, 0.08s stagger
  useEffect(() => {
    const el = containerRef.current;
    if (!el || measuredLines.length === 0) return;

    const lineNodes = el.querySelectorAll<HTMLElement>('[data-reveal-line]');
    if (lineNodes.length === 0) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      gsap.set(lineNodes, { yPercent: 0, opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        lineNodes,
        {
          yPercent: 108,
          opacity: 0,
          willChange: 'transform, opacity',
        },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.08,
          delay,
          clearProps: 'willChange',
          ...(immediate
            ? {}
            : {
                scrollTrigger: {
                  trigger: el,
                  start,
                  once,
                },
              }),
        }
      );
    }, el);

    return () => {
      ctx.revert();
    };
  }, [measuredLines, immediate, delay, start, once]);

  const Component = as;
  const words = useMemo(() => (preSplitLines ? [] : rawText.split(/\s+/).filter(Boolean)), [
    preSplitLines,
    rawText,
  ]);

  return (
    <Component
      ref={containerRef as React.RefObject<never>}
      aria-label={rawText}
      className={`relative ${className}`}
    >
      {/* Hidden inline word probe used only when auto-measuring wrapped lines */}
      {!preSplitLines && words.length > 0 && (
        <span
          ref={measureRef}
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-x-0 top-0 select-none"
        >
          {words.map((word, idx) => (
            <React.Fragment key={`${word}-${idx}`}>
              <span data-word className="inline-block">
                {word}
              </span>
              {idx < words.length - 1 ? ' ' : ''}
            </React.Fragment>
          ))}
        </span>
      )}

      {/* Masked line wrappers */}
      {measuredLines.map((line, idx) => (
        <span
          key={`${idx}-${line}`}
          aria-hidden="true"
          className="block overflow-hidden pb-[0.06em] -mb-[0.06em]"
        >
          <span
            data-reveal-line
            className={`block ${lineClassName}`}
          >
            {line}
          </span>
        </span>
      ))}
    </Component>
  );
};
