import { describe, expect, it } from 'vitest';
import type { BoardElement, GeometryElement } from '../../types/scene';
import { recomputeElementBBox } from '../../core/utils/bbox';
import { collectSnapTargets, findNearestSnap } from './SmartSnap';

describe('SmartSnap', () => {
  it('collects vertices, midpoints, and segment intersections', () => {
    const crossA: GeometryElement = {
      id: 'gA',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 1,
      vertices: [
        { id: 'v0', x: 0, y: 0, label: 'A' },
        { id: 'v1', x: 100, y: 100, label: 'B' },
      ],
      edges: [{ from: 'v0', to: 'v1' }],
      color: '#fff',
      strokeWidth: 2,
      bbox: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
    };
    const crossB: GeometryElement = {
      id: 'gB',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 2,
      vertices: [
        { id: 'v0', x: 0, y: 100 },
        { id: 'v1', x: 100, y: 0 },
      ],
      edges: [{ from: 'v0', to: 'v1' }],
      color: '#fff',
      strokeWidth: 2,
      bbox: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
    };
    crossA.bbox = recomputeElementBBox(crossA);
    crossB.bbox = recomputeElementBBox(crossB);

    const elements: BoardElement[] = [crossA, crossB];
    const targets = collectSnapTargets(elements);

    expect(targets.some((t) => t.kind === 'vertex' && t.x === 0 && t.y === 0)).toBe(true);
    expect(targets.some((t) => t.kind === 'midpoint' && t.x === 50 && t.y === 50)).toBe(true);
    expect(targets.some((t) => t.kind === 'intersection' && Math.abs(t.x - 50) < 1 && Math.abs(t.y - 50) < 1)).toBe(true);

    const hit = findNearestSnap({ x: 3, y: 4 }, targets, 12);
    expect(hit?.kind).toBe('vertex');
    expect(hit?.label).toBe('Đỉnh A');
  });

  it('skips hidden spline micro-vertices and O(N^2) segment intersections for dense bezier-control curves', () => {
    const denseCurve: GeometryElement = {
      id: 'gCurve',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 1,
      vertices: Array.from({ length: 61 }, (_, i) => ({
        id: `bz${i}`,
        x: i * 10,
        y: Math.sin(i * 0.2) * 40,
        hideDot: i % 12 !== 0 && i !== 60,
      })),
      edges: Array.from({ length: 60 }, (_, i) => ({ from: `bz${i}`, to: `bz${i + 1}` })),
      color: '#fff',
      strokeWidth: 2,
      bbox: { minX: 0, minY: -50, maxX: 600, maxY: 50 },
    };

    const targets = collectSnapTargets([denseCurve]);
    // Only the 6 visible control/endpoint vertices (0, 12, 24, 36, 48, 60) should be collected
    expect(targets).toHaveLength(6);
    expect(targets.every((t) => t.kind === 'vertex')).toBe(true);
  });

  it('suggests 1/3 and 2/3 on segments, and adds 1/4 and 3/4 only after midpoint is placed', () => {
    const seg: GeometryElement = {
      id: 'seg1',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 1,
      vertices: [
        { id: 'v0', x: 0, y: 0, label: 'A' },
        { id: 'v1', x: 120, y: 0, label: 'B' },
      ],
      edges: [{ from: 'v0', to: 'v1' }],
      color: '#fff',
      strokeWidth: 2,
      bbox: { minX: 0, minY: 0, maxX: 120, maxY: 0 },
    };

    const beforeMid = collectSnapTargets([seg]);
    expect(beforeMid.some((t) => t.label === 'Tỉ lệ 1/3' && Math.abs(t.x - 40) < 0.1)).toBe(true);
    expect(beforeMid.some((t) => t.label === 'Tỉ lệ 2/3' && Math.abs(t.x - 80) < 0.1)).toBe(true);
    expect(beforeMid.some((t) => t.label === 'Tỉ lệ 1/4')).toBe(false);
    expect(beforeMid.some((t) => t.label === 'Tỉ lệ 3/4')).toBe(false);

    const midPt: GeometryElement = {
      id: 'ptMid',
      type: 'geometry',
      kind: 'stamp',
      zIndex: 2,
      vertices: [{ id: 'm', x: 60, y: 0, label: 'M' }],
      edges: [],
      color: '#dc2626',
      strokeWidth: 2,
      bbox: { minX: 60, minY: 0, maxX: 60, maxY: 0 },
    };

    const afterMid = collectSnapTargets([seg, midPt]);
    expect(afterMid.some((t) => t.label === 'Tỉ lệ 1/4' && Math.abs(t.x - 30) < 0.1)).toBe(true);
    expect(afterMid.some((t) => t.label === 'Tỉ lệ 3/4' && Math.abs(t.x - 90) < 0.1)).toBe(true);
    expect(findNearestSnap({ x: 31, y: 1 }, afterMid, 10)?.label).toBe('Tỉ lệ 1/4');
  });
});
