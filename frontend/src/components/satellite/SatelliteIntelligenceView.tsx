import React, { useEffect, useState } from 'react';
import { useSatelliteIntelligence } from '../../hooks/useSatelliteIntelligence';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { SatelliteCategory, SatelliteCatalogueItem } from '../../types/satelliteIntelligence';
import { CriticalityGauge } from './CriticalityGauge';
import { DetailsToggle } from '../common/DetailsToggle';
import { ScrollFadeContainer } from '../common/ScrollFadeContainer';
import { Search, ArrowRight } from 'lucide-react';
import { NavPage } from '../layout/Navbar';

interface SatelliteIntelligenceViewProps {
  initialSatelliteNoradId?: number;
  onNavigate: (page: NavPage, satelliteNoradId?: number) => void;
}

export const SatelliteIntelligenceView: React.FC<SatelliteIntelligenceViewProps> = ({
  initialSatelliteNoradId,
  onNavigate,
}) => {
  const {
    filteredSatellites,
    selectedSatellite,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    setSelectedSatelliteId,
  } = useSatelliteIntelligence(initialSatelliteNoradId);
  const { selectedMissionProfile } = useOrbitalIntelligence();

  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [displayedSat, setDisplayedSat] = useState<SatelliteCatalogueItem | null>(selectedSatellite);
  const [satPhase, setSatPhase] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (!selectedSatellite) {
      setDisplayedSat(null);
      return;
    }
    if (!displayedSat || displayedSat.id === selectedSatellite.id) {
      setDisplayedSat(selectedSatellite);
      setSatPhase('in');
      return;
    }
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayedSat(selectedSatellite);
      setSatPhase('in');
      return;
    }
    setSatPhase('out');
    const timer = window.setTimeout(() => {
      setDisplayedSat(selectedSatellite);
      setSatPhase('in');
    }, 150);
    return () => window.clearTimeout(timer);
  }, [selectedSatellite, displayedSat]);

  const categories: SatelliteCategory[] = [
    'All',
    'Earth Observation',
    'Communication',
    'Navigation',
    'Weather',
    'Disaster Monitoring',
  ];

  const getStatusDotColor = (status: string) => {
    const lower = status.toLowerCase();
    if (lower.includes('operational')) return 'bg-[var(--risk-routine)]';
    if (lower.includes('degraded')) return 'bg-[var(--risk-elevated)]';
    return 'bg-[var(--risk-urgent)]';
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-4 select-none">
      {/* 3-COLUMN OPEN LINE-PARTITIONED LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_1px_minmax(0,6fr)_1px_minmax(0,3fr)] gap-8 items-start">
        {/* COLUMN 1: PLAIN TEXT SATELLITE LIST */}
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] font-light text-[var(--text-2)]">
              Catalogue ({filteredSatellites.length})
            </span>

            <button
              type="button"
              onClick={() => setIsFilterOpen((v) => !v)}
              aria-expanded={isFilterOpen}
              className="link-shift text-[13px] font-light text-[var(--text-2)]"
            >
              <span>Filter</span>
              <span
                className="plus-rotate text-[var(--gold)]"
                data-open={isFilterOpen ? 'true' : 'false'}
                aria-hidden="true"
              >
                +
              </span>
            </button>
          </div>

          {/* Minimal Hairline Search Field */}
          <div className="flex items-center gap-2.5 input-underline pb-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-2)] shrink-0" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search name or NORAD ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-[14px] font-light text-[var(--text)] placeholder-[var(--text-2)] focus:outline-none"
            />
          </div>

          {/* Expandable Category Filter List (opened via "Filter" link) */}
          <div className="accordion-body" data-open={isFilterOpen ? 'true' : 'false'}>
            <div className="accordion-inner">
              <div className="panel-warm p-3 flex flex-wrap gap-1.5">
                {categories.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`menu-item-warm px-2.5 py-1 text-[13px] font-light ${
                        isSelected
                          ? 'text-[var(--gold)] bg-[var(--menu-hover)]'
                          : 'text-[var(--text-2)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Plain Text Scrollable List with hidden scrollbar & bottom fade */}
          <ScrollFadeContainer className="max-h-[540px] divide-y divide-[var(--line)]">
            {filteredSatellites.length === 0 ? (
              <div className="py-8 text-left text-[14px] font-light text-[var(--text-2)] space-y-2">
                <p>No satellites match your filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="link-shift text-[13px] text-[var(--gold)] hover:text-[var(--text)]"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredSatellites.map((sat) => {
                const isSelected = selectedSatellite?.id === sat.id;
                return (
                  <button
                    key={sat.id}
                    type="button"
                    onClick={() => setSelectedSatelliteId(sat.id)}
                    data-selected={isSelected ? 'true' : 'false'}
                    className="row-interactive w-full text-left py-4 pl-3.5 pr-2 group"
                  >
                    <div className="row-interactive-inner">
                      <div
                        className={`text-[15px] font-light transition-colors duration-200 ${
                          isSelected ? 'text-[var(--gold)]' : 'text-[var(--text)] group-hover:text-[var(--gold)]'
                        }`}
                      >
                        {sat.name}
                      </div>
                      <div className="text-[13px] font-light text-[var(--text-2)] font-data mt-0.5">
                        #{sat.noradId}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </ScrollFadeContainer>
        </div>

        {/* VERTICAL HAIRLINE DIVIDER */}
        <div className="divider-col-lg" aria-hidden="true" />

        {/* COLUMN 2: SELECTED NAME + CATEGORY + 3 FACTS + ONE-SENTENCE DESCRIPTION */}
        <div className="space-y-8">
          {displayedSat ? (
            <div
              key={displayedSat.id}
              className={`space-y-8 ${
                satPhase === 'out' ? 'sat-crossfade-exit' : 'sat-crossfade-enter'
              }`}
            >
              <div className="space-y-2.5">
                <h3 className="font-heading text-[clamp(1.5rem,3vw,2.45rem)] font-light tracking-[0.15em] text-[var(--text)] leading-tight">
                  {displayedSat.name}
                </h3>
                <div className="text-[14px] font-light text-[var(--gold)]">
                  {displayedSat.categoryChipLabel || displayedSat.category}
                  <span className="text-[var(--text-2)]">
                    {' '}
                    · NORAD #{displayedSat.noradId} · {displayedSat.operator}
                  </span>
                </div>
              </div>

              <div className="divider-h" aria-hidden="true" />

              {/* 3 Facts Only: Altitude, Orbit type, Status with generous spacing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-10 py-3">
                <div>
                  <div className="text-[13px] font-light text-[var(--text-2)]">Altitude</div>
                  <div className="text-[18px] font-light font-data text-[var(--text)] mt-2">
                    {displayedSat.altitudeKm.toLocaleString()} km
                  </div>
                </div>

                <div>
                  <div className="text-[13px] font-light text-[var(--text-2)]">Orbit type</div>
                  <div className="text-[18px] font-light font-data text-[var(--gold)] mt-2">
                    {displayedSat.orbit}
                  </div>
                </div>

                <div>
                  <div className="text-[13px] font-light text-[var(--text-2)]">Status</div>
                  <div className="text-[18px] font-light text-[var(--text)] mt-2 inline-flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${getStatusDotColor(
                        displayedSat.status
                      )}`}
                    />
                    <span>{displayedSat.status}</span>
                  </div>
                </div>
              </div>

              <div className="divider-h" aria-hidden="true" />

              {/* Concise One-Sentence Mission Description */}
              <p className="type-body text-[var(--text-2)] leading-relaxed">
                {selectedMissionProfile?.norad_id === displayedSat.noradId &&
                selectedMissionProfile.primary_mission_purpose
                  ? selectedMissionProfile.primary_mission_purpose.split(/(?<=[.!?])\s+/)[0]
                  : `${displayedSat.name} operates in ${displayedSat.orbitSubtype || displayedSat.orbit} carrying ${displayedSat.capabilities.sensorType.toLowerCase()} instrumentation for ${
                      displayedSat.supportedServices
                        .slice(0, 2)
                        .map((s) => s.name.toLowerCase())
                        .join(' and ') || 'continuous orbital Earth coverage'
                    }.`}
              </p>
            </div>
          ) : (
            <div className="py-12 text-left text-[14px] font-light text-[var(--text-2)]">
              Select a satellite from the catalogue.
            </div>
          )}
        </div>

        {/* VERTICAL HAIRLINE DIVIDER */}
        <div className="divider-col-lg" aria-hidden="true" />

        {/* COLUMN 3: BIG CRITICALITY SCORE + TIER LABEL + COLLAPSED DETAILS + */}
        <div className="space-y-6">
          <div className="text-[14px] font-light text-[var(--text-2)]">Mission criticality</div>

          {selectedSatellite && (
            <>
              <CriticalityGauge
                key={selectedSatellite.id}
                score={selectedSatellite.criticality.score}
                tier={selectedSatellite.criticality.tier}
              />

              <div className="border-t border-[var(--line)] pt-5">
                <DetailsToggle label="Details" defaultOpen={false}>
                  <div className="space-y-6 text-[14px] font-light">
                    {/* Orbital parameters & operator */}
                    <div className="space-y-2.5 border-b border-[var(--line)] pb-5">
                      <div className="flex justify-between gap-3">
                        <span className="text-[var(--text-2)]">Operator</span>
                        <span className="text-[var(--text)] text-right">{selectedSatellite.operator}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[var(--text-2)]">Category</span>
                        <span className="text-[var(--text)] text-right">{selectedSatellite.category}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[var(--text-2)]">Orbital period</span>
                        <span className="text-[var(--text)] font-data">{selectedSatellite.periodMin} min</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[var(--text-2)]">Inclination</span>
                        <span className="text-[var(--text)] font-data">{selectedSatellite.inclinationDeg}°</span>
                      </div>
                    </div>

                    {/* Why this score */}
                    <div className="space-y-3 border-b border-[var(--line)] pb-5">
                      <div className="text-[13px] font-light text-[var(--text-2)]">Why this score</div>
                      <div className="space-y-3">
                        {selectedSatellite.criticality.factors.map((factor) => (
                          <div key={factor.name} className="space-y-1">
                            <div className="flex justify-between items-baseline text-[13px]">
                              <span className="text-[var(--text)]">
                                {factor.name}
                                {factor.inverted ? ' *' : ''}
                              </span>
                              <span className="text-[var(--gold)] font-data">{factor.value}%</span>
                            </div>
                            <div className="w-full h-1 bg-[var(--line)]">
                              <div
                                className="h-full bg-[var(--gold)]"
                                style={{ width: `${factor.value}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-[12px] text-[var(--text-2)]">
                        * Fewer alternatives, higher criticality.
                      </p>
                    </div>

                    {/* Supported Earth services */}
                    <div className="space-y-2.5 border-b border-[var(--line)] pb-5">
                      <div className="text-[13px] font-light text-[var(--text-2)]">
                        Supported Earth services
                      </div>
                      <ul className="space-y-1.5 text-[13px] text-[var(--text)]">
                        {selectedSatellite.supportedServices.map((service) => (
                          <li key={service.name}>{service.name}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Capabilities table */}
                    <div className="space-y-2.5 border-b border-[var(--line)] pb-5">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-light text-[var(--text-2)]">Capabilities</span>
                        {selectedSatellite.dataSource === 'mock' && (
                          <span className="text-[12px] text-[var(--text-2)]">
                            Mock data. Illustrative values.
                          </span>
                        )}
                      </div>
                      <div className="divide-y divide-[var(--line)] text-[13px]">
                        <div className="py-2 flex flex-col gap-0.5">
                          <span className="text-[var(--text-2)]">Sensor type</span>
                          <span className="text-[var(--text)]">{selectedSatellite.capabilities.sensorType}</span>
                        </div>
                        <div className="py-2 flex flex-col gap-0.5">
                          <span className="text-[var(--text-2)]">Spatial resolution</span>
                          <span className="text-[var(--text)]">
                            {selectedSatellite.capabilities.spatialResolution}
                          </span>
                        </div>
                        <div className="py-2 flex flex-col gap-0.5">
                          <span className="text-[var(--text-2)]">Revisit time</span>
                          <span className="text-[var(--text)]">{selectedSatellite.capabilities.revisitTime}</span>
                        </div>
                        <div className="py-2 flex flex-col gap-0.5">
                          <span className="text-[var(--text-2)]">Coverage</span>
                          <span className="text-[var(--text)]">{selectedSatellite.capabilities.coverage}</span>
                        </div>
                        <div className="py-2 flex flex-col gap-0.5">
                          <span className="text-[var(--text-2)]">Data access</span>
                          <span className="text-[var(--text)]">{selectedSatellite.capabilities.dataAccess}</span>
                        </div>
                      </div>
                    </div>

                    {/* Scientific Note */}
                    <p className="text-[13px] text-[var(--text-2)] leading-relaxed">
                      Mission criticality does not change collision probability. It only indicates the importance of the service.
                    </p>

                    <button
                      type="button"
                      onClick={() => onNavigate('impact', selectedSatellite.noradId)}
                      className="btn-action-line text-[13px]"
                    >
                      <span>View service continuity</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </DetailsToggle>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
