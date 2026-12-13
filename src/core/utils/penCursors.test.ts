import { describe, expect, it } from 'vitest';
import {
  PEN_CURSOR_PRESETS,
  getPenCursorPreset,
  getPenCursorPreviewUri,
  resolvePenCursorCss,
} from './penCursors';

describe('penCursors catalog', () => {
  it('provides unique IDs, valid 32x32 hotspots, and encoded SVG data URLs', () => {
    const ids = new Set<string>();
    for (const preset of PEN_CURSOR_PRESETS) {
      expect(ids.has(preset.id)).toBe(false);
      ids.add(preset.id);
      expect(preset.hotspotX).toBeGreaterThanOrEqual(0);
      expect(preset.hotspotX).toBeLessThanOrEqual(32);
      expect(preset.hotspotY).toBeGreaterThanOrEqual(0);
      expect(preset.hotspotY).toBeLessThanOrEqual(32);
      expect(preset.svg).toContain('<svg');

      const preview = getPenCursorPreviewUri(preset.id);
      expect(preview.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
      expect(preview).not.toContain('#');
    }

    expect(resolvePenCursorCss('crosshair')).toBe('crosshair');
    expect(resolvePenCursorCss('none')).toBe('none');
    expect(resolvePenCursorCss('minimal-pen')).toContain('url("data:image/svg+xml;charset=utf-8,');
    expect(resolvePenCursorCss('minimal-pen')).toContain('4 4, crosshair');
    expect(getPenCursorPreset('unknown-cursor').id).toBe('crosshair');
  });
});
