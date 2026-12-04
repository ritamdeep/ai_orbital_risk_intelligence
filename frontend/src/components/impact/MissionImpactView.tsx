import React, { useState, useEffect } from 'react';
import { SatelliteMissionProfile, OperatorAIBriefing } from '../../types/intelligence';
import { ConjunctionEvent } from '../../types/orbital';
import { CriticalityGauge } from '../satellite/CriticalityGauge';
import { SatelliteSwitcher } from './SatelliteSwitcher';
import { CriticalityScoringTab } from './CriticalityScoringTab';
import { EarthServiceImpactTab } from './EarthServiceImpactTab';
import { ContinuityRedundancyTab } from './ContinuityRedundancyTab';
import { AIBriefingTab } from './AIBriefingTab';
import { formatOperator, formatEnum } from '../../utils/textFormatters';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { Sparkles, Info, Layers } from 'lucide-react';

export type ImpactSubTab = 'criticality' | 'earth_impact' | 'continuity' | 'ai_brief';

interface MissionImpactViewProps {
  missionProfile: SatelliteMissionProfile | null;
  conjunction: ConjunctionEvent | null;
  aiBriefing: OperatorAIBriefing | null;
  availableSatellites?: { noradId: number; name: string; category?: string }[];
  onSelectSatellite?: (noradId: number) => void;
  onSelectAlternative?: (noradId: number) => void;
}

export const MissionImpactView: React.FC<MissionImpactViewProps> = ({
  missionProfile,
  aiBriefing,
  availableSatellites,
  onSelectSatellite,
  onSelectAlternative,
}) => {
  const { overallFidelity } = useOrbitalIntelligence();
  const [activeTab, setActiveTab] = useState<ImpactSubTab>('criticality');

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
      <div className="glass-fade py-10 text-left text-[#b4c6dc] space-y-3">
        <Layers className="w-12 h-12 text-[#94adc9] opacity-70" strokeWidth={1.5} />
        <h3 className="type-card-title text-white">No Satellite Selected</h3>
        <p className="text-sm text-[#b4c6dc] max-w-md">
          Select a satellite from the Satellite Intelligence catalogue or Conjunction Feed to evaluate downstream service continuity and redundancy gaps.
        </p>
      </div>
    );
  }

  const { criticality, earth_impact, continuity_alternatives } = missionProfile;
  const formattedTier = formatEnum(criticality.tier);
  const formattedOperatorName = formatOperator(missionProfile.operator);
  const formattedStatus = formatEnum(missionProfile.verified_operational_status);

  const subTabs: { id: ImpactSubTab; label: string; hasSparkle?: boolean; count?: number }[] = [
    { id: 'criticality', label: '1. Criticality Scoring' },
    { id: 'earth_impact', label: '2. Earth Service Impact' },
    { id: 'continuity', label: '3. Continuity & Redundancy Gaps', count: continuity_alternatives.length },
    { id: 'ai_brief', label: '4. AI Operator Briefing', hasSparkle: true },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveTab(subTabs[(index + 1) % subTabs.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveTab(subTabs[(index - 1 + subTabs.length) % subTabs.length].id);
    }
  };

  return (
    <div className="w-full space-y-7 select-none">
      {/* SATELLITE HEADER BAND (Line-Partitioned, No Box) */}
      <div
        data-stagger-card
        className="glass-fade py-3 grid grid-cols-1 min-[900px]:grid-cols-[minmax(0,1fr)_1px_auto] gap-7 items-start relative"
      >
        {/* Left: Satellite Identifiers & Description */}
        <div className="space-y-3 z-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-0.5 text-xs font-data font-semibold rounded-full bg-cyan-500/15 text-cyan-200">
              NORAD #{missionProfile.norad_id}
            </span>
            <span className="px-3 py-0.5 text-xs font-sans font-semibold rounded-full bg-emerald-500/15 text-emerald-200">
              {formattedStatus}
            </span>
            <span className="text-xs text-[#94adc9] font-sans">
              Launched <span className="font-data text-slate-200">{missionProfile.launch_year}</span>
            </span>
          </div>

          <h1 className="font-heading text-[clamp(1.1rem,2.4vw,1.7rem)] font-normal tracking-[0.16em] text-white mt-1 break-words">
            {missionProfile.name}
          </h1>

          <p className="text-sm text-[#94adc9] font-sans">
            Operator: <span className="text-slate-100 font-medium">{formattedOperatorName}</span>
          </p>

          <p className="type-body text-[#c4d2e6] max-w-2xl pt-0.5">
            {missionProfile.primary_mission_purpose}
          </p>

          {overallFidelity !== 'Live' && (
            <div className="pt-0.5">
              <span className="text-xs text-[#94adc9] font-sans italic">
                Mock data. Illustrative values.
              </span>
            </div>
          )}
        </div>

        {/* Vertical Fading Divider on Desktop / Horizontal on Mobile */}
        <div className="divider-col-900" aria-hidden="true" />

        {/* Right: Satellite Switcher & Animated Criticality Gauge (Left-aligned within column) */}
        <div className="flex flex-col items-start justify-between gap-4 z-10 shrink-0 min-[900px]:min-w-[260px]">
          <SatelliteSwitcher
            currentNoradId={missionProfile.norad_id}
            onSelectSatellite={(id) => onSelectSatellite?.(id)}
            availableSatellites={availableSatellites}
          />

          <div className="flex flex-col items-start">
            <CriticalityGauge score={criticality.score} tier={formattedTier} />
            <span className="text-xs text-[#94adc9] font-sans mt-2 text-left">
              Mission criticality does not change collision probability.
            </span>
          </div>
        </div>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* SUB-TAB PILL NAVIGATION (Borderless Feathered Pill) */}
      <div className="flex items-center justify-start overflow-x-auto pb-1">
        <nav
          role="tablist"
          aria-label="Mission impact analysis views"
          className="glass-fade-pill flex items-center p-1.5 shrink-0 gap-1"
        >
          {subTabs.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            const activeClass = tab.hasSparkle
              ? 'bg-violet-500/20 text-violet-100 font-semibold'
              : 'bg-cyan-500/20 text-cyan-200 font-semibold';

            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative flex items-center space-x-1.5 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-sans font-medium transition-all duration-200 whitespace-nowrap border-0 ${
                  isActive
                    ? activeClass
                    : 'bg-transparent text-[#b4c6dc] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {tab.hasSparkle && (
                  <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" strokeWidth={1.6} />
                )}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/[0.10] text-[11px] font-data font-semibold text-slate-200">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ACTIVE SUB-TAB BODY (Borderless Feathered Frosted Backdrop) */}
      <div data-stagger-card className="glass-fade py-4 relative">
        {activeTab === 'criticality' && <CriticalityScoringTab criticality={criticality} />}

        {activeTab === 'earth_impact' && <EarthServiceImpactTab earthImpact={earth_impact} />}

        {activeTab === 'continuity' && (
          <ContinuityRedundancyTab
            primaryProfile={missionProfile}
            alternatives={continuity_alternatives}
            onSelectAlternative={onSelectAlternative}
          />
        )}

        {activeTab === 'ai_brief' && <AIBriefingTab aiBriefing={aiBriefing} />}
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* COMPACT FOOTER DISCLAIMER (Borderless) */}
      <div className="py-1 flex items-start sm:items-center space-x-2.5 text-xs text-[#b4c6dc]">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.6} />
        <p className="leading-relaxed">
          <strong className="text-slate-100 font-semibold">ASTRAVIGIL Scientific Disclaimer:</strong> Preliminary close-approach screening is based on public SGP4 mean elements and does not constitute a certified Conjunction Data Message (CDM). High mission criticality increases intervention priority but does not alter orbital collision mechanics.
        </p>
      </div>
    </div>
  );
};
