import type { TargetFps } from '../../types/storage';

let globalTargetFps: TargetFps = 120;
const fpsListeners = new Set<(fps: TargetFps) => void>();

export function getGlobalTargetFps(): TargetFps {
  return globalTargetFps;
}

export function setGlobalTargetFps(fps: TargetFps): void {
  if (globalTargetFps === fps) {
    syncRootFpsCss(fps);
    return;
  }
  globalTargetFps = fps;
  syncRootFpsCss(fps);
  for (const fn of fpsListeners) {
    try {
      fn(fps);
    } catch {
      // Never break animation listeners
    }
  }
}

export function subscribeTargetFps(listener: (fps: TargetFps) => void): () => void {
  fpsListeners.add(listener);
  return () => {
    fpsListeners.delete(listener);
  };
}

/** Evaluates a standard 1D CSS cubic-bezier(x1, y1, x2, y2) curve at linear progress t in [0, 1]. */
export function evaluateCubicBezier(
  t: number,
  x1 = 0.22,
  y1 = 1,
  x2 = 0.36,
  y2 = 1
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const sampleX = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
  };
  const sampleY = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
  };
  const sampleDX = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
  };

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    const dx = sampleDX(u);
    if (Math.abs(err) < 1e-5) break;
    if (Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - err / dx));
  }
  return sampleY(u);
}

function supportsLinearTiming(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return true;
  return CSS.supports('transition-timing-function', 'linear(0, 1)');
}

/**
 * Generates a CSS timing function synced cleanly to `fps`:
 * - 120 FPS: pure native GPU `cubic-bezier(...)` (full 120Hz+ compositor speed).
 * - 90 / 60 FPS: stepped CSS `linear(...)` staircase along the exact same cubic-bezier
 *   so every CSS transition & @keyframes steps at strictly 90Hz or 60Hz to match
 *   canvas frame pacing and save battery.
 */
export function getFpsTimingFunction(
  durationMs: number,
  variant: 'enter' | 'exit' | 'standard' = 'enter',
  fps: TargetFps = globalTargetFps
): string {
  const [x1, y1, x2, y2] =
    variant === 'enter'
      ? [0.22, 1, 0.36, 1]
      : variant === 'exit'
        ? [0.4, 0, 0.6, 1]
        : [0.4, 0, 0.2, 1];

  if (fps >= 120 || !supportsLinearTiming()) {
    return `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
  }

  const frames = Math.max(4, Math.min(36, Math.round((durationMs * fps) / 1000)));
  const stops: string[] = [];
  for (let i = 0; i < frames; i++) {
    const pStart = (i / frames) * 100;
    const pEnd = ((i + 1) / frames) * 100;
    // Sample midpoint/end of step so transition reacts immediately on frame 1
    const y = evaluateCubicBezier((i + 0.75) / frames, x1, y1, x2, y2);
    const yStr = y.toFixed(4);
    stops.push(`${yStr} ${pStart.toFixed(2)}%`);
    if (i < frames - 1) {
      stops.push(`${yStr} ${Math.max(pStart + 0.01, pEnd - 0.01).toFixed(2)}%`);
    } else {
      stops.push(`1 ${pEnd.toFixed(2)}%`);
    }
  }
  return `linear(${stops.join(', ')})`;
}

export function syncRootFpsCss(fps: TargetFps = globalTargetFps): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.fps = String(fps);
  root.style.setProperty('--cf-ui-ease', getFpsTimingFunction(180, 'enter', fps));
  root.style.setProperty('--cf-tab-ease', getFpsTimingFunction(240, 'enter', fps));
}

export interface PacedRafHandle {
  cancel: () => void;
}

/**
 * Runs an animation loop paced strictly to `getGlobalTargetFps()` (120, 90, or 60 FPS).
 * Callback returns `true` to continue looping or `false` to stop automatically.
 */
export function startPacedRafLoop(
  stepFn: (nowMs: number, dtSec: number) => boolean
): PacedRafHandle {
  let rafId = 0;
  let cancelled = false;
  let lastTickMs = 0;

  const tick = (now: number) => {
    if (cancelled) return;
    const fps = globalTargetFps;
    if (fps < 120 && lastTickMs > 0) {
      const minInterval = 1000 / fps - 0.75;
      if (now - lastTickMs < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }
    }
    const dtSec =
      lastTickMs > 0 && now - lastTickMs >= 1
        ? Math.min(0.05, (now - lastTickMs) / 1000)
        : 1 / fps;
    lastTickMs = now;
    const shouldContinue = stepFn(now, dtSec);
    if (!cancelled && shouldContinue) {
      rafId = requestAnimationFrame(tick);
    }
  };

  rafId = requestAnimationFrame(tick);
  return {
    cancel: () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
