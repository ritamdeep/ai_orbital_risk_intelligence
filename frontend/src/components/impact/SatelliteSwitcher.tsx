import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { useOrbitalIntelligence } from '../../context/OrbitalIntelligenceContext';
import { ScrollFadeContainer } from '../common/ScrollFadeContainer';

interface SatelliteOption {
  noradId: number;
  name: string;
  category?: string;
}

interface SatelliteSwitcherProps {
  currentNoradId: number;
  onSelectSatellite: (noradId: number) => void;
  availableSatellites?: SatelliteOption[];
}

/**
 * Minimal plain-text satellite selector with pure-black 1px border dropdown.
 */
export const SatelliteSwitcher: React.FC<SatelliteSwitcherProps> = ({
  currentNoradId,
  onSelectSatellite,
  availableSatellites,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { satellites: contextSatellites } = useOrbitalIntelligence();

  const satellites: SatelliteOption[] =
    availableSatellites && availableSatellites.length > 0
      ? availableSatellites
      : contextSatellites.map((s) => ({
          noradId: s.noradId,
          name: s.name,
          category: s.categoryChipLabel || s.category,
        }));

  const currentSat = satellites.find((s) => s.noradId === currentNoradId) || satellites[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelect = (noradId: number) => {
    onSelectSatellite(noradId);
    setIsOpen(false);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('satellite', noradId.toString());
      window.history.replaceState({}, '', url.toString());
    }
  };

  return (
    <div
      className="relative inline-block text-left"
      ref={dropdownRef}
      onKeyDown={(e) => e.key === 'Escape' && setIsOpen(false)}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Switch target satellite"
        className="link-shift inline-flex items-center gap-2 text-[14px] font-light text-[var(--text-2)] border-b border-[var(--line)] pb-1"
      >
        <span className="text-[var(--text)]">{currentSat ? currentSat.name : 'Select satellite'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-300 ${
            isOpen ? 'rotate-180 text-[var(--gold)]' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>

      {isOpen && (
        <div
          aria-hidden="true"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-[55] bg-black/35"
        />
      )}

      <div
        role="listbox"
        data-open={isOpen ? 'true' : 'false'}
        className="panel-warm overlay-menu absolute left-0 mt-2 w-64 z-[80] py-1"
      >
        <ScrollFadeContainer
          className="max-h-60 divide-y divide-[var(--line)]"
          fadeToColor="rgba(6, 4, 3, 0.96)"
        >
          {satellites.map((sat) => {
            const isSelected = sat.noradId === currentNoradId;
            return (
              <button
                key={sat.noradId}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(sat.noradId)}
                className={`menu-item-warm w-full text-left px-4 py-2.5 text-[13px] font-light ${
                  isSelected ? 'text-[var(--gold)]' : 'text-[var(--text)]'
                }`}
              >
                <div>{sat.name}</div>
                <div className="text-[12px] text-[var(--text-2)] font-data">#{sat.noradId}</div>
              </button>
            );
          })}
        </ScrollFadeContainer>
      </div>
    </div>
  );
};
