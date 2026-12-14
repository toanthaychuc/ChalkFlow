import type { GeometryElement, GeometryVertex, Point, StrokePoint } from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';

export interface InkToShapeResult {
  recognized: boolean;
  shapeName: string;
  element?: GeometryElement;
}

export interface CardinalAngleSnapResult {
  point: Point;
  snappedAngleDeg: number | null;
}

const CARDINAL_45_TARGETS = [0, 45, 90, 135, 180, -45, -90, -135, -180] as const;

/**
 * Snaps an endpoint relative to anchor when its direction is close to
 * horizontal (0/180), vertical (+/-90), or 45-degree diagonals (+/-45, +/-135).
 */
export function snapLineToCardinal45(
  anchor: Point,
  cursor: Point,
  thresholdDeg = 3,
  maxPerpDist = 12
): CardinalAngleSnapResult {
  const dx = cursor.x - anchor.x;
  const dy = cursor.y - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) {
    return { point: cursor, snappedAngleDeg: null };
  }

  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  let bestTarget: number | null = null;
  let bestDiff = thresholdDeg;

  for (const target of CARDINAL_45_TARGETS) {
    const diff = Math.abs(angleDeg - target);
    if (diff <= bestDiff) {
      bestDiff = diff;
      bestTarget = target;
    }
  }

  if (bestTarget === null) {
    return { point: cursor, snappedAngleDeg: null };
  }

  const ux =
    bestTarget === 0
      ? 1
      : bestTarget === 180 || bestTarget === -180
        ? -1
        : bestTarget === 90 || bestTarget === -90
          ? 0
          : Math.cos((bestTarget * Math.PI) / 180);
  const uy =
    bestTarget === 90
      ? 1
      : bestTarget === -90
        ? -1
        : bestTarget === 0 || bestTarget === 180 || bestTarget === -180
          ? 0
          : Math.sin((bestTarget * Math.PI) / 180);

  const projLen = Math.max(8, dx * ux + dy * uy);
  const perpDist = Math.abs(-uy * dx + ux * dy);
  if (perpDist > maxPerpDist) {
    return { point: cursor, snappedAngleDeg: null };
  }
  const normalizedDeg = ((bestTarget % 180) + 180) % 180;

  return {
    point: {
      x: anchor.x + ux * projLen,
      y: anchor.y + uy * projLen,
    },
    snappedAngleDeg: normalizedDeg,
  };
}

/**
 * Recognizes geometric primitives from a single freehand stroke held stationary at the end:
 * - Line segment (optionally with arrowhead)
 * - Triangle
 * - Rectangle / Square
 * - Parallelogram
 * - Circle / Ellipse
 */
export function recognizeInkToShape(
  rawPoints: StrokePoint[],
  color: string,
  strokeWidth: number,
  dashed: boolean,
  zIndex: number
): InkToShapeResult {
  if (rawPoints.length < 4) {
    return { recognized: false, shapeName: '' };
  }

  const pts = resamplePoints(rawPoints, 6);
  const start = pts[0];
  const end = pts[pts.length - 1];
  const pathLength = computePathLength(pts);
  if (pathLength < 25) {
    return { recognized: false, shapeName: '' };
  }

  const chordDist = Math.hypot(end.x - start.x, end.y - start.y);
  const bbox = getPointsBounds(pts);
  const bw = bbox.maxX - bbox.minX;
  const bh = bbox.maxY - bbox.minY;
  const diag = Math.hypot(bw, bh);

  // 1. Check Open Stroke -> Arrow or Straight Line
  const isClosed = chordDist < Math.max(26, diag * 0.24) && pathLength > chordDist * 1.8;

  if (!isClosed) {
    // Check for arrow head at the end of a mostly straight line
    const arrowCheck = detectArrowStroke(pts);
    if (arrowCheck) {
      const geo = makePolylineElement(
        arrowCheck.start,
        arrowCheck.tip,
        color,
        strokeWidth,
        dashed,
        true,
        zIndex
      );
      return { recognized: true, shapeName: 'Mũi tên', element: geo };
    }

    // Check straight line deviation
    const maxDev = maxLineDeviation(pts, start, end);
    if (chordDist >= 25 && maxDev <= Math.max(14, chordDist * 0.085)) {
      const snappedEnd = snapLineToCardinal45(start, end, 3, 12).point;
      const geo = makePolylineElement(start, snappedEnd, color, strokeWidth, dashed, false, zIndex);
      return { recognized: true, shapeName: 'Đoạn thẳng', element: geo };
    }

    return { recognized: false, shapeName: '' };
  }

  // 2. Closed Shape -> Distinguish Circle/Ellipse vs Polygon (Triangle, Rectangle, Parallelogram)
  const closedPts = [...pts, pts[0]];
  const simplified = rdpSimplify(closedPts, Math.max(10, diag * 0.055));
  // Remove duplicated closing point
  const corners =
    simplified.length > 1 &&
    Math.hypot(
      simplified[0].x - simplified[simplified.length - 1].x,
      simplified[0].y - simplified[simplified.length - 1].y
    ) < 16
      ? simplified.slice(0, -1)
      : simplified;

  // Compute ellipse / circle fit error first
  const circleScore = evaluateCircleOrEllipseFit(pts, bbox);
  if (circleScore.isEllipse && corners.length >= 5) {
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const rx = circleScore.isCircle ? (bw + bh) / 4 : bw / 2;
    const ry = circleScore.isCircle ? (bw + bh) / 4 : bh / 2;
    const geo = makeEllipseElement(cx, cy, Math.max(10, rx), Math.max(10, ry), color, strokeWidth, dashed, zIndex);
    return {
      recognized: true,
      shapeName: circleScore.isCircle ? 'Hình tròn' : 'Hình elip',
      element: geo,
    };
  }

  // Try polygon corner extraction if corners are 3 or 4
  const polyCorners = refinePolygonCorners(pts, diag);
  if (polyCorners.length === 3) {
    const geo = makePolygonElement(polyCorners, color, strokeWidth, dashed, 'polygon', zIndex);
    return { recognized: true, shapeName: 'Tam giác', element: geo };
  }

  if (polyCorners.length === 4) {
    const classified = classifyQuadrilateral(polyCorners);
    const geo = makePolygonElement(classified.points, color, strokeWidth, dashed, 'polygon', zIndex);
    return { recognized: true, shapeName: classified.name, element: geo };
  }

  // Fallback to circle/ellipse if moderately round
  if (circleScore.error < 0.22) {
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const rx = circleScore.isCircle ? (bw + bh) / 4 : bw / 2;
    const ry = circleScore.isCircle ? (bw + bh) / 4 : bh / 2;
    const geo = makeEllipseElement(cx, cy, Math.max(10, rx), Math.max(10, ry), color, strokeWidth, dashed, zIndex);
    return {
      recognized: true,
      shapeName: circleScore.isCircle ? 'Hình tròn' : 'Hình elip',
      element: geo,
    };
  }

  return { recognized: false, shapeName: '' };
}

export function snapAngleIfClose(a: Point, b: Point, thresholdDeg = 5): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return b;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const specialAngles = [0, 30, 45, 60, 90, 120, 135, 150, 180, -30, -45, -60, -90, -120, -135, -150, -180];
  for (const target of specialAngles) {
    if (Math.abs(angleDeg - target) <= thresholdDeg) {
      const rad = (target * Math.PI) / 180;
      return { x: a.x + Math.cos(rad) * len, y: a.y + Math.sin(rad) * len };
    }
  }
  return b;
}

export function snapPointToSpecialAngles(anchor: Point, cursor: Point): Point {
  const dx = cursor.x - anchor.x;
  const dy = cursor.y - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return cursor;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const specialAngles = [0, 30, 45, 60, 90, 120, 135, 150, 180, -30, -45, -60, -90, -120, -135, -150, -180];
  let best = specialAngles[0];
  let bestDiff = Infinity;
  for (const target of specialAngles) {
    const diff = Math.abs(angleDeg - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = target;
    }
  }
  const rad = (best * Math.PI) / 180;
  return { x: anchor.x + Math.cos(rad) * len, y: anchor.y + Math.sin(rad) * len };
}

function makePolylineElement(
  p1: Point,
  p2: Point,
  color: string,
  strokeWidth: number,
  dashed: boolean,
  arrowEnd: boolean,
  zIndex: number
): GeometryElement {
  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: 'polyline',
    zIndex,
    vertices: [
      { id: 'v0', x: p1.x, y: p1.y },
      { id: 'v1', x: p2.x, y: p2.y },
    ],
    edges: [{ from: 'v0', to: 'v1', dashed, arrowEnd }],
    color,
    strokeWidth,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

function makePolygonElement(
  pts: Point[],
  color: string,
  strokeWidth: number,
  dashed: boolean,
  kind: 'polygon',
  zIndex: number
): GeometryElement {
  const vertices: GeometryVertex[] = pts.map((p, idx) => ({
    id: `v${idx}`,
    x: p.x,
    y: p.y,
  }));
  const edges = pts.map((_, idx) => ({
    from: `v${idx}`,
    to: `v${(idx + 1) % pts.length}`,
    dashed,
  }));
  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind,
    zIndex,
    vertices,
    edges,
    color,
    strokeWidth,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

function makeEllipseElement(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  strokeWidth: number,
  dashed: boolean,
  zIndex: number
): GeometryElement {
  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: 'ellipse',
    zIndex,
    vertices: [{ id: 'c0', x: cx, y: cy }],
    edges: [],
    arcs: [
      {
        centerId: 'c0',
        rx,
        ry,
        rotation: 0,
        startAngle: 0,
        endAngle: Math.PI * 2,
        dashed,
      },
    ],
    color,
    strokeWidth,
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  geo.bbox = recomputeElementBBox(geo);
  return geo;
}

function detectArrowStroke(pts: Point[]): { start: Point; tip: Point } | null {
  if (pts.length < 8) return null;
  const n = pts.length;
  const start = pts[0];
  const end = pts[n - 1];
  const overallDist = Math.hypot(end.x - start.x, end.y - start.y);

  // If the entire stroke is already a clean straight line to the end, it is NOT an arrow
  if (overallDist >= 25 && maxLineDeviation(pts, start, end) <= Math.max(10, overallDist * 0.065)) {
    return null;
  }

  // Look for the furthest tip along the shaft where the pen then hooks back to form an arrowhead
  let bestTurnIdx = -1;
  let maxDistFromStart = 0;
  for (let i = Math.floor(n * 0.5); i < n - 2; i++) {
    const d = Math.hypot(pts[i].x - start.x, pts[i].y - start.y);
    if (d > maxDistFromStart) {
      maxDistFromStart = d;
      bestTurnIdx = i;
    }
  }
  if (bestTurnIdx === -1 || maxDistFromStart < 35) return null;
  const tip = pts[bestTurnIdx];
  const shaftDev = maxLineDeviation(pts.slice(0, bestTurnIdx + 1), start, tip);
  const tailLen = computePathLength(pts.slice(bestTurnIdx));
  const endDistFromTip = Math.hypot(end.x - tip.x, end.y - tip.y);
  const endBacktracks = overallDist < maxDistFromStart - 5;
  const endOffShaft = pointToSegmentDist(end, start, tip) > 6;

  if (
    shaftDev < Math.max(12, maxDistFromStart * 0.08) &&
    tailLen > 10 &&
    tailLen < maxDistFromStart * 0.65 &&
    endDistFromTip > 8 &&
    (endBacktracks || endOffShaft)
  ) {
    return { start, tip: snapLineToCardinal45(start, tip, 3, 12).point };
  }
  return null;
}

function evaluateCircleOrEllipseFit(
  pts: Point[],
  bbox: { minX: number; minY: number; maxX: number; maxY: number }
): { isEllipse: boolean; isCircle: boolean; error: number } {
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const rx = Math.max(1, (bbox.maxX - bbox.minX) / 2);
  const ry = Math.max(1, (bbox.maxY - bbox.minY) / 2);
  const aspect = Math.min(rx, ry) / Math.max(rx, ry);

  let sumErr = 0;
  for (const p of pts) {
    const nx = (p.x - cx) / rx;
    const ny = (p.y - cy) / ry;
    const rad = Math.hypot(nx, ny);
    sumErr += Math.abs(rad - 1);
  }
  const meanErr = sumErr / pts.length;
  return {
    isEllipse: meanErr < 0.14,
    isCircle: aspect > 0.82 && meanErr < 0.14,
    error: meanErr,
  };
}

function refinePolygonCorners(pts: Point[], diag: number): Point[] {
  // Try a few tolerances to see if closed polyline cleanly reduces to 3 or 4 corners
  for (const factor of [0.06, 0.085, 0.11]) {
    const simplified = rdpSimplify([...pts, pts[0]], Math.max(10, diag * factor));
    const cleaned = mergeCloseCorners(simplified, Math.max(16, diag * 0.1));
    if (cleaned.length === 3 || cleaned.length === 4) {
      return cleaned;
    }
  }
  return [];
}

function mergeCloseCorners(pts: Point[], threshold: number): Point[] {
  const out: Point[] = [];
  for (const p of pts) {
    if (out.length === 0) {
      out.push(p);
      continue;
    }
    const prev = out[out.length - 1];
    if (Math.hypot(p.x - prev.x, p.y - prev.y) >= threshold) {
      out.push(p);
    }
  }
  if (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < threshold) {
    out.pop();
  }
  return out;
}

function classifyQuadrilateral(pts: Point[]): { name: string; points: Point[] } {
  const [p0, p1, p2, p3] = pts;
  const v01 = { x: p1.x - p0.x, y: p1.y - p0.y };
  const v12 = { x: p2.x - p1.x, y: p2.y - p1.y };
  const v23 = { x: p3.x - p2.x, y: p3.y - p2.y };
  const v30 = { x: p0.x - p3.x, y: p0.y - p3.y };

  // Check if sides are approximately axis-aligned -> Rectangle
  const horizontal01 = Math.abs(v01.y) < Math.abs(v01.x) * 0.25;
  const horizontal23 = Math.abs(v23.y) < Math.abs(v23.x) * 0.25;
  const vertical12 = Math.abs(v12.x) < Math.abs(v12.y) * 0.25;
  const vertical30 = Math.abs(v30.x) < Math.abs(v30.y) * 0.25;

  const angle01_12 = angleBetweenDeg(v01, v12);
  if (
    (horizontal01 && horizontal23 && vertical12 && vertical30) ||
    Math.abs(angle01_12 - 90) < 12
  ) {
    // Axis-aligned rectangle if close to axes
    if (horizontal01 || vertical12) {
      const b = getPointsBounds(pts);
      return {
        name: 'Hình chữ nhật',
        points: [
          { x: b.minX, y: b.minY },
          { x: b.maxX, y: b.minY },
          { x: b.maxX, y: b.maxY },
          { x: b.minX, y: b.maxY },
        ],
      };
    }
  }

  // Check parallelogram: opposite vectors nearly opposite
  const opp1 = Math.hypot(v01.x + v23.x, v01.y + v23.y) / Math.max(1, Math.hypot(v01.x, v01.y));
  const opp2 = Math.hypot(v12.x + v30.x, v12.y + v30.y) / Math.max(1, Math.hypot(v12.x, v12.y));
  if (opp1 < 0.35 && opp2 < 0.35) {
    // Enforce exact parallelogram using p0, p1, p2 -> p3 = p0 + (p2 - p1)
    const snappedP1 = snapAngleIfClose(p0, p1, 4);
    const exactP3 = { x: p0.x + (p2.x - snappedP1.x), y: p0.y + (p2.y - snappedP1.y) };
    return {
      name: 'Hình bình hành',
      points: [p0, snappedP1, p2, exactP3],
    };
  }

  return { name: 'Tứ giác', points: pts };
}

function angleBetweenDeg(a: Point, b: Point): number {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la < 1e-6 || lb < 1e-6) return 0;
  const cos = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function maxLineDeviation(pts: Point[], a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return 0;
  let maxD = 0;
  for (const p of pts) {
    const d = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
    if (d > maxD) maxD = d;
  }
  return maxD;
}

function resamplePoints(pts: Point[], step: number): Point[] {
  if (pts.length <= 1) return pts;
  const out: Point[] = [pts[0]];
  let accum = 0;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const d = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    if (accum + d >= step) {
      out.push(curr);
      accum = 0;
    } else {
      accum += d;
    }
  }
  const last = pts[pts.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

function computePathLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

function getPointsBounds(pts: Point[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function rdpSimplify(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let index = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointToSegmentDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const right = rdpSimplify(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
