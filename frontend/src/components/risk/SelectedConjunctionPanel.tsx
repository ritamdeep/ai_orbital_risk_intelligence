import React from 'react';
import { ConjunctionEvent } from '../../types/orbital';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { isSameSatellite } from '../../api/adapters';
import {
  formatDistance,
  formatVelocity,
  formatUTC,
  formatTimeRemaining,
} from '../../utils/formatters';
import { formatInvestigationStatus } from '../../utils/textFormatters';
import { DetailsToggle } from '../common/DetailsToggle';
import { ArrowRight, X } from 'lucide-react';

interface SelectedConjunctionPanelProps {
  conjunction: ConjunctionEvent;
  onClose: () => void;
  onOpenAlertsCentre: (event: ConjunctionEvent) => void;
}

/**
 * Right detail panel for Risk Analysis: opens ONLY when a chart point is clicked.
 * Shows 4 core values (Miss distance, Relative velocity, Time of closest approach, Mission criticality),
 * with everything else inside "Details +".
 */
export const SelectedConjunctionPanel: React.FC<SelectedConjunctionPanelProps> = ({
  conjunction,
  onClose,
  onOpenAlertsCentre,
}) => {
  const { satellites } = useOrbitalIntelligence();

  const matchedSat = satellites.find((s) =>
    isSameSatellite(s.noradId, conjunction.primary_object.norad_id)
  );
  const critScore = matchedSat ? matchedSat.criticality.score : 50;
  const critTier = matchedSat ? matchedSat.criticality.tier : 'Tier 2 High';
  const isTier1 = critScore >= 85 || critTier.toLowerCase().includes('1');

  const formattedUtcTime = formatUTC(conjunction.tca).substring(0, 16) + ' UTC';
  const timeRemainingStr = formatTimeRemaining(conjunction.tca);
  const statusLabel = formatInvestigationStatus(conjunction.investigation_status);

  return (
    <div className="space-y-6 py-2">
      {/* Header + Close button */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[13px] font-light text-[var(--text-2)]">Selected event</div>
          <h3 className="font-heading text-[18px] font-light tracking-[0.15em] text-[var(--text)]">
            {conjunction.primary_object.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event panel"
          className="text-[var(--text-2)] hover:text-[var(--text)] transition-colors duration-300 p-1"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* 4 Core Values Separated by 1px Lines */}
      <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
        <div className="py-4">
          <div className="text-[13px] font-light text-[var(--text-2)]">Miss distance</div>
          <div className="text-[20px] font-light font-data text-[var(--gold)] mt-1">
            {formatDistance(conjunction.miss_distance_km)}
          </div>
        </div>

        <div className="py-4">
          <div className="text-[13px] font-light text-[var(--text-2)]">Relative velocity</div>
          <div className="text-[18px] font-light font-data text-[var(--text)] mt-1">
            {formatVelocity(conjunction.relative_velocity_km_s)}
          </div>
        </div>

        <div className="py-4">
          <div className="text-[13px] font-light text-[var(--text-2)]">Time of closest approach</div>
          <div className="text-[15px] font-light font-data text-[var(--text)] mt-1">
            {formattedUtcTime}
          </div>
          <div className="text-[13px] font-light font-data text-[var(--text-2)] mt-0.5">
            {timeRemainingStr}
          </div>
        </div>

        <div className="py-4">
          <div className="text-[13px] font-light text-[var(--text-2)]">Mission criticality</div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-[20px] font-light font-data text-[var(--gold)]">{critScore}</span>
            <span className="text-[13px] font-light text-[var(--text-2)] font-data">/ 100</span>
          </div>
          <div className="inline-flex items-center gap-2 text-[13px] font-light text-[var(--text)] mt-1">
            <span
              className={`w-2 h-2 rounded-full ${isTier1 ? 'bg-[var(--risk-urgent)]' : 'bg-[var(--risk-routine)]'}`}
            />
            <span>{critTier}</span>
          </div>
        </div>
      </div>

      {/* Everything Else Behind "Details +" */}
      <DetailsToggle label="Details" defaultOpen={false}>
        <div className="space-y-4 text-[13px] font-light">
          <div className="flex justify-between gap-3">
            <span className="text-[var(--text-2)]">Event ID</span>
            <span className="text-[var(--text)] font-data">{conjunction.conjunction_id}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[var(--text-2)]">Secondary object</span>
            <span className="text-[var(--text)] text-right">{conjunction.secondary_object.name}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[var(--text-2)]">Investigation status</span>
            <span className="text-[var(--text)]">{statusLabel}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[var(--text-2)]">Altitude at TCA</span>
            <span className="text-[var(--text)] font-data">{conjunction.altitude_at_tca_km} km</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[var(--text-2)]">TLE uncertainty</span>
            <span className="text-[var(--text)] font-data">~1–3 km in LEO</span>
          </div>
          <p className="text-[var(--text-2)] pt-2 border-t border-[var(--line)] leading-relaxed">
            Physical separation and mission criticality are assessed independently.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onOpenAlertsCentre(conjunction)}
              className="btn-action-line text-[13px]"
            >
              <span>Open in Alerts Centre</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </DetailsToggle>
    </div>
  );
};
