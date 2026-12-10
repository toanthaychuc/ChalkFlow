import type { BoardElement, ElementId, GeometryElement, Point, StrokeElement } from '../../types/scene';
import { distPointToSegment } from './HitTest';

function resamplePolyline(points: Point[], minStep: number): Point[] {
  if (points.length === 0) return [];
  const out: Point[] = [{ x: points[0].x, y: points[0].y }];
  let last = out[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minStep) {
      out.push({ x: p.x, y: p.y });
      last = out[out.length - 1];
    }
  }
  const end = points[points.length - 1];
  if (out.length === 1 || Math.hypot(end.x - last.x, end.y - last.y) >= 1) {
    out.push({ x: end.x, y: end.y });
  }
  return out;
}

function segmentsCross(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(denom) < 1e-6) return false;
  const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / denom;
  const u = -((a1.x - a2.x) * (a1.y - b1.y) - (a1.y - a2.y) * (a1.x - b1.x)) / denom;
  return t > 0.04 && t < 0.96 && u > 0.04 && u < 0.96;
}

function segmentsIntersectInclusive(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(denom) < 1e-6) return false;
  const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / denom;
  const u = -((a1.x - a2.x) * (a1.y - b1.y) - (a1.y - a2.y) * (a1.x - b1.x)) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function distSegmentToSegment(a1: Point, a2: Point, b1: Point, b2: Point): number {
  if (segmentsIntersectInclusive(a1, a2, b1, b2)) return 0;
  return Math.min(
    distPointToSegment(a1, b1, b2),
    distPointToSegment(a2, b1, b2),
    distPointToSegment(b1, a1, a2),
    distPointToSegment(b2, a1, a2)
  );
}

/**
 * Detects whether a drawn pen stroke is a scratch-out / scribble-to-erase gesture ("xoáy tô").
 * Designed to avoid false positives on letters, digits, equations, circles, or single loops.
 */
export function isScribbleGesture(rawPoints: Point[]): boolean {
  if (rawPoints.length < 5) return false;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of rawPoints) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (diag < 8) return false;

  const pts = resamplePolyline(rawPoints, 7);
  if (pts.length < 5) return false;

  let totalLen = 0;
  let sharpReversals = 0;
  let totalAbsTurn = 0;
  let prevDx = 0;
  let prevDy = 0;
  let prevLen = 0;

  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) continue;
    totalLen += len;
    if (prevLen > 1e-3) {
      const cos = (prevDx * dx + prevDy * dy) / (prevLen * len);
      const clampedCos = Math.max(-1, Math.min(1, cos));
      totalAbsTurn += Math.acos(clampedCos);
      if (cos < -0.35) {
        sharpReversals += 1;
      }
    }
    prevDx = dx;
    prevDy = dy;
    prevLen = len;
  }

  if (totalLen < 55) return false;
  const densityRatio = totalLen / Math.max(16, diag);
  if (densityRatio < 2.45) return false;

  // Count non-adjacent self-intersections along resampled segments
  let selfIntersections = 0;
  const segCount = pts.length - 1;
  const step = Math.max(1, Math.floor(segCount / 60));
  for (let i = 0; i < segCount; i += step) {
    for (let j = i + 2; j < segCount; j += step) {
      if (segmentsCross(pts[i], pts[i + 1], pts[j], pts[j + 1])) {
        selfIntersections += 1;
        if (selfIntersections >= 3) break;
      }
    }
    if (selfIntersections >= 3) break;
  }

  // Zigzag scratch-out OR multi-crossing scribble OR >= 2.2 tight spiral revolutions
  const hasZigzag = sharpReversals >= 3;
  const hasLoopCrossings = selfIntersections >= 2;
  const hasTightSpiral = totalAbsTurn >= 4.4 * Math.PI && densityRatio >= 3.2;

  return hasZigzag || hasLoopCrossings || hasTightSpiral;
}

function scribbleTouchesStroke(scribblePts: Point[], stroke: StrokeElement, hitRadius: number): boolean {
  const r = hitRadius + stroke.size * 0.5;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    const p = pts[0];
    for (let i = 0; i < scribblePts.length - 1; i++) {
      if (distPointToSegment(p, scribblePts[i], scribblePts[i + 1]) <= r) {
        return true;
      }
    }
    return false;
  }

  for (let i = 0; i < scribblePts.length - 1; i++) {
    const s1 = scribblePts[i];
    const s2 = scribblePts[i + 1];
    const sMinX = Math.min(s1.x, s2.x) - r;
    const sMaxX = Math.max(s1.x, s2.x) + r;
    const sMinY = Math.min(s1.y, s2.y) - r;
    const sMaxY = Math.max(s1.y, s2.y) + r;
    if (
      stroke.bbox.maxX < sMinX ||
      stroke.bbox.minX > sMaxX ||
      stroke.bbox.maxY < sMinY ||
      stroke.bbox.minY > sMaxY
    ) {
      continue;
    }
    for (let j = 0; j < pts.length - 1; j++) {
      if (distSegmentToSegment(s1, s2, pts[j], pts[j + 1]) <= r) {
        return true;
      }
    }
  }
  return false;
}

function scribbleTouchesGeometryOutline(
  scribblePts: Point[],
  geo: GeometryElement,
  hitRadius: number
): boolean {
  const edgeRadius = hitRadius + geo.strokeWidth * 0.5;
  const map = new Map(geo.vertices.map((v) => [v.id, v]));

  // Collect all drawable boundary polylines (edges + arcs; never hollow polygon/circle interiors)
  for (const edge of geo.edges) {
    const a = map.get(edge.from);
    const b = map.get(edge.to);
    if (!a || !b) continue;
    for (let i = 0; i < scribblePts.length - 1; i++) {
      if (distSegmentToSegment(scribblePts[i], scribblePts[i + 1], a, b) <= edgeRadius) {
        return true;
      }
    }
  }

  if (geo.arcs) {
    for (const arc of geo.arcs) {
      const c = map.get(arc.centerId);
      if (!c) continue;
      const steps = 64;
      const cosR = Math.cos(arc.rotation);
      const sinR = Math.sin(arc.rotation);
      let prev: Point | null = null;
      for (let k = 0; k <= steps; k++) {
        const t = arc.startAngle + ((arc.endAngle - arc.startAngle) * k) / steps;
        const lx = Math.cos(t) * arc.rx;
        const ly = Math.sin(t) * arc.ry;
        const pt = {
          x: c.x + lx * cosR - ly * sinR,
          y: c.y + lx * sinR + ly * cosR,
        };
        if (prev) {
          for (let i = 0; i < scribblePts.length - 1; i++) {
            if (distSegmentToSegment(scribblePts[i], scribblePts[i + 1], prev, pt) <= edgeRadius) {
              return true;
            }
          }
        }
        prev = pt;
      }
    }
  }

  // Also allow erasing standalone geometry point dots / visible vertices when physically touched
  const dotRadius = hitRadius + Math.max(3, geo.strokeWidth * 0.9);
  for (const v of geo.vertices) {
    if (v.hideDot) continue;
    for (let i = 0; i < scribblePts.length - 1; i++) {
      if (distPointToSegment(v, scribblePts[i], scribblePts[i + 1]) <= dotRadius) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Returns IDs of handwritten strokes, highlighters, and geometry shapes whose drawn lines/edges/dots
 * are directly touched by a scribble-to-erase gesture. Untouched items and background containers are preserved.
 */
export function findScribbleEraseTargetIds(
  scribblePoints: Point[],
  elements: BoardElement[],
  hitRadius = 3
): ElementId[] {
  if (elements.length === 0 || !isScribbleGesture(scribblePoints)) {
    return [];
  }

  let sMinX = Infinity;
  let sMinY = Infinity;
  let sMaxX = -Infinity;
  let sMaxY = -Infinity;
  for (const p of scribblePoints) {
    if (p.x < sMinX) sMinX = p.x;
    if (p.y < sMinY) sMinY = p.y;
    if (p.x > sMaxX) sMaxX = p.x;
    if (p.y > sMaxY) sMaxY = p.y;
  }

  const normalizedScribble = resamplePolyline(scribblePoints, 4);
  const hits: ElementId[] = [];

  for (const el of elements) {
    if (el.locked) continue;
    if (el.type !== 'stroke' && el.type !== 'geometry') continue;

    const pad =
      hitRadius +
      (el.type === 'stroke' ? el.size * 0.5 : Math.max(4, el.strokeWidth * 0.9));
    if (
      el.bbox.maxX + pad < sMinX ||
      el.bbox.minX - pad > sMaxX ||
      el.bbox.maxY + pad < sMinY ||
      el.bbox.minY - pad > sMaxY
    ) {
      continue;
    }

    if (el.type === 'stroke') {
      if (scribbleTouchesStroke(normalizedScribble, el, hitRadius)) {
        hits.push(el.id);
      }
    } else if (scribbleTouchesGeometryOutline(normalizedScribble, el, hitRadius)) {
      hits.push(el.id);
    }
  }

  return hits;
}
