import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RevealText } from '../motion/RevealText';
import { NavPage } from './Navbar';

gsap.registerPlugin(ScrollTrigger);

export interface SectionShellProps {
  id: NavPage;
  indexLabel: string;
  eyebrowTag?: string;
  heading: string | string[];
  headingAs?: 'h1' | 'h2';
  immediateHeading?: boolean;
  headerRight?: React.ReactNode;
  disableExitParallax?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Wraps each existing ASTRAVIGIL dashboard view in a continuous-scroll narrative section:
 * - Section index ("01 / 05") in `.eyebrow` style
 * - `<RevealText>` condensed uppercase `.display` heading
 * - Existing page component preserved intact inside `[data-section-content]`
 * - GPU-only card stagger on enter (y: 40 -> 0, opacity: 0 -> 1, 0.08s stagger)
 * - Gentle 6% upward drift + fade as the section exits the viewport
 * - `prefers-reduced-motion`: no scrub/pinning/drift; clean fade-in only
 */
export const SectionShell: React.FC<SectionShellProps> = ({
  id,
  indexLabel,
  eyebrowTag,
  heading,
  headingAs = 'h2',
  immediateHeading = false,
  headerRight,
  disableExitParallax = false,
  className = '',
  children,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const contentEl = contentRef.current;
    if (!sectionEl || !contentEl) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      // Collect top-level panels inside this section (excluding elements animated by specialized transitions)
      const cards = Array.from(
        contentEl.querySelectorAll<HTMLElement>('.glass-fade, .glass-surface, [data-stagger-card]')
      ).filter(
        (node) =>
          !node.hasAttribute('data-transition-catalogue') &&
          !node.hasAttribute('data-no-stagger') &&
          !node.closest('[role="dialog"]')
      );

      if (prefersReduced) {
        gsap.fromTo(
          contentEl,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.45,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top 90%',
              once: true,
            },
          }
        );
        return;
      }

      if (cards.length > 0 && !immediateHeading) {
        gsap.fromTo(
          cards,
          {
            y: 40,
            opacity: 0,
            willChange: 'transform, opacity',
          },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            stagger: 0.08,
            clearProps: 'willChange',
            scrollTrigger: {
              trigger: contentEl,
              start: 'top 95%',
              once: true,
              fastScrollEnd: true,
            },
          }
        );
      }

      // Leaving transition: previous section's content gently fades & drifts up ~6%
      if (!disableExitParallax) {
        gsap.to(contentEl, {
          yPercent: -6,
          opacity: 0.58,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionEl,
            start: 'bottom 80%',
            end: 'bottom 10%',
            scrub: 0.5,
          },
        });
      }
    }, sectionEl);

    return () => {
      ctx.revert();
    };
  }, [immediateHeading, disableExitParallax]);

  const headingLines = Array.isArray(heading) ? heading : undefined;
  const headingText = typeof heading === 'string' ? heading : undefined;

  return (
    <section
      ref={sectionRef}
      id={id}
      data-section={id}
      aria-labelledby={`section-heading-${id}`}
      className={`relative w-full scroll-mt-20 pt-10 sm:pt-14 pb-16 sm:pb-24 sm:pr-10 lg:pr-12 ${className}`}
    >
      {/* Section Header Band — Consistent max-w-[1440px] left edge across all sections (above floating globe layer) */}
      <div className="relative z-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mb-6 sm:mb-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2.5 text-left">
            <div className="flex items-center gap-3">
              <span className="eyebrow text-[#22d3ee] font-mono">{indexLabel}</span>
              <span className="h-px w-8 bg-white/20" aria-hidden="true" />
              {eyebrowTag && <span className="eyebrow">{eyebrowTag}</span>}
            </div>

            <div id={`section-heading-${id}`}>
              <RevealText
                as={headingAs}
                immediate={immediateHeading}
                lines={headingLines}
                className="display !text-[clamp(1.15rem,3.4vw,2.65rem)]"
              >
                {headingText}
              </RevealText>
            </div>
          </div>

          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
      </div>

      {/* Existing Page Component Content (Untouched) */}
      <div ref={contentRef} data-section-content={id} className="w-full">
        {children}
      </div>

      {/* Subtle fading hairline separating narrative sections */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-20">
        <div className="divider-h" aria-hidden="true" />
      </div>
    </section>
  );
};
