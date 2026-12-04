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
    title: 'Deep Space Navy Base',
    role: 'Primary cosmic canvas & structural layers',
    swatches: [
      { name: 'Navy Void', token: '--color-navy-void', hex: '#040714' },
      { name: 'Navy Base', token: '--color-navy-base', hex: '#070B1E' },
      { name: 'Navy Surface', token: '--color-navy-surface', hex: '#0C122C' },
      { name: 'Navy Elevated', token: '--color-navy-elevated', hex: '#121A3D' },
    ],
  },
  {
    title: 'Purple-Indigo Mid Tone',
    role: 'Act II / III atmospheric mid-ground & orbital depth',
    swatches: [
      { name: 'Indigo Deep', token: '--color-indigo-deep', hex: '#1A153A' },
      { name: 'Indigo Mid', token: '--color-indigo-mid', hex: '#281F54' },
      { name: 'Indigo Bright', token: '--color-indigo-bright', hex: '#4B3896' },
      { name: 'Violet Glow', token: '--color-violet-glow', hex: '#7C5CFF' },
    ],
  },
  {
    title: 'Dusk-Pink & Amber Horizon',
    role: 'Final parallax horizon scene accents',
    swatches: [
      { name: 'Dusk Pink', token: '--color-dusk-pink', hex: '#EC7FA9' },
      { name: 'Dusk Rose', token: '--color-dusk-rose', hex: '#D96495' },
      { name: 'Dusk Peach', token: '--color-dusk-peach', hex: '#F4A272' },
      { name: 'Dusk Amber', token: '--color-dusk-amber', hex: '#F5B35C' },
    ],
  },
  {
    title: 'Live Data & Risk Semantics',
    role: 'Telemetry cyan · Critical coral · Caution amber',
    swatches: [
      { name: 'Live Cyan', token: '--color-live-cyan', hex: '#22D3EE' },
      { name: 'Cyan Soft', token: '--color-live-cyan-soft', hex: '#67E8F9' },
      { name: 'Risk Coral', token: '--color-risk-coral', hex: '#FF5C6C' },
      { name: 'Risk Amber', token: '--color-risk-amber', hex: '#F59E0B' },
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
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
          <p className="eyebrow">ASTRAVIGIL · FOUNDATION SYSTEM · STEP 01</p>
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
              className="inline-flex items-center gap-1.5 text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-[#8fa3c4] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-8 space-y-6">
            <p className="eyebrow text-[#22d3ee]">
              .EYEBROW — 11PX · 0.3EM TRACKING · UPPERCASE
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

          <div className="lg:col-span-4 space-y-4 border-l border-white/10 pl-6">
            <p className="eyebrow">TYPE SPECIMEN TELEMETRY</p>
            <div className="space-y-2.5 font-data text-xs tabular-nums text-[#c4d2e6]">
              <div className="flex justify-between gap-4 border-b border-white/[0.07] pb-2">
                <span className="text-[#8fa3c4]">HEADINGS</span>
                <span className="text-white">Michroma · 400 · 0.18em</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-white/[0.07] pb-2">
                <span className="text-[#8fa3c4]">SCALE</span>
                <span className="text-[#22d3ee]">clamp(1.25rem, 3.8vw, 3.25rem)</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-white/[0.07] pb-2">
                <span className="text-[#8fa3c4]">BODY</span>
                <span className="text-white">Exo 2 · 300 / 400 / 600</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-white/[0.07] pb-2">
                <span className="text-[#8fa3c4]">DATA</span>
                <span className="text-white">Exo 2 · tabular-nums</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8fa3c4]">SCROLL LOOP</span>
                <span className="text-emerald-300">
                  {isReducedMotion ? 'NATIVE (REDUCED MOTION)' : 'LENIS → GSAP TICKER'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollTo('#scroll-reveal-specimen', { offset: -72 })}
              className="mt-2 inline-flex items-center gap-2 text-[11px] font-sans font-semibold uppercase tracking-[0.24em] text-[#22d3ee] hover:text-white transition-colors"
            >
              <span>Test Smooth Scroll &amp; Reveal</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: DESIGN TOKENS PALETTE */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-white/[0.08]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="eyebrow">DESIGN TOKENS · SRC/STYLES/TOKENS.CSS</p>
            <h2 className="font-heading text-[clamp(1.15rem,3vw,2.2rem)] font-normal uppercase tracking-[0.16em] text-white mt-2 leading-tight">
              COSMIC PALETTE &amp; SEMANTIC SIGNALS
            </h2>
          </div>
          <p className="body-sm">
            Deep space navy foundations transitioning through purple-indigo mid tones to a
            dusk-pink and warm amber horizon, anchored by live cyan and coral/amber risk cues.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {PALETTE_GROUPS.map((group) => (
            <div
              key={group.title}
              className="border border-white/10 bg-[#070b1e]/80 p-5 space-y-4"
            >
              <div>
                <div className="font-body text-base font-semibold uppercase tracking-[0.08em] text-white">
                  {group.title}
                </div>
                <p className="text-xs text-[#8fa3c4] mt-0.5">{group.role}</p>
              </div>
              <div className="space-y-2.5">
                {group.swatches.map((swatch) => (
                  <div
                    key={swatch.token}
                    className="flex items-center gap-3 border border-white/[0.07] bg-white/[0.02] p-2"
                  >
                    <span
                      className="w-10 h-10 shrink-0 border border-white/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white">{swatch.name}</div>
                      <div className="font-mono text-[10px] text-[#8fa3c4] truncate">
                        {swatch.token}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#c4d2e6] tabular-nums shrink-0">
                      {swatch.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Dusk-Pink / Amber Final Scene Gradient Bar */}
        <div className="mt-8 border border-white/10 p-4 bg-[#070b1e]/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="eyebrow">FINAL SCENE ATMOSPHERE GRADIENT (--SURFACE-DUSK-GRAD)</span>
            <span className="font-mono text-[11px] text-[#ec7fa9]">
              #1A153A → #4B3896 → #EC7FA9 → #F5B35C
            </span>
          </div>
          <div
            className="h-14 w-full border border-white/15"
            style={{
              background:
                'linear-gradient(90deg, #040714 0%, #1a153a 22%, #4b3896 46%, #ec7fa9 76%, #f5b35c 100%)',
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
            <p className="eyebrow text-[#ec7fa9]">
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

          <div className="lg:col-span-5 space-y-6 border border-white/10 bg-[#070b1e]/80 p-6">
            <p className="eyebrow">TYPE SCALE &amp; READOUT HIERARCHY</p>

            <div className="space-y-5 divide-y divide-white/[0.08]">
              <div className="pt-1">
                <div className="font-mono text-[10px] text-[#22d3ee] mb-1">.eyebrow</div>
                <div className="eyebrow">CONJUNCTION SCREENING · SGP4 TELEMETRY</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[#22d3ee] mb-1">.type-page-title</div>
                <div className="type-page-title">CLOSE-APPROACH RISK ANALYSIS</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[#22d3ee] mb-1">.type-card-title</div>
                <div className="type-card-title">SATELLITE SERVICE CONTINUITY</div>
              </div>

              <div className="pt-4">
                <div className="font-mono text-[10px] text-[#22d3ee] mb-1">.body-sm</div>
                <p className="body-sm">
                  Evaluate alternative satellites and redundancy gaps when high-criticality
                  payloads face elevated orbital separation risk.
                </p>
              </div>

              <div className="pt-4">
                <div className="font-data text-[10px] text-[#22d3ee] mb-2">
                  .font-data / .type-kpi (Exo 2 · tabular-nums)
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-[10px] font-mono text-[#8fa3c4] uppercase">Live Miss</div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-[#22d3ee]">
                      1.84 km
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-[#8fa3c4] uppercase">Risk Alert</div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-[#ff5c6c]">
                      TIER 1
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-[#8fa3c4] uppercase">Caution</div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-[#f59e0b]">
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
