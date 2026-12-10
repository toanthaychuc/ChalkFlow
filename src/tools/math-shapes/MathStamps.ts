import type {
  GeometryArc,
  GeometryEdge,
  GeometryElement,
  GeometryVertex,
  Point,
} from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';

export interface MathStampDefinition {
  id: string;
  name: string;
  category: 'coordinate' | 'trigonometry' | 'solid';
  description: string;
}

export const MATH_STAMPS: MathStampDefinition[] = [
  { id: 'oxy', name: 'Hệ trục Oxy', category: 'coordinate', description: 'Tọa độ 2D có vạch chia đơn vị' },
  { id: 'oxyz', name: 'Hệ trục Oxyz', category: 'coordinate', description: 'Tọa độ không gian 3D' },
  { id: 'trig-circle', name: 'Đường tròn lượng giác', category: 'trigonometry', description: 'Trục sin, cos & mốc đặc biệt' },
  { id: 'pyramid-tri', name: 'Chóp tam giác S.ABC', category: 'solid', description: 'Có nét khuất chuẩn' },
  { id: 'pyramid-quad', name: 'Chóp tứ giác S.ABCD', category: 'solid', description: 'Đáy hình bình hành' },
  { id: 'prism-tri', name: 'Lăng trụ đứng ABC.A\'B\'C\'', category: 'solid', description: 'Đáy tam giác, cạnh đứng' },
  { id: 'prism-oblique', name: 'Lăng trụ xiên', category: 'solid', description: 'Hình lăng trụ nghiêng' },
  { id: 'cuboid', name: 'Hình hộp / Lập phương', category: 'solid', description: '3 cạnh khuất nét đứt' },
  { id: 'cone', name: 'Hình nón', category: 'solid', description: 'Đáy elip + đường cao nét đứt' },
  { id: 'cylinder', name: 'Hình trụ', category: 'solid', description: '2 đáy elip + trục nét đứt' },
  { id: 'sphere', name: 'Mặt cầu', category: 'solid', description: 'Xích đạo nét đứt + liền' },
];

export function createMathStampElement(
  stampId: string,
  center: Point,
  color: string,
  strokeWidth = 2.6,
  zIndex = 1
): GeometryElement {
  let vertices: GeometryVertex[] = [];
  let edges: GeometryEdge[] = [];
  let arcs: GeometryArc[] | undefined;

  switch (stampId) {
    case 'oxy': {
      const unit = 36;
      const half = unit * 4.2;
      vertices = [
        { id: 'O', x: 0, y: 0, label: 'O', labelOffset: { dx: -12, dy: 14 } },
        { id: 'x1', x: -half, y: 0 },
        { id: 'x2', x: half, y: 0, label: 'x', labelOffset: { dx: 12, dy: 12 } },
        { id: 'y1', x: 0, y: half },
        { id: 'y2', x: 0, y: -half, label: 'y', labelOffset: { dx: 14, dy: -4 } },
      ];
      edges = [
        { from: 'x1', to: 'x2', arrowEnd: true },
        { from: 'y1', to: 'y2', arrowEnd: true },
      ];
      for (const k of [-3, -2, -1, 1, 2, 3]) {
        const txA = `txA_${k}`;
        const txB = `txB_${k}`;
        vertices.push(
          { id: txA, x: k * unit, y: -4 },
          { id: txB, x: k * unit, y: 4, label: `${k}`, labelOffset: { dx: 0, dy: 12 } }
        );
        edges.push({ from: txA, to: txB });

        const tyA = `tyA_${k}`;
        const tyB = `tyB_${k}`;
        vertices.push(
          { id: tyA, x: -4, y: -k * unit },
          { id: tyB, x: 4, y: -k * unit, label: `${k}`, labelOffset: { dx: -16, dy: 0 } }
        );
        edges.push({ from: tyA, to: tyB });
      }
      break;
    }

    case 'oxyz': {
      vertices = [
        { id: 'O', x: 0, y: 20, label: 'O', labelOffset: { dx: -14, dy: -8 } },
        { id: 'X', x: -115, y: 105, label: 'x', labelOffset: { dx: -14, dy: 8 } },
        { id: 'Y', x: 145, y: 20, label: 'y', labelOffset: { dx: 14, dy: 8 } },
        { id: 'Z', x: 0, y: -135, label: 'z', labelOffset: { dx: 14, dy: 0 } },
        { id: 'Xn', x: 42, y: -11 },
        { id: 'Yn', x: -55, y: 20 },
      ];
      edges = [
        { from: 'O', to: 'X', arrowEnd: true },
        { from: 'O', to: 'Y', arrowEnd: true },
        { from: 'O', to: 'Z', arrowEnd: true },
        { from: 'O', to: 'Xn', dashed: true },
        { from: 'O', to: 'Yn', dashed: true },
      ];
      break;
    }

    case 'trig-circle': {
      const r = 110;
      vertices = [
        { id: 'O', x: 0, y: 0, label: 'O', labelOffset: { dx: -12, dy: 14 } },
        { id: 'x1', x: -r - 36, y: 0 },
        { id: 'x2', x: r + 42, y: 0, label: 'cos', labelOffset: { dx: 10, dy: 16 } },
        { id: 'y1', x: 0, y: r + 36 },
        { id: 'y2', x: 0, y: -r - 42, label: 'sin', labelOffset: { dx: 18, dy: -2 } },
        { id: 'A', x: r, y: 0, label: '1', labelOffset: { dx: 12, dy: 14 } },
        { id: 'Ap', x: -r, y: 0, label: '-1', labelOffset: { dx: -14, dy: 14 } },
        { id: 'B', x: 0, y: -r, label: '1', labelOffset: { dx: 12, dy: -12 } },
        { id: 'Bp', x: 0, y: r, label: '-1', labelOffset: { dx: 14, dy: 12 } },
        // Special angles in quadrant I: 30, 45, 60 deg
        { id: 'p30', x: r * Math.cos(Math.PI / 6), y: -r * Math.sin(Math.PI / 6), label: 'π/6', labelOffset: { dx: 18, dy: -8 } },
        { id: 'p45', x: r * Math.cos(Math.PI / 4), y: -r * Math.sin(Math.PI / 4), label: 'π/4', labelOffset: { dx: 18, dy: -10 } },
        { id: 'p60', x: r * Math.cos(Math.PI / 3), y: -r * Math.sin(Math.PI / 3), label: 'π/3', labelOffset: { dx: 14, dy: -16 } },
      ];
      edges = [
        { from: 'x1', to: 'x2', arrowEnd: true },
        { from: 'y1', to: 'y2', arrowEnd: true },
        { from: 'O', to: 'p30', dashed: true },
        { from: 'O', to: 'p45', dashed: true },
        { from: 'O', to: 'p60', dashed: true },
      ];
      arcs = [
        {
          centerId: 'O',
          rx: r,
          ry: r,
          rotation: 0,
          startAngle: 0,
          endAngle: Math.PI * 2,
          dashed: false,
        },
      ];
      break;
    }

    case 'pyramid-tri': {
      vertices = [
        { id: 'S', x: -18, y: -115, label: 'S', labelOffset: { dx: 0, dy: -16 } },
        { id: 'A', x: -110, y: 65, label: 'A', labelOffset: { dx: -14, dy: 6 } },
        { id: 'B', x: 15, y: 110, label: 'B', labelOffset: { dx: 0, dy: 16 } },
        { id: 'C', x: 115, y: 50, label: 'C', labelOffset: { dx: 14, dy: 4 } },
      ];
      edges = [
        { from: 'S', to: 'A' },
        { from: 'S', to: 'B' },
        { from: 'S', to: 'C' },
        { from: 'A', to: 'B' },
        { from: 'B', to: 'C' },
        { from: 'A', to: 'C', dashed: true },
      ];
      break;
    }

    case 'pyramid-quad': {
      vertices = [
        { id: 'S', x: -45, y: -120, label: 'S', labelOffset: { dx: 0, dy: -16 } },
        { id: 'A', x: -55, y: 20, label: 'A', labelOffset: { dx: -14, dy: -8 } },
        { id: 'B', x: -125, y: 95, label: 'B', labelOffset: { dx: -14, dy: 8 } },
        { id: 'C', x: 65, y: 95, label: 'C', labelOffset: { dx: 14, dy: 8 } },
        { id: 'D', x: 135, y: 20, label: 'D', labelOffset: { dx: 14, dy: -6 } },
      ];
      edges = [
        { from: 'S', to: 'A', dashed: true },
        { from: 'A', to: 'B', dashed: true },
        { from: 'A', to: 'D', dashed: true },
        { from: 'S', to: 'B' },
        { from: 'S', to: 'C' },
        { from: 'S', to: 'D' },
        { from: 'B', to: 'C' },
        { from: 'C', to: 'D' },
      ];
      break;
    }

    case 'prism-tri': {
      vertices = [
        { id: 'Ap', x: -95, y: -95, label: "A'", labelOffset: { dx: -14, dy: -8 } },
        { id: 'Bp', x: 5, y: -55, label: "B'", labelOffset: { dx: 0, dy: -16 } },
        { id: 'Cp', x: 100, y: -95, label: "C'", labelOffset: { dx: 14, dy: -8 } },
        { id: 'A', x: -95, y: 75, label: 'A', labelOffset: { dx: -14, dy: 8 } },
        { id: 'B', x: 5, y: 115, label: 'B', labelOffset: { dx: 0, dy: 16 } },
        { id: 'C', x: 100, y: 75, label: 'C', labelOffset: { dx: 14, dy: 8 } },
      ];
      edges = [
        { from: 'Ap', to: 'Bp' },
        { from: 'Bp', to: 'Cp' },
        { from: 'Ap', to: 'Cp' },
        { from: 'Ap', to: 'A' },
        { from: 'Bp', to: 'B' },
        { from: 'Cp', to: 'C' },
        { from: 'A', to: 'B' },
        { from: 'B', to: 'C' },
        { from: 'A', to: 'C', dashed: true },
      ];
      break;
    }

    case 'prism-oblique': {
      vertices = [
        { id: 'Ap', x: -60, y: -95, label: "A'", labelOffset: { dx: -14, dy: -8 } },
        { id: 'Bp', x: 35, y: -55, label: "B'", labelOffset: { dx: 0, dy: -16 } },
        { id: 'Cp', x: 125, y: -95, label: "C'", labelOffset: { dx: 14, dy: -8 } },
        { id: 'A', x: -115, y: 75, label: 'A', labelOffset: { dx: -14, dy: 8 } },
        { id: 'B', x: -20, y: 115, label: 'B', labelOffset: { dx: 0, dy: 16 } },
        { id: 'C', x: 70, y: 75, label: 'C', labelOffset: { dx: 14, dy: 8 } },
      ];
      edges = [
        { from: 'Ap', to: 'Bp' },
        { from: 'Bp', to: 'Cp' },
        { from: 'Ap', to: 'Cp' },
        { from: 'Ap', to: 'A' },
        { from: 'Bp', to: 'B' },
        { from: 'Cp', to: 'C' },
        { from: 'A', to: 'B' },
        { from: 'B', to: 'C' },
        { from: 'A', to: 'C', dashed: true },
      ];
      break;
    }

    case 'cuboid': {
      vertices = [
        { id: 'Ap', x: -55, y: -110, label: "A'", labelOffset: { dx: -14, dy: -8 } },
        { id: 'Bp', x: -115, y: -45, label: "B'", labelOffset: { dx: -14, dy: -6 } },
        { id: 'Cp', x: 55, y: -45, label: "C'", labelOffset: { dx: 14, dy: -6 } },
        { id: 'Dp', x: 115, y: -110, label: "D'", labelOffset: { dx: 14, dy: -8 } },
        { id: 'A', x: -55, y: 45, label: 'A', labelOffset: { dx: -14, dy: -6 } },
        { id: 'B', x: -115, y: 110, label: 'B', labelOffset: { dx: -14, dy: 8 } },
        { id: 'C', x: 55, y: 110, label: 'C', labelOffset: { dx: 14, dy: 8 } },
        { id: 'D', x: 115, y: 45, label: 'D', labelOffset: { dx: 14, dy: 6 } },
      ];
      edges = [
        // Top face
        { from: 'Ap', to: 'Bp' },
        { from: 'Bp', to: 'Cp' },
        { from: 'Cp', to: 'Dp' },
        { from: 'Dp', to: 'Ap' },
        // Front vertical & bottom visible
        { from: 'Bp', to: 'B' },
        { from: 'Cp', to: 'C' },
        { from: 'Dp', to: 'D' },
        { from: 'B', to: 'C' },
        { from: 'C', to: 'D' },
        // Hidden back corner edges
        { from: 'Ap', to: 'A', dashed: true },
        { from: 'A', to: 'B', dashed: true },
        { from: 'A', to: 'D', dashed: true },
      ];
      break;
    }

    case 'cone': {
      const rx = 95;
      const ry = 32;
      vertices = [
        { id: 'S', x: 0, y: -115, label: 'S', labelOffset: { dx: 0, dy: -16 } },
        { id: 'O', x: 0, y: 70, label: 'O', labelOffset: { dx: -12, dy: 12 } },
        { id: 'L', x: -rx, y: 70, label: 'A', labelOffset: { dx: -14, dy: 4 } },
        { id: 'R', x: rx, y: 70, label: 'B', labelOffset: { dx: 14, dy: 4 } },
      ];
      edges = [
        { from: 'S', to: 'L' },
        { from: 'S', to: 'R' },
        { from: 'S', to: 'O', dashed: true },
        { from: 'O', to: 'R', dashed: true },
      ];
      arcs = [
        { centerId: 'O', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI, dashed: false },
        { centerId: 'O', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: true },
      ];
      break;
    }

    case 'cylinder': {
      const rx = 85;
      const ry = 28;
      vertices = [
        { id: 'Op', x: 0, y: -85, label: "O'", labelOffset: { dx: -14, dy: -8 } },
        { id: 'O', x: 0, y: 85, label: 'O', labelOffset: { dx: -14, dy: 10 } },
        { id: 'Lp', x: -rx, y: -85 },
        { id: 'Rp', x: rx, y: -85 },
        { id: 'L', x: -rx, y: 85 },
        { id: 'R', x: rx, y: 85 },
      ];
      edges = [
        { from: 'Lp', to: 'L' },
        { from: 'Rp', to: 'R' },
        { from: 'Op', to: 'O', dashed: true },
        { from: 'O', to: 'R', dashed: true },
      ];
      arcs = [
        { centerId: 'Op', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI * 2, dashed: false },
        { centerId: 'O', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI, dashed: false },
        { centerId: 'O', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: true },
      ];
      break;
    }

    case 'sphere':
    default: {
      const r = 105;
      const ry = 34;
      vertices = [
        { id: 'O', x: 0, y: 0, label: 'O', labelOffset: { dx: -12, dy: 12 } },
        { id: 'R', x: r, y: 0 },
      ];
      edges = [{ from: 'O', to: 'R', dashed: true }];
      arcs = [
        { centerId: 'O', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2, dashed: false },
        { centerId: 'O', rx: r, ry, rotation: 0, startAngle: 0, endAngle: Math.PI, dashed: false },
        { centerId: 'O', rx: r, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: true },
      ];
      break;
    }
  }

  const shiftedVertices = vertices.map((v) => ({
    ...v,
    x: v.x + center.x,
    y: v.y + center.y,
  }));

  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: 'stamp',
    stampType: stampId,
    zIndex,
    vertices: shiftedVertices,
    edges,
    arcs,
    color,
    strokeWidth,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

/**
 * Ungroups a composite GeometryElement (e.g. Math Stamp or polygon) into
 * independent single-edge / single-arc GeometryElements so each segment can be moved or deleted independently.
 */
export function ungroupGeometryElement(geo: GeometryElement): GeometryElement[] {
  const vMap = new Map(geo.vertices.map((v) => [v.id, v]));
  const pieces: GeometryElement[] = [];
  const seenLabeledCoords: { x: number; y: number }[] = [];
  let z = geo.zIndex;

  const claimLabel = (v: GeometryVertex): { label?: string; labelOffset?: { dx: number; dy: number } } => {
    if (!v.label) return {};
    const already = seenLabeledCoords.some((p) => Math.hypot(v.x - p.x, v.y - p.y) <= 2);
    if (already) return {};
    seenLabeledCoords.push({ x: v.x, y: v.y });
    return { label: v.label, labelOffset: v.labelOffset };
  };

  for (const edge of geo.edges) {
    const a = vMap.get(edge.from);
    const b = vMap.get(edge.to);
    if (!a || !b) continue;
    const labelA = claimLabel(a);
    const labelB = claimLabel(b);
    const piece: GeometryElement = {
      id: generateId('geo'),
      type: 'geometry',
      kind: 'polyline',
      zIndex: z++,
      vertices: [
        {
          id: 'v0',
          x: a.x,
          y: a.y,
          ...(a.hideDot ? { hideDot: true } : {}),
          ...labelA,
        },
        {
          id: 'v1',
          x: b.x,
          y: b.y,
          ...(b.hideDot ? { hideDot: true } : {}),
          ...labelB,
        },
      ],
      edges: [
        {
          from: 'v0',
          to: 'v1',
          ...(edge.color ? { color: edge.color } : {}),
          dashed: edge.dashed,
          ...(edge.dashPattern ? { dashPattern: edge.dashPattern } : {}),
          arrowEnd: edge.arrowEnd,
          arrowStart: edge.arrowStart,
          ...(edge.circleStart ? { circleStart: edge.circleStart } : {}),
        },
      ],
      color: edge.color ?? geo.color,
      strokeWidth: geo.strokeWidth,
      showVertexDots: geo.showVertexDots,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    piece.bbox = recomputeElementBBox(piece);
    pieces.push(piece);
  }

  if (geo.arcs) {
    for (const arc of geo.arcs) {
      const c = vMap.get(arc.centerId);
      if (!c) continue;
      const labelC = claimLabel(c);
      const piece: GeometryElement = {
        id: generateId('geo'),
        type: 'geometry',
        kind: 'arc',
        zIndex: z++,
        vertices: [{ id: 'c0', x: c.x, y: c.y, ...(c.hideDot ? { hideDot: true } : {}), ...labelC }],
        edges: [],
        arcs: [{ ...arc, centerId: 'c0' }],
        color: geo.color,
        strokeWidth: geo.strokeWidth,
        showVertexDots: geo.showVertexDots,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      piece.bbox = recomputeElementBBox(piece);
      pieces.push(piece);
    }
  }

  return pieces;
}
