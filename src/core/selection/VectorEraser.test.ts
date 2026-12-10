import { describe, expect, it } from 'vitest';
import type { BoardElement, GeometryElement, ImageElement, StrokeElement } from '../../types/scene';
import { recomputeElementBBox } from '../utils/bbox';
import { applyPrecisionEraser, applyStrokeEraser } from './VectorEraser';

function makeStroke(id: string, points: { x: number; y: number }[]): StrokeElement {
  const el: StrokeElement = {
    id,
    type: 'stroke',
    tool: 'pen',
    zIndex: 1,
    points: points.map((p) => ({ ...p, pressure: 0.5 })),
    color: '#ffffff',
    size: 4,
    opacity: 1,
    dashed: false,
    pressureEnabled: true,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  el.bbox = recomputeElementBBox(el);
  return el;
}

describe('VectorEraser', () => {
  it('Stroke Eraser removes touched stroke entirely and keeps untouched ones', () => {
    const s1 = makeStroke('s1', [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    const s2 = makeStroke('s2', [
      { x: 0, y: 100 },
      { x: 100, y: 100 },
    ]);

    const res = applyStrokeEraser([s1, s2], [{ x: 50, y: 2 }], 10);
    expect(res.removed.map((e) => e.id)).toEqual(['s1']);
    expect(res.nextElements.map((e) => e.id)).toEqual(['s2']);
  });

  it('Precision Eraser splits a stroke into two independent strokes and preserves image elements', () => {
    const line = makeStroke('line', [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
    ]);
    const img: ImageElement = {
      id: 'img1',
      type: 'image',
      zIndex: 2,
      assetId: 'ast_1',
      x: 80,
      y: -20,
      width: 60,
      height: 60,
      rotation: 0,
      filterMode: 'original',
      bbox: { minX: 80, minY: -20, maxX: 140, maxY: 40 },
    };

    const res = applyPrecisionEraser([line, img], [{ x: 100, y: 0 }], 16);
    const remainingStrokes = res.nextElements.filter(
      (el): el is StrokeElement => el.type === 'stroke'
    );
    const remainingImages = res.nextElements.filter((el) => el.type === 'image');

    expect(remainingStrokes.length).toBe(2);
    expect(remainingStrokes[0].bbox.maxX).toBeLessThan(95);
    expect(remainingStrokes[1].bbox.minX).toBeGreaterThan(105);
    expect(remainingImages.length).toBe(1);
    expect(remainingImages[0].id).toBe('img1');
  });

  it('Precision Eraser splits a geometry segment accurately', () => {
    const geo: GeometryElement = {
      id: 'g1',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 1,
      vertices: [
        { id: 'v0', x: 0, y: 50 },
        { id: 'v1', x: 200, y: 50 },
      ],
      edges: [{ from: 'v0', to: 'v1', dashed: true }],
      color: '#fde047',
      strokeWidth: 3,
      bbox: { minX: -5, minY: 45, maxX: 205, maxY: 55 },
    };

    const elements: BoardElement[] = [geo];
    const res = applyPrecisionEraser(elements, [{ x: 100, y: 50 }], 15);
    expect(res.nextElements.length).toBe(2);
    for (const piece of res.nextElements) {
      expect(piece.type).toBe('geometry');
      if (piece.type === 'geometry') {
        expect(piece.edges[0].dashed).toBe(true);
      }
    }
  });
});
