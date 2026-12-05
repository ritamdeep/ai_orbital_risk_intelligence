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
import { formatInvestigationStatus } from '../../utils/textFormatters';
import { ScrollFadeContainer } from '../common/ScrollFadeContainer';
import { X, ArrowRight } from 'lucide-react';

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
  const isTier1 = critScore >= 85 || critTier.toLowerCase().includes('1');

  const formattedUtc = formatUTC(conjunction.tca).substring(0, 16) + ' UTC';
  const timeRemaining = formatTimeRemaining(conjunction.tca);
  const statusLabel = formatInvestigationStatus(conjunction.investigation_status);

  const drawerMarkup = (
    <div
      className="fixed inset-0 z-[80] overflow-hidden flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-title"
    >
      <div
        className="fixed inset-0 bg-black/45 transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={drawerRef}
        className="panel-warm relative w-full max-w-lg h-full flex flex-col justify-between p-6 sm:p-8 z-10 border-t-0 border-r-0 border-b-0 fade-in-load"
      >
        <ScrollFadeContainer
          className="flex-1 max-h-[calc(100vh-11rem)]"
          fadeToColor="rgba(6, 4, 3, 0.96)"
        >
          <div className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[13px] font-light text-[var(--text-2)] font-data">
                Incident dossier · {conjunction.conjunction_id}
              </div>
              <h2
                id="dossier-title"
                className="font-heading text-[20px] font-light text-[var(--text)] tracking-[0.15em]"
              >
                {conjunction.primary_object.name}
              </h2>
              <p className="text-[14px] font-light text-[var(--text-2)]">
                Encounter with <span className="text-[var(--text)]">{conjunction.secondary_object.name}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close incident dossier"
              className="text-[var(--text-2)] hover:text-[var(--text)] transition-colors duration-300 p-1 shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)] text-[14px] font-light">
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Disposition</span>
              <span className="text-[var(--gold)]">{statusLabel}</span>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Miss distance</span>
              <span className="text-[var(--gold)] font-data">
                {formatDistance(conjunction.miss_distance_km)}
              </span>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Relative velocity</span>
              <span className="text-[var(--text)] font-data">
                {formatVelocity(conjunction.relative_velocity_km_s)}
              </span>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Time of closest approach</span>
              <span className="text-[var(--text)] font-data text-right">
                {formattedUtc} ({timeRemaining})
              </span>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Altitude at TCA</span>
              <span className="text-[var(--text)] font-data">{conjunction.altitude_at_tca_km} km</span>
            </div>
            <div className="py-3.5 flex justify-between gap-4">
              <span className="text-[var(--text-2)]">Mission criticality</span>
              <span className="inline-flex items-center gap-2 text-[var(--text)] font-data">
                <span className={`w-2 h-2 rounded-full ${isTier1 ? 'bg-[var(--risk-urgent)]' : 'bg-[var(--risk-routine)]'}`} />
                <span>{critScore} / 100 · {critTier}</span>
              </span>
            </div>
          </div>

          <p className="text-[13px] font-light text-[var(--text-2)] leading-relaxed">
            Physical separation and mission criticality are assessed independently. TLE uncertainty ~1–3 km in LEO.
          </p>
          </div>
        </ScrollFadeContainer>

        <div className="pt-6 mt-6 border-t border-[var(--line)] flex flex-col items-start gap-3">
          <button
            type="button"
            onClick={() => onNavigateToRisk(conjunction)}
            className="btn-action-line text-[14px]"
          >
            <span>View in Risk Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => onNavigateToContinuity(conjunction)}
            className="btn-action-line text-[14px] !text-[var(--text-2)] hover:!text-[var(--text)]"
          >
            <span>View service continuity</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerMarkup, document.body) : drawerMarkup;
};
