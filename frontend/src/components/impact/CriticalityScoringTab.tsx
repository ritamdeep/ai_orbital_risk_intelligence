import React from 'react';
import { CriticalityAssessment } from '../../types/intelligence';
import { AccordionItem } from '../common/DetailsToggle';

interface CriticalityScoringTabProps {
  criticality: CriticalityAssessment;
}

export const CriticalityScoringTab: React.FC<CriticalityScoringTabProps> = ({ criticality }) => {
  const factors = [
    {
      id: 'life_safety',
      label: 'Human life and safety support',
      value: criticality.breakdown.life_safety_support,
      description: 'Early disaster warning, cyclone path evacuations, distress relay.',
    },
    {
      id: 'disaster_management',
      label: 'Disaster management operations',
      value: criticality.breakdown.disaster_management,
      description: 'Monsoon flood mapping, post-event structural damage assessment.',
    },
    {
      id: 'national_infrastructure',
      label: 'National infrastructure and defense',
      value: criticality.breakdown.national_infrastructure,
      description: 'Cadastral cartography, coastal surveillance, power and grid timing.',
    },
    {
      id: 'commercial_scientific',
      label: 'Commercial and scientific research',
      value: criticality.breakdown.commercial_scientific,
      description: 'Agricultural yield forecasts, ocean chlorophyll, academic datasets.',
    },
  ];

  return (
    <div className="border-t border-[var(--line)]">
      <AccordionItem title="Criticality factor breakdown" rightHint="4 weighted criteria">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {factors.map((factor) => (
            <div key={factor.id} className="space-y-2 border-b border-[var(--line)] pb-4">
              <div className="flex justify-between items-baseline gap-2 text-[14px]">
                <span className="text-[var(--text)] font-light">{factor.label}</span>
                <span className="font-data text-[var(--gold)]">{factor.value}%</span>
              </div>
              <div className="w-full h-1 bg-[var(--line)]">
                <div className="h-full bg-[var(--gold)]" style={{ width: `${factor.value}%` }} />
              </div>
              <p className="text-[13px] font-light text-[var(--text-2)]">{factor.description}</p>
            </div>
          ))}
        </div>
      </AccordionItem>

      <AccordionItem title="Deterministic decision rationale" rightHint="Rule-based criteria">
        <div className="space-y-4 text-[14px] font-light">
          <p className="text-[var(--text)]">{criticality.rationale}</p>
          <ul className="space-y-2 text-[13px] text-[var(--text-2)] border-t border-[var(--line)] pt-3">
            {criticality.scoring_factors.map((factor, idx) => (
              <li key={idx}>— {factor}</li>
            ))}
          </ul>
        </div>
      </AccordionItem>
    </div>
  );
};
