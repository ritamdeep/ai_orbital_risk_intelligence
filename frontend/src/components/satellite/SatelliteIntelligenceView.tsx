import React, { useState, useEffect } from 'react';
import { useSatelliteIntelligence } from '../../hooks/useSatelliteIntelligence';
import { SatelliteCategory } from '../../types/satelliteIntelligence';
import { CriticalityGauge } from './CriticalityGauge';
import { SatelliteHeroIllustration } from './SatelliteHeroIllustration';
import {
  Search,
  Satellite,
  ArrowRight,
  Droplets,
  Wind,
  Building2,
  Shield,
  Waves,
  CloudSun,
  Sprout,
  LifeBuoy,
  Info,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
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

  const categories: SatelliteCategory[] = [
    'All',
    'Earth Observation',
    'Communication',
    'Navigation',
    'Weather',
    'Disaster Monitoring',
  ];

  const [animatedFactorValues, setAnimatedFactorValues] = useState<number[]>([]);
  const [activeTooltip, setActiveTooltip] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedSatellite) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setAnimatedFactorValues(selectedSatellite.criticality.factors.map((f) => f.value));
      return;
    }

    setAnimatedFactorValues(selectedSatellite.criticality.factors.map(() => 0));
    const timer = setTimeout(() => {
      setAnimatedFactorValues(selectedSatellite.criticality.factors.map((f) => f.value));
    }, 50);

    return () => clearTimeout(timer);
  }, [selectedSatellite]);

  const renderServiceIcon = (iconName: string) => {
    switch (iconName) {
      case 'flood':
        return <Droplets className="w-3.5 h-3.5 text-cyan-400" />;
      case 'cyclone':
        return <Wind className="w-3.5 h-3.5 text-cyan-400" />;
      case 'urban':
        return <Building2 className="w-3.5 h-3.5 text-cyan-400" />;
      case 'defense':
        return <Shield className="w-3.5 h-3.5 text-cyan-400" />;
      case 'ocean':
        return <Waves className="w-3.5 h-3.5 text-cyan-400" />;
      case 'agriculture':
        return <Sprout className="w-3.5 h-3.5 text-cyan-400" />;
      case 'weather':
        return <CloudSun className="w-3.5 h-3.5 text-cyan-400" />;
      case 'search':
        return <LifeBuoy className="w-3.5 h-3.5 text-cyan-400" />;
      default:
        return <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />;
    }
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 select-none">
      {/* 3-COLUMN RESPONSIVE LINE-PARTITIONED LAYOUT (Full-height vertical fading hairlines on desktop, horizontal on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_1px_minmax(0,6fr)_1px_minmax(0,3fr)] gap-7 lg:gap-7 items-stretch">
        {/* ======================================================== */}
        {/* COLUMN 1: SATELLITE CATALOGUE                             */}
        {/* ======================================================== */}
        <div data-transition-catalogue className="glass-fade py-2 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="type-card-title text-white">Satellite Catalogue</h2>
            <span className="text-xs font-sans text-[#94adc9]">
              <span className="font-data text-slate-200">{filteredSatellites.length}</span> Satellites
            </span>
          </div>

          {/* Borderless Feathered Search Input */}
          <div className="glass-fade-pill relative flex items-center px-3.5 py-2">
            <Search className="w-4 h-4 text-[#94adc9] mr-2.5 shrink-0" strokeWidth={1.6} />
            <input
              type="text"
              placeholder="Search by satellite or NORAD ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-[#94adc9] focus:outline-none font-sans"
            />
          </div>

          {/* Borderless Category Filter Chips */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-sans transition-colors duration-200 border-0 ${
                    isSelected
                      ? 'bg-cyan-400/15 text-cyan-200 font-semibold'
                      : 'bg-transparent text-[#94adc9] hover:text-white hover:bg-white/[0.05] font-medium'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* Scrollable Satellite List (Hairline-separated rows, 2px cyan left accent on active; data-lenis-prevent isolates inner wheel scroll) */}
          <div
            data-lenis-prevent
            className="max-h-[560px] overflow-y-auto overscroll-contain pr-1"
          >
            {filteredSatellites.length === 0 ? (
              <div className="py-10 text-left text-sm text-[#b4c6dc] space-y-2">
                <XCircle className="w-8 h-8 text-[#94adc9] opacity-70" strokeWidth={1.5} />
                <p>No satellites match your filters</p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="text-xs text-cyan-300 hover:underline font-medium"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredSatellites.map((sat, idx) => {
                const isSelected = selectedSatellite?.id === sat.id;

                return (
                  <React.Fragment key={sat.id}>
                    {idx > 0 && <div className="divider-h-subtle" aria-hidden="true" />}
                    <button
                      onClick={() => setSelectedSatelliteId(sat.id)}
                      tabIndex={0}
                      className={`w-full text-left py-3.5 pl-3.5 pr-2 transition-all duration-200 flex items-center space-x-3 ${
                        isSelected
                          ? 'row-selected-fade'
                          : 'border-l-2 border-l-transparent row-hover-fade'
                      }`}
                    >
                      <Satellite
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-cyan-300' : 'text-[#8fa3c4]'
                        }`}
                        strokeWidth={1.6}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div
                          className={`font-body font-semibold text-sm leading-tight truncate ${
                            isSelected ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {sat.name}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#94adc9] font-data">
                            #{sat.noradId}
                          </span>
                          <span className="shrink-0 text-[10px] font-sans font-medium text-cyan-300/85">
                            {sat.categoryChipLabel}
                          </span>
                        </div>
                      </div>
                    </button>
                  </React.Fragment>
                );
              })
            )}
          </div>
        </div>

        {/* FULL-HEIGHT FADING VERTICAL DIVIDER (Horizontal on mobile) */}
        <div className="divider-col-lg" aria-hidden="true" />

        {/* ======================================================== */}
        {/* COLUMN 2: CENTRE SATELLITE DETAILS                        */}
        {/* ======================================================== */}
        <div data-stagger-card className="py-2 space-y-6">
          {selectedSatellite ? (
            <>
              {/* Header: Satellite Name & Borderless Category Tags */}
              <div className="glass-fade flex flex-wrap items-center justify-between gap-3 pb-2">
                <h1 className="type-page-title">{selectedSatellite.name}</h1>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-sans font-semibold bg-cyan-500/15 text-cyan-200">
                    {selectedSatellite.orbitSubtype}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-sans font-semibold bg-violet-500/15 text-violet-200">
                    {selectedSatellite.category}
                  </span>
                </div>
              </div>

              <div className="divider-h" aria-hidden="true" />

              {/* Hero Panel with 3D Orbital Satellite Model (vertical edge fade) */}
              <SatelliteHeroIllustration satelliteName={selectedSatellite.name} />

              <div className="divider-h" aria-hidden="true" />

              {/* 6 Spec Tiles Grid: Clean Data Table with Internal Fading Hairlines & No Outer Border */}
              <div className="glass-fade relative py-1">
                <div className="relative grid grid-cols-2 sm:grid-cols-3 auto-rows-fr">
                  {/* Desktop (sm+) internal fading grid hairlines: 2 vertical + 1 horizontal */}
                  <div
                    className="hidden sm:block divider-v pointer-events-none absolute top-0 bottom-0 left-1/3"
                    aria-hidden="true"
                  />
                  <div
                    className="hidden sm:block divider-v pointer-events-none absolute top-0 bottom-0 left-2/3"
                    aria-hidden="true"
                  />
                  <div
                    className="hidden sm:block divider-h pointer-events-none absolute left-0 right-0 top-1/2"
                    aria-hidden="true"
                  />

                  {/* Mobile (<sm) internal fading grid hairlines: 1 vertical + 2 horizontal */}
                  <div
                    className="sm:hidden divider-v pointer-events-none absolute top-0 bottom-0 left-1/2"
                    aria-hidden="true"
                  />
                  <div
                    className="sm:hidden divider-h pointer-events-none absolute left-0 right-0 top-1/3"
                    aria-hidden="true"
                  />
                  <div
                    className="sm:hidden divider-h pointer-events-none absolute left-0 right-0 top-2/3"
                    aria-hidden="true"
                  />

                  <div className="py-5 pr-4 sm:pr-5">
                    <div className="type-label">Altitude</div>
                    <div className="text-lg font-semibold font-data text-white mt-1.5">
                      {selectedSatellite.altitudeKm.toLocaleString()} km
                    </div>
                  </div>

                  <div className="py-5 pl-4 sm:px-5">
                    <div className="type-label">Orbit type</div>
                    <div className="text-lg font-semibold font-data text-cyan-200 mt-1.5">
                      {selectedSatellite.orbit}
                    </div>
                  </div>

                  <div className="py-5 pr-4 sm:pr-0 sm:pl-5">
                    <div className="type-label">Operator</div>
                    <div className="text-base font-body font-semibold text-white mt-1.5 truncate">
                      {selectedSatellite.operator}
                    </div>
                  </div>

                  <div className="py-5 pl-4 sm:pl-0 sm:pr-5">
                    <div className="type-label">Orbital period</div>
                    <div className="text-lg font-semibold font-data text-white mt-1.5">
                      {selectedSatellite.periodMin} min
                    </div>
                  </div>

                  <div className="py-5 pr-4 sm:px-5">
                    <div className="type-label">Inclination</div>
                    <div className="text-lg font-semibold font-data text-white mt-1.5">
                      {selectedSatellite.inclinationDeg}°
                    </div>
                  </div>

                  <div className="py-5 pl-4 sm:pl-5">
                    <div className="type-label">Mission status</div>
                    <div className="text-base font-sans font-semibold text-emerald-300 mt-1.5 flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] animate-pulse" />
                      <span>{selectedSatellite.status}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="divider-h" aria-hidden="true" />

              {/* Capabilities Section (Line-Partitioned, No Box) */}
              <div className="glass-fade py-2 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <h3 className="type-card-title text-white">Capabilities</h3>
                  {selectedSatellite.dataSource === 'mock' && (
                    <span className="text-xs text-[#94adc9] font-sans italic">
                      Mock data. Illustrative values.
                    </span>
                  )}
                </div>

                <div className="text-sm">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between py-3 gap-1">
                    <span className="text-[#94adc9] font-medium w-44 shrink-0">Sensor type</span>
                    <span className="text-slate-100 font-medium text-left flex-1">
                      {selectedSatellite.capabilities.sensorType}
                    </span>
                  </div>
                  <div className="divider-h-subtle" aria-hidden="true" />

                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between py-3 gap-1">
                    <span className="text-[#94adc9] font-medium w-44 shrink-0">
                      Spatial resolution
                    </span>
                    <span className="text-slate-100 font-medium text-left flex-1">
                      {selectedSatellite.capabilities.spatialResolution}
                    </span>
                  </div>
                  <div className="divider-h-subtle" aria-hidden="true" />

                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between py-3 gap-1">
                    <span className="text-[#94adc9] font-medium w-44 shrink-0">Revisit time</span>
                    <span className="text-slate-100 font-medium text-left flex-1">
                      {selectedSatellite.capabilities.revisitTime}
                    </span>
                  </div>
                  <div className="divider-h-subtle" aria-hidden="true" />

                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between py-3 gap-1">
                    <span className="text-[#94adc9] font-medium w-44 shrink-0">Coverage</span>
                    <span className="text-slate-100 font-medium text-left flex-1">
                      {selectedSatellite.capabilities.coverage}
                    </span>
                  </div>
                  <div className="divider-h-subtle" aria-hidden="true" />

                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between py-3 gap-1">
                    <span className="text-[#94adc9] font-medium w-44 shrink-0">Data access</span>
                    <span className="text-slate-100 font-medium text-left flex-1">
                      {selectedSatellite.capabilities.dataAccess}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="glass-fade py-12 text-left text-[#b4c6dc]">
              Select a satellite from the catalogue.
            </div>
          )}
        </div>

        {/* FULL-HEIGHT FADING VERTICAL DIVIDER (Horizontal on mobile) */}
        <div className="divider-col-lg" aria-hidden="true" />

        {/* ======================================================== */}
        {/* COLUMN 3: MISSION CRITICALITY                             */}
        {/* ======================================================== */}
        <div data-stagger-card className="glass-fade py-2 space-y-6">
          <div>
            <h2 className="type-card-title text-white">Mission Criticality</h2>
          </div>

          {selectedSatellite && (
            <CriticalityGauge
              score={selectedSatellite.criticality.score}
              tier={selectedSatellite.criticality.tier}
            />
          )}

          {selectedSatellite && <div className="divider-h" aria-hidden="true" />}

          {/* "Why this score" Section — Separated by Fading Hairline */}
          {selectedSatellite && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-body font-semibold text-white">
                  Why this score
                </span>
                <span className="type-label text-[10px]">Explainable Criteria</span>
              </div>

              <div className="space-y-3.5">
                {selectedSatellite.criticality.factors.map((factor, idx) => {
                  const currentVal = animatedFactorValues[idx] ?? factor.value;

                  return (
                    <div
                      key={factor.name}
                      className="space-y-1.5 relative"
                      onMouseEnter={() => setActiveTooltip(idx)}
                      onMouseLeave={() => setActiveTooltip(null)}
                    >
                      <div className="flex justify-between items-baseline text-xs">
                        <span className="text-slate-200 font-sans font-medium truncate pr-2 flex items-center space-x-1">
                          <span>{factor.name}</span>
                          {factor.inverted && (
                            <span className="text-xs text-cyan-300 font-semibold">*</span>
                          )}
                        </span>
                        <span className="font-data text-cyan-300 font-semibold text-xs">
                          {factor.value}%
                        </span>
                      </div>

                      <div className="w-full bg-white/[0.08] h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full progress-glow-fill transition-all duration-700 ease-out"
                          style={{ width: `${currentVal}%` }}
                        />
                      </div>

                      {activeTooltip === idx && (
                        <div className="glass-fade-popover absolute left-0 bottom-full mb-1.5 z-30 text-slate-100 text-xs p-2.5 max-w-xs font-sans pointer-events-none">
                          {factor.description}
                          {factor.inverted && (
                            <div className="text-cyan-300 mt-1 font-semibold">
                              (Fewer alternatives, higher criticality)
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="text-xs text-[#94adc9] flex items-center space-x-1.5 pt-0.5">
                <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" strokeWidth={1.6} />
                <span>*Fewer alternatives, higher criticality</span>
              </div>
            </div>
          )}

          {selectedSatellite && <div className="divider-h" aria-hidden="true" />}

          {/* Supported Earth Services — Separated by Fading Hairline, Borderless Items */}
          {selectedSatellite && (
            <div className="space-y-3">
              <div className="type-label">Supported Earth Services</div>
              <div className="flex flex-wrap gap-x-4 gap-y-2.5">
                {selectedSatellite.supportedServices.map((service) => (
                  <div
                    key={service.name}
                    className="inline-flex items-center space-x-1.5 text-xs font-sans font-medium text-slate-100"
                  >
                    {renderServiceIcon(service.icon)}
                    <span>{service.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="divider-h" aria-hidden="true" />

          {/* Scientific Disclaimer Note (No Box) */}
          <p className="text-xs text-[#b4c6dc] leading-relaxed">
            Mission criticality does not change collision probability. It only indicates the importance of the service.
          </p>

          {/* Secondary Action Link-Button (Keeps "Explore Continuity" as the sole solid CTA) */}
          {selectedSatellite && (
            <div>
              <button
                onClick={() => onNavigate('impact', selectedSatellite.noradId)}
                className="btn-action-line group"
              >
                <span>View Service Continuity</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FOOTER DISCLAIMER */}
      <div className="text-left text-xs text-[#94adc9] font-sans pt-1">
        Mission criticality is an explainable, rule-based assessment. Physical orbital risk is assessed separately.
      </div>
    </div>
  );
};
