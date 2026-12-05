import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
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

interface NavLinksTrackProps {
  id: string;
  ariaLabel: string;
  currentPage: NavPage;
  activeAlertCount: number;
  className: string;
  linkClassName?: string;
  showBadges?: boolean;
  onSelectPage: (page: NavPage) => void;
}

const NavLinksTrack: React.FC<NavLinksTrackProps> = ({
  id,
  ariaLabel,
  currentPage,
  activeAlertCount,
  className,
  linkClassName = '',
  showBadges = false,
  onSelectPage,
}) => {
  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  const moveTo = useCallback((el: HTMLElement | null) => {
    const navEl = navRef.current;
    const indicatorEl = indicatorRef.current;
    if (!navEl || !indicatorEl || !el) return;
    const navRect = navEl.getBoundingClientRect();
    const linkRect = el.getBoundingClientRect();
    if (linkRect.width <= 0) return;

    const x = linkRect.left - navRect.left;
    const w = linkRect.width;
    indicatorEl.style.setProperty('--x', `${x.toFixed(2)}px`);
    indicatorEl.style.setProperty('--w', `${w.toFixed(2)}px`);
    indicatorEl.classList.add('ready');
  }, []);

  const syncToActive = useCallback(() => {
    moveTo(linkRefs.current[currentPage] || null);
  }, [currentPage, moveTo]);

  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    syncToActive();

    const handleResize = () => syncToActive();
    const handleHashChange = () => syncToActive();

    window.addEventListener('resize', handleResize);
    window.addEventListener('hashchange', handleHashChange);

    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) syncToActive();
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncToActive()) : null;
    resizeObserver?.observe(navEl);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('hashchange', handleHashChange);
      resizeObserver?.disconnect();
    };
  }, [syncToActive, activeAlertCount]);

  const handleNavFocusOut = (e: React.FocusEvent<HTMLElement>) => {
    const navEl = navRef.current;
    if (!navEl || !navEl.contains(e.relatedTarget as Node | null)) {
      syncToActive();
    }
  };

  return (
    <nav
      ref={navRef}
      id={id}
      aria-label={ariaLabel}
      onMouseLeave={syncToActive}
      onBlur={handleNavFocusOut}
      className={`nav-links ${className}`}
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
            onClick={(e) => {
              e.preventDefault();
              onSelectPage(item.id);
            }}
            onMouseEnter={(e) => moveTo(e.currentTarget)}
            onFocus={(e) => moveTo(e.currentTarget)}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 font-light whitespace-nowrap ${linkClassName}`}
          >
            <span>{item.label}</span>
            {showBadges && item.hasBadge && activeAlertCount > 0 && (
              <span className="text-[13px] font-light font-data opacity-80">
                ({activeAlertCount})
              </span>
            )}
          </a>
        );
      })}
      <span ref={indicatorRef} className="nav-indicator" aria-hidden="true" />
    </nav>
  );
};

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onSelectPage,
  activeAlertCount,
}) => {
  const { overallFidelity, isWakingUp } = useOrbitalIntelligence();

  const fidelityDotClass =
    overallFidelity === 'Live'
      ? 'bg-[var(--risk-routine)]'
      : overallFidelity === 'Snapshot' || overallFidelity === 'Partial'
      ? 'bg-[var(--risk-elevated)]'
      : 'bg-[var(--text-2)]';

  const fidelityLabel = overallFidelity;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[88px] pointer-events-none bg-transparent">
      {/* Seamless 88px top-to-bottom fading backdrop so scrolled titles never ghost through header */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'linear-gradient(to bottom, rgba(8, 6, 5, 1) 0%, rgba(8, 6, 5, 0.96) 38%, rgba(8, 6, 5, 0.78) 72%, rgba(8, 6, 5, 0) 100%)',
        }}
      />
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-2.5 md:pt-0 md:h-16 flex flex-col md:flex-row md:items-center justify-between gap-1.5 md:gap-4">
        {/* Top Row on Mobile / Left Group on Desktop */}
        <div className="flex items-center justify-between md:justify-start gap-6 sm:gap-10 min-w-0 md:flex-1">
          <div className="relative shrink-0">
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                onSelectPage('overview');
              }}
              className="pointer-events-auto flex items-center gap-3 shrink-0 text-left focus-visible:outline-none"
            >
              <span className="nav-logo text-[13px] sm:text-[14px] font-light tracking-[0.15em] text-[var(--text)]">
                ASTRAVIGIL
              </span>
              <span className="inline-flex items-center gap-1.5 text-[12px] sm:text-[13px] font-light text-[var(--text-2)]">
                <span className={`w-2 h-2 rounded-full ${fidelityDotClass}`} />
                <span>{fidelityLabel}</span>
              </span>
            </a>
            {isWakingUp && overallFidelity !== 'Live' && (
              <span className="hidden md:block absolute left-0 top-full mt-0.5 whitespace-nowrap text-[11px] font-light text-[var(--text-3)] pointer-events-none">
                Connecting to live data…
              </span>
            )}
          </div>

          {/* Desktop Nav Links with Single Sliding Indicator */}
          <NavLinksTrack
            id="navLinks"
            ariaLabel="Section navigation"
            currentPage={currentPage}
            activeAlertCount={activeAlertCount}
            onSelectPage={onSelectPage}
            showBadges={true}
            className="hidden md:flex gap-7 min-w-0 pointer-events-auto"
            linkClassName="text-[14px]"
          />

          {/* Mobile Right Link */}
          <a
            href="#risk"
            onClick={(e) => {
              e.preventDefault();
              onSelectPage('risk');
            }}
            className="md:hidden pointer-events-auto link-shift group text-[13px] font-light text-[var(--text)] whitespace-nowrap"
          >
            <span>Risk Console</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
              strokeWidth={1.5}
            />
          </a>
        </div>

        {/* Mobile Second Row with Single Sliding Indicator */}
        <NavLinksTrack
          id="navLinksMobile"
          ariaLabel="Mobile section navigation"
          currentPage={currentPage}
          activeAlertCount={activeAlertCount}
          onSelectPage={onSelectPage}
          showBadges={false}
          className="flex md:hidden justify-between gap-2 pt-1 pointer-events-auto"
          linkClassName="text-[12px]"
        />

        {/* Desktop Right: Plain Text Link with Small Arrow */}
        <div className="hidden md:flex items-center shrink-0">
          <a
            href="#risk"
            onClick={(e) => {
              e.preventDefault();
              onSelectPage('risk');
            }}
            className="pointer-events-auto link-shift group text-[14px] font-light text-[var(--text)] whitespace-nowrap"
          >
            <span>Risk Console</span>
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
              strokeWidth={1.5}
            />
          </a>
        </div>
      </div>
    </header>
  );
};
