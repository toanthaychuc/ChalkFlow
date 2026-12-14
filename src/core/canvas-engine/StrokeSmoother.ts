import { getStroke } from 'perfect-freehand';
import type { Point, StrokeElement, StrokePoint } from '../../types/scene';

function oneEuroAlpha(cutoffHz: number, dtSec: number): number {
  const tau = 1 / (2 * Math.PI * Math.max(0.01, cutoffHz));
  return 1 / (1 + tau / dtSec);
}

/**
 * Velocity-Adaptive One-Euro Filter (1€ Filter) for ultra-smooth 60–240Hz pen input
 * (Wacom on Windows, Apple Pencil 120Hz on iPad, and mouse/trackpad).
 *
 * - At low hand speed: strongly suppresses hand micro-tremor for silky smooth curves.
 * - At high speed & sharp corners (math symbols 2, x, √, α): raises cutoff frequency
 *   dynamically so ink tracks the stylus tip with near-zero lag and preserves sharp corners.
 *
 * level: 0 (raw input) .. 100 (maximum calligraphic stabilization)
 */
export class StrokeStabilizer {
  private lastFiltered: StrokePoint | null = null;
  private lastRaw: StrokePoint | null = null;
  private dxHat = 0;
  private dyHat = 0;
  private level: number;

  constructor(level = 35) {
    this.level = clamp(level, 0, 100);
  }

  public setLevel(level: number): void {
    this.level = clamp(level, 0, 100);
  }

  public reset(): void {
    this.lastFiltered = null;
    this.lastRaw = null;
    this.dxHat = 0;
    this.dyHat = 0;
  }

  public filterPoint(raw: StrokePoint): StrokePoint {
    if (!this.lastFiltered || !this.lastRaw || this.level <= 0) {
      const copy: StrokePoint = { ...raw };
      this.lastFiltered = copy;
      this.lastRaw = copy;
      this.dxHat = 0;
      this.dyHat = 0;
      return copy;
    }

    const rawDt =
      raw.t !== undefined && this.lastRaw.t !== undefined
        ? (raw.t - this.lastRaw.t) / 1000
        : 1 / 120;
    const dt = clamp(rawDt > 0 ? rawDt : 1 / 120, 1 / 480, 0.05);

    const norm = this.level / 100;
    // Fast derivative tracking (18 Hz) so speed-ups never lag behind fast handwriting flicks
    const dAlpha = oneEuroAlpha(18, dt);
    const rawDx = (raw.x - this.lastRaw.x) / dt;
    const rawDy = (raw.y - this.lastRaw.y) / dt;
    this.dxHat = this.dxHat + dAlpha * (rawDx - this.dxHat);
    this.dyHat = this.dyHat + dAlpha * (rawDy - this.dyHat);

    const speed = Math.hypot(this.dxHat, this.dyHat);
    // Low-latency baseline (4..24 Hz) + strong speed boost so slow & fast writing track crisply
    const minCutoff = 4.0 + (1 - norm) * 20.0;
    const beta = 0.045 + (1 - norm) * 0.085;
    const cutoff = minCutoff + beta * speed;
    const alpha = oneEuroAlpha(cutoff, dt);

    // Responsive pressure tracking so stylus force updates immediately
    const pAlpha = oneEuroAlpha(28, dt);

    const smoothed: StrokePoint = {
      x: this.lastFiltered.x + alpha * (raw.x - this.lastFiltered.x),
      y: this.lastFiltered.y + alpha * (raw.y - this.lastFiltered.y),
      pressure: this.lastFiltered.pressure + pAlpha * (raw.pressure - this.lastFiltered.pressure),
      t: raw.t,
    };

    this.lastRaw = { ...raw };
    this.lastFiltered = smoothed;
    return smoothed;
  }

  /**
   * Gently catches the filtered tail up to the final pointer-up position so lifting
   * the pen never leaves a visible gap or abrupt snap/pop.
   */
  public flushTo(finalRaw: StrokePoint): StrokePoint[] {
    if (!this.lastFiltered) return [];
    const dist = Math.hypot(finalRaw.x - this.lastFiltered.x, finalRaw.y - this.lastFiltered.y);
    if (dist < 0.8) return [];

    if (this.level <= 0) {
      const direct: StrokePoint = { ...finalRaw };
      this.lastFiltered = direct;
      this.lastRaw = direct;
      return [direct];
    }

    const out: StrokePoint[] = [];
    if (dist > 4) {
      out.push({
        x: this.lastFiltered.x + (finalRaw.x - this.lastFiltered.x) * 0.55,
        y: this.lastFiltered.y + (finalRaw.y - this.lastFiltered.y) * 0.55,
        pressure: this.lastFiltered.pressure * 0.65 + finalRaw.pressure * 0.35,
        t: finalRaw.t,
      });
    }
    const endPt: StrokePoint = {
      x: finalRaw.x,
      y: finalRaw.y,
      pressure: this.lastFiltered.pressure * 0.4 + finalRaw.pressure * 0.6,
      t: finalRaw.t,
    };
    out.push(endPt);
    this.lastFiltered = endPt;
    this.lastRaw = { ...finalRaw };
    return out;
  }
}

/**
 * Inserts smooth curve-interpolated points when a fast swipe creates a wide gap
 * between consecutive samples (common on 60Hz mice or rapid stylus flicks).
 */
export function appendSmoothSample(
  points: StrokePoint[],
  next: StrokePoint,
  maxSegmentPx = 10
): void {
  const len = points.length;
  if (len === 0) {
    points.push(next);
    return;
  }
  const prev = points[len - 1];
  const dist = Math.hypot(next.x - prev.x, next.y - prev.y);
  if (dist > maxSegmentPx && len >= 2) {
    const prevPrev = points[len - 2];
    const steps = Math.min(4, Math.ceil(dist / maxSegmentPx));
    // Catmull-Rom / tangent-guided quadratic interpolation for fluid fast curves
    const ctrlX = prev.x + (prev.x - prevPrev.x) * 0.25 + (next.x - prev.x) * 0.25;
    const ctrlY = prev.y + (prev.y - prevPrev.y) * 0.25 + (next.y - prev.y) * 0.25;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      const ix = inv * inv * prev.x + 2 * inv * t * ctrlX + t * t * next.x;
      const iy = inv * inv * prev.y + 2 * inv * t * ctrlY + t * t * next.y;
      const ip = prev.pressure + (next.pressure - prev.pressure) * t;
      const it =
        prev.t !== undefined && next.t !== undefined
          ? prev.t + (next.t - prev.t) * t
          : next.t;
      points.push({ x: ix, y: iy, pressure: ip, t: it });
    }
  }
  points.push(next);
}

function estimateStrokeLength(points: StrokePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (total > 32) return total;
  }
  return total;
}

const LINEAR_PRESSURE_EASING = (t: number): number => t;

export interface FreehandStyleOptions {
  penStyle?: 'standard' | 'fountain';
  fountainContrast?: number; // 0.2 .. 1.0
  pressureSensitivity?: number; // 0.35 .. 1.0
}

function hasVariableStrokePressure(
  points: StrokePoint[],
  pressureEnabled: boolean
): boolean {
  if (!pressureEnabled) return false;
  for (let i = 0; i < points.length; i++) {
    if (Math.abs(points[i].pressure - 0.5) > 0.01) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true when a stroke has uniform nib thickness (ballpoint "Bút bi" or any stroke without
 * variable pressure) so renderers stroke an analytical vector Bezier centerline with crisp round
 * caps and round joins at any zoom level.
 */
export function shouldUseUniformVectorStroke(
  points: StrokePoint[],
  pressureEnabled: boolean,
  penStyle?: 'standard' | 'fountain'
): boolean {
  if (penStyle === 'fountain') return false;
  if (penStyle === 'standard') return true;
  return !hasVariableStrokePressure(points, pressureEnabled);
}

/**
 * Subdivides smooth curve spans (while preserving sharp corners) so variable-width outlines
 * never exhibit polygonal chords or jagged edge lumps when points are spaced apart.
 */
function subdivideSmoothOutlinePoints(
  points: StrokePoint[],
  maxSegLen = 2.4
): StrokePoint[] {
  if (points.length < 3) return points;
  const out: StrokePoint[] = [points[0]];

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const segDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);

    // Check if p1 or p2 is a sharp corner — keep adjacent segments straight/tight
    let sharpCorner = false;
    if (i > 0) {
      const p0 = points[i - 1];
      const d0 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (d0 > 0.5 && segDist > 0.5) {
        const cos1 = ((p1.x - p0.x) * (p2.x - p1.x) + (p1.y - p0.y) * (p2.y - p1.y)) / (d0 * segDist);
        if (cos1 < 0.62) sharpCorner = true;
      }
    }
    if (!sharpCorner && i + 2 < points.length) {
      const p3 = points[i + 2];
      const d2 = Math.hypot(p3.x - p2.x, p3.y - p2.y);
      if (segDist > 0.5 && d2 > 0.5) {
        const cos2 = ((p2.x - p1.x) * (p3.x - p2.x) + (p2.y - p1.y) * (p3.y - p2.y)) / (segDist * d2);
        if (cos2 < 0.62) sharpCorner = true;
      }
    }

    if (sharpCorner || segDist <= maxSegLen) {
      out.push(p2);
      continue;
    }

    const p0 = points[Math.max(0, i - 1)];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = Math.min(6, Math.ceil(segDist / maxSegLen));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      const pressure = p1.pressure + (p2.pressure - p1.pressure) * t;
      out.push({ x, y, pressure, t: p1.t });
    }
    out.push(p2);
  }
  return out;
}

/**
 * Collapses dense slow-hand micro-jitter clusters into evenly spaced curve samples
 * while keeping endpoints and sharp corners intact, then applies gentle corner-preserving
 * smoothing so thick nibs never suffer from normal oscillations or sheared bevels.
 */
function prepareCleanStrokePoints(
  points: StrokePoint[],
  size: number,
  _isComplete: boolean,
  smoothPassesOverride?: number,
  minStepOverride?: number
): StrokePoint[] {
  const len = points.length;
  if (len <= 3) return points;

  // 1. Arc-length decimation preserving endpoints & sharp corners (> ~50 deg).
  // Kept strictly identical between live preview (isComplete=false) and committed render
  // (isComplete=true) so lifting the pen never alters or shifts the drawn stroke.
  const minStep = minStepOverride ?? clamp(size * 0.14, 0.85, 1.6);
  const cornerLegMin = Math.max(1.8, minStep);
  const resampled: StrokePoint[] = [points[0]];
  let lastKept = points[0];

  for (let i = 1; i < len - 1; i++) {
    const cur = points[i];
    const next = points[i + 1];
    const dPrev = Math.hypot(cur.x - lastKept.x, cur.y - lastKept.y);
    const dNext = Math.hypot(next.x - cur.x, next.y - cur.y);

    let isCorner = false;
    if (dPrev >= cornerLegMin && dNext >= cornerLegMin) {
      const cos =
        ((cur.x - lastKept.x) * (next.x - cur.x) +
          (cur.y - lastKept.y) * (next.y - cur.y)) /
        (dPrev * dNext);
      if (cos < 0.38) {
        isCorner = true;
      }
    }

    if (isCorner || dPrev >= minStep) {
      resampled.push(cur);
      lastKept = cur;
    }
  }
  resampled.push(points[len - 1]);

  if (resampled.length <= 3) return resampled;

  // 2. Corner-preserving Gaussian smoothing pass on interior non-corner points
  const passes = smoothPassesOverride ?? 1;
  let curArr = resampled;
  for (let pass = 0; pass < passes; pass++) {
    const nextArr: StrokePoint[] = [curArr[0]];
    for (let i = 1; i < curArr.length - 1; i++) {
      const prev = curArr[i - 1];
      const cur = curArr[i];
      const next = curArr[i + 1];
      const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
      let keepSharp = false;
      if (d1 >= 1.5 && d2 >= 1.5) {
        const cos =
          ((cur.x - prev.x) * (next.x - cur.x) + (cur.y - prev.y) * (next.y - cur.y)) / (d1 * d2);
        if (cos < 0.72) keepSharp = true;
      }
      if (keepSharp) {
        nextArr.push(cur);
      } else {
        nextArr.push({
          x: 0.2 * prev.x + 0.6 * cur.x + 0.2 * next.x,
          y: 0.2 * prev.y + 0.6 * cur.y + 0.2 * next.y,
          pressure: 0.25 * prev.pressure + 0.5 * cur.pressure + 0.25 * next.pressure,
          t: cur.t,
        });
      }
    }
    nextArr.push(curArr[curArr.length - 1]);
    curArr = nextArr;
  }
  return curArr;
}

/**
 * Slight width boost (+0.5 px) for the oblique chisel fountain nib ("Bút máy")
 * so its perceived weight balances nicely alongside ballpoint ("Bút bi") at the same nib size.
 */
export const FOUNTAIN_NIB_WIDTH_BOOST = 0.5;

export function getFountainNibAspectRatio(contrastRaw = 1.0): number {
  return clamp(1 - clamp(contrastRaw, 0.2, 1.0) * 0.8, 0.2, 0.84);
}

export function toFountainNibPoint(wx: number, wy: number, ratio: number): Point {
  const rx = (wx - wy) * Math.SQRT1_2;
  const ry = (wx + wy) * Math.SQRT1_2;
  return { x: rx, y: ry / ratio };
}

export function fromFountainNibPoint(nx: number, ny: number, ratio: number): Point {
  const ry = ny * ratio;
  return {
    x: (nx + ry) * Math.SQRT1_2,
    y: (ry - nx) * Math.SQRT1_2,
  };
}

/**
 * Generates an outline polygon for a fixed 45° oblique chisel-nib Fountain Pen ("ngòi vát cố định 45°"):
 * transforms centerline points into canonical nib space (rotated +45° and scaled along thickness),
 * sweeps a uniform circle of diameter `size`, and maps back to world space so the nib angle stays
 * strictly locked at 45° in every stroke direction (up, down, curves, and sharp corners).
 */
function buildFountainStrokePolygon(
  rawPoints: StrokePoint[],
  size: number,
  _hasVariablePressure: boolean,
  isShortDot: boolean,
  isComplete: boolean,
  contrastRaw = 1.0
): number[][] {
  const effectiveSize = size + FOUNTAIN_NIB_WIDTH_BOOST;
  const ratio = getFountainNibAspectRatio(contrastRaw);
  const cleanPoints = isShortDot
    ? rawPoints
    : subdivideSmoothOutlinePoints(
        prepareCleanStrokePoints(
          rawPoints,
          effectiveSize,
          isComplete,
          2,
          clamp(effectiveSize * 0.2, 1.2, 2.6)
        ),
        clamp(effectiveSize * 0.28, 1.6, 2.8)
      );

  const nibInput: number[][] = new Array(cleanPoints.length);
  for (let i = 0; i < cleanPoints.length; i++) {
    const np = toFountainNibPoint(cleanPoints[i].x, cleanPoints[i].y, ratio);
    nibInput[i] = [np.x, np.y, 0.5];
  }

  const nibOutline = getStroke(nibInput, {
    size: effectiveSize,
    thinning: 0,
    smoothing: 0.48,
    streamline: 0,
    easing: LINEAR_PRESSURE_EASING,
    simulatePressure: false,
    last: true,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
  });

  const worldOutline: number[][] = new Array(nibOutline.length);
  for (let i = 0; i < nibOutline.length; i++) {
    const wp = fromFountainNibPoint(nibOutline[i][0], nibOutline[i][1], ratio);
    worldOutline[i] = [wp.x, wp.y];
  }
  return worldOutline;
}

/**
 * Generates a fluid, crisp freehand outline polygon:
 * - Pressure styluses (Wacom / Apple Pencil): responsive hardware pressure thinning with clean rounded caps.
 * - Constant-pressure input (mouse / touch): uniform nib width without slow-movement bloat.
 * - Short dots/punctuation ('.', ',', 'i'): full crisp round dot with zero tapering.
 */
export function getFreehandPolygon(
  points: StrokePoint[],
  size: number,
  pressureEnabled: boolean,
  isComplete: boolean,
  styleOptions?: FreehandStyleOptions
): number[][] {
  const len = points.length;
  if (len === 0) return [];

  const hasVariablePressure = hasVariableStrokePressure(points, pressureEnabled);
  const isShortDot = len <= 3 || estimateStrokeLength(points) < Math.max(6, size * 2.1);

  if (styleOptions?.penStyle === 'fountain') {
    return buildFountainStrokePolygon(
      points,
      size,
      hasVariablePressure,
      isShortDot,
      isComplete,
      styleOptions.fountainContrast
    );
  }

  const cleanPoints = isShortDot
    ? points
    : subdivideSmoothOutlinePoints(
        prepareCleanStrokePoints(points, size, isComplete),
        clamp(size * 0.3, 1.8, 3.2)
      );
  const input: number[][] = new Array(cleanPoints.length);
  for (let i = 0; i < cleanPoints.length; i++) {
    const p = cleanPoints[i];
    input[i] = [p.x, p.y, hasVariablePressure ? p.pressure : 0.5];
  }

  const sensitivity = clamp(styleOptions?.pressureSensitivity ?? 0.8, 0.35, 1.0);

  return getStroke(input, {
    size,
    thinning: hasVariablePressure ? sensitivity : 0,
    smoothing: 0.56,
    streamline: 0.4,
    easing: LINEAR_PRESSURE_EASING,
    simulatePressure: false,
    // Input is already stabilized and tapered=0; keeping last:true anchors the live tip without end-cap flicker
    last: true,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
  });
}

export function drawPolygonPath(ctx: CanvasRenderingContext2D, outline: number[][]): void {
  const len = outline.length;
  if (len === 0) return;
  ctx.beginPath();
  if (len === 1) {
    ctx.arc(outline[0][0], outline[0][1], 1.5, 0, Math.PI * 2);
    return;
  }
  if (len === 2) {
    ctx.moveTo(outline[0][0], outline[0][1]);
    ctx.lineTo(outline[1][0], outline[1][1]);
    ctx.closePath();
    return;
  }
  const last = outline[len - 1];
  const first = outline[0];
  ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < len; i++) {
    const p0 = outline[i];
    const p1 = outline[(i + 1) % len];
    const midX = (p0[0] + p1[0]) / 2;
    const midY = (p0[1] + p1[1]) / 2;
    ctx.quadraticCurveTo(p0[0], p0[1], midX, midY);
  }
  ctx.closePath();
}

/**
 * Builds a reusable GPU-friendly Path2D from a freehand outline polygon.
 * Returns null in non-DOM test environments where Path2D is unavailable.
 */
export function buildPolygonPath2D(outline: number[][]): Path2D | null {
  if (typeof Path2D === 'undefined') return null;
  const len = outline.length;
  const path = new Path2D();
  if (len === 0) return path;
  if (len === 1) {
    path.arc(outline[0][0], outline[0][1], 1.5, 0, Math.PI * 2);
    return path;
  }
  if (len === 2) {
    path.moveTo(outline[0][0], outline[0][1]);
    path.lineTo(outline[1][0], outline[1][1]);
    path.closePath();
    return path;
  }
  const last = outline[len - 1];
  const first = outline[0];
  path.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
  for (let i = 0; i < len; i++) {
    const p0 = outline[i];
    const p1 = outline[(i + 1) % len];
    path.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  }
  path.closePath();
  return path;
}

/**
 * Builds a smooth quadratic-interpolated Path2D for highlighter or dashed pen strokes.
 */
export function buildPolylinePath2D(
  points: Point[],
  straightened = false
): Path2D | null {
  if (typeof Path2D === 'undefined') return null;
  const path = new Path2D();
  const len = points.length;
  if (len === 0) return path;
  path.moveTo(points[0].x, points[0].y);
  if (len === 1) {
    path.lineTo(points[0].x + 0.1, points[0].y + 0.1);
  } else if (straightened && len === 2) {
    path.lineTo(points[1].x, points[1].y);
  } else {
    for (let i = 1; i < len - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      path.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[len - 1];
    path.lineTo(last.x, last.y);
  }
  return path;
}

/**
 * Returns cleaned centerline points for crisp analytical vector stroking (preserving sharp corners
 * while smoothly filtering slow hand micro-tremors).
 */
export function buildCrispCenterlinePoints(
  points: StrokePoint[],
  size: number,
  isComplete: boolean
): StrokePoint[] {
  return points.length <= 3 ? points : prepareCleanStrokePoints(points, size, isComplete);
}

/**
 * Traces a corner-preserving smooth vector centerline onto any CanvasRenderingContext2D or Path2D:
 * - Smooth curved vertices use midpoint quadratic Beziers for silky C1 continuity.
 * - Sharp directional corners (> ~51 deg) emit exact lineTo(corner) segments so corners like '<'
 *   or '7' stay razor sharp with crisp round outer joins and clean inner vertices.
 */
export function traceCrispCenterline(
  target: {
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    quadraticCurveTo: (cpx: number, cpy: number, x: number, y: number) => void;
  },
  points: Point[],
  straightened = false,
  transform?: (pt: Point) => Point
): void {
  const len = points.length;
  if (len === 0) return;
  const mapPt = (x: number, y: number): Point => (transform ? transform({ x, y }) : { x, y });
  const p0 = mapPt(points[0].x, points[0].y);
  target.moveTo(p0.x, p0.y);
  if (len === 1) {
    const pd = mapPt(points[0].x + 0.05, points[0].y + 0.05);
    target.lineTo(pd.x, pd.y);
    return;
  }
  if ((straightened && len === 2) || len === 2) {
    const p1 = mapPt(points[1].x, points[1].y);
    target.lineTo(p1.x, p1.y);
    return;
  }

  for (let i = 1; i < len - 1; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    let isSharpCorner = false;
    if (d1 >= 1.5 && d2 >= 1.5) {
      const cos = ((cur.x - prev.x) * (next.x - cur.x) + (cur.y - prev.y) * (next.y - cur.y)) / (d1 * d2);
      if (cos < 0.35) {
        isSharpCorner = true;
      }
    }

    if (isSharpCorner) {
      const mc = mapPt(cur.x, cur.y);
      target.lineTo(mc.x, mc.y);
    } else {
      const midX = (cur.x + next.x) / 2;
      const midY = (cur.y + next.y) / 2;
      const mc = mapPt(cur.x, cur.y);
      const mm = mapPt(midX, midY);
      target.quadraticCurveTo(mc.x, mc.y, mm.x, mm.y);
    }
  }
  const last = points[len - 1];
  const ml = mapPt(last.x, last.y);
  target.lineTo(ml.x, ml.y);
}

/**
 * Renders a crisp vector fountain-pen stroke using a fixed 45° affine chisel-nib transform
 * so corners, curves, U-turns, and caps remain razor-sharp at fixed 45° regardless of stroke direction.
 */
export function renderFountainStroke(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  size: number,
  color: string,
  opacity: number,
  contrastRaw = 1.0,
  straightened = false,
  isComplete = true,
  cachedPath?: Path2D | null
): void {
  const effectiveSize = size + FOUNTAIN_NIB_WIDTH_BOOST;
  const ratio = getFountainNibAspectRatio(contrastRaw);
  ctx.save();
  ctx.rotate(-Math.PI / 4);
  ctx.scale(1, ratio);
  ctx.strokeStyle = color;
  ctx.lineWidth = effectiveSize;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = opacity;
  if (cachedPath) {
    ctx.stroke(cachedPath);
  } else {
    const clean = buildCrispCenterlinePoints(points, effectiveSize, isComplete);
    ctx.beginPath();
    traceCrispCenterline(ctx, clean, straightened, (pt) => toFountainNibPoint(pt.x, pt.y, ratio));
    ctx.stroke();
  }
  ctx.restore();
}

export function buildHighlighterCenterlinePoints(
  points: StrokePoint[],
  size: number,
  isComplete: boolean
): StrokePoint[] {
  return points.length <= 2
    ? points
    : prepareCleanStrokePoints(
        points,
        size,
        isComplete,
        2,
        clamp(size * 0.14, 1.8, 3.8)
      );
}

/**
 * Converts a cleaned highlighter centerline into fine capsule polyline points so every
 * individual straight capsule can be unioned cleanly without CoreGraphics thick-Bezier
 * self-intersection artifacts on iPadOS.
 */
export function sampleHighlighterCapsulePoints(
  cleanPoints: Point[],
  size: number,
  straightened = false
): Point[] {
  if (cleanPoints.length <= 2 || straightened) {
    return cleanPoints.map((p) => ({ x: p.x, y: p.y }));
  }

  const out: Point[] = [];
  const stepTarget = clamp(size * 0.16, 2.2, 4.5);
  let curX = cleanPoints[0].x;
  let curY = cleanPoints[0].y;

  const pushUnique = (x: number, y: number) => {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev.x, y - prev.y) >= 0.25) {
      out.push({ x, y });
    }
  };

  traceCrispCenterline(
    {
      moveTo: (x, y) => {
        curX = x;
        curY = y;
        pushUnique(x, y);
      },
      lineTo: (x, y) => {
        curX = x;
        curY = y;
        pushUnique(x, y);
      },
      quadraticCurveTo: (cx, cy, x, y) => {
        const spanLen = Math.hypot(cx - curX, cy - curY) + Math.hypot(x - cx, y - cy);
        const steps = clamp(Math.ceil(spanLen / stepTarget), 2, 6);
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const inv = 1 - t;
          const px = inv * inv * curX + 2 * inv * t * cx + t * t * x;
          const py = inv * inv * curY + 2 * inv * t * cy + t * t * y;
          pushUnique(px, py);
        }
        curX = x;
        curY = y;
      },
    },
    cleanPoints,
    straightened
  );

  if (out.length === 0) {
    return [{ x: cleanPoints[0].x, y: cleanPoints[0].y }];
  }
  return out;
}

let highlighterScratchCanvas: HTMLCanvasElement | null = null;
let highlighterScratchCtx: CanvasRenderingContext2D | null = null;

function getHighlighterScratchSurface(
  minW: number,
  minH: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!highlighterScratchCanvas) {
    highlighterScratchCanvas = document.createElement('canvas');
    highlighterScratchCtx = highlighterScratchCanvas.getContext('2d');
  }
  if (!highlighterScratchCanvas || !highlighterScratchCtx) return null;
  if (highlighterScratchCanvas.width < minW) {
    highlighterScratchCanvas.width = minW;
  }
  if (highlighterScratchCanvas.height < minH) {
    highlighterScratchCanvas.height = minH;
  }
  return { canvas: highlighterScratchCanvas, ctx: highlighterScratchCtx };
}

/**
 * Renders a uniform-opacity highlighter stroke that is immune to iPadOS CoreGraphics
 * thick-curve self-intersection cutouts by unioning convex round-capped capsules at full
 * opacity on an offscreen surface before compositing once with the highlighter blend mode.
 */
export function renderHighlighterStroke(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  size: number,
  color: string,
  opacity: number,
  isDarkBg: boolean,
  straightened = false,
  isComplete = true,
  cachedPath?: Path2D | null
): void {
  if (points.length === 0) return;

  const clean = buildHighlighterCenterlinePoints(points, size, isComplete);
  const blendOp: GlobalCompositeOperation = isDarkBg ? 'screen' : 'multiply';

  if ((straightened && clean.length === 2) || clean.length <= 2) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = blendOp;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(clean[0].x, clean[0].y);
    if (clean.length === 1) {
      ctx.lineTo(clean[0].x + 0.05, clean[0].y + 0.05);
    } else {
      ctx.lineTo(clean[1].x, clean[1].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const capsulePts = sampleHighlighterCapsulePoints(clean, size, straightened);
  const dstW = ctx.canvas?.width ?? 0;
  const dstH = ctx.canvas?.height ?? 0;

  if (
    typeof ctx.getTransform === 'function' &&
    typeof ctx.drawImage === 'function' &&
    dstW > 0 &&
    dstH > 0
  ) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < capsulePts.length; i++) {
      const p = capsulePts[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = size * 0.65 + 2;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;

    const m = ctx.getTransform();
    const mapX = (wx: number, wy: number) => m.a * wx + m.c * wy + m.e;
    const mapY = (wx: number, wy: number) => m.b * wx + m.d * wy + m.f;
    const cxs = [
      mapX(minX, minY),
      mapX(maxX, minY),
      mapX(minX, maxY),
      mapX(maxX, maxY),
    ];
    const cys = [
      mapY(minX, minY),
      mapY(maxX, minY),
      mapY(minX, maxY),
      mapY(maxX, maxY),
    ];
    const pxMinX = Math.max(0, Math.floor(Math.min(...cxs)));
    const pxMinY = Math.max(0, Math.floor(Math.min(...cys)));
    const pxMaxX = Math.min(dstW, Math.ceil(Math.max(...cxs)));
    const pxMaxY = Math.min(dstH, Math.ceil(Math.max(...cys)));
    const pw = pxMaxX - pxMinX;
    const ph = pxMaxY - pxMinY;

    if (pw <= 0 || ph <= 0) return;

    const surface = getHighlighterScratchSurface(pw, ph);
    if (surface) {
      const { canvas: scratchCanvas, ctx: sctx } = surface;
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, pw, ph);
      sctx.setTransform(m.a, m.b, m.c, m.d, m.e - pxMinX, m.f - pxMinY);
      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = 'source-over';
      sctx.strokeStyle = color;
      sctx.lineWidth = size;
      sctx.lineCap = 'round';
      sctx.lineJoin = 'round';
      if (capsulePts.length === 1) {
        sctx.beginPath();
        sctx.moveTo(capsulePts[0].x, capsulePts[0].y);
        sctx.lineTo(capsulePts[0].x + 0.05, capsulePts[0].y + 0.05);
        sctx.stroke();
      } else {
        for (let i = 0; i < capsulePts.length - 1; i++) {
          sctx.beginPath();
          sctx.moveTo(capsulePts[i].x, capsulePts[i].y);
          sctx.lineTo(capsulePts[i + 1].x, capsulePts[i + 1].y);
          sctx.stroke();
        }
      }
      sctx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = opacity;
      ctx.globalCompositeOperation = blendOp;
      ctx.drawImage(scratchCanvas, 0, 0, pw, ph, pxMinX, pxMinY, pw, ph);
      ctx.restore();
      return;
    }
  }

  // Headless / fallback path
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = blendOp;
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (cachedPath) {
    ctx.stroke(cachedPath);
  } else {
    ctx.beginPath();
    traceCrispCenterline(ctx, clean, straightened);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Builds the cached Path2D for any committed StrokeElement.
 */
export function buildStrokeElementPath2D(el: StrokeElement): Path2D | null {
  if (el.points.length === 0) return null;
  if (el.tool === 'highlighter') {
    const clean = buildHighlighterCenterlinePoints(el.points, el.size, true);
    return buildPolylinePath2D(clean, Boolean(el.straightened));
  }
  if (el.dashed) {
    return buildPolylinePath2D(el.points, Boolean(el.straightened));
  }
  if (el.penStyle === 'fountain') {
    if (typeof Path2D === 'undefined') return null;
    const ratio = getFountainNibAspectRatio(el.fountainContrast);
    const clean = buildCrispCenterlinePoints(
      el.points,
      el.size + FOUNTAIN_NIB_WIDTH_BOOST,
      true
    );
    const path = new Path2D();
    traceCrispCenterline(path, clean, Boolean(el.straightened), (pt) =>
      toFountainNibPoint(pt.x, pt.y, ratio)
    );
    return path;
  }
  if (shouldUseUniformVectorStroke(el.points, el.pressureEnabled, el.penStyle)) {
    if (typeof Path2D === 'undefined') return null;
    const clean = buildCrispCenterlinePoints(el.points, el.size, true);
    const path = new Path2D();
    traceCrispCenterline(path, clean, Boolean(el.straightened));
    return path;
  }
  const outline = getFreehandPolygon(el.points, el.size, el.pressureEnabled, true, {
    penStyle: el.penStyle,
    fountainContrast: el.fountainContrast,
    pressureSensitivity: el.pressureSensitivity,
  });
  return buildPolygonPath2D(outline);
}

export function drawDashedPolyline(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  size: number,
  opacity = 1,
  cachedPath?: Path2D | null
): void {
  if (points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = opacity;
  const dashLen = Math.max(8, size * 2.6);
  const gapLen = Math.max(6, size * 2.0);
  ctx.setLineDash([dashLen, gapLen]);

  if (cachedPath) {
    ctx.stroke(cachedPath);
  } else {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    if (points.length === 1) {
      ctx.lineTo(points[0].x + 0.1, points[0].y + 0.1);
    } else {
      for (let i = 1; i < points.length - 1; i++) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Checks if a highlighter stroke is nearly horizontal/straight and can snap to a straight line.
 */
export function maybeStraightenHighlighter(points: StrokePoint[]): {
  points: StrokePoint[];
  straightened: boolean;
} {
  if (points.length < 4) return { points, straightened: false };
  const start = points[0];
  const end = points[points.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 40) return { points, straightened: false };

  let maxDist = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dist = Math.abs(dy * p.x - dx * p.y + end.x * start.y - end.y * start.x) / length;
    if (dist > maxDist) maxDist = dist;
  }

  // Straighten if deviation is under ~18px and under 12% of stroke length
  if (maxDist <= Math.max(14, length * 0.1)) {
    const snappedEndY = Math.abs(dy) < 18 ? start.y : end.y;
    const snappedEndX = Math.abs(dx) < 18 ? start.x : end.x;
    return {
      straightened: true,
      points: [
        { x: start.x, y: start.y, pressure: 0.5, t: start.t },
        { x: snappedEndX, y: snappedEndY, pressure: 0.5, t: end.t },
      ],
    };
  }
  return { points, straightened: false };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
