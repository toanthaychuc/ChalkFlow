import { describe, expect, it } from 'vitest';
import { buildBasicShapeGeometry } from './BasicShapes';
import { getEditableGeometryHandles, moveGeometryVertex } from './GeometryEditor';

describe('GeometryEditor vertex & size adjustment', () => {
  it('exposes virtual rim handles for circle & ellipse and resizes arcs accurately', () => {
    const circle = buildBasicShapeGeometry(
      'circle',
      { x: 100, y: 100 },
      { x: 200, y: 200 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const handles = getEditableGeometryHandles(circle);
    expect(handles.some((h) => h.id === '__rim_right_c0')).toBe(true);
    expect(handles.some((h) => h.id === '__rim_top_c0')).toBe(true);

    const resizedCircle = moveGeometryVertex(circle, '__rim_right_c0', { x: 230, y: 150 });
    expect(resizedCircle.arcs?.[0].rx).toBe(80);
    expect(resizedCircle.arcs?.[0].ry).toBe(80);

    const ellipse = buildBasicShapeGeometry(
      'ellipse',
      { x: 100, y: 100 },
      { x: 240, y: 180 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const widerEllipse = moveGeometryVertex(ellipse, '__rim_right_c0', { x: 270, y: 140 });
    expect(widerEllipse.arcs?.[0].rx).toBe(100);
    expect(widerEllipse.arcs?.[0].ry).toBe(40);
  });

  it('keeps cone base arcs synchronized with rim vertices and base center', () => {
    const cone = buildBasicShapeGeometry(
      'solid-cone',
      { x: 100, y: 100 },
      { x: 300, y: 300 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const origO = cone.vertices.find((v) => v.id === 'o')!;
    const widened = moveGeometryVertex(cone, 'r', { x: origO.x + 120, y: origO.y });
    const lAfter = widened.vertices.find((v) => v.id === 'l')!;
    const rAfter = widened.vertices.find((v) => v.id === 'r')!;
    expect(rAfter.x).toBe(origO.x + 120);
    expect(lAfter.x).toBe(origO.x - 120);
    expect(widened.arcs?.[0].rx).toBe(120);

    const movedBase = moveGeometryVertex(widened, 'o', { x: origO.x + 30, y: origO.y + 40 });
    const o2 = movedBase.vertices.find((v) => v.id === 'o')!;
    const r2 = movedBase.vertices.find((v) => v.id === 'r')!;
    expect(o2.x).toBe(origO.x + 30);
    expect(o2.y).toBe(origO.y + 40);
    expect(r2.x).toBe(origO.x + 150);
    expect(r2.y).toBe(origO.y + 40);
  });

  it('keeps cylinder top & bottom caps parallel when dragging a corner rim', () => {
    const cyl = buildBasicShapeGeometry(
      'solid-cylinder',
      { x: 100, y: 100 },
      { x: 260, y: 300 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const o1 = cyl.vertices.find((v) => v.id === 'o1')!;
    const resized = moveGeometryVertex(cyl, 'tr', { x: o1.x + 95, y: 110 });
    expect(resized.arcs?.[0].rx).toBe(95);
    expect(resized.arcs?.[1].rx).toBe(95);
    expect(resized.vertices.find((v) => v.id === 'o1')?.y).toBe(110);
  });

  it('recomputes parabola curve samples smoothly when apex moves', () => {
    const para = buildBasicShapeGeometry(
      'parabola',
      { x: 100, y: 100 },
      { x: 300, y: 260 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const handles = getEditableGeometryHandles(para);
    expect(handles.map((h) => h.id)).toEqual(['p0', 'p12', 'p24']);

    const updated = moveGeometryVertex(para, 'p12', { x: 200, y: 320 });
    const apex = updated.vertices.find((v) => v.id === 'p12')!;
    const quarter = updated.vertices.find((v) => v.id === 'p6')!;
    expect(apex.y).toBeCloseTo(320, 4);
    expect(quarter.y).toBeGreaterThan(260);
  });

  it('updates infinite line extensions and right-angle marks when corner moves', () => {
    const infLine = buildBasicShapeGeometry(
      'line-infinite',
      { x: 50, y: 100 },
      { x: 150, y: 100 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const tilted = moveGeometryVertex(infLine, 'v1', { x: 150, y: 200 });
    const v0 = tilted.vertices.find((v) => v.id === 'v0')!;
    const v1 = tilted.vertices.find((v) => v.id === 'v1')!;
    const ext1 = tilted.vertices.find((v) => v.id === 'ext1')!;
    expect(ext1.x - v0.x).toBeCloseTo(ext1.y - v0.y, 1);
    expect(v1.y).toBe(200);

    const triRight = buildBasicShapeGeometry(
      'triangle-right-angle',
      { x: 100, y: 100 },
      { x: 220, y: 220 },
      '#ffffff',
      3,
      1,
      false,
      false
    );
    const m0Before = triRight.vertices.find((v) => v.id === 'm0')!;
    const movedTri = moveGeometryVertex(triRight, 'v0', { x: 130, y: 250 });
    const m0After = movedTri.vertices.find((v) => v.id === 'm0')!;
    expect(m0After.x - m0Before.x).toBeCloseTo(30, 4);
    expect(m0After.y - m0Before.y).toBeCloseTo(30, 4);
  });
});
