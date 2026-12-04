import React from 'react';
import { EarthServiceImpact } from '../../types/intelligence';
import { formatEnum } from '../../utils/textFormatters';
import { AlertOctagon, MapPin } from 'lucide-react';

interface EarthServiceImpactTabProps {
  earthImpact: EarthServiceImpact;
}

export const EarthServiceImpactTab: React.FC<EarthServiceImpactTabProps> = ({ earthImpact }) => {
  return (
    <div className="space-y-7">
      <div>
        <h3 className="type-card-title text-white">Downstream Earth-Level Service Impact</h3>
        <p className="text-sm text-[#b4c6dc] mt-1">
          Identifies concrete disruption to ground services if this orbital asset degrades or becomes unavailable.
        </p>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Top Line-Partitioned Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_1px_minmax(0,2fr)] gap-7 items-stretch">
        {/* Severity & Lead Time */}
        <div className="py-2 space-y-2">
          <div className="type-label">Degradation Severity</div>
          <div className="font-body text-2xl font-semibold text-rose-300 text-glow-red tracking-[-0.02em]">
            {formatEnum(earthImpact.service_degradation_severity)}
          </div>
          <p className="text-sm text-[#b4c6dc]">
            Lead time to ground disruption:{' '}
            <span className="font-semibold font-data text-cyan-300">
              {earthImpact.lead_time_to_impact_hours} hours
            </span>
          </p>
        </div>

        <div className="divider-col-md" aria-hidden="true" />

        {/* Vulnerable Sectors */}
        <div className="py-2 space-y-3">
          <div className="type-label">Vulnerable Sectors</div>
          <div className="flex flex-wrap gap-2 pt-0.5">
            {earthImpact.disrupted_sectors.map((sec, idx) => (
              <span
                key={idx}
                className="px-3.5 py-1.5 rounded-full bg-white/[0.06] text-slate-100 text-xs sm:text-sm font-sans font-medium"
              >
                {sec}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Direct Consequences */}
      <div className="py-1 space-y-3.5">
        <h4 className="type-label text-cyan-300">Immediate Operational Disruption</h4>
        <div className="space-y-2.5">
          {earthImpact.immediate_consequences.map((conseq, idx) => (
            <div
              key={idx}
              className="flex items-start space-x-2.5 text-sm text-slate-200 leading-relaxed"
            >
              <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-1" strokeWidth={1.6} />
              <span>{conseq}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Regional Geographic Exposure */}
      <div className="py-1 space-y-3.5">
        <h4 className="type-label flex items-center space-x-2">
          <MapPin className="w-4 h-4 text-cyan-400 shrink-0" strokeWidth={1.6} />
          <span>Geographic Exposure Zones</span>
        </h4>
        <div className="flex flex-wrap gap-2.5 pt-0.5">
          {earthImpact.regional_exposure.map((reg, idx) => (
            <span
              key={idx}
              className="px-3.5 py-1.5 rounded-full bg-white/[0.05] text-slate-100 text-xs sm:text-sm font-sans font-medium"
            >
              {reg}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
