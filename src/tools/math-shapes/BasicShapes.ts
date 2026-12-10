import type {
  GeometryArc,
  GeometryEdge,
  GeometryElement,
  GeometryVertex,
  Point,
} from '../../types/scene';
import type { BasicShapeId } from '../../types/tools';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';
import { snapPointToSpecialAngles } from './InkToShape';

export interface BasicShapeMeta {
  id: BasicShapeId;
  label: string;
  shortcut?: string;
}

export interface BasicShapeBuildOptions {
  regularSides?: number;
  showVertexDots?: boolean;
  autoHiddenDashed?: boolean;
  autoLabelStartIndex?: number;
}

export const GEOMETRY_LINES: BasicShapeMeta[] = [
  { id: 'axis-oxy', label: 'Trục tọa độ Oxy' },
  { id: 'axis-oxyz', label: 'Trục tọa độ Oxyz' },
  { id: 'trig-circle', label: 'Đường tròn lượng giác' },
];

export const GEOMETRY_VARIATION_FRAMES: BasicShapeMeta[] = [
  { id: 'bbt-2rows', label: 'Bảng biến thiên (2 hàng)' },
  { id: 'bbt-2rows-open', label: 'BBT 2 hàng (chỉ kẻ trong)' },
  { id: 'bbt-3rows', label: 'Bảng biến thiên (3 hàng)' },
  { id: 'bbt-3rows-open', label: 'BBT 3 hàng (chỉ kẻ trong)' },
];

export const GEOMETRY_PLANE_SHAPES: BasicShapeMeta[] = [
  { id: 'triangle', label: 'Tam giác', shortcut: '3' },
  { id: 'triangle-right-angle', label: 'Tam giác vuông' },
  { id: 'triangle-isosceles', label: 'Tam giác cân' },
  { id: 'triangle-equilateral', label: 'Tam giác đều' },
  { id: 'triangle-altitude', label: 'Tam giác có đường cao' },
  { id: 'square', label: 'Hình vuông', shortcut: 'Q' },
  { id: 'rect', label: 'Hình chữ nhật', shortcut: '4' },
  { id: 'parallelogram', label: 'Hình bình hành' },
  { id: 'diamond', label: 'Hình thoi' },
  { id: 'trapezoid', label: 'Hình thang' },
  { id: 'regular-polygon', label: 'Đa giác đều' },
  { id: 'circle', label: 'Đường tròn', shortcut: 'C' },
  { id: 'arc-circle', label: 'Cung tròn' },
  { id: 'semicircle', label: 'Nửa đường tròn' },
  { id: 'sector', label: 'Hình quạt' },
  { id: 'ellipse', label: 'Elip' },
  { id: 'hyperbola', label: 'Hypebol' },
  { id: 'parabola', label: 'Parabol' },
  { id: 'annulus', label: 'Hình vành khăn' },
];

export const GEOMETRY_SOLID_SHAPES: BasicShapeMeta[] = [
  { id: 'solid-pyramid-parallelogram', label: 'Hình chóp đáy hình bình hành' },
  { id: 'solid-pyramid-parallelogram-perp', label: 'Hình chóp đáy hình bình hành, SA ⊥ đáy' },
  { id: 'solid-pyramid-quad', label: 'Hình chóp đáy tứ giác' },
  { id: 'solid-pyramid-trapezoid', label: 'Hình chóp đáy hình thang' },
  { id: 'solid-pyramid-tri', label: 'Hình chóp tam giác' },
  { id: 'solid-pyramid-tri-perp', label: 'Hình chóp tam giác, SA ⊥ đáy' },
  { id: 'solid-cuboid', label: 'Hình hộp chữ nhật' },
  { id: 'solid-cube', label: 'Hình lập phương' },
  { id: 'solid-prism-tri', label: 'Lăng trụ tam giác' },
  { id: 'solid-cone', label: 'Hình nón' },
  { id: 'solid-cylinder', label: 'Hình trụ' },
  { id: 'solid-sphere', label: 'Mặt cầu' },
  { id: 'solid-octahedron', label: 'Bát diện đều' },
  { id: 'solid-prism-oblique', label: 'Lăng trụ xiên' },
  { id: 'solid-parallelepiped', label: 'Hình hộp' },
  { id: 'solid-frustum-pyramid', label: 'Hình chóp cụt' },
  { id: 'solid-frustum-cone', label: 'Hình nón cụt' },
  { id: 'solid-frustum-cylinder', label: 'Hình trụ cụt' },
  { id: 'solid-wedge-1', label: 'Hình nêm (kiểu 1)' },
  { id: 'solid-wedge-2', label: 'Hình nêm (kiểu 2)' },
  { id: 'solid-spherical-cap', label: 'Chỏm cầu' },
  { id: 'solid-plane', label: 'Mặt phẳng' },
];

/**
 * Legacy 7x3 grid exported for backward compatibility & tests.
 */
export const BASIC_SHAPES_GRID: BasicShapeMeta[] = [
  { id: 'text', label: 'Chèn chữ / Công thức' },
  { id: 'line-solid', label: 'Đoạn thẳng nét liền' },
  { id: 'line-dashed', label: 'Đoạn thẳng nét đứt' },
  { id: 'line-dashdot', label: 'Đoạn thẳng nét gạch chấm' },
  { id: 'arrow-single', label: 'Mũi tên 1 đầu' },
  { id: 'arrow-double', label: 'Mũi tên 2 đầu' },
  { id: 'line-circle-start', label: 'Đoạn có đầu tròn (Tia)' },
  { id: 'circle', label: 'Hình tròn' },
  { id: 'ellipse', label: 'Hình elip' },
  { id: 'pill', label: 'Hình viên thuốc (bo tròn)' },
  { id: 'rect', label: 'Hình chữ nhật / vuông' },
  { id: 'triangle-right', label: 'Tam giác hướng phải' },
  { id: 'triangle-equilateral', label: 'Tam giác đều' },
  { id: 'triangle-right-angle', label: 'Tam giác vuông' },
  { id: 'diamond', label: 'Hình thoi' },
  { id: 'pentagon', label: 'Ngũ giác đều' },
  { id: 'hexagon', label: 'Lục giác đều' },
  { id: 'heptagon', label: 'Thất giác đều (7 cạnh)' },
  { id: 'octagon', label: 'Bát giác đều (8 cạnh)' },
  { id: 'nonagon', label: 'Đa giác 9 cạnh' },
  { id: 'star', label: 'Ngôi sao 5 cánh' },
];

export const ALL_DRAWABLE_SHAPES: BasicShapeMeta[] = [
  ...GEOMETRY_LINES,
  ...GEOMETRY_VARIATION_FRAMES,
  ...GEOMETRY_PLANE_SHAPES,
  ...GEOMETRY_SOLID_SHAPES,
];

export function isLineBasicShape(shapeId: BasicShapeId): boolean {
  return (
    shapeId === 'line-solid' ||
    shapeId === 'line-dashed' ||
    shapeId === 'line-dashdot' ||
    shapeId === 'arrow-single' ||
    shapeId === 'arrow-double' ||
    shapeId === 'line-circle-start' ||
    shapeId === 'line-infinite' ||
    shapeId === 'ray'
  );
}

export function buildBasicShapeGeometry(
  shapeId: BasicShapeId,
  start: Point,
  end: Point,
  color: string,
  strokeWidth: number,
  zIndex: number,
  constrainShift = false,
  altDashed = false,
  options: BasicShapeBuildOptions = {}
): GeometryElement {
  const showVertexDots = options.showVertexDots ?? false;
  const autoHidden = (options.autoHiddenDashed ?? true) || altDashed;

  // 1. Line family
  if (isLineBasicShape(shapeId)) {
    const finalEnd = constrainShift ? snapPointToSpecialAngles(start, end) : end;
    const dashPattern: 'solid' | 'dashed' | 'dash-dot' =
      shapeId === 'line-dashdot'
        ? 'dash-dot'
        : shapeId === 'line-dashed' || altDashed
          ? 'dashed'
          : 'solid';

    let v0 = { x: start.x, y: start.y };
    let v1 = { x: finalEnd.x, y: finalEnd.y };
    const extraVertices: GeometryVertex[] = [];
    const extraEdges: GeometryEdge[] = [];

    const dxLine = finalEnd.x - start.x;
    const dyLine = finalEnd.y - start.y;
    const lineLen = Math.hypot(dxLine, dyLine);

    if (shapeId === 'line-infinite' && lineLen > 6) {
      const ux = dxLine / lineLen;
      const uy = dyLine / lineLen;
      const ext = Math.max(48, lineLen * 0.38);
      // Anchor dots at user start/end while extending line smoothly on both sides
      extraVertices.push(
        { id: 'ext0', x: start.x - ux * ext, y: start.y - uy * ext, hideDot: true },
        { id: 'ext1', x: finalEnd.x + ux * ext, y: finalEnd.y + uy * ext, hideDot: true }
      );
      extraEdges.push({ from: 'ext0', to: 'ext1', dashed: altDashed });
    } else if (shapeId === 'ray' && lineLen > 6) {
      const ux = dxLine / lineLen;
      const uy = dyLine / lineLen;
      const ext = Math.max(48, lineLen * 0.45);
      extraVertices.push({
        id: 'ext1',
        x: finalEnd.x + ux * ext,
        y: finalEnd.y + uy * ext,
        hideDot: true,
      });
      extraEdges.push({ from: 'v1', to: 'ext1', dashed: altDashed });
    }

    const vertices: GeometryVertex[] = [
      { id: 'v0', x: v0.x, y: v0.y },
      { id: 'v1', x: v1.x, y: v1.y },
      ...extraVertices,
    ];
    const edges: GeometryEdge[] = [
      {
        from: 'v0',
        to: 'v1',
        dashed: dashPattern === 'dashed',
        dashPattern,
        arrowEnd: shapeId === 'arrow-single' || shapeId === 'arrow-double',
        arrowStart: shapeId === 'arrow-double',
        circleStart: shapeId === 'line-circle-start',
      },
      ...extraEdges,
    ];

    return finalizeGeometry({
      kind: 'polyline',
      stampType: shapeId,
      vertices,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  // Compute bounding rectangle from drag [start -> end]
  let dx = end.x - start.x;
  let dy = end.y - start.y;

  const isSquareAspect =
    shapeId === 'circle' ||
    shapeId === 'trig-circle' ||
    shapeId === 'square' ||
    shapeId === 'solid-cube' ||
    shapeId === 'solid-sphere' ||
    shapeId === 'annulus' ||
    constrainShift;

  if (isSquareAspect) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    dx = (dx >= 0 ? 1 : -1) * side;
    dy = (dy >= 0 ? 1 : -1) * side;
  }

  const x0 = Math.min(start.x, start.x + dx);
  const y0 = Math.min(start.y, start.y + dy);
  const w = Math.max(12, Math.abs(dx));
  const h = Math.max(12, Math.abs(dy));
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;

  // 2. Circle / Ellipse / Arcs / Annulus / Sector / Semicircle
  if (shapeId === 'circle' || shapeId === 'ellipse') {
    const vertices: GeometryVertex[] = [{ id: 'c0', x: cx, y: cy }];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: w / 2,
        ry: h / 2,
        rotation: 0,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'ellipse',
      stampType: shapeId,
      vertices,
      edges: [],
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'annulus') {
    const rOuter = Math.min(w, h) / 2;
    const rInner = rOuter * 0.52;
    const vertices: GeometryVertex[] = [{ id: 'c0', x: cx, y: cy }];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: rOuter,
        ry: rOuter,
        rotation: 0,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: altDashed,
      },
      {
        centerId: 'c0',
        rx: rInner,
        ry: rInner,
        rotation: 0,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'ellipse',
      stampType: shapeId,
      vertices,
      edges: [],
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'arc-circle') {
    const r = Math.min(w, h) / 2;
    const arcCy = y0 + h;
    const startA = -Math.PI * 0.82;
    const endA = -Math.PI * 0.18;
    const vertices: GeometryVertex[] = [
      { id: 'c0', x: cx, y: arcCy, hideDot: true },
      { id: 'p0', x: cx + Math.cos(startA) * r, y: arcCy + Math.sin(startA) * r },
      { id: 'p1', x: cx + Math.cos(endA) * r, y: arcCy + Math.sin(endA) * r },
    ];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: r,
        ry: r,
        rotation: 0,
        startAngle: startA,
        endAngle: endA,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'arc',
      stampType: shapeId,
      vertices,
      edges: [],
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'semicircle') {
    const r = w / 2;
    const baseY = y0 + h * 0.72;
    const vertices: GeometryVertex[] = [
      { id: 'c0', x: cx, y: baseY },
      { id: 'v0', x: cx - r, y: baseY },
      { id: 'v1', x: cx + r, y: baseY },
    ];
    const edges: GeometryEdge[] = [{ from: 'v0', to: 'v1', dashed: altDashed }];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: r,
        ry: Math.min(h * 0.68, r),
        rotation: 0,
        startAngle: Math.PI,
        endAngle: Math.PI * 2,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'arc',
      stampType: shapeId,
      vertices,
      edges,
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'sector') {
    const r = Math.min(w, h) * 0.92;
    const center = { x: cx, y: y0 + h * 0.88 };
    const a0 = -Math.PI * 0.72;
    const a1 = -Math.PI * 0.28;
    const vertices: GeometryVertex[] = [
      { id: 'c0', x: center.x, y: center.y },
      { id: 'v1', x: center.x + Math.cos(a0) * r, y: center.y + Math.sin(a0) * r },
      { id: 'v2', x: center.x + Math.cos(a1) * r, y: center.y + Math.sin(a1) * r },
    ];
    const edges: GeometryEdge[] = [
      { from: 'c0', to: 'v1', dashed: altDashed },
      { from: 'c0', to: 'v2', dashed: altDashed },
    ];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: r,
        ry: r,
        rotation: 0,
        startAngle: a0,
        endAngle: a1,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'arc',
      stampType: shapeId,
      vertices,
      edges,
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  // 3. Curves: Parabola & Hyperbola
  if (shapeId === 'parabola') {
    const samples = 24;
    const vertices: GeometryVertex[] = [];
    const edges: GeometryEdge[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * 2 - 1; // -1..1
      const px = cx + t * (w / 2);
      const py = y0 + h - (1 - t * t) * h;
      const isKey = i === samples / 2;
      vertices.push({ id: `p${i}`, x: px, y: py, hideDot: !isKey });
      if (i > 0) {
        edges.push({ from: `p${i - 1}`, to: `p${i}`, dashed: altDashed });
      }
    }
    return finalizeGeometry({
      kind: 'polyline',
      stampType: shapeId,
      vertices,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'hyperbola') {
    const samples = 16;
    const a = Math.max(8, w * 0.22);
    const b = Math.max(8, h * 0.32);
    const vertices: GeometryVertex[] = [];
    const edges: GeometryEdge[] = [];
    const tMax = 1.35;
    for (const side of [-1, 1] as const) {
      const prefix = side < 0 ? 'l' : 'r';
      for (let i = 0; i <= samples; i++) {
        const t = -tMax + (i / samples) * (2 * tMax);
        const px = cx + side * a * Math.cosh(t);
        const py = cy + b * Math.sinh(t);
        const isVertex = i === samples / 2;
        vertices.push({ id: `${prefix}${i}`, x: px, y: py, hideDot: !isVertex });
        if (i > 0) {
          edges.push({ from: `${prefix}${i - 1}`, to: `${prefix}${i}`, dashed: altDashed });
        }
      }
    }
    return finalizeGeometry({
      kind: 'polyline',
      stampType: shapeId,
      vertices,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  // 4. Special 2D shapes with interior lines / right-angle marks
  if (shapeId === 'triangle-right-angle') {
    const A = { x: x0, y: y0 + h };
    const B = { x: x0 + w, y: y0 + h };
    const C = { x: x0, y: y0 };
    const m = Math.min(16, w * 0.16, h * 0.16);
    const vertices: GeometryVertex[] = [
      { id: 'v0', x: A.x, y: A.y },
      { id: 'v1', x: B.x, y: B.y },
      { id: 'v2', x: C.x, y: C.y },
      { id: 'm0', x: A.x + m, y: A.y, hideDot: true },
      { id: 'm1', x: A.x + m, y: A.y - m, hideDot: true },
      { id: 'm2', x: A.x, y: A.y - m, hideDot: true },
    ];
    const edges: GeometryEdge[] = [
      { from: 'v0', to: 'v1', dashed: altDashed },
      { from: 'v1', to: 'v2', dashed: altDashed },
      { from: 'v2', to: 'v0', dashed: altDashed },
      { from: 'm0', to: 'm1' },
      { from: 'm1', to: 'm2' },
    ];
    return finalizeGeometry({
      kind: 'polygon',
      stampType: shapeId,
      vertices,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  if (shapeId === 'triangle-altitude') {
    const apexX = x0 + w * 0.36;
    const A = { x: apexX, y: y0 };
    const B = { x: x0, y: y0 + h };
    const C = { x: x0 + w, y: y0 + h };
    const H = { x: apexX, y: y0 + h };
    const m = Math.min(14, w * 0.14, h * 0.14);
    const vertices: GeometryVertex[] = [
      { id: 'v0', x: A.x, y: A.y },
      { id: 'v1', x: B.x, y: B.y },
      { id: 'v2', x: C.x, y: C.y },
      { id: 'v3', x: H.x, y: H.y },
      { id: 'm0', x: H.x + m, y: H.y, hideDot: true },
      { id: 'm1', x: H.x + m, y: H.y - m, hideDot: true },
      { id: 'm2', x: H.x, y: H.y - m, hideDot: true },
    ];
    const edges: GeometryEdge[] = [
      { from: 'v0', to: 'v1', dashed: altDashed },
      { from: 'v1', to: 'v2', dashed: altDashed },
      { from: 'v2', to: 'v0', dashed: altDashed },
      { from: 'v0', to: 'v3', dashed: true },
      { from: 'm0', to: 'm1' },
      { from: 'm1', to: 'm2' },
    ];
    return finalizeGeometry({
      kind: 'polygon',
      stampType: shapeId,
      vertices,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  // 4b. Unlabelled Coordinate Axes (Oxy / Oxyz)
  if (shapeId === 'axis-oxy') {
    const axisVerts: GeometryVertex[] = [
      { id: 'x1', x: x0, y: cy, hideDot: true },
      { id: 'x2', x: x0 + w, y: cy, hideDot: true },
      { id: 'y1', x: cx, y: y0 + h, hideDot: true },
      { id: 'y2', x: cx, y: y0, hideDot: true },
    ];
    return finalizeGeometry({
      kind: 'stamp',
      stampType: 'axis-oxy',
      vertices: axisVerts,
      edges: [
        { from: 'x1', to: 'x2', arrowEnd: true },
        { from: 'y1', to: 'y2', arrowEnd: true },
      ],
      color,
      strokeWidth,
      zIndex,
      showVertexDots: false,
    });
  }
  if (shapeId === 'axis-oxyz') {
    // Đảm bảo góc giữa Ox và Oy luôn đúng 135° (tia Ox hợp phương -Oy góc 45° xuống dưới-trái)
    const ox = x0 + w * 0.42;
    const oy = y0 + h * 0.56;
    const d = Math.max(8, Math.min(ox - x0, y0 + h - oy));
    const axisVerts: GeometryVertex[] = [
      { id: 'o', x: ox, y: oy, hideDot: true },
      { id: 'xEnd', x: ox - d, y: oy + d, hideDot: true },
      { id: 'yEnd', x: x0 + w, y: oy, hideDot: true },
      { id: 'zEnd', x: ox, y: y0, hideDot: true },
    ];
    return finalizeGeometry({
      kind: 'stamp',
      stampType: 'axis-oxyz',
      vertices: axisVerts,
      edges: [
        { from: 'o', to: 'xEnd', arrowEnd: true },
        { from: 'o', to: 'yEnd', arrowEnd: true },
        { from: 'o', to: 'zEnd', arrowEnd: true },
      ],
      color,
      strokeWidth,
      zIndex,
      showVertexDots: false,
    });
  }

  if (shapeId === 'trig-circle') {
    const r = Math.min(w, h) * 0.36;
    const vertices: GeometryVertex[] = [
      { id: 'c0', x: cx, y: cy, hideDot: true },
      { id: 'x1', x: x0, y: cy, hideDot: true },
      { id: 'x2', x: x0 + w, y: cy, hideDot: true },
      { id: 'y1', x: cx, y: y0 + h, hideDot: true },
      { id: 'y2', x: cx, y: y0, hideDot: true },
    ];
    const arcs: GeometryArc[] = [
      {
        centerId: 'c0',
        rx: r,
        ry: r,
        rotation: 0,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed: altDashed,
      },
    ];
    return finalizeGeometry({
      kind: 'stamp',
      stampType: 'trig-circle',
      vertices,
      edges: [
        { from: 'x1', to: 'x2', arrowEnd: true, dashed: altDashed },
        { from: 'y1', to: 'y2', arrowEnd: true, dashed: altDashed },
      ],
      arcs,
      color,
      strokeWidth,
      zIndex,
      showVertexDots: false,
    });
  }

  // 4c. Blank Variation Table Frames (2 / 3 rows — full frame or open inner lines only)
  if (
    shapeId === 'bbt-2rows' ||
    shapeId === 'bbt-2rows-open' ||
    shapeId === 'bbt-3rows' ||
    shapeId === 'bbt-3rows-open'
  ) {
    const hasOuterFrame = shapeId === 'bbt-2rows' || shapeId === 'bbt-3rows';
    const isTwoRows = shapeId === 'bbt-2rows' || shapeId === 'bbt-2rows-open';
    const headerW = Math.min(w * 0.35, Math.min(72, Math.max(24, w * 0.14)));
    const verts: GeometryVertex[] = [
      { id: 'ht', x: x0 + headerW, y: y0, hideDot: true },
      { id: 'hb', x: x0 + headerW, y: y0 + h, hideDot: true },
    ];
    const edges: GeometryEdge[] = [{ from: 'ht', to: 'hb' }];
    if (hasOuterFrame) {
      verts.push(
        { id: 'tl', x: x0, y: y0, hideDot: true },
        { id: 'tr', x: x0 + w, y: y0, hideDot: true },
        { id: 'br', x: x0 + w, y: y0 + h, hideDot: true },
        { id: 'bl', x: x0, y: y0 + h, hideDot: true }
      );
      edges.push(
        { from: 'tl', to: 'tr' },
        { from: 'tr', to: 'br' },
        { from: 'br', to: 'bl' },
        { from: 'bl', to: 'tl' }
      );
    }
    if (isTwoRows) {
      const y1 = y0 + h * 0.45;
      verts.push(
        { id: 'r1l', x: x0, y: y1, hideDot: true },
        { id: 'r1r', x: x0 + w, y: y1, hideDot: true }
      );
      edges.push({ from: 'r1l', to: 'r1r' });
    } else {
      const y1 = y0 + h * 0.24;
      const y2 = y0 + h * 0.48;
      verts.push(
        { id: 'r1l', x: x0, y: y1, hideDot: true },
        { id: 'r1r', x: x0 + w, y: y1, hideDot: true },
        { id: 'r2l', x: x0, y: y2, hideDot: true },
        { id: 'r2r', x: x0 + w, y: y2, hideDot: true }
      );
      edges.push(
        { from: 'r1l', to: 'r1r' },
        { from: 'r2l', to: 'r2r' }
      );
    }
    return finalizeGeometry({
      kind: 'stamp',
      stampType: shapeId,
      vertices: verts,
      edges,
      color,
      strokeWidth,
      zIndex,
      showVertexDots: false,
    });
  }

  // 5. 3D Solid Geometry shapes (drawn directly within [x0..x0+w, y0..y0+h])
  if (shapeId.startsWith('solid-')) {
    return buildSolidBasicShape(shapeId, x0, y0, w, h, color, strokeWidth, zIndex, {
      showVertexDots,
      autoHidden,
      autoLabelStartIndex: options.autoLabelStartIndex,
    });
  }

  // 6. Standard Polygons & Pills
  let pts: Point[];
  let cornerRadius: number | undefined;

  switch (shapeId) {
    case 'pill':
      cornerRadius = Math.min(w, h) / 2;
      pts = [
        { x: x0, y: y0 },
        { x: x0 + w, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    case 'square':
    case 'rect':
      pts = [
        { x: x0, y: y0 },
        { x: x0 + w, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    case 'parallelogram': {
      const skew = w * 0.24;
      pts = [
        { x: x0 + skew, y: y0 },
        { x: x0 + w, y: y0 },
        { x: x0 + w - skew, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    }
    case 'trapezoid': {
      const inset = w * 0.2;
      pts = [
        { x: x0 + inset, y: y0 },
        { x: x0 + w - inset, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    }
    case 'triangle':
      pts = [
        { x: x0 + w * 0.34, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    case 'triangle-right':
      pts = [
        { x: x0, y: y0 },
        { x: x0 + w, y: y0 + h / 2 },
        { x: x0, y: y0 + h },
      ];
      break;
    case 'triangle-isosceles':
    case 'triangle-equilateral':
      pts = [
        { x: cx, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
      break;
    case 'diamond':
      pts = [
        { x: cx, y: y0 },
        { x: x0 + w, y: cy },
        { x: cx, y: y0 + h },
        { x: x0, y: cy },
      ];
      break;
    case 'regular-polygon':
      pts = regularPolygonPoints(
        cx,
        cy,
        w / 2,
        h / 2,
        Math.max(3, Math.min(12, options.regularSides ?? 5)),
        -Math.PI / 2
      );
      break;
    case 'pentagon':
      pts = regularPolygonPoints(cx, cy, w / 2, h / 2, 5, -Math.PI / 2);
      break;
    case 'hexagon':
      pts = regularPolygonPoints(cx, cy, w / 2, h / 2, 6, 0);
      break;
    case 'heptagon':
      pts = regularPolygonPoints(cx, cy, w / 2, h / 2, 7, -Math.PI / 2);
      break;
    case 'octagon':
      pts = regularPolygonPoints(cx, cy, w / 2, h / 2, 8, Math.PI / 8);
      break;
    case 'nonagon':
      pts = regularPolygonPoints(cx, cy, w / 2, h / 2, 9, -Math.PI / 2);
      break;
    case 'star':
      pts = starPoints(cx, cy, w / 2, h / 2, 5);
      break;
    default:
      pts = [
        { x: x0, y: y0 },
        { x: x0 + w, y: y0 },
        { x: x0 + w, y: y0 + h },
        { x: x0, y: y0 + h },
      ];
  }

  const vertices: GeometryVertex[] = pts.map((p, idx) => ({
    id: `v${idx}`,
    x: p.x,
    y: p.y,
  }));
  const edges = pts.map((_, idx) => ({
    from: `v${idx}`,
    to: `v${(idx + 1) % pts.length}`,
    dashed: altDashed,
  }));

  return finalizeGeometry({
    kind: 'polygon',
    stampType: shapeId,
    vertices,
    edges,
    cornerRadius,
    color,
    strokeWidth,
    zIndex,
    showVertexDots,
    autoLabelStartIndex: options.autoLabelStartIndex,
  });
}

function buildSolidBasicShape(
  shapeId: BasicShapeId,
  x0: number,
  y0: number,
  w: number,
  h: number,
  color: string,
  strokeWidth: number,
  zIndex: number,
  opts: { showVertexDots: boolean; autoHidden: boolean; autoLabelStartIndex?: number }
): GeometryElement {
  const dash = opts.autoHidden;
  const vertices: GeometryVertex[] = [];
  const edges: GeometryEdge[] = [];
  const arcs: GeometryArc[] = [];
  const addV = (id: string, nx: number, ny: number, hideDot = false) => {
    vertices.push({ id, x: x0 + nx * w, y: y0 + ny * h, hideDot });
  };
  const addE = (from: string, to: string, dashed = false) => {
    edges.push({ from, to, dashed });
  };

  switch (shapeId) {
    case 'solid-pyramid-parallelogram': {
      addV('s', 0.48, 0.04);
      addV('a', 0.24, 0.66);
      addV('b', 0.04, 0.96);
      addV('c', 0.76, 0.96);
      addV('d', 0.96, 0.66);
      addV('o', 0.5, 0.81);
      addE('s', 'a', dash);
      addE('a', 'b', dash);
      addE('a', 'd', dash);
      addE('a', 'c', dash);
      addE('b', 'd', dash);
      addE('s', 'o', dash);
      addE('s', 'b');
      addE('s', 'c');
      addE('s', 'd');
      addE('b', 'c');
      addE('c', 'd');
      break;
    }
    case 'solid-pyramid-parallelogram-perp': {
      addV('s', 0.24, 0.06);
      addV('a', 0.24, 0.66);
      addV('b', 0.04, 0.96);
      addV('c', 0.76, 0.96);
      addV('d', 0.96, 0.66);
      // Right angle mark at A
      addV('m0', 0.24, 0.58, true);
      addV('m1', 0.32, 0.58, true);
      addV('m2', 0.32, 0.66, true);
      addE('s', 'a', dash);
      addE('a', 'b', dash);
      addE('a', 'd', dash);
      addE('m0', 'm1');
      addE('m1', 'm2');
      addE('s', 'b');
      addE('s', 'c');
      addE('s', 'd');
      addE('b', 'c');
      addE('c', 'd');
      break;
    }
    case 'solid-pyramid-quad': {
      addV('s', 0.45, 0.04);
      addV('a', 0.28, 0.64);
      addV('b', 0.04, 0.88);
      addV('c', 0.6, 0.96);
      addV('d', 0.96, 0.72);
      addE('s', 'a', dash);
      addE('a', 'b', dash);
      addE('a', 'd', dash);
      addE('s', 'b');
      addE('s', 'c');
      addE('s', 'd');
      addE('b', 'c');
      addE('c', 'd');
      break;
    }
    case 'solid-pyramid-trapezoid': {
      addV('s', 0.44, 0.04);
      addV('a', 0.26, 0.64);
      addV('d', 0.72, 0.64);
      addV('b', 0.04, 0.96);
      addV('c', 0.96, 0.96);
      addE('s', 'a', dash);
      addE('a', 'b', dash);
      addE('a', 'd', dash);
      addE('s', 'b');
      addE('s', 'c');
      addE('s', 'd');
      addE('b', 'c');
      addE('c', 'd');
      break;
    }
    case 'solid-pyramid-tri': {
      addV('s', 0.44, 0.04);
      addV('a', 0.04, 0.76);
      addV('c', 0.96, 0.76);
      addV('b', 0.48, 0.96);
      addE('a', 'c', dash);
      addE('s', 'a');
      addE('s', 'b');
      addE('s', 'c');
      addE('a', 'b');
      addE('b', 'c');
      break;
    }
    case 'solid-pyramid-tri-perp': {
      addV('s', 0.16, 0.06);
      addV('a', 0.16, 0.74);
      addV('c', 0.96, 0.74);
      addV('b', 0.48, 0.96);
      addV('m0', 0.16, 0.66, true);
      addV('m1', 0.24, 0.66, true);
      addV('m2', 0.24, 0.74, true);
      addE('a', 'c', dash);
      addE('m0', 'm1');
      addE('m1', 'm2');
      addE('s', 'a');
      addE('s', 'b');
      addE('s', 'c');
      addE('a', 'b');
      addE('b', 'c');
      break;
    }
    case 'solid-cuboid':
    case 'solid-cube': {
      const dx = 0.24;
      const dy = 0.2;
      addV('a1', dx, 0);
      addV('b1', 1, 0);
      addV('c1', 1 - dx, dy);
      addV('d1', 0, dy);
      addV('a', dx, 1 - dy);
      addV('b', 1, 1 - dy);
      addV('c', 1 - dx, 1);
      addV('d', 0, 1);
      addE('a1', 'b1');
      addE('b1', 'c1');
      addE('c1', 'd1');
      addE('d1', 'a1');
      addE('d1', 'd');
      addE('c1', 'c');
      addE('b1', 'b');
      addE('d', 'c');
      addE('c', 'b');
      addE('a1', 'a', dash);
      addE('a', 'd', dash);
      addE('a', 'b', dash);
      break;
    }
    case 'solid-parallelepiped': {
      const sx = 0.14;
      const dx = 0.22;
      const dy = 0.22;
      addV('a1', sx + dx, 0);
      addV('b1', 1, 0);
      addV('c1', 1 - dx, dy);
      addV('d1', sx, dy);
      addV('a', dx, 1 - dy);
      addV('b', 1 - sx, 1 - dy);
      addV('c', 1 - sx - dx, 1);
      addV('d', 0, 1);
      addE('a1', 'b1');
      addE('b1', 'c1');
      addE('c1', 'd1');
      addE('d1', 'a1');
      addE('d1', 'd');
      addE('c1', 'c');
      addE('b1', 'b');
      addE('d', 'c');
      addE('c', 'b');
      addE('a1', 'a', dash);
      addE('a', 'd', dash);
      addE('a', 'b', dash);
      break;
    }
    case 'solid-prism-tri': {
      addV('a1', 0.06, 0.04);
      addV('b1', 0.94, 0.04);
      addV('c1', 0.45, 0.26);
      addV('a', 0.06, 0.74);
      addV('b', 0.94, 0.74);
      addV('c', 0.45, 0.96);
      addE('a1', 'b1');
      addE('b1', 'c1');
      addE('c1', 'a1');
      addE('a1', 'a');
      addE('b1', 'b');
      addE('c1', 'c');
      addE('a', 'c');
      addE('c', 'b');
      addE('a', 'b', dash);
      break;
    }
    case 'solid-prism-oblique': {
      addV('a1', 0.24, 0.04);
      addV('b1', 0.98, 0.04);
      addV('c1', 0.62, 0.26);
      addV('a', 0.02, 0.74);
      addV('b', 0.76, 0.74);
      addV('c', 0.4, 0.96);
      addE('a1', 'b1');
      addE('b1', 'c1');
      addE('c1', 'a1');
      addE('a1', 'a');
      addE('b1', 'b');
      addE('c1', 'c');
      addE('a', 'c');
      addE('c', 'b');
      addE('a', 'b', dash);
      break;
    }
    case 'solid-cone': {
      const rx = w * 0.46;
      const ry = Math.max(8, h * 0.14);
      const baseY = y0 + h - ry;
      const cx = x0 + w / 2;
      vertices.push(
        { id: 's', x: cx, y: y0 + 4 },
        { id: 'o', x: cx, y: baseY },
        { id: 'l', x: cx - rx, y: baseY },
        { id: 'r', x: cx + rx, y: baseY }
      );
      addE('s', 'l');
      addE('s', 'r');
      addE('s', 'o', dash);
      addE('o', 'r', dash);
      arcs.push(
        { centerId: 'o', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
        { centerId: 'o', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: dash }
      );
      break;
    }
    case 'solid-cylinder': {
      const rx = w * 0.44;
      const ry = Math.max(8, h * 0.13);
      const cx = x0 + w / 2;
      const ty = y0 + ry;
      const by = y0 + h - ry;
      vertices.push(
        { id: 'o1', x: cx, y: ty },
        { id: 'o2', x: cx, y: by },
        { id: 'tl', x: cx - rx, y: ty },
        { id: 'tr', x: cx + rx, y: ty },
        { id: 'bl', x: cx - rx, y: by },
        { id: 'br', x: cx + rx, y: by }
      );
      addE('tl', 'bl');
      addE('tr', 'br');
      addE('o1', 'o2', dash);
      arcs.push(
        { centerId: 'o1', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 },
        { centerId: 'o2', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
        { centerId: 'o2', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: dash }
      );
      break;
    }
    case 'solid-sphere': {
      const r = Math.min(w, h) / 2;
      const cx = x0 + w / 2;
      const cy = y0 + h / 2;
      vertices.push({ id: 'o', x: cx, y: cy });
      arcs.push(
        { centerId: 'o', rx: r, ry: r, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 },
        { centerId: 'o', rx: r, ry: r * 0.3, rotation: 0, startAngle: 0, endAngle: Math.PI },
        {
          centerId: 'o',
          rx: r,
          ry: r * 0.3,
          rotation: 0,
          startAngle: Math.PI,
          endAngle: Math.PI * 2,
          dashed: dash,
        }
      );
      break;
    }
    case 'solid-octahedron': {
      addV('t', 0.5, 0.02);
      addV('b', 0.5, 0.98);
      addV('v0', 0.24, 0.42);
      addV('v1', 0.04, 0.56);
      addV('v2', 0.76, 0.58);
      addV('v3', 0.96, 0.44);
      addE('t', 'v1');
      addE('t', 'v2');
      addE('t', 'v3');
      addE('b', 'v1');
      addE('b', 'v2');
      addE('b', 'v3');
      addE('v1', 'v2');
      addE('v2', 'v3');
      addE('t', 'v0', dash);
      addE('b', 'v0', dash);
      addE('v0', 'v1', dash);
      addE('v0', 'v3', dash);
      break;
    }
    case 'solid-frustum-pyramid': {
      addV('a1', 0.32, 0.04);
      addV('b1', 0.68, 0.04);
      addV('c1', 0.78, 0.2);
      addV('d1', 0.22, 0.2);
      addV('a', 0.2, 0.68);
      addV('b', 0.8, 0.68);
      addV('c', 0.96, 0.96);
      addV('d', 0.04, 0.96);
      addE('a1', 'b1');
      addE('b1', 'c1');
      addE('c1', 'd1');
      addE('d1', 'a1');
      addE('d1', 'd');
      addE('c1', 'c');
      addE('b1', 'b');
      addE('d', 'c');
      addE('c', 'b');
      addE('a1', 'a', dash);
      addE('a', 'd', dash);
      addE('a', 'b', dash);
      break;
    }
    case 'solid-frustum-cone': {
      const rxTop = w * 0.26;
      const ryTop = Math.max(6, h * 0.09);
      const rxBot = w * 0.46;
      const ryBot = Math.max(8, h * 0.14);
      const cx = x0 + w / 2;
      const ty = y0 + ryTop;
      const by = y0 + h - ryBot;
      vertices.push(
        { id: 'o1', x: cx, y: ty },
        { id: 'o2', x: cx, y: by },
        { id: 'tl', x: cx - rxTop, y: ty },
        { id: 'tr', x: cx + rxTop, y: ty },
        { id: 'bl', x: cx - rxBot, y: by },
        { id: 'br', x: cx + rxBot, y: by }
      );
      addE('tl', 'bl');
      addE('tr', 'br');
      addE('o1', 'o2', dash);
      arcs.push(
        { centerId: 'o1', rx: rxTop, ry: ryTop, rotation: 0, startAngle: 0, endAngle: Math.PI * 2 },
        { centerId: 'o2', rx: rxBot, ry: ryBot, rotation: 0, startAngle: 0, endAngle: Math.PI },
        {
          centerId: 'o2',
          rx: rxBot,
          ry: ryBot,
          rotation: 0,
          startAngle: Math.PI,
          endAngle: Math.PI * 2,
          dashed: dash,
        }
      );
      break;
    }
    case 'solid-frustum-cylinder': {
      const rx = w * 0.44;
      const ry = Math.max(8, h * 0.13);
      const cx = x0 + w / 2;
      const tyLeft = y0 + ry * 1.9;
      const tyRight = y0 + ry * 0.9;
      const by = y0 + h - ry;
      vertices.push(
        { id: 'o1', x: cx, y: (tyLeft + tyRight) / 2 },
        { id: 'o2', x: cx, y: by },
        { id: 'tl', x: cx - rx, y: tyLeft },
        { id: 'tr', x: cx + rx, y: tyRight },
        { id: 'bl', x: cx - rx, y: by },
        { id: 'br', x: cx + rx, y: by }
      );
      addE('tl', 'bl');
      addE('tr', 'br');
      const tilt = Math.atan2(tyRight - tyLeft, rx * 2);
      const rxTop = Math.hypot(rx, (tyRight - tyLeft) / 2);
      arcs.push(
        { centerId: 'o1', rx: rxTop, ry, rotation: tilt, startAngle: 0, endAngle: Math.PI * 2 },
        { centerId: 'o2', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
        { centerId: 'o2', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: dash }
      );
      break;
    }
    case 'solid-wedge-1': {
      addV('a', 0.24, 0.08);
      addV('b', 0.88, 0.08);
      addV('c', 0.04, 0.92);
      addV('d', 0.72, 0.92);
      addV('e', 0.34, 0.66);
      addV('f', 0.96, 0.66);
      addE('a', 'b');
      addE('a', 'c');
      addE('b', 'd');
      addE('b', 'f');
      addE('c', 'd');
      addE('d', 'f');
      addE('a', 'e', dash);
      addE('c', 'e', dash);
      addE('e', 'f', dash);
      break;
    }
    case 'solid-wedge-2': {
      addV('a', 0.28, 0.04);
      addV('b', 0.28, 0.74);
      addV('c', 0.96, 0.74);
      addV('d', 0.04, 0.3);
      addV('e', 0.04, 0.96);
      addV('f', 0.72, 0.96);
      addE('a', 'd');
      addE('d', 'e');
      addE('e', 'f');
      addE('f', 'c');
      addE('c', 'a');
      addE('d', 'f');
      addE('a', 'b', dash);
      addE('b', 'e', dash);
      addE('b', 'c', dash);
      break;
    }
    case 'solid-spherical-cap': {
      const rx = w * 0.46;
      const ry = Math.max(8, h * 0.16);
      const cx = x0 + w / 2;
      const baseY = y0 + h - ry;
      vertices.push({ id: 'o', x: cx, y: baseY });
      arcs.push(
        { centerId: 'o', rx, ry: Math.max(ry, h - ry), rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2 },
        { centerId: 'o', rx, ry, rotation: 0, startAngle: 0, endAngle: Math.PI },
        { centerId: 'o', rx, ry, rotation: 0, startAngle: Math.PI, endAngle: Math.PI * 2, dashed: dash }
      );
      break;
    }
    case 'solid-plane':
    default: {
      const skew = w * 0.26;
      addV('v0', skew / w, 0.15);
      addV('v1', 1, 0.15);
      addV('v2', 1 - skew / w, 0.85);
      addV('v3', 0, 0.85);
      addE('v0', 'v1');
      addE('v1', 'v2');
      addE('v2', 'v3');
      addE('v3', 'v0');
      break;
    }
  }

  return finalizeGeometry({
    kind: 'stamp',
    stampType: shapeId,
    vertices,
    edges,
    arcs: arcs.length > 0 ? arcs : undefined,
    color,
    strokeWidth,
    zIndex,
    showVertexDots: opts.showVertexDots,
    autoLabelStartIndex: opts.autoLabelStartIndex,
  });
}

function finalizeGeometry(params: {
  kind: GeometryElement['kind'];
  stampType?: string;
  vertices: GeometryVertex[];
  edges: GeometryEdge[];
  arcs?: GeometryArc[];
  cornerRadius?: number;
  color: string;
  strokeWidth: number;
  zIndex: number;
  showVertexDots: boolean;
  autoLabelStartIndex?: number;
}): GeometryElement {
  const vertices = applyAutoLabels(params.vertices, params.autoLabelStartIndex);
  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: params.kind,
    stampType: params.stampType,
    zIndex: params.zIndex,
    vertices,
    edges: params.edges,
    arcs: params.arcs,
    color: params.color,
    strokeWidth: params.strokeWidth,
    cornerRadius: params.cornerRadius,
    showVertexDots: params.showVertexDots,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

export function countLabelableVertices(geo: GeometryElement): number {
  return geo.vertices.filter((v) => !v.hideDot).length;
}

function applyAutoLabels(
  vertices: GeometryVertex[],
  startIndex?: number
): GeometryVertex[] {
  if (startIndex === undefined) return vertices;
  let idx = startIndex;
  const sumY = vertices.reduce((acc, v) => acc + v.y, 0) / Math.max(1, vertices.length);
  const sumX = vertices.reduce((acc, v) => acc + v.x, 0) / Math.max(1, vertices.length);

  return vertices.map((v) => {
    if (v.hideDot || v.label) return v;
    const letter = formatPointLetter(idx++);
    const dx = v.x < sumX - 6 ? -12 : v.x > sumX + 6 ? 12 : 0;
    const dy = v.y <= sumY ? -14 : 15;
    return {
      ...v,
      label: letter,
      labelOffset: { dx, dy },
    };
  });
}

function formatPointLetter(idx: number): string {
  const letter = String.fromCharCode(65 + (idx % 26));
  const cycle = Math.floor(idx / 26);
  return cycle === 0 ? letter : `${letter}${cycle}`;
}

function regularPolygonPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  startAngleRad: number
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const a = startAngleRad + (i * Math.PI * 2) / sides;
    pts.push({
      x: cx + Math.cos(a) * rx,
      y: cy + Math.sin(a) * ry,
    });
  }
  return pts;
}

function starPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  spikes: number
): Point[] {
  const pts: Point[] = [];
  const innerRatio = 0.42;
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / spikes;
    const rFactor = i % 2 === 0 ? 1 : innerRatio;
    pts.push({
      x: cx + Math.cos(a) * rx * rFactor,
      y: cy + Math.sin(a) * ry * rFactor,
    });
  }
  return pts;
}
