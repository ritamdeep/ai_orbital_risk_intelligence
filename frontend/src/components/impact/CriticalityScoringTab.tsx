import React, { useEffect, useState } from 'react';
import { CriticalityAssessment } from '../../types/intelligence';
import { CheckCircle2 } from 'lucide-react';

interface CriticalityScoringTabProps {
  criticality: CriticalityAssessment;
}

export const CriticalityScoringTab: React.FC<CriticalityScoringTabProps> = ({ criticality }) => {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    setAnimated(false);
    const timer = setTimeout(() => {
      setAnimated(true);
    }, 50);
    return () => clearTimeout(timer);
  }, [criticality]);

  const factors = [
    {
      id: 'life_safety',
      label: 'Human Life & Safety Support',
      value: criticality.breakdown.life_safety_support,
      description: 'Early disaster warning, cyclone path evacuations, distress relay.',
    },
    {
      id: 'disaster_management',
      label: 'Disaster Management Operations',
      value: criticality.breakdown.disaster_management,
      description: 'Monsoon flood mapping, post-event structural damage assessment.',
    },
    {
      id: 'national_infrastructure',
      label: 'National Infrastructure & Defense',
      value: criticality.breakdown.national_infrastructure,
      description: 'Cadastral cartography, coastal surveillance, power/grid telecommunications.',
    },
    {
      id: 'commercial_scientific',
      label: 'Commercial & Scientific Research',
      value: criticality.breakdown.commercial_scientific,
      description: 'Agricultural yield forecasts, ocean chlorophyll, academic data sets.',
    },
  ];

  return (
    <div className="space-y-7">
      <div>
        <h3 className="type-card-title text-white">Explainable Criticality Assessment</h3>
        <p className="text-sm text-[#b4c6dc] mt-1">
          Evaluated against human life safety, disaster response dependencies, and national infrastructure value.
        </p>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* 2x2 Hairline-Partitioned Factor Grid (No Outer Boxes) */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 auto-rows-fr">
        <div
          className="hidden md:block divider-v pointer-events-none absolute top-0 bottom-0 left-1/2"
          aria-hidden="true"
        />
        <div
          className="hidden md:block divider-h pointer-events-none absolute left-0 right-0 top-1/2"
          aria-hidden="true"
        />

        {factors.map((factor, idx) => (
          <div
            key={factor.id}
            className={`py-5 space-y-3 ${
              idx % 2 === 0 ? 'md:pr-7' : 'md:pl-7'
            } ${idx > 0 ? 'border-t border-cyan-300/10 md:border-t-0' : ''}`}
          >
            <div className="flex justify-between items-baseline gap-2">
              <span className="text-sm font-sans font-semibold text-slate-100">
                {factor.label}
              </span>
              <span className="font-data text-cyan-300 font-semibold text-base text-glow-cyan">
                {factor.value}%
              </span>
            </div>

            <div className="w-full bg-white/[0.08] h-2.5 rounded-full overflow-hidden">
              <div
                className="progress-glow-fill h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: animated ? `${factor.value}%` : '0%' }}
              />
            </div>

            <p className="text-xs text-[#b4c6dc] leading-relaxed">{factor.description}</p>
          </div>
        ))}
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Deterministic Decision Rationale (No Box) */}
      <div className="space-y-4">
        <h4 className="type-label text-cyan-300">Deterministic Decision Rationale</h4>
        <p className="type-body text-slate-200">{criticality.rationale}</p>

        <div className="divider-h-subtle" aria-hidden="true" />

        <div className="space-y-2.5 pt-1">
          {criticality.scoring_factors.map((factor, idx) => (
            <div key={idx} className="flex items-start space-x-2.5 text-sm text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" strokeWidth={1.6} />
              <span className="leading-relaxed">{factor}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
