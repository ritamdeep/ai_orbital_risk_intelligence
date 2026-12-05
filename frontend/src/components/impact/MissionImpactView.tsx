import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { SatelliteMissionProfile, OperatorAIBriefing } from '../../types/intelligence';
import { ConjunctionEvent } from '../../types/orbital';
import { CriticalityGauge } from '../satellite/CriticalityGauge';
import { SatelliteSwitcher } from './SatelliteSwitcher';
import { CriticalityScoringTab } from './CriticalityScoringTab';
import { EarthServiceImpactTab } from './EarthServiceImpactTab';
import { ContinuityRedundancyTab } from './ContinuityRedundancyTab';
import { AIBriefingTab } from './AIBriefingTab';
import { AccordionItem } from '../common/DetailsToggle';
import { ScrollReveal } from '../common/ScrollReveal';
import { isSameSatellite } from '../../api/adapters';
import { formatOperator, formatEnum } from '../../utils/textFormatters';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';

export type ImpactSubTab = 'criticality' | 'earth_impact' | 'continuity' | 'ai_brief';

interface MissionImpactViewProps {
  missionProfile: SatelliteMissionProfile | null;
  conjunction: ConjunctionEvent | null;
  aiBriefing: OperatorAIBriefing | null;
  availableSatellites?: { noradId: number; name: string; category?: string }[];
  onSelectSatellite?: (noradId: number) => void;
  onSelectAlternative?: (noradId: number) => void;
}

/** Keeps executive summary concise (~3 sentences max). */
function toThreeSentenceSummary(text: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 3) return text;
  return sentences.slice(0, 3).join(' ');
}

export const MissionImpactView: React.FC<MissionImpactViewProps> = ({
  missionProfile,
  conjunction,
  aiBriefing,
  availableSatellites,
  onSelectSatellite,
  onSelectAlternative,
}) => {
  const {
    overallFidelity,
    briefingLoading,
    fetchBriefingForConjunction,
  } = useOrbitalIntelligence();
  const [activeTab, setActiveTab] = useState<ImpactSubTab>('ai_brief');
  const tabNavRef = useRef<HTMLElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const syncTabIndicator = useCallback(() => {
    const activeBtn = tabButtonRefs.current[activeTab];
    const navEl = tabNavRef.current;
    if (!activeBtn || !navEl) return;
    setTabIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  }, [activeTab]);

  useLayoutEffect(() => {
    syncTabIndicator();
    window.addEventListener('resize', syncTabIndicator);
    return () => window.removeEventListener('resize', syncTabIndicator);
  }, [syncTabIndicator, missionProfile?.norad_id]);

  useEffect(() => {
    if (typeof window !== 'undefined' && onSelectSatellite) {
      const params = new URLSearchParams(window.location.search);
      const satParam = params.get('satellite');
      if (satParam) {
        const id = parseInt(satParam, 10);
        if (!isNaN(id) && id !== missionProfile?.norad_id) {
          onSelectSatellite(id);
        }
      }
    }
  }, []);

  if (!missionProfile) {
    return (
      <div className="py-10 text-left text-[var(--text-2)] text-[14px] font-light">
        Select a satellite to evaluate downstream service continuity and redundancy gaps.
      </div>
    );
  }

  const { criticality, earth_impact, continuity_alternatives } = missionProfile;
  const formattedTier = formatEnum(criticality.tier);
  const formattedOperatorName = formatOperator(missionProfile.operator);

  const subTabs: { id: ImpactSubTab; label: string }[] = [
    { id: 'ai_brief', label: 'Executive briefing' },
    { id: 'criticality', label: 'Criticality scoring' },
    { id: 'earth_impact', label: 'Earth service impact' },
    { id: 'continuity', label: 'Continuity & redundancy' },
  ];

  const activeBriefing =
    aiBriefing && conjunction && isSameSatellite(conjunction.primary_object.norad_id, missionProfile.norad_id)
      ? aiBriefing
      : null;

  const defaultExecSummary = toThreeSentenceSummary(
    activeBriefing?.executive_summary ||
      `${missionProfile.name} (${formattedOperatorName}) holds a ${criticality.score}/100 (${formattedTier}) mission criticality score supporting ${earth_impact.disrupted_sectors.slice(0, 3).join(', ')}. ${missionProfile.primary_mission_purpose} High mission criticality prioritizes operator review without altering orbital collision mechanics.`
  );

  const summarySourceLabel =
    activeBriefing?.generatedBy === 'llm' ? 'LLM briefing' : 'Rule-based summary';

  return (
    <div className="w-full space-y-10 select-none">
      {/* Top Satellite Context Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div className="space-y-1">
          <div className="text-[13px] font-light text-[var(--text-2)]">
            NORAD #{missionProfile.norad_id} · {formatEnum(missionProfile.verified_operational_status)} · Launched {missionProfile.launch_year}
          </div>
          <SatelliteSwitcher
            currentNoradId={missionProfile.norad_id}
            onSelectSatellite={(id) => onSelectSatellite?.(id)}
            availableSatellites={availableSatellites}
          />
        </div>
      </div>

      {/* Main Hero Row: Large Criticality Score on the Left + 3-Sentence Executive Summary on the Right */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,3fr)_1px_minmax(0,9fr)] gap-8 items-start">
        <div className="space-y-2">
          <div className="text-[13px] font-light text-[var(--text-2)]">Criticality score</div>
          <CriticalityGauge score={criticality.score} tier={formattedTier} />
        </div>

        <div className="divider-col-md" aria-hidden="true" />

        <div className="space-y-4">
          <ScrollReveal delayIndex={0}>
            <p className="type-body text-[var(--text)]">{defaultExecSummary}</p>
          </ScrollReveal>

          {/* Merged Gray Note (no status chips) */}
          <ScrollReveal delayIndex={1}>
            <p className="text-[13px] font-light text-[var(--text-2)]">
              {summarySourceLabel} ·{' '}
              {overallFidelity === 'Live'
                ? 'Live mission data'
                : overallFidelity === 'Snapshot'
                ? 'Saved snapshot data'
                : 'Mock illustrative values'}{' '}
              · Preliminary screening is not a validated CDM; criticality does not alter orbital mechanics.
            </p>
          </ScrollReveal>
        </div>
      </div>

      {/* Simple Underlined Text Tabs with sliding gold indicator */}
      <nav
        ref={tabNavRef}
        role="tablist"
        aria-label="Mission impact sections"
        className="relative flex items-center gap-7 overflow-x-auto border-b border-[var(--line)]"
      >
        {subTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabButtonRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 text-[14px] font-light whitespace-nowrap transition-colors duration-300 ${
                isActive
                  ? 'text-[var(--gold)]'
                  : 'text-[var(--text-2)] hover:text-[var(--text)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-[1px] bg-[var(--gold)] transition-all duration-300"
          style={{
            width: `${tabIndicator.width}px`,
            transform: `translateX(${tabIndicator.left}px)`,
            transitionTimingFunction: 'var(--ease-out-expo)',
          }}
        />
      </nav>

      {/* Collapsed Accordions (all closed by default, 1-line headings) */}
      <div key={activeTab} className="tab-panel-enter">
        {activeTab === 'ai_brief' && (
          <>
            <AIBriefingTab
              aiBriefing={activeBriefing}
              loading={briefingLoading}
              onRetry={conjunction && isSameSatellite(conjunction.primary_object.norad_id, missionProfile.norad_id) ? () => fetchBriefingForConjunction(conjunction) : undefined}
            />
            <AccordionItem
              title="Criticality scoring and Earth service overview"
              rightHint={`${criticality.score}/100`}
            >
              <div className="space-y-4 text-[14px] font-light text-[var(--text-2)]">
                <p className="text-[var(--text)]">{criticality.rationale}</p>
                <p>
                  Vulnerable sectors: {earth_impact.disrupted_sectors.join(' · ')}
                </p>
              </div>
            </AccordionItem>
          </>
        )}

        {activeTab === 'criticality' && <CriticalityScoringTab criticality={criticality} />}

        {activeTab === 'earth_impact' && <EarthServiceImpactTab earthImpact={earth_impact} />}

        {activeTab === 'continuity' && (
          <ContinuityRedundancyTab
            primaryProfile={missionProfile}
            alternatives={continuity_alternatives}
            onSelectAlternative={onSelectAlternative}
          />
        )}
      </div>
    </div>
  );
};
