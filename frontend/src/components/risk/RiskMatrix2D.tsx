import React, { useMemo, useState } from 'react';
import { ConjunctionEvent } from '../../types/orbital';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { isSameSatellite } from '../../api/adapters';
import { formatDistance, formatVelocity, formatUTC } from '../../utils/formatters';
import {
  MISS_DISTANCE_THRESHOLD_KM,
  CRITICALITY_THRESHOLD,
  MAX_MISS_DISTANCE_KM,
  MAX_CRITICALITY_SCORE,
} from '../../constants/screeningConfig';
import { DetailsToggle } from '../common/DetailsToggle';

export interface RiskMatrix2DProps {
  conjunctions: ConjunctionEvent[];
  selectedConjunction?: ConjunctionEvent | null;
  onSelectConjunction: (event: ConjunctionEvent) => void;
}

function niceCeil(value: number): number {
  if (value <= 20) return 20;
  const padded = value * 1.06;
  const magnitude = Math.pow(10, Math.floor(Math.log10(padded)));
  const normalized = padded / magnitude;
  const niceSteps = [1, 1.2, 1.5, 1.6, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (const step of niceSteps) {
    if (normalized <= step) {
      return Math.ceil(step * magnitude);
    }
  }
  return Math.ceil(padded);
}

function buildXTicks(xMax: number): number[] {
  const tickCount = 5;
  const step = xMax / tickCount;
  const ticks: number[] = [];
  for (let i = 0; i <= tickCount; i++) {
    ticks.push(Math.round(step * i));
  }
  return ticks;
}

interface PlottedNode {
  event: ConjunctionEvent;
  index: number;
  critScore: number;
  cx: number;
  cy: number;
  isSelected: boolean;
  isHovered: boolean;
  isUrgent: boolean;
  isCaution: boolean;
  primaryColor: string;
}

interface LabelLayout {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  needsLeader: boolean;
}

type QuadrantKey = 'q1' | 'q2' | 'q3' | 'q4' | null;

export const RiskMatrix2D: React.FC<RiskMatrix2DProps> = ({
  conjunctions,
  selectedConjunction,
  onSelectConjunction,
}) => {
  const { satellites } = useOrbitalIntelligence();
  const [hoveredEvent, setHoveredEvent] = useState<ConjunctionEvent | null>(null);
  const [hoveredQuadrant, setHoveredQuadrant] = useState<QuadrantKey>(null);

  const width = 920;
  const height = 490;
  const padding = { top: 28, right: 34, bottom: 58, left: 62 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const maxMissDistance = useMemo(() => {
    if (conjunctions.length === 0) return MAX_MISS_DISTANCE_KM;
    return Math.max(...conjunctions.map((c) => c.miss_distance_km || 0));
  }, [conjunctions]);

  const xMax = useMemo(
    () => Math.max(MAX_MISS_DISTANCE_KM, niceCeil(maxMissDistance)),
    [maxMissDistance]
  );

  const xTicks = useMemo(() => buildXTicks(xMax), [xMax]);

  const getX = (distKm: number) => {
    const clamped = Math.max(0, Math.min(distKm, xMax));
    return padding.left + (clamped / xMax) * plotWidth;
  };

  const getY = (critScore: number) => {
    const clamped = Math.max(0, Math.min(critScore, MAX_CRITICALITY_SCORE));
    return padding.top + plotHeight - (clamped / MAX_CRITICALITY_SCORE) * plotHeight;
  };

  const thresholdX = getX(MISS_DISTANCE_THRESHOLD_KM);
  const thresholdY = getY(CRITICALITY_THRESHOLD);

  const { nodes, labelMap, hiddenLabelCount } = useMemo(() => {
    const plotted: PlottedNode[] = conjunctions.map((event, index) => {
      const matchedSat = satellites.find((s) =>
        isSameSatellite(s.noradId, event.primary_object.norad_id)
      );
      const critScore = matchedSat ? matchedSat.criticality.score : 50;
      const cx = getX(event.miss_distance_km);
      const cy = getY(critScore);
      const isSelected = selectedConjunction?.conjunction_id === event.conjunction_id;
      const isHovered = hoveredEvent?.conjunction_id === event.conjunction_id;
      const isUrgent =
        event.miss_distance_km <= MISS_DISTANCE_THRESHOLD_KM &&
        critScore >= CRITICALITY_THRESHOLD;
      const isCaution =
        event.miss_distance_km <= MISS_DISTANCE_THRESHOLD_KM &&
        critScore < CRITICALITY_THRESHOLD;
      const primaryColor = isUrgent ? '#D9694F' : isCaution ? '#E6B866' : '#8FB59A';

      return {
        event,
        index,
        critScore,
        cx,
        cy,
        isSelected,
        isHovered,
        isUrgent,
        isCaution,
        primaryColor,
      };
    });

    const clusterSizes = plotted.map((node) => {
      let count = 0;
      for (const other of plotted) {
        const dx = node.cx - other.cx;
        const dy = node.cy - other.cy;
        if (dx * dx + dy * dy <= 95 * 95) count++;
      }
      return count;
    });
    const hasDenseCluster = clusterSizes.some((c) => c > 6) || plotted.length > 8;

    const top3Ids = new Set(
      [...plotted]
        .sort(
          (a, b) =>
            a.event.miss_distance_km - b.event.miss_distance_km || b.critScore - a.critScore
        )
        .slice(0, 3)
        .map((n) => n.event.conjunction_id)
    );

    const visibleForLabel = plotted.filter((node) => {
      if (!hasDenseCluster) return true;
      return node.isSelected || node.isHovered || top3Ids.has(node.event.conjunction_id);
    });

    const labelW = 128;
    const labelH = 18;
    const boxes = visibleForLabel.map((node) => {
      const preferLeft = node.cx > padding.left + plotWidth - 150;
      const anchor: 'start' | 'middle' | 'end' = preferLeft ? 'end' : 'start';
      const initialX = preferLeft ? node.cx - 12 : node.cx + 12;
      const initialY = node.cy - 6;
      return {
        id: node.event.conjunction_id,
        cx: node.cx,
        cy: node.cy,
        x: initialX,
        y: Math.max(padding.top + 16, Math.min(padding.top + plotHeight - 10, initialY)),
        anchor,
      };
    });

    for (let iter = 0; iter < 18; iter++) {
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const aLeft = a.anchor === 'end' ? a.x - labelW : a.x;
          const bLeft = b.anchor === 'end' ? b.x - labelW : b.x;
          const overlapX = Math.min(aLeft + labelW, bLeft + labelW) - Math.max(aLeft, bLeft);
          const overlapY = Math.min(a.y + 4, b.y + 4) - Math.max(a.y - labelH, b.y - labelH);

          if (overlapX > 0 && overlapY > 0) {
            const push = (overlapY + 4) * 0.55;
            if (a.y <= b.y) {
              a.y -= push;
              b.y += push;
            } else {
              a.y += push;
              b.y -= push;
            }
            a.y = Math.max(padding.top + 16, Math.min(padding.top + plotHeight - 10, a.y));
            b.y = Math.max(padding.top + 16, Math.min(padding.top + plotHeight - 10, b.y));
          }
        }
      }
    }

    const map = new Map<string, LabelLayout>();
    for (const box of boxes) {
      const distSq = (box.x - box.cx) ** 2 + (box.y - box.cy) ** 2;
      map.set(box.id, {
        x: box.x,
        y: box.y,
        anchor: box.anchor,
        needsLeader: distSq > 20 * 20,
      });
    }

    return {
      nodes: plotted,
      labelMap: map,
      hiddenLabelCount: plotted.length - visibleForLabel.length,
    };
  }, [conjunctions, satellites, selectedConjunction, hoveredEvent, xMax]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectConjunction(conjunctions[index]);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSelectConjunction(conjunctions[(index + 1) % conjunctions.length]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSelectConjunction(conjunctions[(index - 1 + conjunctions.length) % conjunctions.length]);
    }
  };

  const hasSelection = Boolean(selectedConjunction);

  return (
    <div className="flex flex-col justify-between relative h-full space-y-5">
      {/* Minimal Legend Above Scatter Matrix (three small 8px dots with labels) */}
      <div className="flex flex-wrap items-center gap-6 text-[13px] font-light text-[var(--text-2)]">
        <span className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--risk-urgent)]" />
          <span>Urgent threat</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--risk-elevated)]" />
          <span>Elevated caution</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--risk-routine)]" />
          <span>Routine tracking</span>
        </span>
      </div>

      {/* Warm Obsidian SVG Scatter Plot */}
      <div
        className="relative w-full overflow-x-auto"
        onMouseLeave={() => {
          setHoveredQuadrant(null);
          setHoveredEvent(null);
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none font-sans"
          role="region"
          aria-label="Close-approach risk scatter chart"
        >
          {/* Hover Hit Zones for Quadrant Labels (labels visible ONLY on hover) */}
          <rect
            x={padding.left}
            y={padding.top}
            width={Math.max(0, thresholdX - padding.left)}
            height={thresholdY - padding.top}
            fill="transparent"
            onMouseEnter={() => setHoveredQuadrant('q1')}
          />
          <rect
            x={thresholdX}
            y={padding.top}
            width={Math.max(0, padding.left + plotWidth - thresholdX)}
            height={thresholdY - padding.top}
            fill="transparent"
            onMouseEnter={() => setHoveredQuadrant('q2')}
          />
          <rect
            x={padding.left}
            y={thresholdY}
            width={Math.max(0, thresholdX - padding.left)}
            height={padding.top + plotHeight - thresholdY}
            fill="transparent"
            onMouseEnter={() => setHoveredQuadrant('q3')}
          />
          <rect
            x={thresholdX}
            y={thresholdY}
            width={Math.max(0, padding.left + plotWidth - thresholdX)}
            height={padding.top + plotHeight - thresholdY}
            fill="transparent"
            onMouseEnter={() => setHoveredQuadrant('q4')}
          />

          {/* Subtle 1px Gridlines */}
          {xTicks.slice(1, -1).map((tick) => (
            <line
              key={`vgrid-${tick}`}
              x1={getX(tick)}
              y1={padding.top}
              x2={getX(tick)}
              y2={padding.top + plotHeight}
              stroke="rgba(237, 224, 200, 0.08)"
              strokeWidth="1"
              pointerEvents="none"
            />
          ))}
          {[25, 75].map((yVal) => (
            <line
              key={`hgrid-${yVal}`}
              x1={padding.left}
              y1={getY(yVal)}
              x2={padding.left + plotWidth}
              y2={getY(yVal)}
              stroke="rgba(237, 224, 200, 0.08)"
              strokeWidth="1"
              pointerEvents="none"
            />
          ))}

          {/* Physical Screening Threshold Line */}
          <line
            x1={thresholdX}
            y1={padding.top}
            x2={thresholdX}
            y2={padding.top + plotHeight}
            stroke="rgba(237, 224, 200, 0.22)"
            strokeDasharray="4 4"
            strokeWidth="1"
            pointerEvents="none"
          />
          <text
            x={thresholdX + 6}
            y={padding.top + 14}
            fill="#A89F90"
            className="text-[11px] font-data select-none pointer-events-none"
          >
            {MISS_DISTANCE_THRESHOLD_KM} km
          </text>

          {/* Horizontal Criticality Threshold Line */}
          <line
            x1={padding.left}
            y1={thresholdY}
            x2={padding.left + plotWidth}
            y2={thresholdY}
            stroke="rgba(237, 224, 200, 0.22)"
            strokeDasharray="4 4"
            strokeWidth="1"
            pointerEvents="none"
          />

          {/* Quadrant Labels: Shown ONLY on hover */}
          {hoveredQuadrant === 'q1' && (
            <text
              x={padding.left + 12}
              y={padding.top + 18}
              fill="#A89F90"
              className="text-[12px] font-light select-none pointer-events-none"
            >
              Critical intervention
            </text>
          )}
          {hoveredQuadrant === 'q2' && (
            <text
              x={padding.left + plotWidth - 12}
              y={padding.top + 18}
              textAnchor="end"
              fill="#A89F90"
              className="text-[12px] font-light select-none pointer-events-none"
            >
              Strategic vigilance
            </text>
          )}
          {hoveredQuadrant === 'q3' && (
            <text
              x={padding.left + 12}
              y={padding.top + plotHeight - 12}
              fill="#A89F90"
              className="text-[12px] font-light select-none pointer-events-none"
            >
              Physical caution
            </text>
          )}
          {hoveredQuadrant === 'q4' && (
            <text
              x={padding.left + plotWidth - 12}
              y={padding.top + plotHeight - 12}
              textAnchor="end"
              fill="#A89F90"
              className="text-[12px] font-light select-none pointer-events-none"
            >
              Routine monitoring
            </text>
          )}

          {/* Plot Axes */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={padding.top + plotHeight}
            stroke="rgba(237, 224, 200, 0.14)"
            strokeWidth="1"
          />
          <line
            x1={padding.left}
            y1={padding.top + plotHeight}
            x2={padding.left + plotWidth}
            y2={padding.top + plotHeight}
            stroke="rgba(237, 224, 200, 0.14)"
            strokeWidth="1"
          />

          {/* X Axis Ticks */}
          {xTicks.map((dist) => {
            const x = getX(dist);
            const isFirst = dist === 0;
            const isLast = dist === xMax;
            return (
              <g
                key={`x-tick-${dist}`}
                transform={`translate(${x}, ${padding.top + plotHeight})`}
              >
                <line y2="4" stroke="rgba(237, 224, 200, 0.18)" strokeWidth="1" />
                <text
                  x={isFirst ? 2 : isLast ? -2 : 0}
                  y="18"
                  textAnchor={isFirst ? 'start' : isLast ? 'end' : 'middle'}
                  fill="#A89F90"
                  className="text-[11px] font-data"
                >
                  {dist} km
                </text>
              </g>
            );
          })}

          {/* Y Axis Ticks */}
          {[0, 25, 50, 75, 100].map((crit) => {
            const y = getY(crit);
            const isZero = crit === 0;
            return (
              <g key={`y-tick-${crit}`} transform={`translate(${padding.left}, ${y})`}>
                <line x2="-4" stroke="rgba(237, 224, 200, 0.18)" strokeWidth="1" />
                <text
                  x="-10"
                  y={isZero ? -4 : 4}
                  textAnchor="end"
                  fill="#A89F90"
                  className="text-[11px] font-data"
                >
                  {crit}
                </text>
              </g>
            );
          })}

          {/* Axis Titles (sentence case) */}
          <text
            x={padding.left + plotWidth / 2}
            y={height - 10}
            textAnchor="middle"
            fill="#A89F90"
            className="text-[12px] font-light"
          >
            Physical miss distance (km)
          </text>

          <text
            x={-(padding.top + plotHeight / 2)}
            y={18}
            transform="rotate(-90)"
            textAnchor="middle"
            fill="#A89F90"
            className="text-[12px] font-light"
          >
            Mission criticality score (0–100)
          </text>

          {/* Leader Lines */}
          {nodes.map((node) => {
            const label = labelMap.get(node.event.conjunction_id);
            if (!label || !label.needsLeader) return null;
            return (
              <line
                key={`leader-${node.event.conjunction_id}`}
                x1={node.cx}
                y1={node.cy}
                x2={label.x + (label.anchor === 'end' ? 3 : -3)}
                y2={label.y - 3}
                stroke={node.isSelected ? '#E6B866' : 'rgba(237, 224, 200, 0.22)'}
                strokeWidth="1"
                pointerEvents="none"
              />
            );
          })}

          {/* Conjunction Points (clean 8px/10px dots, no pulsing or blurred halos) */}
          {[...nodes]
            .sort(
              (a, b) => Number(a.isSelected || a.isHovered) - Number(b.isSelected || b.isHovered)
            )
            .map((node) => {
              const { event, index, critScore, cx, cy, isSelected, isHovered, primaryColor } = node;
              const isDimmed = hasSelection && !isSelected && !isHovered;
              const labelPos = labelMap.get(event.conjunction_id);

              return (
                <g
                  key={event.conjunction_id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Select ${event.primary_object.name} vs ${event.secondary_object.name}, miss distance ${event.miss_distance_km} km, criticality ${critScore}`}
                  className="cursor-pointer focus:outline-none transition-opacity duration-300"
                  opacity={isDimmed ? 0.45 : 1}
                  onClick={() => onSelectConjunction(event)}
                  onMouseEnter={() => {
                    setHoveredEvent(event);
                    const qx = event.miss_distance_km <= MISS_DISTANCE_THRESHOLD_KM;
                    const qy = critScore >= CRITICALITY_THRESHOLD;
                    setHoveredQuadrant(qx && qy ? 'q1' : !qx && qy ? 'q2' : qx && !qy ? 'q3' : 'q4');
                  }}
                  onMouseLeave={() => setHoveredEvent(null)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                >
                  {isSelected && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={11}
                      fill="none"
                      stroke="#E6B866"
                      strokeWidth="1.25"
                    />
                  )}

                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 5.5 : isHovered ? 5 : 4}
                    fill={primaryColor}
                    stroke="#080605"
                    strokeWidth="1"
                  />

                  {labelPos && (
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      textAnchor={labelPos.anchor}
                      fill={isSelected ? '#E6B866' : '#EDE6D8'}
                      className="text-[11px] font-light select-none"
                      style={{
                        paintOrder: 'stroke',
                        stroke: '#080605',
                        strokeWidth: 3,
                        strokeLinejoin: 'round',
                      }}
                    >
                      {event.primary_object.name}
                    </text>
                  )}
                </g>
              );
            })}
        </svg>

        {/* Minimal Hover Tooltip */}
        {hoveredEvent && (
          <div className="panel-warm absolute top-2 right-4 p-3.5 text-[13px] max-w-xs z-[75] pointer-events-none space-y-1.5 fade-in-load">
            <div className="text-[var(--gold)] font-normal">{hoveredEvent.primary_object.name}</div>
            <div className="text-[var(--text-2)] text-[12px]">
              vs. {hoveredEvent.secondary_object.name}
            </div>
            <div className="pt-1 space-y-1 text-[12px]">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-2)]">Miss distance</span>
                <span className="text-[var(--text)] font-data">
                  {formatDistance(hoveredEvent.miss_distance_km)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-2)]">Relative velocity</span>
                <span className="text-[var(--text)] font-data">
                  {formatVelocity(hoveredEvent.relative_velocity_km_s)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-2)]">Mission criticality</span>
                <span className="text-[var(--text)] font-data">
                  {satellites.find((s) =>
                    isSameSatellite(s.noradId, hoveredEvent.primary_object.norad_id)
                  )?.criticality.score || 50}{' '}
                  / 100
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-2)]">TCA</span>
                <span className="text-[var(--text)] font-data">
                  {formatUTC(hoveredEvent.tca).substring(0, 16)} UTC
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explanatory Notes Collapsed Into "About this chart +" */}
      <DetailsToggle label="About this chart">
        <div className="space-y-2 text-[13px] font-light text-[var(--text-2)] border-t border-[var(--line)] pt-4">
          <p>
            X-axis dynamically scaled 0–{xMax} km to fit all {conjunctions.length} screened events ({MISS_DISTANCE_THRESHOLD_KM} km physical threshold marked).
          </p>
          {hiddenLabelCount > 0 && (
            <p>
              Hover or click any clustered node to reveal its label and encounter telemetry.
            </p>
          )}
          <p>
            Screening thresholds are operator-defined and adjustable. Physical separation and mission criticality are plotted on independent axes.
          </p>
        </div>
      </DetailsToggle>
    </div>
  );
};
