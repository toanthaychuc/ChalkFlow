import type { CanvasEngine } from '../../core/canvas-engine/CanvasEngine';
import type { Camera } from '../../core/viewport/Camera';
import { renderActiveLayer } from '../../core/canvas-engine/ActiveRenderer';
import { renderBackgroundLayer } from '../../core/canvas-engine/BackgroundRenderer';
import { renderCommittedLayer } from '../../core/canvas-engine/ElementRenderer';
import { bboxesIntersect } from '../../core/utils/bbox';
import { renderLatexFallbackToCanvas } from '../exporter/ExportRenderer';
import { renderVariationTableElement } from '../variation-table/renderer';
import { createFilteredImageBitmap, getFilteredAssetCacheKey } from './ImageFilterEngine';
import {
  BACKGROUND_PRESETS,
  type LatexElement,
  type VariationTableElement,
} from '../../types/scene';

export interface CaptureScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CapturedAppScreenResult {
  blob: Blob;
  width: number;
  height: number;
  scale: number;
}

export function computeUltraSharpCaptureScale(
  viewportWidth: number,
  viewportHeight: number,
  maxDimensionPx = 4500,
  maxScale = 3
): number {
  const safeMax = Math.max(viewportWidth, viewportHeight, 1);
  const capped = maxDimensionPx / safeMax;
  return Math.max(1.5, Math.min(maxScale, capped));
}

export function createRegionCaptureCamera(
  source: Camera,
  screenRect?: CaptureScreenRect
): Camera {
  if (!screenRect) return source;
  const rx = source.x + screenRect.x / source.zoom;
  const ry = source.y + screenRect.y / source.zoom;
  const rw = Math.max(16, Math.round(screenRect.width));
  const rh = Math.max(16, Math.round(screenRect.height));
  const zoom = source.zoom;

  const proxy = {
    x: rx,
    y: ry,
    zoom,
    viewportWidth: rw,
    viewportHeight: rh,
    spaceMode: source.spaceMode,
    leftInsetPx: 0,
    screenToWorld: (sx: number, sy: number) => ({
      x: rx + sx / zoom,
      y: ry + sy / zoom,
    }),
    worldToScreen: (wx: number, wy: number) => ({
      x: (wx - rx) * zoom,
      y: (wy - ry) * zoom,
    }),
    getVisibleWorldBBox: (marginWorld = 32) => ({
      minX: rx - marginWorld,
      minY: ry - marginWorld,
      maxX: rx + rw / zoom + marginWorld,
      maxY: ry + rh / zoom + marginWorld,
    }),
  };

  return proxy as unknown as Camera;
}

export async function captureAppViewportToPng(params: {
  engine: CanvasEngine;
  latexOverlayContainer?: HTMLElement | null;
  loadAssetBlob: (assetId: string) => Promise<Blob | null>;
  screenRect?: CaptureScreenRect;
}): Promise<CapturedAppScreenResult> {
  const { engine, latexOverlayContainer, loadAssetBlob, screenRect } = params;
  const captureCam = createRegionCaptureCamera(engine.camera, screenRect);
  const vw = Math.max(1, Math.round(captureCam.viewportWidth));
  const vh = Math.max(1, Math.round(captureCam.viewportHeight));
  const scale = computeUltraSharpCaptureScale(vw, vh, 4500, screenRect ? 4 : 3);

  const visibleBox = captureCam.getVisibleWorldBBox(48);

  // Ensure every visible board image asset is loaded in high resolution before compositing
  for (const el of engine.elements) {
    if (el.type !== 'image' || !bboxesIntersect(el.bbox, visibleBox)) continue;
    const key = getFilteredAssetCacheKey(el.assetId, el.filterMode);
    if (!engine.imageCache.get(key)) {
      const raw = await loadAssetBlob(el.assetId);
      if (raw) {
        const bmp = await createFilteredImageBitmap(raw, el.filterMode);
        engine.imageCache.set(key, bmp);
      }
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.max(1, Math.round(vw * scale));
  outCanvas.height = Math.max(1, Math.round(vh * scale));
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Không thể khởi tạo bộ đệm chụp màn hình');
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  // 1. Background layer (paper color, A4 framing, grid lines/dots)
  renderBackgroundLayer(
    outCtx,
    captureCam,
    engine.background,
    engine.spaceMode,
    scale,
    scale
  );

  // Scratch layer canvas for compositing transparent layers cleanly
  const layerCanvas = document.createElement('canvas');
  layerCanvas.width = outCanvas.width;
  layerCanvas.height = outCanvas.height;
  const layerCtx = layerCanvas.getContext('2d');
  if (layerCtx) {
    // 2. Committed elements (strokes, geometry, graphs, variation tables, images, curtains)
    renderCommittedLayer(
      layerCtx,
      captureCam,
      engine.elements,
      engine.background,
      engine.imageCache,
      () => {},
      scale,
      scale
    );
    outCtx.drawImage(layerCanvas, 0, 0);

    // 3. LaTeX & compiled SVG overlay layer (KaTeX/TikZ DOM rasterized at high scale, with crisp fallback)
    const visibleLatex = engine.elements.filter(
      (el): el is LatexElement | VariationTableElement =>
        (el.type === 'latex' || (el.type === 'variation-table' && Boolean(el.compiledSvg))) &&
        bboxesIntersect(el.bbox, visibleBox)
    );
    if (visibleLatex.length > 0) {
      let drewDomLatex = false;
      if (latexOverlayContainer) {
        try {
          const { default: html2canvas } = await import('html2canvas');
          const latexCanvas = await html2canvas(latexOverlayContainer, {
            backgroundColor: null,
            scale,
            x: screenRect ? Math.round(screenRect.x) : 0,
            y: screenRect ? Math.round(screenRect.y) : 0,
            width: vw,
            height: vh,
            useCORS: true,
            logging: false,
          });
          outCtx.drawImage(latexCanvas, 0, 0, outCanvas.width, outCanvas.height);
          drewDomLatex = true;
        } catch {
          drewDomLatex = false;
        }
      }
      if (!drewDomLatex) {
        const defaultDark = BACKGROUND_PRESETS[engine.background.preset]?.isDark ?? true;
        outCtx.save();
        outCtx.setTransform(scale, 0, 0, scale, 0, 0);
        outCtx.translate(-captureCam.x * captureCam.zoom, -captureCam.y * captureCam.zoom);
        outCtx.scale(captureCam.zoom, captureCam.zoom);
        for (const el of visibleLatex) {
          if (el.type === 'latex') {
            renderLatexFallbackToCanvas(
              outCtx,
              el,
              el.color || (defaultDark ? '#f8fafc' : '#0f172a')
            );
          } else {
            renderVariationTableElement(outCtx, el);
          }
        }
        outCtx.restore();
      }
    }

    // 4. Active virtual instruments (ruler, set square, protractor, compass) without selection outlines
    renderActiveLayer(
      layerCtx,
      captureCam,
      {
        ...engine.activeOverlay,
        selection: null,
        selectionRect: null,
        lassoPath: null,
        eraserCursor: null,
        snapIndicator: null,
      },
      scale,
      scale,
      engine.background.showA4Guides
    );
    outCtx.drawImage(layerCanvas, 0, 0);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Không thể tạo ảnh PNG');

  return {
    blob,
    width: outCanvas.width,
    height: outCanvas.height,
    scale,
  };
}
