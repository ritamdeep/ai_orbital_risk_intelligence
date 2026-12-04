import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Orbit, ArrowUpRight } from 'lucide-react';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';

export type NavPage = 'overview' | 'satellites' | 'risk' | 'impact' | 'alerts';

interface NavbarProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
  activeAlertCount: number;
}

const NAV_ITEMS: { id: NavPage; label: string; hasBadge?: boolean }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'satellites', label: 'Satellites' },
  { id: 'risk', label: 'Risk' },
  { id: 'impact', label: 'Impact' },
  { id: 'alerts', label: 'Alerts', hasBadge: true },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onSelectPage,
  activeAlertCount,
}) => {
  const { overallFidelity } = useOrbitalIntelligence();
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Partial<Record<NavPage, HTMLAnchorElement | null>>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measureIndicator = () => {
    const navEl = navRef.current;
    const activeEl = linkRefs.current[currentPage];
    if (!navEl || !activeEl) return;
    const navRect = navEl.getBoundingClientRect();
    const linkRect = activeEl.getBoundingClientRect();
    setIndicator({
      left: linkRect.left - navRect.left + navEl.scrollLeft,
      width: linkRect.width,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    measureIndicator();
  }, [currentPage, activeAlertCount]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicator);
    document.fonts?.ready?.then(measureIndicator);
    return () => window.removeEventListener('resize', measureIndicator);
  }, [currentPage]);

  const fidelityDotClass =
    overallFidelity === 'Live'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.85)]'
      : overallFidelity === 'Partial'
      ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]'
      : 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)]';

  const fidelityLabel =
    overallFidelity === 'Live'
      ? 'LIVE TELEMETRY'
      : overallFidelity === 'Partial'
      ? 'HYBRID FEED'
      : 'SIMULATED';

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, page: NavPage) => {
    e.preventDefault();
    onSelectPage(page);
  };

  return (
    <header className="sticky top-0 z-50 bg-[#040714]/78 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Left Group: Brand Logo immediately followed by Nav Links */}
        <div className="flex items-center gap-4 sm:gap-7 lg:gap-9 min-w-0 flex-1">
          <a
            href="#overview"
            onClick={(e) => handleAnchorClick(e, 'overview')}
            className="flex items-center gap-2.5 sm:gap-3 shrink-0 group text-left focus-visible:outline-none"
          >
            <span className="w-8 h-8 border border-cyan-400/45 bg-cyan-500/10 flex items-center justify-center text-cyan-300 transition-colors duration-200 group-hover:border-cyan-300 group-hover:bg-cyan-400/20">
              <Orbit className="w-4 h-4" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="nav-logo text-[clamp(0.8rem,2.4vw,1.1rem)] font-normal uppercase tracking-[0.2em] text-white">
                ASTRAVIGIL
              </span>
              <span className="mt-1 hidden md:inline-flex items-center gap-1.5 text-[9px] font-sans uppercase tracking-[0.24em] text-[#8fa3c4]">
                <span className={`w-1.5 h-1.5 rounded-full ${fidelityDotClass}`} />
                <span>{fidelityLabel}</span>
              </span>
            </span>
          </a>

          {/* Tiny Uppercase Anchor Links positioned directly after the logo on the left */}
          <nav
            ref={navRef}
            aria-label="Section navigation"
            className="relative flex items-center justify-start gap-4 sm:gap-6 lg:gap-7 overflow-x-auto py-1 min-w-0"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <a
                  key={item.id}
                  ref={(el) => {
                    linkRefs.current[item.id] = el;
                  }}
                  href={`#${item.id}`}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`relative py-1.5 inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-sans font-semibold uppercase tracking-[0.2em] sm:tracking-[0.22em] whitespace-nowrap transition-colors duration-200 ${
                    isActive ? 'text-white' : 'text-[#f8fafc]/55 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.hasBadge && activeAlertCount > 0 && (
                    <span className="font-mono text-[10px] tracking-normal text-[#ff5c6c] font-semibold">
                      [{activeAlertCount}]
                    </span>
                  )}
                </a>
              );
            })}

            {/* Single GPU-composited sliding underline that tracks scroll position */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 bottom-0 h-[1.5px] w-px bg-[#22d3ee] shadow-[0_0_10px_rgba(34,211,238,0.85)] origin-left transition-[transform,opacity] duration-300 ease-out"
              style={{
                opacity: indicator.ready ? 1 : 0,
                transform: `translate3d(${indicator.left}px, 0, 0) scaleX(${indicator.width})`,
              }}
            />
          </nav>
        </div>

        {/* Far Right: Outlined Button That Fills on Hover -> Smooth-scrolls to Risk */}
        <div className="flex items-center shrink-0">
          <a
            href="#risk"
            onClick={(e) => handleAnchorClick(e, 'risk')}
            className="btn-nav-outline !px-2.5 sm:!px-4"
          >
            <span className="hidden sm:inline">Risk Console</span>
            <span className="sm:hidden">Risk</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </header>
  );
};
