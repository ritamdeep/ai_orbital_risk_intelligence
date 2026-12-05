import React, { useState } from 'react';
import { RevealText } from '../motion/RevealText';
import { useSmoothScroll } from '../../context/SmoothScrollProvider';
import { ArrowDown, ArrowLeft, RotateCcw } from 'lucide-react';

interface Swatch {
  name: string;
  token: string;
  hex: string;
}

const PALETTE_GROUPS: { title: string; role: string; swatches: Swatch[] }[] = [
  {
    title: 'Warm Obsidian Base',
    role: 'Primary canvas & translucent surface panels',
    swatches: [
      { name: 'Obsidian Void', token: '--bg', hex: '#080605' },
      { name: 'Panel Surface', token: '--panel-bg', hex: 'rgba(14,11,8,0.7)' },
      { name: 'Hairline Rule', token: '--line', hex: 'rgba(237,224,200,0.08)' },
      { name: 'Hairline Strong', token: '--line-strong', hex: 'rgba(237,224,200,0.14)' },
    ],
  },
  {
    title: 'Soft Parchment Ink',
    role: 'Readable warm-white typography scale',
    swatches: [
      { name: 'Heading Parchment', token: '--text', hex: '#EDE6D8' },
      { name: 'Secondary Ink', token: '--text-2', hex: '#A89F90' },
      { name: 'Muted Ink', token: '--text-3', hex: '#6F685D' },
    ],
  },
  {
    title: 'Solar Gold Accent',
    role: 'Active states, key numbers, orbit cues & sunlight',
    swatches: [
      { name: 'Solar Gold', token: '--gold', hex: '#E6B866' },
      { name: 'Gold Soft', token: '--gold-soft', hex: 'rgba(230,184,102,0.14)' },
      { name: 'Sun Rim', token: 'earth-rim', hex: '#FFC77A' },
    ],
  },
  {
    title: 'Warm Risk Semantics',
    role: '8px status dots for urgent, elevated & routine cues',
    swatches: [
      { name: 'Urgent Risk', token: '--risk-urgent', hex: '#D9694F' },
      { name: 'Elevated Risk', token: '--risk-elevated', hex: '#E6B866' },
      { name: 'Routine Risk', token: '--risk-routine', hex: '#8FB59A' },
    ],
  },
];

interface DesignSystemTestPageProps {
  onExitTestPage: () => void;
}

export const DesignSystemTestPage: React.FC<DesignSystemTestPageProps> = ({
  onExitTestPage,
}) => {
  const { scrollTo, isReducedMotion } = useSmoothScroll();
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="relative z-10 w-full">
      {/* SECTION 1: HERO TYPE SCALE & ABOVE-THE-FOLD REVEALTEXT */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 border-b border-[var(--line)]">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
          <p className="eyebrow">ASTRAVIGIL · FOUNDATION SYSTEM · WARM CINEMATIC</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="btn-nav-outline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Reveal</span>
            </button>
            <button
              type="button"
              onClick={onExitTestPage}
              className="inline-flex items-center gap-1.5 text-[11px] font-sans font-light tracking-[0.22em] text-[var(--text-2)] hover:text-[var(--text)] transition-colors duration-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-8 space-y-6">
            <p className="eyebrow text-[var(--gold)]">
              .EYEBROW — 13PX · 0.14EM TRACKING
            </p>

            <RevealText
              key={`hero-${replayKey}`}
              as="h1"
              immediate
              className="display"
              lines={['ORBITAL RISK', 'INTELLIGENCE']}
            />

            <p className="body-sm pt-2">
              Preliminary SGP4 close-approach screening, explainable mission criticality, and
              downstream Earth-service continuity for sovereign orbital infrastructure.
            </p>
          </div>

          <div className="lg:col-span-4 space-y-4 border-l border-[var(--line)] pl-6">
            <p className="eyebrow">TYPE SPECIMEN TELEMETRY</p>
            <div className="space-y-2.5 font-data text-xs tabular-nums text-[var(--text-2)]">
              <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2">
                <span className="text-[var(--text-2)]">HEADINGS</span>
                <span className="text-[var(--text)]">Michroma · 300 · 0.15em</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2">
                <span className="text-[var(--text-2)]">SCALE</span>
                <span className="text-[var(--gold)]">clamp(2rem, 6vw, 4.5rem)</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2">
                <span className="text-[var(--text-2)]">BODY</span>
                <span className="text-[var(--text)]">Exo 2 · 300</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2">
                <span className="text-[var(--text-2)]">DATA</span>
                <span className="text-[var(--text)]">Exo 2 · tabular-nums</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--text-2)]">SCROLL LOOP</span>
                <span className="text-[var(--risk-routine)]">
                  {isReducedMotion ? 'NATIVE (REDUCED MOTION)' : 'LENIS → GSAP TICKER'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollTo('#scroll-reveal-specimen', { offset: -72 })}
              className="mt-2 inline-flex items-center gap-2 text-[11px] font-sans font-light tracking-[0.24em] text-[var(--gold)] hover:text-[var(--text)] transition-colors duration-300"
            >
              <span>Test Smooth Scroll &amp; Reveal</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: DESIGN TOKENS PALETTE */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-[var(--line)]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="eyebrow">DESIGN TOKENS · SRC/STYLES/TOKENS.CSS</p>
            <h2 className="font-heading text-[clamp(1.15rem,3vw,2.2rem)] font-light tracking-[0.15em] text-[var(--text)] mt-2 leading-tight">
              WARM PALETTE &amp; SEMANTIC SIGNALS
            </h2>
          </div>
          <p className="body-sm">
            Warm obsidian base anchored by soft parchment typography, single solar-gold accent, and muted semantic status dots.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {PALETTE_GROUPS.map((group) => (
            <div
              key={group.title}
              className="panel-warm p-5 space-y-4"
            >
              <div>
                <div className="font-body text-base font-light tracking-[0.06em] text-[var(--text)]">
                  {group.title}
                </div>
                <p className="text-xs text-[var(--text-2)] mt-0.5">{group.role}</p>
              </div>
              <div className="space-y-2.5">
                {group.swatches.map((swatch) => (
                  <div
                    key={swatch.token}
                    className="flex items-center gap-3 border border-[var(--line)] p-2"
                  >
                    <span
                      className="w-10 h-10 shrink-0 border border-[var(--line-strong)]"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-light text-[var(--text)]">{swatch.name}</div>
                      <div className="font-mono text-[10px] text-[var(--text-2)] truncate">
                        {swatch.token}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-2)] tabular-nums shrink-0">
                      {swatch.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Warm Sun Rim Gradient Bar */}
        <div className="mt-8 panel-warm p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="eyebrow">SOLAR TERMINATOR &amp; ATMOSPHERE GRADIENT</span>
            <span className="font-mono text-[11px] text-[var(--gold)]">
              #080605 → #6F685D → #E6B866 → #FFD9A0
            </span>
          </div>
          <div
            className="h-14 w-full border border-[var(--line-strong)]"
            style={{
              background:
                'linear-gradient(90deg, #080605 0%, #2a2117 35%, #6F685D 62%, #E6B866 84%, #FFD9A0 100%)',
            }}
          />
        </div>
      </section>

      {/* SECTION 3: SCROLL-TRIGGERED REVEALTEXT & FULL TYPOGRAPHY HIERARCHY */}
      <section
        id="scroll-reveal-specimen"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-14"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-5">
            <p className="eyebrow text-[var(--gold)]">
              SCROLL-TRIGGERED &lt;REVEALTEXT&gt; · 0.9S EASE-OUT · 0.08S STAGGER
            </p>
            <RevealText
              key={`scroll-${replayKey}`}
              as="h2"
              className="display"
              lines={['PREDICT CLOSEST', 'APPROACH BEFORE', 'MISSION LOSS']}
            />
            <p className="body-sm">
              Each line slides upward from an overflow-hidden mask using GPU-composited transform
              and opacity only, synchronized cleanly through the single Lenis and GSAP
              ScrollTrigger loop.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-6 panel-warm p-6">
            <p className="eyebrow">TYPE SCALE &amp; READOUT HIERARCHY</p>

            <div className="space-y-5 divide-y divide-[var(--line)]">
              <div className="pt-1">
                <div className="font-mono text-[10px] text-[var(--gold)] mb-1">.eyebrow</div>
                <div className="eyebrow">CONJUNCTION SCREENING · SGP4 TELEMETRY</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[var(--gold)] mb-1">.type-page-title</div>
                <div className="type-page-title">CLOSE-APPROACH RISK ANALYSIS</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[var(--gold)] mb-1">.type-card-title</div>
                <div className="type-card-title">SATELLITE SERVICE CONTINUITY</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[var(--gold)] mb-1">.body-sm</div>
                <p className="body-sm">
                  Evaluate alternative satellites and redundancy gaps when high-criticality
                  payloads face elevated orbital separation risk.
                </p>
              </div>

              <div className="pt-4">
                <div className="font-data text-[10px] text-[var(--gold)] mb-2">
                  .font-data / .type-kpi (Exo 2 · tabular-nums)
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-[10px] font-mono text-[var(--text-2)] uppercase">Live Miss</div>
                    <div className="font-mono text-2xl font-light tabular-nums text-[var(--gold)]">
                      1.84 km
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-[var(--text-2)] uppercase">Risk Alert</div>
                    <div className="font-mono text-2xl font-light tabular-nums text-[var(--risk-urgent)]">
                      TIER 1
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-[var(--text-2)] uppercase">Caution</div>
                    <div className="font-mono text-2xl font-light tabular-nums text-[var(--risk-elevated)]">
                      14.6 km/s
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
