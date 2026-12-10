import { describe, expect, it } from 'vitest';
import {
  CALLOUT_PRESETS,
  CALLOUT_STYLE_OPTIONS,
  renderCalloutFramePreviewHtml,
} from './calloutFrameRenderer';

describe('calloutFrameRenderer', () => {
  it('provides common teaching presets and all 6 frame style variants', () => {
    expect(CALLOUT_STYLE_OPTIONS).toHaveLength(6);
    const titles = CALLOUT_PRESETS.map((p) => p.label);
    expect(titles).toContain('Chú ý');
    expect(titles).toContain('Lưu ý');
    expect(titles).toContain('Note');
    expect(titles).toContain('Phương pháp giải');

    for (const opt of CALLOUT_STYLE_OPTIONS) {
      const html = renderCalloutFramePreviewHtml('Phương pháp giải', '#15803d', opt.id);
      expect(html).toContain('Phương pháp giải');
      expect(html).toContain('#15803d');
    }
  });
});
