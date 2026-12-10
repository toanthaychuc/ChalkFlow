import { describe, expect, it } from 'vitest';
import { LaserEngine } from './LaserEngine';

describe('LaserEngine', () => {
  it('keeps strokes until cleared when mode is keep', () => {
    const laser = new LaserEngine();
    laser.mode = 'keep';
    laser.color = '#f43f5e';
    laser.startStroke(10, 20);
    laser.addPoint(30, 40);
    laser.endStroke();

    expect(laser.strokes.length).toBe(1);
    // Even long after stroke ended, keep mode preserves strokes
    laser.prune(performance.now() + 20_000);
    expect(laser.strokes.length).toBe(1);

    laser.clear();
    expect(laser.strokes.length).toBe(0);
  });

  it('fades and prunes strokes after lifetime when mode is fade', () => {
    const laser = new LaserEngine();
    laser.mode = 'fade';
    laser.startStroke(0, 0);
    laser.addPoint(50, 50);
    laser.endStroke();

    expect(laser.strokes.length).toBe(1);
    laser.prune(performance.now() + 5_000);
    expect(laser.strokes.length).toBe(0);
  });
});
