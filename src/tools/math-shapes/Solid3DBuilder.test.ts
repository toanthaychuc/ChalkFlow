import { describe, expect, it } from 'vitest';
import { translateElement } from '../../core/selection/LassoEngine';
import { buildProjectedSolid3D, SOLID_3D_OPTIONS } from './Solid3DBuilder';
import {
  attachEdgeToSolid3D,
  attachFaceToSolid3D,
  attachLineToSolid3D,
  attachPointToSolid3D,
  buildProjectedSpaceModel,
  clearSolid3DAttachments,
  dragSolid3DAttachedPoint,
  hitTestSolid3DTarget,
  removeLastSolid3DAttachment,
  reprojectSolid3DElement,
  SPACE_MODELS_BY_ID,
  SPACE_PARALLEL_CATEGORIES,
  SPACE_PERPENDICULAR_CATEGORIES,
} from './SpaceModelsCatalog';

describe('Solid3DBuilder', () => {
  it('builds projected 3D solids with automatic dashed hidden edges and labels', () => {
    for (const opt of SOLID_3D_OPTIONS) {
      const geo = buildProjectedSolid3D({
        kind: opt.id,
        cx: 200,
        cy: 200,
        scale: 100,
        yaw: 0.55,
        pitch: 0.32,
        color: '#f8fafc',
        strokeWidth: 2.5,
        zIndex: 1,
        showLabels: true,
        autoHiddenDashed: true,
      });
      expect(geo.vertices.length).toBeGreaterThan(2);
      expect(geo.edges.length + (geo.arcs?.length ?? 0)).toBeGreaterThan(2);
      expect(geo.bbox.maxX).toBeGreaterThan(geo.bbox.minX);
      expect(geo.bbox.maxY).toBeGreaterThan(geo.bbox.minY);
    }
  });

  it('imports all 147 AppQuanlyHS parallel & perpendicular 3D models and supports live 3D rotation', () => {
    expect(SPACE_PARALLEL_CATEGORIES.length).toBe(5);
    expect(SPACE_PERPENDICULAR_CATEGORIES.length).toBe(5);
    const allIds = Object.keys(SPACE_MODELS_BY_ID);
    expect(allIds.length).toBe(147);

    // Every model projects cleanly without NaN
    for (const id of allIds) {
      const geo = buildProjectedSpaceModel({
        modelId: id,
        cx: 150,
        cy: 180,
        scale: 52,
        yaw: -0.48,
        pitch: 0.34,
        color: '#1e293b',
        strokeWidth: 2.4,
        zIndex: 1,
        showLabels: true,
        autoHiddenDashed: true,
      });
      expect(geo.solid3d?.modelId).toBe(id);
      expect(geo.vertices.every((v) => Number.isFinite(v.x) && Number.isFinite(v.y))).toBe(true);
      expect(geo.edges.length).toBeGreaterThanOrEqual(6);
    }

    // Perpendicular model builds red right-angle markers and rotates in 3D smoothly
    const perpSq = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 300,
      cy: 300,
      scale: 70,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });
    expect(perpSq.edges.some((e) => e.color === '#ef4444')).toBe(true);
    const initialSx = perpSq.vertices.find((v) => v.id === 'S')!.x;

    const rotated = reprojectSolid3DElement(perpSq, { yaw: 0.85, pitch: -0.25, swapLabels: true });
    expect(rotated.solid3d?.yaw).toBe(0.85);
    expect(rotated.solid3d?.pitch).toBe(-0.25);
    expect(rotated.vertices.find((v) => v.id === 'S')!.x).not.toBeCloseTo(initialSx, 2);
    expect(rotated.vertices.find((v) => v.id === 'B')?.label).toBe('D');
    expect(rotated.vertices.find((v) => v.id === 'D')?.label).toBe('B');

    const moved = translateElement(rotated, 45, -20);
    expect(moved.type === 'geometry' && moved.solid3d?.cx).toBe(345);
    expect(moved.type === 'geometry' && moved.solid3d?.cy).toBe(280);
  });

  it('keeps attached midpoints, centroids, edges, and cross-section faces locked to 3D rotation with auto hidden-dashed updates', () => {
    const base = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 350,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });

    const vA = base.vertices.find((v) => v.id === 'A')!;
    const vD = base.vertices.find((v) => v.id === 'D')!;
    const midHit = hitTestSolid3DTarget(base, { x: (vA.x + vD.x) / 2, y: (vA.y + vD.y) / 2 }, 15);
    expect(midHit?.kind).toBe('edge');
    if (midHit?.kind === 'edge') {
      expect(midHit.t).toBe(0.5);
    }

    // 1/3 and 2/3 snap right away; 1/4 and 3/4 only snap once midpoint M is attached
    const targetThird = { x: vA.x + (vD.x - vA.x) / 3, y: vA.y + (vD.y - vA.y) / 3 };
    const hitThird = hitTestSolid3DTarget(base, targetThird, 15);
    expect(hitThird?.kind).toBe('edge');
    if (hitThird?.kind === 'edge') {
      expect(hitThird.point.x).toBeCloseTo(targetThird.x, 1);
      expect(hitThird.snappedLabel ?? '').toMatch(/1\/3|2\/3/);
    }
    const targetQuarter = { x: vA.x + (vD.x - vA.x) * 0.25, y: vA.y + (vD.y - vA.y) * 0.25 };
    const hitQuarterBefore = hitTestSolid3DTarget(base, targetQuarter, 15);
    expect(hitQuarterBefore?.kind === 'edge' ? hitQuarterBefore.snappedLabel : null).toBeNull();

    let withAll = attachPointToSolid3D(base, {
      id: 'ptM',
      label: 'M',
      kind: 'edge-ratio',
      a: 'A',
      b: 'D',
      t: 0.5,
      color: '#dc2626',
    });
    const hitQuarterAfter = hitTestSolid3DTarget(withAll, targetQuarter, 15);
    expect(hitQuarterAfter?.kind).toBe('edge');
    if (hitQuarterAfter?.kind === 'edge') {
      expect(hitQuarterAfter.point.x).toBeCloseTo(targetQuarter.x, 1);
      expect(hitQuarterAfter.snappedLabel ?? '').toMatch(/1\/4|3\/4/);
    }
    withAll = attachPointToSolid3D(withAll, {
      id: 'ptG',
      label: 'G',
      kind: 'centroid',
      vertexIds: ['S', 'B', 'D'],
      color: '#16a34a',
    });
    withAll = attachEdgeToSolid3D(withAll, {
      id: 'edgeSM',
      from: 'S',
      to: 'ptM',
      color: '#dc2626',
      dashMode: 'auto',
    });
    withAll = attachFaceToSolid3D(
      withAll,
      { id: 'faceMBD', vertexIds: ['ptM', 'B', 'D'], fillColor: '#dc2626' },
      '#dc2626',
      'auto'
    );

    expect(withAll.filledRegions).toHaveLength(1);

    // Rotate 3D solid substantially and assert attached M remains midpoint of AD & G stays centroid of SBD
    const orbited = reprojectSolid3DElement(withAll, { yaw: 1.9, pitch: 0.45 });
    const oS = orbited.vertices.find((v) => v.id === 'S')!;
    const oA = orbited.vertices.find((v) => v.id === 'A')!;
    const oB = orbited.vertices.find((v) => v.id === 'B')!;
    const oD = orbited.vertices.find((v) => v.id === 'D')!;
    const oM = orbited.vertices.find((v) => v.id === 'ptM')!;
    const oG = orbited.vertices.find((v) => v.id === 'ptG')!;

    expect(oM.x).toBeCloseTo((oA.x + oD.x) / 2, 1);
    expect(oM.y).toBeCloseTo((oA.y + oD.y) / 2, 1);
    expect(oG.x).toBeCloseTo((oS.x + oB.x + oD.x) / 3, 1);
    expect(oG.y).toBeCloseTo((oS.y + oB.y + oD.y) / 3, 1);
    expect(orbited.filledRegions?.[0].vertexIds).toEqual(['ptM', 'B', 'D']);

    // Attached vertex M should now be directly hit-tested as a vertex
    const hitM = hitTestSolid3DTarget(orbited, { x: oM.x, y: oM.y }, 10);
    expect(hitM?.kind).toBe('vertex');
    if (hitM?.kind === 'vertex') {
      expect(hitM.vertexId).toBe('ptM');
      expect(hitM.label).toBe('M');
    }

    // Undo removes latest face, then clear removes all attachments cleanly
    const afterUndo = removeLastSolid3DAttachment(orbited);
    expect(afterUndo.solid3d?.attachedFaces ?? []).toHaveLength(0);
    const cleared = clearSolid3DAttachments(afterUndo);
    expect(cleared.solid3d?.attachedPoints ?? []).toHaveLength(0);
    expect(cleared.solid3d?.attachedEdges ?? []).toHaveLength(0);
  });

  it('keeps 3D parallel and perpendicular lines synced across 3D orbit rotation', () => {
    const base = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 350,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });

    let withLines = attachLineToSolid3D(base, {
      id: 'par1',
      kind: 'parallel',
      throughId: 'S',
      lineA: 'B',
      lineB: 'D',
      color: '#2563eb',
      dashMode: 'solid',
    });
    withLines = attachLineToSolid3D(withLines, {
      id: 'perp1',
      kind: 'perp',
      throughId: 'S',
      lineA: 'C',
      lineB: 'D',
      extend: true,
      color: '#dc2626',
      dashMode: 'auto',
    });

    const rotated = reprojectSolid3DElement(withLines, { yaw: 1.4, pitch: 0.55 });
    const rS = rotated.vertices.find((v) => v.id === 'S')!;
    const rB = rotated.vertices.find((v) => v.id === 'B')!;
    const rD = rotated.vertices.find((v) => v.id === 'D')!;
    const p0 = rotated.vertices.find((v) => v.id === '__line_par1_0')!;
    const p1 = rotated.vertices.find((v) => v.id === '__line_par1_1')!;

    // Projected parallel line remains collinear with BD & midpoint is S
    expect((p0.x + p1.x) / 2).toBeCloseTo(rS.x, 1);
    expect((p0.y + p1.y) / 2).toBeCloseTo(rS.y, 1);
    const crossParallel =
      (p1.x - p0.x) * (rD.y - rB.y) - (p1.y - p0.y) * (rD.x - rB.x);
    expect(Math.abs(crossParallel)).toBeLessThan(1e-3);

    // Perpendicular line & its 3D right-angle mark vertices rotate cleanly
    expect(rotated.vertices.find((v) => v.id === '__line_perp1_0')).toBeDefined();
    expect(rotated.vertices.find((v) => v.id === '__lra_1_2')).toBeDefined();
  });

  it('tracks points attached onto 3D parallel lines, 3D line-plane intersections, and sliding edge points', () => {
    const base = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 350,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });

    const withPar = attachLineToSolid3D(base, {
      id: 'parLine',
      kind: 'parallel',
      throughId: 'S',
      lineA: 'A',
      lineB: 'D',
      color: '#2563eb',
      dashMode: 'solid',
    });

    const l0 = withPar.vertices.find((v) => v.id === '__line_parLine_0')!;
    const l1 = withPar.vertices.find((v) => v.id === '__line_parLine_1')!;
    const sampleOnLine = { x: l0.x + (l1.x - l0.x) * 0.72, y: l0.y + (l1.y - l0.y) * 0.72 };
    const hitLine = hitTestSolid3DTarget(withPar, sampleOnLine, 14);
    expect(hitLine?.kind).toBe('edge');
    if (hitLine?.kind === 'edge') {
      expect(hitLine.fromId).toBe('__line_parLine_0');
      expect(hitLine.toId).toBe('__line_parLine_1');
    }

    let withDeps = attachPointToSolid3D(withPar, {
      id: 'ptI',
      label: 'I',
      kind: 'edge-ratio',
      a: '__line_parLine_0',
      b: '__line_parLine_1',
      t: 0.72,
      color: '#dc2626',
    });
    withDeps = attachPointToSolid3D(withDeps, {
      id: 'ptJ',
      label: 'J',
      kind: 'line-plane',
      p: 'B',
      q: 'ptI',
      a: 'S',
      b: 'A',
      c: 'D',
      color: '#16a34a',
    });

    // Orbit 3D solid: I remains strictly on the parallel line at t=0.72, and J tracks true 3D intersection!
    const rotated = reprojectSolid3DElement(withDeps, { yaw: 1.15, pitch: 0.4 });
    const rl0 = rotated.vertices.find((v) => v.id === '__line_parLine_0')!;
    const rl1 = rotated.vertices.find((v) => v.id === '__line_parLine_1')!;
    const rI = rotated.vertices.find((v) => v.id === 'ptI')!;
    const rJ = rotated.vertices.find((v) => v.id === 'ptJ')!;
    expect(rI.x).toBeCloseTo(rl0.x + (rl1.x - rl0.x) * 0.72, 1);
    expect(rI.y).toBeCloseTo(rl0.y + (rl1.y - rl0.y) * 0.72, 1);

    // Dragging ptI along the parallel line updates both ptI and dependent intersection ptJ
    const dragged = dragSolid3DAttachedPoint(rotated, 'ptI', {
      x: rl0.x + (rl1.x - rl0.x) * 0.25,
      y: rl0.y + (rl1.y - rl0.y) * 0.25,
    });
    expect(dragged).not.toBeNull();
    const dJ = dragged!.vertices.find((v) => v.id === 'ptJ')!;
    expect(Math.hypot(dJ.x - rJ.x, dJ.y - rJ.y)).toBeGreaterThan(2);
  });

  it('auto-detects hidden/occluded segments (dashed) vs exterior visible segments (solid) for 3D parallel and perpendicular lines and updates on rotation', () => {
    const base = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 400,
      cy: 300,
      scale: 90,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });

    // 1. Parallel line through back vertex A parallel to CD: passes behind front face SCD/SBC, extending outside silhouette
    const withPar = attachLineToSolid3D(base, {
      id: 'parBack',
      kind: 'parallel',
      throughId: 'A',
      lineA: 'C',
      lineB: 'D',
      color: '#2563eb',
      dashMode: 'auto',
    });
    const parEdges = withPar.edges.filter(
      (e) => e.from.startsWith('__line_parBack_') && e.to.startsWith('__line_parBack_')
    );
    expect(parEdges.length).toBeGreaterThanOrEqual(2);
    expect(parEdges.some((e) => e.dashed)).toBe(true);
    expect(parEdges.some((e) => !e.dashed)).toBe(true);

    // 2. Perpendicular line through A perpendicular to SC (extend: true): interior portion behind SCD is dashed while outside extensions are solid
    const withPerp = attachLineToSolid3D(withPar, {
      id: 'perpAN',
      kind: 'perp',
      throughId: 'A',
      lineA: 'S',
      lineB: 'C',
      extend: true,
      color: '#2563eb',
      dashMode: 'auto',
    });
    const perpEdges = withPerp.edges.filter(
      (e) => e.from.startsWith('__line_perpAN_') && e.to.startsWith('__line_perpAN_')
    );
    expect(perpEdges.some((e) => e.dashed)).toBe(true);
    expect(perpEdges.some((e) => !e.dashed)).toBe(true);

    // Hitting anywhere on a split line sub-segment (away from vertex A at t=0.5) still canonicalizes to __line_<id>_0 -> __line_<id>_1
    const vPar0 = withPerp.vertices.find((v) => v.id === '__line_parBack_0')!;
    const vPar1 = withPerp.vertices.find((v) => v.id === '__line_parBack_1')!;
    const sampleOnPar = {
      x: vPar0.x + (vPar1.x - vPar0.x) * 0.72,
      y: vPar0.y + (vPar1.y - vPar0.y) * 0.72,
    };
    const hitPar = hitTestSolid3DTarget(withPerp, sampleOnPar, 14);
    expect(hitPar?.kind).toBe('edge');
    if (hitPar?.kind === 'edge') {
      expect(hitPar.fromId).toBe('__line_parBack_0');
      expect(hitPar.toId).toBe('__line_parBack_1');
    }

    // 3. Rotate 3D solid ~180 deg in yaw so A swings to the front -> parallel line through A along CD lies in front and becomes solid
    const rotated = reprojectSolid3DElement(withPerp, { yaw: 2.6, pitch: 0.34 });
    const parEdgesRot = rotated.edges.filter(
      (e) => e.from.startsWith('__line_parBack_') && e.to.startsWith('__line_parBack_')
    );
    expect(parEdgesRot.every((e) => !e.dashed)).toBe(true);
  });
});
