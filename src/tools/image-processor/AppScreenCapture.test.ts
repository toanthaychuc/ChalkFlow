import { describe, expect, it } from 'vitest';
import { Camera } from '../../core/viewport/Camera';
import {
  computeUltraSharpCaptureScale,
  createRegionCaptureCamera,
} from './AppScreenCapture';

describe('AppScreenCapture', () => {
  it('computes high-resolution capture scale clamped safely within browser limits', () => {
    // Standard 1280x720 viewport renders at crisp 3x -> 3840x2160
    expect(computeUltraSharpCaptureScale(1280, 720)).toBe(3);

    // 1920x1080 scales up cleanly (~2.34x -> ~4500px max dimension)
    const fhdScale = computeUltraSharpCaptureScale(1920, 1080);
    expect(fhdScale).toBeGreaterThan(2.3);
    expect(1920 * fhdScale).toBeLessThanOrEqual(4500);

    // Extremely large displays still stay at least 1.5x sharp
    expect(computeUltraSharpCaptureScale(3840, 2160)).toBe(1.5);

    // Small cropped regions can scale up to 4x for extra clarity
    expect(computeUltraSharpCaptureScale(320, 240, 4500, 4)).toBe(4);
  });

  it('maps cropped screen rectangles into exact world coordinates without clamping drift', () => {
    const baseCam = new Camera({ x: -100, y: 50, zoom: 2 }, 1200, 800, 'a4-vertical');
    const originBefore = baseCam.screenToWorld(200, 150);

    const regionCam = createRegionCaptureCamera(baseCam, {
      x: 200,
      y: 150,
      width: 300,
      height: 220,
    });

    expect(regionCam.zoom).toBe(2);
    expect(regionCam.viewportWidth).toBe(300);
    expect(regionCam.viewportHeight).toBe(220);
    expect(regionCam.screenToWorld(0, 0)).toEqual(originBefore);
  });
});
