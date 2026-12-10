import { describe, expect, it } from 'vitest';
import type { BoardElement, StrokeElement } from '../../types/scene';
import { recomputeElementBBox } from '../utils/bbox';
import { selectElementsInLasso, selectElementsInRect } from './LassoEngine';

function makeStroke(id: string, x: number, y: number, groupId?: string): StrokeElement {
  const el: StrokeElement = {
    id,
    type: 'stroke',
    tool: 'pen',
    zIndex: 1,
    groupId,
    points: [
      { x, y, pressure: 0.5 },
      { x: x + 20, y: y + 10, pressure: 0.5 },
    ],
    color: '#fff',
    size: 3,
    opacity: 1,
    dashed: false,
    pressureEnabled: true,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  el.bbox = recomputeElementBBox(el);
  return el;
}

describe('LassoEngine selection modes', () => {
  it('selects elements inside a rectangular marquee and expands groups', () => {
    const s1 = makeStroke('s1', 20, 20, 'grp_1');
    const s2 = makeStroke('s2', 200, 200, 'grp_1'); // grouped with s1
    const s3 = makeStroke('s3', 400, 400);
    const elements: BoardElement[] = [s1, s2, s3];

    const ids = selectElementsInRect(elements, { minX: 0, minY: 0, maxX: 80, maxY: 80 });
    expect(ids.sort()).toEqual(['s1', 's2']);
  });

  it('selects elements inside a freehand lasso polygon', () => {
    const s1 = makeStroke('s1', 100, 100);
    const s2 = makeStroke('s2', 300, 300);
    const poly = [
      { x: 80, y: 80 },
      { x: 160, y: 80 },
      { x: 160, y: 160 },
      { x: 80, y: 160 },
    ];
    const ids = selectElementsInLasso([s1, s2], poly);
    expect(ids).toEqual(['s1']);
  });
});
