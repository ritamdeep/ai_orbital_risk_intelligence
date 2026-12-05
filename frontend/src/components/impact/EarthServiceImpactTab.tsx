import React from 'react';
import { EarthServiceImpact } from '../../types/intelligence';
import { formatEnum } from '../../utils/textFormatters';
import { AccordionItem } from '../common/DetailsToggle';

interface EarthServiceImpactTabProps {
  earthImpact: EarthServiceImpact;
}

export const EarthServiceImpactTab: React.FC<EarthServiceImpactTabProps> = ({ earthImpact }) => {
  return (
    <div className="border-t border-[var(--line)]">
      <AccordionItem
        title="Degradation severity and vulnerable sectors"
        rightHint={`${formatEnum(earthImpact.service_degradation_severity)} · ${earthImpact.lead_time_to_impact_hours}h`}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-[14px] font-light">
          <div className="space-y-1.5">
            <div className="text-[13px] text-[var(--text-2)]">Degradation severity</div>
            <div className="text-[18px] text-[var(--text)] inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--risk-urgent)]" />
              <span>{formatEnum(earthImpact.service_degradation_severity)}</span>
            </div>
            <div className="text-[13px] text-[var(--text-2)]">
              Lead time to ground disruption:{' '}
              <span className="text-[var(--gold)] font-data">
                {earthImpact.lead_time_to_impact_hours} hours
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[13px] text-[var(--text-2)]">Vulnerable sectors</div>
            <p className="text-[var(--text)]">{earthImpact.disrupted_sectors.join(' · ')}</p>
          </div>
        </div>
      </AccordionItem>

      <AccordionItem
        title="Immediate operational disruption"
        rightHint={`${earthImpact.immediate_consequences.length} consequences`}
      >
        <ul className="space-y-2.5 text-[14px] font-light text-[var(--text)] pt-1">
          {earthImpact.immediate_consequences.map((conseq, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[var(--risk-urgent)] mt-2 shrink-0" />
              <span>{conseq}</span>
            </li>
          ))}
        </ul>
      </AccordionItem>

      <AccordionItem title="Geographic exposure zones">
        <p className="text-[14px] font-light text-[var(--text)] pt-1">
          {earthImpact.regional_exposure.join(' · ')}
        </p>
      </AccordionItem>
    </div>
  );
};
