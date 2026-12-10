import type { BoardElement, GeometryElement, Point, StrokeElement } from '../../types/scene';

export function distPointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function hitTestStroke(stroke: StrokeElement, point: Point, radius: number): boolean {
  const r = radius + stroke.size * 0.5;
  if (
    point.x < stroke.bbox.minX - r ||
    point.x > stroke.bbox.maxX + r ||
    point.y < stroke.bbox.minY - r ||
    point.y > stroke.bbox.maxY + r
  ) {
    return false;
  }

  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return Math.hypot(point.x - pts[0].x, point.y - pts[0].y) <= r;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (distPointToSegment(point, pts[i], pts[i + 1]) <= r) {
      return true;
    }
  }
  return false;
}

export function hitTestGeometry(geo: GeometryElement, point: Point, radius: number): boolean {
  const r = radius + geo.strokeWidth * 0.6;
  if (
    point.x < geo.bbox.minX - r ||
    point.x > geo.bbox.maxX + r ||
    point.y < geo.bbox.minY - r ||
    point.y > geo.bbox.maxY + r
  ) {
    return false;
  }
  const map = new Map(geo.vertices.map((v) => [v.id, v]));
  for (const edge of geo.edges) {
    const a = map.get(edge.from);
    const b = map.get(edge.to);
    if (!a || !b) continue;
    if (distPointToSegment(point, a, b) <= r) return true;
  }
  if (geo.arcs) {
    for (const arc of geo.arcs) {
      const c = map.get(arc.centerId);
      if (!c) continue;
      const steps = 36;
      const cosR = Math.cos(arc.rotation);
      const sinR = Math.sin(arc.rotation);
      let prev: Point | null = null;
      for (let i = 0; i <= steps; i++) {
        const t = arc.startAngle + ((arc.endAngle - arc.startAngle) * i) / steps;
        const lx = Math.cos(t) * arc.rx;
        const ly = Math.sin(t) * arc.ry;
        const pt = {
          x: c.x + lx * cosR - ly * sinR,
          y: c.y + lx * sinR + ly * cosR,
        };
        if (prev && distPointToSegment(point, prev, pt) <= r) return true;
        prev = pt;
      }
    }
  }
  for (const v of geo.vertices) {
    if (!v.hideDot && Math.hypot(point.x - v.x, point.y - v.y) <= r + 4) {
      return true;
    }
  }
  if (geo.arcs) {
    for (const arc of geo.arcs) {
      if (Math.abs(arc.endAngle - arc.startAngle) < Math.PI * 1.99) continue;
      const c = map.get(arc.centerId);
      if (!c || arc.rx <= 0 || arc.ry <= 0) continue;
      const cosR = Math.cos(-arc.rotation);
      const sinR = Math.sin(-arc.rotation);
      const dx = point.x - c.x;
      const dy = point.y - c.y;
      const lx = dx * cosR - dy * sinR;
      const ly = dx * sinR + dy * cosR;
      if ((lx * lx) / (arc.rx * arc.rx) + (ly * ly) / (arc.ry * arc.ry) <= 1) {
        return true;
      }
    }
  }
  if (geo.edges.length >= 3 && geo.vertices.length >= 3) {
    const poly = extractClosedPolygonVertices(geo);
    if (poly && pointInPolygon(point, poly)) {
      return true;
    }
  }
  return false;
}

function extractClosedPolygonVertices(geo: GeometryElement): Point[] | null {
  const adj = new Map<string, string[]>();
  for (const e of geo.edges) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from)!.push(e.to);
    adj.get(e.to)!.push(e.from);
  }
  if (adj.size < 3) return null;
  const firstId = geo.vertices.find((v) => adj.has(v.id))?.id;
  if (!firstId) return null;
  const vMap = new Map(geo.vertices.map((v) => [v.id, v]));
  const ordered: Point[] = [];
  const visited = new Set<string>();
  let prev: string | null = null;
  let curr: string | undefined = firstId;
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    const pt = vMap.get(curr);
    if (!pt) return null;
    ordered.push(pt);
    const neighbors: string[] = adj.get(curr) ?? [];
    const nextId: string | undefined = neighbors.find((n: string) => n !== prev && !visited.has(n));
    if (!nextId) {
      if (ordered.length >= 3 && neighbors.includes(firstId)) {
        return ordered;
      }
      return null;
    }
    prev = curr;
    curr = nextId;
  }
  return null;
}

export function hitTestElement(el: BoardElement, point: Point, radius = 6): boolean {
  switch (el.type) {
    case 'stroke':
      return hitTestStroke(el, point, radius);
    case 'geometry':
      return hitTestGeometry(el, point, radius);
    case 'image':
    case 'latex':
    case 'variation-table':
    case 'function-graph':
    case 'curtain':
    case 'frame':
      return (
        point.x >= el.bbox.minX - radius &&
        point.x <= el.bbox.maxX + radius &&
        point.y >= el.bbox.minY - radius &&
        point.y <= el.bbox.maxY + radius
      );
  }
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
