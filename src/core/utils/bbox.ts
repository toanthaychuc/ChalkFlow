import { A4_PAGE_WIDTH, type BBox, type BoardElement, type Point, type StrokePoint } from '../../types/scene';

export function isInsideA4Paper(pt: Point, padding = 0): boolean {
  return pt.x >= padding && pt.x <= A4_PAGE_WIDTH - padding && pt.y >= padding;
}

export function clampPointToA4Paper(pt: Point, padding = 0): Point {
  return {
    x: Math.max(padding, Math.min(A4_PAGE_WIDTH - padding, pt.x)),
    y: Math.max(padding, pt.y),
  };
}

export function computeStrokeBBox(points: StrokePoint[], padding = 0): BBox {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
}

export function computePointsBBox(points: Point[], padding = 0): BBox {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
}

export function bboxesIntersect(a: BBox, b: BBox): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function mergeBBoxes(boxes: BBox[]): BBox {
  if (boxes.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of boxes) {
    if (box.minX < minX) minX = box.minX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.maxY > maxY) maxY = box.maxY;
  }
  return { minX, minY, maxX, maxY };
}

export function recomputeElementBBox(el: BoardElement): BBox {
  switch (el.type) {
    case 'stroke':
      return computeStrokeBBox(el.points, el.size * 0.75 + 2);
    case 'geometry': {
      const pts: Point[] = [...el.vertices];
      if (el.arcs && el.arcs.length > 0) {
        const vMap = new Map(el.vertices.map((v) => [v.id, v]));
        for (const arc of el.arcs) {
          const c = vMap.get(arc.centerId);
          if (!c) continue;
          const r = Math.max(arc.rx, arc.ry);
          pts.push({ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r });
        }
      }
      return computePointsBBox(pts, el.strokeWidth + 14);
    }
    case 'image':
    case 'latex':
    case 'variation-table':
    case 'function-graph':
    case 'curtain':
    case 'frame':
      return {
        minX: el.x,
        minY: el.y,
        maxX: el.x + el.width,
        maxY: el.y + el.height,
      };
  }
}

export function generateId(prefix = 'el'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}
