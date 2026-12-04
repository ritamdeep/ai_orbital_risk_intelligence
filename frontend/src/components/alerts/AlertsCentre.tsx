import React, { useState, useEffect, useRef } from 'react';
import { ConjunctionEvent } from '../../types/orbital';
import { InvestigationStatus } from '../../types/common';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { isSameSatellite } from '../../api/adapters';
import {
  formatDistance,
  formatVelocity,
  formatUTC,
  formatTimeRemaining,
} from '../../utils/formatters';
import { formatEnum } from '../../utils/textFormatters';
import { PHYSICAL_SEVERITY_THRESHOLDS } from '../../constants/screeningConfig';
import { StatusDropdown } from './StatusDropdown';
import {
  Bell,
  ShieldAlert,
  AlertTriangle,
  Clock,
  Eye,
  Info,
  ArrowUpDown,
  Search,
  CheckCircle2,
} from 'lucide-react';

export type AlertSortOption = 'soonest_tca' | 'smallest_distance' | 'highest_criticality';

interface AlertsCentreProps {
  conjunctions: ConjunctionEvent[];
  selectedConjunction?: ConjunctionEvent | null;
  onSelectConjunction: (event: ConjunctionEvent) => void;
  onUpdateStatus: (conjunctionId: string, status: InvestigationStatus) => void;
  onNavigateToRisk?: (event: ConjunctionEvent) => void;
  onNavigateToContinuity?: (event: ConjunctionEvent) => void;
}

const LOCAL_STORAGE_STATUS_KEY = 'astravigil_conjunction_statuses';

export const AlertsCentre: React.FC<AlertsCentreProps> = ({
  conjunctions,
  selectedConjunction,
  onSelectConjunction,
  onUpdateStatus,
  onNavigateToRisk,
  onNavigateToContinuity,
}) => {
  const { satellites, overallFidelity, openDossier } = useOrbitalIntelligence();
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvestigationStatus>('ALL');
  const [sortBy, setSortBy] = useState<AlertSortOption>('soonest_tca');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setTimerTick] = useState<number>(0);

  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const interval = setInterval(() => {
      setTimerTick((prev) => prev + 1);
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_STATUS_KEY);
      if (saved) {
        const parsed: Record<string, InvestigationStatus> = JSON.parse(saved);
        Object.entries(parsed).forEach(([id, st]) => {
          const current = conjunctions.find((c) => c.conjunction_id === id);
          if (current && current.investigation_status !== st) {
            onUpdateStatus(id, st);
          }
        });
      }
    } catch {
      // Ignore restricted storage environments
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const eventParam = params.get('event');
      if (eventParam) {
        const found = conjunctions.find((c) => c.conjunction_id === eventParam);
        if (found) {
          setHighlightedEventId(eventParam);
          const timer = setTimeout(() => {
            setHighlightedEventId(null);
          }, 3000);
          return () => clearTimeout(timer);
        }
      }
    }
  }, [conjunctions]);

  const handleStatusChange = (eventId: string, newStatus: InvestigationStatus) => {
    onUpdateStatus(eventId, newStatus);

    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_STATUS_KEY);
      const currentMap: Record<string, InvestigationStatus> = saved ? JSON.parse(saved) : {};
      currentMap[eventId] = newStatus;
      localStorage.setItem(LOCAL_STORAGE_STATUS_KEY, JSON.stringify(currentMap));
    } catch {
      // Ignore storage errors
    }

    const formatted = formatEnum(newStatus);
    setToastMessage(`${eventId} set to ${formatted}`);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const getCriticality = (noradId: number) => {
    const sat = satellites.find((s) => isSameSatellite(s.noradId, noradId));
    return sat ? sat.criticality.score : 50;
  };

  const getCriticalityTier = (noradId: number) => {
    const sat = satellites.find((s) => isSameSatellite(s.noradId, noradId));
    return sat ? sat.criticality.tier : 'Tier 3 Moderate';
  };

  const filteredEvents = conjunctions.filter((c) => {
    if (statusFilter !== 'ALL' && c.investigation_status !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName =
        c.primary_object.name.toLowerCase().includes(q) ||
        c.secondary_object.name.toLowerCase().includes(q) ||
        c.conjunction_id.toLowerCase().includes(q);
      if (!matchName) return false;
    }
    return true;
  });

  const sortedEvents = [...filteredEvents].sort((a, b) => {
    if (sortBy === 'soonest_tca') {
      return new Date(a.tca).getTime() - new Date(b.tca).getTime();
    }
    if (sortBy === 'smallest_distance') {
      return a.miss_distance_km - b.miss_distance_km;
    }
    if (sortBy === 'highest_criticality') {
      return (
        getCriticality(b.primary_object.norad_id) - getCriticality(a.primary_object.norad_id)
      );
    }
    return 0;
  });

  const statusCounts = {
    ALL: conjunctions.length,
    UNREVIEWED: conjunctions.filter((c) => c.investigation_status === 'UNREVIEWED').length,
    UNDER_EVALUATION: conjunctions.filter((c) => c.investigation_status === 'UNDER_EVALUATION')
      .length,
    MONITORING: conjunctions.filter((c) => c.investigation_status === 'MONITORING').length,
    DISMISSED: conjunctions.filter((c) => c.investigation_status === 'DISMISSED').length,
  };

  const getCriticalityChip = (noradId: number) => {
    const score = getCriticality(noradId);
    const tier = getCriticalityTier(noradId);
    const formattedTier = formatEnum(tier);
    const isTier1 = tier === 'TIER_1_CRITICAL' || score >= 85;
    const isTier2 = !isTier1 && (tier === 'TIER_2_HIGH' || score >= 70);

    let chipClasses = 'bg-violet-500/15 text-violet-200';
    if (isTier1) {
      chipClasses = 'bg-rose-500/15 text-rose-200';
    } else if (isTier2) {
      chipClasses = 'bg-amber-500/15 text-amber-200';
    }

    return (
      <span
        className={`px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold tracking-wide whitespace-nowrap ${chipClasses}`}
      >
        Mission criticality <span className="font-data">{score}</span> · {formattedTier}
      </span>
    );
  };

  return (
    <div className="w-full space-y-6 select-none relative">
      {/* Floating Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="glass-fade-popover fixed bottom-6 right-6 z-50 px-4 py-3 text-xs font-sans font-medium text-cyan-200 flex items-center space-x-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" strokeWidth={1.6} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Page Header (Consistent Across All Pages) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Bell className="w-6 h-6 text-cyan-300 shrink-0" strokeWidth={1.5} />
            <h1 className="type-page-title">Orbital Risk Alerts Centre</h1>
            <span
              aria-live="polite"
              className="px-3 py-1 text-xs font-sans font-semibold rounded-full bg-cyan-500/15 text-cyan-200"
            >
              <span className="font-data">{filteredEvents.length}</span> Events
            </span>
            {overallFidelity !== 'Live' && (
              <span className="text-xs text-[#94adc9] font-sans italic hidden sm:inline">
                Mock data. Illustrative values.
              </span>
            )}
          </div>
          <p className="text-sm text-[#b4c6dc] mt-1.5 font-sans">
            Operational triage dashboard for conjunction investigation and alert dispositioning.
          </p>
        </div>

        {/* Sort & Search Borderless Feathered Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="glass-fade-pill relative flex items-center px-3.5 py-1.5">
            <Search className="w-4 h-4 text-[#94adc9] mr-2 shrink-0" strokeWidth={1.6} />
            <input
              type="text"
              placeholder="Filter name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-xs sm:text-sm text-white placeholder-[#94adc9] focus:outline-none font-sans w-40 sm:w-48"
            />
          </div>

          <div className="glass-fade-pill flex items-center space-x-2 px-3.5 py-1.5 text-xs sm:text-sm font-sans text-slate-200">
            <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" strokeWidth={1.6} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AlertSortOption)}
              aria-label="Sort conjunction events"
              className="bg-transparent text-slate-100 text-xs sm:text-sm font-sans focus:outline-none cursor-pointer"
            >
              <option value="soonest_tca" className="bg-[#0b1325] text-slate-100">
                Soonest TCA
              </option>
              <option value="smallest_distance" className="bg-[#0b1325] text-slate-100">
                Smallest miss distance
              </option>
              <option value="highest_criticality" className="bg-[#0b1325] text-slate-100">
                Highest criticality
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Pills Bar (Borderless Feathered Pill) */}
      <div className="flex items-center overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label="Conjunction status filters"
          className="glass-fade-pill flex items-center p-1.5 shrink-0 gap-1"
        >
          {(['ALL', 'UNREVIEWED', 'UNDER_EVALUATION', 'MONITORING', 'DISMISSED'] as const).map(
            (st) => {
              const isActive = statusFilter === st;
              const count = statusCounts[st];
              const label = st === 'ALL' ? 'All' : formatEnum(st);

              return (
                <button
                  key={st}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(st)}
                  className={`relative flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-sans font-medium transition-all duration-200 whitespace-nowrap border-0 ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-200 font-semibold'
                      : 'bg-transparent text-[#b4c6dc] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`text-[11px] font-data px-1.5 py-0.2 rounded-full ${
                      isActive
                        ? 'bg-cyan-400/25 text-cyan-100 font-semibold'
                        : 'bg-white/[0.08] text-[#94adc9]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            }
          )}
        </div>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* MAIN ALERTS STREAM — Borderless Feathered Frosted Backdrop + Hairline Rows */}
      <div data-stagger-card className="glass-fade py-2">
        {/* Scientific Rule #1 Note Strip */}
        <div className="py-3 text-xs text-[#b4c6dc] flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-sans">
          <div className="flex items-start sm:items-center space-x-2">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.6} />
            <span className="leading-relaxed">
              <strong className="text-slate-100 font-semibold">Scientific Rule #1:</strong> Preliminary close-approach screening is based on public SGP4 mean elements and does not constitute a certified Conjunction Data Message (CDM).
            </span>
          </div>
          <span className="text-xs text-[#94adc9] shrink-0">
            TLE uncertainty <span className="font-data text-slate-200">~1-3 km</span> in LEO
          </span>
        </div>

        <div className="divider-h-subtle" aria-hidden="true" />

        {/* Legend strip */}
        <div className="py-2.5 text-xs text-[#94adc9] font-sans flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.7)] shrink-0" />
            <span>Left edge = physical miss distance.</span>
          </span>
          <span className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.7)] shrink-0" />
            <span>Chip = mission criticality.</span>
          </span>
          <span className="text-slate-200 font-semibold">Assessed independently.</span>
        </div>

        <div className="divider-h" aria-hidden="true" />

        {/* SMOOTH-SCROLLING EVENT ROWS LIST (data-lenis-prevent isolates inner wheel scroll) */}
        <div
          data-lenis-prevent
          className="max-h-[68vh] overflow-y-auto overscroll-contain scroll-smooth"
        >
          {sortedEvents.length === 0 ? (
            <div className="py-12 text-left text-[#b4c6dc] text-sm font-sans space-y-2.5">
              <p>No conjunction events match the selected filter criteria.</p>
              <button
                onClick={() => {
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
                className="text-cyan-300 hover:underline text-sm font-medium"
              >
                Reset filters
              </button>
            </div>
          ) : (
            sortedEvents.map((event, idx) => {
              const isUrgent = event.miss_distance_km < PHYSICAL_SEVERITY_THRESHOLDS.URGENT_KM;
              const isCaution =
                !isUrgent && event.miss_distance_km <= PHYSICAL_SEVERITY_THRESHOLDS.CAUTION_KM;
              const isDismissed = event.investigation_status === 'DISMISSED';
              const isSelectedRow =
                selectedConjunction?.conjunction_id === event.conjunction_id ||
                highlightedEventId === event.conjunction_id;

              let leftEdgeClass = 'border-l-2 border-l-sky-400/45';
              if (isUrgent) {
                leftEdgeClass = 'border-l-2 border-l-rose-500';
              } else if (isCaution) {
                leftEdgeClass = 'border-l-2 border-l-amber-400';
              }

              const formattedUtc = formatUTC(event.tca).substring(0, 16) + ' UTC';
              const timeRemaining = formatTimeRemaining(event.tca);

              return (
                <React.Fragment key={event.conjunction_id}>
                  {idx > 0 && <div className="divider-h-subtle" aria-hidden="true" />}
                  <div
                    data-alert-row
                    ref={(el) => {
                      rowRefs.current[event.conjunction_id] = el;
                    }}
                    className={`pl-4 pr-2 py-5 transition-all duration-200 ${leftEdgeClass} ${
                      isDismissed ? 'opacity-60' : ''
                    } ${
                      isSelectedRow
                        ? 'row-selected-fade'
                        : 'row-hover-fade'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-start space-x-3.5 flex-1 min-w-0">
                        <div className="shrink-0 mt-0.5">
                          {isUrgent ? (
                            <ShieldAlert className="w-5 h-5 text-rose-400" strokeWidth={1.5} />
                          ) : isCaution ? (
                            <AlertTriangle className="w-5 h-5 text-amber-400" strokeWidth={1.5} />
                          ) : (
                            <Eye className="w-5 h-5 text-cyan-300" strokeWidth={1.5} />
                          )}
                        </div>

                        <div className="space-y-2 flex-1 min-w-0">
                          {/* Line 1: Primary vs Secondary + ID + Criticality Chip */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-body font-semibold text-white text-base tracking-[-0.01em]">
                              {event.primary_object.name}
                            </span>
                            <span className="text-xs text-[#94adc9] font-sans">vs.</span>
                            <span className="text-sm font-sans font-medium text-slate-200">
                              {event.secondary_object.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-data font-medium bg-white/[0.06] text-[#b4c6dc]">
                              {event.conjunction_id}
                            </span>
                            {getCriticalityChip(event.primary_object.norad_id)}
                          </div>

                          {/* Line 2: Separation, Relative Speed, TCA with Live Countdown */}
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-[13px] font-sans text-[#b4c6dc]">
                            <div>
                              Separation:{' '}
                              <strong
                                className={`font-data font-semibold ${
                                  isUrgent ? 'text-rose-300 text-glow-red' : 'text-cyan-300'
                                }`}
                              >
                                {formatDistance(event.miss_distance_km)}
                              </strong>
                            </div>
                            <div>
                              Relative speed:{' '}
                              <strong className="font-data font-semibold text-white">
                                {formatVelocity(event.relative_velocity_km_s)}
                              </strong>
                            </div>
                            <div className="flex items-center space-x-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#94adc9]" strokeWidth={1.6} />
                              <span>
                                TCA: <span className="font-data text-slate-100">{formattedUtc}</span>{' '}
                                <span className="font-data text-amber-300 font-semibold">
                                  ({timeRemaining})
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Line 3: Calm muted secondary description & altitude */}
                          <div className="text-xs text-[#94adc9] font-sans leading-relaxed">
                            {event.secondary_object.origin_debris_event ||
                              'Catalogued orbital fragmentation debris'}{' '}
                            •{' '}
                            <span>
                              Altitude:{' '}
                              <span className="font-data text-[#b4c6dc]">
                                {event.altitude_at_tca_km} km
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Status Dropdown + Inspect Dossier Button */}
                      <div className="flex items-center space-x-3 self-start lg:self-center shrink-0 pt-1 lg:pt-0">
                        <StatusDropdown
                          status={event.investigation_status}
                          onChange={(newStatus) =>
                            handleStatusChange(event.conjunction_id, newStatus)
                          }
                        />

                        <button
                          type="button"
                          onClick={() => {
                            openDossier(event);
                            onSelectConjunction(event);
                          }}
                          className="glass-fade-pill inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-sans font-medium text-slate-100 hover:text-cyan-200 transition-colors duration-200"
                        >
                          <Eye className="w-3.5 h-3.5 text-cyan-400" strokeWidth={1.6} />
                          <span>Inspect Dossier</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Compact Footer Disclaimer (Borderless) */}
      <div className="py-1 flex items-start sm:items-center space-x-2.5 text-xs text-[#b4c6dc]">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.6} />
        <p className="leading-relaxed">
          <strong className="text-slate-100 font-semibold">ASTRAVIGIL Scientific Disclaimer:</strong> Conjunction screening reflects coarse mean orbital elements. Alerts do not constitute certified probability calculations or guaranteed collision trajectories.
        </p>
      </div>
    </div>
  );
};
