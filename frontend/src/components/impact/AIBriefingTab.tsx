import React from 'react';
import { OperatorAIBriefing } from '../../types/intelligence';
import { Sparkles, Info, ShieldCheck, RefreshCw } from 'lucide-react';

interface AIBriefingTabProps {
  aiBriefing: OperatorAIBriefing | null;
  loading?: boolean;
  onRetry?: () => void;
}

export const AIBriefingTab: React.FC<AIBriefingTabProps> = ({ aiBriefing, loading, onRetry }) => {
  return (
    <div className="space-y-7">
      {/* Header and Mandatory Fixed Caption */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="type-card-title text-white">AI Decision-Support Executive Briefing</h3>
            <span className="inline-flex items-center space-x-1.5 px-3 py-0.5 rounded-full text-[11px] font-sans font-semibold bg-violet-500/15 text-violet-200">
              <Sparkles className="w-3.5 h-3.5 text-violet-300" strokeWidth={1.6} />
              <span>
                {aiBriefing?.generatedBy === 'llm'
                  ? 'LLM Neural Briefing'
                  : 'Rule-Based Synthesis'}
              </span>
            </span>
            {aiBriefing?.dataSource === 'mock' && (
              <span className="text-xs text-[#94adc9] font-sans italic">
                Mock data. Illustrative values.
              </span>
            )}
          </div>
          <p className="text-sm text-[#b4c6dc] mt-1 font-sans">
            Natural language synthesis of orbital encounter mechanics + mission criticality.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          {aiBriefing && (
            <span className="text-xs text-[#94adc9] font-sans">
              Synthesized at{' '}
              <span className="font-data text-slate-200">
                {aiBriefing.generated_at.replace('T', ' ').substring(0, 19)} UTC
              </span>
            </span>
          )}
          {onRetry && (
            <button
              onClick={onRetry}
              disabled={loading}
              className="btn-action-line !py-1 text-xs disabled:opacity-50"
              title="Re-synthesize briefing"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-violet-300' : ''}`}
              />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>

      {/* Mandatory Fixed Caption (Left Accent Line, No Box) */}
      <div className="border-l-2 border-l-violet-400/75 pl-4 py-1 flex items-start space-x-3 text-sm text-slate-200">
        <Info className="w-4 h-4 text-violet-300 shrink-0 mt-1" strokeWidth={1.6} />
        <p className="leading-relaxed">
          <strong className="text-violet-200 font-semibold">Decision-Support Guideline:</strong> Explanations support decision-making. They do not predict collisions.
        </p>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-6 animate-pulse">
          <div className="py-3 space-y-3">
            <div className="h-4 bg-white/10 rounded w-1/4" />
            <div className="h-3 bg-white/[0.07] rounded w-full" />
            <div className="h-3 bg-white/[0.07] rounded w-5/6" />
          </div>
          <div className="divider-h" aria-hidden="true" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-24 bg-white/[0.04] rounded" />
            <div className="h-24 bg-white/[0.04] rounded" />
          </div>
        </div>
      ) : aiBriefing ? (
        <div className="space-y-7">
          {/* Executive Summary */}
          <div className="space-y-2">
            <div className="type-label text-violet-300">Incident Executive Summary</div>
            <p className="type-body text-slate-100">{aiBriefing.executive_summary}</p>
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* Two-Column Deep Dive with Vertical Fading Divider */}
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-7 items-stretch">
            <div className="py-1 space-y-2">
              <div className="type-label text-cyan-300">
                Physical Proximity & Kinetic Analysis
              </div>
              <p className="text-sm text-slate-200 leading-relaxed font-sans">
                {aiBriefing.physical_encounter_analysis}
              </p>
            </div>

            <div className="divider-col-md" aria-hidden="true" />

            <div className="py-1 space-y-2">
              <div className="type-label text-violet-300">Mission Vulnerability Analysis</div>
              <p className="text-sm text-slate-200 leading-relaxed font-sans">
                {aiBriefing.mission_vulnerability_analysis}
              </p>
            </div>
          </div>

          {/* Service Impact & Continuity Plan */}
          {aiBriefing.service_continuity_plan && (
            <>
              <div className="divider-h" aria-hidden="true" />
              <div className="space-y-2">
                <div className="type-label text-cyan-300">
                  Service Continuity & Redundancy Strategy
                </div>
                <p className="text-sm text-slate-200 leading-relaxed font-sans">
                  {aiBriefing.service_continuity_plan}
                </p>
              </div>
            </>
          )}

          <div className="divider-h" aria-hidden="true" />

          {/* Recommended Actionable Procedures (Hairline-Separated Rows) */}
          <div className="space-y-3">
            <h4 className="type-label text-cyan-300">Recommended Actionable Procedures</h4>
            <div>
              {aiBriefing.actionable_recommendations.map((rec, rIdx) => (
                <React.Fragment key={rIdx}>
                  {rIdx > 0 && <div className="divider-h-subtle" aria-hidden="true" />}
                  <div className="flex items-start space-x-3.5 text-sm text-slate-100 py-3.5">
                    <span className="font-data font-semibold text-xs text-cyan-300 shrink-0 mt-0.5">
                      {String(rIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-relaxed font-sans">{rec}</span>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* Scientific Notice */}
          <div className="text-xs sm:text-sm text-[#b4c6dc] italic font-sans leading-relaxed">
            <strong className="text-slate-100 font-semibold not-italic">Scientific Notice:</strong>{' '}
            {aiBriefing.scientific_disclaimer}
          </div>
        </div>
      ) : (
        <div className="py-6 text-left text-[#b4c6dc] text-sm space-y-2.5">
          <ShieldCheck className="w-8 h-8 text-violet-300/80" strokeWidth={1.5} />
          <p className="font-semibold text-slate-100">No active conjunction briefing loaded.</p>
          <p className="text-[#94adc9] max-w-md">
            Briefings are automatically synthesized for screened close-approach events involving high-criticality assets.
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="btn-action-line mt-3 text-sm"
            >
              Generate Briefing
            </button>
          )}
        </div>
      )}
    </div>
  );
};
