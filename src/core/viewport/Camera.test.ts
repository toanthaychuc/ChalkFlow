import { describe, expect, it } from 'vitest';
import { Camera } from './Camera';

describe('Camera', () => {
  it('converts screen coordinates to world and back accurately', () => {
    const cam = new Camera({ x: 100, y: 200, zoom: 2 }, 1200, 800, 'infinite');
    const world = cam.screenToWorld(300, 400);
    expect(world.x).toBeCloseTo(250);
    expect(world.y).toBeCloseTo(400);

    const screen = cam.worldToScreen(world.x, world.y);
    expect(screen.x).toBeCloseTo(300);
    expect(screen.y).toBeCloseTo(400);
  });

  it('zooms around a specific screen point keeping its world point fixed', () => {
    const cam = new Camera({ x: 0, y: 0, zoom: 1 }, 1000, 800, 'infinite');
    const pivotScreen = { x: 420, y: 260 };
    const worldBefore = cam.screenToWorld(pivotScreen.x, pivotScreen.y);

    cam.zoomAtScreenPoint(2.5, pivotScreen.x, pivotScreen.y);
    const worldAfter = cam.screenToWorld(pivotScreen.x, pivotScreen.y);

    expect(cam.zoom).toBeCloseTo(2.5);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y);
  });

  it('clamps zoom between 0.25 and 4.0', () => {
    const cam = new Camera({ x: 0, y: 0, zoom: 1 }, 1000, 800, 'infinite');
    cam.zoomAtScreenPoint(0.05, 500, 400);
    expect(cam.zoom).toBe(0.25);

    cam.zoomAtScreenPoint(10, 500, 400);
    expect(cam.zoom).toBe(4.0);
  });

  it('keeps A4 sheet horizontally centered when zoomed out or fitting viewport, and pans when zoomed in', () => {
    const cam = new Camera({ x: 0, y: 0, zoom: 1 }, 1280, 800, 'a4-vertical');
    // At zoom 1, A4 width (794) < 1280 -> should center horizontally
    cam.panByScreenDelta(250, -100);
    const leftEdgeScreen = cam.worldToScreen(0, 0).x;
    const rightEdgeScreen = cam.worldToScreen(794, 0).x;
    expect(leftEdgeScreen).toBeCloseTo((1280 - 794) / 2, 1);
    expect(rightEdgeScreen).toBeCloseTo((1280 + 794) / 2, 1);

    // Zoom out to 0.5 -> still centered horizontally
    cam.zoomAtScreenPoint(0.5, 200, 200);
    expect(cam.worldToScreen(0, 0).x).toBeCloseTo((1280 - 794 * 0.5) / 2, 1);

    // Page 1 top edge sits flush at y = 0 with zero top outer margin
    cam.panByScreenDelta(0, 800);
    expect(cam.worldToScreen(0, 0).y).toBe(0);

    // At exact screen-width fit (794 * zoom === 1280), horizontal pan stays locked while vertical scroll works
    cam.applyState({ x: 0, y: 0, zoom: 1280 / 794 });
    cam.panByScreenDelta(200, -120);
    expect(cam.x).toBeCloseTo(0, 5);
    expect(cam.y).toBeGreaterThan(0);

    // Zoom in to 2.5 (794 * 2.5 = 1985 > 1280) -> pan stays strictly inside paper bounds with no outer side margin
    cam.zoomAtScreenPoint(2.5, 640, 300);
    cam.panByScreenDelta(5000, 0);
    expect(cam.worldToScreen(0, 0).x).toBeCloseTo(0, 3);
    cam.panByScreenDelta(-5000, 0);
    expect(cam.worldToScreen(794, 0).x).toBeCloseTo(1280, 3);
  });

  it('shifts A4 sheet cleanly into remaining left space when rightInsetPx is set', () => {
    const cam = new Camera({ x: 0, y: 0, zoom: 1 }, 1280, 800, 'a4-vertical');
    cam.setRightInsetPx(380);
    // Available width is 1280 - 380 = 900 -> A4 (794) centers within [0, 900]
    expect(cam.worldToScreen(0, 0).x).toBeCloseTo((900 - 794) / 2, 1);
    expect(cam.worldToScreen(794, 0).x).toBeCloseTo((900 + 794) / 2, 1);

    // At fit-to-open width (900 / 794), A4 sits flush from left edge (0) to right sidebar edge (900)
    cam.applyState({ x: 0, y: 0, zoom: 900 / 794 });
    expect(cam.worldToScreen(0, 0).x).toBeCloseTo(0, 2);
    expect(cam.worldToScreen(794, 0).x).toBeCloseTo(900, 2);
  });
});
