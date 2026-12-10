import type { BoardElement, ElementId, Point } from '../../types/scene';

export type SnapKind = 'vertex' | 'midpoint' | 'center' | 'intersection';

export interface SnapTarget {
  x: number;
  y: number;
  kind: SnapKind;
  label: string;
}

interface Segment {
  a: Point;
  b: Point;
  elementId: ElementId;
}

/**
 * Collects smart geometry snap candidates (vertices, midpoints, circle/ellipse centers,
 * and segment-segment intersections) from elements currently on the board.
 */
function addSegmentDivisionTargets(
  targets: SnapTarget[],
  a: Point,
  b: Point,
  vertexCloud: SnapTarget[]
): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  targets.push({ x: mx, y: my, kind: 'midpoint', label: 'Trung điểm' });

  if (len >= 18) {
    targets.push({
      x: a.x + (b.x - a.x) / 3,
      y: a.y + (b.y - a.y) / 3,
      kind: 'center',
      label: 'Tỉ lệ 1/3',
    });
    targets.push({
      x: a.x + ((b.x - a.x) * 2) / 3,
      y: a.y + ((b.y - a.y) * 2) / 3,
      kind: 'center',
      label: 'Tỉ lệ 2/3',
    });

    const hasMidpoint = vertexCloud.some(
      (v) => Math.hypot(v.x - mx, v.y - my) <= 4
    );
    if (hasMidpoint) {
      targets.push({
        x: a.x + (b.x - a.x) * 0.25,
        y: a.y + (b.y - a.y) * 0.25,
        kind: 'center',
        label: 'Tỉ lệ 1/4',
      });
      targets.push({
        x: a.x + (b.x - a.x) * 0.75,
        y: a.y + (b.y - a.y) * 0.75,
        kind: 'center',
        label: 'Tỉ lệ 3/4',
      });
    }
  }
}

export function collectSnapTargets(
  elements: BoardElement[],
  excludeElementId?: ElementId | Set<ElementId>
): SnapTarget[] {
  const targets: SnapTarget[] = [];
  const vertexCloud: SnapTarget[] = [];
  const rawSegments: Segment[] = [];
  const isExcluded = (id: ElementId) =>
    excludeElementId instanceof Set
      ? excludeElementId.has(id)
      : excludeElementId !== undefined && id === excludeElementId;

  for (const el of elements) {
    if (isExcluded(el.id)) continue;

    if (el.type === 'geometry') {
      const vMap = new Map(el.vertices.map((v) => [v.id, v]));

      // Vertices & Arc centers (skip dense spline micro-vertices with hideDot)
      const arcCenterIds = new Set((el.arcs ?? []).map((arc) => arc.centerId));
      const isDenseCurve = el.kind === 'polyline' && el.edges.length > 16;
      for (const v of el.vertices) {
        const isCenter = arcCenterIds.has(v.id);
        if (v.hideDot && !isCenter) continue;
        const t: SnapTarget = {
          x: v.x,
          y: v.y,
          kind: isCenter ? 'center' : 'vertex',
          label: isCenter ? 'Tâm' : v.label ? `Đỉnh ${v.label}` : 'Đỉnh',
        };
        targets.push(t);
        vertexCloud.push(t);
      }

      // Skip O(N^2) midpoints/intersections on dense spline sub-segments (e.g. bezier-control / locus)
      if (!isDenseCurve) {
        for (const edge of el.edges) {
          if (edge.from.startsWith('__') || edge.to.startsWith('__')) continue;
          const a = vMap.get(edge.from);
          const b = vMap.get(edge.to);
          if (!a || !b || a.hideDot || b.hideDot) continue;
          rawSegments.push({ a, b, elementId: el.id });
        }
      }
    } else if (el.type === 'stroke' && el.points.length === 2) {
      // Straightened strokes (e.g. from Shift or Ruler) also provide endpoints & division points
      const [a, b] = el.points;
      const tA: SnapTarget = { x: a.x, y: a.y, kind: 'vertex', label: 'Đầu đoạn' };
      const tB: SnapTarget = { x: b.x, y: b.y, kind: 'vertex', label: 'Đầu đoạn' };
      targets.push(tA, tB);
      vertexCloud.push(tA, tB);
      rawSegments.push({ a, b, elementId: el.id });
    }
  }

  const segments: Segment[] = [];
  for (const el of elements) {
    if (isExcluded(el.id)) continue;
    if (el.type === 'geometry' && !(el.kind === 'polyline' && el.edges.length > 16)) {
      const vMap = new Map(el.vertices.map((v) => [v.id, v]));
      for (const edge of el.edges) {
        const isAttachedLine = edge.from.startsWith('__line_') && edge.to.startsWith('__line_');
        if (!isAttachedLine && (edge.from.startsWith('__') || edge.to.startsWith('__'))) continue;
        const a = vMap.get(edge.from);
        const b = vMap.get(edge.to);
        if (!a || !b) continue;
        segments.push({ a, b, elementId: el.id });
      }
    } else if (el.type === 'stroke' && el.points.length === 2) {
      segments.push({ a: el.points[0], b: el.points[1], elementId: el.id });
    }
  }

  for (const s of rawSegments) {
    addSegmentDivisionTargets(targets, s.a, s.b, vertexCloud);
  }

  // Compute segment intersections (cap segments for O(N^2) safety on huge boards)
  const capped = segments.length > 160 ? segments.slice(-160) : segments;
  for (let i = 0; i < capped.length; i++) {
    const s1 = capped[i];
    const s1MinX = Math.min(s1.a.x, s1.b.x);
    const s1MaxX = Math.max(s1.a.x, s1.b.x);
    const s1MinY = Math.min(s1.a.y, s1.b.y);
    const s1MaxY = Math.max(s1.a.y, s1.b.y);
    for (let j = i + 1; j < capped.length; j++) {
      const s2 = capped[j];
      if (
        Math.max(s2.a.x, s2.b.x) < s1MinX ||
        Math.min(s2.a.x, s2.b.x) > s1MaxX ||
        Math.max(s2.a.y, s2.b.y) < s1MinY ||
        Math.min(s2.a.y, s2.b.y) > s1MaxY
      ) {
        continue;
      }
      const hit = segmentIntersection(s1.a, s1.b, s2.a, s2.b);
      if (hit) {
        // Ignore shared endpoints (already recorded as vertices)
        const nearEndpoint =
          distSq(hit, s1.a) < 4 ||
          distSq(hit, s1.b) < 4 ||
          distSq(hit, s2.a) < 4 ||
          distSq(hit, s2.b) < 4;
        if (!nearEndpoint) {
          targets.push({
            x: hit.x,
            y: hit.y,
            kind: 'intersection',
            label: 'Giao điểm',
          });
        }
      }
    }
  }

  // Compute segment-arc/circle/ellipse intersections
  for (const el of elements) {
    if (isExcluded(el.id) || el.type !== 'geometry' || !el.arcs || el.arcs.length === 0) continue;
    const vMap = new Map(el.vertices.map((v) => [v.id, v]));
    for (const arc of el.arcs) {
      if (arc.centerId === 'b' && Math.max(arc.rx, arc.ry) <= 32 && !vMap.has('c0')) continue;
      const center = vMap.get(arc.centerId);
      if (!center) continue;
      const rx = Math.max(1e-4, arc.rx);
      const ry = Math.max(1e-4, arc.ry);
      const cosNeg = Math.cos(-arc.rotation);
      const sinNeg = Math.sin(-arc.rotation);
      const span = arc.endAngle - arc.startAngle;
      const full = span <= 1e-3 || span >= Math.PI * 2 - 1e-3;
      const twoPi = Math.PI * 2;
      for (const s of capped) {
        if (s.elementId === el.id) continue;
        const dx1 = s.a.x - center.x;
        const dy1 = s.a.y - center.y;
        const dx2 = s.b.x - center.x;
        const dy2 = s.b.y - center.y;
        const q1x = (dx1 * cosNeg - dy1 * sinNeg) / rx;
        const q1y = (dx1 * sinNeg + dy1 * cosNeg) / ry;
        const q2x = (dx2 * cosNeg - dy2 * sinNeg) / rx;
        const q2y = (dx2 * sinNeg + dy2 * cosNeg) / ry;
        const ux = q2x - q1x;
        const uy = q2y - q1y;
        const A = ux * ux + uy * uy;
        if (A < 1e-9) continue;
        const B = 2 * (q1x * ux + q1y * uy);
        const C = q1x * q1x + q1y * q1y - 1;
        const disc = B * B - 4 * A * C;
        if (disc < 0) continue;
        const sqrtDisc = Math.sqrt(disc);
        const roots = sqrtDisc < 1e-6 ? [-B / (2 * A)] : [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)];
        for (const t of roots) {
          if (t < 0 || t > 1) continue;
          if (!full) {
            const th = Math.atan2(q1y + uy * t, q1x + ux * t);
            const offset = (((th - arc.startAngle) % twoPi) + twoPi) % twoPi;
            if (offset > span + 1e-2 && offset < twoPi - 1e-2) continue;
          }
          const hx = s.a.x + (s.b.x - s.a.x) * t;
          const hy = s.a.y + (s.b.y - s.a.y) * t;
          if (distSq({ x: hx, y: hy }, s.a) < 4 || distSq({ x: hx, y: hy }, s.b) < 4) continue;
          targets.push({ x: hx, y: hy, kind: 'intersection', label: 'Giao điểm' });
        }
      }
    }
  }

  return targets;
}

const SNAP_KIND_PRIORITY: Record<SnapKind, number> = {
  vertex: 0,
  intersection: 1,
  midpoint: 2,
  center: 3,
};

export function findNearestSnap(
  point: Point,
  targets: SnapTarget[],
  thresholdWorld: number
): SnapTarget | null {
  let best: SnapTarget | null = null;
  let bestDist = thresholdWorld;

  // Priority weight: vertex slightly preferred over intersection/midpoint/ratio when nearly tied
  for (const t of targets) {
    const d = Math.hypot(point.x - t.x, point.y - t.y);
    if (d > thresholdWorld) continue;
    if (
      !best ||
      d < bestDist - 0.8 ||
      (Math.abs(d - bestDist) <= 0.8 &&
        SNAP_KIND_PRIORITY[t.kind] < SNAP_KIND_PRIORITY[best.kind])
    ) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

export function segmentIntersection(
  p1: Point,
  p2: Point,
  p3: Point,
  p4: Point
): Point | null {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(denom) < 1e-6) return null;

  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / denom;
  const u = -((p1.x - p2.x) * (p1.y - p3.y) - (p1.y - p2.y) * (p1.x - p3.x)) / denom;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: p1.x + t * (p2.x - p1.x),
      y: p1.y + t * (p2.y - p1.y),
    };
  }
  return null;
}

function distSq(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}
