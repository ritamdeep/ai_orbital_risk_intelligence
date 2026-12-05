import React, { useState } from 'react';

interface DetailsToggleProps {
  label?: string;
  openLabel?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  buttonClassName?: string;
  isOpen?: boolean;
  onToggle?: (open: boolean) => void;
}

/**
 * Minimal expandable "Details +" control with smooth 250ms expand/collapse.
 */
export const DetailsToggle: React.FC<DetailsToggleProps> = ({
  label = 'Details',
  openLabel,
  defaultOpen = false,
  children,
  className = '',
  buttonClassName = '',
  isOpen: controlledOpen,
  onToggle,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  const displayLabel = isOpen ? openLabel || label : label;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        className={`link-shift text-[14px] font-light text-[var(--gold)] hover:text-[var(--text)] ${buttonClassName}`}
      >
        <span>{displayLabel}</span>
        <span
          className="plus-rotate font-mono text-[var(--gold)] w-3 text-center"
          data-open={isOpen ? 'true' : 'false'}
          aria-hidden="true"
        >
          +
        </span>
      </button>

      <div className="accordion-body" data-open={isOpen ? 'true' : 'false'}>
        <div className="accordion-inner">
          <div className="pt-4">{children}</div>
        </div>
      </div>
    </div>
  );
};

interface AccordionItemProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  rightHint?: string;
}

/**
 * One-line heading accordion row separated by subtle warm lines.
 */
export const AccordionItem: React.FC<AccordionItemProps> = ({
  title,
  defaultOpen = false,
  children,
  rightHint,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[var(--line)] hover:border-[var(--line-strong)] transition-colors duration-300">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="row-interactive w-full py-5 px-2 flex items-center justify-between gap-4 text-left group"
      >
        <span className="row-interactive-inner text-[15px] font-light text-[var(--text)] group-hover:text-[var(--gold)] transition-colors duration-300 leading-snug">
          {title}
        </span>
        <span className="row-interactive-inner flex items-center gap-3 shrink-0 text-[13px] font-light text-[var(--text-2)]">
          {rightHint && <span className="hidden sm:inline">{rightHint}</span>}
          <span
            className="plus-rotate text-[var(--gold)] text-base leading-none"
            data-open={isOpen ? 'true' : 'false'}
            aria-hidden="true"
          >
            +
          </span>
        </span>
      </button>

      <div className="accordion-body" data-open={isOpen ? 'true' : 'false'}>
        <div className="accordion-inner">
          <div className="pb-6 pt-1">{children}</div>
        </div>
      </div>
    </div>
  );
};
