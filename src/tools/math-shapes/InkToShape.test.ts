import { describe, expect, it } from 'vitest';
import type { StrokePoint } from '../../types/scene';
import {
  recognizeInkToShape,
  snapLineToCardinal45,
  snapPointToSpecialAngles,
} from './InkToShape';

function interpolateLine(a: { x: number; y: number }, b: { x: number; y: number }, steps = 15): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, pressure: 0.5 });
  }
  return pts;
}

describe('InkToShape', () => {
  it('recognizes a straight line and preserves dashed flag', () => {
    const pts = interpolateLine({ x: 0, y: 0 }, { x: 200, y: 2 });
    const res = recognizeInkToShape(pts, '#ffffff', 3, true, 1);
    expect(res.recognized).toBe(true);
    expect(res.shapeName).toBe('Đoạn thẳng');
    expect(res.element?.edges[0].dashed).toBe(true);
  });

  it('recognizes a hand-drawn arrow', () => {
    const pts = [
      ...interpolateLine({ x: 0, y: 50 }, { x: 180, y: 50 }, 16),
      ...interpolateLine({ x: 180, y: 50 }, { x: 158, y: 34 }, 5).slice(1),
    ];
    const res = recognizeInkToShape(pts, '#ffffff', 3, false, 1);
    expect(res.recognized).toBe(true);
    expect(res.shapeName).toBe('Mũi tên');
    expect(res.element?.edges[0].arrowEnd).toBe(true);
  });

  it('recognizes a closed triangle', () => {
    const p1 = { x: 100, y: 0 };
    const p2 = { x: 200, y: 180 };
    const p3 = { x: 0, y: 180 };
    const pts = [
      ...interpolateLine(p1, p2),
      ...interpolateLine(p2, p3).slice(1),
      ...interpolateLine(p3, p1).slice(1),
    ];
    const res = recognizeInkToShape(pts, '#38bdf8', 3, false, 1);
    expect(res.recognized).toBe(true);
    expect(res.shapeName).toBe('Tam giác');
    expect(res.element?.vertices.length).toBe(3);
    expect(res.element?.edges.length).toBe(3);
  });

  it('recognizes a closed rectangle', () => {
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 200, y: 0 };
    const p3 = { x: 200, y: 120 };
    const p4 = { x: 0, y: 120 };
    const pts = [
      ...interpolateLine(p1, p2),
      ...interpolateLine(p2, p3).slice(1),
      ...interpolateLine(p3, p4).slice(1),
      ...interpolateLine(p4, p1).slice(1),
    ];
    const res = recognizeInkToShape(pts, '#fde047', 3, false, 1);
    expect(res.recognized).toBe(true);
    expect(res.shapeName).toBe('Hình chữ nhật');
    expect(res.element?.vertices.length).toBe(4);
  });

  it('recognizes a circle', () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      pts.push({ x: 150 + Math.cos(a) * 80, y: 150 + Math.sin(a) * 80, pressure: 0.5 });
    }
    const res = recognizeInkToShape(pts, '#4ade80', 3, false, 1);
    expect(res.recognized).toBe(true);
    expect(res.shapeName).toBe('Hình tròn');
    expect(res.element?.kind).toBe('ellipse');
    expect(res.element?.arcs?.[0].rx).toBeCloseTo(80, 0);
  });

  it('snaps Shift straight line to 45 degrees', () => {
    const snapped = snapPointToSpecialAngles({ x: 0, y: 0 }, { x: 100, y: 95 });
    expect(snapped.x).toBeCloseTo(snapped.y, 1);
  });

  it('snaps straight lines to horizontal, vertical, and 45-degree diagonals via snapLineToCardinal45', () => {
    const anchor = { x: 200, y: 300 };

    const rightHoriz = snapLineToCardinal45(anchor, { x: 350, y: 305 });
    expect(rightHoriz.snappedAngleDeg).toBe(0);
    expect(rightHoriz.point.y).toBe(300);

    const farHoriz = snapLineToCardinal45(anchor, { x: 500, y: 316 });
    expect(farHoriz.snappedAngleDeg).toBeNull();
    expect(farHoriz.point).toEqual({ x: 500, y: 316 });

    const leftHoriz = snapLineToCardinal45(anchor, { x: 80, y: 296 });
    expect(leftHoriz.snappedAngleDeg).toBe(0);
    expect(leftHoriz.point.y).toBe(300);
    expect(leftHoriz.point.x).toBeLessThan(anchor.x);

    const verticalDown = snapLineToCardinal45(anchor, { x: 205, y: 450 });
    expect(verticalDown.snappedAngleDeg).toBe(90);
    expect(verticalDown.point.x).toBe(200);

    const diag45 = snapLineToCardinal45(anchor, { x: 310, y: 194 });
    expect(diag45.snappedAngleDeg).toBe(135);
    expect(diag45.point.x - anchor.x).toBeCloseTo(-(diag45.point.y - anchor.y), 4);

    const freeAngle = snapLineToCardinal45(anchor, { x: 340, y: 360 });
    expect(freeAngle.snappedAngleDeg).toBeNull();
    expect(freeAngle.point).toEqual({ x: 340, y: 360 });
  });
});
