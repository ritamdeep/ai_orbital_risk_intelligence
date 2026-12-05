import React from 'react';
import { NavPage } from './Navbar';

export interface SectionMeta {
  id: NavPage;
  index: string;
  label: string;
}

export const CONTINUOUS_SECTIONS: SectionMeta[] = [
  { id: 'overview', index: '01', label: 'Overview' },
  { id: 'satellites', index: '02', label: 'Satellites' },
  { id: 'risk', index: '03', label: 'Risk' },
  { id: 'impact', index: '04', label: 'Impact' },
  { id: 'alerts', index: '05', label: 'Alerts' },
];

interface SectionProgressRailProps {
  activeSection: NavPage;
  onSelectSection: (section: NavPage) => void;
}

/**
 * Minimal warm parchment dot progress rail on the right edge (desktop only).
 */
export const SectionProgressRail: React.FC<SectionProgressRailProps> = ({
  activeSection,
  onSelectSection,
}) => {
  return (
    <aside
      aria-label="Section scroll progress"
      className="fixed right-3 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-center gap-3 py-2"
    >
      {CONTINUOUS_SECTIONS.map((sec) => {
        const isActive = activeSection === sec.id;
        return (
          <a
            key={sec.id}
            href={`#${sec.id}`}
            onClick={(e) => {
              e.preventDefault();
              onSelectSection(sec.id);
            }}
            aria-label={`Jump to ${sec.label}`}
            aria-current={isActive ? 'true' : undefined}
            title={sec.label}
            className="group flex items-center justify-center w-4 h-4 focus-visible:outline-none"
          >
            <span
              className={`block rounded-full transition-colors duration-300 ${
                isActive
                  ? 'w-1.5 h-1.5 bg-[var(--gold)]'
                  : 'w-1 h-1 bg-[var(--line-strong)] group-hover:bg-[var(--text)]'
              }`}
            />
          </a>
        );
      })}
    </aside>
  );
};
