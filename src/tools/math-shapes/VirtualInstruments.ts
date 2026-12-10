import type { GeometryElement, Point } from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';

export interface RulerState {
  visible: boolean;
  cx: number;
  cy: number;
  length: number;
  width: number;
  angleRad: number;
}

export interface SetSquareState {
  visible: boolean;
  cx: number;
  cy: number;
  legLength: number;
  variant: '45' | '30-60';
  angleRad: number;
}

export interface ProtractorState {
  visible: boolean;
  cx: number;
  cy: number;
  radius: number;
  angleRad: number;
}

export interface CompassState {
  visible: boolean;
  cx: number;
  cy: number;
  radius: number;
  angleRad: number;
  sweeping: boolean;
  sweepStartRad: number;
  sweepCurrentRad: number;
}

export function createInitialRuler(center: Point): RulerState {
  return {
    visible: false,
    cx: center.x,
    cy: center.y,
    length: 460,
    width: 54,
    angleRad: 0,
  };
}

export function createInitialSetSquare(center: Point): SetSquareState {
  return {
    visible: false,
    cx: center.x,
    cy: center.y,
    legLength: 230,
    variant: '45',
    angleRad: 0,
  };
}

export function createInitialProtractor(center: Point): ProtractorState {
  return {
    visible: false,
    cx: center.x,
    cy: center.y,
    radius: 155,
    angleRad: 0,
  };
}

export function createInitialCompass(center: Point): CompassState {
  return {
    visible: false,
    cx: center.x,
    cy: center.y,
    radius: 110,
    angleRad: -Math.PI / 4,
    sweeping: false,
    sweepStartRad: 0,
    sweepCurrentRad: 0,
  };
}

export function snapRulerAngle(rawAngleRad: number): number {
  const deg = (rawAngleRad * 180) / Math.PI;
  const targets = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, -15, -30, -45, -60, -75, -90, -105, -120, -135, -150, -165, -180];
  for (const t of targets) {
    if (Math.abs(deg - t) <= 3.2) {
      return (t * Math.PI) / 180;
    }
  }
  return rawAngleRad;
}

/**
 * Adjusts ruler angle from a mouse wheel or trackpad scroll event while hovering the ruler.
 * Discrete mouse wheel ticks step by whole degrees (3 deg, or 1 deg with Shift) so major
 * math angles (15, 30, 45, 90) are hit cleanly; smooth trackpad deltas rotate proportionally.
 */
export function rotateRulerAngleByWheelDelta(
  currentAngleRad: number,
  deltaY: number,
  deltaMode = 0,
  fineStep = false
): number {
  const pixelDelta = deltaMode === 1 ? deltaY * 33 : deltaY;
  if (pixelDelta === 0) return currentAngleRad;

  const currentDeg = (currentAngleRad * 180) / Math.PI;
  let nextDeg: number;
  if (Math.abs(pixelDelta) >= 50) {
    const stepDeg = (fineStep ? 1 : 3) * Math.sign(pixelDelta);
    nextDeg = Math.round(currentDeg + stepDeg);
  } else {
    const scale = fineStep ? 1 : 2;
    nextDeg = currentDeg + (pixelDelta / 35) * scale;
  }

  let wrappedDeg = ((((nextDeg + 180) % 360) + 360) % 360) - 180;
  if (wrappedDeg === -180) wrappedDeg = 180;
  if (Object.is(wrappedDeg, -0)) wrappedDeg = 0;
  return (wrappedDeg * Math.PI) / 180;
}

export type RulerHitTarget = 'none' | 'body' | 'rotate-left' | 'rotate-right';

export function hitTestRuler(ruler: RulerState, pt: Point, zoom: number): RulerHitTarget {
  if (!ruler.visible) return 'none';
  const local = worldToRulerLocal(ruler, pt);
  const halfL = ruler.length / 2;
  const halfW = ruler.width / 2;
  const handleTol = 20 / zoom;

  if (Math.hypot(local.x - (-halfL + 22), local.y) <= handleTol) return 'rotate-left';
  if (Math.hypot(local.x - (halfL - 22), local.y) <= handleTol) return 'rotate-right';

  if (Math.abs(local.x) <= halfL && Math.abs(local.y) <= halfW) {
    return 'body';
  }
  return 'none';
}

/**
 * Checks if a pen point is near the top or bottom straightedge of the ruler.
 * Returns the edge side (-1 for top, +1 for bottom) and projected world point on that edge.
 */
export function projectPointOntoRulerEdge(
  ruler: RulerState,
  pt: Point,
  thresholdWorld: number,
  lockedEdgeSide?: -1 | 1
): { edgeSide: -1 | 1; projected: Point } | null {
  if (!ruler.visible) return null;
  const local = worldToRulerLocal(ruler, pt);
  const halfL = ruler.length / 2;
  const halfW = ruler.width / 2;

  if (local.x < -halfL - thresholdWorld || local.x > halfL + thresholdWorld) {
    return null;
  }

  const edgeSide: -1 | 1 =
    lockedEdgeSide ?? (Math.abs(local.y - -halfW) <= Math.abs(local.y - halfW) ? -1 : 1);

  const edgeY = edgeSide * halfW;
  if (!lockedEdgeSide && Math.abs(local.y - edgeY) > thresholdWorld) {
    return null;
  }

  const clampedX = Math.max(-halfL, Math.min(halfL, local.x));
  return {
    edgeSide,
    projected: rulerLocalToWorld(ruler, { x: clampedX, y: edgeY }),
  };
}

export type CompassHitTarget = 'none' | 'pivot' | 'radius-knob' | 'pencil-tip';

export function getCompassTipPoint(compass: CompassState): Point {
  return {
    x: compass.cx + Math.cos(compass.angleRad) * compass.radius,
    y: compass.cy + Math.sin(compass.angleRad) * compass.radius,
  };
}

export function getCompassRadiusKnobPoint(compass: CompassState): Point {
  return {
    x: compass.cx + Math.cos(compass.angleRad) * (compass.radius * 0.52),
    y: compass.cy + Math.sin(compass.angleRad) * (compass.radius * 0.52),
  };
}

export function hitTestCompass(compass: CompassState, pt: Point, zoom: number): CompassHitTarget {
  if (!compass.visible) return 'none';
  const tol = 20 / zoom;
  if (Math.hypot(pt.x - compass.cx, pt.y - compass.cy) <= tol) return 'pivot';
  const tip = getCompassTipPoint(compass);
  if (Math.hypot(pt.x - tip.x, pt.y - tip.y) <= tol) return 'pencil-tip';
  const knob = getCompassRadiusKnobPoint(compass);
  if (Math.hypot(pt.x - knob.x, pt.y - knob.y) <= tol) return 'radius-knob';
  return 'none';
}

export function buildCompassArcGeometry(
  compass: CompassState,
  color: string,
  strokeWidth: number,
  dashed: boolean,
  zIndex: number
): GeometryElement | null {
  const delta = compass.sweepCurrentRad - compass.sweepStartRad;
  if (Math.abs(delta) < 0.05) return null;

  const isFullCircle = Math.abs(delta) >= Math.PI * 1.92;
  const startAngle = isFullCircle ? 0 : delta >= 0 ? compass.sweepStartRad : compass.sweepCurrentRad;
  const endAngle = isFullCircle
    ? Math.PI * 2
    : delta >= 0
      ? compass.sweepCurrentRad
      : compass.sweepStartRad;

  const geo: GeometryElement = {
    id: generateId('geo'),
    type: 'geometry',
    kind: isFullCircle ? 'ellipse' : 'arc',
    zIndex,
    vertices: [{ id: 'c0', x: compass.cx, y: compass.cy }],
    edges: [],
    arcs: [
      {
        centerId: 'c0',
        rx: compass.radius,
        ry: compass.radius,
        rotation: 0,
        startAngle,
        endAngle,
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

export function renderVirtualRuler(
  ctx: CanvasRenderingContext2D,
  ruler: RulerState,
  zoom: number
): void {
  if (!ruler.visible) return;
  const halfL = ruler.length / 2;
  const halfW = ruler.width / 2;

  ctx.save();
  ctx.translate(ruler.cx, ruler.cy);
  ctx.rotate(ruler.angleRad);

  // Frosted acrylic body
  ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 1.5 / zoom;
  ctx.beginPath();
  ctx.roundRect(-halfL, -halfW, ruler.length, ruler.width, 6 / zoom);
  ctx.fill();
  ctx.stroke();

  // Top and bottom ruler graduation ticks (every 10px, major every 50px = 1cm)
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.72)';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.font = `600 ${9.5 / zoom}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  let cm = 0;
  for (let x = -halfL + 20; x <= halfL - 20; x += 10) {
    const offset = Math.round(x + halfL - 20);
    const isMajor = offset % 50 === 0;
    const isHalf = offset % 25 === 0;
    const tickLen = isMajor ? 12 : isHalf ? 8 : 5;
    ctx.moveTo(x, -halfW);
    ctx.lineTo(x, -halfW + tickLen);
    ctx.moveTo(x, halfW);
    ctx.lineTo(x, halfW - tickLen);
  }
  ctx.stroke();
  for (let x = -halfL + 20; x <= halfL - 20; x += 50) {
    ctx.fillText(String(cm), x, -halfW + 13);
    cm += 1;
  }

  // Rotate handles on left and right ends
  const handleR = 9 / zoom;
  for (const hx of [-halfL + 22, halfL - 22]) {
    ctx.beginPath();
    ctx.arc(hx, 0, handleR, 0, Math.PI * 2);
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5 / zoom;
    ctx.stroke();
  }

  // Angle badge
  let deg = Math.round(((ruler.angleRad * 180) / Math.PI) * 10) / 10;
  if (deg === -180) deg = 180;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  const pillW = 54 / zoom;
  const pillH = 22 / zoom;
  ctx.beginPath();
  ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 6 / zoom);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 ${12 / zoom}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${deg}°`, 0, 0);

  ctx.restore();
}

export function renderVirtualCompass(
  ctx: CanvasRenderingContext2D,
  compass: CompassState,
  zoom: number,
  previewColor: string,
  previewWidth: number,
  dashed: boolean
): void {
  if (!compass.visible) return;
  const tip = getCompassTipPoint(compass);
  const knob = getCompassRadiusKnobPoint(compass);

  ctx.save();

  // Live arc preview when sweeping
  if (compass.sweeping) {
    const delta = compass.sweepCurrentRad - compass.sweepStartRad;
    if (Math.abs(delta) > 0.02) {
      ctx.save();
      ctx.strokeStyle = previewColor;
      ctx.lineWidth = previewWidth;
      ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash([Math.max(7, previewWidth * 2.5), Math.max(5, previewWidth * 1.8)]);
      ctx.beginPath();
      ctx.arc(
        compass.cx,
        compass.cy,
        compass.radius,
        compass.sweepStartRad,
        compass.sweepCurrentRad,
        delta < 0
      );
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Subtle guide circle showing current radius
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1 / zoom;
    ctx.setLineDash([4 / zoom, 4 / zoom]);
    ctx.beginPath();
    ctx.arc(compass.cx, compass.cy, compass.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Compass arm
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3 / zoom;
  ctx.beginPath();
  ctx.moveTo(compass.cx, compass.cy);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  // Pivot pin (center)
  ctx.beginPath();
  ctx.arc(compass.cx, compass.cy, 8 / zoom, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2 / zoom;
  ctx.stroke();

  // Radius adjustment knob
  ctx.beginPath();
  ctx.arc(knob.x, knob.y, 7 / zoom, 0, Math.PI * 2);
  ctx.fillStyle = '#0284c7';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5 / zoom;
  ctx.stroke();

  // Pencil tip handle
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 9 / zoom, 0, Math.PI * 2);
  ctx.fillStyle = '#4ade80';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.75 / zoom;
  ctx.stroke();

  // Radius label
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  const label = `R = ${Math.round(compass.radius)}px`;
  const lw = 76 / zoom;
  const lh = 20 / zoom;
  ctx.beginPath();
  ctx.roundRect(compass.cx - lw / 2, compass.cy + 14 / zoom, lw, lh, 5 / zoom);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = `600 ${11 / zoom}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, compass.cx, compass.cy + 24 / zoom);

  ctx.restore();
}

function worldToRulerLocal(ruler: RulerState, pt: Point): Point {
  return worldToLocal(ruler.cx, ruler.cy, ruler.angleRad, pt);
}

function rulerLocalToWorld(ruler: RulerState, local: Point): Point {
  return localToWorld(ruler.cx, ruler.cy, ruler.angleRad, local);
}

function worldToLocal(cx: number, cy: number, angleRad: number, pt: Point): Point {
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  const cos = Math.cos(-angleRad);
  const sin = Math.sin(-angleRad);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

function localToWorld(cx: number, cy: number, angleRad: number, local: Point): Point {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    x: cx + local.x * cos - local.y * sin,
    y: cy + local.x * sin + local.y * cos,
  };
}

// ============================================================
// Virtual Set Square (E-ke vuông 45° / 30°-60°)
// ============================================================

export type SetSquareHitTarget = 'none' | 'body' | 'rotate';

function getSetSquareLocalVertices(sq: SetSquareState): [Point, Point, Point] {
  const w = sq.legLength;
  const h = sq.variant === '30-60' ? Math.round(sq.legLength * 1.45) : sq.legLength;
  // Centered on centroid so rotation feels balanced:
  // A = right-angle corner, B = horizontal leg tip, C = vertical leg tip
  return [
    { x: -w / 3, y: h / 3 },
    { x: (2 * w) / 3, y: h / 3 },
    { x: -w / 3, y: (-2 * h) / 3 },
  ];
}

export function hitTestSetSquare(sq: SetSquareState, pt: Point, zoom: number): SetSquareHitTarget {
  if (!sq.visible) return 'none';
  const local = worldToLocal(sq.cx, sq.cy, sq.angleRad, pt);
  const [A, B, C] = getSetSquareLocalVertices(sq);
  const handlePos = { x: B.x - 24, y: B.y - 12 };
  if (Math.hypot(local.x - handlePos.x, local.y - handlePos.y) <= 18 / zoom) {
    return 'rotate';
  }
  return pointInTriangle(local, A, B, C) ? 'body' : 'none';
}

export function projectPointOntoSetSquareEdge(
  sq: SetSquareState,
  pt: Point,
  thresholdWorld: number,
  lockedEdgeIdx?: 0 | 1 | 2
): { edgeIdx: 0 | 1 | 2; projected: Point } | null {
  if (!sq.visible) return null;
  const local = worldToLocal(sq.cx, sq.cy, sq.angleRad, pt);
  const [A, B, C] = getSetSquareLocalVertices(sq);
  const edges: [Point, Point][] = [
    [A, B], // 0: bottom leg
    [A, C], // 1: vertical leg (90 deg)
    [B, C], // 2: hypotenuse
  ];

  let bestIdx: 0 | 1 | 2 = lockedEdgeIdx ?? 0;
  let bestDist = Infinity;
  let bestProj: Point = A;

  const indices: (0 | 1 | 2)[] = lockedEdgeIdx !== undefined ? [lockedEdgeIdx] : [0, 1, 2];
  for (const idx of indices) {
    const [p1, p2] = edges[idx];
    const proj = projectPointOnSegment(local, p1, p2);
    const dist = Math.hypot(local.x - proj.x, local.y - proj.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
      bestProj = proj;
    }
  }

  if (lockedEdgeIdx === undefined && bestDist > thresholdWorld) {
    return null;
  }

  return {
    edgeIdx: bestIdx,
    projected: localToWorld(sq.cx, sq.cy, sq.angleRad, bestProj),
  };
}

export function renderVirtualSetSquare(
  ctx: CanvasRenderingContext2D,
  sq: SetSquareState,
  zoom: number
): void {
  if (!sq.visible) return;
  const [A, B, C] = getSetSquareLocalVertices(sq);

  ctx.save();
  ctx.translate(sq.cx, sq.cy);
  ctx.rotate(sq.angleRad);

  // Outer triangle + inner cutout (even-odd translucent plastic e-ke)
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x, B.y);
  ctx.lineTo(C.x, C.y);
  ctx.closePath();

  const inset = 0.32;
  const cx = (A.x + B.x + C.x) / 3;
  const cy = (A.y + B.y + C.y) / 3;
  const iA = { x: A.x + (cx - A.x) * inset, y: A.y + (cy - A.y) * inset };
  const iB = { x: B.x + (cx - B.x) * inset * 1.45, y: B.y + (cy - B.y) * inset };
  const iC = { x: C.x + (cx - C.x) * inset, y: C.y + (cy - C.y) * inset * 1.45 };
  ctx.moveTo(iA.x, iA.y);
  ctx.lineTo(iC.x, iC.y);
  ctx.lineTo(iB.x, iB.y);
  ctx.closePath();

  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.88)';
  ctx.lineWidth = 1.5 / zoom;
  ctx.stroke();

  // Right-angle marker at corner A
  const sqMark = 14;
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.75)';
  ctx.lineWidth = 1.2 / zoom;
  ctx.beginPath();
  ctx.moveTo(A.x + sqMark, A.y);
  ctx.lineTo(A.x + sqMark, A.y - sqMark);
  ctx.lineTo(A.x, A.y - sqMark);
  ctx.stroke();

  // Graduation ticks along bottom leg (A->B) and vertical leg (A->C)
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.72)';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let d = 10; d <= B.x - A.x - 16; d += 10) {
    const len = d % 50 === 0 ? 10 : 5;
    ctx.moveTo(A.x + d, A.y);
    ctx.lineTo(A.x + d, A.y - len);
  }
  for (let d = 10; d <= A.y - C.y - 16; d += 10) {
    const len = d % 50 === 0 ? 10 : 5;
    ctx.moveTo(A.x, A.y - d);
    ctx.lineTo(A.x + len, A.y - d);
  }
  ctx.stroke();

  // Rotate handle near B corner
  const hx = B.x - 24;
  const hy = B.y - 12;
  ctx.beginPath();
  ctx.arc(hx, hy, 8.5 / zoom, 0, Math.PI * 2);
  ctx.fillStyle = '#059669';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5 / zoom;
  ctx.stroke();

  // Angle pill badge
  let deg = Math.round(((sq.angleRad * 180) / Math.PI) * 10) / 10;
  if (deg === -180) deg = 180;
  const badgeX = A.x + 42 / zoom;
  const badgeY = A.y - 26 / zoom;
  const pw = 48 / zoom;
  const ph = 20 / zoom;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(badgeX - pw / 2, badgeY - ph / 2, pw, ph, 5 / zoom);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 ${11.5 / zoom}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${deg}°`, badgeX, badgeY);

  ctx.restore();
}

// ============================================================
// Virtual Protractor (Thước đo độ 180°)
// ============================================================

export type ProtractorHitTarget = 'none' | 'body' | 'rotate';

export function hitTestProtractor(
  pr: ProtractorState,
  pt: Point,
  zoom: number
): ProtractorHitTarget {
  if (!pr.visible) return 'none';
  const local = worldToLocal(pr.cx, pr.cy, pr.angleRad, pt);
  const knobY = -pr.radius + 18;
  if (Math.hypot(local.x, local.y - knobY) <= 18 / zoom) {
    return 'rotate';
  }
  const dist = Math.hypot(local.x, local.y);
  if (local.y <= 14 / zoom && dist <= pr.radius + 6 / zoom) {
    return 'body';
  }
  return 'none';
}

export function projectPointOntoProtractor(
  pr: ProtractorState,
  pt: Point,
  thresholdWorld: number,
  lockedMode?: 'baseline' | 'arc'
): { mode: 'baseline' | 'arc'; projected: Point } | null {
  if (!pr.visible) return null;
  const local = worldToLocal(pr.cx, pr.cy, pr.angleRad, pt);

  const baselineProj = projectPointOnSegment(local, { x: -pr.radius, y: 0 }, { x: pr.radius, y: 0 });
  const baselineDist = Math.hypot(local.x - baselineProj.x, local.y - baselineProj.y);

  const ang = Math.atan2(local.y, local.x);
  const clampedAng = local.y <= 0 ? ang : local.x >= 0 ? 0 : -Math.PI;
  const arcProj = {
    x: Math.cos(clampedAng) * pr.radius,
    y: Math.sin(clampedAng) * pr.radius,
  };
  const arcDist = Math.hypot(local.x - arcProj.x, local.y - arcProj.y);

  const mode: 'baseline' | 'arc' =
    lockedMode ?? (baselineDist <= arcDist ? 'baseline' : 'arc');
  const dist = mode === 'baseline' ? baselineDist : arcDist;
  if (!lockedMode && dist > thresholdWorld) return null;

  const chosen = mode === 'baseline' ? baselineProj : arcProj;
  return {
    mode,
    projected: localToWorld(pr.cx, pr.cy, pr.angleRad, chosen),
  };
}

export function renderVirtualProtractor(
  ctx: CanvasRenderingContext2D,
  pr: ProtractorState,
  zoom: number
): void {
  if (!pr.visible) return;
  const r = pr.radius;
  const innerR = r * 0.42;

  ctx.save();
  ctx.translate(pr.cx, pr.cy);
  ctx.rotate(pr.angleRad);

  // Semicircle body with inner window
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0, false);
  ctx.closePath();
  ctx.moveTo(innerR, 0);
  ctx.arc(0, 0, innerR, 0, Math.PI, true);
  ctx.closePath();

  ctx.fillStyle = 'rgba(139, 92, 246, 0.13)';
  ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(124, 58, 237, 0.88)';
  ctx.lineWidth = 1.5 / zoom;
  ctx.stroke();

  // Crosshair at origin center
  ctx.strokeStyle = 'rgba(124, 58, 237, 0.8)';
  ctx.lineWidth = 1.2 / zoom;
  ctx.beginPath();
  ctx.moveTo(-10 / zoom, 0);
  ctx.lineTo(10 / zoom, 0);
  ctx.moveTo(0, -10 / zoom);
  ctx.lineTo(0, 6 / zoom);
  ctx.stroke();

  // Degree ticks every 5 deg + labels every 30 deg
  ctx.strokeStyle = 'rgba(109, 40, 217, 0.72)';
  ctx.fillStyle = 'rgba(76, 29, 149, 0.92)';
  ctx.font = `600 ${9.5 / zoom}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let d = 0; d <= 180; d += 5) {
    const rad = (-d * Math.PI) / 180;
    const isMajor = d % 30 === 0;
    const isTen = d % 10 === 0;
    const len = isMajor ? 14 : isTen ? 9 : 5;
    ctx.moveTo(Math.cos(rad) * r, Math.sin(rad) * r);
    ctx.lineTo(Math.cos(rad) * (r - len), Math.sin(rad) * (r - len));
  }
  ctx.stroke();

  for (let d = 0; d <= 180; d += 30) {
    const rad = (-d * Math.PI) / 180;
    const tx = Math.cos(rad) * (r - 24);
    const ty = Math.sin(rad) * (r - 24);
    ctx.fillText(`${d}`, tx, ty);
  }

  // Rotate handle near top 90 deg mark
  ctx.beginPath();
  ctx.arc(0, -r + 18, 8.5 / zoom, 0, Math.PI * 2);
  ctx.fillStyle = '#7c3aed';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5 / zoom;
  ctx.stroke();

  // Tilt angle badge
  let deg = Math.round(((pr.angleRad * 180) / Math.PI) * 10) / 10;
  if (deg === -180) deg = 180;
  const pw = 48 / zoom;
  const ph = 20 / zoom;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -28 / zoom, pw, ph, 5 / zoom);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 ${11.5 / zoom}px Inter, system-ui, sans-serif`;
  ctx.fillText(`${deg}°`, 0, -18 / zoom);

  ctx.restore();
}

function projectPointOnSegment(p: Point, a: Point, b: Point): Point {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { ...a };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  return { x: a.x + t * abx, y: a.y + t * aby };
}

function pointInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const sign = (p1: Point, p2: Point, p3: Point) =>
    (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = sign(p, a, b);
  const d2 = sign(p, b, c);
  const d3 = sign(p, c, a);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}
