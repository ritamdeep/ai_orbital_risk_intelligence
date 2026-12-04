import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ConjunctionEvent } from '../../types/orbital';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { useSmoothScroll } from '../../context/SmoothScrollProvider';
import { isSameSatellite } from '../../api/adapters';
import {
  formatDistance,
  formatVelocity,
  formatUTC,
  formatTimeRemaining,
} from '../../utils/formatters';
import { formatEnum } from '../../utils/textFormatters';
import { X, ArrowRight, ShieldAlert, Layers, ExternalLink } from 'lucide-react';

interface ConjunctionDossierDrawerProps {
  conjunction: ConjunctionEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onNavigateToRisk: (event: ConjunctionEvent) => void;
  onNavigateToContinuity: (event: ConjunctionEvent) => void;
}

export const ConjunctionDossierDrawer: React.FC<ConjunctionDossierDrawerProps> = ({
  conjunction,
  isOpen,
  onClose,
  onNavigateToRisk,
  onNavigateToContinuity,
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);
  const savedScrollYRef = useRef<number>(0);
  const { pause, resume, scrollTo } = useSmoothScroll();

  // Lock page scroll via Lenis stop/start while drawer is open and restore exact position on close
  useEffect(() => {
    if (!isOpen) return;

    savedScrollYRef.current = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    pause();
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      resume();
      scrollTo(savedScrollYRef.current, { immediate: true });
    };
  }, [isOpen, onClose, pause, resume, scrollTo]);

  const { satellites } = useOrbitalIntelligence();

  if (!isOpen || !conjunction) return null;

  const matchedSat = satellites.find((s) =>
    isSameSatellite(s.noradId, conjunction.primary_object.norad_id)
  );
  const critScore = matchedSat ? matchedSat.criticality.score : 50;
  const critTier = matchedSat ? matchedSat.criticality.tier : 'Tier 2 Moderate';
  const scoringFactors = [
    'Critical national orbital sensing asset',
    'Standard geometric screening buffer applicable',
  ];

  const formattedUtc = formatUTC(conjunction.tca).substring(0, 16) + ' UTC';
  const timeRemaining = formatTimeRemaining(conjunction.tca);
  const statusLabel = formatEnum(conjunction.investigation_status);

  const drawerMarkup = (
    <div
      className="fixed inset-0 z-[70] overflow-hidden flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-title"
    >
      {/* Dark backdrop overlay */}
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in Line-Partitioned Drawer (data-lenis-prevent allows internal drawer scrolling while page is locked) */}
      <div
        ref={drawerRef}
        data-lenis-prevent
        className="relative w-full max-w-lg h-full overflow-y-auto overscroll-contain flex flex-col justify-between p-6 sm:p-7 z-10 bg-[#050a1a]/92 backdrop-blur-xl border-l border-cyan-300/15"
      >
        {/* Top Header */}
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] uppercase font-sans font-semibold tracking-[0.08em] px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200">
                  Incident Dossier
                </span>
                <span className="text-xs font-data font-semibold text-[#b4c6dc]">
                  {conjunction.conjunction_id}
                </span>
              </div>
              <h2
                id="dossier-title"
                className="font-heading text-[clamp(1rem,2vw,1.25rem)] font-normal text-white tracking-[0.15em] mt-2 break-words"
              >
                {conjunction.primary_object.name}
              </h2>
              <p className="text-sm text-[#b4c6dc] mt-0.5">
                Encounter with{' '}
                <span className="text-slate-100 font-semibold">
                  {conjunction.secondary_object.name}
                </span>
              </p>
            </div>

            <button
              onClick={onClose}
              aria-label="Close incident dossier"
              className="w-8 h-8 text-[#b4c6dc] hover:text-white flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* Status Row */}
          <div className="flex items-center justify-between py-1">
            <span className="text-xs font-sans text-[#b4c6dc]">Investigation Disposition:</span>
            <span className="px-3 py-0.5 rounded-full text-xs font-sans font-semibold bg-cyan-500/15 text-cyan-200">
              {statusLabel}
            </span>
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* 2x2 Hairline-Partitioned Telemetry Grid */}
          <div className="relative grid grid-cols-2 auto-rows-fr">
            <div
              className="divider-v pointer-events-none absolute top-0 bottom-0 left-1/2"
              aria-hidden="true"
            />
            <div
              className="divider-h pointer-events-none absolute left-0 right-0 top-1/2"
              aria-hidden="true"
            />

            <div className="py-3.5 pr-4">
              <div className="type-label">Miss distance</div>
              <div className="text-lg font-semibold font-data text-cyan-300 text-glow-cyan mt-1">
                {formatDistance(conjunction.miss_distance_km)}
              </div>
            </div>

            <div className="py-3.5 pl-4">
              <div className="type-label">Relative velocity</div>
              <div className="text-lg font-semibold font-data text-white mt-1">
                {formatVelocity(conjunction.relative_velocity_km_s)}
              </div>
            </div>

            <div className="py-3.5 pr-4">
              <div className="type-label">Time of closest approach</div>
              <div className="text-xs font-semibold font-data text-slate-100 mt-1 leading-snug">
                {formattedUtc}
              </div>
              <div className="text-[11px] font-data text-amber-300 mt-0.5">
                ({timeRemaining})
              </div>
            </div>

            <div className="py-3.5 pl-4">
              <div className="type-label">Secondary object</div>
              <div className="text-xs font-semibold font-sans text-slate-100 mt-1 line-clamp-2 leading-snug">
                {conjunction.secondary_object.name}
              </div>
            </div>
          </div>

          <div className="divider-h" aria-hidden="true" />

          {/* Separate Section 1: Orbital Hazard */}
          <div className="py-1 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-heading font-normal tracking-[0.15em] text-white flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.6} />
                <span>Orbital Hazard Assessment</span>
              </h3>
              <span className="type-label text-[10px]">Assessed Independently</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-[#b4c6dc] pt-1 font-sans">
              <div>
                Separation:{' '}
                <strong className="font-data text-white">
                  {formatDistance(conjunction.miss_distance_km)}
                </strong>
              </div>
              <div>
                Crossing speed:{' '}
                <strong className="font-data text-white">
                  {formatVelocity(conjunction.relative_velocity_km_s)}
                </strong>
              </div>
              <div className="col-span-2">
                Altitude at TCA:{' '}
                <strong className="font-data text-slate-100">
                  {conjunction.altitude_at_tca_km} km
                </strong>
              </div>
            </div>

            <p className="text-xs text-[#94adc9] italic pt-1">
              Physical separation only. Not a collision probability.
            </p>
          </div>

          {/* Fading Divider + Eyebrow */}
          <div className="space-y-2">
            <div className="divider-h" aria-hidden="true" />
            <div className="type-label text-[10px] text-[#8fa3c4]">Assessed Independently</div>
          </div>

          {/* Separate Section 2: Mission Criticality */}
          <div className="py-1 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-heading font-normal tracking-[0.15em] text-white flex items-center space-x-2">
                <Layers className="w-4 h-4 text-violet-400 shrink-0" strokeWidth={1.6} />
                <span>Mission Criticality Assessment</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-sans font-semibold bg-rose-500/15 text-rose-200">
                {critTier}
              </span>
            </div>

            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-semibold font-data text-cyan-300 text-glow-cyan">
                {critScore}
              </span>
              <span className="text-xs text-[#94adc9] font-sans">
                <span className="font-data">/ 100</span> Mission Criticality Score
              </span>
            </div>

            <div className="divider-h-subtle" aria-hidden="true" />

            <div className="space-y-1.5 pt-1">
              <div className="type-label">Contributing Criticality Factors:</div>
              {scoringFactors.map((f, idx) => (
                <div
                  key={idx}
                  className="text-xs text-slate-200 flex items-start space-x-2 leading-relaxed"
                >
                  <span className="text-cyan-400 font-bold">•</span>
                  <span>{f}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-5 space-y-4 mt-6">
          <div className="divider-h" aria-hidden="true" />
          <div className="text-xs font-sans text-[#94adc9] text-left">
            TLE uncertainty <span className="font-data text-slate-300">~1-3 km</span> in LEO
          </div>

          <div className="flex flex-col items-start gap-3">
            <button
              onClick={() => onNavigateToRisk(conjunction)}
              className="btn-action-line group"
            >
              <span>View in Risk Analysis</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              onClick={() => onNavigateToContinuity(conjunction)}
              className="btn-action-line !text-slate-200 hover:!text-white group"
            >
              <span>View Service Continuity</span>
              <ExternalLink className="w-4 h-4 text-cyan-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerMarkup, document.body) : drawerMarkup;
};
