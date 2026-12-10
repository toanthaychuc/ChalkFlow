import { describe, expect, it } from 'vitest';
import {
  buildGeoPointRef,
  cleanupConstraintsForDeletedIds,
  find2DLineArcIntersectionMatch,
  find2DVertexMatch,
  findNearest2DArcAnchor,
  moveConstrained2DVertex,
  recomputeDependentGeometryElements,
  resolveGeoPointRef,
} from './GeoConstraints';
import { executeConstruction } from './ConstructionEngine';
import { moveGeometryVertex } from './GeometryEditor';
import type { BoardElement, GeometryElement } from '../../types/scene';

function makeCircleByCenterAndPt(
  id: string,
  cx: number,
  cy: number,
  px: number,
  py: number
): GeometryElement {
  const res = executeConstruction({
    toolId: 'circle-center-pt',
    points: [
      { x: cx, y: cy },
      { x: px, y: py },
    ],
    color: '#2563eb',
    strokeWidth: 2,
    zIndex: 1,
    showVertexDots: true,
    autoHiddenDashed: false,
    showNewPointLabels: false,
  });
  return { ...(res.elements[0] as GeometryElement), id };
}

function makeStandalonePoint(id: string, x: number, y: number, label: string): GeometryElement {
  const res = executeConstruction({
    toolId: 'point',
    points: [{ x, y }],
    color: '#2563eb',
    strokeWidth: 2,
    zIndex: 2,
    showVertexDots: true,
    autoHiddenDashed: false,
    customPointLabel: label,
  });
  return { ...(res.elements[0] as GeometryElement), id };
}

describe('GeoConstraints comprehensive parametric logic', () => {
  it('moves point-on-arc proportionally when circle radius or center changes, and slides smoothly on drag', () => {
    const circle = makeCircleByCenterAndPt('circ', 200, 200, 300, 200); // R = 100
    // Place F near top-left 135 deg on circle
    const fInitPt = { x: 200 + 100 * Math.cos((3 * Math.PI) / 4), y: 200 + 100 * Math.sin((3 * Math.PI) / 4) };
    const anchor = findNearest2DArcAnchor(fInitPt, [circle], 12);
    expect(anchor).not.toBeNull();

    const pointF: GeometryElement = {
      ...makeStandalonePoint('ptF', anchor!.point.x, anchor!.point.y, 'F'),
      constraints: [
        {
          kind: 'point-on-arc',
          vertexId: 'p0',
          targetElementId: 'circ',
          arcIndex: anchor!.arcIndex,
          theta: anchor!.theta,
        },
      ],
    };

    // Resize circle radius via rim handle from R=100 to R=150
    const resizedCircle = moveGeometryVertex(circle, '__rim_right_c0', { x: 350, y: 200 });
    expect(resizedCircle.arcs?.[0].rx).toBeCloseTo(150, 3);
    expect(resizedCircle.arcs?.[0].ry).toBeCloseTo(150, 3);
    expect(resizedCircle.vertices.find((v) => v.id === 'p0')?.x).toBeCloseTo(350, 3);

    const recomputed = recomputeDependentGeometryElements([resizedCircle, pointF]);
    const updatedF = recomputed[1] as GeometryElement;
    const distDF = Math.hypot(updatedF.vertices[0].x - 200, updatedF.vertices[0].y - 200);
    expect(distDF).toBeCloseTo(150, 1);
    expect(Math.atan2(updatedF.vertices[0].y - 200, updatedF.vertices[0].x - 200)).toBeCloseTo(
      (3 * Math.PI) / 4,
      2
    );

    // Drag F toward bottom of circle (0, +1) -> slides on circle R=150
    const draggedF = moveConstrained2DVertex(
      updatedF,
      'p0',
      { x: 200, y: 400 },
      [resizedCircle, updatedF]
    );
    expect(draggedF).not.toBeNull();
    expect(draggedF!.vertices[0].x).toBeCloseTo(200, 1);
    expect(draggedF!.vertices[0].y).toBeCloseTo(350, 1);
  });

  it('tracks line-arc-intersection points dynamically when line or circle changes', () => {
    const circle = makeCircleByCenterAndPt('circ', 200, 200, 300, 200); // R=100
    const segRes = executeConstruction({
      toolId: 'segment-2pt',
      points: [
        { x: 50, y: 200 },
        { x: 350, y: 200 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: false,
    });
    const seg = { ...(segRes.elements[0] as GeometryElement), id: 'seg' };

    const hitMatch = find2DLineArcIntersectionMatch({ x: 300, y: 200 }, [circle, seg], 8);
    expect(hitMatch).not.toBeNull();
    expect(hitMatch!.point.x).toBeCloseTo(300, 2);

    const interPt: GeometryElement = {
      ...makeStandalonePoint('inter', hitMatch!.point.x, hitMatch!.point.y, 'K'),
      constraints: [
        {
          kind: 'line-arc-intersection',
          vertexId: 'p0',
          lineA: hitMatch!.lineA,
          lineB: hitMatch!.lineB,
          arcElementId: hitMatch!.arcElementId,
          arcIndex: hitMatch!.arcIndex,
          branch: hitMatch!.branch,
        },
      ],
    };

    const grown = moveGeometryVertex(circle, '__rim_right_c0', { x: 340, y: 200 });
    const next = recomputeDependentGeometryElements([grown, seg, interPt]);
    const movedInter = next[2] as GeometryElement;
    expect(movedInter.vertices[0].x).toBeCloseTo(340, 2);
    expect(movedInter.vertices[0].y).toBeCloseTo(200, 2);
  });

  it('prefers unconstrained base vertices in find2DVertexMatch and supports multi-hop reconstruct + cleanup', () => {
    const ptA = makeStandalonePoint('ptA', 100, 100, 'A');
    const ptB = makeStandalonePoint('ptB', 300, 100, 'B');
    const tri: GeometryElement = {
      id: 'tri',
      type: 'geometry',
      kind: 'polygon',
      vertices: [
        { id: 'v0', x: 100, y: 100 },
        { id: 'v1', x: 300, y: 100 },
        { id: 'v2', x: 200, y: 260 },
      ],
      edges: [
        { from: 'v0', to: 'v1' },
        { from: 'v1', to: 'v2' },
        { from: 'v2', to: 'v0' },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      bbox: { minX: 100, minY: 100, maxX: 300, maxY: 260 },
    };

    const match = find2DVertexMatch({ x: 100, y: 100 }, [tri, ptA], 8);
    expect(match?.elementId).toBe('ptA');

    // Reflect v2 across A-B axis via reconstruct + edge-t ref
    const refP = buildGeoPointRef({ x: 200, y: 260 }, [tri]);
    const refA = buildGeoPointRef({ x: 100, y: 100 }, [tri]);
    const refB = buildGeoPointRef({ x: 300, y: 100 }, [tri]);
    expect(refP.kind).toBe('vertex');

    const reflRes = executeConstruction({
      toolId: 'reflect-axis',
      points: [
        resolveGeoPointRef(refP, new Map<string, BoardElement>([['tri', tri]]))!,
        { x: 100, y: 100 },
        { x: 300, y: 100 },
      ],
      color: '#2563eb',
      strokeWidth: 2,
      zIndex: 3,
      showVertexDots: true,
      autoHiddenDashed: false,
      showNewPointLabels: false,
    });
    const refl: GeometryElement = {
      ...(reflRes.elements[0] as GeometryElement),
      id: 'refl',
      constraints: [
        {
          kind: 'reconstruct',
          toolId: 'reflect-axis',
          inputRefs: [refP, refA, refB],
          lastInputs: [
            { x: 200, y: 260 },
            { x: 100, y: 100 },
            { x: 300, y: 100 },
          ],
        },
      ],
    };

    // Move v2 down -> reflected image moves up symmetrically across y=100
    const movedTri = moveGeometryVertex(tri, 'v2', { x: 200, y: 300 });
    const after = recomputeDependentGeometryElements([ptA, ptB, movedTri, refl]);
    const updatedRefl = after[3] as GeometryElement;
    const pp = updatedRefl.vertices.find((v) => v.id === 'pp');
    expect(pp?.y).toBeCloseTo(-100, 1);

    // Deleting element converts deleted ref in reconstruct to fixed rather than dropping unrelated deps
    const cleaned = cleanupConstraintsForDeletedIds(updatedRefl.constraints, new Set(['ptB']), after);
    expect(cleaned).toBeDefined();
    expect(cleaned![0].kind).toBe('reconstruct');
  });
});
