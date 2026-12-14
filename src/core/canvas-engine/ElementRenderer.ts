import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BBox,
  type BoardElement,
  type GeometryElement,
  type ImageElement,
  type ImageFilterMode,
  type StrokeElement,
} from '../../types/scene';
import { renderCalloutFrameElement } from '../../tools/callout-frame/calloutFrameRenderer';
import { renderCurtainElement } from '../../tools/curtain-mask/CurtainController';
import { renderFunctionGraphElement } from '../../tools/function-plotter/renderer';
import { getFilteredAssetCacheKey } from '../../tools/image-processor/ImageFilterEngine';
import {
  getPdfElementCachePrefix,
  getPdfElementTierCacheKey,
  pickPdfRenderTier,
} from '../../tools/pdf-snipper/pdfCacheKey';
import { renderVariationTableElement } from '../../tools/variation-table/renderer';
import { bboxesIntersect } from '../utils/bbox';
import type { Camera } from '../viewport/Camera';
import {
  buildCrispCenterlinePoints,
  buildStrokeElementPath2D,
  drawDashedPolyline,
  drawPolygonPath,
  getFreehandPolygon,
  renderFountainStroke,
  renderHighlighterStroke,
  shouldUseUniformVectorStroke,
  traceCrispCenterline,
} from './StrokeSmoother';

const strokePathCache = new WeakMap<StrokeElement, Path2D>();

function getCachedStrokePath(el: StrokeElement): Path2D | null {
  const existing = strokePathCache.get(el);
  if (existing) return existing;
  const built = buildStrokeElementPath2D(el);
  if (built) {
    strokePathCache.set(el, built);
  }
  return built;
}

export class ImageBitmapCache {
  private cache = new Map<string, HTMLImageElement | ImageBitmap | HTMLCanvasElement>();
  private loading = new Set<string>();
  private static readonly MAX_PDF_ENTRIES = 28;

  private disposeBitmap(img: HTMLImageElement | ImageBitmap | HTMLCanvasElement): void {
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
      try {
        img.close();
      } catch {
        // Ignore already-closed bitmaps
      }
    }
  }

  public get(cacheKey: string): HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined {
    const hit = this.cache.get(cacheKey);
    if (hit !== undefined) {
      // Refresh LRU recency
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, hit);
    }
    return hit;
  }

  public set(cacheKey: string, img: HTMLImageElement | ImageBitmap | HTMLCanvasElement): void {
    const existing = this.cache.get(cacheKey);
    if (existing && existing !== img) {
      this.disposeBitmap(existing);
    }
    if (this.cache.has(cacheKey)) {
      this.cache.delete(cacheKey);
    }
    this.cache.set(cacheKey, img);
    this.loading.delete(cacheKey);

    if (cacheKey.startsWith('pdf::')) {
      let pdfCount = 0;
      for (const k of this.cache.keys()) {
        if (k.startsWith('pdf::')) pdfCount++;
      }
      if (pdfCount > ImageBitmapCache.MAX_PDF_ENTRIES) {
        for (const [k, oldImg] of this.cache.entries()) {
          if (!k.startsWith('pdf::') || k === cacheKey) continue;
          this.cache.delete(k);
          this.disposeBitmap(oldImg);
          pdfCount--;
          if (pdfCount <= ImageBitmapCache.MAX_PDF_ENTRIES) break;
        }
      }
    }
  }

  public isLoading(assetId: string): boolean {
    return this.loading.has(assetId);
  }

  public markLoading(assetId: string): void {
    this.loading.add(assetId);
  }

  public findBestPdfFallback(
    prefix: string
  ): HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined {
    let bestTier = -1;
    let bestImg: HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
    for (const [key, img] of this.cache.entries()) {
      if (!key.startsWith(prefix)) continue;
      const tier = Number(key.slice(prefix.length));
      if (Number.isFinite(tier) && tier > bestTier) {
        bestTier = tier;
        bestImg = img;
      }
    }
    return bestImg;
  }

  public clear(): void {
    for (const img of this.cache.values()) {
      this.disposeBitmap(img);
    }
    this.cache.clear();
    this.loading.clear();
  }
}

export type ElementRenderBand = 'underlay' | 'highlighter' | 'foreground';
export type ElementLayerFilter = ElementRenderBand | 'all';

export function getElementRenderBand(el: BoardElement): ElementRenderBand {
  if (el.type === 'image') return 'underlay';
  if (el.type === 'stroke' && el.tool === 'highlighter') return 'highlighter';
  return 'foreground';
}

export function sortElementsByRenderBand(elements: BoardElement[]): BoardElement[] {
  const underlay: BoardElement[] = [];
  const highlighter: BoardElement[] = [];
  const foreground: BoardElement[] = [];
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const band = getElementRenderBand(el);
    if (band === 'underlay') underlay.push(el);
    else if (band === 'highlighter') highlighter.push(el);
    else foreground.push(el);
  }
  return [...underlay, ...highlighter, ...foreground];
}

export function renderCommittedLayer(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  elements: BoardElement[],
  background: BackgroundConfig,
  imageCache: ImageBitmapCache,
  onRequestAsset: (assetId: string, filterMode: ImageFilterMode) => void,
  dprX: number,
  dprY = dprX,
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void,
  layerFilter: ElementLayerFilter = 'all'
): void {
  const width = camera.viewportWidth;
  const height = camera.viewportHeight;

  ctx.save();
  ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, width, height);

  ctx.translate(-camera.x * camera.zoom, -camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);

  const visibleBox = camera.getVisibleWorldBBox(48);
  const isDarkBg = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const displayPixelScale = camera.zoom * Math.max(dprX, dprY, 1);

  if (background.showA4Guides) {
    const clipBottom = Math.max(visibleBox.maxY + 256, A4_PAGE_HEIGHT);
    ctx.beginPath();
    ctx.rect(0, 0, A4_PAGE_WIDTH, clipBottom);
    ctx.clip();
  }

  const ordered =
    layerFilter === 'all' ? sortElementsByRenderBand(elements) : elements;

  for (let i = 0; i < ordered.length; i++) {
    const el = ordered[i];
    if (layerFilter !== 'all' && getElementRenderBand(el) !== layerFilter) continue;
    if (!bboxesIntersect(el.bbox, visibleBox)) continue;
    drawCommittedBoardElement(
      ctx,
      el,
      background,
      imageCache,
      onRequestAsset,
      isDarkBg,
      displayPixelScale,
      onRequestPdfElement
    );
  }

  ctx.restore();
}

/**
 * Incrementally stamps a single newly committed element onto the committed canvas in O(1),
 * avoiding full-page re-rendering of hundreds of existing strokes on every pointerup.
 */
export function renderSingleCommittedElement(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  el: BoardElement,
  background: BackgroundConfig,
  imageCache: ImageBitmapCache,
  onRequestAsset: (assetId: string, filterMode: ImageFilterMode) => void,
  dprX: number,
  dprY = dprX,
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void
): void {
  const visibleBox = camera.getVisibleWorldBBox(48);
  if (!bboxesIntersect(el.bbox, visibleBox)) return;

  const isDarkBg = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const displayPixelScale = camera.zoom * Math.max(dprX, dprY, 1);

  ctx.save();
  ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(-camera.x * camera.zoom, -camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);

  if (background.showA4Guides) {
    const clipBottom = Math.max(visibleBox.maxY + 256, A4_PAGE_HEIGHT);
    ctx.beginPath();
    ctx.rect(0, 0, A4_PAGE_WIDTH, clipBottom);
    ctx.clip();
  }

  drawCommittedBoardElement(
    ctx,
    el,
    background,
    imageCache,
    onRequestAsset,
    isDarkBg,
    displayPixelScale,
    onRequestPdfElement
  );
  ctx.restore();
}

/**
 * Incrementally clears and re-renders only a small world-space dirty rectangle on the committed
 * canvas (used by Eraser strokes so erasing never re-renders unrelated PDF images/graphs/strokes).
 */
export function renderCommittedRegion(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  elements: BoardElement[],
  background: BackgroundConfig,
  imageCache: ImageBitmapCache,
  onRequestAsset: (assetId: string, filterMode: ImageFilterMode) => void,
  dirtyWorldBox: BBox,
  dprX: number,
  dprY = dprX,
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void,
  layerFilter: ElementLayerFilter = 'all'
): void {
  const tl = camera.worldToScreen(dirtyWorldBox.minX, dirtyWorldBox.minY);
  const br = camera.worldToScreen(dirtyWorldBox.maxX, dirtyWorldBox.maxY);

  const canvasW = ctx.canvas.width;
  const canvasH = ctx.canvas.height;
  const pxX = Math.max(0, Math.floor(tl.x * dprX) - 6);
  const pxY = Math.max(0, Math.floor(tl.y * dprY) - 6);
  const pxR = Math.min(canvasW, Math.ceil(br.x * dprX) + 6);
  const pxB = Math.min(canvasH, Math.ceil(br.y * dprY) + 6);
  const pxW = pxR - pxX;
  const pxH = pxB - pxY;
  if (pxW <= 0 || pxH <= 0) return;

  // Map expanded pixel rect back to world coords for exact intersection test
  const wTl = camera.screenToWorld(pxX / dprX, pxY / dprY);
  const wBr = camera.screenToWorld(pxR / dprX, pxB / dprY);
  const queryBox: BBox = {
    minX: wTl.x - 4,
    minY: wTl.y - 4,
    maxX: wBr.x + 4,
    maxY: wBr.y + 4,
  };

  const isDarkBg = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const displayPixelScale = camera.zoom * Math.max(dprX, dprY, 1);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(pxX, pxY, pxW, pxH);
  ctx.clip();
  ctx.clearRect(pxX, pxY, pxW, pxH);

  ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(-camera.x * camera.zoom, -camera.y * camera.zoom);
  ctx.scale(camera.zoom, camera.zoom);

  if (background.showA4Guides) {
    const clipBottom = Math.max(queryBox.maxY + 256, A4_PAGE_HEIGHT);
    ctx.beginPath();
    ctx.rect(0, 0, A4_PAGE_WIDTH, clipBottom);
    ctx.clip();
  }

  const ordered =
    layerFilter === 'all' ? sortElementsByRenderBand(elements) : elements;

  for (let i = 0; i < ordered.length; i++) {
    const el = ordered[i];
    if (layerFilter !== 'all' && getElementRenderBand(el) !== layerFilter) continue;
    if (!bboxesIntersect(el.bbox, queryBox)) continue;
    drawCommittedBoardElement(
      ctx,
      el,
      background,
      imageCache,
      onRequestAsset,
      isDarkBg,
      displayPixelScale,
      onRequestPdfElement
    );
  }

  ctx.restore();
}

export function drawCommittedBoardElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  background: BackgroundConfig,
  imageCache: ImageBitmapCache,
  onRequestAsset: (assetId: string, filterMode: ImageFilterMode) => void,
  isDarkBg: boolean,
  displayPixelScale: number,
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void
): void {
  switch (el.type) {
    case 'stroke':
      renderStrokeElement(ctx, el, isDarkBg);
      break;
    case 'geometry':
      renderGeometryElement(ctx, el);
      break;
    case 'image':
      renderImageElement(
        ctx,
        el,
        imageCache,
        onRequestAsset,
        isDarkBg,
        displayPixelScale,
        onRequestPdfElement
      );
      break;
    case 'latex':
      // Rendered via synced HTML KaTeX overlay (LatexOverlayLayer)
      break;
    case 'variation-table':
      if (!el.compiledSvg) {
        renderVariationTableElement(ctx, el);
      }
      break;
    case 'function-graph':
      renderFunctionGraphElement(ctx, el, {
        paperGridType: background.gridType,
        paperGridSpacing: Math.max(12, background.gridSpacing),
      });
      break;
    case 'curtain':
      renderCurtainElement(ctx, el);
      break;
    case 'frame':
      renderCalloutFrameElement(ctx, el, isDarkBg);
      break;
  }
}

export function renderStrokeElement(
  ctx: CanvasRenderingContext2D,
  el: StrokeElement,
  isDarkBg: boolean
): void {
  if (el.points.length === 0) return;

  const cachedPath = getCachedStrokePath(el);

  if (el.tool === 'highlighter') {
    renderHighlighterStroke(
      ctx,
      el.points,
      el.size,
      el.color,
      el.opacity,
      isDarkBg,
      Boolean(el.straightened),
      true,
      cachedPath
    );
    return;
  }

  if (el.dashed) {
    drawDashedPolyline(ctx, el.points, el.color, el.size, el.opacity, cachedPath);
    return;
  }

  if (el.penStyle === 'fountain') {
    renderFountainStroke(
      ctx,
      el.points,
      el.size,
      el.color,
      el.opacity,
      el.fountainContrast,
      Boolean(el.straightened),
      true,
      cachedPath
    );
    return;
  }

  if (shouldUseUniformVectorStroke(el.points, el.pressureEnabled, el.penStyle)) {
    ctx.save();
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = el.opacity;
    if (cachedPath) {
      ctx.stroke(cachedPath);
    } else {
      const clean = buildCrispCenterlinePoints(el.points, el.size, true);
      ctx.beginPath();
      traceCrispCenterline(ctx, clean, Boolean(el.straightened));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.fillStyle = el.color;
  ctx.globalAlpha = el.opacity;
  if (cachedPath) {
    ctx.fill(cachedPath);
  } else {
    const outline = getFreehandPolygon(el.points, el.size, el.pressureEnabled, true, {
      penStyle: el.penStyle,
      fountainContrast: el.fountainContrast,
      pressureSensitivity: el.pressureSensitivity,
    });
    drawPolygonPath(ctx, outline);
    ctx.fill();
  }
  ctx.restore();
}

export function renderGeometryElement(ctx: CanvasRenderingContext2D, el: GeometryElement): void {
  const vertexMap = new Map(el.vertices.map((v) => [v.id, v]));
  ctx.save();
  ctx.strokeStyle = el.color;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Special case: Rounded pill / rounded-rect defined by cornerRadius + 4 corner vertices
  if (el.cornerRadius && el.vertices.length === 4 && el.kind === 'polygon') {
    const xs = el.vertices.map((v) => v.x);
    const ys = el.vertices.map((v) => v.y);
    const rx = Math.min(...xs);
    const ry = Math.min(...ys);
    const rw = Math.max(...xs) - rx;
    const rh = Math.max(...ys) - ry;
    const radius = Math.min(el.cornerRadius, rw / 2, rh / 2);

    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radius);
    if (el.fillColor) {
      ctx.fillStyle = el.fillColor;
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (el.fillColor && el.vertices.length >= 3 && el.kind === 'polygon') {
    ctx.save();
    ctx.fillStyle = el.fillColor;
    ctx.beginPath();
    ctx.moveTo(el.vertices[0].x, el.vertices[0].y);
    for (let i = 1; i < el.vertices.length; i++) {
      ctx.lineTo(el.vertices[i].x, el.vertices[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (el.filledRegions && el.filledRegions.length > 0) {
    for (const region of el.filledRegions) {
      const pts = region.vertexIds
        .map((vid) => vertexMap.get(vid))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      if (pts.length < 3) continue;
      ctx.save();
      ctx.fillStyle = region.fillColor;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Batch contiguous plain edges sharing the same color & dash pattern so dense splines
  // (e.g. bezier-control / locus) stroke smoothly in 1 GPU call instead of 80+ calls.
  let batchKey: string | null = null;
  let batchLastVertexId: string | null = null;
  let batchColor = el.color;
  let batchDash: number[] = [];

  const flushEdgeBatch = () => {
    if (batchKey === null) return;
    ctx.save();
    ctx.strokeStyle = batchColor;
    if (batchDash.length > 0) {
      ctx.setLineDash(batchDash);
    }
    ctx.stroke();
    ctx.restore();
    batchKey = null;
    batchLastVertexId = null;
  };

  for (const edge of el.edges) {
    const from = vertexMap.get(edge.from);
    const to = vertexMap.get(edge.to);
    if (!from || !to) continue;

    const edgeColor = edge.color ?? el.color;
    const dashPattern: 'solid' | 'dashed' | 'dash-dot' =
      edge.dashPattern === 'dash-dot'
        ? 'dash-dot'
        : edge.dashed || edge.dashPattern === 'dashed'
          ? 'dashed'
          : 'solid';

    if (!edge.arrowEnd && !edge.arrowStart && !edge.circleStart) {
      const key = `${edgeColor}|${dashPattern}`;
      if (batchKey !== key) {
        flushEdgeBatch();
        batchKey = key;
        batchColor = edgeColor;
        if (dashPattern === 'dash-dot') {
          batchDash = [
            Math.max(9, el.strokeWidth * 3.2),
            Math.max(4, el.strokeWidth * 1.6),
            Math.max(1.5, el.strokeWidth * 0.6),
            Math.max(4, el.strokeWidth * 1.6),
          ];
        } else if (dashPattern === 'dashed') {
          batchDash = [Math.max(7, el.strokeWidth * 2.5), Math.max(5, el.strokeWidth * 1.8)];
        } else {
          batchDash = [];
        }
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
      } else if (batchLastVertexId !== edge.from) {
        ctx.moveTo(from.x, from.y);
      }
      ctx.lineTo(to.x, to.y);
      batchLastVertexId = edge.to;
      continue;
    }

    flushEdgeBatch();

    ctx.save();
    ctx.strokeStyle = edgeColor;
    if (dashPattern === 'dash-dot') {
      const dashLen = Math.max(9, el.strokeWidth * 3.2);
      const gapLen = Math.max(4, el.strokeWidth * 1.6);
      const dotLen = Math.max(1.5, el.strokeWidth * 0.6);
      ctx.setLineDash([dashLen, gapLen, dotLen, gapLen]);
    } else if (dashPattern === 'dashed') {
      const dashLen = Math.max(7, el.strokeWidth * 2.5);
      const gapLen = Math.max(5, el.strokeWidth * 1.8);
      ctx.setLineDash([dashLen, gapLen]);
    }

    const segDx = to.x - from.x;
    const segDy = to.y - from.y;
    const segLen = Math.hypot(segDx, segDy);
    const headLen = Math.max(14, el.strokeWidth * 5.2);
    const notchDist = headLen * 0.68;
    let drawFromX = from.x;
    let drawFromY = from.y;
    let drawToX = to.x;
    let drawToY = to.y;

    if (segLen > 1e-4) {
      const ux = segDx / segLen;
      const uy = segDy / segLen;
      if (edge.arrowEnd && segLen > headLen + 2) {
        drawToX = to.x - ux * (notchDist - 1);
        drawToY = to.y - uy * (notchDist - 1);
      }
      if (edge.arrowStart && segLen > headLen + 2) {
        drawFromX = from.x + ux * (notchDist - 1);
        drawFromY = from.y + uy * (notchDist - 1);
      }
    }

    if (edge.arrowEnd || edge.arrowStart) {
      ctx.lineCap = 'butt';
    }

    ctx.beginPath();
    ctx.moveTo(drawFromX, drawFromY);
    ctx.lineTo(drawToX, drawToY);
    ctx.stroke();

    if (edge.circleStart) {
      ctx.setLineDash([]);
      const r = Math.max(4.5, el.strokeWidth * 1.9);
      ctx.beginPath();
      ctx.arc(from.x, from.y, r, 0, Math.PI * 2);
      ctx.fillStyle = el.fillColor ?? '#ffffff';
      ctx.fill();
      ctx.stroke();
    }

    const arrowFill = edgeColor;
    if (edge.arrowEnd) {
      drawArrowHead(ctx, from.x, from.y, to.x, to.y, el.strokeWidth, arrowFill);
    }
    if (edge.arrowStart) {
      drawArrowHead(ctx, to.x, to.y, from.x, from.y, el.strokeWidth, arrowFill);
    }
    ctx.restore();
  }
  flushEdgeBatch();

  if (el.arcs) {
    for (const arc of el.arcs) {
      const center = vertexMap.get(arc.centerId);
      if (!center) continue;
      ctx.save();
      if (arc.dashed) {
        const dashLen = Math.max(7, el.strokeWidth * 2.5);
        const gapLen = Math.max(5, el.strokeWidth * 1.8);
        ctx.setLineDash([dashLen, gapLen]);
      }
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        arc.rx,
        arc.ry,
        arc.rotation,
        arc.startAngle,
        arc.endAngle
      );
      if (el.fillColor && Math.abs(arc.endAngle - arc.startAngle) >= Math.PI * 1.99) {
        ctx.fillStyle = el.fillColor;
        ctx.fill();
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Optional vertex dots (Hiện chấm tròn ở các điểm của hình; tránh đè chấm tròn lên đầu nhọn mũi tên)
  if (el.showVertexDots) {
    const arrowTipIds = new Set<string>();
    for (const edge of el.edges) {
      if (edge.arrowEnd) arrowTipIds.add(edge.to);
      if (edge.arrowStart) arrowTipIds.add(edge.from);
    }
    const dotR = Math.max(2.6, el.strokeWidth * 1.05);
    for (const v of el.vertices) {
      if (v.hideDot || arrowTipIds.has(v.id)) continue;
      ctx.fillStyle = v.color ?? el.color;
      ctx.beginPath();
      ctx.arc(v.x, v.y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vertex labels (S, A, B, C, O, x, y, z...)
  ctx.font = `600 ${Math.max(13, Math.round(el.strokeWidth * 4.2))}px Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const v of el.vertices) {
    if (!v.label) continue;
    ctx.fillStyle = v.color ?? el.color;
    const ox = v.labelOffset?.dx ?? 0;
    const oy = v.labelOffset?.dy ?? -14;
    ctx.fillText(v.label, v.x + ox, v.y + oy);
  }

  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number,
  fillColor: string
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Sharp TikZ stealth / barbed arrowhead geometry matching the user's vector reference
  const headLen = Math.max(14, strokeWidth * 5.2);
  const wingW = headLen * 0.44;
  const notchDist = headLen * 0.68;

  const leftBarbX = x2 - ux * headLen - nx * wingW;
  const leftBarbY = y2 - uy * headLen - ny * wingW;
  const notchX = x2 - ux * notchDist;
  const notchY = y2 - uy * notchDist;
  const rightBarbX = x2 - ux * headLen + nx * wingW;
  const rightBarbY = y2 - uy * headLen + ny * wingW;

  ctx.setLineDash([]);
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(leftBarbX, leftBarbY);
  ctx.lineTo(notchX, notchY);
  ctx.lineTo(rightBarbX, rightBarbY);
  ctx.closePath();
  ctx.fill();
}

function renderImageElement(
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  imageCache: ImageBitmapCache,
  onRequestAsset: (assetId: string, filterMode: ImageFilterMode) => void,
  isDarkBg: boolean,
  displayPixelScale = 1,
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void
): void {
  let img: HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (el.pdfSource) {
    const neededMaxPx = Math.max(el.width, el.height) * displayPixelScale * 1.15;
    const tierMaxPx = pickPdfRenderTier(neededMaxPx);
    const tierKey = getPdfElementTierCacheKey(el.pdfSource, el.filterMode, tierMaxPx);
    img = imageCache.get(tierKey);
    if (!img) {
      onRequestPdfElement?.(el, tierMaxPx);
      img = imageCache.findBestPdfFallback(
        getPdfElementCachePrefix(el.pdfSource, el.filterMode)
      );
      if (!img && el.assetId) {
        img = imageCache.get(getFilteredAssetCacheKey(el.assetId, el.filterMode));
      }
    }
  } else {
    const cacheKey = getFilteredAssetCacheKey(el.assetId, el.filterMode);
    img = imageCache.get(cacheKey);
    if (!img) {
      onRequestAsset(el.assetId, el.filterMode);
    }
  }

  if (!img) {
    ctx.save();
    ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.25)' : 'rgba(15,23,42,0.25)';
    ctx.fillStyle = isDarkBg ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(el.x, el.y, el.width, el.height);
    ctx.strokeRect(el.x, el.y, el.width, el.height);
    ctx.restore();
    return;
  }

  ctx.save();
  if (el.rotation !== 0) {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.drawImage(img, -el.width / 2, -el.height / 2, el.width, el.height);
  } else {
    ctx.drawImage(img, el.x, el.y, el.width, el.height);
  }
  ctx.restore();
}
