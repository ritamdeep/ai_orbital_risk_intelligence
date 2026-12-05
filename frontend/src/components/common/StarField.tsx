import React, { useEffect, useRef } from 'react';
import { subscribeFrame } from '../../utils/frameLoop';

interface StarFieldProps {
  warpTrigger?: string | number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  length: number;
  speed: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
  opacity: number;
}

// 4 precomputed warm star fill buckets (zero per-frame string allocations)
const BUCKET_FILLS = [
  'rgba(255, 243, 221, 0.18)',
  'rgba(255, 243, 221, 0.34)',
  'rgba(230, 184, 102, 0.36)',
  'rgba(255, 243, 221, 0.56)',
] as const;

const LAYER_ROT_RAD_PER_FRAME = [
  (0.0035 * Math.PI) / 180,
  (0.0052 * Math.PI) / 180,
  (0.007 * Math.PI) / 180,
];

const LAYER_PARALLAX_FACTOR = [0.5, 0.75, 1.0];

export const StarField: React.FC<StarFieldProps> = React.memo(() => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    const MAX_STARS = 1200;
    const starDist = new Float32Array(MAX_STARS);
    const starAngle = new Float32Array(MAX_STARS);
    const starSize = new Float32Array(MAX_STARS);
    const starLayer = new Uint8Array(MAX_STARS);
    const starBucket = new Uint8Array(MAX_STARS);

    // Bucket index ranges so stars draw sorted in 4 batches (zero fillStyle thrashing)
    const bucketStarts = new Int32Array(4);
    const bucketEnds = new Int32Array(4);

    let activeStarCount = 0;
    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let isMobileViewport = viewportW < 768;

    let targetMouseNormX = 0;
    let targetMouseNormY = 0;
    let currentMouseNormX = 0;
    let currentMouseNormY = 0;
    let slowFrames = 0;
    let perfCapped = false;

    const shootingStars: ShootingStar[] = [
      { active: false, x: 0, y: 0, length: 0, speed: 0, vx: 0, vy: 0, life: 0, duration: 0.8, opacity: 0 },
      { active: false, x: 0, y: 0, length: 0, speed: 0, vx: 0, vy: 0, life: 0, duration: 0.8, opacity: 0 },
    ];
    let nextShootingStarTime = performance.now() + (4000 + Math.random() * 5000);

    const computeStarCount = (w: number) => {
      const slowCpu =
        typeof navigator !== 'undefined' &&
        typeof navigator.hardwareConcurrency === 'number' &&
        navigator.hardwareConcurrency <= 2;
      if (perfCapped || slowCpu) {
        return w < 768 ? 480 : 880;
      }
      return w < 768 ? 600 : 1200;
    };

    const drawStars = (dtSec: number) => {
      const t0 = performance.now();
      ctx.clearRect(0, 0, viewportW, viewportH);

      if (dtSec > 0 && !isMobileViewport && !prefersReducedMotion) {
        const lerpAlpha = 1 - Math.exp(-dtSec / 0.16);
        currentMouseNormX += (targetMouseNormX - currentMouseNormX) * lerpAlpha;
        currentMouseNormY += (targetMouseNormY - currentMouseNormY) * lerpAlpha;
      } else {
        currentMouseNormX = 0;
        currentMouseNormY = 0;
      }

      const cx = viewportW * 0.5;
      const cy = viewportH * 0.5;
      const frameScale = dtSec * 60;

      for (let b = 0; b < 4; b++) {
        const start = bucketStarts[b];
        const end = bucketEnds[b];
        if (end <= start) continue;

        ctx.fillStyle = BUCKET_FILLS[b];
        for (let i = start; i < end; i++) {
          const layer = starLayer[i];
          if (dtSec > 0) {
            starAngle[i] += LAYER_ROT_RAD_PER_FRAME[layer] * frameScale;
          }

          const parallaxPx = 12 * LAYER_PARALLAX_FACTOR[layer];
          const x = cx + Math.cos(starAngle[i]) * starDist[i] - currentMouseNormX * parallaxPx;
          const y = cy + Math.sin(starAngle[i]) * starDist[i] - currentMouseNormY * parallaxPx;

          if (x >= -4 && x <= viewportW + 4 && y >= -4 && y <= viewportH + 4) {
            const s = starSize[i];
            ctx.fillRect(x, y, s, s);
          }
        }
      }

      if (dtSec > 0 && !perfCapped) {
        const elapsed = performance.now() - t0;
        if (elapsed > 8) {
          slowFrames++;
          if (slowFrames >= 3) {
            perfCapped = true;
            initStarBuffers();
          }
        } else {
          slowFrames = 0;
        }
      }
    };

    const initStarBuffers = () => {
      activeStarCount = computeStarCount(viewportW);
      const maxDist = Math.hypot(viewportW * 0.5, viewportH * 0.5) * 1.18;

      const tmpDist = new Float32Array(activeStarCount);
      const tmpAngle = new Float32Array(activeStarCount);
      const tmpSize = new Float32Array(activeStarCount);
      const tmpLayer = new Uint8Array(activeStarCount);
      const tmpBucket = new Uint8Array(activeStarCount);
      const counts = new Int32Array(4);

      for (let i = 0; i < activeStarCount; i++) {
        tmpDist[i] = Math.sqrt(Math.random()) * maxDist;
        tmpAngle[i] = Math.random() * Math.PI * 2;

        const p = Math.random();
        let layer = 0;
        let size = 1.0;
        let bucket = Math.random() > 0.78 ? 2 : 0;

        if (p >= 0.98) {
          layer = 2;
          size = 2.0;
          bucket = 3;
        } else if (p >= 0.85) {
          layer = 1;
          size = 1.45;
          bucket = Math.random() > 0.72 ? 2 : 1;
        }

        tmpLayer[i] = layer;
        tmpSize[i] = size;
        tmpBucket[i] = bucket;
        counts[bucket]++;
      }

      let offset = 0;
      const writeCursor = new Int32Array(4);
      for (let b = 0; b < 4; b++) {
        bucketStarts[b] = offset;
        writeCursor[b] = offset;
        offset += counts[b];
        bucketEnds[b] = offset;
      }

      for (let i = 0; i < activeStarCount; i++) {
        const b = tmpBucket[i];
        const dst = writeCursor[b]++;
        starDist[dst] = tmpDist[i];
        starAngle[dst] = tmpAngle[i];
        starSize[dst] = tmpSize[i];
        starLayer[dst] = tmpLayer[i];
        starBucket[dst] = b;
      }
    };

    const handleResize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      isMobileViewport = viewportW < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      initStarBuffers();
      if (prefersReducedMotion) {
        drawStars(0);
      }
    };

    let resizeTimer = 0;
    const onWindowResize = () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(handleResize, 150);
    };

    const spawnSingleShootingStar = (slot: ShootingStar, spreadX = 0, spreadY = 0) => {
      const deg = Math.random() < 0.85 ? 132 + Math.random() * 34 : 20 + Math.random() * 35;
      const angle = (deg * Math.PI) / 180;
      const speed = 700 + Math.random() * 360;
      slot.active = true;
      slot.x =
        deg > 90
          ? viewportW * (0.45 + Math.random() * 0.52) + spreadX
          : viewportW * (0.08 + Math.random() * 0.45) + spreadX;
      slot.y = viewportH * (0.04 + Math.random() * 0.38) + spreadY;
      slot.length = 80 + Math.random() * 80;
      slot.speed = speed;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed;
      slot.life = 0;
      slot.duration = 0.6 + Math.random() * 0.5;
      slot.opacity = 0.34 + Math.random() * 0.18;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isMobileViewport || prefersReducedMotion || e.pointerType === 'touch') return;
      targetMouseNormX = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, viewportW) - 0.5) * 2));
      targetMouseNormY = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, viewportH) - 0.5) * 2));
    };

    const onFrame = (now: number, dtSec: number) => {
      if (prefersReducedMotion) return;
      drawStars(dtSec);

      if (now >= nextShootingStarTime) {
        const doubleChance = Math.random() < 1 / 6;
        const firstFree = shootingStars.find((s) => !s.active);
        if (firstFree) spawnSingleShootingStar(firstFree);
        if (doubleChance) {
          const secondFree = shootingStars.find((s) => !s.active);
          if (secondFree) {
            spawnSingleShootingStar(
              secondFree,
              (Math.random() - 0.5) * 90,
              (Math.random() - 0.5) * 70
            );
          }
        }
        nextShootingStarTime = now + (4000 + Math.random() * 5000);
      }

      for (let i = 0; i < shootingStars.length; i++) {
        const s = shootingStars[i];
        if (!s.active) continue;

        s.life += dtSec / s.duration;
        if (s.life >= 1) {
          s.active = false;
          continue;
        }

        s.x += s.vx * dtSec;
        s.y += s.vy * dtSec;

        const fade = s.life < 0.18 ? s.life / 0.18 : 1 - (s.life - 0.18) / 0.82;
        const alpha = s.opacity * Math.max(0, fade);
        const invSpeed = 1 / s.speed;
        const tailX = s.x - s.vx * invSpeed * s.length;
        const tailY = s.y - s.vy * invSpeed * s.length;

        const grad = ctx.createLinearGradient(tailX, tailY, s.x, s.y);
        grad.addColorStop(0, 'rgba(255, 243, 221, 0)');
        grad.addColorStop(1, `rgba(255, 243, 221, ${alpha.toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      if (prefersReducedMotion) {
        shootingStars.forEach((s) => {
          s.active = false;
        });
        drawStars(0);
      }
    };

    handleResize();
    window.addEventListener('resize', onWindowResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    const unsubscribe = subscribeFrame(onFrame);
    if (prefersReducedMotion) {
      drawStars(0);
    }

    return () => {
      unsubscribe();
      if (resizeTimer) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('pointermove', onPointerMove);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
});

StarField.displayName = 'StarField';
