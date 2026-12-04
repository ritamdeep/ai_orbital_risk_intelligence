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
 * Slim vertical progress rail anchored on the right edge:
 * 5 section dots, active dot enlarged with cyan glow, hover/focus tooltip with section name.
 */
export const SectionProgressRail: React.FC<SectionProgressRailProps> = ({
  activeSection,
  onSelectSection,
}) => {
  return (
    <aside
      aria-label="Section scroll progress"
      className="fixed right-1.5 sm:right-3 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-3.5 py-3 px-1"
    >
      {/* Subtle vertical guide hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-4 bottom-4 left-1/2 -translate-x-1/2 w-px bg-white/10"
      />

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
            aria-label={`Jump to ${sec.index} ${sec.label}`}
            aria-current={isActive ? 'true' : undefined}
            className="group relative flex items-center justify-center w-6 h-6 focus-visible:outline-none"
          >
            {/* Hover / Focus Tooltip */}
            <span
              role="tooltip"
              className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 border border-white/15 bg-[#040714]/92 backdrop-blur-md text-[10px] font-sans font-semibold uppercase tracking-[0.22em] text-white opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-[transform,opacity] duration-200 hidden sm:inline-flex items-center gap-1.5 shadow-lg"
            >
              <span className="font-mono text-[#22d3ee]">{sec.index}</span>
              <span>{sec.label}</span>
            </span>

            {/* Dot Indicator (enlarged when active, transform-only scale) */}
            <span
              className={`block w-2 h-2 rounded-full transition-[transform,background-color,box-shadow,opacity] duration-300 ${
                isActive
                  ? 'bg-[#22d3ee] scale-[1.75] shadow-[0_0_12px_rgba(34,211,238,0.95)] ring-2 ring-[#22d3ee]/35'
                  : 'bg-white/35 scale-100 group-hover:scale-125 group-hover:bg-white/80'
              }`}
            />
          </a>
        );
      })}
    </aside>
  );
};
