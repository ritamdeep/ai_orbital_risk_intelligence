import React, { useRef, useState } from 'react';
import { SpaceObjectSummary, ConjunctionEvent } from '../../types/orbital';
import { Globe3DView, Globe3DViewHandle, GlobeZoomLimits } from '../monitoring/Globe3DView';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import {
  Orbit,
  Satellite,
  AlertTriangle,
  ShieldAlert,
  X,
  Sparkles,
  HelpCircle,
  GripHorizontal,
  RotateCcw,
  Plus,
  Minus,
} from 'lucide-react';
import { NavPage } from '../layout/Navbar';

interface OverviewDashboardProps {
  objects: SpaceObjectSummary[];
  conjunctions: ConjunctionEvent[];
  selectedObject: SpaceObjectSummary | null;
  selectedConjunction?: ConjunctionEvent | null;
  onSelectObject: (obj: SpaceObjectSummary) => void;
  onSelectConjunction?: (event: ConjunctionEvent) => void;
  onNavigate: (page: NavPage) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  objects,
  conjunctions,
  selectedObject,
  onSelectObject,
  onNavigate,
}) => {
  // Toggle states for globe controls (passed down to Globe3DView)
  const [showOrbits, setShowOrbits] = useState<boolean>(true);
  const [showDebris, setShowDebris] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [zoomLimits, setZoomLimits] = useState<GlobeZoomLimits>({ atMin: false, atMax: false });

  // Imperative globe handle & middle-column transparent interaction hit-area ref
  const globeRef = useRef<Globe3DViewHandle | null>(null);
  const globeHitAreaRef = useRef<HTMLDivElement | null>(null);

  // Selected Satellite Panel visibility
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(true);

  // AI search bar state
  const [searchPrompt, setSearchPrompt] = useState<string>('');

  const { selectedMissionProfile, selectedSatellite } = useOrbitalIntelligence();

  // Default to CARTOSAT-3 (44431) or current selectedObject or first object
  const activeSatellites = objects.filter((o) => o.object_type === 'PAYLOAD');
  const cataloguedDebris = objects.filter(
    (o) => o.object_type === 'DEBRIS' || o.object_type === 'ROCKET_BODY'
  );
  const urgentEvents = conjunctions.filter((c) => c.miss_distance_km < 5.0);

  const currentSat =
    selectedObject || objects.find((o) => o.norad_id === 44431) || objects[0];

  // Format purpose
  const getPurpose = (sat: SpaceObjectSummary | null) => {
    if (!sat) return 'Earth Observation';
    if (selectedMissionProfile?.primary_mission_purpose) {
      return selectedSatellite?.category || selectedMissionProfile.primary_mission_purpose;
    }
    if (selectedSatellite?.category) {
      return selectedSatellite.category;
    }
    return sat.object_type === 'PAYLOAD' ? 'Earth Observation' : 'Orbital Fragment';
  };

  const handleGlobeSelect = (obj: SpaceObjectSummary) => {
    onSelectObject(obj);
    setIsPanelOpen(true);
  };

  return (
    <>
      {/* LAYER 1: Full-Section Transparent 3D Globe Canvas (position: absolute; inset: 0; zero box/clipping) */}
      <div
        data-transition-globe
        className="absolute inset-0 w-full h-full pointer-events-none z-10 will-change-transform"
      >
        <Globe3DView
          ref={globeRef}
          objects={objects}
          conjunctions={conjunctions}
          selectedObject={currentSat}
          onSelectObject={handleGlobeSelect}
          showOrbits={showOrbits}
          showDebris={showDebris}
          autoRotate={autoRotate}
          hitAreaRef={globeHitAreaRef}
          onZoomLimitsChange={setZoomLimits}
        />
      </div>

      {/* LAYER 2: Foreground UI Columns (above globe canvas; pointer-events-none wrapper preserves canvas hit-area) */}
      <div className="relative z-20 pointer-events-none w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex-1 flex flex-col justify-between gap-3 select-none">
        {/* MAIN HERO STAGE: Left KPIs | Transparent Middle Hit-Area | Right Mission Panels */}
        <div className="relative flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-8 min-h-[420px] xl:min-h-[540px]">
          {/* LEFT COLUMN: 4 Line-Partitioned KPIs on Soft Radial Vignette (No Boxes) */}
          <div
            data-stagger-card
            className="order-2 lg:order-1 lg:col-span-3 pointer-events-auto glass-fade glass-fade-vignette py-1 z-20"
          >
            {/* KPI 1 */}
            <div className="py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="type-label">Tracked Catalogued Objects</div>
                <div className="type-kpi text-white text-glow-cyan mt-1">28,410+</div>
              </div>
              <Orbit className="w-6 h-6 text-cyan-300/85 shrink-0" strokeWidth={1.5} />
            </div>

            <div className="divider-h" aria-hidden="true" />

            {/* KPI 2 */}
            <div className="py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="type-label">Monitored Active Satellites</div>
                <div className="type-kpi text-cyan-300 text-glow-cyan mt-1">
                  {activeSatellites.length || 5}
                </div>
              </div>
              <Satellite className="w-6 h-6 text-cyan-300/85 shrink-0" strokeWidth={1.5} />
            </div>

            <div className="divider-h" aria-hidden="true" />

            {/* KPI 3 */}
            <div className="py-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="type-label">Tracked Catalogued Debris</div>
                <div className="type-kpi text-amber-300 text-glow-amber mt-1">
                  {cataloguedDebris.length || 3}
                </div>
              </div>
              <AlertTriangle className="w-6 h-6 text-amber-300/85 shrink-0" strokeWidth={1.5} />
            </div>

            <div className="divider-h" aria-hidden="true" />

            {/* KPI 4 (Critical Soft Pulse) */}
            <div className="py-4 flex items-center justify-between gap-4 pulse-critical-soft">
              <div className="min-w-0">
                <div className="type-label">Flagged Close Approaches (&lt;5 km)</div>
                <div className="type-kpi text-rose-400 text-glow-red mt-1">
                  {urgentEvents.length || 2}
                </div>
                <div className="text-xs text-rose-300/90 font-medium mt-0.5">within 72h window</div>
              </div>
              <ShieldAlert className="w-6 h-6 text-rose-400/90 shrink-0" strokeWidth={1.5} />
            </div>
          </div>

          {/* CENTER HERO: Transparent Interactive Hit-Area Over Middle Column (drag/rotate + click/Ctrl-wheel zoom) */}
          <div className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-start justify-end relative w-full">
            <div
              ref={globeHitAreaRef}
              aria-label="Interactive 3D Earth globe — drag to rotate, click or hold Ctrl and scroll to zoom"
              className="pointer-events-auto w-full min-h-[320px] sm:min-h-[430px] lg:min-h-[520px] cursor-grab active:cursor-grabbing"
            />
            <p className="pointer-events-auto text-[11px] text-[#94adc9]/90 font-sans tracking-[0.02em] text-left -mt-1">
              Simulated rendering. Positions from SGP4 screening.
            </p>
          </div>

          {/* RIGHT COLUMN: Selected Satellite & Service Continuity on Soft Radial Vignette (No Boxes) */}
          <div
            data-stagger-card
            className="order-3 lg:col-span-3 pointer-events-auto glass-fade glass-fade-vignette py-2 z-20"
          >
            {/* Selected Satellite Block */}
            {isPanelOpen && currentSat && (
              <div className="pb-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="type-label text-cyan-300/90">Selected Satellite</span>
                  <button
                    onClick={() => setIsPanelOpen(false)}
                    aria-label="Close panel"
                    className="w-7 h-7 flex items-center justify-center text-[#94adc9] hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                </div>

                <div>
                  <h3 className="font-heading text-[clamp(1rem,2vw,1.35rem)] font-normal text-white tracking-[0.15em] break-words">
                    {currentSat.name}
                  </h3>
                </div>

                <div className="divider-h" aria-hidden="true" />

                {/* 2x2 Telemetry Grid with Internal Fading Hairlines */}
                <div className="relative grid grid-cols-2 auto-rows-fr">
                  <div
                    className="divider-v pointer-events-none absolute top-0 bottom-0 left-1/2"
                    aria-hidden="true"
                  />
                  <div
                    className="divider-h pointer-events-none absolute left-0 right-0 top-1/2"
                    aria-hidden="true"
                  />

                  <div className="py-3.5 pr-4">
                    <div className="type-label">NORAD ID</div>
                    <div className="text-base font-semibold font-data text-cyan-200 mt-1">
                      {currentSat.norad_id}
                    </div>
                  </div>

                  <div className="py-3.5 pl-4">
                    <div className="type-label">altitude</div>
                    <div className="text-base font-semibold font-data text-white mt-1">
                      {currentSat.current_position.altitude_km.toFixed(0)} km
                    </div>
                  </div>

                  <div className="py-3.5 pr-4">
                    <div className="type-label">orbit</div>
                    <div className="text-base font-semibold font-data text-white mt-1">
                      {currentSat.orbit_regime}
                    </div>
                  </div>

                  <div className="py-3.5 pl-4">
                    <div className="type-label">purpose</div>
                    <div className="text-sm font-medium text-slate-100 mt-1 font-sans leading-snug">
                      {getPurpose(currentSat)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {isPanelOpen && currentSat && (
              <div className="divider-h mb-6" aria-hidden="true" />
            )}

            {/* Satellite Service Continuity Block (Solid CTA Preserved) */}
            <div className="space-y-3.5 pt-1">
              <h4 className="type-card-title text-white">Satellite Service Continuity</h4>
              <p className="text-sm text-[#c4d2e6] leading-relaxed">
                Evaluate alternative satellites and redundancy gaps if primary payloads degrade.
              </p>

              <div className="pt-2">
                <button
                  onClick={() => onNavigate('impact')}
                  className="btn-primary-glow w-full py-2.5 px-4 rounded-2xl text-sm flex items-center justify-start space-x-1.5"
                >
                  <span>Explore Continuity</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM CONTROLS: Left-Aligned Below Globe (Borderless Feathered Frosted Pills + Smooth Zoom Buttons) */}
        <div className="w-full flex flex-col items-start space-y-2.5 z-30 pt-1 pb-1">
          {/* Floating AI Search Bar (Borderless Feathered Pill) */}
          <div className="pointer-events-auto glass-fade-pill w-full max-w-lg px-4 py-2.5 flex items-center space-x-3">
            <Sparkles className="w-4 h-4 text-violet-400 shrink-0" strokeWidth={1.6} />
            <input
              type="text"
              placeholder="Ask a question about space assets..."
              value={searchPrompt}
              onChange={(e) => setSearchPrompt(e.target.value)}
              className="bg-transparent text-sm text-white placeholder-[#94adc9] focus:outline-none flex-1 font-sans"
            />
            <button
              type="button"
              aria-label="Help"
              className="text-[#94adc9] hover:text-white transition-colors"
            >
              <HelpCircle className="w-4 h-4" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label="Actions"
              className="text-[#94adc9] hover:text-white transition-colors"
            >
              <GripHorizontal className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          {/* Floating Toggle Pills + Smooth +/- Globe Zoom Controls */}
          <div className="pointer-events-auto glass-fade-pill p-1.5 flex flex-wrap items-center gap-1.5">
            {/* Orbits Toggle */}
            <button
              onClick={() => setShowOrbits(!showOrbits)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-medium transition-all duration-200 flex items-center space-x-1.5 border-0 ${
                showOrbits
                  ? 'bg-cyan-400/15 text-cyan-200'
                  : 'bg-transparent text-[#94adc9] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  showOrbits ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-slate-600'
                }`}
              />
              <span>{showOrbits ? 'Orbits: ON' : 'Orbits: OFF'}</span>
            </button>

            {/* Debris Toggle */}
            <button
              onClick={() => setShowDebris(!showDebris)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-medium transition-all duration-200 flex items-center space-x-1.5 border-0 ${
                showDebris
                  ? 'bg-amber-400/15 text-amber-200'
                  : 'bg-transparent text-[#94adc9] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 ${showDebris ? 'text-amber-400' : 'text-slate-500'}`}
                strokeWidth={1.6}
              />
              <span>{showDebris ? 'Debris: Visible' : 'Debris: Hidden'}</span>
            </button>

            {/* Auto-Rotate Toggle */}
            <button
              onClick={() => setAutoRotate(!autoRotate)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-sans font-medium transition-all duration-200 flex items-center space-x-1.5 border-0 ${
                autoRotate
                  ? 'text-slate-100 bg-white/[0.09]'
                  : 'bg-transparent text-[#94adc9] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <RotateCcw
                className={`w-3.5 h-3.5 ${
                  autoRotate ? 'animate-spin-slow text-cyan-400' : 'text-slate-500'
                }`}
                strokeWidth={1.6}
              />
              <span>Auto-Rotate</span>
            </button>

            {/* Subtle vertical hairline separator before +/- Zoom Controls */}
            <span className="h-4 w-px bg-cyan-200/20 mx-0.5" aria-hidden="true" />

            {/* Smooth Zoom Out (-) & Zoom In (+) Buttons */}
            <div className="flex items-center gap-0.5" role="group" aria-label="Globe zoom controls">
              <button
                type="button"
                onClick={() => globeRef.current?.zoomOut()}
                disabled={zoomLimits.atMax}
                aria-label="Zoom out globe"
                title="Zoom out"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#b4c6dc] hover:text-white hover:bg-white/[0.08] disabled:opacity-35 disabled:hover:bg-transparent transition-colors border-0"
              >
                <Minus className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => globeRef.current?.zoomIn()}
                disabled={zoomLimits.atMin}
                aria-label="Zoom in globe"
                title="Zoom in"
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#b4c6dc] hover:text-white hover:bg-white/[0.08] disabled:opacity-35 disabled:hover:bg-transparent transition-colors border-0"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* Footer Line */}
          <div className="pointer-events-auto text-xs text-[#94adc9] font-sans text-left">
            Preliminary screening, not a validated conjunction assessment.
          </div>
        </div>
      </div>
    </>
  );
};
