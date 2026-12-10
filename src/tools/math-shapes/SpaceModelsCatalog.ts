import type {
  GeometryEdge,
  GeometryElement,
  GeometryVertex,
  Point,
  Solid3DEdgeDef,
  Solid3DFaceDef,
  Solid3DLineDef,
  Solid3DMetadata,
  Solid3DPointDef,
} from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';
import {
  SPACE_MODELS_BY_ID,
  SPACE_PARALLEL_CATEGORIES,
  SPACE_PERPENDICULAR_CATEGORIES,
  type SpaceModelCategory,
  type SpaceModelDef,
  type SpaceModelItem,
} from './SpaceModelsCatalogData';

export {
  SPACE_MODELS_BY_ID,
  SPACE_PARALLEL_CATEGORIES,
  SPACE_PERPENDICULAR_CATEGORIES,
  type SpaceModelCategory,
  type SpaceModelDef,
  type SpaceModelItem,
};

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rotateYUp(v: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  // Rotate around Y axis (azimuth yaw)
  const x1 = v.x * cy + v.z * sy;
  const z1 = -v.x * sy + v.z * cy;
  const y1 = v.y;

  // Rotate around X axis (elevation pitch)
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  return { x: x1, y: y2, z: z2 };
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

interface RotatedFacePlane {
  keys: string[];
  visible: boolean;
  rotN: Vec3;
  rotPts: Vec3[];
}

function pointIn2DPoly(px: number, py: number, poly: Vec3[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isPointOccludedByVisibleFaces(
  pt: Vec3,
  faces: RotatedFacePlane[],
  depthEps = 0.015
): boolean {
  for (const f of faces) {
    if (!f.visible || f.rotN.z <= 0.02 || f.rotPts.length < 3) continue;
    if (!pointIn2DPoly(pt.x, pt.y, f.rotPts)) continue;
    const p0 = f.rotPts[0];
    const zFace =
      p0.z - (f.rotN.x * (pt.x - p0.x) + f.rotN.y * (pt.y - p0.y)) / f.rotN.z;
    if (pt.z < zFace - depthEps) return true;
  }
  return false;
}

function splitSegmentByVisibleFaces(
  r1: Vec3,
  r2: Vec3,
  faces: RotatedFacePlane[]
): { t0: number; t1: number; dashed: boolean }[] {
  const splitTs: number[] = [0, 1];
  const dx = r2.x - r1.x;
  const dy = r2.y - r1.y;
  const dz = r2.z - r1.z;

  for (const f of faces) {
    if (!f.visible || f.rotN.z <= 0.02 || f.rotPts.length < 3) continue;
    // 1. 2D intersections with every face polygon edge
    for (let i = 0; i < f.rotPts.length; i++) {
      const a = f.rotPts[i];
      const b = f.rotPts[(i + 1) % f.rotPts.length];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const denom = dx * ey - dy * ex;
      if (Math.abs(denom) < 1e-7) continue;
      const rx = a.x - r1.x;
      const ry = a.y - r1.y;
      const t = (rx * ey - ry * ex) / denom;
      const u = (rx * dy - ry * dx) / denom;
      if (t > 1e-4 && t < 1 - 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
        splitTs.push(t);
      }
    }
    // 2. 3D intersection with face plane (handles lines piercing directly into front faces)
    const p0 = f.rotPts[0];
    const denomPlane = f.rotN.x * dx + f.rotN.y * dy + f.rotN.z * dz;
    if (Math.abs(denomPlane) > 1e-6) {
      const numPlane =
        f.rotN.x * (p0.x - r1.x) + f.rotN.y * (p0.y - r1.y) + f.rotN.z * (p0.z - r1.z);
      const tPlane = numPlane / denomPlane;
      if (tPlane > 1e-4 && tPlane < 1 - 1e-4) {
        splitTs.push(tPlane);
      }
    }
  }

  splitTs.sort((a, b) => a - b);
  const uniq: number[] = [splitTs[0]];
  for (let i = 1; i < splitTs.length; i++) {
    if (splitTs[i] - uniq[uniq.length - 1] > 1e-3) {
      uniq.push(splitTs[i]);
    }
  }
  if (uniq[uniq.length - 1] < 1 - 1e-3) {
    uniq.push(1);
  } else {
    uniq[uniq.length - 1] = 1;
  }

  const rawSegs: { t0: number; t1: number; dashed: boolean }[] = [];
  for (let i = 0; i < uniq.length - 1; i++) {
    const t0 = uniq[i];
    const t1 = uniq[i + 1];
    const tm = (t0 + t1) * 0.5;
    const mid: Vec3 = {
      x: r1.x + dx * tm,
      y: r1.y + dy * tm,
      z: r1.z + dz * tm,
    };
    const dashed = isPointOccludedByVisibleFaces(mid, faces);
    if (rawSegs.length > 0 && rawSegs[rawSegs.length - 1].dashed === dashed) {
      rawSegs[rawSegs.length - 1].t1 = t1;
    } else {
      rawSegs.push({ t0, t1, dashed });
    }
  }
  return rawSegs.length > 0 ? rawSegs : [{ t0: 0, t1: 1, dashed: false }];
}

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z);
  return l > 1e-6 ? { x: v.x / l, y: v.y / l, z: v.z / l } : { x: 0, y: 0, z: 0 };
}

/**
 * Determine which two vertex names get swapped when user clicks "Đổi B ↔ D" (matching AppQuanlyHS).
 */
export function getSwapPairForModel(modelId: string): [string, string] | null {
  if (modelId.startsWith('tetra')) {
    return ['C', 'D'];
  }
  if (
    modelId.startsWith('tri') ||
    (modelId.startsWith('prism_') && modelId.includes('_tri')) ||
    modelId.includes('_t_')
  ) {
    return ['B', 'C'];
  }
  return ['B', 'D'];
}

function mapDisplayLabel(key: string, modelId: string, swapLabels: boolean): string {
  if (!swapLabels) return key;
  const pair = getSwapPairForModel(modelId);
  if (!pair) return key;
  const [a, b] = pair;
  if (key === a) return b;
  if (key === b) return a;
  if (key === `${a}'`) return `${b}'`;
  if (key === `${b}'`) return `${a}'`;
  return key;
}

/**
 * Project a 3D model from AppQuanlyHS catalog into a ChalkFlow GeometryElement
 * with automatic back-face dashed lines, 3D right-angle marks, and `solid3d` metadata
 * so it remains 3D-rotatable on the whiteboard.
 */
export function buildProjectedSpaceModel(params: {
  modelId: string;
  cx: number;
  cy: number;
  scale?: number;
  yaw?: number;
  pitch?: number;
  color: string;
  strokeWidth: number;
  zIndex: number;
  showLabels?: boolean;
  autoHiddenDashed?: boolean;
  swapLabels?: boolean;
  attachedPoints?: Solid3DPointDef[];
  attachedEdges?: Solid3DEdgeDef[];
  attachedFaces?: Solid3DFaceDef[];
  attachedLines?: Solid3DLineDef[];
  existingId?: string;
}): GeometryElement {
  const model =
    SPACE_MODELS_BY_ID[params.modelId] ?? SPACE_MODELS_BY_ID.quad_parallelogram;
  const scale = params.scale ?? 56;
  const yaw = params.yaw ?? -0.48;
  const pitch = params.pitch ?? 0.34;
  const showLabels = params.showLabels ?? true;
  const autoHiddenDashed = params.autoHiddenDashed ?? true;
  const swapLabels = params.swapLabels ?? false;
  const attachedPoints = params.attachedPoints ? [...params.attachedPoints] : [];
  const attachedEdges = params.attachedEdges ? [...params.attachedEdges] : [];
  const attachedFaces = params.attachedFaces ? [...params.attachedFaces] : [];
  const attachedLines = params.attachedLines ? [...params.attachedLines] : [];

  const entries = Object.entries(model.vertices);
  const center: Vec3 = entries.reduce(
    (acc, [, [x, y, z]]) => ({
      x: acc.x + x / entries.length,
      y: acc.y + y / entries.length,
      z: acc.z + z / entries.length,
    }),
    { x: 0, y: 0, z: 0 }
  );

  // Center around centroid in 3D so orbit rotation feels natural
  const centered3D: Record<string, Vec3> = {};
  const rotated3D: Record<string, Vec3> = {};
  for (const [k, [x, y, z]] of entries) {
    const c = { x: x - center.x, y: y - center.y, z: z - center.z };
    centered3D[k] = c;
    rotated3D[k] = rotateYUp(c, yaw, pitch);
  }

  // Face outward visibility in view space (camera sits on +Z looking at origin)
  const faceData: RotatedFacePlane[] = model.faces.map((faceKeys) => {
    const pts = faceKeys.map((k) => centered3D[k]).filter(Boolean);
    const rotPts = faceKeys.map((k) => rotated3D[k]).filter(Boolean);
    if (pts.length < 3) {
      return { keys: faceKeys, visible: true, rotN: { x: 0, y: 0, z: 1 }, rotPts };
    }
    const e1 = sub3(pts[1], pts[0]);
    const e2 = sub3(pts[2], pts[0]);
    let n = norm3(cross3(e1, e2));
    const faceCentroid = pts.reduce(
      (acc, p) => ({
        x: acc.x + p.x / pts.length,
        y: acc.y + p.y / pts.length,
        z: acc.z + p.z / pts.length,
      }),
      { x: 0, y: 0, z: 0 }
    );
    if (dot3(n, faceCentroid) < 0) {
      n = scale3(n, -1);
    }
    const rotN = rotateYUp(n, yaw, pitch);
    return { keys: faceKeys, visible: rotN.z > -0.01, rotN, rotPts };
  });

  const labelSet = new Set(model.labels);
  const vertices: GeometryVertex[] = entries.map(([key]) => {
    const r = rotated3D[key];
    // Canvas 2D Y points down, whereas model 3D Y points up
    const sx = params.cx + r.x * scale;
    const sy = params.cy - r.y * scale;
    const isTop = r.y > 0.15;
    const disp = showLabels && labelSet.has(key) ? mapDisplayLabel(key, model.id, swapLabels) : undefined;
    return {
      id: key,
      x: sx,
      y: sy,
      label: disp,
      labelOffset: disp
        ? {
            dx: r.x < -0.25 ? -13 : r.x > 0.25 ? 12 : 0,
            dy: isTop ? -14 : 16,
          }
        : undefined,
    };
  });

  const edges: GeometryEdge[] = model.edges.map(([u, v]) => {
    const adj = faceData.filter((fd) => fd.keys.includes(u) && fd.keys.includes(v));
    const isVisible = !autoHiddenDashed || adj.some((fd) => fd.visible);
    return {
      from: u,
      to: v,
      dashed: autoHiddenDashed && !isVisible,
    };
  });

  // Track which base faces contain each 3D point so attached edges auto-toggle hidden dashed lines
  const pointFaces = new Map<string, Set<number>>();
  faceData.forEach((fd, fi) => {
    for (const k of fd.keys) {
      let set = pointFaces.get(k);
      if (!set) {
        set = new Set<number>();
        pointFaces.set(k, set);
      }
      set.add(fi);
    }
  });

  // Resolve user-attached points (edge-ratio, centroid, line-plane, line-line) AND attached 3D lines topologically
  // so points placed on attached parallel/perp lines and intersections referencing them stay locked in true 3D!
  const pendingPoints = [...attachedPoints];
  const pendingLines = attachedLines.map((lineDef, idx) => ({ lineDef, idx }));
  const maxPasses = pendingPoints.length + pendingLines.length + 2;

  for (let pass = 0; pass < maxPasses && (pendingPoints.length > 0 || pendingLines.length > 0); pass++) {
    let progressed = false;

    for (let i = pendingPoints.length - 1; i >= 0; i--) {
      const ptDef = pendingPoints[i];
      let p3: Vec3 | null = null;
      const sharedFaces = new Set<number>();

      if (ptDef.kind === 'edge-ratio') {
        const va = centered3D[ptDef.a];
        const vb = centered3D[ptDef.b];
        if (va && vb) {
          const allowExtend = ptDef.a.startsWith('__line_') || ptDef.b.startsWith('__line_');
          const t = allowExtend ? Math.max(-0.5, Math.min(1.5, ptDef.t)) : Math.max(0, Math.min(1, ptDef.t));
          p3 = {
            x: va.x + (vb.x - va.x) * t,
            y: va.y + (vb.y - va.y) * t,
            z: va.z + (vb.z - va.z) * t,
          };
          const fa = pointFaces.get(ptDef.a);
          const fb = pointFaces.get(ptDef.b);
          if (fa && fb) {
            for (const fIdx of fa) {
              if (fb.has(fIdx)) sharedFaces.add(fIdx);
            }
          }
        }
      } else if (ptDef.kind === 'centroid') {
        const pts3 = ptDef.vertexIds.map((id) => centered3D[id]);
        if (pts3.length >= 2 && pts3.every(Boolean)) {
          p3 = pts3.reduce(
            (acc, p) => ({
              x: acc.x + p.x / pts3.length,
              y: acc.y + p.y / pts3.length,
              z: acc.z + p.z / pts3.length,
            }),
            { x: 0, y: 0, z: 0 }
          );
          const firstSet = pointFaces.get(ptDef.vertexIds[0]);
          if (firstSet) {
            for (const fIdx of firstSet) {
              if (ptDef.vertexIds.every((id) => pointFaces.get(id)?.has(fIdx))) {
                sharedFaces.add(fIdx);
              }
            }
          }
        }
      } else if (ptDef.kind === 'line-plane') {
        const vp = centered3D[ptDef.p];
        const vq = centered3D[ptDef.q];
        const va = centered3D[ptDef.a];
        const vb = centered3D[ptDef.b];
        const vc = centered3D[ptDef.c];
        if (vp && vq && va && vb && vc) {
          const n = cross3(sub3(vb, va), sub3(vc, va));
          const dir = sub3(vq, vp);
          const denom = dot3(n, dir);
          const t = Math.abs(denom) > 1e-6 ? dot3(n, sub3(va, vp)) / denom : 0.5;
          p3 = add3(vp, scale3(dir, Math.max(-6, Math.min(6, t))));
        }
      } else if (ptDef.kind === 'line-line') {
        const va = centered3D[ptDef.a];
        const vb = centered3D[ptDef.b];
        const vc = centered3D[ptDef.c];
        const vd = centered3D[ptDef.d];
        if (va && vb && vc && vd) {
          const u = sub3(vb, va);
          const v = sub3(vd, vc);
          const w0 = sub3(va, vc);
          const a0 = dot3(u, u);
          const b0 = dot3(u, v);
          const c0 = dot3(v, v);
          const d0 = dot3(u, w0);
          const e0 = dot3(v, w0);
          const denom = a0 * c0 - b0 * b0;
          if (Math.abs(denom) > 1e-6) {
            const sc = Math.max(-6, Math.min(6, (b0 * e0 - c0 * d0) / denom));
            const tc = Math.max(-6, Math.min(6, (a0 * e0 - b0 * d0) / denom));
            const pAB = add3(va, scale3(u, sc));
            const pCD = add3(vc, scale3(v, tc));
            p3 = scale3(add3(pAB, pCD), 0.5);
          }
        }
      }

      if (!p3) continue;
      centered3D[ptDef.id] = p3;
      const r = rotateYUp(p3, yaw, pitch);
      rotated3D[ptDef.id] = r;
      pointFaces.set(ptDef.id, sharedFaces);

      const sx = params.cx + r.x * scale;
      const sy = params.cy - r.y * scale;
      const isTop = r.y > 0.15;
      vertices.push({
        id: ptDef.id,
        x: sx,
        y: sy,
        label: showLabels ? ptDef.label : undefined,
        color: ptDef.color,
        labelOffset: ptDef.label
          ? {
              dx: r.x < -0.25 ? -13 : r.x > 0.25 ? 12 : 0,
              dy: isTop ? -14 : 16,
            }
          : undefined,
      });
      pendingPoints.splice(i, 1);
      progressed = true;
    }

    for (let i = pendingLines.length - 1; i >= 0; i--) {
      const { lineDef, idx } = pendingLines[i];
      const p3 = centered3D[lineDef.throughId];
      const a3 = centered3D[lineDef.lineA];
      const b3 = centered3D[lineDef.lineB];
      if (!p3 || !a3 || !b3) continue;

      const ab3 = sub3(b3, a3);
      const abLenSq = dot3(ab3, ab3);
      if (abLenSq < 1e-8) {
        pendingLines.splice(i, 1);
        progressed = true;
        continue;
      }
      const abLen = Math.sqrt(abLenSq);
      const uAB = scale3(ab3, 1 / abLen);

      let e1: Vec3;
      let e2: Vec3;
      let rightAngleCorner: { h3: Vec3; arm1: Vec3; arm2: Vec3 } | null = null;
      let foot3: Vec3 | null = null;

      if (lineDef.kind === 'parallel') {
        const halfSpan = Math.max(1.5, Math.min(2.6, abLen * 0.72));
        e1 = sub3(p3, scale3(uAB, halfSpan));
        e2 = add3(p3, scale3(uAB, halfSpan));
      } else if (lineDef.kind === 'bisector') {
        const ba3 = sub3(a3, p3);
        const bc3 = sub3(b3, p3);
        const baLen = Math.hypot(ba3.x, ba3.y, ba3.z);
        const bcLen = Math.hypot(bc3.x, bc3.y, bc3.z);
        if (baLen < 1e-4 || bcLen < 1e-4) {
          pendingLines.splice(i, 1);
          progressed = true;
          continue;
        }
        if (lineDef.extend === false) {
          const s = baLen / (baLen + bcLen);
          const d3 = add3(a3, scale3(ab3, s));
          e1 = p3;
          e2 = d3;
          foot3 = d3;
        } else {
          const uBA = scale3(ba3, 1 / baLen);
          const uBC = scale3(bc3, 1 / bcLen);
          const bisSum = add3(uBA, uBC);
          const bisLen = Math.hypot(bisSum.x, bisSum.y, bisSum.z);
          const uBis =
            bisLen > 1e-4
              ? scale3(bisSum, 1 / bisLen)
              : norm3(cross3(uAB, { x: 0, y: 1, z: 0 }));
          const reach = Math.max(1.35, Math.min(baLen, bcLen));
          e1 = p3;
          e2 = add3(p3, scale3(uBis, reach));
        }
      } else {
        const tProj = dot3(sub3(p3, a3), ab3) / abLenSq;
        const h3 = add3(a3, scale3(ab3, tProj));
        const toH = sub3(h3, p3);
        const distPH = Math.hypot(toH.x, toH.y, toH.z);
        const extend = lineDef.extend !== false;

        if (distPH > 1e-4) {
          const uPH = scale3(toH, 1 / distPH);
          e1 = extend ? sub3(p3, scale3(uPH, 1.15)) : p3;
          e2 = extend ? add3(h3, scale3(uPH, 1.15)) : h3;
          foot3 = h3;
          const armLine = tProj > 0.5 ? scale3(uAB, -1) : uAB;
          rightAngleCorner = {
            h3,
            arm1: scale3(uPH, -1),
            arm2: armLine,
          };
        } else {
          const sharedFace = model.faces.find(
            (fk) => fk.includes(lineDef.lineA) && fk.includes(lineDef.lineB)
          );
          let dirV: Vec3 = { x: 0, y: 0, z: 0 };
          const candidateFaces = sharedFace
            ? [sharedFace]
            : model.faces.length > 0
              ? [model.faces[0]]
              : [];
          for (const fk of candidateFaces) {
            const pts = fk.map((k) => centered3D[k]).filter(Boolean);
            if (pts.length >= 3) {
              const nFace = norm3(cross3(sub3(pts[1], pts[0]), sub3(pts[2], pts[0])));
              const perpInFace = cross3(nFace, uAB);
              const plen = Math.hypot(perpInFace.x, perpInFace.y, perpInFace.z);
              if (plen > 1e-4) {
                dirV = scale3(perpInFace, 1 / plen);
                break;
              }
            }
          }
          if (Math.hypot(dirV.x, dirV.y, dirV.z) < 1e-4) {
            const upRef: Vec3 =
              Math.abs(uAB.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
            dirV = norm3(cross3(uAB, upRef));
          }
          const halfSpan = Math.max(1.35, Math.min(2.2, abLen * 0.6));
          e1 = sub3(p3, scale3(dirV, halfSpan));
          e2 = add3(p3, scale3(dirV, halfSpan));
          rightAngleCorner = {
            h3: p3,
            arm1: dirV,
            arm2: uAB,
          };
        }
      }

      const r1 = rotateYUp(e1, yaw, pitch);
      const r2 = rotateYUp(e2, yaw, pitch);
      const idStart = `__line_${lineDef.id}_0`;
      const idEnd = `__line_${lineDef.id}_1`;
      centered3D[idStart] = e1;
      centered3D[idEnd] = e2;
      rotated3D[idStart] = r1;
      rotated3D[idEnd] = r2;
      pointFaces.set(idStart, new Set());
      pointFaces.set(idEnd, new Set());

      vertices.push(
        { id: idStart, x: params.cx + r1.x * scale, y: params.cy - r1.y * scale, hideDot: true },
        { id: idEnd, x: params.cx + r2.x * scale, y: params.cy - r2.y * scale, hideDot: true }
      );

      if (
        foot3 &&
        (lineDef.kind === 'perp' || lineDef.kind === 'bisector') &&
        lineDef.extend === false
      ) {
        const rf = rotateYUp(foot3, yaw, pitch);
        const fId = `__foot_${lineDef.id}`;
        centered3D[fId] = foot3;
        rotated3D[fId] = rf;
        vertices.push({
          id: fId,
          x: params.cx + rf.x * scale,
          y: params.cy - rf.y * scale,
          hideDot: false,
          color: lineDef.color,
        });
      }

      const dMode = lineDef.dashMode ?? 'auto';
      const checkSharedHidden = () => {
        const fP = pointFaces.get(lineDef.throughId);
        const fA = pointFaces.get(lineDef.lineA);
        const fB = pointFaces.get(lineDef.lineB);
        if (!fP || !fA || !fB) return false;
        let onVisibleFace = false;
        let onAnyFace = false;
        for (const fIdx of fP) {
          if (fA.has(fIdx) && fB.has(fIdx)) {
            onAnyFace = true;
            if (faceData[fIdx]?.visible) onVisibleFace = true;
          }
        }
        return onAnyFace && !onVisibleFace;
      };

      let lineDashed = false;
      if (dMode === 'dashed') {
        lineDashed = true;
        edges.push({
          from: idStart,
          to: idEnd,
          dashed: true,
          ...(lineDef.color ? { color: lineDef.color } : {}),
        });
      } else if (dMode === 'solid' || !autoHiddenDashed) {
        edges.push({
          from: idStart,
          to: idEnd,
          dashed: false,
          ...(lineDef.color ? { color: lineDef.color } : {}),
        });
      } else {
        const sharedHidden =
          (lineDef.kind === 'perp' || lineDef.kind === 'bisector') &&
          lineDef.extend === false &&
          checkSharedHidden();
        if (sharedHidden) {
          lineDashed = true;
          edges.push({
            from: idStart,
            to: idEnd,
            dashed: true,
            ...(lineDef.color ? { color: lineDef.color } : {}),
          });
        } else {
          const splitSegs = splitSegmentByVisibleFaces(r1, r2, faceData);
          if (splitSegs.length === 1) {
            lineDashed = splitSegs[0].dashed;
            edges.push({
              from: idStart,
              to: idEnd,
              dashed: lineDashed,
              ...(lineDef.color ? { color: lineDef.color } : {}),
            });
          } else {
            const chainIds: string[] = [idStart];
            for (let sIdx = 1; sIdx < splitSegs.length; sIdx++) {
              const tSplit = splitSegs[sIdx].t0;
              const rx = r1.x + (r2.x - r1.x) * tSplit;
              const ry = r1.y + (r2.y - r1.y) * tSplit;
              const sid = `__line_${lineDef.id}_s${sIdx}`;
              vertices.push({
                id: sid,
                x: params.cx + rx * scale,
                y: params.cy - ry * scale,
                hideDot: true,
              });
              chainIds.push(sid);
            }
            chainIds.push(idEnd);
            for (let sIdx = 0; sIdx < splitSegs.length; sIdx++) {
              edges.push({
                from: chainIds[sIdx],
                to: chainIds[sIdx + 1],
                dashed: splitSegs[sIdx].dashed,
                ...(lineDef.color ? { color: lineDef.color } : {}),
              });
            }
            lineDashed = splitSegs.every((s) => s.dashed);
          }
        }
      }

      if (rightAngleCorner) {
        const cornerCenter3 = rotateYUp(
          add3(
            rightAngleCorner.h3,
            add3(
              scale3(rightAngleCorner.arm1, 0.11),
              scale3(rightAngleCorner.arm2, 0.11)
            )
          ),
          yaw,
          pitch
        );
        const raDashed =
          dMode === 'dashed'
            ? true
            : dMode === 'solid' || !autoHiddenDashed
              ? false
              : lineDashed || isPointOccludedByVisibleFaces(cornerCenter3, faceData, 0.012);
        const ra1 = rotateYUp(
          add3(rightAngleCorner.h3, scale3(rightAngleCorner.arm1, 0.22)),
          yaw,
          pitch
        );
        const ra2 = rotateYUp(
          add3(
            add3(rightAngleCorner.h3, scale3(rightAngleCorner.arm1, 0.22)),
            scale3(rightAngleCorner.arm2, 0.22)
          ),
          yaw,
          pitch
        );
        const ra3 = rotateYUp(
          add3(rightAngleCorner.h3, scale3(rightAngleCorner.arm2, 0.22)),
          yaw,
          pitch
        );
        const rId1 = `__lra_${idx}_1`;
        const rId2 = `__lra_${idx}_2`;
        const rId3 = `__lra_${idx}_3`;
        vertices.push(
          { id: rId1, x: params.cx + ra1.x * scale, y: params.cy - ra1.y * scale, hideDot: true },
          { id: rId2, x: params.cx + ra2.x * scale, y: params.cy - ra2.y * scale, hideDot: true },
          { id: rId3, x: params.cx + ra3.x * scale, y: params.cy - ra3.y * scale, hideDot: true }
        );
        const raColor = lineDef.color ?? '#ef4444';
        edges.push(
          { from: rId1, to: rId2, color: raColor, dashed: raDashed },
          { from: rId2, to: rId3, color: raColor, dashed: raDashed }
        );
      }

      pendingLines.splice(i, 1);
      progressed = true;
    }

    if (!progressed) break;
  }

  // Project user-attached 3D segments (with automatic face-visibility & 3D occlusion dashed detection)
  for (const edgeDef of attachedEdges) {
    const rFrom = rotated3D[edgeDef.from];
    const rTo = rotated3D[edgeDef.to];
    if (!rFrom || !rTo) continue;
    const mode = edgeDef.dashMode ?? 'auto';
    if (mode === 'dashed') {
      edges.push({ from: edgeDef.from, to: edgeDef.to, color: edgeDef.color, dashed: true });
      continue;
    }
    if (mode === 'solid' || !autoHiddenDashed) {
      edges.push({ from: edgeDef.from, to: edgeDef.to, color: edgeDef.color, dashed: false });
      continue;
    }

    const fFrom = pointFaces.get(edgeDef.from);
    const fTo = pointFaces.get(edgeDef.to);
    let hasVisibleSharedFace = false;
    if (fFrom && fTo) {
      for (const fIdx of fFrom) {
        if (fTo.has(fIdx) && faceData[fIdx]?.visible) {
          hasVisibleSharedFace = true;
          break;
        }
      }
    }
    if (hasVisibleSharedFace) {
      edges.push({ from: edgeDef.from, to: edgeDef.to, color: edgeDef.color, dashed: false });
      continue;
    }
    // Both endpoints lie on the solid hull/faces with no shared visible face -> internal or back-face edge
    if (fFrom && fTo && fFrom.size > 0 && fTo.size > 0) {
      edges.push({ from: edgeDef.from, to: edgeDef.to, color: edgeDef.color, dashed: true });
      continue;
    }

    // At least one endpoint lies outside the solid hull (e.g. on an extended parallel/perp line): split by visible faces
    const splitSegs = splitSegmentByVisibleFaces(rFrom, rTo, faceData);
    if (splitSegs.length === 1) {
      edges.push({
        from: edgeDef.from,
        to: edgeDef.to,
        color: edgeDef.color,
        dashed: splitSegs[0].dashed,
      });
    } else {
      const chainIds: string[] = [edgeDef.from];
      for (let sIdx = 1; sIdx < splitSegs.length; sIdx++) {
        const tSplit = splitSegs[sIdx].t0;
        const rx = rFrom.x + (rTo.x - rFrom.x) * tSplit;
        const ry = rFrom.y + (rTo.y - rFrom.y) * tSplit;
        const sid = `__edge_${edgeDef.id}_s${sIdx}`;
        vertices.push({
          id: sid,
          x: params.cx + rx * scale,
          y: params.cy - ry * scale,
          hideDot: true,
        });
        chainIds.push(sid);
      }
      chainIds.push(edgeDef.to);
      for (let sIdx = 0; sIdx < splitSegs.length; sIdx++) {
        edges.push({
          from: chainIds[sIdx],
          to: chainIds[sIdx + 1],
          color: edgeDef.color,
          dashed: splitSegs[sIdx].dashed,
        });
      }
    }
  }

  // Project 3D right-angle squares so perpendicular hints track rotation cleanly
  if (model.rightAngles) {
    model.rightAngles.forEach(([k1, k2, k3], idx) => {
      const p1 = rotated3D[k1];
      const p2 = rotated3D[k2];
      const p3 = rotated3D[k3];
      if (!p1 || !p2 || !p3) return;
      const v1 = sub3(p1, p2);
      const v2 = sub3(p3, p2);
      const l1 = Math.hypot(v1.x, v1.y, v1.z);
      const l2 = Math.hypot(v2.x, v2.y, v2.z);
      if (l1 < 1e-4 || l2 < 1e-4) return;
      const markSize = Math.min(0.26, l1 * 0.18, l2 * 0.18);
      const u1 = scale3(norm3(v1), markSize);
      const u2 = scale3(norm3(v2), markSize);
      const q1 = add3(p2, u1);
      const q2 = add3(q1, u2);
      const q3 = add3(p2, u2);

      const id1 = `__ra_${idx}_1`;
      const id2 = `__ra_${idx}_2`;
      const id3 = `__ra_${idx}_3`;
      vertices.push(
        { id: id1, x: params.cx + q1.x * scale, y: params.cy - q1.y * scale, hideDot: true },
        { id: id2, x: params.cx + q2.x * scale, y: params.cy - q2.y * scale, hideDot: true },
        { id: id3, x: params.cx + q3.x * scale, y: params.cy - q3.y * scale, hideDot: true }
      );
      edges.push(
        { from: id1, to: id2, color: '#ef4444' },
        { from: id2, to: id3, color: '#ef4444' }
      );
    });
  }

  const solid3d: Solid3DMetadata = {
    modelId: model.id,
    topic: model.topic,
    cx: params.cx,
    cy: params.cy,
    scale,
    yaw,
    pitch,
    showLabels,
    autoHiddenDashed,
    swapLabels,
    ...(attachedPoints.length > 0 ? { attachedPoints } : {}),
    ...(attachedEdges.length > 0 ? { attachedEdges } : {}),
    ...(attachedFaces.length > 0 ? { attachedFaces } : {}),
    ...(attachedLines.length > 0 ? { attachedLines } : {}),
  };

  const filledRegions =
    attachedFaces.length > 0
      ? attachedFaces
          .filter((f) => f.vertexIds.length >= 3 && f.vertexIds.every((id) => Boolean(rotated3D[id])))
          .map((f) => ({
            vertexIds: f.vertexIds,
            fillColor: f.fillColor ?? 'rgba(225, 29, 72, 0.16)',
          }))
      : undefined;

  const geo: GeometryElement = {
    id: params.existingId ?? generateId('geo'),
    type: 'geometry',
    kind: 'stamp',
    stampType: `space3d:${model.id}`,
    zIndex: params.zIndex,
    vertices,
    edges,
    ...(filledRegions && filledRegions.length > 0 ? { filledRegions } : {}),
    color: params.color,
    strokeWidth: params.strokeWidth,
    showVertexDots: true,
    solid3d,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

export function reprojectSolid3DElement(
  el: GeometryElement,
  patch: Partial<Solid3DMetadata>
): GeometryElement {
  if (!el.solid3d) return el;
  const nextMeta: Solid3DMetadata = { ...el.solid3d, ...patch };
  const rebuilt = buildProjectedSpaceModel({
    modelId: nextMeta.modelId,
    cx: nextMeta.cx,
    cy: nextMeta.cy,
    scale: nextMeta.scale,
    yaw: nextMeta.yaw,
    pitch: nextMeta.pitch,
    color: el.color,
    strokeWidth: el.strokeWidth,
    zIndex: el.zIndex,
    showLabels: nextMeta.showLabels,
    autoHiddenDashed: nextMeta.autoHiddenDashed,
    swapLabels: nextMeta.swapLabels,
    attachedPoints: nextMeta.attachedPoints,
    attachedEdges: nextMeta.attachedEdges,
    attachedFaces: nextMeta.attachedFaces,
    attachedLines: nextMeta.attachedLines,
    existingId: el.id,
  });
  rebuilt.showVertexDots = el.showVertexDots;
  rebuilt.groupId = el.groupId;
  rebuilt.locked = el.locked;
  return rebuilt;
}

const PREFERRED_3D_POINT_LABELS = [
  'M',
  'N',
  'P',
  'Q',
  'I',
  'J',
  'K',
  'E',
  'F',
  'G',
  'H',
  'O',
  'R',
  'T',
  'U',
  'V',
];

export function nextAvailableSolid3DLabel(el: GeometryElement): string {
  const used = new Set(
    el.vertices.map((v) => v.label?.trim()).filter((s): s is string => Boolean(s))
  );
  for (const ch of PREFERRED_3D_POINT_LABELS) {
    if (!used.has(ch)) return ch;
  }
  return `P${(el.solid3d?.attachedPoints?.length ?? 0) + 1}`;
}

export type Solid3DTargetHit =
  | { kind: 'vertex'; vertexId: string; point: Point; label: string }
  | {
      kind: 'intersection';
      aId: string;
      bId: string;
      cId: string;
      dId: string;
      point: Point;
    }
  | {
      kind: 'edge';
      fromId: string;
      toId: string;
      t: number;
      snappedLabel: string | null;
      point: Point;
    };

/**
 * Hit-tests vertices and segments of a projected `solid3d` GeometryElement in world space,
 * snapping ratios cleanly to midpoints (t=0.5) and thirds (1/3, 2/3) along any edge.
 */
export function hitTestSolid3DTarget(
  el: GeometryElement,
  worldPt: Point,
  tol: number
): Solid3DTargetHit | null {
  if (!el.solid3d) return null;
  const vMap = new Map(el.vertices.map((v) => [v.id, v]));

  // 1. Vertex hit first (higher priority)
  let bestVertex: { v: GeometryVertex; dist: number } | null = null;
  for (const v of el.vertices) {
    if (v.hideDot || v.id.startsWith('__')) continue;
    const d = Math.hypot(worldPt.x - v.x, worldPt.y - v.y);
    if (d <= tol && (!bestVertex || d < bestVertex.dist)) {
      bestVertex = { v, dist: d };
    }
  }
  if (bestVertex) {
    return {
      kind: 'vertex',
      vertexId: bestVertex.v.id,
      point: { x: bestVertex.v.x, y: bestVertex.v.y },
      label: bestVertex.v.label || bestVertex.v.id,
    };
  }

  // 2. Edge projection hit & 2-edge intersection hit
  interface HitEdgeCandidate {
    from: GeometryVertex;
    to: GeometryVertex;
    t: number;
    dist: number;
    isAttachedLine: boolean;
  }
  const nearEdges: HitEdgeCandidate[] = [];
  let bestEdge: HitEdgeCandidate | null = null;
  const canonicalAttachedLineEdge = (
    fromV: GeometryVertex,
    toV: GeometryVertex
  ): { from: GeometryVertex; to: GeometryVertex; rawT: number } | null => {
    const mFrom = /^__line_(.+)_(?:0|1|s\d+)$/.exec(fromV.id);
    const mTo = /^__line_(.+)_(?:0|1|s\d+)$/.exec(toV.id);
    if (!mFrom || !mTo || mFrom[1] !== mTo[1]) return null;
    const fullFrom = vMap.get(`__line_${mFrom[1]}_0`);
    const fullTo = vMap.get(`__line_${mFrom[1]}_1`);
    if (!fullFrom || !fullTo) return null;
    const fdx = fullTo.x - fullFrom.x;
    const fdy = fullTo.y - fullFrom.y;
    const flenSq = fdx * fdx + fdy * fdy;
    if (flenSq < 1e-4) return null;
    const rawT = Math.max(
      0.01,
      Math.min(0.99, ((worldPt.x - fullFrom.x) * fdx + (worldPt.y - fullFrom.y) * fdy) / flenSq)
    );
    return { from: fullFrom, to: fullTo, rawT };
  };

  const attachedEdgeById = new Map(
    (el.solid3d.attachedEdges ?? []).map((ed) => [ed.id, ed])
  );
  const canonicalSplitAttachedEdge = (
    fromId: string,
    toId: string
  ): { from: GeometryVertex; to: GeometryVertex } | null => {
    const mFrom = /^__edge_(.+)_s\d+$/.exec(fromId);
    const mTo = /^__edge_(.+)_s\d+$/.exec(toId);
    const eId = mFrom?.[1] ?? mTo?.[1];
    if (!eId) return null;
    const edgeDef = attachedEdgeById.get(eId);
    if (!edgeDef) return null;
    const fv = vMap.get(edgeDef.from);
    const tv = vMap.get(edgeDef.to);
    return fv && tv ? { from: fv, to: tv } : null;
  };

  for (const edge of el.edges) {
    const isAttachedLine = edge.from.startsWith('__line_') && edge.to.startsWith('__line_');
    const isSplitAttachedEdge = edge.from.startsWith('__edge_') || edge.to.startsWith('__edge_');
    if (!isAttachedLine && !isSplitAttachedEdge && (edge.from.startsWith('__') || edge.to.startsWith('__'))) {
      continue;
    }
    const a = vMap.get(edge.from);
    const b = vMap.get(edge.to);
    if (!a || !b || (!isAttachedLine && !isSplitAttachedEdge && (a.hideDot || b.hideDot))) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) continue;
    const rawT = ((worldPt.x - a.x) * dx + (worldPt.y - a.y) * dy) / lenSq;
    if (isAttachedLine || isSplitAttachedEdge ? rawT < 0 || rawT > 1 : rawT < 0.04 || rawT > 0.96) {
      continue;
    }
    const px = a.x + dx * rawT;
    const py = a.y + dy * rawT;
    const d = Math.hypot(worldPt.x - px, worldPt.y - py);
    if (d <= tol) {
      if (isAttachedLine) {
        const canon = canonicalAttachedLineEdge(a, b);
        const cand: HitEdgeCandidate = canon
          ? { from: canon.from, to: canon.to, t: canon.rawT, dist: d, isAttachedLine }
          : { from: a, to: b, t: rawT, dist: d, isAttachedLine };
        nearEdges.push(cand);
        if (!bestEdge || d < bestEdge.dist) bestEdge = cand;
      } else if (isSplitAttachedEdge) {
        const splitCanon = canonicalSplitAttachedEdge(edge.from, edge.to);
        if (!splitCanon) continue;
        const fdx = splitCanon.to.x - splitCanon.from.x;
        const fdy = splitCanon.to.y - splitCanon.from.y;
        const flenSq = fdx * fdx + fdy * fdy;
        if (flenSq < 1e-4) continue;
        const globalT = Math.max(
          0.04,
          Math.min(
            0.96,
            ((worldPt.x - splitCanon.from.x) * fdx + (worldPt.y - splitCanon.from.y) * fdy) / flenSq
          )
        );
        const cand: HitEdgeCandidate = {
          from: splitCanon.from,
          to: splitCanon.to,
          t: globalT,
          dist: d,
          isAttachedLine: false,
        };
        nearEdges.push(cand);
        if (!bestEdge || d < bestEdge.dist) bestEdge = cand;
      } else {
        const cand: HitEdgeCandidate = { from: a, to: b, t: rawT, dist: d, isAttachedLine: false };
        nearEdges.push(cand);
        if (!bestEdge || d < bestEdge.dist) bestEdge = cand;
      }
    }
  }
  if (!bestEdge) return null;

  // If 2 edges intersect right at worldPt (within min(tol, 10)), return an exact 3D line-line intersection hit
  const interTol = Math.min(tol, 10);
  if (nearEdges.length >= 2) {
    for (let i = 0; i < nearEdges.length; i++) {
      for (let j = i + 1; j < nearEdges.length; j++) {
        const e1 = nearEdges[i];
        const e2 = nearEdges[j];
        if (
          e1.from.id === e2.from.id ||
          e1.from.id === e2.to.id ||
          e1.to.id === e2.from.id ||
          e1.to.id === e2.to.id
        ) {
          continue;
        }
        const denom =
          (e1.from.x - e1.to.x) * (e2.from.y - e2.to.y) -
          (e1.from.y - e1.to.y) * (e2.from.x - e2.to.x);
        if (Math.abs(denom) < 1e-4) continue;
        const ix =
          ((e1.from.x * e1.to.y - e1.from.y * e1.to.x) * (e2.from.x - e2.to.x) -
            (e1.from.x - e1.to.x) * (e2.from.x * e2.to.y - e2.from.y * e2.to.x)) /
          denom;
        const iy =
          ((e1.from.x * e1.to.y - e1.from.y * e1.to.x) * (e2.from.y - e2.to.y) -
            (e1.from.y - e1.to.y) * (e2.from.x * e2.to.y - e2.from.y * e2.to.x)) /
          denom;
        if (Math.hypot(ix - worldPt.x, iy - worldPt.y) <= interTol) {
          return {
            kind: 'intersection',
            aId: e1.from.id,
            bId: e1.to.id,
            cId: e2.from.id,
            dId: e2.to.id,
            point: { x: ix, y: iy },
          };
        }
      }
    }
  }

  let t = bestEdge.t;
  let snappedLabel: string | null = null;
  if (bestEdge.isAttachedLine) {
    snappedLabel = 'Điểm trên đường 3D';
  } else {
    const edgeName = `${bestEdge.from.label || bestEdge.from.id}${bestEdge.to.label || bestEdge.to.id}`;
    const midX = (bestEdge.from.x + bestEdge.to.x) / 2;
    const midY = (bestEdge.from.y + bestEdge.to.y) / 2;
    const hasMidpointOnEdge =
      Boolean(
        el.solid3d.attachedPoints?.some(
          (p) =>
            p.kind === 'edge-ratio' &&
            Math.abs(p.t - 0.5) < 1e-4 &&
            ((p.a === bestEdge.from.id && p.b === bestEdge.to.id) ||
              (p.a === bestEdge.to.id && p.b === bestEdge.from.id))
        )
      ) ||
      el.vertices.some(
        (v) =>
          !v.hideDot &&
          v.id !== bestEdge.from.id &&
          v.id !== bestEdge.to.id &&
          Math.hypot(v.x - midX, v.y - midY) <= 4
      );

    const ratioCandidates: { ratio: number; label: string; tolT: number }[] = [
      { ratio: 0.5, label: 'Trung điểm', tolT: 0.06 },
      { ratio: 1 / 3, label: 'Tỉ lệ 1/3', tolT: 0.045 },
      { ratio: 2 / 3, label: 'Tỉ lệ 2/3', tolT: 0.045 },
      ...(hasMidpointOnEdge
        ? [
            { ratio: 0.25, label: 'Tỉ lệ 1/4', tolT: 0.04 },
            { ratio: 0.75, label: 'Tỉ lệ 3/4', tolT: 0.04 },
          ]
        : []),
    ];

    let bestCandidate: { ratio: number; label: string; diff: number } | null = null;
    for (const c of ratioCandidates) {
      const diff = Math.abs(t - c.ratio);
      if (diff <= c.tolT && (!bestCandidate || diff < bestCandidate.diff)) {
        bestCandidate = { ratio: c.ratio, label: c.label, diff };
      }
    }
    if (bestCandidate) {
      t = bestCandidate.ratio;
      snappedLabel = `${bestCandidate.label} ${edgeName}`;
    }
  }

  return {
    kind: 'edge',
    fromId: bestEdge.from.id,
    toId: bestEdge.to.id,
    t,
    snappedLabel,
    point: {
      x: bestEdge.from.x + (bestEdge.to.x - bestEdge.from.x) * t,
      y: bestEdge.from.y + (bestEdge.to.y - bestEdge.from.y) * t,
    },
  };
}

export function attachPointToSolid3D(
  el: GeometryElement,
  pointDef: Solid3DPointDef
): GeometryElement {
  if (!el.solid3d) return el;
  const attachedPoints = [...(el.solid3d.attachedPoints ?? []), pointDef];
  return reprojectSolid3DElement(el, { attachedPoints });
}

export function attachEdgeToSolid3D(
  el: GeometryElement,
  edgeDef: Solid3DEdgeDef
): GeometryElement {
  if (!el.solid3d) return el;
  const attachedEdges = [...(el.solid3d.attachedEdges ?? []), edgeDef];
  return reprojectSolid3DElement(el, { attachedEdges });
}

export function attachFaceToSolid3D(
  el: GeometryElement,
  faceDef: Solid3DFaceDef,
  edgeColor?: string,
  dashMode: 'auto' | 'solid' | 'dashed' = 'auto'
): GeometryElement {
  if (!el.solid3d || faceDef.vertexIds.length < 3) return el;
  const existingEdges = el.solid3d.attachedEdges ?? [];
  const baseEdgeKeys = new Set<string>(
    el.edges.map((e) => [e.from, e.to].sort().join('::'))
  );
  const newEdges: Solid3DEdgeDef[] = [];
  for (let i = 0; i < faceDef.vertexIds.length; i++) {
    const a = faceDef.vertexIds[i];
    const b = faceDef.vertexIds[(i + 1) % faceDef.vertexIds.length];
    const key = [a, b].sort().join('::');
    if (
      !baseEdgeKeys.has(key) &&
      !existingEdges.some((e) => [e.from, e.to].sort().join('::') === key) &&
      !newEdges.some((e) => [e.from, e.to].sort().join('::') === key)
    ) {
      newEdges.push({
        id: generateId('e3d'),
        from: a,
        to: b,
        color: edgeColor,
        dashMode,
      });
    }
  }
  const attachedFaces = [...(el.solid3d.attachedFaces ?? []), faceDef];
  const attachedEdges = newEdges.length > 0 ? [...existingEdges, ...newEdges] : existingEdges;
  return reprojectSolid3DElement(el, { attachedFaces, attachedEdges });
}

export function attachLineToSolid3D(
  el: GeometryElement,
  lineDef: Solid3DLineDef
): GeometryElement {
  if (!el.solid3d) return el;
  const attachedLines = [...(el.solid3d.attachedLines ?? []), lineDef];
  return reprojectSolid3DElement(el, { attachedLines });
}

export function dragSolid3DAttachedPoint(
  el: GeometryElement,
  vertexId: string,
  worldPt: Point
): GeometryElement | null {
  if (!el.solid3d?.attachedPoints) return null;
  const idx = el.solid3d.attachedPoints.findIndex(
    (p) => p.id === vertexId && p.kind === 'edge-ratio'
  );
  if (idx < 0) return null;
  const ptDef = el.solid3d.attachedPoints[idx];
  if (ptDef.kind !== 'edge-ratio') return null;
  const va = el.vertices.find((v) => v.id === ptDef.a);
  const vb = el.vertices.find((v) => v.id === ptDef.b);
  if (!va || !vb) return null;
  const dx = vb.x - va.x;
  const dy = vb.y - va.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return null;
  const rawT = ((worldPt.x - va.x) * dx + (worldPt.y - va.y) * dy) / lenSq;
  const allowExtend = ptDef.a.startsWith('__line_') || ptDef.b.startsWith('__line_');
  const clampedT = allowExtend
    ? Math.max(-0.25, Math.min(1.25, rawT))
    : Math.max(0.02, Math.min(0.98, rawT));
  const attachedPoints = el.solid3d.attachedPoints.map((p, i) =>
    i === idx && p.kind === 'edge-ratio' ? { ...p, t: clampedT } : p
  );
  return reprojectSolid3DElement(el, { attachedPoints });
}

export function clearSolid3DAttachments(el: GeometryElement): GeometryElement {
  if (!el.solid3d) return el;
  return reprojectSolid3DElement(el, {
    attachedPoints: [],
    attachedEdges: [],
    attachedFaces: [],
    attachedLines: [],
  });
}

export function removeLastSolid3DAttachment(el: GeometryElement): GeometryElement {
  if (!el.solid3d) return el;
  const points = [...(el.solid3d.attachedPoints ?? [])];
  const edges = [...(el.solid3d.attachedEdges ?? [])];
  const faces = [...(el.solid3d.attachedFaces ?? [])];
  const lines = [...(el.solid3d.attachedLines ?? [])];
  if (lines.length > 0) {
    lines.pop();
  } else if (faces.length > 0) {
    faces.pop();
  } else if (edges.length > 0) {
    edges.pop();
  } else if (points.length > 0) {
    const removed = points.pop()!;
    const filteredEdges = edges.filter((e) => e.from !== removed.id && e.to !== removed.id);
    const filteredFaces = faces.filter((f) => !f.vertexIds.includes(removed.id));
    const filteredLines = lines.filter(
      (l) => l.throughId !== removed.id && l.lineA !== removed.id && l.lineB !== removed.id
    );
    return reprojectSolid3DElement(el, {
      attachedPoints: points,
      attachedEdges: filteredEdges,
      attachedFaces: filteredFaces,
      attachedLines: filteredLines,
    });
  }
  return reprojectSolid3DElement(el, {
    attachedPoints: points,
    attachedEdges: edges,
    attachedFaces: faces,
    attachedLines: lines,
  });
}

/** Flatten all leaf models in a category tree for search / listing */
export function flattenSpaceCategoryItems(items?: SpaceModelItem[]): SpaceModelItem[] {
  if (!items) return [];
  const out: SpaceModelItem[] = [];
  for (const item of items) {
    if (item.items && item.items.length > 0) {
      out.push(...flattenSpaceCategoryItems(item.items));
    } else {
      out.push(item);
    }
  }
  return out;
}
