import type {
  BoardElement,
  GeometryElement,
  Point,
  StrokeElement,
  StrokePoint,
} from '../../types/scene';
import { generateId, recomputeElementBBox } from '../utils/bbox';
import { distPointToSegment, hitTestGeometry, hitTestStroke } from './HitTest';

export interface EraseResult {
  nextElements: BoardElement[];
  removed: BoardElement[];
  added: BoardElement[];
}

/**
 * Stroke Eraser: removes entire strokes or geometry objects touched by the eraser segment.
 * Ignores image/latex elements to avoid accidental deletion while erasing solutions.
 */
export function applyStrokeEraser(
  elements: BoardElement[],
  eraserPoints: Point[],
  radius: number
): EraseResult {
  if (eraserPoints.length === 0) {
    return { nextElements: elements, removed: [], added: [] };
  }
  let segMinX = Infinity;
  let segMinY = Infinity;
  let segMaxX = -Infinity;
  let segMaxY = -Infinity;
  for (let i = 0; i < eraserPoints.length; i++) {
    const ep = eraserPoints[i];
    if (ep.x < segMinX) segMinX = ep.x;
    if (ep.y < segMinY) segMinY = ep.y;
    if (ep.x > segMaxX) segMaxX = ep.x;
    if (ep.y > segMaxY) segMaxY = ep.y;
  }

  const removed: BoardElement[] = [];
  const nextElements: BoardElement[] = [];

  for (const el of elements) {
    if (el.locked || (el.type !== 'stroke' && el.type !== 'geometry')) {
      nextElements.push(el);
      continue;
    }

    const pad = radius + (el.type === 'stroke' ? el.size * 0.5 : el.strokeWidth * 0.6) + 2;
    if (
      el.bbox.maxX + pad < segMinX ||
      el.bbox.minX - pad > segMaxX ||
      el.bbox.maxY + pad < segMinY ||
      el.bbox.minY - pad > segMaxY
    ) {
      nextElements.push(el);
      continue;
    }

    let hit = false;
    if (el.type === 'stroke') {
      for (const ep of eraserPoints) {
        if (hitTestStroke(el, ep, radius)) {
          hit = true;
          break;
        }
      }
    } else {
      for (const ep of eraserPoints) {
        if (hitTestGeometry(el, ep, radius)) {
          hit = true;
          break;
        }
      }
    }

    if (hit) {
      removed.push(el);
    } else {
      nextElements.push(el);
    }
  }

  return { nextElements, removed, added: [] };
}

/**
 * Precision Vector Eraser:
 * - Splits handwritten strokes into crisp sub-strokes where erased.
 * - Splits geometry edges into remaining sub-segments where erased.
 * - Intentionally ignores images and LaTeX formulas per design specification.
 */
export function applyPrecisionEraser(
  elements: BoardElement[],
  eraserPoints: Point[],
  radius: number
): EraseResult {
  if (eraserPoints.length === 0) {
    return { nextElements: elements, removed: [], added: [] };
  }

  const removed: BoardElement[] = [];
  const added: BoardElement[] = [];
  const nextElements: BoardElement[] = [];

  for (const el of elements) {
    if (el.locked || (el.type !== 'stroke' && el.type !== 'geometry')) {
      nextElements.push(el);
      continue;
    }

    // Quick BBox reject
    let nearAny = false;
    const pad = radius + (el.type === 'stroke' ? el.size : el.strokeWidth) + 4;
    for (const ep of eraserPoints) {
      if (
        ep.x >= el.bbox.minX - pad &&
        ep.x <= el.bbox.maxX + pad &&
        ep.y >= el.bbox.minY - pad &&
        ep.y <= el.bbox.maxY + pad
      ) {
        nearAny = true;
        break;
      }
    }
    if (!nearAny) {
      nextElements.push(el);
      continue;
    }

    if (el.type === 'stroke') {
      const splitResult = splitStrokeByEraser(el, eraserPoints, radius);
      if (!splitResult.changed) {
        nextElements.push(el);
      } else {
        removed.push(el);
        for (const piece of splitResult.pieces) {
          added.push(piece);
          nextElements.push(piece);
        }
      }
    } else if (el.type === 'geometry') {
      const splitGeo = splitGeometryByEraser(el, eraserPoints, radius);
      if (!splitGeo.changed) {
        nextElements.push(el);
      } else {
        removed.push(el);
        for (const piece of splitGeo.pieces) {
          added.push(piece);
          nextElements.push(piece);
        }
      }
    }
  }

  return { nextElements, removed, added };
}

function splitStrokeByEraser(
  stroke: StrokeElement,
  eraserPoints: Point[],
  radius: number
): { changed: boolean; pieces: StrokeElement[] } {
  const effectiveR = radius + stroke.size * 0.45;
  const pts = stroke.points;
  if (pts.length === 0) return { changed: false, pieces: [] };

  // Subdivide long segments first (e.g. straightened highlighter or fast stroke) while capping
  // subdivision density so zooming in (220%+) never explodes strokes into thousands of samples.
  const dense = densifyStrokePoints(pts, Math.max(6, effectiveR * 0.65));
  const keepFlags = dense.map((p) => {
    for (let i = 0; i < eraserPoints.length; i++) {
      if (Math.hypot(p.x - eraserPoints[i].x, p.y - eraserPoints[i].y) <= effectiveR) {
        return false;
      }
      if (i > 0 && distPointToSegment(p, eraserPoints[i - 1], eraserPoints[i]) <= effectiveR) {
        return false;
      }
    }
    return true;
  });

  if (keepFlags.every(Boolean)) {
    return { changed: false, pieces: [] };
  }

  const chunks: StrokePoint[][] = [];
  let current: StrokePoint[] = [];
  for (let i = 0; i < dense.length; i++) {
    if (keepFlags[i]) {
      current.push(dense[i]);
    } else if (current.length > 0) {
      if (current.length >= 2 || dense.length === 1) {
        chunks.push(current);
      }
      current = [];
    }
  }
  if (current.length >= 2) {
    chunks.push(current);
  }

  const pieces: StrokeElement[] = chunks.map((chunk, idx) => {
    const piece: StrokeElement = {
      ...stroke,
      id: idx === 0 && chunks.length === 1 ? generateId('str') : generateId('str'),
      points: chunk,
    };
    piece.bbox = recomputeElementBBox(piece);
    return piece;
  });

  return { changed: true, pieces };
}

function splitGeometryByEraser(
  geo: GeometryElement,
  eraserPoints: Point[],
  radius: number
): { changed: boolean; pieces: GeometryElement[] } {
  const effectiveR = radius + geo.strokeWidth * 0.5;
  const vMap = new Map(geo.vertices.map((v) => [v.id, v]));
  let anyChanged = false;
  const remainingPieces: GeometryElement[] = [];

  for (const edge of geo.edges) {
    const a = vMap.get(edge.from);
    const b = vMap.get(edge.to);
    if (!a || !b) continue;

    // Collect erased parameter intervals [t0, t1] along segment AB
    const intervals = findErasedIntervalsOnSegment(a, b, eraserPoints, effectiveR);
    if (intervals.length === 0) {
      // Keep original edge as an independent polyline piece if other edges were split
      const v1 = { id: 'v0', x: a.x, y: a.y };
      const v2 = { id: 'v1', x: b.x, y: b.y };
      const piece: GeometryElement = {
        id: generateId('geo'),
        type: 'geometry',
        kind: 'polyline',
        zIndex: geo.zIndex,
        groupId: geo.groupId,
        vertices: [v1, v2],
        edges: [{ from: 'v0', to: 'v1', dashed: edge.dashed, arrowEnd: edge.arrowEnd, arrowStart: edge.arrowStart }],
        color: geo.color,
        strokeWidth: geo.strokeWidth,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      piece.bbox = recomputeElementBBox(piece);
      remainingPieces.push(piece);
      continue;
    }

    anyChanged = true;
    const kept = subtractIntervals([0, 1], intervals);
    for (const [tStart, tEnd] of kept) {
      if (tEnd - tStart < 0.01) continue;
      const p1 = { x: a.x + (b.x - a.x) * tStart, y: a.y + (b.y - a.y) * tStart };
      const p2 = { x: a.x + (b.x - a.x) * tEnd, y: a.y + (b.y - a.y) * tEnd };
      if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 3) continue;
      const piece: GeometryElement = {
        id: generateId('geo'),
        type: 'geometry',
        kind: 'polyline',
        zIndex: geo.zIndex,
        groupId: geo.groupId,
        vertices: [
          { id: 'v0', x: p1.x, y: p1.y },
          { id: 'v1', x: p2.x, y: p2.y },
        ],
        edges: [
          {
            from: 'v0',
            to: 'v1',
            dashed: edge.dashed,
            arrowStart: tStart === 0 ? edge.arrowStart : false,
            arrowEnd: tEnd === 1 ? edge.arrowEnd : false,
          },
        ],
        color: geo.color,
        strokeWidth: geo.strokeWidth,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      piece.bbox = recomputeElementBBox(piece);
      remainingPieces.push(piece);
    }
  }

  if (!anyChanged) {
    return { changed: false, pieces: [] };
  }
  return { changed: true, pieces: remainingPieces };
}

function densifyStrokePoints(points: StrokePoint[], maxStep: number): StrokePoint[] {
  if (points.length <= 1) return points;
  const out: StrokePoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    if (dist > maxStep) {
      const steps = Math.min(20, Math.ceil(dist / maxStep));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push({
          x: prev.x + (curr.x - prev.x) * t,
          y: prev.y + (curr.y - prev.y) * t,
          pressure: prev.pressure + (curr.pressure - prev.pressure) * t,
        });
      }
    }
    out.push(curr);
  }
  return out;
}

function findErasedIntervalsOnSegment(
  a: Point,
  b: Point,
  eraserPoints: Point[],
  radius: number
): [number, number][] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return [];

  const intervals: [number, number][] = [];
  for (const c of eraserPoints) {
    // Solve |(a + t*d) - c|^2 <= radius^2
    const fx = a.x - c.x;
    const fy = a.y - c.y;
    const B = 2 * (fx * dx + fy * dy);
    const C = fx * fx + fy * fy - radius * radius;
    const disc = B * B - 4 * lenSq * C;
    if (disc < 0) continue;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = Math.max(0, (-B - sqrtDisc) / (2 * lenSq));
    const t2 = Math.min(1, (-B + sqrtDisc) / (2 * lenSq));
    if (t2 > t1) {
      intervals.push([t1, t2]);
    }
  }
  return mergeIntervals(intervals);
}

function mergeIntervals(intervals: [number, number][]): [number, number][] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push([...curr]);
    }
  }
  return merged;
}

function subtractIntervals(
  base: [number, number],
  cuts: [number, number][]
): [number, number][] {
  let result: [number, number][] = [base];
  for (const [c0, c1] of cuts) {
    const next: [number, number][] = [];
    for (const [r0, r1] of result) {
      if (c1 <= r0 || c0 >= r1) {
        next.push([r0, r1]);
      } else {
        if (c0 > r0) next.push([r0, c0]);
        if (c1 < r1) next.push([c1, r1]);
      }
    }
    result = next;
  }
  return result;
}
