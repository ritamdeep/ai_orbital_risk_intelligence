import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar, NavPage } from './components/layout/Navbar';
import { SectionShell } from './components/layout/SectionShell';
import { SectionProgressRail, CONTINUOUS_SECTIONS } from './components/layout/SectionProgressRail';
import { StarField } from './components/common/StarField';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { OverviewDashboard } from './components/overview/OverviewDashboard';
import { SatelliteIntelligenceView } from './components/satellite/SatelliteIntelligenceView';
import { RiskAnalysisView } from './components/risk/RiskAnalysisView';
import { MissionImpactView } from './components/impact/MissionImpactView';
import { AlertsCentre } from './components/alerts/AlertsCentre';
import { ConjunctionDossierDrawer } from './components/alerts/ConjunctionDossierDrawer';
import { DesignSystemTestPage } from './components/dev/DesignSystemTestPage';
import {
  OrbitalIntelligenceProvider,
  useOrbitalIntelligence,
} from './context/OrbitalIntelligenceContext';
import {
  SmoothScrollProvider,
  useSmoothScroll,
  easeInOutCubic,
} from './context/SmoothScrollProvider';
import { SCIENTIFIC_DISCLAIMERS } from './constants/disclaimers';
import { Info, AlertCircle, RefreshCw, Satellite as SatelliteIcon } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const VALID_SECTIONS = new Set<NavPage>(['overview', 'satellites', 'risk', 'impact', 'alerts']);

const SECTION_BG_TINTS: Record<NavPage, string> = {
  overview: '#081936',    // Deep space navy
  satellites: '#1f1448',  // Indigo-violet
  risk: '#1d1038',        // Deep purple-navy
  impact: '#082b38',      // Teal-navy
  alerts: '#2e1020',      // Dark space with warm coral tint
};

function updateHashSilently(sectionId: NavPage): void {
  if (typeof window === 'undefined') return;
  const targetHash = `#${sectionId}`;
  if (window.location.hash === targetHash) return;
  const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
  window.history.replaceState(null, '', nextUrl);
}

const AppContent: React.FC = () => {
  const [activeSection, setActiveSection] = useState<NavPage>(() => {
    if (typeof window === 'undefined') return 'overview';
    const raw = window.location.hash.replace('#', '') as NavPage;
    return VALID_SECTIONS.has(raw) ? raw : 'overview';
  });

  const [showDesignSystem, setShowDesignSystem] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.has('design-system') || params.get('test') === 'typography';
  });

  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const initialHashAppliedRef = useRef<boolean>(false);
  const programmaticScrollRef = useRef<boolean>(false);
  const programmaticTimerRef = useRef<number | null>(null);

  const { scrollTo, refresh } = useSmoothScroll();

  const {
    satellites,
    objects,
    conjunctions,
    selectedNoradId,
    selectedSatellite,
    selectedObject,
    selectedConjunction,
    selectedMissionProfile,
    aiBriefing,
    dossierConjunction,
    openDossier,
    closeDossier,
    loading,
    error,
    selectSatellite,
    selectConjunction,
    updateInvestigationStatus,
    refetchAll,
  } = useOrbitalIntelligence();

  const activeAlertCount = conjunctions.filter(
    (c) => c.investigation_status === 'UNREVIEWED' || c.investigation_status === 'UNDER_EVALUATION'
  ).length;

  // Smooth-scroll via Lenis (1.2s, ease-in-out) and update hash without jumping
  const scrollToSection = useCallback(
    (sectionId: NavPage, immediate = false) => {
      if (showDesignSystem) {
        setShowDesignSystem(false);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('design-system');
          url.searchParams.delete('test');
          url.hash = `#${sectionId}`;
          window.history.replaceState(null, '', url.toString());
        }
        window.requestAnimationFrame(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            scrollTo(el, { offset: -64, duration: 1.2, easing: easeInOutCubic, immediate });
          }
        });
        setActiveSection(sectionId);
        return;
      }

      const targetEl = document.getElementById(sectionId);
      if (!targetEl) return;

      setActiveSection(sectionId);
      updateHashSilently(sectionId);

      // Briefly guard against intermediate ScrollTriggers overwriting activeSection mid-flight
      programmaticScrollRef.current = true;
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
      programmaticTimerRef.current = window.setTimeout(
        () => {
          programmaticScrollRef.current = false;
        },
        immediate ? 100 : 1280
      );

      scrollTo(targetEl, {
        offset: -64,
        duration: 1.2,
        easing: easeInOutCubic,
        immediate,
      });
    },
    [showDesignSystem, scrollTo]
  );

  // Clean up programmatic scroll timer on unmount
  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  // Master continuous-scroll choreography: active tracking, single --bg-tint scrub, and apt transitions
  useEffect(() => {
    if (loading || error || showDesignSystem) return;
    const root = mainContainerRef.current;
    if (!root) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isDesktop = window.innerWidth >= 1024;

    const ctx = gsap.context(() => {
      // 1. Active link highlighting + silent URL hash sync per section
      CONTINUOUS_SECTIONS.forEach(({ id }) => {
        const sectionEl = document.getElementById(id);
        if (!sectionEl) return;

        ScrollTrigger.create({
          trigger: sectionEl,
          start: 'top 45%',
          end: 'bottom 45%',
          onEnter: () => {
            if (!programmaticScrollRef.current) {
              setActiveSection(id);
              updateHashSilently(id);
            }
            if (prefersReduced) {
              document.documentElement.style.setProperty('--bg-tint', SECTION_BG_TINTS[id]);
            }
          },
          onEnterBack: () => {
            if (!programmaticScrollRef.current) {
              setActiveSection(id);
              updateHashSilently(id);
            }
            if (prefersReduced) {
              document.documentElement.style.setProperty('--bg-tint', SECTION_BG_TINTS[id]);
            }
          },
        });
      });

      // 2. Single CSS variable (--bg-tint) scrubbed across sections as each enters
      if (!prefersReduced) {
        gsap.set(document.documentElement, { '--bg-tint': SECTION_BG_TINTS.overview });

        const transitions: { id: NavPage; from: string; to: string }[] = [
          { id: 'satellites', from: SECTION_BG_TINTS.overview, to: SECTION_BG_TINTS.satellites },
          { id: 'risk', from: SECTION_BG_TINTS.satellites, to: SECTION_BG_TINTS.risk },
          { id: 'impact', from: SECTION_BG_TINTS.risk, to: SECTION_BG_TINTS.impact },
          { id: 'alerts', from: SECTION_BG_TINTS.impact, to: SECTION_BG_TINTS.alerts },
        ];

        transitions.forEach(({ id, from, to }) => {
          const el = document.getElementById(id);
          if (!el) return;
          gsap.fromTo(
            document.documentElement,
            { '--bg-tint': from },
            {
              '--bg-tint': to,
              ease: 'none',
              immediateRender: false,
              scrollTrigger: {
                trigger: el,
                start: 'top 92%',
                end: 'top 25%',
                scrub: 0.6,
              },
            }
          );
        });
      }

      // 3. Overview -> Satellites: ONLY pin & scrub transition (desktop + non-reduced-motion)
      // Globe scales down and drifts left while Satellite Catalogue slides in from the right
      const overviewEl = document.getElementById('overview');
      const globeEl = overviewEl?.querySelector<HTMLElement>('[data-transition-globe]');
      const satellitesEl = document.getElementById('satellites');
      const catalogueEl = satellitesEl?.querySelector<HTMLElement>('[data-transition-catalogue]');

      if (!prefersReduced && isDesktop && overviewEl && globeEl) {
        gsap.to(globeEl, {
          scale: 0.58,
          xPercent: -48,
          yPercent: 4,
          opacity: 0.55,
          ease: 'none',
          scrollTrigger: {
            trigger: overviewEl,
            start: 'top 64px',
            end: '+=55%',
            pin: true,
            pinSpacing: true,
            scrub: 0.5,
            anticipatePin: 1,
          },
        });
      }

      if (satellitesEl && catalogueEl) {
        if (prefersReduced) {
          gsap.fromTo(
            catalogueEl,
            { opacity: 0 },
            {
              opacity: 1,
              duration: 0.45,
              scrollTrigger: { trigger: satellitesEl, start: 'top 85%', once: true },
            }
          );
        } else {
          gsap.fromTo(
            catalogueEl,
            { x: 72, opacity: 0, willChange: 'transform, opacity' },
            {
              x: 0,
              opacity: 1,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'willChange',
              scrollTrigger: {
                trigger: satellitesEl,
                start: 'top 82%',
                once: true,
              },
            }
          );
        }
      }

      // 4. Satellites -> Risk: Selected satellite's data card shrinks into Risk section header as context
      const riskEl = document.getElementById('risk');
      const riskContextEl = riskEl?.querySelector<HTMLElement>('[data-transition-risk-context]');
      if (riskEl && riskContextEl && !prefersReduced) {
        gsap.fromTo(
          riskContextEl,
          { scale: 1.22, y: -26, opacity: 0, willChange: 'transform, opacity' },
          {
            scale: 1,
            y: 0,
            opacity: 1,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'willChange',
            scrollTrigger: {
              trigger: riskEl,
              start: 'top 84%',
              once: true,
            },
          }
        );
      }

      // 5. Risk -> Impact: Decision-matrix chart fades back while CriticalityGauge counts up
      const impactEl = document.getElementById('impact');
      const matrixEl = riskEl?.querySelector<HTMLElement>('[data-transition-matrix]');
      if (impactEl && matrixEl && !prefersReduced) {
        gsap.to(matrixEl, {
          opacity: 0.42,
          scale: 0.96,
          ease: 'none',
          immediateRender: false,
          scrollTrigger: {
            trigger: impactEl,
            start: 'top 85%',
            end: 'top 30%',
            scrub: 0.5,
          },
        });
      }

      // 6. Impact -> Alerts: Alert rows rise in one by one
      const alertsEl = document.getElementById('alerts');
      if (alertsEl) {
        const alertRows = Array.from(
          alertsEl.querySelectorAll<HTMLElement>('[data-alert-row]')
        ).slice(0, 12);

        if (alertRows.length > 0 && !prefersReduced) {
          gsap.fromTo(
            alertRows,
            { y: 28, opacity: 0, willChange: 'transform, opacity' },
            {
              y: 0,
              opacity: 1,
              duration: 0.55,
              ease: 'power3.out',
              stagger: 0.055,
              clearProps: 'willChange',
              scrollTrigger: {
                trigger: alertsEl,
                start: 'top 78%',
                once: true,
              },
            }
          );
        }
      }
    }, root);

    // Refresh ScrollTrigger after async data load & once Google Fonts settle
    const refreshId = window.setTimeout(() => {
      ScrollTrigger.refresh();

      // Honor URL hash on initial load (e.g. /#risk or /?satellite=62701#impact)
      if (!initialHashAppliedRef.current && typeof window !== 'undefined') {
        initialHashAppliedRef.current = true;
        const hashId = window.location.hash.replace('#', '') as NavPage;
        if (VALID_SECTIONS.has(hashId) && hashId !== 'overview') {
          scrollToSection(hashId, true);
        }
      }
    }, 120);

    document.fonts?.ready?.then(() => {
      ScrollTrigger.refresh();
    });

    const handleResize = () => refresh();
    window.addEventListener('resize', handleResize);

    return () => {
      window.clearTimeout(refreshId);
      window.removeEventListener('resize', handleResize);
      ctx.revert();
    };
  }, [loading, error, showDesignSystem, scrollToSection, refresh]);

  // Contextual selected satellite context indicator seated in the Risk section header (no hard box)
  const riskContextHeaderCard = (selectedSatellite || selectedObject) && (
    <div
      data-transition-risk-context
      className="glass-fade inline-flex items-center gap-4 px-3 py-2 border-l-2 border-l-cyan-400"
    >
      <SatelliteIcon className="w-5 h-5 text-cyan-300 shrink-0" strokeWidth={1.5} />
      <div className="min-w-0">
        <div className="eyebrow !text-[9px] text-cyan-300">ACTIVE TARGET CONTEXT</div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="font-body text-base font-semibold uppercase tracking-[0.04em] text-white truncate">
            {selectedSatellite?.name || selectedObject?.name}
          </span>
          <span className="font-mono text-xs text-[#8fa3c4]">
            #{selectedSatellite?.noradId || selectedObject?.norad_id}
          </span>
        </div>
      </div>
      {selectedSatellite && (
        <div className="pl-4 flex items-center gap-4 shrink-0">
          <div className="divider-v h-8" aria-hidden="true" />
          <div className="text-left">
            <div className="font-mono text-[10px] uppercase text-[#8fa3c4]">Crit</div>
            <div className="font-mono text-sm font-semibold text-cyan-300 tabular-nums">
              {selectedSatellite.criticality.score}/100
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-slate-100 flex flex-col font-sans relative overflow-x-clip">
      {/* Fixed Ambient Orbs + Vignette + Noise + Denser 4-Layer Animated Starfield */}
      <StarField warpTrigger={showDesignSystem ? 'design-system' : activeSection} />

      {/* Top Navigation Bar (Anchor Links + Smooth Sliding Underline + Outlined Hover-Fill CTA) */}
      <Navbar
        currentPage={activeSection}
        onSelectPage={(page) => scrollToSection(page)}
        activeAlertCount={activeAlertCount}
      />

      {/* Right-Edge Slim Vertical Progress Rail (5 dots + tooltips) */}
      {!showDesignSystem && !loading && !error && (
        <SectionProgressRail
          activeSection={activeSection}
          onSelectSection={(sec) => scrollToSection(sec)}
        />
      )}

      {/* Main Content Area */}
      <main ref={mainContainerRef} className="flex-1 w-full relative z-10 flex flex-col">
        {showDesignSystem ? (
          <DesignSystemTestPage onExitTestPage={() => scrollToSection('overview', true)} />
        ) : loading ? (
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-start justify-center h-96 space-y-4">
            <div className="w-12 h-12 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin shadow-glow-cyan-strong" />
            <div className="text-left space-y-1.5">
              <p className="type-label text-cyan-300">
                Synchronizing Live Orbital &amp; Mission Feeds...
              </p>
              <p className="text-sm text-[#b4c6dc] font-sans">
                Connecting to Orbital Risk (port 8000) &amp; Mission Intelligence (port 8001)
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 my-16">
            <div className="glass-fade flex flex-col items-start justify-start py-6 pl-5 border-l-2 border-l-rose-400/80 max-w-lg ml-0 space-y-4 text-left">
              <AlertCircle className="w-8 h-8 text-rose-400" strokeWidth={1.5} />
              <h3 className="type-card-title text-white">Connection Error</h3>
              <p className="text-sm text-slate-200 leading-relaxed">{error}</p>
              <button
                onClick={() => refetchAll()}
                className="btn-action-line inline-flex items-center space-x-2 text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Telemetry Feed</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-col">
            {/* 01 / 05 — OVERVIEW */}
            <SectionShell
              id="overview"
              indexLabel="01 / 05"
              eyebrowTag="LIVE ORBITAL DOMAIN AWARENESS"
              heading={['ORBITAL OVERVIEW']}
              headingAs="h1"
              immediateHeading
              disableExitParallax
              className="pt-6 sm:pt-8 pb-10 sm:pb-14"
            >
              <ErrorBoundary pageName="Overview Dashboard">
                <OverviewDashboard
                  objects={objects}
                  conjunctions={conjunctions}
                  selectedObject={selectedObject}
                  selectedConjunction={selectedConjunction}
                  onSelectObject={(obj) => selectSatellite(obj.norad_id)}
                  onSelectConjunction={(conj) => selectConjunction(conj)}
                  onNavigate={(page) => scrollToSection(page)}
                />
              </ErrorBoundary>
            </SectionShell>

            {/* 02 / 05 — SATELLITE INTELLIGENCE */}
            <SectionShell
              id="satellites"
              indexLabel="02 / 05"
              eyebrowTag="CATALOGUE · CAPABILITIES · CRITICALITY"
              heading={['SATELLITE INTELLIGENCE']}
            >
              <ErrorBoundary pageName="Satellite Intelligence">
                <SatelliteIntelligenceView
                  initialSatelliteNoradId={selectedNoradId}
                  onNavigate={(page, satNoradId) => {
                    if (satNoradId) selectSatellite(satNoradId);
                    scrollToSection(page);
                  }}
                />
              </ErrorBoundary>
            </SectionShell>

            {/* 03 / 05 — RISK ANALYSIS */}
            <SectionShell
              id="risk"
              indexLabel="03 / 05"
              eyebrowTag="SGP4 GEOMETRIC CONJUNCTION SCREENING"
              heading={['CLOSE-APPROACH RISK']}
              headerRight={riskContextHeaderCard}
            >
              <ErrorBoundary pageName="Risk Analysis">
                <RiskAnalysisView
                  conjunctions={conjunctions}
                  selectedConjunction={selectedConjunction}
                  onSelectConjunction={(conj) => selectConjunction(conj)}
                  onNavigateToAlerts={(conj) => {
                    selectConjunction(conj);
                    openDossier(conj);
                    if (typeof window !== 'undefined') {
                      const url = new URL(window.location.href);
                      url.searchParams.set('event', conj.conjunction_id);
                      window.history.replaceState({}, '', url.toString());
                    }
                  }}
                />
              </ErrorBoundary>
            </SectionShell>

            {/* 04 / 05 — MISSION IMPACT */}
            <SectionShell
              id="impact"
              indexLabel="04 / 05"
              eyebrowTag="EARTH-SERVICE CONTINUITY · AI BRIEFINGS"
              heading={['MISSION IMPACT']}
            >
              <ErrorBoundary pageName="Mission Impact Assessment">
                <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                  <p className="body-sm !max-w-2xl">
                    Evaluates downstream Earth-level service impact and matches alternative
                    satellite capabilities with explicit redundancy gaps.
                  </p>

                  <MissionImpactView
                    missionProfile={selectedMissionProfile}
                    conjunction={selectedConjunction}
                    aiBriefing={aiBriefing}
                    availableSatellites={satellites.map((s) => ({
                      noradId: s.noradId,
                      name: s.name,
                      category: s.categoryChipLabel || s.category,
                    }))}
                    onSelectSatellite={(noradId) => selectSatellite(noradId)}
                    onSelectAlternative={(noradId) => selectSatellite(noradId)}
                  />
                </div>
              </ErrorBoundary>
            </SectionShell>

            {/* 05 / 05 — ALERTS CENTRE */}
            <SectionShell
              id="alerts"
              indexLabel="05 / 05"
              eyebrowTag="OPERATIONAL TRIAGE · INCIDENT DOSSIERS"
              heading={['ORBITAL ALERTS']}
              disableExitParallax
            >
              <ErrorBoundary pageName="Alerts Centre">
                <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8">
                  <AlertsCentre
                    conjunctions={conjunctions}
                    selectedConjunction={selectedConjunction}
                    onSelectConjunction={(conj) => selectConjunction(conj)}
                    onUpdateStatus={(eventId, status) => updateInvestigationStatus(eventId, status)}
                    onNavigateToRisk={(conj) => {
                      selectConjunction(conj);
                      scrollToSection('risk');
                    }}
                    onNavigateToContinuity={(conj) => {
                      selectConjunction(conj);
                      if (typeof window !== 'undefined') {
                        const url = new URL(window.location.href);
                        url.searchParams.set('satellite', conj.primary_object.norad_id.toString());
                        window.history.replaceState({}, '', url.toString());
                      }
                      scrollToSection('impact');
                    }}
                  />
                </div>
              </ErrorBoundary>
            </SectionShell>
          </div>
        )}
      </main>

      {/* Global Incident Dossier Drawer (accessible from any section; locks Lenis while open) */}
      <ConjunctionDossierDrawer
        conjunction={dossierConjunction}
        isOpen={Boolean(dossierConjunction)}
        onClose={closeDossier}
        onNavigateToRisk={(event) => {
          closeDossier();
          selectConjunction(event);
          window.requestAnimationFrame(() => scrollToSection('risk'));
        }}
        onNavigateToContinuity={(event) => {
          closeDossier();
          selectConjunction(event);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('satellite', event.primary_object.norad_id.toString());
            window.history.replaceState({}, '', url.toString());
          }
          window.requestAnimationFrame(() => scrollToSection('impact'));
        }}
      />

      {/* Global Scientific Disclaimer Footer */}
      <footer className="mt-auto py-5 text-xs text-[#94adc9] z-10 relative">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="divider-h" aria-hidden="true" />
          <div className="flex flex-col items-start gap-2.5 text-left">
            <div className="flex items-start space-x-2.5">
              <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" strokeWidth={1.6} />
              <p className="text-xs leading-relaxed text-[#b4c6dc] text-left">
                <strong className="text-slate-100 font-semibold">ASTRAVIGIL Scientific Disclaimer:</strong>{' '}
                {SCIENTIFIC_DISCLAIMERS.PRELIMINARY_SCREENING} {SCIENTIFIC_DISCLAIMERS.NO_INVENTED_PROBABILITY}
              </p>
            </div>
            <div className="text-xs font-sans font-medium text-[#94adc9] text-left">
              <span>ASTRAVIGIL Space-Tech Platform • Live Integration Edition</span>
              <span className="mx-2 text-slate-600">•</span>
              <span className="text-[#b4c6dc]">Imagery: NASA</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <SmoothScrollProvider>
      <OrbitalIntelligenceProvider>
        <AppContent />
      </OrbitalIntelligenceProvider>
    </SmoothScrollProvider>
  );
};

export default App;
