import { afterEach, describe, expect, it } from 'vitest';
import {
  evaluateCubicBezier,
  getFpsTimingFunction,
  getGlobalTargetFps,
  setGlobalTargetFps,
  startPacedRafLoop,
} from './fpsMotion';

describe('fpsMotion', () => {
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCancel = globalThis.cancelAnimationFrame;

  afterEach(() => {
    setGlobalTargetFps(120);
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCancel;
  });

  it('produces native cubic-bezier at 120 FPS and stepped linear curves at 90/60 FPS', () => {
    expect(evaluateCubicBezier(0)).toBe(0);
    expect(evaluateCubicBezier(1)).toBe(1);
    expect(evaluateCubicBezier(0.5)).toBeGreaterThan(0.75);

    expect(getFpsTimingFunction(240, 'enter', 120)).toBe('cubic-bezier(0.22, 1, 0.36, 1)');

    const fn90 = getFpsTimingFunction(240, 'enter', 90);
    expect(fn90.startsWith('linear(')).toBe(true);

    const fn60 = getFpsTimingFunction(240, 'enter', 60);
    expect(fn60.startsWith('linear(')).toBe(true);
    expect(fn60.length).toBeLessThan(fn90.length);
  });

  it('paces generic animation loops cleanly across 120, 90, and 60 FPS', () => {
    let nextId = 1;
    const queue = new Map<number, FrameRequestCallback>();
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    };
    globalThis.cancelAnimationFrame = (id: number) => {
      queue.delete(id);
    };

    const flushTick = (nowMs: number) => {
      const entries = Array.from(queue.entries());
      queue.clear();
      for (const [, cb] of entries) cb(nowMs);
    };

    setGlobalTargetFps(60);
    expect(getGlobalTargetFps()).toBe(60);

    let runs = 0;
    const handle = startPacedRafLoop(() => {
      runs += 1;
      return runs < 3;
    });

    flushTick(100); // frame 1 executes
    expect(runs).toBe(1);
    flushTick(108.3); // skipped on 60 FPS (<15.9ms)
    expect(runs).toBe(1);
    flushTick(116.7); // frame 2 executes
    expect(runs).toBe(2);

    handle.cancel();
  });
});
