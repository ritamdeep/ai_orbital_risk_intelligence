import React from 'react';
import { CountUpNumber } from '../common/CountUpNumber';

interface CriticalityGaugeProps {
  score: number;
  tier: string;
}

/**
 * Minimal criticality score readout (big score + tier label, no glowing arc or pill badge).
 */
export const CriticalityGauge: React.FC<CriticalityGaugeProps> = ({ score, tier }) => {
  const isTier1 = score >= 85 || tier.toLowerCase().includes('1');

  return (
    <div
      className="flex flex-col items-start justify-start w-full select-none text-left space-y-2"
      role="meter"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Mission criticality score ${score} out of 100, ${tier}`}
    >
      <div className="flex items-baseline gap-2">
        <CountUpNumber
          value={score}
          durationMs={1200}
          fromZeroOnMount={true}
          className="type-kpi text-[var(--gold)]"
        />
        <span className="text-[14px] font-light font-data text-[var(--text-2)]">/ 100</span>
      </div>

      <div className="inline-flex items-center gap-2 text-[14px] font-light text-[var(--text)]">
        <span
          className={`w-2 h-2 rounded-full ${isTier1 ? 'bg-[var(--risk-urgent)]' : 'bg-[var(--risk-routine)]'}`}
        />
        <span>{tier}</span>
      </div>
    </div>
  );
};
