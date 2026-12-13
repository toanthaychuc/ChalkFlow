import type { BBox, BoardElement, ElementId, Point } from '../../types/scene';
import { bboxesIntersect, generateId, mergeBBoxes, recomputeElementBBox } from '../utils/bbox';
import { distPointToSegment, hitTestElement, pointInPolygon } from './HitTest';

export function isStandalonePointElement(el: BoardElement): boolean {
  return (
    el.type === 'geometry' &&
    !el.solid3d &&
    el.vertices.length === 1 &&
    el.edges.length === 0 &&
    !(el.arcs && el.arcs.length > 0)
  );
}

function segmentIntersectsRect(a: Point, b: Point, rect: BBox): boolean {
  const inRect = (p: Point) =>
    p.x >= rect.minX && p.x <= rect.maxX && p.y >= rect.minY && p.y <= rect.maxY;
  if (inRect(a) || inRect(b)) return true;
  if (
    Math.max(a.x, b.x) < rect.minX ||
    Math.min(a.x, b.x) > rect.maxX ||
    Math.max(a.y, b.y) < rect.minY ||
    Math.min(a.y, b.y) > rect.maxY
  ) {
    return false;
  }
  const corners: [Point, Point][] = [
    [
      { x: rect.minX, y: rect.minY },
      { x: rect.maxX, y: rect.minY },
    ],
    [
      { x: rect.maxX, y: rect.minY },
      { x: rect.maxX, y: rect.maxY },
    ],
    [
      { x: rect.maxX, y: rect.maxY },
      { x: rect.minX, y: rect.maxY },
    ],
    [
      { x: rect.minX, y: rect.maxY },
      { x: rect.minX, y: rect.minY },
    ],
  ];
  const ccw = (p1: Point, p2: Point, p3: Point) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  for (const [c1, c2] of corners) {
    if (ccw(a, c1, c2) !== ccw(b, c1, c2) && ccw(a, b, c1) !== ccw(a, b, c2)) {
      return true;
    }
    if (distPointToSegment(c1, a, b) <= 1) return true;
  }
  return false;
}

export function selectElementsInRect(
  elements: BoardElement[],
  rect: BBox
): ElementId[] {
  const selected = new Set<ElementId>();
  const groupIds = new Set<string>();

  const pointInRect = (p: Point) =>
    p.x >= rect.minX && p.x <= rect.maxX && p.y >= rect.minY && p.y <= rect.maxY;

  for (const el of elements) {
    if (el.locked || !bboxesIntersect(el.bbox, rect)) continue;

    let matched = false;
    if (el.type === 'stroke') {
      matched = el.points.some(pointInRect);
    } else if (el.type === 'geometry') {
      if (el.vertices.some(pointInRect)) {
        matched = true;
      } else if (!el.solid3d && !el.arcs?.length && el.edges.length > 0) {
        const vMap = new Map(el.vertices.map((v) => [v.id, v]));
        matched = el.edges.some((edge) => {
          const a = vMap.get(edge.from);
          const b = vMap.get(edge.to);
          return Boolean(a && b && segmentIntersectsRect(a, b, rect));
        });
      } else {
        matched = bboxesIntersect(el.bbox, rect);
      }
    } else {
      matched = true;
    }

    if (matched) {
      selected.add(el.id);
      if (el.groupId) groupIds.add(el.groupId);
    }
  }

  if (groupIds.size > 0) {
    for (const el of elements) {
      if (el.groupId && groupIds.has(el.groupId)) {
        selected.add(el.id);
      }
    }
  }

  return Array.from(selected);
}

export function selectElementsInLasso(
  elements: BoardElement[],
  lassoPolygon: Point[]
): ElementId[] {
  if (lassoPolygon.length < 3) return [];
  const selected = new Set<ElementId>();
  const groupIds = new Set<string>();

  for (const el of elements) {
    if (el.locked) continue;
    let matched = false;
    if (el.type === 'stroke') {
      let insideCount = 0;
      for (let i = 0; i < el.points.length; i++) {
        if (pointInPolygon(el.points[i], lassoPolygon)) {
          insideCount++;
        }
      }
      if (insideCount > 0 && insideCount >= Math.min(2, Math.ceil(el.points.length * 0.25))) {
        matched = true;
      }
    } else if (el.type === 'geometry') {
      if (el.vertices.some((v) => pointInPolygon(v, lassoPolygon))) {
        matched = true;
      }
    } else {
      const cx = (el.bbox.minX + el.bbox.maxX) / 2;
      const cy = (el.bbox.minY + el.bbox.maxY) / 2;
      if (pointInPolygon({ x: cx, y: cy }, lassoPolygon)) {
        matched = true;
      }
    }

    if (matched) {
      selected.add(el.id);
      if (el.groupId) groupIds.add(el.groupId);
    }
  }

  // Expand to full groups
  if (groupIds.size > 0) {
    for (const el of elements) {
      if (el.groupId && groupIds.has(el.groupId)) {
        selected.add(el.id);
      }
    }
  }

  return Array.from(selected);
}

export function selectElementAtPoint(
  elements: BoardElement[],
  point: Point,
  hitTol = 8
): ElementId[] {
  const pointTol = Math.max(12, hitTol * 1.25);
  // Pass 1: standalone point elements have top priority so clicking a point on/near a segment selects ONLY that point
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.locked || el.type !== 'geometry' || !isStandalonePointElement(el)) continue;
    const v = el.vertices[0];
    if (Math.hypot(point.x - v.x, point.y - v.y) <= pointTol) {
      if (el.groupId) {
        return elements.filter((other) => other.groupId === el.groupId).map((o) => o.id);
      }
      return [el.id];
    }
  }
  // Pass 2: lines, segments, polygons, 3D solids, strokes, and other elements
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.locked || isStandalonePointElement(el)) continue;
    if (hitTestElement(el, point, hitTol)) {
      if (el.groupId) {
        return elements.filter((other) => other.groupId === el.groupId).map((o) => o.id);
      }
      return [el.id];
    }
  }
  return [];
}

export function getSelectionBBox(elements: BoardElement[], selectedIds: Set<ElementId>): BBox | null {
  const boxes: BBox[] = [];
  for (const el of elements) {
    if (selectedIds.has(el.id)) boxes.push(el.bbox);
  }
  if (boxes.length === 0) return null;
  return mergeBBoxes(boxes);
}

export function translateElement(el: BoardElement, dx: number, dy: number): BoardElement {
  switch (el.type) {
    case 'stroke': {
      const next = {
        ...el,
        points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'geometry': {
      const next = {
        ...el,
        vertices: el.vertices.map((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
        ...(el.constraints
          ? {
              constraints: el.constraints.map((c) => {
                if (c.kind === 'perp-line') {
                  return { ...c, fallbackP: { x: c.fallbackP.x + dx, y: c.fallbackP.y + dy } };
                }
                if (c.kind === 'reconstruct') {
                  return {
                    ...c,
                    inputRefs: c.inputRefs.map((r) =>
                      r.kind === 'fixed' ? { ...r, x: r.x + dx, y: r.y + dy } : r
                    ),
                    ...(c.lastInputs
                      ? { lastInputs: c.lastInputs.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
                      : {}),
                  };
                }
                return c;
              }),
            }
          : {}),
        ...(el.solid3d
          ? {
              solid3d: {
                ...el.solid3d,
                cx: el.solid3d.cx + dx,
                cy: el.solid3d.cy + dy,
              },
            }
          : {}),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'latex': {
      const next = {
        ...el,
        x: el.x + dx,
        y: el.y + dy,
        ...(el.constraints
          ? {
              constraints: el.constraints.map((c) =>
                c.kind === 'reconstruct'
                  ? {
                      ...c,
                      inputRefs: c.inputRefs.map((r) =>
                        r.kind === 'fixed' ? { ...r, x: r.x + dx, y: r.y + dy } : r
                      ),
                      ...(c.lastInputs
                        ? { lastInputs: c.lastInputs.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
                        : {}),
                    }
                  : c
              ),
            }
          : {}),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'image':
    case 'variation-table':
    case 'function-graph':
    case 'curtain':
    case 'frame': {
      const next = { ...el, x: el.x + dx, y: el.y + dy };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
  }
}

export function transformElement(
  el: BoardElement,
  origin: Point,
  scaleX: number,
  scaleY: number,
  rotationRad: number
): BoardElement {
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);

  const tx = (x: number, y: number): Point => {
    const sx = (x - origin.x) * scaleX;
    const sy = (y - origin.y) * scaleY;
    return {
      x: origin.x + sx * cos - sy * sin,
      y: origin.y + sx * sin + sy * cos,
    };
  };

  switch (el.type) {
    case 'stroke': {
      const next = {
        ...el,
        points: el.points.map((p) => {
          const pt = tx(p.x, p.y);
          return { ...p, x: pt.x, y: pt.y };
        }),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'geometry': {
      const solid3dNext =
        el.solid3d && Math.abs(rotationRad) < 1e-6
          ? {
              ...el.solid3d,
              cx: tx(el.solid3d.cx, el.solid3d.cy).x,
              cy: tx(el.solid3d.cx, el.solid3d.cy).y,
              scale: Math.max(
                18,
                el.solid3d.scale * ((Math.abs(scaleX) + Math.abs(scaleY)) / 2)
              ),
            }
          : undefined;
      const next = {
        ...el,
        vertices: el.vertices.map((v) => {
          const pt = tx(v.x, v.y);
          return { ...v, x: pt.x, y: pt.y };
        }),
        arcs: el.arcs?.map((arc) => ({
          ...arc,
          rx: arc.rx * Math.abs(scaleX),
          ry: arc.ry * Math.abs(scaleY),
          rotation: arc.rotation + rotationRad,
        })),
        ...(solid3dNext ? { solid3d: solid3dNext } : el.solid3d ? { solid3d: undefined } : {}),
        ...(el.constraints
          ? {
              constraints: el.constraints.map((c) => {
                if (c.kind === 'perp-line') {
                  return { ...c, fallbackP: tx(c.fallbackP.x, c.fallbackP.y) };
                }
                if (c.kind === 'reconstruct') {
                  return {
                    ...c,
                    inputRefs: c.inputRefs.map((r) =>
                      r.kind === 'fixed' ? { kind: 'fixed' as const, ...tx(r.x, r.y) } : r
                    ),
                    ...(c.lastInputs
                      ? { lastInputs: c.lastInputs.map((p) => tx(p.x, p.y)) }
                      : {}),
                  };
                }
                return c;
              }),
            }
          : {}),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'image': {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const newCenter = tx(cx, cy);
      const newW = Math.max(16, el.width * Math.abs(scaleX));
      const newH = Math.max(16, el.height * Math.abs(scaleY));
      const next = {
        ...el,
        x: newCenter.x - newW / 2,
        y: newCenter.y - newH / 2,
        width: newW,
        height: newH,
        rotation: el.rotation + rotationRad,
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
    case 'latex':
    case 'variation-table':
    case 'function-graph':
    case 'curtain':
    case 'frame': {
      const pt = tx(el.x, el.y);
      const next = {
        ...el,
        x: pt.x,
        y: pt.y,
        width: Math.max(40, el.width * Math.abs(scaleX)),
        height: Math.max(24, el.height * Math.abs(scaleY)),
      };
      next.bbox = recomputeElementBBox(next);
      return next;
    }
  }
}

export function recolorElement(el: BoardElement, color: string): BoardElement {
  if (el.type === 'geometry') {
    return { ...el, color, fillColor: el.fillColor ? color : undefined };
  }
  if (
    el.type === 'stroke' ||
    el.type === 'latex' ||
    el.type === 'variation-table' ||
    el.type === 'curtain' ||
    el.type === 'frame'
  ) {
    return { ...el, color };
  }
  if (el.type === 'function-graph') {
    return { ...el, axisColor: color };
  }
  return el;
}

export function cloneElementsForDuplicate(
  selected: BoardElement[],
  maxZIndex: number,
  offset = 24
): BoardElement[] {
  const groupRemap = new Map<string, string>();
  return selected.map((el, idx) => {
    let nextGroupId = el.groupId;
    if (el.groupId) {
      if (!groupRemap.has(el.groupId)) {
        groupRemap.set(el.groupId, generateId('grp'));
      }
      nextGroupId = groupRemap.get(el.groupId);
    }
    const moved = translateElement(el, offset, offset);
    return {
      ...moved,
      id: generateId(el.type === 'stroke' ? 'str' : el.type === 'geometry' ? 'geo' : 'el'),
      zIndex: maxZIndex + idx + 1,
      groupId: nextGroupId,
    };
  });
}
