import React, { useState, useRef, useEffect } from 'react';
import { InvestigationStatus } from '../../types/common';
import { ChevronDown } from 'lucide-react';

interface StatusDropdownProps {
  status: InvestigationStatus;
  onChange: (newStatus: InvestigationStatus) => void;
  disabled?: boolean;
}

const STATUS_CONFIG: Record<
  InvestigationStatus,
  { label: string; dotColor: string }
> = {
  UNREVIEWED: {
    label: 'Unreviewed',
    dotColor: 'bg-[var(--text-2)]',
  },
  UNDER_EVALUATION: {
    label: 'Under Evaluation',
    dotColor: 'bg-[var(--risk-elevated)]',
  },
  MONITORING: {
    label: 'Monitoring',
    dotColor: 'bg-[var(--risk-routine)]',
  },
  DISMISSED: {
    label: 'Dismissed',
    dotColor: 'bg-[var(--text-3)]',
  },
};

export const StatusDropdown: React.FC<StatusDropdownProps> = ({
  status,
  onChange,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = STATUS_CONFIG[status] || STATUS_CONFIG.UNREVIEWED;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const statuses: InvestigationStatus[] = [
    'UNREVIEWED',
    'UNDER_EVALUATION',
    'MONITORING',
    'DISMISSED',
  ];

  return (
    <div
      className="relative inline-block text-left"
      ref={containerRef}
      onKeyDown={(e) => e.key === 'Escape' && setIsOpen(false)}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Current status: ${current.label}. Click to change status.`}
        className="link-shift inline-flex items-center gap-2 border-b border-[var(--line)] pb-1 text-[13px] font-light text-[var(--text)]"
      >
        <span className={`w-2 h-2 rounded-full ${current.dotColor} shrink-0`} />
        <span>{current.label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-2)] transition-transform duration-300 ${
            isOpen ? 'rotate-180 text-[var(--gold)]' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>

      <div
        role="listbox"
        data-open={isOpen ? 'true' : 'false'}
        className="panel-warm overlay-menu absolute left-0 mt-2 w-48 z-[80] py-1 divide-y divide-[var(--line)]"
      >
        {statuses.map((s) => {
          const item = STATUS_CONFIG[s];
          const isSelected = s === status;
          return (
            <button
              key={s}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                onChange(s);
                setIsOpen(false);
              }}
              className={`menu-item-warm w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-light ${
                isSelected ? 'text-[var(--gold)]' : 'text-[var(--text)]'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${item.dotColor} shrink-0`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
