import React from 'react';
import { OperatorAIBriefing } from '../../types/intelligence';
import { AccordionItem } from '../common/DetailsToggle';
import { RefreshCw } from 'lucide-react';

interface AIBriefingTabProps {
  aiBriefing: OperatorAIBriefing | null;
  loading?: boolean;
  onRetry?: () => void;
}

export const AIBriefingTab: React.FC<AIBriefingTabProps> = ({ aiBriefing, loading, onRetry }) => {
  if (loading) {
    return (
      <div className="border-t border-[var(--line)] py-8 text-[14px] font-light text-[var(--text-2)]">
        Synthesizing operator briefing...
      </div>
    );
  }

  if (!aiBriefing) {
    return (
      <div className="border-t border-[var(--line)] py-8 space-y-3 text-[14px] font-light text-[var(--text-2)]">
        <p>No active conjunction briefing loaded for this satellite.</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-action-line text-[13px]">
            Generate briefing
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-[var(--line)]">
      <AccordionItem title="Priority and kinetic analysis">
        <p className="text-[14px] font-light text-[var(--text)] leading-relaxed">
          {aiBriefing.physical_encounter_analysis}
        </p>
      </AccordionItem>

      <AccordionItem title="Mission vulnerability analysis">
        <p className="text-[14px] font-light text-[var(--text)] leading-relaxed">
          {aiBriefing.mission_vulnerability_analysis}
        </p>
      </AccordionItem>

      {aiBriefing.service_continuity_plan && (
        <AccordionItem title="Service continuity strategy">
          <p className="text-[14px] font-light text-[var(--text)] leading-relaxed">
            {aiBriefing.service_continuity_plan}
          </p>
        </AccordionItem>
      )}

      <AccordionItem
        title="Recommended actionable procedures"
        rightHint={`${aiBriefing.actionable_recommendations.length} steps`}
      >
        <div className="space-y-3 pt-1">
          {aiBriefing.actionable_recommendations.map((rec, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3 text-[14px] font-light text-[var(--text)] border-b border-[var(--line)] pb-3 last:border-b-0"
            >
              <span className="font-data text-[var(--gold)] shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span>{rec}</span>
            </div>
          ))}
        </div>
      </AccordionItem>

      {onRetry && (
        <div className="pt-4">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 text-[13px] font-light text-[var(--text-2)] hover:text-[var(--gold)] transition-colors duration-300"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Re-synthesize briefing</span>
          </button>
        </div>
      )}
    </div>
  );
};
