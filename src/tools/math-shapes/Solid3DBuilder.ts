import type { GeometryArc, GeometryEdge, GeometryElement, GeometryVertex } from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';

export type Solid3DKind =
  | 'pyramid-quad'
  | 'pyramid-tri'
  | 'prism-tri'
  | 'cube'
  | 'cone'
  | 'cylinder';

export interface Solid3DOption {
  id: Solid3DKind;
  label: string;
}

export const SOLID_3D_OPTIONS: Solid3DOption[] = [
  { id: 'pyramid-quad', label: 'Chóp tứ giác S.ABCD' },
  { id: 'pyramid-tri', label: 'Chóp tam giác S.ABC' },
  { id: 'prism-tri', label: 'Lăng trụ tam giác' },
  { id: 'cube', label: 'Hình lập phương / Hộp' },
  { id: 'cone', label: 'Hình nón' },
  { id: 'cylinder', label: 'Hình trụ' },
];

interface Vec3 {
  id: string;
  x: number;
  y: number;
  z: number;
  label?: string;
}

interface ProjectedSolid {
  vertices: GeometryVertex[];
  edges: GeometryEdge[];
  arcs?: GeometryArc[];
}

function rotatePoint3D(v: { x: number; y: number; z: number }, yaw: number, pitch: number) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v.x * cy + v.z * sy;
  const z1 = -v.x * sy + v.z * cy;
  const y1 = v.y;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;
  return { x: x1, y: y2, z: z2 };
}

function projectPolyhedralSolid(
  verts3D: Vec3[],
  faces: number[][],
  extraDashedEdges: [number, number][],
  cx: number,
  cy: number,
  scale: number,
  yaw: number,
  pitch: number,
  showLabels: boolean,
  autoHiddenDashed: boolean
): ProjectedSolid {
  const rotated = verts3D.map((v) => rotatePoint3D(v, yaw, pitch));

  // Compute screen-space face normal Z for back-face culling (right-handed CCW outward)
  const faceVisible = faces.map((f) => {
    if (f.length < 3) return true;
    const p0 = rotated[f[0]];
    const p1 = rotated[f[1]];
    const p2 = rotated[f[2]];
    const ux = p1.x - p0.x;
    const uy = p1.y - p0.y;
    const vx = p2.x - p0.x;
    const vy = p2.y - p0.y;
    // Screen Y points down, so outward front-facing Z check:
    const crossZ = ux * vy - uy * vx;
    return crossZ < 0;
  });

  // Collect all unique edges from faces
  const edgeFaces = new Map<string, { a: number; b: number; visible: boolean }>();
  faces.forEach((f, fi) => {
    for (let i = 0; i < f.length; i++) {
      const a = f[i];
      const b = f[(i + 1) % f.length];
      const min = Math.min(a, b);
      const max = Math.max(a, b);
      const key = `${min}-${max}`;
      const prev = edgeFaces.get(key);
      const vis = faceVisible[fi];
      if (!prev) {
        edgeFaces.set(key, { a: min, b: max, visible: vis });
      } else if (vis) {
        prev.visible = true;
      }
    }
  });

  const vertices: GeometryVertex[] = rotated.map((r, idx) => {
    const src = verts3D[idx];
    const dy = r.y < -0.1 ? -14 : 15;
    return {
      id: src.id,
      x: cx + r.x * scale,
      y: cy + r.y * scale,
      label: showLabels ? src.label : undefined,
      labelOffset: src.label ? { dx: r.x < -0.2 ? -12 : r.x > 0.2 ? 12 : 0, dy } : undefined,
    };
  });

  const edges: GeometryEdge[] = [];
  for (const e of edgeFaces.values()) {
    edges.push({
      from: verts3D[e.a].id,
      to: verts3D[e.b].id,
      dashed: autoHiddenDashed && !e.visible,
    });
  }
  for (const [a, b] of extraDashedEdges) {
    edges.push({
      from: verts3D[a].id,
      to: verts3D[b].id,
      dashed: autoHiddenDashed,
    });
  }

  return { vertices, edges };
}

export function buildProjectedSolid3D(params: {
  kind: Solid3DKind;
  cx: number;
  cy: number;
  scale: number;
  yaw: number;
  pitch: number;
  color: string;
  strokeWidth: number;
  zIndex: number;
  showLabels: boolean;
  autoHiddenDashed: boolean;
}): GeometryElement {
  const {
    kind,
    cx,
    cy,
    scale,
    yaw,
    pitch,
    color,
    strokeWidth,
    zIndex,
    showLabels,
    autoHiddenDashed,
  } = params;

  let proj: ProjectedSolid;

  if (kind === 'pyramid-quad') {
    const verts: Vec3[] = [
      { id: 'v0', x: 0, y: -1.1, z: 0, label: 'S' },
      { id: 'v1', x: -0.95, y: 0.65, z: -0.75, label: 'A' },
      { id: 'v2', x: 0.95, y: 0.65, z: -0.75, label: 'B' },
      { id: 'v3', x: 0.95, y: 0.65, z: 0.75, label: 'C' },
      { id: 'v4', x: -0.95, y: 0.65, z: 0.75, label: 'D' },
      { id: 'v5', x: 0, y: 0.65, z: 0, label: 'O' },
    ];
    const faces = [
      [1, 4, 3, 2], // bottom
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 1],
    ];
    proj = projectPolyhedralSolid(
      verts,
      faces,
      [
        [1, 3],
        [2, 4],
        [0, 5],
      ],
      cx,
      cy,
      scale,
      yaw,
      pitch,
      showLabels,
      autoHiddenDashed
    );
  } else if (kind === 'pyramid-tri') {
    const verts: Vec3[] = [
      { id: 'v0', x: -0.1, y: -1.1, z: 0, label: 'S' },
      { id: 'v1', x: -1.0, y: 0.7, z: -0.55, label: 'A' },
      { id: 'v2', x: 1.0, y: 0.7, z: -0.35, label: 'C' },
      { id: 'v3', x: 0.05, y: 0.7, z: 0.95, label: 'B' },
    ];
    const faces = [
      [1, 3, 2],
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 1],
    ];
    proj = projectPolyhedralSolid(
      verts,
      faces,
      [],
      cx,
      cy,
      scale,
      yaw,
      pitch,
      showLabels,
      autoHiddenDashed
    );
  } else if (kind === 'prism-tri') {
    const verts: Vec3[] = [
      { id: 'v0', x: -0.9, y: -0.85, z: -0.45, label: "A'" },
      { id: 'v1', x: 0.9, y: -0.85, z: -0.3, label: "C'" },
      { id: 'v2', x: 0.05, y: -0.85, z: 0.85, label: "B'" },
      { id: 'v3', x: -0.9, y: 0.85, z: -0.45, label: 'A' },
      { id: 'v4', x: 0.9, y: 0.85, z: -0.3, label: 'C' },
      { id: 'v5', x: 0.05, y: 0.85, z: 0.85, label: 'B' },
    ];
    const faces = [
      [0, 1, 2],
      [3, 5, 4],
      [0, 3, 4, 1],
      [1, 4, 5, 2],
      [2, 5, 3, 0],
    ];
    proj = projectPolyhedralSolid(
      verts,
      faces,
      [],
      cx,
      cy,
      scale,
      yaw,
      pitch,
      showLabels,
      autoHiddenDashed
    );
  } else if (kind === 'cube') {
    const s = 0.78;
    const verts: Vec3[] = [
      { id: 'v0', x: -s, y: -s, z: -s, label: "A'" },
      { id: 'v1', x: s, y: -s, z: -s, label: "B'" },
      { id: 'v2', x: s, y: -s, z: s, label: "C'" },
      { id: 'v3', x: -s, y: -s, z: s, label: "D'" },
      { id: 'v4', x: -s, y: s, z: -s, label: 'A' },
      { id: 'v5', x: s, y: s, z: -s, label: 'B' },
      { id: 'v6', x: s, y: s, z: s, label: 'C' },
      { id: 'v7', x: -s, y: s, z: s, label: 'D' },
    ];
    const faces = [
      [0, 1, 2, 3],
      [4, 7, 6, 5],
      [0, 4, 5, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0],
    ];
    proj = projectPolyhedralSolid(
      verts,
      faces,
      [],
      cx,
      cy,
      scale,
      yaw,
      pitch,
      showLabels,
      autoHiddenDashed
    );
  } else if (kind === 'cone') {
    const r = 0.92;
    const baseY = 0.7;
    const apexRot = rotatePoint3D({ x: 0, y: -1.1, z: 0 }, yaw, pitch);
    const centerRot = rotatePoint3D({ x: 0, y: baseY, z: 0 }, yaw, pitch);
    const ry = Math.max(0.14, Math.abs(Math.sin(pitch))) * r * scale;
    const rx = r * scale;
    const baseScreenY = cy + centerRot.y * scale;
    const baseScreenX = cx + centerRot.x * scale;

    const vertices: GeometryVertex[] = [
      {
        id: 's',
        x: cx + apexRot.x * scale,
        y: cy + apexRot.y * scale,
        label: showLabels ? 'S' : undefined,
        labelOffset: { dx: 0, dy: -14 },
      },
      {
        id: 'o',
        x: baseScreenX,
        y: baseScreenY,
        label: showLabels ? 'O' : undefined,
        labelOffset: { dx: -12, dy: 12 },
      },
      { id: 'l', x: baseScreenX - rx, y: baseScreenY },
      {
        id: 'r',
        x: baseScreenX + rx,
        y: baseScreenY,
        label: showLabels ? 'A' : undefined,
        labelOffset: { dx: 12, dy: 4 },
      },
    ];
    const edges: GeometryEdge[] = [
      { from: 's', to: 'l' },
      { from: 's', to: 'r' },
      { from: 's', to: 'o', dashed: autoHiddenDashed },
      { from: 'o', to: 'r', dashed: autoHiddenDashed },
    ];
    const arcs: GeometryArc[] = [
      { centerId: 'o', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
      {
        centerId: 'o',
        rx,
        ry,
        rotation: 0,
        startAngle: Math.PI,
        endAngle: Math.PI * 2,
        dashed: autoHiddenDashed,
      },
    ];
    proj = { vertices, edges, arcs };
  } else {
    // cylinder
    const r = 0.85;
    const topRot = rotatePoint3D({ x: 0, y: -0.82, z: 0 }, yaw, pitch);
    const botRot = rotatePoint3D({ x: 0, y: 0.82, z: 0 }, yaw, pitch);
    const ry = Math.max(0.14, Math.abs(Math.sin(pitch))) * r * scale;
    const rx = r * scale;
    const tx = cx + topRot.x * scale;
    const ty = cy + topRot.y * scale;
    const bx = cx + botRot.x * scale;
    const by = cy + botRot.y * scale;

    const vertices: GeometryVertex[] = [
      {
        id: 'o1',
        x: tx,
        y: ty,
        label: showLabels ? "O'" : undefined,
        labelOffset: { dx: -12, dy: -10 },
      },
      {
        id: 'o2',
        x: bx,
        y: by,
        label: showLabels ? 'O' : undefined,
        labelOffset: { dx: -12, dy: 12 },
      },
      { id: 'tl', x: tx - rx, y: ty },
      { id: 'tr', x: tx + rx, y: ty },
      { id: 'bl', x: bx - rx, y: by },
      { id: 'br', x: bx + rx, y: by },
    ];
    const edges: GeometryEdge[] = [
      { from: 'tl', to: 'bl' },
      { from: 'tr', to: 'br' },
      { from: 'o1', to: 'o2', dashed: autoHiddenDashed },
    ];
    const arcs: GeometryArc[] = [
      { centerId: 'o1', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 },
      { centerId: 'o2', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
      {
        centerId: 'o2',
        rx,
        ry,
        rotation: 0,
        startAngle: Math.PI,
        endAngle: Math.PI * 2,
        dashed: autoHiddenDashed,
      },
    ];
    proj = { vertices, edges, arcs };
  }

  const el: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: 'stamp',
    stampType: `3d-${kind}`,
    zIndex,
    vertices: proj.vertices,
    edges: proj.edges,
    arcs: proj.arcs,
    color,
    strokeWidth,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  el.bbox = recomputeElementBBox(el);
  return el;
}
