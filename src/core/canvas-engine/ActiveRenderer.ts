import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  type BBox,
  type GeometryElement,
  type GeometryVertex,
  type Point,
  type StrokePoint,
} from '../../types/scene';
import type { LaserEngine } from '../../tools/laser-pointer/LaserEngine';
import type { SnapTarget } from '../../tools/math-shapes/SmartSnap';
import {
  renderVirtualCompass,
  renderVirtualProtractor,
  renderVirtualRuler,
  renderVirtualSetSquare,
  type CompassState,
  type ProtractorState,
  type RulerState,
  type SetSquareState,
} from '../../tools/math-shapes/VirtualInstruments';
import type { Camera } from '../viewport/Camera';
import { getPenCursorPreset, getPenCursorPreviewUri, type PenCursorId } from '../utils/penCursors';

const stylusCursorImgCache = new Map<string, HTMLImageElement>();

function getCachedStylusCursorImg(cursorId: PenCursorId | string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = stylusCursorImgCache.get(cursorId);
  if (!img) {
    img = new Image();
    img.src = getPenCursorPreviewUri(cursorId);
    stylusCursorImgCache.set(cursorId, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
import { renderGeometryElement } from './ElementRenderer';
import {
  buildCrispCenterlinePoints,
  drawDashedPolyline,
  drawPolygonPath,
  getFountainNibAspectRatio,
  getFreehandPolygon,
  renderFountainStroke,
  renderHighlighterStroke,
  shouldUseUniformVectorStroke,
  traceCrispCenterline,
} from './StrokeSmoother';

export interface ActiveStrokePreview {
  tool: 'pen' | 'highlighter';
  points: StrokePoint[];
  predictedPoints?: StrokePoint[];
  color: string;
  size: number;
  opacity: number;
  dashed: boolean;
  pressureEnabled: boolean;
  pressureSensitivity?: number;
  penStyle?: 'standard' | 'fountain';
  fountainContrast?: number;
  isDarkBg: boolean;
}

export interface ActiveDirtyTracker {
  prevRect: { x: number; y: number; w: number; h: number } | null;
  prevStrokeOnly: boolean;
}

function isFastDirtyRectOverlay(state: ActiveOverlayState): boolean {
  return (
    !state.previewGeometry &&
    (!state.lassoPath || state.lassoPath.length === 0) &&
    !state.selectionRect &&
    !state.selection &&
    !state.snapIndicator &&
    (!state.constructionPoints || state.constructionPoints.length === 0) &&
    !state.constructionHoverPoint &&
    (!state.constructionPreviewElements || state.constructionPreviewElements.length === 0) &&
    !(state.ruler && state.ruler.visible) &&
    !(state.setSquare && state.setSquare.visible) &&
    !(state.protractor && state.protractor.visible) &&
    !(state.compass && state.compass.visible) &&
    !(state.laser && (state.laser.strokes.length > 0 || state.laser.currentTip))
  );
}

function computeFastDirtyScreenRect(
  state: ActiveOverlayState,
  camera: Camera,
  viewportW: number,
  viewportH: number
): { x: number; y: number; w: number; h: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxPad = 0;

  const accumulate = (s: ActiveStrokePreview | null | undefined) => {
    if (!s || s.points.length === 0) return;
    const padWorld = Math.max(12, s.size * 2.5);
    if (padWorld > maxPad) maxPad = padWorld;
    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i];
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (s.predictedPoints) {
      for (let i = 0; i < s.predictedPoints.length; i++) {
        const p = s.predictedPoints[i];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
  };

  accumulate(state.stroke);
  if (state.extraStrokes) {
    for (let i = 0; i < state.extraStrokes.length; i++) {
      accumulate(state.extraStrokes[i]);
    }
  }

  if (state.eraserCursor) {
    const ec = state.eraserCursor;
    const ePad = ec.radius + 8 / Math.max(0.25, camera.zoom);
    if (ec.x - ePad < minX) minX = ec.x - ePad;
    if (ec.y - ePad < minY) minY = ec.y - ePad;
    if (ec.x + ePad > maxX) maxX = ec.x + ePad;
    if (ec.y + ePad > maxY) maxY = ec.y + ePad;
  }

  if (state.penHoverCursor) {
    const pc = state.penHoverCursor;
    const invZoom = 1 / Math.max(0.25, camera.zoom);
    const pPad = pc.active
      ? Math.max(pc.radius + 2, 38 * invZoom)
      : pc.radius + 6 * invZoom;
    if (pc.x - pPad < minX) minX = pc.x - pPad;
    if (pc.y - pPad < minY) minY = pc.y - pPad;
    if (pc.x + pPad > maxX) maxX = pc.x + pPad;
    if (pc.y + pPad > maxY) maxY = pc.y + pPad;
  }

  if (!Number.isFinite(minX)) return null;

  const tl = camera.worldToScreen(minX - maxPad, minY - maxPad);
  const br = camera.worldToScreen(maxX + maxPad, maxY + maxPad);
  const sx = Math.max(0, Math.floor(tl.x) - 4);
  const sy = Math.max(0, Math.floor(tl.y) - 4);
  const ex = Math.min(viewportW, Math.ceil(br.x) + 4);
  const ey = Math.min(viewportH, Math.ceil(br.y) + 4);
  if (ex <= sx || ey <= sy) return null;
  return { x: sx, y: sy, w: ex - sx, h: ey - sy };
}

export interface SelectionOverlayState {
  bbox: BBox;
  rotation: number;
  selectedCount: number;
  geometryVertices?: GeometryVertex[];
}

export interface ActiveOverlayState {
  stroke: ActiveStrokePreview | null;
  extraStrokes?: ActiveStrokePreview[];
  previewGeometry: GeometryElement | null;
  lassoPath: Point[] | null;
  selectionRect: BBox | null;
  selection: SelectionOverlayState | null;
  eraserCursor: { x: number; y: number; radius: number; mode: 'stroke' | 'precision' } | null;
  penHoverCursor?: {
    x: number;
    y: number;
    color: string;
    radius: number;
    tool?: 'pen' | 'highlighter' | 'laser' | string;
    opacity?: number;
    isDarkBg?: boolean;
    penStyle?: 'standard' | 'fountain';
    fountainContrast?: number;
    cursorId?: PenCursorId | string;
    active?: boolean;
  } | null;
  snapIndicator: SnapTarget | null;
  constructionPoints: Point[] | null;
  constructionHoverPoint: Point | null;
  constructionPreviewElements: GeometryElement[] | null;
  ruler: RulerState | null;
  setSquare: SetSquareState | null;
  protractor: ProtractorState | null;
  compass: CompassState | null;
  compassStyle: { color: string; width: number; dashed: boolean };
  laser: LaserEngine | null;
}

export type ActiveRenderLayerFilter = 'all' | 'highlighter-only' | 'non-highlighter';

export function hasActiveHighlighterOverlayContent(state: ActiveOverlayState): boolean {
  if (state.stroke && state.stroke.points.length > 0 && state.stroke.tool === 'highlighter') {
    return true;
  }
  if (state.extraStrokes) {
    for (let i = 0; i < state.extraStrokes.length; i++) {
      if (state.extraStrokes[i].points.length > 0 && state.extraStrokes[i].tool === 'highlighter') {
        return true;
      }
    }
  }
  return Boolean(state.penHoverCursor && state.penHoverCursor.tool === 'highlighter');
}

export function renderActiveLayer(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  state: ActiveOverlayState,
  dprX: number,
  dprY = dprX,
  clipToA4 = false,
  dirtyTracker?: ActiveDirtyTracker,
  forceFullClear = false,
  layerFilter: ActiveRenderLayerFilter = 'all'
): void {
  const width = camera.viewportWidth;
  const height = camera.viewportHeight;

  ctx.save();
  ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const strokeOnly = isFastDirtyRectOverlay(state);
  let didDirtyClear = false;
  if (dirtyTracker && strokeOnly && dirtyTracker.prevStrokeOnly && !forceFullClear) {
    const curRect = computeFastDirtyScreenRect(state, camera, width, height);
    const prevRect = dirtyTracker.prevRect;
    if (!curRect && !prevRect) {
      dirtyTracker.prevRect = null;
      ctx.restore();
      return;
    }
    const unionX = curRect && prevRect ? Math.min(curRect.x, prevRect.x) : (curRect ?? prevRect)!.x;
    const unionY = curRect && prevRect ? Math.min(curRect.y, prevRect.y) : (curRect ?? prevRect)!.y;
    const unionR =
      curRect && prevRect
        ? Math.max(curRect.x + curRect.w, prevRect.x + prevRect.w)
        : (curRect ?? prevRect)!.x + (curRect ?? prevRect)!.w;
    const unionB =
      curRect && prevRect
        ? Math.max(curRect.y + curRect.h, prevRect.y + prevRect.h)
        : (curRect ?? prevRect)!.y + (curRect ?? prevRect)!.h;
    const uw = Math.min(width - unionX, unionR - unionX);
    const uh = Math.min(height - unionY, unionB - unionY);

    ctx.clearRect(unionX, unionY, uw, uh);
    dirtyTracker.prevRect = curRect;
    didDirtyClear = true;

    if (!curRect) {
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.rect(unionX, unionY, uw, uh);
    ctx.clip();
  }

  if (!didDirtyClear) {
    ctx.clearRect(0, 0, width, height);
    if (dirtyTracker) {
      dirtyTracker.prevStrokeOnly = strokeOnly;
      dirtyTracker.prevRect = strokeOnly
        ? computeFastDirtyScreenRect(state, camera, width, height)
        : null;
    }
  }

  ctx.translate(-camera.x * camera.zoom, -camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);

  if (clipToA4) {
    const visible = camera.getVisibleWorldBBox(48);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, A4_PAGE_WIDTH, Math.max(visible.maxY + 256, A4_PAGE_HEIGHT));
    ctx.clip();
  }

  if (layerFilter === 'highlighter-only') {
    if (state.stroke && state.stroke.points.length > 0 && state.stroke.tool === 'highlighter') {
      renderLiveStrokePreview(ctx, state.stroke);
    }
    if (state.extraStrokes && state.extraStrokes.length > 0) {
      for (const extra of state.extraStrokes) {
        if (extra.points.length > 0 && extra.tool === 'highlighter') {
          renderLiveStrokePreview(ctx, extra);
        }
      }
    }
    if (clipToA4) {
      ctx.restore();
    }
    if (
      state.penHoverCursor &&
      state.penHoverCursor.tool === 'highlighter' &&
      !(Boolean(state.penHoverCursor.active) && state.stroke?.tool === 'highlighter')
    ) {
      const pc = state.penHoverCursor;
      ctx.save();
      ctx.fillStyle = pc.color;
      ctx.globalAlpha = pc.opacity ?? 0.55;
      ctx.globalCompositeOperation = pc.isDarkBg ? 'screen' : 'multiply';
      ctx.beginPath();
      ctx.arc(pc.x, pc.y, Math.max(0.25, pc.radius), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 1. Live in-progress strokes (single or multiple simultaneous student pens)
  if (
    state.stroke &&
    state.stroke.points.length > 0 &&
    (layerFilter === 'all' || state.stroke.tool !== 'highlighter')
  ) {
    renderLiveStrokePreview(ctx, state.stroke);
  }
  if (state.extraStrokes && state.extraStrokes.length > 0) {
    for (const extra of state.extraStrokes) {
      if (
        extra.points.length > 0 &&
        (layerFilter === 'all' || extra.tool !== 'highlighter')
      ) {
        renderLiveStrokePreview(ctx, extra);
      }
    }
  }

  // 2. Live preview geometry (Shift straight line, Ruler line, Ink-to-shape adjustment)
  if (state.previewGeometry) {
    renderGeometryElement(ctx, state.previewGeometry);
  }

  if (clipToA4) {
    ctx.restore();
  }

  // 3. Lasso freehand loop
  if (state.lassoPath && state.lassoPath.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#be123c';
    ctx.fillStyle = 'rgba(190, 18, 60, 0.08)';
    ctx.lineWidth = 1.75 / camera.zoom;
    ctx.setLineDash([6 / camera.zoom, 4 / camera.zoom]);
    ctx.beginPath();
    ctx.moveTo(state.lassoPath[0].x, state.lassoPath[0].y);
    for (let i = 1; i < state.lassoPath.length; i++) {
      ctx.lineTo(state.lassoPath[i].x, state.lassoPath[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3b. Rectangular marquee selection box
  if (state.selectionRect) {
    const r = state.selectionRect;
    const rw = r.maxX - r.minX;
    const rh = r.maxY - r.minY;
    ctx.save();
    ctx.strokeStyle = '#be123c';
    ctx.fillStyle = 'rgba(190, 18, 60, 0.11)';
    ctx.lineWidth = 1.6 / camera.zoom;
    ctx.setLineDash([6 / camera.zoom, 4 / camera.zoom]);
    ctx.fillRect(r.minX, r.minY, rw, rh);
    ctx.strokeRect(r.minX, r.minY, rw, rh);
    ctx.restore();
  }

  // 4. Active selection bounding box & handles + editable geometry vertices
  if (state.selection) {
    drawSelectionHandles(ctx, camera, state.selection);
  }

  // 5. Virtual Ruler, Set Square, Protractor & Compass
  if (state.ruler && state.ruler.visible) {
    renderVirtualRuler(ctx, state.ruler, camera.zoom);
  }
  if (state.setSquare && state.setSquare.visible) {
    renderVirtualSetSquare(ctx, state.setSquare, camera.zoom);
  }
  if (state.protractor && state.protractor.visible) {
    renderVirtualProtractor(ctx, state.protractor, camera.zoom);
  }
  if (state.compass && state.compass.visible) {
    renderVirtualCompass(
      ctx,
      state.compass,
      camera.zoom,
      state.compassStyle.color,
      state.compassStyle.width,
      state.compassStyle.dashed
    );
  }

  // 6. Smart Snap Indicator, Live Ghost Construction Preview & Picked Points
  if (state.constructionPreviewElements && state.constructionPreviewElements.length > 0) {
    ctx.save();
    if (clipToA4) {
      const visible = camera.getVisibleWorldBBox(48);
      ctx.beginPath();
      ctx.rect(0, 0, A4_PAGE_WIDTH, Math.max(visible.maxY + 256, A4_PAGE_HEIGHT));
      ctx.clip();
    }
    ctx.globalAlpha = 0.48;
    for (const geo of state.constructionPreviewElements) {
      renderGeometryElement(ctx, geo);
    }
    ctx.restore();
  }
  if (state.constructionPoints && state.constructionPoints.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#be123c';
    ctx.fillStyle = '#9f1239';
    ctx.lineWidth = 1.6 / camera.zoom;
    if (state.constructionPoints.length > 1) {
      ctx.setLineDash([5 / camera.zoom, 4 / camera.zoom]);
      ctx.beginPath();
      ctx.moveTo(state.constructionPoints[0].x, state.constructionPoints[0].y);
      for (let i = 1; i < state.constructionPoints.length; i++) {
        ctx.lineTo(state.constructionPoints[i].x, state.constructionPoints[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const cp of state.constructionPoints) {
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 4.5 / camera.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.strokeStyle = '#be123c';
    }
    ctx.restore();
  }
  if (state.constructionHoverPoint && !state.snapIndicator) {
    const hp = state.constructionHoverPoint;
    const hr = 5 / camera.zoom;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, hr * 2.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(159, 18, 57, 0.14)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, hr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(159, 18, 57, 0.48)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.4 / camera.zoom;
    ctx.stroke();
    ctx.restore();
  }
  if (state.snapIndicator) {
    drawSnapIndicator(ctx, camera, state.snapIndicator);
  }

  // 7. Eraser ring
  if (state.eraserCursor) {
    const c = state.eraserCursor;
    ctx.save();
    ctx.strokeStyle = c.mode === 'stroke' ? '#f87171' : '#fbbf24';
    ctx.fillStyle =
      c.mode === 'stroke' ? 'rgba(248, 113, 113, 0.14)' : 'rgba(251, 191, 36, 0.14)';
    ctx.lineWidth = 1.5 / camera.zoom;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 8. Stylus nib preview (1:1 match with actual stroke size, color, opacity & nib angle across hover -> write)
  if (
    state.penHoverCursor &&
    (layerFilter === 'all' || state.penHoverCursor.tool !== 'highlighter')
  ) {
    const pc = state.penHoverCursor;
    const invZoom = 1 / Math.max(0.25, camera.zoom);
    const preset = getPenCursorPreset(pc.cursorId);
    const cachedImg =
      preset.id !== 'crosshair' && preset.id !== 'none'
        ? getCachedStylusCursorImg(preset.id)
        : null;
    const isHighlighter = pc.tool === 'highlighter';
    const hasLiveHighlighterStroke =
      Boolean(pc.active) && isHighlighter && state.stroke?.tool === 'highlighter';

    if (!hasLiveHighlighterStroke) {
      ctx.save();
      ctx.fillStyle = pc.color;
      ctx.globalAlpha = pc.opacity ?? (isHighlighter ? 0.55 : 1);
      if (isHighlighter) {
        ctx.globalCompositeOperation = pc.isDarkBg ? 'screen' : 'multiply';
      }
      const r = Math.max(0.25, pc.radius);
      if (pc.penStyle === 'fountain') {
        const ratio = getFountainNibAspectRatio(pc.fountainContrast ?? 1);
        ctx.translate(pc.x, pc.y);
        ctx.rotate(-Math.PI / 4);
        ctx.scale(1, ratio);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pc.x, pc.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (pc.active && cachedImg) {
      ctx.save();
      const sizeWorld = 32 * invZoom;
      ctx.drawImage(
        cachedImg,
        pc.x - preset.hotspotX * invZoom,
        pc.y - preset.hotspotY * invZoom,
        sizeWorld,
        sizeWorld
      );
      ctx.restore();
    }
  }

  // 9. Laser Pointer fading glow trail
  if (state.laser) {
    state.laser.render(ctx, camera);
  }

  ctx.restore();
}

function drawSnapIndicator(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  snap: SnapTarget
): void {
  const r = 7 / camera.zoom;
  const color =
    snap.kind === 'vertex'
      ? '#fbbf24'
      : snap.kind === 'midpoint'
        ? '#34d399'
        : snap.kind === 'center'
          ? '#f472b6'
          : '#be123c';

  ctx.save();
  // Outer glow ring
  ctx.beginPath();
  ctx.arc(snap.x, snap.y, r * 1.9, 0, Math.PI * 2);
  ctx.fillStyle = `${color}33`;
  ctx.fill();

  // Core dot
  ctx.beginPath();
  ctx.arc(snap.x, snap.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5 / camera.zoom;
  ctx.stroke();

  // Small tag above snap dot
  ctx.font = `600 ${11 / camera.zoom}px Inter, system-ui, sans-serif`;
  const textW = ctx.measureText(snap.label).width + 12 / camera.zoom;
  const tagH = 18 / camera.zoom;
  const tx = snap.x - textW / 2;
  const ty = snap.y - r * 2 - tagH - 4 / camera.zoom;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(tx, ty, textW, tagH, 4 / camera.zoom);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(snap.label, snap.x, ty + tagH / 2);
  ctx.restore();
}

function drawSelectionHandles(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  sel: SelectionOverlayState
): void {
  const { minX, minY, maxX, maxY } = sel.bbox;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const w = maxX - minX;
  const h = maxY - minY;
  const handleR = 6 / camera.zoom;
  const rotOffset = 26 / camera.zoom;

  ctx.save();
  ctx.translate(cx, cy);
  if (sel.rotation !== 0) {
    ctx.rotate(sel.rotation);
  }

  const hw = w / 2;
  const hh = h / 2;

  // Dashed bounding box
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 1.5 / camera.zoom;
  ctx.setLineDash([5 / camera.zoom, 4 / camera.zoom]);
  ctx.strokeRect(-hw, -hh, w, h);
  ctx.setLineDash([]);

  // Stem to rotate handle
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.lineTo(0, -hh - rotOffset);
  ctx.stroke();

  // Corner & Edge-midpoint stretch/scale handles
  const corners: Point[] = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];

  const edgeMids: Point[] = [
    { x: 0, y: -hh },
    { x: hw, y: 0 },
    { x: 0, y: hh },
    { x: -hw, y: 0 },
  ];

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#7f1d28';
  ctx.lineWidth = 1.75 / camera.zoom;

  for (const pt of corners) {
    ctx.beginPath();
    ctx.rect(pt.x - handleR, pt.y - handleR, handleR * 2, handleR * 2);
    ctx.fill();
    ctx.stroke();
  }

  const midR = handleR * 0.85;
  for (const pt of edgeMids) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, midR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rotate handle circle
  ctx.beginPath();
  ctx.arc(0, -hh - rotOffset, handleR * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = '#881337';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.restore();

  // Draggable vertex handles for a single selected GeometryElement
  if (sel.geometryVertices && sel.geometryVertices.length > 0 && sel.rotation === 0) {
    ctx.save();
    const vr = 6.5 / camera.zoom;
    for (const v of sel.geometryVertices) {
      ctx.beginPath();
      ctx.arc(v.x, v.y, vr, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.75 / camera.zoom;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function renderLiveStrokePreview(
  ctx: CanvasRenderingContext2D,
  s: ActiveStrokePreview
): void {
  const pts =
    s.predictedPoints && s.predictedPoints.length > 0
      ? s.points.concat(s.predictedPoints)
      : s.points;

  if (s.tool === 'highlighter') {
    renderHighlighterStroke(ctx, pts, s.size, s.color, s.opacity, s.isDarkBg, false, false);
  } else if (s.dashed) {
    drawDashedPolyline(ctx, pts, s.color, s.size, s.opacity);
  } else if (s.penStyle === 'fountain') {
    renderFountainStroke(
      ctx,
      pts,
      s.size,
      s.color,
      s.opacity,
      s.fountainContrast,
      false,
      false
    );
  } else if (shouldUseUniformVectorStroke(pts, s.pressureEnabled, s.penStyle)) {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = s.opacity;
    const clean = buildCrispCenterlinePoints(pts, s.size, false);
    ctx.beginPath();
    traceCrispCenterline(ctx, clean, false);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = s.color;
    ctx.globalAlpha = s.opacity;
    const outline = getFreehandPolygon(pts, s.size, s.pressureEnabled, false, {
      penStyle: s.penStyle,
      fountainContrast: s.fountainContrast,
      pressureSensitivity: s.pressureSensitivity,
    });
    drawPolygonPath(ctx, outline);
    ctx.fill();
    ctx.restore();
  }
}
