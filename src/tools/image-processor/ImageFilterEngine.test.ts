import { describe, expect, it } from 'vitest';
import { applyImageFilterToPixels } from './ImageFilterEngine';

describe('ImageFilterEngine', () => {
  it('removes white background pixels in transparent-white mode while keeping black ink', () => {
    // Pixel 0: pure white (255,255,255,255); Pixel 1: black ink (15,15,15,255)
    const buf = new Uint8ClampedArray([255, 255, 255, 255, 15, 15, 15, 255]);
    applyImageFilterToPixels(buf, 'transparent-white');

    expect(buf[3]).toBe(0); // white became transparent
    expect(buf[7]).toBe(255); // black ink remained opaque
    expect(buf[4]).toBe(15);
  });

  it('inverts black ink to bright chalk and removes white background in smart-invert mode', () => {
    const buf = new Uint8ClampedArray([250, 250, 250, 255, 12, 12, 12, 255]);
    applyImageFilterToPixels(buf, 'smart-invert');

    expect(buf[3]).toBe(0); // white background transparent
    expect(buf[7]).toBe(255); // ink stays opaque
    expect(buf[4]).toBeGreaterThan(220); // dark ink turned bright chalk ivory
    expect(buf[5]).toBeGreaterThan(220);
  });
});
