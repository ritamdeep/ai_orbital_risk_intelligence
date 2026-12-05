import React from 'react';
import { SatelliteMissionProfile, AlternativeSatellite } from '../../types/intelligence';
import { getAlternativeComparison } from '../../services/mock/mockContinuityComparison';
import { formatOperator, formatEnum } from '../../utils/textFormatters';
import { AccordionItem } from '../common/DetailsToggle';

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
    <div className="border-t border-[var(--line)]">
      <AccordionItem title="Service continuity rule">
        <p className="text-[14px] font-light text-[var(--text-2)] leading-relaxed">
          Alternatives are not 1:1 clones. Similar mission category does not guarantee replacement — sensor modality, coverage, spatial resolution, revisit time, availability, and access permissions all matter.
        </p>
      </AccordionItem>

      {alternatives.length === 0 ? (
        <AccordionItem title="Candidate alternatives (0)">
          <p className="text-[14px] font-light text-[var(--text-2)]">
            {primaryProfile.name} is a sovereign orbital capability with no active 1:1 domestic replacement in orbit.
          </p>
        </AccordionItem>
      ) : (
        alternatives.map((alt) => {
          const comparisonDimensions =
            alt.redundancy_gaps &&
            alt.redundancy_gaps.length > 0 &&
            alt.redundancy_gaps[0].target_value
              ? alt.redundancy_gaps.map((g) => ({
                  dimension: g.parameter,
                  primaryValue: g.target_value,
                  alternativeValue: g.alternative_value,
                  hasGap:
                    g.impact_assessment?.includes('GAP') ||
                    g.impact_assessment?.includes('lower') ||
                    g.impact_assessment?.includes('slower') ||
                    g.impact_assessment?.includes('Different'),
                }))
              : getAlternativeComparison(primaryProfile.norad_id, alt.norad_id).map((d) => ({
                  dimension: d.dimension,
                  primaryValue: d.primaryValue,
                  alternativeValue: d.alternativeValue,
                  hasGap: Boolean(d.gapChip),
                }));

          return (
            <AccordionItem
              key={alt.norad_id}
              title={`${alt.name} (#${alt.norad_id})`}
              rightHint={`${alt.coverage_overlap_pct}% overlap · ${formatEnum(alt.sensor_parity)} parity`}
            >
              <div className="space-y-6 pt-2 text-[14px] font-light">
                <div className="text-[13px] text-[var(--text-2)]">
                  Operator: <span className="text-[var(--text)]">{formatOperator(alt.operator)}</span> · Orbit:{' '}
                  <span className="text-[var(--text)] font-data">{alt.orbit_regime}</span> · Capability match:{' '}
                  <span className="text-[var(--gold)] font-data">{alt.coverage_overlap_pct}%</span>
                </div>

                {/* Comparison Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px] border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--line)] text-[var(--text-2)]">
                        <th className="py-2.5 pr-4 font-light">Dimension</th>
                        <th className="py-2.5 px-4 font-light">Primary ({primaryProfile.name})</th>
                        <th className="py-2.5 pl-4 font-light">Alternative ({alt.name})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {comparisonDimensions.map((dim, idx) => (
                        <tr
                          key={idx}
                          className="transition-colors duration-200 hover:bg-[var(--row-hover)]"
                        >
                          <td className="py-2.5 pr-4 text-[var(--text-2)] whitespace-nowrap">
                            {dim.dimension}
                          </td>
                          <td className="py-2.5 px-4 text-[var(--text)]">{dim.primaryValue}</td>
                          <td className="py-2.5 pl-4 text-[var(--text)]">
                            <span className="inline-flex items-center gap-2">
                              {dim.hasGap && <span className="w-2 h-2 rounded-full bg-[var(--risk-elevated)] shrink-0" />}
                              <span>{dim.alternativeValue}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Redundancy Gaps */}
                <div className="space-y-2 border-t border-[var(--line)] pt-4">
                  <div className="text-[13px] text-[var(--text-2)]">Explicit redundancy gaps</div>
                  {alt.redundancy_gaps.map((gap, gIdx) => (
                    <div key={gIdx} className="text-[13px] text-[var(--text)] space-y-0.5 py-1">
                      <div className="text-[var(--gold)]">{gap.parameter}</div>
                      <p className="text-[var(--text-2)]">{gap.impact_assessment}</p>
                    </div>
                  ))}
                </div>

                <p className="text-[13px] text-[var(--text)] border-l border-[var(--risk-elevated)] pl-3">
                  {alt.viability_verdict}
                </p>
              </div>
            </AccordionItem>
          );
        })
      )}
    </div>
  );
};
