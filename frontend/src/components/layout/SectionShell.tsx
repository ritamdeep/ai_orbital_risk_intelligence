import React, { useEffect, useRef, useState } from 'react';
import { NavPage } from './Navbar';
import { AnimatedHeading } from '../common/AnimatedHeading';

export interface SectionShellProps {
  id: NavPage;
  heading: string;
  headingAs?: 'h1' | 'h2';
  className?: string;
  children: React.ReactNode;
}

/**
 * Open minimal section container over the persistent warm obsidian + dimmed Earth backdrop.
 * Each section spans min-h-[100dvh], snaps cleanly, and enters smoothly via one-shot IntersectionObserver.
 */
export const SectionShell: React.FC<SectionShellProps> = ({
  id,
  heading,
  headingAs = 'h2',
  className = '',
  children,
}) => {
  const isOverview = id === 'overview';
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState<boolean>(() => {
    if (isOverview || typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (inView || isOverview) return;
    const el = contentRef.current;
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
      { threshold: 0.04 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView, isOverview]);

  return (
    <section
      id={id}
      data-section={id}
      aria-labelledby={`section-heading-${id}`}
      className={`relative w-full min-h-[100dvh] scroll-mt-[96px] snap-start flex flex-col justify-between pt-10 sm:pt-14 pb-12 sm:pb-16 ${
        isOverview ? 'pointer-events-none !pt-[88px] sm:!pt-[88px]' : 'pointer-events-auto'
      } ${className}`}
    >
      {/* Left readability gradient on non-Overview sections over dimmed background planet */}
      {!isOverview && (
        <div aria-hidden="true" className="section-readability-gradient" />
      )}

      {/* Single Left-Aligned Page Title */}
      <div className="pointer-events-auto relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 mb-6 sm:mb-8">
        <AnimatedHeading
          as={headingAs}
          id={`section-heading-${id}`}
          text={heading}
          immediate={isOverview}
          className="type-page-title text-left"
        />
      </div>

      {/* Main Content (one-shot fade/slide reveal on enter, never fades out abruptly) */}
      <div
        ref={contentRef}
        data-section-content={id}
        className={`relative z-10 w-full flex-1 flex flex-col ${
          isOverview ? '' : `section-reveal ${inView ? 'in-view' : ''}`
        }`}
      >
        {children}
      </div>

      {/* 1px Hairline Section Divider */}
      <div
        className={`relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 ${
          isOverview ? 'mt-4 sm:mt-6' : 'mt-12 sm:mt-16'
        }`}
      >
        <div className="divider-h" aria-hidden="true" />
      </div>
    </section>
  );
};
