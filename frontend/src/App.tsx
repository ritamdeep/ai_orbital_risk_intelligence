import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navbar, NavPage } from './components/layout/Navbar';
import { SectionShell } from './components/layout/SectionShell';
import { SectionProgressRail, CONTINUOUS_SECTIONS } from './components/layout/SectionProgressRail';
import { StarField } from './components/common/StarField';
import { Globe3DView, Globe3DViewHandle, GlobeZoomLimits } from './components/monitoring/Globe3DView';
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
} from './context/SmoothScrollProvider';
import { SCIENTIFIC_DISCLAIMERS } from './constants/disclaimers';

const VALID_SECTIONS = new Set<NavPage>(['overview', 'satellites', 'risk', 'impact', 'alerts']);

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

  const activeSectionRef = useRef<NavPage>(activeSection);
  activeSectionRef.current = activeSection;
  const mainContainerRef = useRef<HTMLDivElement | null>(null);
  const initialHashAppliedRef = useRef<boolean>(false);
  const programmaticScrollRef = useRef<boolean>(false);
  const programmaticTimerRef = useRef<number | null>(null);

  const [showOrbits, setShowOrbits] = useState<boolean>(true);
  const [showDebris, setShowDebris] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [zoomLimits, setZoomLimits] = useState<GlobeZoomLimits>({ atMin: false, atMax: false });
  const [isGlobePanelOpen, setIsGlobePanelOpen] = useState<boolean>(false);
  const globeRef = useRef<Globe3DViewHandle | null>(null);

  const { scrollTo } = useSmoothScroll();

  const {
    satellites,
    objects,
    conjunctions,
    selectedNoradId,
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
            scrollTo(el, { immediate });
          }
        });
        setActiveSection(sectionId);
        return;
      }

      const targetEl = document.getElementById(sectionId);
      if (!targetEl) return;

      programmaticScrollRef.current = true;
      setActiveSection(sectionId);
      updateHashSilently(sectionId);

      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }

      // Smooth native scroll using CSS scroll-margin-top: 96px (never fades Earth or sections abruptly)
      scrollTo(targetEl, { immediate });

      programmaticTimerRef.current = window.setTimeout(
        () => {
          programmaticScrollRef.current = false;
        },
        immediate ? 120 : 1050
      );
    },
    [showDesignSystem, scrollTo]
  );

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (loading || error || showDesignSystem) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (programmaticScrollRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.id as NavPage;
          if (VALID_SECTIONS.has(id)) {
            setActiveSection(id);
            updateHashSilently(id);
          }
        }
      },
      { rootMargin: '-30% 0px -45% 0px', threshold: [0.05, 0.25, 0.5] }
    );

    CONTINUOUS_SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    if (!initialHashAppliedRef.current && typeof window !== 'undefined') {
      initialHashAppliedRef.current = true;
      const hashId = window.location.hash.replace('#', '') as NavPage;
      if (VALID_SECTIONS.has(hashId) && hashId !== 'overview') {
        window.setTimeout(() => scrollToSection(hashId, true), 80);
      }
    }

    return () => {
      observer.disconnect();
    };
  }, [loading, error, showDesignSystem, scrollToSection]);

  const activeGlobeObject =
    selectedObject || objects.find((o) => o.norad_id === 44431) || objects[0] || null;

  return (
    <div className="min-h-screen bg-transparent text-[var(--text-2)] flex flex-col font-sans relative overflow-x-clip">
      {/* Unified Fixed Atmosphere & Transparent Starfield (z-0, single viewport-wide layer) */}
      <div className="atmosphere" aria-hidden="true">
        <div className="atmosphere-sun" />
        <div className="atmosphere-grade" />
        <div className="atmosphere-vignette" />
        <div className="film-grain" />
      </div>
      <StarField />

      {/* Persistent Fixed Full-Viewport 3D Earth Scene: ALWAYS mounted and running across all pages */}
      {!showDesignSystem && (
        <Globe3DView
          ref={globeRef}
          objects={objects}
          conjunctions={conjunctions}
          selectedObject={activeGlobeObject}
          onSelectObject={(obj) => {
            selectSatellite(obj.norad_id);
            setIsGlobePanelOpen(true);
          }}
          showOrbits={showOrbits}
          showDebris={showDebris}
          autoRotate={autoRotate}
          interactive={activeSection === 'overview' && !loading && !error && !dossierConjunction}
          onZoomLimitsChange={setZoomLimits}
        />
      )}

      {/* Minimal Header */}
      <Navbar
        currentPage={activeSection}
        onSelectPage={(page) => scrollToSection(page)}
        activeAlertCount={activeAlertCount}
      />

      {/* Tiny Warm Dot Progress Rail */}
      {!showDesignSystem && !loading && !error && (
        <SectionProgressRail
          activeSection={activeSection}
          onSelectSection={(sec) => scrollToSection(sec)}
        />
      )}

      {/* Main Content (pointer-events-none wrapper lets clicks/drags reach persistent Earth hit layer on Overview) */}
      <main
        ref={mainContainerRef}
        className="flex-1 w-full relative z-[1] flex flex-col pointer-events-none"
      >
        {showDesignSystem ? (
          <div className="pointer-events-auto">
            <DesignSystemTestPage onExitTestPage={() => scrollToSection('overview', true)} />
          </div>
        ) : loading ? (
          <div className="pointer-events-auto w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col items-start justify-center h-96 space-y-3">
            <p className="text-[14px] text-[var(--gold)] font-light">
              Synchronizing orbital and mission telemetry...
            </p>
            <p className="text-[13px] text-[var(--text-2)] font-light">
              Connecting to Orbital Risk and Mission Intelligence services.
            </p>
          </div>
        ) : error ? (
          <div className="pointer-events-auto w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 my-16">
            <div className="py-6 pl-5 border-l border-[var(--risk-urgent)] max-w-lg space-y-4 text-left">
              <h3 className="type-card-title">Connection error</h3>
              <p className="text-[14px] text-[var(--text-2)] leading-relaxed">{error}</p>
              <button
                onClick={() => refetchAll()}
                className="btn-action-line text-[14px]"
              >
                Retry telemetry feed
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-col">
            {/* PAGE 1: OVERVIEW */}
            <SectionShell
              id="overview"
              heading="Orbital Overview"
              headingAs="h1"
              className="!pb-6 sm:!pb-8"
            >
              <ErrorBoundary pageName="Overview">
                <OverviewDashboard
                  objects={objects}
                  conjunctions={conjunctions}
                  selectedObject={selectedObject}
                  selectedConjunction={selectedConjunction}
                  onSelectObject={(obj) => selectSatellite(obj.norad_id)}
                  onSelectConjunction={(conj) => selectConjunction(conj)}
                  onNavigate={(page) => scrollToSection(page)}
                  showOrbits={showOrbits}
                  onToggleOrbits={() => setShowOrbits((v) => !v)}
                  showDebris={showDebris}
                  onToggleDebris={() => setShowDebris((v) => !v)}
                  autoRotate={autoRotate}
                  onToggleAutoRotate={() => setAutoRotate((v) => !v)}
                  zoomLimits={zoomLimits}
                  onZoomIn={() => globeRef.current?.zoomIn()}
                  onZoomOut={() => globeRef.current?.zoomOut()}
                  isPanelOpen={isGlobePanelOpen}
                  onSetPanelOpen={setIsGlobePanelOpen}
                />
              </ErrorBoundary>
            </SectionShell>

            {/* PAGE 2: SATELLITES */}
            <SectionShell id="satellites" heading="Satellite Intelligence">
              <ErrorBoundary pageName="Satellites">
                <SatelliteIntelligenceView
                  initialSatelliteNoradId={selectedNoradId}
                  onNavigate={(page, satNoradId) => {
                    if (satNoradId) selectSatellite(satNoradId);
                    scrollToSection(page);
                  }}
                />
              </ErrorBoundary>
            </SectionShell>

            {/* PAGE 3: RISK */}
            <SectionShell id="risk" heading="Close-Approach Risk">
              <ErrorBoundary pageName="Risk">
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

            {/* PAGE 4: IMPACT */}
            <SectionShell id="impact" heading="Mission Impact">
              <ErrorBoundary pageName="Impact">
                <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12">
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

            {/* PAGE 5: ALERTS */}
            <SectionShell id="alerts" heading="Orbital Alerts">
              <ErrorBoundary pageName="Alerts">
                <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12">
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

      {/* Global Incident Dossier Drawer */}
      <div className="pointer-events-auto">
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
      </div>

      {/* Single-Line Warm Disclaimer Footer */}
      <footer className="mt-auto py-6 text-[13px] font-light text-[var(--text-2)] z-10 relative">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <p className="text-[13px] font-light text-[var(--text-2)] max-w-none">
            {SCIENTIFIC_DISCLAIMERS.PRELIMINARY_SCREENING} {SCIENTIFIC_DISCLAIMERS.NO_INVENTED_PROBABILITY} Imagery: NASA.
          </p>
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
