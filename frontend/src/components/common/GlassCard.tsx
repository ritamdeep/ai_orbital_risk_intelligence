import React from 'react';

export type GlassVariant = 'card' | 'chip' | 'pill';
export type GlassGlow = 'cyan' | 'red' | 'amber' | 'violet' | 'green';

interface GlassCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'nav' | 'aside' | 'header';
  variant?: GlassVariant;
  glow?: GlassGlow;
  interactive?: boolean;
  selected?: boolean;
  pulseCritical?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  card: 'glass-fade',
  chip: 'glass-fade-pill',
  pill: 'glass-fade-pill',
};

export const GlassCard: React.FC<GlassCardProps> = ({
  as = 'div',
  variant = 'card',
  glow: _glow = 'cyan',
  interactive: _interactive = false,
  selected: _selected = false,
  pulseCritical = false,
  className = '',
  children,
  ...rest
}) => {
  const Component = as;

  const classes = [
    VARIANT_CLASSES[variant],
    pulseCritical ? 'pulse-critical-soft' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Component className={classes} {...rest}>
      {children}
    </Component>
  );
};
