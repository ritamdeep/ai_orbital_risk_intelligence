import React, { useState } from 'react';
import { ConjunctionEvent } from '../../types/orbital';
import { RiskMatrix2D } from './RiskMatrix2D';
import { SelectedConjunctionPanel } from './SelectedConjunctionPanel';
import { DetailsToggle } from '../common/DetailsToggle';

interface RiskAnalysisViewProps {
  conjunctions: ConjunctionEvent[];
  selectedConjunction: ConjunctionEvent | null;
  onSelectConjunction: (event: ConjunctionEvent) => void;
  onNavigateToAlerts: (event: ConjunctionEvent) => void;
}

export const RiskAnalysisView: React.FC<RiskAnalysisViewProps> = ({
  conjunctions,
  selectedConjunction,
  onSelectConjunction,
  onNavigateToAlerts,
}) => {
  // Right panel opens ONLY when a chart point is explicitly clicked
  const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);

  const activeConjunction =
    selectedConjunction || (conjunctions.length > 0 ? conjunctions[0] : null);

  const handlePointClick = (event: ConjunctionEvent) => {
    onSelectConjunction(event);
    setIsPanelOpen(true);
  };

  return (
    <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-4 flex-1 flex flex-col justify-between gap-8">
      {/* Main Scatter Matrix + Conditional Right Panel */}
      <div
        className={`grid grid-cols-1 gap-8 items-start flex-1 ${
          isPanelOpen && activeConjunction
            ? 'min-[960px]:grid-cols-[minmax(0,8fr)_1px_minmax(0,4fr)]'
            : ''
        }`}
      >
        <div className="flex flex-col min-h-[460px]">
          <RiskMatrix2D
            conjunctions={conjunctions}
            selectedConjunction={isPanelOpen ? activeConjunction : null}
            onSelectConjunction={handlePointClick}
          />
        </div>

        {isPanelOpen && activeConjunction && (
          <>
            <div className="divider-col-960" aria-hidden="true" />
            <div className="flex flex-col fade-in-load">
              <SelectedConjunctionPanel
                conjunction={activeConjunction}
                onClose={() => setIsPanelOpen(false)}
                onOpenAlertsCentre={onNavigateToAlerts}
              />
            </div>
          </>
        )}
      </div>

      {/* Bottom Info Link: Operational Guideline + CDM Disclaimer */}
      <div className="border-t border-[var(--line)] pt-4">
        <DetailsToggle label="Info" openLabel="Info">
          <div className="space-y-3 text-[13px] font-light text-[var(--text-2)] leading-relaxed">
            <p>
              <span className="text-[var(--text)]">Operational guideline:</span> High mission criticality increases the urgency of operator intervention, but does not alter orbital mechanics or collision probability. Both axes must be investigated independently during conjunction evaluation.
            </p>
            <p>
              Preliminary close-approach screening is based on public SGP4 mean elements and does not constitute a certified Conjunction Data Message (CDM).
            </p>
          </div>
        </DetailsToggle>
      </div>
    </div>
  );
};
