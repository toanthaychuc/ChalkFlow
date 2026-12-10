import { describe, expect, it } from 'vitest';
import { findScribbleEraseTargetIds, isScribbleGesture } from './ScribbleErase';
import type { BoardElement, GeometryElement, ImageElement, LatexElement, Point, StrokeElement } from '../../types/scene';

function makeStroke(id: string, points: { x: number; y: number }[]): StrokeElement {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    id,
    type: 'stroke',
    tool: 'pen',
    zIndex: 1,
    points: points.map((p) => ({ x: p.x, y: p.y, pressure: 0.5 })),
    color: '#0f172a',
    size: 3,
    opacity: 1,
    dashed: false,
    pressureEnabled: false,
    bbox: { minX, minY, maxX, maxY },
  };
}

function makeZigzagScribble(cx: number, cy: number, w = 80, h = 44, passes = 5): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= passes; i++) {
    const x = i % 2 === 0 ? cx - w / 2 : cx + w / 2;
    const y = cy - h / 2 + (h * i) / passes;
    pts.push({ x, y });
  }
  return pts;
}

function makeSpiralScribble(cx: number, cy: number, r = 34, turns = 3): Point[] {
  const pts: Point[] = [];
  const steps = turns * 18;
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const ang = frac * turns * Math.PI * 2;
    const radius = r * (0.35 + 0.65 * frac);
    pts.push({
      x: cx + Math.cos(ang) * radius,
      y: cy + Math.sin(ang) * radius,
    });
  }
  return pts;
}

describe('ScribbleErase', () => {
  it('recognizes zigzag and tight spiral scribbles while rejecting normal letters, digits, and circles', () => {
    expect(isScribbleGesture(makeZigzagScribble(200, 200))).toBe(true);
    expect(isScribbleGesture(makeSpiralScribble(200, 200))).toBe(true);

    // Normal circle (single closed revolution) -> NOT scribble
    const circlePts: Point[] = [];
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      circlePts.push({ x: 200 + Math.cos(a) * 45, y: 200 + Math.sin(a) * 45 });
    }
    expect(isScribbleGesture(circlePts)).toBe(false);

    // Letter 'm' progression left-to-right -> NOT scribble
    const letterM: Point[] = [
      { x: 100, y: 120 },
      { x: 100, y: 100 },
      { x: 112, y: 100 },
      { x: 112, y: 120 },
      { x: 112, y: 100 },
      { x: 124, y: 100 },
      { x: 124, y: 120 },
    ];
    expect(isScribbleGesture(letterM)).toBe(false);

    // Straight stroke -> NOT scribble
    expect(
      isScribbleGesture([
        { x: 100, y: 100 },
        { x: 180, y: 100 },
        { x: 260, y: 100 },
      ])
    ).toBe(false);
  });

  it('erases only strokes, highlighters, and geometry outlines actually touched by the scribble', () => {
    const bgImg: ImageElement = {
      id: 'bg-img',
      type: 'image',
      zIndex: 0,
      assetId: 'a1',
      x: 50,
      y: 50,
      width: 500,
      height: 500,
      rotation: 0,
      filterMode: 'original',
      bbox: { minX: 50, minY: 50, maxX: 550, maxY: 550 },
    };
    const targetStroke = makeStroke('str-1', [
      { x: 160, y: 200 },
      { x: 240, y: 200 },
    ]);
    // Nearby stroke only 10px away from the scribble bounding box -> must NOT be erased
    const nearbyUntouchedStroke = makeStroke('str-nearby', [
      { x: 160, y: 232 },
      { x: 240, y: 232 },
    ]);
    const highlightHit: StrokeElement = {
      ...makeStroke('hl-1', [
        { x: 170, y: 208 },
        { x: 230, y: 208 },
      ]),
      tool: 'highlighter',
      size: 16,
      opacity: 0.35,
    };
    const targetGeo: GeometryElement = {
      id: 'geo-1',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 2,
      vertices: [
        { id: 'v0', x: 170, y: 190 },
        { id: 'v1', x: 230, y: 215 },
      ],
      edges: [{ from: 'v0', to: 'v1' }],
      color: '#2563eb',
      strokeWidth: 2,
      bbox: { minX: 170, minY: 190, maxX: 230, maxY: 215 },
    };

    // Large hollow triangle surrounding the scribble without touching any edge/vertex -> must stay intact
    const enclosingTriangle: GeometryElement = {
      id: 'geo-tri',
      type: 'geometry',
      kind: 'polygon',
      zIndex: 1,
      vertices: [
        { id: 't0', x: 200, y: 40 },
        { id: 't1', x: 60, y: 340 },
        { id: 't2', x: 340, y: 340 },
      ],
      edges: [
        { from: 't0', to: 't1' },
        { from: 't1', to: 't2' },
        { from: 't2', to: 't0' },
      ],
      color: '#1e293b',
      strokeWidth: 2,
      bbox: { minX: 60, minY: 40, maxX: 340, maxY: 340 },
    };

    const formula: LatexElement = {
      id: 'ltx-1',
      type: 'latex',
      zIndex: 3,
      content: '$x^2+1=0$',
      x: 140,
      y: 160,
      fontSize: 20,
      color: '#111827',
      width: 140,
      height: 60,
      bbox: { minX: 140, minY: 160, maxX: 280, maxY: 220 },
    };

    const elements: BoardElement[] = [
      bgImg,
      targetStroke,
      nearbyUntouchedStroke,
      highlightHit,
      targetGeo,
      enclosingTriangle,
      formula,
    ];
    const hitIds = findScribbleEraseTargetIds(makeZigzagScribble(200, 200, 60, 36, 5), elements);
    expect(hitIds).toEqual(['str-1', 'hl-1', 'geo-1']);

    // Scribbling only inside a hollow circle without touching its perimeter must NOT delete the circle
    const hollowCircle: GeometryElement = {
      id: 'geo-circle',
      type: 'geometry',
      kind: 'ellipse',
      zIndex: 1,
      vertices: [{ id: 'c0', x: 200, y: 200, hideDot: true }],
      edges: [],
      arcs: [{ centerId: 'c0', rx: 120, ry: 120, startAngle: 0, endAngle: Math.PI * 2, rotation: 0 }],
      color: '#1e293b',
      strokeWidth: 2,
      bbox: { minX: 80, minY: 80, maxX: 320, maxY: 320 },
    };
    expect(findScribbleEraseTargetIds(makeSpiralScribble(200, 200, 30, 3), [hollowCircle])).toEqual([]);
  });
});
