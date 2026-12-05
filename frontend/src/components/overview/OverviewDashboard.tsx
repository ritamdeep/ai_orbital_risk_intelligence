import React, { useEffect, useRef, useState } from 'react';
import { SpaceObjectSummary, ConjunctionEvent } from '../../types/orbital';
import { GlobeZoomLimits } from '../monitoring/Globe3DView';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { DetailsToggle } from '../common/DetailsToggle';
import { CountUpNumber } from '../common/CountUpNumber';
import { ScrollReveal } from '../common/ScrollReveal';
import { X, Search, ArrowRight } from 'lucide-react';
import { NavPage } from '../layout/Navbar';

interface OverviewDashboardProps {
  objects: SpaceObjectSummary[];
  conjunctions: ConjunctionEvent[];
  selectedObject: SpaceObjectSummary | null;
  selectedConjunction?: ConjunctionEvent | null;
  onSelectObject: (obj: SpaceObjectSummary) => void;
  onSelectConjunction?: (event: ConjunctionEvent) => void;
  onNavigate: (page: NavPage) => void;
  showOrbits: boolean;
  onToggleOrbits: () => void;
  showDebris: boolean;
  onToggleDebris: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  zoomLimits: GlobeZoomLimits;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isPanelOpen: boolean;
  onSetPanelOpen: (open: boolean) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  objects,
  conjunctions,
  selectedObject,
  onSelectObject,
  onNavigate,
  showOrbits,
  onToggleOrbits,
  showDebris,
  onToggleDebris,
  autoRotate,
  onToggleAutoRotate,
  zoomLimits,
  onZoomIn,
  onZoomOut,
  isPanelOpen,
  onSetPanelOpen,
}) => {
  const [isDisplayMenuOpen, setIsDisplayMenuOpen] = useState<boolean>(false);
  const [isAskOpen, setIsAskOpen] = useState<boolean>(false);
  const [searchPrompt, setSearchPrompt] = useState<string>('');
  const [askFeedback, setAskFeedback] = useState<string | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDisplayMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (displayRef.current && !displayRef.current.contains(e.target as Node)) {
        setIsDisplayMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isDisplayMenuOpen]);

  const { selectedMissionProfile, selectedSatellite } = useOrbitalIntelligence();

  const activeSatellites = objects.filter((o) => o.object_type === 'PAYLOAD');
  const cataloguedDebris = objects.filter(
    (o) => o.object_type === 'DEBRIS' || o.object_type === 'ROCKET_BODY'
  );
  const urgentEvents = conjunctions.filter((c) => c.miss_distance_km < 5.0);

  const currentSat =
    selectedObject || objects.find((o) => o.norad_id === 44431) || objects[0];

  const getPurpose = (sat: SpaceObjectSummary | null) => {
    if (!sat) return 'Earth observation';
    if (selectedMissionProfile?.primary_mission_purpose) {
      return selectedSatellite?.category || selectedMissionProfile.primary_mission_purpose;
    }
    if (selectedSatellite?.category) {
      return selectedSatellite.category;
    }
    return sat.object_type === 'PAYLOAD' ? 'Earth observation' : 'Orbital fragment';
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchPrompt.trim().toLowerCase();
    if (!q) return;

    const match = objects.find(
      (o) => o.name.toLowerCase().includes(q) || String(o.norad_id).includes(q)
    );
    if (match) {
      onSelectObject(match);
      onSetPanelOpen(true);
      setAskFeedback(
        `${match.name} (#${match.norad_id}) — ${match.current_position.altitude_km.toFixed(0)} km, ${match.orbit_regime}.`
      );
    } else if (q.includes('risk') || q.includes('close') || q.includes('approach')) {
      setAskFeedback(
        `${conjunctions.length} close-approach events screened (${urgentEvents.length} under 5 km).`
      );
    } else {
      setAskFeedback(
        `Tracking ${activeSatellites.length} active payloads and ${cataloguedDebris.length} debris objects.`
      );
    }
  };

  return (
    <div className="relative w-full flex-1 flex flex-col justify-between pointer-events-none">
      {/* Subtle page dim when large floating panel is open */}
      {(isPanelOpen || isDisplayMenuOpen || isAskOpen) && (
        <div
          aria-hidden="true"
          onClick={() => {
            onSetPanelOpen(false);
            setIsDisplayMenuOpen(false);
            setIsAskOpen(false);
          }}
          className="fixed inset-0 z-[55] pointer-events-auto bg-black/40 transition-opacity duration-200"
        />
      )}

      {/* Open Left-Aligned Foreground Content + Anchored Bottom Controls Row */}
      <div className="relative z-20 pointer-events-none w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex-1 flex flex-col py-2 sm:py-4">
        {/* Top Metrics + Contained Details Panel + Primary Action inside reserved free space */}
        <div className="pointer-events-auto max-w-md pt-2 sm:pt-6 space-y-6">
          <div className="space-y-2">
            <ScrollReveal delayIndex={0}>
              <div className="text-[14px] font-light text-[var(--text-2)]">
                Tracked catalogued objects
              </div>
            </ScrollReveal>
            <div className="type-kpi text-[var(--gold)]">
              <CountUpNumber value={28410} formatLocale={true} suffix="+" durationMs={1200} />
            </div>
            <ScrollReveal delayIndex={1}>
              <p className="text-[14px] font-light text-[var(--text-2)]">
                {activeSatellites.length || 5} active satellites · {cataloguedDebris.length || 4} debris · {urgentEvents.length} close approaches (&lt;5 km)
              </p>
            </ScrollReveal>
          </div>

          <div className="overview-details-slot relative pt-1">
            <DetailsToggle label="Details">
              <div className="details-stagger border-t border-[var(--line)] pt-4 space-y-3 text-[14px] font-light">
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[var(--text-2)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--risk-routine)]" />
                    <span>Monitored active satellites</span>
                  </span>
                  <span className="text-[var(--text)] font-data">{activeSatellites.length || 5}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[var(--text-2)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--risk-elevated)]" />
                    <span>Tracked catalogued debris</span>
                  </span>
                  <span className="text-[var(--text)] font-data">{cataloguedDebris.length || 4}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-[var(--text-2)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--risk-urgent)]" />
                    <span>Flagged close approaches (&lt;5 km, 72h)</span>
                  </span>
                  <span className="text-[var(--text)] font-data">{urgentEvents.length}</span>
                </div>
                <div className="pt-2 border-t border-[var(--line)]">
                  <p className="text-[13px] text-[var(--text-2)] leading-relaxed">
                    Evaluate alternative satellites and redundancy gaps if primary payloads degrade.
                  </p>
                </div>
              </div>
            </DetailsToggle>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('impact')}
              className="btn-primary-accent"
            >
              <span>Explore Continuity</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Bottom Controls Row: Strictly Anchored to Bottom with margin-top: auto */}
        <div className="pointer-events-auto relative z-[65] flex flex-col gap-4 mt-auto pt-8 pb-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6 relative">
              {/* Minimal Display Link */}
              <div className="relative" ref={displayRef}>
                <button
                  type="button"
                  onClick={() => setIsDisplayMenuOpen((prev) => !prev)}
                  aria-expanded={isDisplayMenuOpen}
                  className="link-shift text-[13px] font-light text-[var(--text-2)]"
                >
                  <span>Display</span>
                  <span
                    className="plus-rotate text-[var(--gold)]"
                    data-open={isDisplayMenuOpen ? 'true' : 'false'}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </button>

                <div
                  data-open={isDisplayMenuOpen ? 'true' : 'false'}
                  data-origin="bottom-left"
                  className="panel-warm overlay-menu absolute bottom-full left-0 mb-3 w-56 p-2 space-y-1 z-[80]"
                >
                  <button
                    type="button"
                    onClick={onToggleOrbits}
                    className="menu-item-warm w-full flex items-center justify-between px-3 py-2 text-[13px] font-light text-[var(--text)]"
                  >
                    <span>Orbits</span>
                    <span className={showOrbits ? 'text-[var(--gold)]' : 'text-[var(--text-2)]'}>
                      {showOrbits ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleDebris}
                    className="menu-item-warm w-full flex items-center justify-between px-3 py-2 text-[13px] font-light text-[var(--text)]"
                  >
                    <span>Debris</span>
                    <span className={showDebris ? 'text-[var(--gold)]' : 'text-[var(--text-2)]'}>
                      {showDebris ? 'Visible' : 'Hidden'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleAutoRotate}
                    className="menu-item-warm w-full flex items-center justify-between px-3 py-2 text-[13px] font-light text-[var(--text)]"
                  >
                    <span>Auto-rotate</span>
                    <span className={autoRotate ? 'text-[var(--gold)]' : 'text-[var(--text-2)]'}>
                      {autoRotate ? 'On' : 'Off'}
                    </span>
                  </button>

                  <div className="border-t border-[var(--line)] mt-1 pt-2 px-3 pb-1 flex items-center justify-between text-[13px] font-light">
                    <span className="text-[var(--text-2)]">Zoom</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={onZoomOut}
                        disabled={zoomLimits.atMax}
                        className="text-[var(--text)] hover:text-[var(--gold)] disabled:opacity-40 transition-colors duration-200 px-1"
                        aria-label="Zoom out globe"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={onZoomIn}
                        disabled={zoomLimits.atMin}
                        className="text-[var(--text)] hover:text-[var(--gold)] disabled:opacity-40 transition-colors duration-200 px-1"
                        aria-label="Zoom in globe"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Bottom Ask Button */}
              <div className="relative flex items-center">
                {!isAskOpen ? (
                  <button
                    type="button"
                    onClick={() => setIsAskOpen(true)}
                    aria-label="Ask a question about space assets"
                    title="Ask about space assets"
                    className="link-shift text-[13px] font-light text-[var(--text-2)]"
                  >
                    <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Ask about space assets</span>
                  </button>
                ) : (
                  <div className="panel-warm absolute bottom-full left-0 mb-3 p-4 w-72 sm:w-80 z-[80] flex flex-col gap-2.5 fade-in-load">
                    <form
                      onSubmit={handleAskSubmit}
                      className="input-underline flex items-center gap-2 pb-1.5 w-full"
                    >
                      <Search className="w-3.5 h-3.5 text-[var(--gold)] shrink-0" strokeWidth={1.5} />
                      <input
                        type="text"
                        autoFocus
                        placeholder="Ask a question about space assets..."
                        value={searchPrompt}
                        onChange={(e) => setSearchPrompt(e.target.value)}
                        className="bg-transparent text-[13px] font-light text-[var(--text)] placeholder-[var(--text-2)] focus:outline-none flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsAskOpen(false);
                          setAskFeedback(null);
                        }}
                        aria-label="Close asset query"
                        className="text-[var(--text-2)] hover:text-[var(--gold)] transition-colors duration-200"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </form>
                    {askFeedback && (
                      <p className="text-[13px] font-light text-[var(--gold)]">{askFeedback}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="text-[13px] font-light text-[var(--text-2)] max-w-none">
            Simulated SGP4 rendering — preliminary screening, not a validated conjunction assessment.
          </p>
        </div>
      </div>

      {/* RIGHT SLIDE-IN SELECTED SATELLITE PANEL */}
      <aside
        aria-label="Selected satellite details"
        className={`panel-warm fixed top-0 right-0 h-full w-full sm:w-80 z-[75] p-6 sm:p-8 flex flex-col justify-between transition-transform duration-[250ms] ease-out ${
          isPanelOpen && currentSat ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'
        }`}
      >
        {currentSat && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[13px] font-light text-[var(--text-2)]">Selected satellite</div>
                <h3 className="font-heading text-[18px] font-light tracking-[0.15em] text-[var(--text)]">
                  {currentSat.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSetPanelOpen(false)}
                aria-label="Close satellite panel"
                className="text-[var(--text-2)] hover:text-[var(--text)] transition-colors duration-300 p-1"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="border-t border-[var(--line)] pt-5 space-y-4">
              <div>
                <div className="text-[13px] font-light text-[var(--text-2)]">Altitude</div>
                <div className="text-[16px] font-light font-data text-[var(--gold)] mt-0.5">
                  {currentSat.current_position.altitude_km.toFixed(0)} km
                </div>
              </div>

              <div className="border-t border-[var(--line)] pt-4">
                <div className="text-[13px] font-light text-[var(--text-2)]">Orbit</div>
                <div className="text-[16px] font-light font-data text-[var(--text)] mt-0.5">
                  {currentSat.orbit_regime}
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--line)] pt-4">
              <DetailsToggle label="Details">
                <div className="space-y-3 text-[13px] font-light">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-2)]">NORAD ID</span>
                    <span className="text-[var(--text)] font-data">{currentSat.norad_id}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-2)]">Inclination</span>
                    <span className="text-[var(--text)] font-data">{currentSat.inclination_deg.toFixed(1)}°</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-2)]">Period</span>
                    <span className="text-[var(--text)] font-data">{currentSat.period_min.toFixed(1)} min</span>
                  </div>
                  <div className="pt-2 border-t border-[var(--line)]">
                    <div className="text-[var(--text-2)] mb-1">Purpose</div>
                    <p className="text-[var(--text)] leading-relaxed">{getPurpose(currentSat)}</p>
                  </div>
                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('satellites')}
                      className="btn-action-line text-[13px]"
                    >
                      <span>Open in Satellites</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </DetailsToggle>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
