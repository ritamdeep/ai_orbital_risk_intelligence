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
import { ArrowRight } from 'lucide-react';

interface SelectedConjunctionPanelProps {
  conjunction: ConjunctionEvent | null;
  onOpenAlertsCentre: (event: ConjunctionEvent) => void;
}

export const SelectedConjunctionPanel: React.FC<SelectedConjunctionPanelProps> = ({
  conjunction,
  onOpenAlertsCentre,
}) => {
  const { satellites } = useOrbitalIntelligence();

  if (!conjunction) {
    return (
      <div className="glass-fade py-6 h-full flex items-start justify-start text-[#b4c6dc] text-sm font-sans text-left">
        Select a conjunction node to inspect orbital hazard and mission telemetry.
      </div>
    );
  }

  const matchedSat = satellites.find((s) =>
    isSameSatellite(s.noradId, conjunction.primary_object.norad_id)
  );
  const critScore = matchedSat ? matchedSat.criticality.score : 50;
  const critTier = matchedSat ? matchedSat.criticality.tier : 'Tier 2 High';
  const isTier1 = critScore >= 85 || critTier.toLowerCase().includes('1');

  const formattedUtcTime = formatUTC(conjunction.tca).substring(0, 16) + ' UTC';
  const timeRemainingStr = formatTimeRemaining(conjunction.tca);

  const statusDisplayMap: Record<string, { label: string; badgeClass: string }> = {
    UNREVIEWED: {
      label: 'Unreviewed',
      badgeClass: 'bg-white/[0.08] text-slate-200',
    },
    UNDER_EVALUATION: {
      label: 'Under Evaluation',
      badgeClass: 'bg-amber-500/15 text-amber-200',
    },
    MONITORING: {
      label: 'Monitoring',
      badgeClass: 'bg-cyan-500/15 text-cyan-200',
    },
    DISMISSED: {
      label: 'Dismissed',
      badgeClass: 'bg-white/[0.05] text-[#94adc9]',
    },
  };

  const statusInfo = statusDisplayMap[conjunction.investigation_status] || {
    label: conjunction.investigation_status.replace(/_/g, ' '),
    badgeClass: 'bg-white/[0.08] text-slate-200',
  };

  const hazardPct = Math.max(
    5,
    Math.min(100, Math.round((1 - conjunction.miss_distance_km / 20) * 100))
  );
  const isCloseHazard = conjunction.miss_distance_km < 5.0;

  return (
    <div
      data-stagger-card
      className="glass-fade py-2 flex flex-col justify-between h-full relative"
    >
      <div>
        <h3 className="type-card-title text-white">
          Selected Event: {conjunction.primary_object.name}
        </h3>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-data font-semibold bg-white/[0.08] text-slate-200">
            {conjunction.conjunction_id}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-sans font-medium ${statusInfo.badgeClass}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <div className="divider-h my-5" aria-hidden="true" />

        {/* 2x2 Hairline-Partitioned Telemetry Table (No Outer Box) */}
        <div className="relative grid grid-cols-2 auto-rows-fr">
          <div
            className="divider-v pointer-events-none absolute top-0 bottom-0 left-1/2"
            aria-hidden="true"
          />
          <div
            className="divider-h pointer-events-none absolute left-0 right-0 top-1/2"
            aria-hidden="true"
          />

          <div className="py-4 pr-4">
            <div className="type-label">Miss distance</div>
            <div className="text-lg font-semibold font-data text-cyan-300 text-glow-cyan mt-1">
              {formatDistance(conjunction.miss_distance_km)}
            </div>
          </div>

          <div className="py-4 pl-4">
            <div className="type-label">Relative velocity</div>
            <div className="text-lg font-semibold font-data text-white mt-1">
              {formatVelocity(conjunction.relative_velocity_km_s)}
            </div>
          </div>

          <div className="py-4 pr-4">
            <div className="type-label">Time of closest approach</div>
            <div className="text-xs font-semibold font-data text-slate-100 mt-1 leading-snug">
              {formattedUtcTime}
            </div>
            <div className="text-[11px] font-data text-amber-300 mt-0.5">
              ({timeRemainingStr})
            </div>
          </div>

          <div className="py-4 pl-4">
            <div className="type-label">Secondary object</div>
            <div className="text-xs font-semibold font-sans text-slate-100 mt-1 line-clamp-2 leading-snug">
              {conjunction.secondary_object.name}
            </div>
          </div>
        </div>

        <div className="divider-h my-5" aria-hidden="true" />

        {/* Mini Section 1: Orbital Hazard */}
        <div>
          <div className="flex items-center justify-between">
            <span className="type-label text-slate-200">Orbital Hazard</span>
          </div>

          <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden mt-2.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isCloseHazard
                  ? 'bg-gradient-to-r from-rose-600 via-rose-500 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.7)]'
                  : conjunction.miss_distance_km < 10
                  ? 'bg-gradient-to-r from-amber-500 to-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.55)]'
                  : 'progress-glow-fill'
              }`}
              style={{ width: `${hazardPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#94adc9] mt-2 font-sans">
            <span>Physical separation</span>
            <span className="text-[11px] italic">Closer = higher physical hazard</span>
          </div>
        </div>

        {/* Clean Fading Hairline + Eyebrow Label */}
        <div className="my-5 space-y-2.5">
          <div className="divider-h" aria-hidden="true" />
          <div className="type-label text-[10px] text-[#8fa3c4]">Assessed independently</div>
        </div>

        {/* Mini Section 2: Mission Criticality */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="type-label text-slate-200">Mission Criticality</div>
            <div className="text-2xl font-semibold font-data text-cyan-300 text-glow-cyan mt-1">
              {critScore}{' '}
              <span className="text-xs font-normal text-[#94adc9] font-data">/ 100</span>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-sans font-semibold tracking-wide uppercase ${
              isTier1
                ? 'bg-rose-500/15 text-rose-200'
                : 'bg-cyan-500/15 text-cyan-200'
            }`}
          >
            {critTier}
          </span>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="mt-6 space-y-3">
        <div className="divider-h" aria-hidden="true" />

        <div className="pt-2">
          <button
            type="button"
            onClick={() => onOpenAlertsCentre(conjunction)}
            className="btn-action-line group cursor-pointer"
          >
            <span>Open in Alerts Centre</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        <div className="text-xs font-sans text-[#94adc9] text-left">
          TLE uncertainty <span className="font-data text-slate-300">~1-3 km</span> in LEO
        </div>
      </div>
    </div>
  );
};
