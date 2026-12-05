import React, { useState, useEffect } from 'react';
import { ConjunctionEvent } from '../../types/orbital';
import { InvestigationStatus } from '../../types/common';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { isSameSatellite } from '../../api/adapters';
import { formatDistance, formatVelocity, formatUTC } from '../../utils/formatters';
import { formatEnum } from '../../utils/textFormatters';
import { PHYSICAL_SEVERITY_THRESHOLDS } from '../../constants/screeningConfig';
import { StatusDropdown } from './StatusDropdown';
import { ScrollFadeContainer } from '../common/ScrollFadeContainer';
import { Search, ArrowRight } from 'lucide-react';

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
}) => {
  const { satellites, openDossier } = useOrbitalIntelligence();
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvestigationStatus>('ALL');
  const [sortBy, setSortBy] = useState<AlertSortOption>('soonest_tca');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const eventParam = params.get('event');
      if (eventParam && conjunctions.some((c) => c.conjunction_id === eventParam)) {
        setExpandedIds((prev) => ({ ...prev, [eventParam]: true }));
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
    setToastMessage(`${eventId} updated to ${formatEnum(newStatus)}`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const getCriticality = (noradId: number) => {
    const sat = satellites.find((s) => isSameSatellite(s.noradId, noradId));
    return sat ? sat.criticality.score : 50;
  };

  const getCriticalityTier = (noradId: number) => {
    const sat = satellites.find((s) => isSameSatellite(s.noradId, noradId));
    return sat ? sat.criticality.tier : 'Tier 3 Moderate';
  };

  const toggleRow = (event: ConjunctionEvent) => {
    const id = event.conjunction_id;
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    onSelectConjunction(event);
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
      return getCriticality(b.primary_object.norad_id) - getCriticality(a.primary_object.norad_id);
    }
    return 0;
  });

  return (
    <div className="w-full max-w-4xl space-y-8 select-none relative">
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="panel-warm fixed bottom-6 right-6 z-[90] px-4 py-2.5 text-[13px] font-light text-[var(--gold)] fade-in-load"
        >
          {toastMessage}
        </div>
      )}

      {/* Search Field + Single "Filter" Link */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[200px] max-w-sm input-underline pb-1">
            <Search className="w-3.5 h-3.5 text-[var(--text-2)] shrink-0" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search satellite or event..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-[14px] font-light text-[var(--text)] placeholder-[var(--text-2)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen((v) => !v)}
            aria-expanded={isFilterOpen}
            className="link-shift text-[13px] font-light text-[var(--text-2)]"
          >
            <span>Filter ({filteredEvents.length})</span>
            <span
              className="plus-rotate text-[var(--gold)]"
              data-open={isFilterOpen ? 'true' : 'false'}
              aria-hidden="true"
            >
              +
            </span>
          </button>
        </div>

        {/* Collapsible Filter & Sort Strip */}
        <div className="accordion-body" data-open={isFilterOpen ? 'true' : 'false'}>
          <div className="accordion-inner">
            <div className="panel-warm p-3.5 mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] font-light">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'UNREVIEWED', 'UNDER_EVALUATION', 'MONITORING', 'DISMISSED'] as const).map(
                  (st) => {
                    const isActive = statusFilter === st;
                    const label = st === 'ALL' ? 'All' : formatEnum(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`menu-item-warm px-2.5 py-1 ${
                          isActive
                            ? 'text-[var(--gold)] bg-[var(--menu-hover)]'
                            : 'text-[var(--text-2)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="flex items-center gap-2 text-[var(--text-2)]">
                <span>Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as AlertSortOption)}
                  aria-label="Sort conjunction events"
                  className="bg-[#060403] text-[var(--text)] text-[13px] font-light focus:outline-none cursor-pointer border-b border-[var(--line)] pb-0.5"
                >
                  <option value="soonest_tca">Soonest TCA</option>
                  <option value="smallest_distance">Smallest miss distance</option>
                  <option value="highest_criticality">Highest criticality</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Scrollable List with hidden scrollbar, hover row slides & 40px bottom fade */}
      <ScrollFadeContainer className="max-h-[65vh] divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
        {sortedEvents.length === 0 ? (
          <div className="py-12 text-left text-[14px] font-light text-[var(--text-2)] space-y-2">
            <p>No conjunction events match your filter.</p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="link-shift text-[var(--gold)] hover:text-[var(--text)] text-[13px]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          sortedEvents.map((event) => {
            const isUrgent = event.miss_distance_km < PHYSICAL_SEVERITY_THRESHOLDS.URGENT_KM;
            const isCaution =
              !isUrgent && event.miss_distance_km <= PHYSICAL_SEVERITY_THRESHOLDS.CAUTION_KM;
            const dotClass = isUrgent
              ? 'bg-[var(--risk-urgent)]'
              : isCaution
              ? 'bg-[var(--risk-elevated)]'
              : 'bg-[var(--risk-routine)]';

            const isExpanded = Boolean(expandedIds[event.conjunction_id]);
            const isSelected = selectedConjunction?.conjunction_id === event.conjunction_id;
            const formattedUtc = formatUTC(event.tca).substring(0, 16) + ' UTC';
            const critScore = getCriticality(event.primary_object.norad_id);
            const critTier = formatEnum(getCriticalityTier(event.primary_object.norad_id));

            return (
              <div
                key={event.conjunction_id}
                data-selected={isSelected || isExpanded ? 'true' : 'false'}
                className={`row-interactive py-6 pl-3.5 pr-2 ${event.investigation_status === 'DISMISSED' ? 'opacity-60' : ''}`}
              >
                {/* ONE Compact Row: Severity dot | Satellite pair | Miss distance | TCA | Open link */}
                <div className="row-interactive-inner flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2 h-2 rounded-full ${dotClass} shrink-0`} />
                    <span
                      className={`text-[15px] font-light truncate ${
                        isSelected ? 'text-[var(--gold)]' : 'text-[var(--text)]'
                      }`}
                    >
                      {event.primary_object.name} × {event.secondary_object.name}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-[13px] font-light shrink-0 pl-5 sm:pl-0">
                    <span className="font-data text-[var(--text)]">
                      {formatDistance(event.miss_distance_km)}
                    </span>
                    <span className="font-data text-[var(--text-2)]">{formattedUtc}</span>
                    <button
                      type="button"
                      onClick={() => toggleRow(event)}
                      aria-expanded={isExpanded}
                      className="link-shift text-[var(--gold)] hover:text-[var(--text)]"
                    >
                      {isExpanded ? 'Close' : 'Open'}
                    </button>
                  </div>
                </div>

                {/* Expanded Accordion Content: Full Sentence + Status Dropdown + Inspect Dossier */}
                <div className="accordion-body" data-open={isExpanded ? 'true' : 'false'}>
                  <div className="accordion-inner">
                    <div className="ml-5 mt-4 p-4 sm:p-5 panel-warm space-y-4 text-[14px] font-light">
                      <p className="text-[var(--text-2)] leading-relaxed">
                        {(event.secondary_object.origin_debris_event ||
                          'Catalogued orbital fragmentation debris'
                        ).replace(/_/g, ' ')}{' '}
                        · Altitude {event.altitude_at_tca_km} km · Relative velocity{' '}
                        {formatVelocity(event.relative_velocity_km_s)} · Mission criticality{' '}
                        {critScore}/100 ({critTier}).
                      </p>

                      <div className="flex flex-wrap items-center gap-6 pt-1">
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
                          className="btn-action-line text-[13px]"
                        >
                          <span>Inspect dossier</span>
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </ScrollFadeContainer>

      {/* Single Gray Disclaimer Line */}
      <p className="text-[13px] font-light text-[var(--text-2)] max-w-none">
        Conjunction screening reflects coarse mean orbital elements and does not constitute certified collision probability.
      </p>
    </div>
  );
};
