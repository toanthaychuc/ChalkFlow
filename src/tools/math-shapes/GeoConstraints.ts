import { recomputeElementBBox } from '../../core/utils/bbox';
import type {
  BoardElement,
  ElementId,
  GeoConstraint,
  GeoPointRef,
  GeometryArc,
  GeometryElement,
  GeometryVertex,
  GeoVertexRef,
  LatexElement,
  Point,
} from '../../types/scene';
import type { ConstructionToolId } from '../../types/tools';
import { executeConstruction } from './ConstructionEngine';

export interface EdgeAnchorMatch {
  point: Point;
  targetElementId: ElementId;
  fromId: string;
  toId: string;
  t: number;
}

export interface VertexRefMatch {
  elementId: ElementId;
  vertexId: string;
  point: Point;
}

function snapExactRatio(t: number): number {
  for (const r of [0.5, 1 / 3, 2 / 3, 0.25, 0.75]) {
    if (Math.abs(t - r) < 1e-3) return r;
  }
  return t;
}

function isUsableEdge(fromId: string, toId: string): boolean {
  const isAttachedLine = fromId.startsWith('__line_') && toId.startsWith('__line_');
  const isSplitEdge = fromId.startsWith('__edge_') || toId.startsWith('__edge_');
  if (isAttachedLine || isSplitEdge) return true;
  return !fromId.startsWith('__') && !toId.startsWith('__');
}

function resolveCanonicalEdge(
  el: GeometryElement,
  fromId: string,
  toId: string,
  vMap: ReadonlyMap<string, GeometryVertex>
): { fromId: string; toId: string; a: Point; b: Point } | null {
  if (!isUsableEdge(fromId, toId)) return null;
  const mLineFrom = /^__line_(.+)_(?:0|1|s\d+)$/.exec(fromId);
  const mLineTo = /^__line_(.+)_(?:0|1|s\d+)$/.exec(toId);
  if (mLineFrom && mLineTo && mLineFrom[1] === mLineTo[1]) {
    const cFrom = `__line_${mLineFrom[1]}_0`;
    const cTo = `__line_${mLineFrom[1]}_1`;
    const ca = vMap.get(cFrom);
    const cb = vMap.get(cTo);
    if (ca && cb) return { fromId: cFrom, toId: cTo, a: ca, b: cb };
  }
  const mSplitFrom = /^__edge_(.+)_s\d+$/.exec(fromId);
  const mSplitTo = /^__edge_(.+)_s\d+$/.exec(toId);
  if ((mSplitFrom || mSplitTo) && el.solid3d?.attachedEdges) {
    const eId = mSplitFrom?.[1] ?? mSplitTo?.[1];
    const edgeDef = el.solid3d.attachedEdges.find((ed) => ed.id === eId);
    if (edgeDef) {
      const ca = vMap.get(edgeDef.from);
      const cb = vMap.get(edgeDef.to);
      if (ca && cb) return { fromId: edgeDef.from, toId: edgeDef.to, a: ca, b: cb };
    }
  }
  const a = vMap.get(fromId);
  const b = vMap.get(toId);
  return a && b ? { fromId, toId, a, b } : null;
}

function isDecorativeAngleArc(el: GeometryElement, arc: GeometryArc): boolean {
  return arc.centerId === 'b' && Math.max(arc.rx, arc.ry) <= 32 && !el.vertices.some((v) => v.id === 'c0');
}

function normalizeAngle0To2Pi(angle: number): number {
  const twoPi = Math.PI * 2;
  return ((angle % twoPi) + twoPi) % twoPi;
}

function projectPointOnArcLocal(
  pt: Point,
  center: Point,
  arc: GeometryArc,
  clampToSpan = true
): { point: Point; theta: number } {
  const rx = Math.max(1e-4, arc.rx);
  const ry = Math.max(1e-4, arc.ry);
  const cosNeg = Math.cos(-arc.rotation);
  const sinNeg = Math.sin(-arc.rotation);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  const lx = dx * cosNeg - dy * sinNeg;
  const ly = dx * sinNeg + dy * cosNeg;

  let theta = Math.atan2(ly / ry, lx / rx);
  // Refine closest parametric angle when ellipse is non-circular
  if (Math.abs(rx - ry) > 1e-2) {
    for (let iter = 0; iter < 4; iter++) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const ex = rx * cosT;
      const ey = ry * sinT;
      const f = (ex - lx) * (-rx * sinT) + (ey - ly) * (ry * cosT);
      const df =
        (-rx * sinT) * (-rx * sinT) +
        (ex - lx) * (-rx * cosT) +
        (ry * cosT) * (ry * cosT) +
        (ey - ly) * (-ry * sinT);
      if (Math.abs(df) < 1e-6) break;
      theta -= Math.max(-0.5, Math.min(0.5, f / df));
    }
  }

  const span = arc.endAngle - arc.startAngle;
  if (clampToSpan && span > 1e-3 && span < Math.PI * 2 - 1e-3) {
    const offset = normalizeAngle0To2Pi(theta - arc.startAngle);
    if (offset > span) {
      const cosR = Math.cos(arc.rotation);
      const sinR = Math.sin(arc.rotation);
      const evalWorld = (th: number): Point => {
        const ax = rx * Math.cos(th);
        const ay = ry * Math.sin(th);
        return {
          x: center.x + ax * cosR - ay * sinR,
          y: center.y + ax * sinR + ay * cosR,
        };
      };
      const pStart = evalWorld(arc.startAngle);
      const pEnd = evalWorld(arc.endAngle);
      const dStart = Math.hypot(pt.x - pStart.x, pt.y - pStart.y);
      const dEnd = Math.hypot(pt.x - pEnd.x, pt.y - pEnd.y);
      theta = dStart <= dEnd ? arc.startAngle : arc.endAngle;
    }
  }

  const cosR = Math.cos(arc.rotation);
  const sinR = Math.sin(arc.rotation);
  const ex = rx * Math.cos(theta);
  const ey = ry * Math.sin(theta);
  return {
    theta,
    point: {
      x: center.x + ex * cosR - ey * sinR,
      y: center.y + ex * sinR + ey * cosR,
    },
  };
}

function evalPointOnHostArc(host: BoardElement | undefined, arcIndex: number, theta: number): Point | null {
  if (!host || host.type !== 'geometry' || !host.arcs) return null;
  const arc = host.arcs[arcIndex];
  if (!arc) return null;
  const center = host.vertices.find((v) => v.id === arc.centerId);
  if (!center) return null;
  const span = arc.endAngle - arc.startAngle;
  let clampedTheta = theta;
  if (span > 1e-3 && span < Math.PI * 2 - 1e-3) {
    const offset = normalizeAngle0To2Pi(theta - arc.startAngle);
    if (offset > span) {
      clampedTheta = offset - span < Math.PI * 2 - offset ? arc.endAngle : arc.startAngle;
    }
  }
  const cosR = Math.cos(arc.rotation);
  const sinR = Math.sin(arc.rotation);
  const ex = arc.rx * Math.cos(clampedTheta);
  const ey = arc.ry * Math.sin(clampedTheta);
  return {
    x: center.x + ex * cosR - ey * sinR,
    y: center.y + ex * sinR + ey * cosR,
  };
}

export interface ArcAnchorMatch {
  point: Point;
  targetElementId: ElementId;
  arcIndex: number;
  theta: number;
}

/** Finds nearest 2D circle / ellipse / arc perimeter within `maxDist`. */
export function findNearest2DArcAnchor(
  pt: Point,
  elements: BoardElement[],
  maxDist = 42,
  excludeElementId?: ElementId
): ArcAnchorMatch | null {
  let best: ArcAnchorMatch | null = null;
  let bestDist = maxDist;
  for (const el of elements) {
    if (el.id === excludeElementId || el.type !== 'geometry' || !el.arcs || el.arcs.length === 0) {
      continue;
    }
    const vMap = new Map(el.vertices.map((v) => [v.id, v]));
    for (let arcIndex = 0; arcIndex < el.arcs.length; arcIndex++) {
      const arc = el.arcs[arcIndex];
      if (isDecorativeAngleArc(el, arc)) continue;
      const center = vMap.get(arc.centerId);
      if (!center) continue;
      const proj = projectPointOnArcLocal(pt, center, arc, true);
      const d = Math.hypot(pt.x - proj.point.x, pt.y - proj.point.y);
      if (d < bestDist) {
        bestDist = d;
        best = {
          point: proj.point,
          targetElementId: el.id,
          arcIndex,
          theta: proj.theta,
        };
      }
    }
  }
  return best;
}

/** Finds nearest edge on geometry (including 3D solids and attached lines) or 2-point straight stroke. */
export function findNearest2DEdgeAnchor(
  pt: Point,
  elements: BoardElement[],
  maxDist = 42,
  excludeElementId?: ElementId
): EdgeAnchorMatch | null {
  let best: EdgeAnchorMatch | null = null;
  let bestDist = maxDist;
  for (const el of elements) {
    if (el.id === excludeElementId) continue;
    if (el.type === 'geometry') {
      const vMap = new Map(el.vertices.map((v) => [v.id, v]));
      for (const edge of el.edges) {
        const resolved = resolveCanonicalEdge(el, edge.from, edge.to, vMap);
        if (!resolved) continue;
        const { fromId, toId, a, b } = resolved;
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const lenSq = abx * abx + aby * aby;
        if (lenSq < 1e-4) continue;
        const t = snapExactRatio(
          Math.max(0, Math.min(1, ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq))
        );
        const proj = { x: a.x + t * abx, y: a.y + t * aby };
        const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
        if (d < bestDist) {
          bestDist = d;
          best = {
            point: proj,
            targetElementId: el.id,
            fromId,
            toId,
            t,
          };
        }
      }
    } else if (el.type === 'stroke' && el.points.length === 2) {
      const [a, b] = el.points;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const t = snapExactRatio(
        Math.max(0, Math.min(1, ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq))
      );
      const proj = { x: a.x + t * abx, y: a.y + t * aby };
      const d = Math.hypot(pt.x - proj.x, pt.y - proj.y);
      if (d < bestDist) {
        bestDist = d;
        best = {
          point: proj,
          targetElementId: el.id,
          fromId: '0',
          toId: '1',
          t,
        };
      }
    }
  }
  return best;
}

function vertexMatchPriority(el: GeometryElement): number {
  const isStandalone =
    !el.solid3d &&
    el.vertices.length === 1 &&
    el.edges.length === 0 &&
    !(el.arcs && el.arcs.length > 0);
  if (isStandalone && !(el.constraints && el.constraints.length > 0)) return 0;
  if (!(el.constraints && el.constraints.length > 0)) return 1;
  return 2;
}

/** Finds an existing non-hidden vertex on any geometry element (including 3D models) within `tol`. */
export function find2DVertexMatch(
  pt: Point,
  elements: BoardElement[],
  tol = 10,
  excludeElementId?: ElementId
): VertexRefMatch | null {
  let best: VertexRefMatch | null = null;
  let bestDist = tol;
  let bestPriority = 99;
  for (const el of elements) {
    if (el.id === excludeElementId || el.type !== 'geometry') continue;
    const prio = vertexMatchPriority(el);
    for (const v of el.vertices) {
      if (v.hideDot) continue;
      const d = Math.hypot(pt.x - v.x, pt.y - v.y);
      if (d < bestDist - 0.5 || (Math.abs(d - bestDist) <= 0.5 && prio < bestPriority)) {
        if (d <= tol) {
          bestDist = d;
          bestPriority = prio;
          best = { elementId: el.id, vertexId: v.id, point: { x: v.x, y: v.y } };
        }
      }
    }
  }
  return best;
}

function getHostEdgeEndpoints(
  host: BoardElement | undefined,
  fromId: string,
  toId: string
): { a: Point; b: Point } | null {
  if (!host) return null;
  if (host.type === 'geometry') {
    const a = host.vertices.find((v) => v.id === fromId);
    const b = host.vertices.find((v) => v.id === toId);
    return a && b ? { a, b } : null;
  }
  if (host.type === 'stroke' && host.points.length === 2 && fromId === '0' && toId === '1') {
    return { a: host.points[0], b: host.points[1] };
  }
  return null;
}

/** Projects a vertex drag onto its constrained host edge or host circle/ellipse/arc. */
export function moveConstrained2DVertex(
  geo: GeometryElement,
  vertexId: string,
  targetPt: Point,
  elements: BoardElement[]
): GeometryElement | null {
  const poa = geo.constraints?.find(
    (c): c is Extract<GeoConstraint, { kind: 'point-on-arc' }> =>
      c.kind === 'point-on-arc' && c.vertexId === vertexId
  );
  if (poa) {
    const host = elements.find((el) => el.id === poa.targetElementId);
    if (host?.type === 'geometry' && host.arcs && host.arcs[poa.arcIndex]) {
      const arc = host.arcs[poa.arcIndex];
      const center = host.vertices.find((v) => v.id === arc.centerId);
      if (center) {
        const proj = projectPointOnArcLocal(targetPt, center, arc, true);
        const updated: GeometryElement = {
          ...geo,
          vertices: geo.vertices.map((v) =>
            v.id === vertexId ? { ...v, x: proj.point.x, y: proj.point.y } : v
          ),
          constraints: geo.constraints?.map((c) =>
            c === poa ? { ...poa, theta: proj.theta } : c
          ),
        };
        updated.bbox = recomputeElementBBox(updated);
        return updated;
      }
    }
  }

  const poe = geo.constraints?.find(
    (c): c is Extract<GeoConstraint, { kind: 'point-on-edge' }> =>
      c.kind === 'point-on-edge' && c.vertexId === vertexId
  );
  if (!poe) return null;

  const host = elements.find((el) => el.id === poe.targetElementId);
  const seg = getHostEdgeEndpoints(host, poe.fromId, poe.toId);
  if (!seg) return null;
  const { a: va, b: vb } = seg;

  const dx = vb.x - va.x;
  const dy = vb.y - va.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return null;
  const t = Math.max(0, Math.min(1, ((targetPt.x - va.x) * dx + (targetPt.y - va.y) * dy) / lenSq));
  const nx = va.x + dx * t;
  const ny = va.y + dy * t;

  const updated: GeometryElement = {
    ...geo,
    vertices: geo.vertices.map((v) => (v.id === vertexId ? { ...v, x: nx, y: ny } : v)),
    constraints: geo.constraints?.map((c) => (c === poe ? { ...poe, t } : c)),
  };
  updated.bbox = recomputeElementBBox(updated);
  return updated;
}

export interface EdgeIntersectionMatch {
  point: Point;
  refs: [
    { elementId: ElementId; vertexId: string },
    { elementId: ElementId; vertexId: string },
    { elementId: ElementId; vertexId: string },
    { elementId: ElementId; vertexId: string },
  ];
}

export interface LineArcIntersectionMatch {
  point: Point;
  lineA: GeoVertexRef;
  lineB: GeoVertexRef;
  arcElementId: ElementId;
  arcIndex: number;
  branch: 0 | 1;
}

function solveLineArcIntersections(
  p1: Point,
  p2: Point,
  center: Point,
  arc: GeometryArc
): { point: Point; tLine: number }[] {
  const rx = Math.max(1e-4, arc.rx);
  const ry = Math.max(1e-4, arc.ry);
  const cosNeg = Math.cos(-arc.rotation);
  const sinNeg = Math.sin(-arc.rotation);
  const toNorm = (p: Point) => {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    return {
      x: (dx * cosNeg - dy * sinNeg) / rx,
      y: (dx * sinNeg + dy * cosNeg) / ry,
    };
  };
  const q1 = toNorm(p1);
  const q2 = toNorm(p2);
  const d = { x: q2.x - q1.x, y: q2.y - q1.y };
  const A = d.x * d.x + d.y * d.y;
  if (A < 1e-9) return [];
  const B = 2 * (q1.x * d.x + q1.y * d.y);
  const C = q1.x * q1.x + q1.y * q1.y - 1;
  const disc = B * B - 4 * A * C;
  if (disc < -1e-6) return [];
  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const ts =
    sqrtDisc < 1e-6
      ? [-B / (2 * A)]
      : [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)].sort((u, v) => u - v);

  const span = arc.endAngle - arc.startAngle;
  const full = span <= 1e-3 || span >= Math.PI * 2 - 1e-3;
  const hits: { point: Point; tLine: number }[] = [];
  for (const tLine of ts) {
    const lx = q1.x + d.x * tLine;
    const ly = q1.y + d.y * tLine;
    if (!full) {
      const theta = Math.atan2(ly, lx);
      const offset = normalizeAngle0To2Pi(theta - arc.startAngle);
      if (offset > span + 1e-2 && offset < Math.PI * 2 - 1e-2) continue;
    }
    hits.push({
      tLine,
      point: {
        x: p1.x + (p2.x - p1.x) * tLine,
        y: p1.y + (p2.y - p1.y) * tLine,
      },
    });
  }
  return hits;
}

/** Checks whether `pt` sits at the intersection of an edge and a circle/ellipse/arc. */
export function find2DLineArcIntersectionMatch(
  pt: Point,
  elements: BoardElement[],
  tol = 6,
  excludeElementId?: ElementId
): LineArcIntersectionMatch | null {
  for (const el of elements) {
    if (el.id === excludeElementId) continue;
    let segments: { fromId: string; toId: string; a: Point; b: Point }[] = [];
    if (el.type === 'geometry') {
      const vMap = new Map(el.vertices.map((v) => [v.id, v]));
      for (const edge of el.edges) {
        const resolved = resolveCanonicalEdge(el, edge.from, edge.to, vMap);
        if (resolved) segments.push(resolved);
      }
    } else if (el.type === 'stroke' && el.points.length === 2) {
      segments = [{ fromId: '0', toId: '1', a: el.points[0], b: el.points[1] }];
    }
    for (const seg of segments) {
      const abx = seg.b.x - seg.a.x;
      const aby = seg.b.y - seg.a.y;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const tEdge = ((pt.x - seg.a.x) * abx + (pt.y - seg.a.y) * aby) / lenSq;
      if (tEdge < -0.05 || tEdge > 1.05) continue;

      for (const arcEl of elements) {
        if (arcEl.id === excludeElementId || arcEl.type !== 'geometry' || !arcEl.arcs) continue;
        const arcVMap = new Map(arcEl.vertices.map((v) => [v.id, v]));
        for (let arcIndex = 0; arcIndex < arcEl.arcs.length; arcIndex++) {
          const arc = arcEl.arcs[arcIndex];
          if (isDecorativeAngleArc(arcEl, arc)) continue;
          const center = arcVMap.get(arc.centerId);
          if (!center) continue;
          const hits = solveLineArcIntersections(seg.a, seg.b, center, arc);
          for (let bIdx = 0; bIdx < hits.length; bIdx++) {
            const hit = hits[bIdx];
            if (Math.hypot(hit.point.x - pt.x, hit.point.y - pt.y) <= tol) {
              return {
                point: hit.point,
                lineA: { elementId: el.id, vertexId: seg.fromId },
                lineB: { elementId: el.id, vertexId: seg.toId },
                arcElementId: arcEl.id,
                arcIndex,
                branch: bIdx === 0 ? 0 : 1,
              };
            }
          }
        }
      }
    }
  }
  return null;
}

/**
 * Checks whether `pt` sits at the intersection of two non-parallel edges on the board
 * (e.g. clicking a SmartSnap intersection of two segments FG and HI).
 */
export function find2DEdgeIntersectionMatch(
  pt: Point,
  elements: BoardElement[],
  tol = 6,
  excludeElementId?: ElementId
): EdgeIntersectionMatch | null {
  interface SegEntry {
    elementId: ElementId;
    fromId: string;
    toId: string;
    a: Point;
    b: Point;
    t: number;
  }
  const near: SegEntry[] = [];
  for (const el of elements) {
    if (el.id === excludeElementId) continue;
    if (el.type === 'geometry') {
      const vMap = new Map(el.vertices.map((v) => [v.id, v]));
      for (const edge of el.edges) {
        const resolved = resolveCanonicalEdge(el, edge.from, edge.to, vMap);
        if (!resolved) continue;
        const { fromId, toId, a, b } = resolved;
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const lenSq = abx * abx + aby * aby;
        if (lenSq < 1e-4) continue;
        const t = ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq;
        if (t < -0.02 || t > 1.02) continue;
        const d = Math.hypot(pt.x - (a.x + t * abx), pt.y - (a.y + t * aby));
        if (d <= tol) {
          near.push({ elementId: el.id, fromId, toId, a, b, t });
        }
      }
    } else if (el.type === 'stroke' && el.points.length === 2) {
      const [a, b] = el.points;
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-4) continue;
      const t = ((pt.x - a.x) * abx + (pt.y - a.y) * aby) / lenSq;
      if (t < -0.02 || t > 1.02) continue;
      const d = Math.hypot(pt.x - (a.x + t * abx), pt.y - (a.y + t * aby));
      if (d <= tol) {
        near.push({ elementId: el.id, fromId: '0', toId: '1', a, b, t });
      }
    }
  }

  for (let i = 0; i < near.length; i++) {
    for (let j = i + 1; j < near.length; j++) {
      const s1 = near[i];
      const s2 = near[j];
      if (s1.elementId === s2.elementId && s1.fromId === s2.fromId && s1.toId === s2.toId) {
        continue;
      }
      const isEnd1 = s1.t <= 0.02 || s1.t >= 0.98;
      const isEnd2 = s2.t <= 0.02 || s2.t >= 0.98;
      // Ignore touching corner vertices (both edges terminate at the same endpoint)
      if (isEnd1 && isEnd2) continue;
      const hit = lineIntersection2D(s1.a, s1.b, s2.a, s2.b);
      if (hit && Math.hypot(hit.x - pt.x, hit.y - pt.y) <= tol) {
        return {
          point: hit,
          refs: [
            { elementId: s1.elementId, vertexId: s1.fromId },
            { elementId: s1.elementId, vertexId: s1.toId },
            { elementId: s2.elementId, vertexId: s2.fromId },
            { elementId: s2.elementId, vertexId: s2.toId },
          ],
        };
      }
    }
  }
  return null;
}

function getHostVertexPoint(host: BoardElement | undefined, vertexId: string): Point | null {
  if (!host) return null;
  if (host.type === 'geometry') {
    return host.vertices.find((v) => v.id === vertexId) ?? null;
  }
  if (host.type === 'stroke' && host.points.length === 2) {
    if (vertexId === '0') return host.points[0];
    if (vertexId === '1') return host.points[1];
  }
  return null;
}

function lineIntersection2D(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(denom) < 1e-6) return null;
  const px =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.x - p4.x) -
      (p1.x - p2.x) * (p3.x * p4.y - p3.y * p4.x)) /
    denom;
  const py =
    ((p1.x * p2.y - p1.y * p2.x) * (p3.y - p4.y) -
      (p1.y - p2.y) * (p3.x * p4.y - p3.y * p4.x)) /
    denom;
  return { x: px, y: py };
}

function pointsDiffer(a: Point[] | undefined, b: Point[]): boolean {
  if (!a || a.length !== b.length) return true;
  for (let i = 0; i < b.length; i++) {
    if (Math.abs(a[i].x - b[i].x) > 1e-4 || Math.abs(a[i].y - b[i].y) > 1e-4) {
      return true;
    }
  }
  return false;
}

/** Resolves any `GeoPointRef` against the current element lookup map. */
export function resolveGeoPointRef(
  ref: GeoPointRef,
  allById: ReadonlyMap<ElementId, BoardElement>
): Point | null {
  switch (ref.kind) {
    case 'fixed':
      return { x: ref.x, y: ref.y };
    case 'vertex':
      return getHostVertexPoint(allById.get(ref.elementId), ref.vertexId);
    case 'edge-t': {
      const seg = getHostEdgeEndpoints(allById.get(ref.elementId), ref.fromId, ref.toId);
      if (!seg) return null;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * ref.t,
        y: seg.a.y + (seg.b.y - seg.a.y) * ref.t,
      };
    }
    case 'arc-theta':
      return evalPointOnHostArc(allById.get(ref.elementId), ref.arcIndex, ref.theta);
    case 'line-inter': {
      const pts = ref.refs.map((r) => getHostVertexPoint(allById.get(r.elementId), r.vertexId));
      if (pts.some((p) => !p)) return null;
      const [p1, p2, p3, p4] = pts as Point[];
      return lineIntersection2D(p1, p2, p3, p4);
    }
    case 'line-arc-inter': {
      const p1 = getHostVertexPoint(allById.get(ref.lineA.elementId), ref.lineA.vertexId);
      const p2 = getHostVertexPoint(allById.get(ref.lineB.elementId), ref.lineB.vertexId);
      const arcEl = allById.get(ref.arcElementId);
      if (!p1 || !p2 || arcEl?.type !== 'geometry' || !arcEl.arcs) return null;
      const arc = arcEl.arcs[ref.arcIndex];
      if (!arc) return null;
      const center = arcEl.vertices.find((v) => v.id === arc.centerId);
      if (!center) return null;
      const hits = solveLineArcIntersections(p1, p2, center, arc);
      const hit = hits[ref.branch] ?? hits[0];
      return hit ? hit.point : null;
    }
  }
}

/** Classifies a construction input point into a live `GeoPointRef` (vertex / edge ratio / arc point / intersection / fixed). */
export function buildGeoPointRef(
  pt: Point,
  elements: BoardElement[],
  vertexTol = 12,
  edgeRadius = 16,
  excludeElementId?: ElementId
): GeoPointRef {
  const interMatch = find2DEdgeIntersectionMatch(
    pt,
    elements,
    Math.max(8, Math.min(vertexTol, edgeRadius)),
    excludeElementId
  );
  if (interMatch) {
    return { kind: 'line-inter', refs: interMatch.refs };
  }
  const lineArcInter = find2DLineArcIntersectionMatch(
    pt,
    elements,
    Math.max(8, Math.min(vertexTol, edgeRadius)),
    excludeElementId
  );
  if (lineArcInter) {
    return {
      kind: 'line-arc-inter',
      lineA: lineArcInter.lineA,
      lineB: lineArcInter.lineB,
      arcElementId: lineArcInter.arcElementId,
      arcIndex: lineArcInter.arcIndex,
      branch: lineArcInter.branch,
    };
  }
  const edgeMatch = findNearest2DEdgeAnchor(pt, elements, edgeRadius, excludeElementId);
  if (edgeMatch && edgeMatch.t > 0.01 && edgeMatch.t < 0.99) {
    return {
      kind: 'edge-t',
      elementId: edgeMatch.targetElementId,
      fromId: edgeMatch.fromId,
      toId: edgeMatch.toId,
      t: edgeMatch.t,
    };
  }
  const vMatch = find2DVertexMatch(pt, elements, vertexTol, excludeElementId);
  if (vMatch) {
    return { kind: 'vertex', elementId: vMatch.elementId, vertexId: vMatch.vertexId };
  }
  if (edgeMatch) {
    return {
      kind: 'edge-t',
      elementId: edgeMatch.targetElementId,
      fromId: edgeMatch.fromId,
      toId: edgeMatch.toId,
      t: edgeMatch.t,
    };
  }
  const arcMatch = findNearest2DArcAnchor(pt, elements, edgeRadius, excludeElementId);
  if (arcMatch) {
    return {
      kind: 'arc-theta',
      elementId: arcMatch.targetElementId,
      arcIndex: arcMatch.arcIndex,
      theta: arcMatch.theta,
    };
  }
  return { kind: 'fixed', x: pt.x, y: pt.y };
}

function geoPointRefDependsOnDeleted(ref: GeoPointRef, deletedIds: ReadonlySet<ElementId>): boolean {
  switch (ref.kind) {
    case 'fixed':
      return false;
    case 'vertex':
    case 'edge-t':
    case 'arc-theta':
      return deletedIds.has(ref.elementId);
    case 'line-inter':
      return ref.refs.some((r) => deletedIds.has(r.elementId));
    case 'line-arc-inter':
      return (
        deletedIds.has(ref.lineA.elementId) ||
        deletedIds.has(ref.lineB.elementId) ||
        deletedIds.has(ref.arcElementId)
      );
  }
}

/** Strips or freezes constraints referencing deleted elements so dependent objects remain intact. */
export function cleanupConstraintsForDeletedIds(
  constraints: GeoConstraint[] | undefined,
  deletedIds: ReadonlySet<ElementId>,
  elementsSnapshot?: BoardElement[]
): GeoConstraint[] | undefined {
  if (!constraints || constraints.length === 0) return constraints;
  const byId = elementsSnapshot
    ? new Map(elementsSnapshot.map((el) => [el.id, el]))
    : null;
  const filtered: GeoConstraint[] = [];

  for (const c of constraints) {
    if (c.kind === 'point-on-edge' || c.kind === 'point-on-arc' || c.kind === 'follow-vertex') {
      if (!deletedIds.has(c.targetElementId)) filtered.push(c);
    } else if (c.kind === 'midpoint' || c.kind === 'perp-bisector') {
      if (!deletedIds.has(c.a.elementId) && !deletedIds.has(c.b.elementId)) filtered.push(c);
    } else if (c.kind === 'line-line-intersection') {
      if (!c.refs.some((r) => deletedIds.has(r.elementId))) filtered.push(c);
    } else if (c.kind === 'line-arc-intersection') {
      if (
        !deletedIds.has(c.lineA.elementId) &&
        !deletedIds.has(c.lineB.elementId) &&
        !deletedIds.has(c.arcElementId)
      ) {
        filtered.push(c);
      }
    } else if (c.kind === 'parallel-line') {
      const lostLine = deletedIds.has(c.lineA.elementId) || deletedIds.has(c.lineB.elementId);
      const lostThrough = c.through && deletedIds.has(c.through.elementId);
      if (!lostLine) {
        filtered.push(lostThrough ? { ...c, through: undefined } : c);
      }
    } else if (c.kind === 'perp-line') {
      const lostLine = deletedIds.has(c.lineA.elementId) || deletedIds.has(c.lineB.elementId);
      const lostThrough = c.through && deletedIds.has(c.through.elementId);
      if (!lostLine) {
        filtered.push(lostThrough ? { ...c, through: undefined } : c);
      }
    } else if (c.kind === 'angle-bisector' || c.kind === 'median') {
      if (
        !deletedIds.has(c.a.elementId) &&
        !deletedIds.has(c.b.elementId) &&
        !deletedIds.has(c.c.elementId)
      ) {
        filtered.push(c);
      }
    } else if (c.kind === 'reconstruct') {
      const nextInputRefs = c.inputRefs.map((ref, idx): GeoPointRef => {
        if (!geoPointRefDependsOnDeleted(ref, deletedIds)) return ref;
        const frozen =
          (byId ? resolveGeoPointRef(ref, byId) : null) ??
          c.lastInputs?.[idx] ??
          { x: 0, y: 0 };
        return { kind: 'fixed', x: frozen.x, y: frozen.y };
      });
      if (nextInputRefs.some((r) => r.kind !== 'fixed')) {
        filtered.push({ ...c, inputRefs: nextInputRefs });
      }
    }
  }

  return filtered.length > 0 ? filtered : undefined;
}

/**
 * Recomputes all 2D geometry & measured LaTeX elements whose `constraints` depend on other elements
 * (supporting transitive chains across edges, circles, conics, angles, transformations, and 3D models).
 */
export function recomputeDependentGeometryElements(elements: BoardElement[]): BoardElement[] {
  let current = elements;
  for (let pass = 0; pass < 8; pass++) {
    let anyChanged = false;
    const allById = new Map(current.map((el) => [el.id, el]));
    const byId = new Map(
      current
        .filter((el): el is GeometryElement => el.type === 'geometry')
        .map((el) => [el.id, el])
    );

    const next = current.map((el) => {
      if (el.type === 'latex') {
        const latexC = el.constraints?.find(
          (c): c is Extract<GeoConstraint, { kind: 'reconstruct' }> => c.kind === 'reconstruct'
        );
        if (!latexC) return el;
        const nextInputs = latexC.inputRefs.map((r) => resolveGeoPointRef(r, allById));
        if (nextInputs.some((p) => !p)) return el;
        const resolved = nextInputs as Point[];
        if (!pointsDiffer(latexC.lastInputs, resolved)) return el;
        const rebuilt = executeConstruction({
          toolId: latexC.toolId as ConstructionToolId,
          points: resolved,
          paramValue: latexC.paramValue,
          color: el.color,
          strokeWidth: 2,
          zIndex: el.zIndex,
          showVertexDots: false,
          autoHiddenDashed: false,
          showNewPointLabels: false,
          existingElements: current,
        });
        const outEl = rebuilt.elements[latexC.outputIndex ?? 0];
        if (!outEl || outEl.type !== 'latex') return el;
        anyChanged = true;
        const updatedLatex: LatexElement = {
          ...outEl,
          id: el.id,
          zIndex: el.zIndex,
          groupId: el.groupId,
          locked: el.locked,
          fontSize: el.fontSize,
          color: el.color,
          fontFamily: el.fontFamily,
          textAlign: el.textAlign,
          renderMode: el.renderMode,
          textFrameStyle: el.textFrameStyle,
          textFrameAccent: el.textFrameAccent,
          constraints: el.constraints?.map((item) =>
            item === latexC ? { ...latexC, lastInputs: resolved } : item
          ),
        };
        updatedLatex.bbox = recomputeElementBBox(updatedLatex);
        return updatedLatex;
      }

      if (el.type !== 'geometry' || !el.constraints || el.constraints.length === 0) {
        return el;
      }

      let curGeo: GeometryElement = el;
      let vertices = el.vertices;
      let changed = false;

      for (const c of el.constraints) {
        if (c.kind === 'reconstruct') {
          const nextInputs = c.inputRefs.map((r) => resolveGeoPointRef(r, allById));
          if (nextInputs.some((p) => !p)) continue;
          const resolved = nextInputs as Point[];
          if (!pointsDiffer(c.lastInputs, resolved)) continue;
          const res = executeConstruction({
            toolId: c.toolId as ConstructionToolId,
            points: resolved,
            paramValue: c.paramValue,
            color: curGeo.color,
            strokeWidth: curGeo.strokeWidth,
            zIndex: curGeo.zIndex,
            showVertexDots: Boolean(curGeo.showVertexDots),
            autoHiddenDashed: curGeo.edges.some((edge) => edge.dashed),
            dashed: curGeo.edges.some((edge) => edge.dashed),
            showNewPointLabels: false,
            existingElements: current,
          });
          const rebuilt = res.elements[c.outputIndex ?? 0];
          if (!rebuilt || rebuilt.type !== 'geometry') continue;
          const prevVertMap = new Map(vertices.map((v) => [v.id, v]));
          const preserveDynamicMeasureLabel = c.toolId === 'angle-measure';
          const mergedVerts = rebuilt.vertices.map((rv) => {
            const prevV = prevVertMap.get(rv.id);
            if (!prevV) return rv;
            const keepPrevLabel =
              !(preserveDynamicMeasureLabel && rv.id === 'b') &&
              (prevV.label !== undefined || rv.label === undefined);
            return {
              ...rv,
              ...(keepPrevLabel && prevV.label !== undefined ? { label: prevV.label } : {}),
              ...(keepPrevLabel && prevV.labelOffset !== undefined
                ? { labelOffset: prevV.labelOffset }
                : {}),
              ...(prevV.color !== undefined ? { color: prevV.color } : {}),
            };
          });
          const prevEdgeMap = new Map(curGeo.edges.map((e) => [`${e.from}->${e.to}`, e]));
          const mergedEdges = rebuilt.edges.map((re) => {
            const prevE = prevEdgeMap.get(`${re.from}->${re.to}`);
            if (!prevE) return re;
            return {
              ...re,
              ...(prevE.color !== undefined ? { color: prevE.color } : {}),
              ...(prevE.dashPattern !== undefined ? { dashPattern: prevE.dashPattern } : {}),
              ...(prevE.dashed !== undefined ? { dashed: prevE.dashed } : {}),
            };
          });
          vertices = mergedVerts;
          curGeo = {
            ...rebuilt,
            id: curGeo.id,
            zIndex: curGeo.zIndex,
            groupId: curGeo.groupId,
            locked: curGeo.locked,
            color: curGeo.color,
            strokeWidth: curGeo.strokeWidth,
            fillColor: curGeo.fillColor ?? rebuilt.fillColor,
            showVertexDots: curGeo.showVertexDots ?? rebuilt.showVertexDots,
            vertices: mergedVerts,
            edges: mergedEdges,
            constraints: curGeo.constraints?.map((item) =>
              item === c ? { ...c, lastInputs: resolved } : item
            ),
          };
          changed = true;
        } else if (c.kind === 'point-on-edge') {
          const seg = getHostEdgeEndpoints(allById.get(c.targetElementId), c.fromId, c.toId);
          if (!seg) continue;
          const { a, b } = seg;
          const nx = a.x + (b.x - a.x) * c.t;
          const ny = a.y + (b.y - a.y) * c.t;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (curV && (Math.abs(curV.x - nx) > 1e-4 || Math.abs(curV.y - ny) > 1e-4)) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => (v.id === c.vertexId ? { ...v, x: nx, y: ny } : v));
            changed = true;
          }
        } else if (c.kind === 'point-on-arc') {
          const nextPt = evalPointOnHostArc(allById.get(c.targetElementId), c.arcIndex, c.theta);
          if (!nextPt) continue;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (curV && (Math.abs(curV.x - nextPt.x) > 1e-4 || Math.abs(curV.y - nextPt.y) > 1e-4)) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) =>
              v.id === c.vertexId ? { ...v, x: nextPt.x, y: nextPt.y } : v
            );
            changed = true;
          }
        } else if (c.kind === 'follow-vertex') {
          const host = byId.get(c.targetElementId);
          const tv = host?.vertices.find((v) => v.id === c.targetVertexId);
          if (!tv) continue;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (curV && (Math.abs(curV.x - tv.x) > 1e-4 || Math.abs(curV.y - tv.y) > 1e-4)) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => (v.id === c.vertexId ? { ...v, x: tv.x, y: tv.y } : v));
            changed = true;
          }
        } else if (c.kind === 'midpoint') {
          const pa = byId.get(c.a.elementId)?.vertices.find((v) => v.id === c.a.vertexId);
          const pb = byId.get(c.b.elementId)?.vertices.find((v) => v.id === c.b.vertexId);
          if (!pa || !pb) continue;
          const mx = (pa.x + pb.x) / 2;
          const my = (pa.y + pb.y) / 2;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (curV && (Math.abs(curV.x - mx) > 1e-4 || Math.abs(curV.y - my) > 1e-4)) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => (v.id === c.vertexId ? { ...v, x: mx, y: my } : v));
            changed = true;
          }
        } else if (c.kind === 'line-line-intersection') {
          const pts = c.refs.map((r) => getHostVertexPoint(allById.get(r.elementId), r.vertexId));
          if (pts.some((p) => !p)) continue;
          const [p1, p2, p3, p4] = pts as Point[];
          const hit = lineIntersection2D(p1, p2, p3, p4);
          if (!hit) continue;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (curV && (Math.abs(curV.x - hit.x) > 1e-4 || Math.abs(curV.y - hit.y) > 1e-4)) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => (v.id === c.vertexId ? { ...v, x: hit.x, y: hit.y } : v));
            changed = true;
          }
        } else if (c.kind === 'line-arc-intersection') {
          const p1 = getHostVertexPoint(allById.get(c.lineA.elementId), c.lineA.vertexId);
          const p2 = getHostVertexPoint(allById.get(c.lineB.elementId), c.lineB.vertexId);
          const arcEl = allById.get(c.arcElementId);
          if (!p1 || !p2 || arcEl?.type !== 'geometry' || !arcEl.arcs) continue;
          const arc = arcEl.arcs[c.arcIndex];
          if (!arc) continue;
          const center = arcEl.vertices.find((v) => v.id === arc.centerId);
          if (!center) continue;
          const hits = solveLineArcIntersections(p1, p2, center, arc);
          const hit = hits[c.branch] ?? hits[0];
          if (!hit) continue;
          const curV = vertices.find((v) => v.id === c.vertexId);
          if (
            curV &&
            (Math.abs(curV.x - hit.point.x) > 1e-4 || Math.abs(curV.y - hit.point.y) > 1e-4)
          ) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) =>
              v.id === c.vertexId ? { ...v, x: hit.point.x, y: hit.point.y } : v
            );
            changed = true;
          }
        } else if (c.kind === 'parallel-line') {
          const pA = getHostVertexPoint(allById.get(c.lineA.elementId), c.lineA.vertexId);
          const pB = getHostVertexPoint(allById.get(c.lineB.elementId), c.lineB.vertexId);
          const pThrough = c.through
            ? getHostVertexPoint(allById.get(c.through.elementId), c.through.vertexId)
            : vertices.find((v) => v.id === c.vThroughId) ?? null;
          if (!pA || !pB || !pThrough) continue;
          const dx = pB.x - pA.x;
          const dy = pB.y - pA.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const ux = dx / len;
          const uy = dy / len;
          const span = Math.max(120, len * 0.75);
          const n0 = { x: pThrough.x - ux * span, y: pThrough.y - uy * span };
          const n1 = { x: pThrough.x + ux * span, y: pThrough.y + uy * span };
          const cur0 = vertices.find((v) => v.id === c.vStartId);
          const curP = vertices.find((v) => v.id === c.vThroughId);
          const cur1 = vertices.find((v) => v.id === c.vEndId);
          if (
            (cur0 && (Math.abs(cur0.x - n0.x) > 1e-4 || Math.abs(cur0.y - n0.y) > 1e-4)) ||
            (curP && (Math.abs(curP.x - pThrough.x) > 1e-4 || Math.abs(curP.y - pThrough.y) > 1e-4)) ||
            (cur1 && (Math.abs(cur1.x - n1.x) > 1e-4 || Math.abs(cur1.y - n1.y) > 1e-4))
          ) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) =>
              v.id === c.vStartId
                ? { ...v, x: n0.x, y: n0.y }
                : v.id === c.vThroughId
                  ? { ...v, x: pThrough.x, y: pThrough.y }
                  : v.id === c.vEndId
                    ? { ...v, x: n1.x, y: n1.y }
                    : v
            );
            changed = true;
          }
        } else if (c.kind === 'perp-line') {
          const pA = getHostVertexPoint(allById.get(c.lineA.elementId), c.lineA.vertexId);
          const pB = getHostVertexPoint(allById.get(c.lineB.elementId), c.lineB.vertexId);
          const pThrough = c.through
            ? getHostVertexPoint(allById.get(c.through.elementId), c.through.vertexId)
            : c.fallbackP;
          if (!pA || !pB || !pThrough) continue;
          const abx = pB.x - pA.x;
          const aby = pB.y - pA.y;
          const abLenSq = abx * abx + aby * aby;
          if (abLenSq < 1e-4) continue;
          const tProj = ((pThrough.x - pA.x) * abx + (pThrough.y - pA.y) * aby) / abLenSq;
          const h = { x: pA.x + abx * tProj, y: pA.y + aby * tProj };
          const dxh = h.x - pThrough.x;
          const dyh = h.y - pThrough.y;
          const len = Math.hypot(dxh, dyh);
          const abLen = Math.sqrt(abLenSq);
          // When P lies on AB, fall back to clockwise normal of AB
          const dirX = len > 1 ? dxh / len : -aby / abLen;
          const dirY = len > 1 ? dyh / len : abx / abLen;
          const farP = c.extend
            ? { x: pThrough.x - dirX * 80, y: pThrough.y - dirY * 80 }
            : pThrough;
          const farH = c.extend ? { x: h.x + dirX * 80, y: h.y + dirY * 80 } : h;

          // Update right-angle mark vertices at H toward P and B (or A if coincident with B)
          const u1 = { x: -dirX, y: -dirY };
          const rayTarget = Math.hypot(pB.x - h.x, pB.y - h.y) > 2 ? pB : pA;
          const rdx = rayTarget.x - h.x;
          const rdy = rayTarget.y - h.y;
          const rlen = Math.max(1e-4, Math.hypot(rdx, rdy));
          const u2 = { x: rdx / rlen, y: rdy / rlen };
          const mSize = 13;
          const m0 = { x: h.x + u1.x * mSize, y: h.y + u1.y * mSize };
          const m1 = { x: m0.x + u2.x * mSize, y: m0.y + u2.y * mSize };
          const m2 = { x: h.x + u2.x * mSize, y: h.y + u2.y * mSize };

          const curP = vertices.find((v) => v.id === c.vPId);
          const curH = vertices.find((v) => v.id === c.vHId);
          const curEnd = c.vEndId ? vertices.find((v) => v.id === c.vEndId) : undefined;
          const needsUpdate =
            (curP && (Math.abs(curP.x - farP.x) > 1e-4 || Math.abs(curP.y - farP.y) > 1e-4)) ||
            (curH && (Math.abs(curH.x - h.x) > 1e-4 || Math.abs(curH.y - h.y) > 1e-4)) ||
            (curEnd && (Math.abs(curEnd.x - farH.x) > 1e-4 || Math.abs(curEnd.y - farH.y) > 1e-4));

          if (needsUpdate) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => {
              if (v.id === c.vPId) return { ...v, x: farP.x, y: farP.y };
              if (v.id === c.vHId) return { ...v, x: h.x, y: h.y };
              if (c.vEndId && v.id === c.vEndId) return { ...v, x: farH.x, y: farH.y };
              if (c.markIds) {
                if (v.id === c.markIds[0]) return { ...v, x: m0.x, y: m0.y };
                if (v.id === c.markIds[1]) return { ...v, x: m1.x, y: m1.y };
                if (v.id === c.markIds[2]) return { ...v, x: m2.x, y: m2.y };
              }
              return v;
            });
            changed = true;
          }
        } else if (c.kind === 'angle-bisector') {
          const pA = getHostVertexPoint(allById.get(c.a.elementId), c.a.vertexId);
          const pB = getHostVertexPoint(allById.get(c.b.elementId), c.b.vertexId);
          const pC = getHostVertexPoint(allById.get(c.c.elementId), c.c.vertexId);
          if (!pA || !pB || !pC) continue;
          const l1 = Math.hypot(pA.x - pB.x, pA.y - pB.y);
          const l2 = Math.hypot(pC.x - pB.x, pC.y - pB.y);
          if (l1 < 1e-4 || l2 < 1e-4) continue;
          let tip: Point;
          if (c.segmentOnly) {
            const s = l1 / (l1 + l2);
            tip = { x: pA.x + (pC.x - pA.x) * s, y: pA.y + (pC.y - pA.y) * s };
          } else {
            const u1 = { x: (pA.x - pB.x) / l1, y: (pA.y - pB.y) / l1 };
            const u2 = { x: (pC.x - pB.x) / l2, y: (pC.y - pB.y) / l2 };
            const sx = u1.x + u2.x;
            const sy = u1.y + u2.y;
            const sl = Math.hypot(sx, sy);
            const bx = sl > 1e-4 ? sx / sl : -u1.y;
            const by = sl > 1e-4 ? sy / sl : u1.x;
            const reach = Math.max(120, Math.min(l1, l2));
            tip = { x: pB.x + bx * reach, y: pB.y + by * reach };
          }
          const curB = vertices.find((v) => v.id === c.vVertexId);
          const curT = vertices.find((v) => v.id === c.vTipId);
          if (
            (curB && (Math.abs(curB.x - pB.x) > 1e-4 || Math.abs(curB.y - pB.y) > 1e-4)) ||
            (curT && (Math.abs(curT.x - tip.x) > 1e-4 || Math.abs(curT.y - tip.y) > 1e-4))
          ) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) =>
              v.id === c.vVertexId
                ? { ...v, x: pB.x, y: pB.y }
                : v.id === c.vTipId
                  ? { ...v, x: tip.x, y: tip.y }
                  : v
            );
            changed = true;
          }
        } else if (c.kind === 'median') {
          const pA = getHostVertexPoint(allById.get(c.a.elementId), c.a.vertexId);
          const pB = getHostVertexPoint(allById.get(c.b.elementId), c.b.vertexId);
          const pC = getHostVertexPoint(allById.get(c.c.elementId), c.c.vertexId);
          if (!pA || !pB || !pC) continue;
          const m = { x: (pB.x + pC.x) / 2, y: (pB.y + pC.y) / 2 };
          const curA = vertices.find((v) => v.id === c.vAId);
          const curM = vertices.find((v) => v.id === c.vMId);
          if (
            (curA && (Math.abs(curA.x - pA.x) > 1e-4 || Math.abs(curA.y - pA.y) > 1e-4)) ||
            (curM && (Math.abs(curM.x - m.x) > 1e-4 || Math.abs(curM.y - m.y) > 1e-4))
          ) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) =>
              v.id === c.vAId
                ? { ...v, x: pA.x, y: pA.y }
                : v.id === c.vMId
                  ? { ...v, x: m.x, y: m.y }
                  : v
            );
            changed = true;
          }
        } else if (c.kind === 'perp-bisector') {
          const pA = getHostVertexPoint(allById.get(c.a.elementId), c.a.vertexId);
          const pB = getHostVertexPoint(allById.get(c.b.elementId), c.b.vertexId);
          if (!pA || !pB) continue;
          const dx = pB.x - pA.x;
          const dy = pB.y - pA.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const mx = (pA.x + pB.x) / 2;
          const my = (pA.y + pB.y) / 2;
          const nx = -dy / len;
          const ny = dx / len;
          const span = Math.max(90, len * 0.65);
          const top = { x: mx + nx * span, y: my + ny * span };
          const bot = { x: mx - nx * span, y: my - ny * span };
          const u2 = { x: dx / len, y: dy / len };
          const mSize = 13;
          const m0 = { x: mx + nx * mSize, y: my + ny * mSize };
          const m1 = { x: m0.x + u2.x * mSize, y: m0.y + u2.y * mSize };
          const m2 = { x: mx + u2.x * mSize, y: my + u2.y * mSize };
          const curTop = vertices.find((v) => v.id === c.vTopId);
          const curMid = vertices.find((v) => v.id === c.vMidId);
          const curBot = vertices.find((v) => v.id === c.vBotId);
          if (
            (curTop && (Math.abs(curTop.x - top.x) > 1e-4 || Math.abs(curTop.y - top.y) > 1e-4)) ||
            (curMid && (Math.abs(curMid.x - mx) > 1e-4 || Math.abs(curMid.y - my) > 1e-4)) ||
            (curBot && (Math.abs(curBot.x - bot.x) > 1e-4 || Math.abs(curBot.y - bot.y) > 1e-4))
          ) {
            if (!changed) vertices = [...vertices];
            vertices = vertices.map((v) => {
              if (v.id === c.vTopId) return { ...v, x: top.x, y: top.y };
              if (v.id === c.vMidId) return { ...v, x: mx, y: my };
              if (v.id === c.vBotId) return { ...v, x: bot.x, y: bot.y };
              if (c.markIds) {
                if (v.id === c.markIds[0]) return { ...v, x: m0.x, y: m0.y };
                if (v.id === c.markIds[1]) return { ...v, x: m1.x, y: m1.y };
                if (v.id === c.markIds[2]) return { ...v, x: m2.x, y: m2.y };
              }
              return v;
            });
            changed = true;
          }
        }
      }

      if (!changed) return curGeo;
      if (curGeo.stampType === 'line-infinite' || curGeo.stampType === 'ray') {
        const v0 = vertices.find((v) => v.id === 'v0');
        const v1 = vertices.find((v) => v.id === 'v1');
        if (v0 && v1) {
          const len = Math.max(1e-4, Math.hypot(v1.x - v0.x, v1.y - v0.y));
          const ux = (v1.x - v0.x) / len;
          const uy = (v1.y - v0.y) / len;
          const ext = Math.max(48, len * (curGeo.stampType === 'ray' ? 0.45 : 0.38));
          vertices = vertices.map((v) => {
            if (v.id === 'ext0') return { ...v, x: v0.x - ux * ext, y: v0.y - uy * ext };
            if (v.id === 'ext1') return { ...v, x: v1.x + ux * ext, y: v1.y + uy * ext };
            return v;
          });
        }
      }
      anyChanged = true;
      const updated: GeometryElement = { ...curGeo, vertices };
      updated.bbox = recomputeElementBBox(updated);
      return updated;
    });

    current = next;
    if (!anyChanged) break;
  }
  return current;
}

/**
 * When a segment/line connecting standalone points (e.g. G and E) is dragged directly,
 * moves those standalone point elements along with the dragged segment before recomputing dependencies.
 */
export function propagateDrivenPointHosts(
  baseSnapshot: BoardElement[],
  transformedMap: Map<ElementId, BoardElement>
): Map<ElementId, BoardElement> {
  const result = new Map(transformedMap);
  const baseById = new Map(baseSnapshot.map((el) => [el.id, el]));

  const freePointHosts = baseSnapshot.filter(
    (el): el is GeometryElement =>
      !result.has(el.id) &&
      el.type === 'geometry' &&
      !el.locked &&
      !el.solid3d &&
      el.vertices.length === 1 &&
      el.edges.length === 0 &&
      !(el.arcs && el.arcs.length > 0) &&
      !(el.constraints && el.constraints.length > 0)
  );

  for (const [id, nextEl] of transformedMap.entries()) {
    const prevEl = baseById.get(id);
    if (!prevEl || prevEl.type !== 'geometry' || nextEl.type !== 'geometry') continue;
    if (prevEl.solid3d || nextEl.solid3d) continue;

    // 1. Explicit follow-vertex links to standalone points
    if (nextEl.constraints) {
      for (const c of nextEl.constraints) {
        if (c.kind !== 'follow-vertex') continue;
        if (result.has(c.targetElementId)) continue;
        const host = baseById.get(c.targetElementId);
        if (
          !host ||
          host.type !== 'geometry' ||
          host.locked ||
          host.solid3d ||
          host.vertices.length !== 1 ||
          host.edges.length > 0 ||
          (host.arcs && host.arcs.length > 0)
        ) {
          continue;
        }
        const vAfter = nextEl.vertices.find((v) => v.id === c.vertexId);
        if (!vAfter) continue;
        if (!host.constraints || host.constraints.length === 0) {
          const moved: GeometryElement = {
            ...host,
            vertices: [{ ...host.vertices[0], x: vAfter.x, y: vAfter.y }],
          };
          moved.bbox = recomputeElementBBox(moved);
          result.set(host.id, moved);
        } else if (
          host.constraints.some(
            (hc) => hc.kind === 'point-on-edge' || hc.kind === 'point-on-arc'
          )
        ) {
          const slid = moveConstrained2DVertex(host, c.targetVertexId, vAfter, baseSnapshot);
          if (slid) result.set(host.id, slid);
        }
      }
    }

    // 2. Coincident standalone free point dots sitting at vertices of the dragged segment/line
    for (const prevV of prevEl.vertices) {
      if (prevV.hideDot) continue;
      const nextV = nextEl.vertices.find((v) => v.id === prevV.id);
      if (!nextV) continue;
      for (const freePt of freePointHosts) {
        if (result.has(freePt.id)) continue;
        const fv = freePt.vertices[0];
        if (Math.hypot(fv.x - prevV.x, fv.y - prevV.y) <= 2.5) {
          const moved: GeometryElement = {
            ...freePt,
            vertices: [{ ...fv, x: nextV.x, y: nextV.y }],
          };
          moved.bbox = recomputeElementBBox(moved);
          result.set(freePt.id, moved);
        }
      }
    }
  }

  return result;
}
