import { describe, expect, it } from 'vitest';
import {
  ALL_DRAWABLE_SHAPES,
  BASIC_SHAPES_GRID,
  buildBasicShapeGeometry,
  GEOMETRY_LINES,
  GEOMETRY_PLANE_SHAPES,
  GEOMETRY_SOLID_SHAPES,
  GEOMETRY_VARIATION_FRAMES,
} from './BasicShapes';

describe('BasicShapes', () => {
  it('defines the 7x3 (21 item) basic shapes palette', () => {
    expect(BASIC_SHAPES_GRID.length).toBe(21);
  });

  it('builds dash-dot, double-arrow, and circle-start lines accurately', () => {
    const dashDot = buildBasicShapeGeometry(
      'line-dashdot',
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      '#38bdf8',
      3,
      1
    );
    expect(dashDot.edges[0].dashPattern).toBe('dash-dot');

    const dblArrow = buildBasicShapeGeometry(
      'arrow-double',
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      '#fff',
      3,
      1
    );
    expect(dblArrow.edges[0].arrowStart).toBe(true);
    expect(dblArrow.edges[0].arrowEnd).toBe(true);

    const circleStart = buildBasicShapeGeometry(
      'line-circle-start',
      { x: 10, y: 10 },
      { x: 90, y: 10 },
      '#fff',
      3,
      1
    );
    expect(circleStart.edges[0].circleStart).toBe(true);
  });

  it('builds polygons, circles, pills, and stars without fill', () => {
    for (const item of BASIC_SHAPES_GRID) {
      if (item.id === 'text') continue;
      const geo = buildBasicShapeGeometry(
        item.id,
        { x: 100, y: 100 },
        { x: 220, y: 180 },
        '#fde047',
        3,
        1
      );
      expect(geo.bbox.maxX).toBeGreaterThan(geo.bbox.minX);
      expect(geo.fillColor).toBeUndefined();
    }
  });

  it('builds all coordinate axes, BBT frames, plane shapes, and 3D solids cleanly', () => {
    expect(GEOMETRY_LINES.length).toBe(3);
    expect(GEOMETRY_VARIATION_FRAMES.length).toBe(4);
    expect(GEOMETRY_PLANE_SHAPES.length).toBe(19);
    expect(GEOMETRY_SOLID_SHAPES.length).toBe(22);

    for (const item of ALL_DRAWABLE_SHAPES) {
      const geo = buildBasicShapeGeometry(
        item.id,
        { x: 50, y: 50 },
        { x: 230, y: 210 },
        '#f8fafc',
        3,
        1,
        false,
        false,
        {
          showVertexDots: true,
          autoHiddenDashed: true,
          regularSides: 6,
          autoLabelStartIndex: 0,
        }
      );
      expect(geo.bbox.maxX).toBeGreaterThan(geo.bbox.minX);
      if (
        item.id === 'axis-oxy' ||
        item.id === 'trig-circle' ||
        item.id === 'bbt-2rows' ||
        item.id === 'bbt-2rows-open' ||
        item.id === 'bbt-3rows' ||
        item.id === 'bbt-3rows-open'
      ) {
        expect(geo.vertices.map((v) => v.label).filter(Boolean)).toEqual([]);
        expect(geo.showVertexDots).toBe(false);
        if (item.id === 'trig-circle') {
          expect(geo.edges.length).toBe(2);
          expect(geo.edges.every((e) => e.arrowEnd)).toBe(true);
          expect(geo.arcs?.length).toBe(1);
          expect(geo.arcs?.[0].rx).toBeCloseTo(geo.arcs?.[0].ry ?? 0, 5);
        }
        if (item.id === 'bbt-2rows') expect(geo.edges.length).toBe(6);
        if (item.id === 'bbt-2rows-open') expect(geo.edges.length).toBe(2);
        if (item.id === 'bbt-3rows') expect(geo.edges.length).toBe(7);
        if (item.id === 'bbt-3rows-open') expect(geo.edges.length).toBe(3);
      } else if (item.id === 'axis-oxyz') {
        expect(geo.vertices.map((v) => v.label).filter(Boolean)).toEqual([]);
        expect(geo.showVertexDots).toBe(false);
        const wideOxyz = buildBasicShapeGeometry('axis-oxyz', { x: 0, y: 0 }, { x: 360, y: 180 }, '#f8fafc', 3, 1);
        const vO = wideOxyz.vertices.find((v) => v.id === 'o')!;
        const vX = wideOxyz.vertices.find((v) => v.id === 'xEnd')!;
        const vY = wideOxyz.vertices.find((v) => v.id === 'yEnd')!;
        const dxX = vX.x - vO.x;
        const dyX = vX.y - vO.y;
        const dxY = vY.x - vO.x;
        const dyY = vY.y - vO.y;
        const cosAngle = (dxX * dxY + dyX * dyY) / (Math.hypot(dxX, dyX) * Math.hypot(dxY, dyY));
        expect(cosAngle).toBeCloseTo(-Math.SQRT1_2, 6);
      } else {
        expect(geo.showVertexDots).toBe(true);
        expect(geo.vertices.some((v) => v.label === 'A')).toBe(true);
      }
    }
  });
});
