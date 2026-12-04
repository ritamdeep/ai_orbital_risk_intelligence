import React from 'react';
import { SatelliteMissionProfile, AlternativeSatellite } from '../../types/intelligence';
import { getAlternativeComparison } from '../../services/mock/mockContinuityComparison';
import { formatOperator, formatEnum } from '../../utils/textFormatters';
import { Info, AlertTriangle, ShieldAlert } from 'lucide-react';

interface ContinuityRedundancyTabProps {
  primaryProfile: SatelliteMissionProfile;
  alternatives: AlternativeSatellite[];
  onSelectAlternative?: (noradId: number) => void;
}

export const ContinuityRedundancyTab: React.FC<ContinuityRedundancyTabProps> = ({
  primaryProfile,
  alternatives,
}) => {
  return (
    <div className="space-y-7">
      {/* Header and Mandatory Fixed Caption */}
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="type-card-title text-white">
            Alternative Satellite Identification & Continuity Analysis
          </h3>
          <span className="px-3 py-0.5 text-[11px] font-sans font-semibold tracking-[0.06em] rounded-full bg-amber-500/15 text-amber-200 uppercase">
            Scientific Rule #3: Alternatives are not 1:1 Clones
          </span>
        </div>
        <p className="text-sm text-[#b4c6dc] mt-1">
          Evaluates candidate replacements and explicitly reports technical redundancy gaps (modality, resolution, revisit time).
        </p>
      </div>

      {/* Mandatory Fixed Caption (Left Accent Line, No Box) */}
      <div className="border-l-2 border-l-cyan-400/70 pl-4 py-1 flex items-start space-x-3 text-sm text-slate-200">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-1" strokeWidth={1.6} />
        <p className="leading-relaxed">
          <strong className="text-cyan-200 font-semibold">Operational Continuity Rule:</strong> Similar mission category does not guarantee replacement. Sensor, coverage, resolution, revisit time, availability and access permissions all matter.
        </p>
      </div>

      <div className="divider-h" aria-hidden="true" />

      {/* List of Alternatives */}
      {alternatives.length === 0 ? (
        <div className="py-6 text-left space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-400/85" strokeWidth={1.5} />
          <h4 className="type-card-title text-white">No Direct Sovereign Alternative in Orbit</h4>
          <p className="text-sm text-[#b4c6dc] max-w-lg leading-relaxed">
            {primaryProfile.name} is a sovereign orbital capability. No active domestic replacement provides identical sensor modality or spatial resolution. Redundancy requires international coordination or satellite charter tasking.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {alternatives.map((alt, altIdx) => {
            const comparisonDimensions =
              alt.redundancy_gaps &&
              alt.redundancy_gaps.length > 0 &&
              alt.redundancy_gaps[0].target_value
                ? alt.redundancy_gaps.map((g) => ({
                    dimension: g.parameter,
                    primaryValue: g.target_value,
                    alternativeValue: g.alternative_value,
                    gapChip:
                      g.impact_assessment?.includes('GAP') ||
                      g.impact_assessment?.includes('lower') ||
                      g.impact_assessment?.includes('slower') ||
                      g.impact_assessment?.includes('Different')
                        ? 'Performance Gap'
                        : undefined,
                  }))
                : getAlternativeComparison(primaryProfile.norad_id, alt.norad_id);
            const isFullParity = alt.sensor_parity === 'FULL';

            return (
              <React.Fragment key={alt.norad_id}>
                {altIdx > 0 && <div className="divider-h" aria-hidden="true" />}
                <div className="py-2 space-y-6">
                  {/* Header Row: Alternative Title, Operator, Capability Match */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-body font-semibold text-white text-lg">
                          {alt.name}
                        </span>
                        <span className="text-xs text-[#94adc9] font-data">#{alt.norad_id}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold tracking-wide uppercase ${
                            isFullParity
                              ? 'bg-emerald-500/15 text-emerald-200'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {formatEnum(alt.sensor_parity)} Parity
                        </span>
                      </div>
                      <p className="text-sm text-[#94adc9] mt-1 font-sans">
                        Operator:{' '}
                        <strong className="text-slate-100 font-medium">
                          {formatOperator(alt.operator)}
                        </strong>{' '}
                        • Orbit: <span className="font-data text-slate-200">{alt.orbit_regime}</span>
                      </p>
                    </div>

                    {/* Capability Match Metric (No Box) */}
                    <div className="flex flex-col items-start justify-start gap-0.5 shrink-0 sm:pl-6 sm:border-l sm:border-cyan-300/15">
                      <span className="type-label text-[10px]">Capability Match</span>
                      <span className="text-lg font-semibold font-data text-cyan-300 text-glow-cyan">
                        {alt.coverage_overlap_pct}% Overlap
                      </span>
                    </div>
                  </div>

                  <div className="divider-h-subtle" aria-hidden="true" />

                  {/* Side-by-Side Comparison (Clean Borderless Data Table) */}
                  <div>
                    <div className="type-label text-cyan-300 mb-3">
                      Side-by-Side Capability Comparison
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm border-collapse font-sans">
                        <thead>
                          <tr className="border-b border-cyan-300/15 type-label text-[11px]">
                            <th className="py-3 pr-4 font-semibold w-1/4">Evaluation Dimension</th>
                            <th className="py-3 px-4 font-semibold w-5/12 text-slate-200">
                              Primary: {primaryProfile.name}
                            </th>
                            <th className="py-3 pl-4 font-semibold w-5/12 text-cyan-200">
                              Alternative: {alt.name}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-cyan-300/[0.08]">
                          {comparisonDimensions.map((dim, dIdx) => (
                            <tr key={dIdx} className="row-hover-fade">
                              <td className="py-3 pr-4 font-semibold text-slate-200 whitespace-nowrap">
                                {dim.dimension}
                              </td>
                              <td className="py-3 px-4 text-[#b4c6dc] text-xs sm:text-sm">
                                {dim.primaryValue}
                              </td>
                              <td className="py-3 pl-4 text-slate-100 text-xs sm:text-sm">
                                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                  <span>{dim.alternativeValue}</span>
                                  {dim.gapChip && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-amber-500/15 text-amber-200 shrink-0">
                                      {dim.gapChip}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="divider-h-subtle" aria-hidden="true" />

                  {/* Explicit Redundancy Gaps (Hairline-Partitioned Rows) */}
                  <div className="space-y-3">
                    <div className="type-label">Explicit Redundancy Gaps & Limitations</div>
                    <div>
                      {alt.redundancy_gaps.map((gap, gIdx) => (
                        <React.Fragment key={gIdx}>
                          {gIdx > 0 && <div className="divider-h-subtle" aria-hidden="true" />}
                          <div className="py-3.5 text-xs sm:text-sm space-y-1.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between font-semibold text-slate-100 gap-1">
                              <span className="flex items-center space-x-2 text-cyan-200 font-sans">
                                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={1.6} />
                                <span>{gap.parameter}</span>
                              </span>
                              <span className="text-xs text-[#94adc9] font-sans">
                                Target: <span className="text-slate-100">{gap.target_value}</span> → Alt:{' '}
                                <span className="text-amber-200">{gap.alternative_value}</span>
                              </span>
                            </div>
                            <p className="text-[#b4c6dc] text-xs sm:text-sm leading-relaxed">
                              {gap.impact_assessment}
                            </p>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Viability Verdict (Left Accent Line, No Box) */}
                  <div className="border-l-2 border-l-amber-400/80 pl-4 py-1 text-sm text-amber-100 leading-relaxed">
                    <strong className="text-amber-200 font-semibold">Technical Verdict:</strong>{' '}
                    {alt.viability_verdict}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};
