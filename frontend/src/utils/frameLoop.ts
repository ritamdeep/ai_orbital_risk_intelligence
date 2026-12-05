type FrameCallback = (now: number, dtSec: number) => void;

const subscribers = new Set<FrameCallback>();
let rafId = 0;
let lastTime = 0;
let visibilityBound = false;

function handleVisibility() {
  if (document.hidden) {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  } else if (subscribers.size > 0 && rafId === 0) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }
}

function tick(now: number) {
  if (document.hidden || subscribers.size === 0) {
    rafId = 0;
    return;
  }
  rafId = requestAnimationFrame(tick);
  const dtSec = Math.max(0, Math.min((now - lastTime) / 1000, 0.08));
  lastTime = now;
  subscribers.forEach((cb) => cb(now, dtSec));
}

/**
 * Single shared requestAnimationFrame loop driving both StarField and 3D Earth in lockstep.
 * Automatically pauses when the document tab is hidden.
 */
export function subscribeFrame(cb: FrameCallback): () => void {
  if (typeof window !== 'undefined' && !visibilityBound) {
    visibilityBound = true;
    document.addEventListener('visibilitychange', handleVisibility);
  }

  subscribers.add(cb);
  if (!document.hidden && rafId === 0) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  return () => {
    subscribers.delete(cb);
    if (subscribers.size === 0 && rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
}
