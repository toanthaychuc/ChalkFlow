import { describe, expect, it } from 'vitest';
import { createMathStampElement, MATH_STAMPS, ungroupGeometryElement } from './MathStamps';

describe('MathStamps', () => {
  it('builds all defined stamps with valid bounding boxes', () => {
    for (const def of MATH_STAMPS) {
      const geo = createMathStampElement(def.id, { x: 400, y: 400 }, '#f8fafc');
      expect(geo.vertices.length).toBeGreaterThan(0);
      expect(geo.bbox.maxX).toBeGreaterThan(geo.bbox.minX);
      expect(geo.bbox.maxY).toBeGreaterThan(geo.bbox.minY);
    }
  });

  it('creates pyramid-quad S.ABCD with 3 dashed hidden edges and supports ungrouping', () => {
    const geo = createMathStampElement('pyramid-quad', { x: 300, y: 300 }, '#f8fafc');
    const dashedCount = geo.edges.filter((e) => e.dashed).length;
    expect(dashedCount).toBe(3);

    const ungrouped = ungroupGeometryElement(geo);
    expect(ungrouped.length).toBe(geo.edges.length);

    // Deduplicate vertex labels so S/A/B/C/D only render once across touching edges
    const labels = ungrouped.flatMap((p) => p.vertices.map((v) => v.label).filter(Boolean));
    expect(new Set(labels).size).toBe(labels.length);
  });
});
