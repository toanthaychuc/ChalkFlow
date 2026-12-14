import type {
  BackgroundConfig,
  BBox,
  BoardElement,
  BoardSpaceMode,
  ImageElement,
  ImageFilterMode,
} from '../../types/scene';
import { getPdfElementTierCacheKey } from '../../tools/pdf-snipper/pdfCacheKey';
import type { TargetFps } from '../../types/storage';
import { setGlobalTargetFps, startPacedRafLoop, type PacedRafHandle } from '../utils/fpsMotion';
import {
  createFilteredImageBitmap,
  getFilteredAssetCacheKey,
} from '../../tools/image-processor/ImageFilterEngine';
import type { Camera } from '../viewport/Camera';
import {
  hasActiveHighlighterOverlayContent,
  renderActiveLayer,
  type ActiveDirtyTracker,
  type ActiveOverlayState,
} from './ActiveRenderer';
import { renderBackgroundLayer } from './BackgroundRenderer';
import {
  getElementRenderBand,
  ImageBitmapCache,
  renderCommittedLayer,
  renderCommittedRegion,
  renderSingleCommittedElement,
} from './ElementRenderer';

export interface ExtraEngineLayers {
  underlayCanvas?: HTMLCanvasElement | null;
  committedHighlightCanvas?: HTMLCanvasElement | null;
  activeHighlightCanvas?: HTMLCanvasElement | null;
}

export type AssetLoaderFn = (assetId: string) => Promise<Blob | null>;

export class CanvasEngine {
  private bgCanvas: HTMLCanvasElement | null = null;
  private underlayCanvas: HTMLCanvasElement | null = null;
  private committedHighlightCanvas: HTMLCanvasElement | null = null;
  private activeHighlightCanvas: HTMLCanvasElement | null = null;
  private committedCanvas: HTMLCanvasElement | null = null;
  private activeCanvas: HTMLCanvasElement | null = null;

  private bgCtx: CanvasRenderingContext2D | null = null;
  private underlayCtx: CanvasRenderingContext2D | null = null;
  private committedHighlightCtx: CanvasRenderingContext2D | null = null;
  private activeHighlightCtx: CanvasRenderingContext2D | null = null;
  private committedCtx: CanvasRenderingContext2D | null = null;
  private activeCtx: CanvasRenderingContext2D | null = null;
  private activeHighlightHadContent = false;

  private bgDirty = true;
  private committedDirty = true;
  private activeDirty = true;
  private rafId: number | null = null;
  private laserLoopHandle: PacedRafHandle | null = null;
  private dprX = 1;
  private dprY = 1;
  private targetFps: TargetFps = 120;
  private lastRenderTime = 0;
  private activeDirtyTracker: ActiveDirtyTracker = { prevRect: null, prevStrokeOnly: false };
  private lastFlushedCam = { x: NaN, y: NaN, zoom: NaN, w: 0, h: 0 };

  public readonly camera: Camera;
  public elements: BoardElement[] = [];
  public background: BackgroundConfig;
  public spaceMode: BoardSpaceMode;
  public activeOverlay: ActiveOverlayState = {
    stroke: null,
    extraStrokes: [],
    previewGeometry: null,
    lassoPath: null,
    selectionRect: null,
    selection: null,
    eraserCursor: null,
    snapIndicator: null,
    constructionPoints: null,
    constructionHoverPoint: null,
    constructionPreviewElements: null,
    ruler: null,
    setSquare: null,
    protractor: null,
    compass: null,
    compassStyle: { color: '#f8fafc', width: 3, dashed: false },
    laser: null,
  };

  public readonly imageCache = new ImageBitmapCache();
  public deferPdfTierRequests = false;
  private assetLoader: AssetLoaderFn | null = null;
  private onFlushCamera: ((camera: Camera) => void) | null = null;
  private onFlushElements: ((elements: BoardElement[]) => void) | null = null;
  private onAssetLoaded: (() => void) | null = null;

  constructor(camera: Camera, background: BackgroundConfig, spaceMode: BoardSpaceMode) {
    this.camera = camera;
    this.background = background;
    this.spaceMode = spaceMode;
    const rawDpr =
      typeof window !== 'undefined'
        ? Math.max(2, Math.min(window.devicePixelRatio || 1, 3))
        : 2;
    this.dprX = rawDpr;
    this.dprY = rawDpr;
  }

  public getTargetFps(): TargetFps {
    return this.targetFps;
  }

  public setTargetFps(fps: TargetFps): void {
    setGlobalTargetFps(fps);
    if (this.targetFps === fps) return;
    this.targetFps = fps;
    this.lastRenderTime = 0;
    if (this.bgCanvas) {
      this.resize(this.camera.viewportWidth, this.camera.viewportHeight);
    }
  }

  private getMaxDprForFps(): number {
    if (this.targetFps === 60) return 2.5;
    return 3;
  }

  public setAssetLoader(loader: AssetLoaderFn): void {
    this.assetLoader = loader;
  }

  public setOnFlushCamera(cb: (camera: Camera) => void): void {
    this.onFlushCamera = cb;
  }

  public setOnFlushElements(cb: (elements: BoardElement[]) => void): void {
    this.onFlushElements = cb;
  }

  public setOnAssetLoaded(cb: () => void): void {
    this.onAssetLoaded = cb;
  }

  public requestAsset = (assetId: string, filterMode: ImageFilterMode): void => {
    this.handleRequestAsset(assetId, filterMode);
  };

  public requestPdfElement = (el: ImageElement, tierMaxPx: number): void => {
    this.handleRequestPdfElement(el, tierMaxPx);
  };

  public mount(
    bgCanvas: HTMLCanvasElement,
    committedCanvas: HTMLCanvasElement,
    activeCanvas: HTMLCanvasElement,
    extraLayers?: ExtraEngineLayers
  ): void {
    this.bgCanvas = bgCanvas;
    this.underlayCanvas = extraLayers?.underlayCanvas ?? null;
    this.committedHighlightCanvas = extraLayers?.committedHighlightCanvas ?? null;
    this.activeHighlightCanvas = extraLayers?.activeHighlightCanvas ?? null;
    this.committedCanvas = committedCanvas;
    this.activeCanvas = activeCanvas;

    this.bgCtx = bgCanvas.getContext('2d', { alpha: false });
    this.underlayCtx = this.underlayCanvas ? this.underlayCanvas.getContext('2d') : null;
    this.committedHighlightCtx = this.committedHighlightCanvas
      ? this.committedHighlightCanvas.getContext('2d')
      : null;
    this.activeHighlightCtx = this.activeHighlightCanvas
      ? this.activeHighlightCanvas.getContext('2d')
      : null;
    this.committedCtx = committedCanvas.getContext('2d');
    this.activeCtx =
      activeCanvas.getContext('2d', { desynchronized: true }) ?? activeCanvas.getContext('2d');
    this.activeHighlightHadContent = false;

    this.resize(this.camera.viewportWidth, this.camera.viewportHeight);
    this.invalidateAll();
  }

  public unmount(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.laserLoopHandle !== null) {
      this.laserLoopHandle.cancel();
      this.laserLoopHandle = null;
    }
    this.imageCache.clear();
    this.bgCanvas = null;
    this.underlayCanvas = null;
    this.committedHighlightCanvas = null;
    this.activeHighlightCanvas = null;
    this.committedCanvas = null;
    this.activeCanvas = null;
    this.bgCtx = null;
    this.underlayCtx = null;
    this.committedHighlightCtx = null;
    this.activeHighlightCtx = null;
    this.committedCtx = null;
    this.activeCtx = null;
    this.activeHighlightHadContent = false;
  }

  public resize(
    width: number,
    height: number,
    devicePixelWidth?: number,
    devicePixelHeight?: number
  ): void {
    const maxDpr = this.getMaxDprForFps();
    const nativeDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    // Supersample at >= 2.0x DPR even on 1x/1.25x screens (within GPU backing limits) for maximum stroke sharpness
    const targetDpr = Math.min(maxDpr, Math.max(2, nativeDpr));
    this.camera.setViewport(width, height);
    const safeW = Math.max(1, this.camera.viewportWidth);
    const safeH = Math.max(1, this.camera.viewportHeight);
    const maxSideDpr = Math.min(4096 / safeW, 4096 / safeH);
    const effectiveMaxDpr = Math.max(1, Math.min(maxDpr, maxSideDpr));
    const maxPixelW = Math.round(safeW * effectiveMaxDpr);
    const maxPixelH = Math.round(safeH * effectiveMaxDpr);
    const desiredPixelW = Math.round(safeW * targetDpr);
    const desiredPixelH = Math.round(safeH * targetDpr);
    const pixelW = Math.max(1, Math.min(maxPixelW, Math.max(desiredPixelW, Math.round(devicePixelWidth ?? 0))));
    const pixelH = Math.max(1, Math.min(maxPixelH, Math.max(desiredPixelH, Math.round(devicePixelHeight ?? 0))));

    this.dprX = pixelW / safeW;
    this.dprY = pixelH / safeH;

    for (const c of [
      this.bgCanvas,
      this.underlayCanvas,
      this.committedHighlightCanvas,
      this.activeHighlightCanvas,
      this.committedCanvas,
      this.activeCanvas,
    ]) {
      if (!c) continue;
      if (c.width !== pixelW) c.width = pixelW;
      if (c.height !== pixelH) c.height = pixelH;
    }
    this.activeDirtyTracker.prevRect = null;
    this.activeDirtyTracker.prevStrokeOnly = false;
    this.activeHighlightHadContent = false;
    this.invalidateAll();
  }

  public setElements(elements: BoardElement[]): void {
    this.elements = elements;
    this.invalidateCommitted();
  }

  /**
   * Incrementally updates elements and re-renders ONLY `dirtyWorldBox` on the committed canvas
   * when no full redraw is pending (keeps erasing smooth at 120Hz with complex boards/PDFs).
   */
  public updateElementsRegion(
    elements: BoardElement[],
    dirtyWorldBox: BBox | null,
    flushOverlayList = false
  ): void {
    this.elements = elements;
    if (!this.committedDirty && this.committedCtx && dirtyWorldBox) {
      const hasLayeredCommitted = Boolean(this.underlayCtx && this.committedHighlightCtx);
      if (hasLayeredCommitted) {
        renderCommittedRegion(
          this.underlayCtx!,
          this.camera,
          this.elements,
          this.background,
          this.imageCache,
          this.handleRequestAsset,
          dirtyWorldBox,
          this.dprX,
          this.dprY,
          this.handleRequestPdfElement,
          'underlay'
        );
        renderCommittedRegion(
          this.committedHighlightCtx!,
          this.camera,
          this.elements,
          this.background,
          this.imageCache,
          this.handleRequestAsset,
          dirtyWorldBox,
          this.dprX,
          this.dprY,
          this.handleRequestPdfElement,
          'highlighter'
        );
      }
      renderCommittedRegion(
        this.committedCtx,
        this.camera,
        this.elements,
        this.background,
        this.imageCache,
        this.handleRequestAsset,
        dirtyWorldBox,
        this.dprX,
        this.dprY,
        this.handleRequestPdfElement,
        hasLayeredCommitted ? 'foreground' : 'all'
      );
      if (flushOverlayList) {
        this.onFlushElements?.(this.elements);
      }
    } else {
      this.invalidateCommitted();
    }
  }

  /**
   * Appends a single new element and stamps it directly onto the committed canvas in O(1)
   * when no full committed redraw is pending. Keeps writing at 120Hz+ with 1000+ strokes.
   */
  public appendCommittedElement(el: BoardElement): BoardElement[] {
    const next = [...this.elements, el];
    this.elements = next;
    if (!this.committedDirty && this.committedCtx) {
      const hasLayeredCommitted = Boolean(this.underlayCtx && this.committedHighlightCtx);
      const band = getElementRenderBand(el);
      const targetCtx =
        hasLayeredCommitted && band === 'underlay'
          ? this.underlayCtx!
          : hasLayeredCommitted && band === 'highlighter'
            ? this.committedHighlightCtx!
            : this.committedCtx;
      renderSingleCommittedElement(
        targetCtx,
        this.camera,
        el,
        this.background,
        this.imageCache,
        this.handleRequestAsset,
        this.dprX,
        this.dprY,
        this.handleRequestPdfElement
      );
      if (el.type === 'latex' || el.type === 'variation-table') {
        this.onFlushElements?.(this.elements);
      }
    } else {
      this.invalidateCommitted();
    }
    return next;
  }

  public setBackground(background: BackgroundConfig, spaceMode: BoardSpaceMode): void {
    this.background = background;
    this.spaceMode = spaceMode;
    this.invalidateBackground();
    this.invalidateCommitted();
    this.invalidateActive();
  }

  public invalidateBackground(): void {
    this.bgDirty = true;
    this.scheduleRender();
  }

  public invalidateCommitted(): void {
    this.committedDirty = true;
    this.scheduleRender();
  }

  public invalidateActive(): void {
    this.activeDirty = true;
    this.scheduleRender();
  }

  /**
   * Flushes the active overlay canvas synchronously inside high-frequency input handlers
   * when background and committed layers are already clean, eliminating the extra rAF frame lag.
   */
  private flushActiveHighlightCanvas(): void {
    if (!this.activeHighlightCtx) return;
    const hasHl = hasActiveHighlighterOverlayContent(this.activeOverlay);
    if (!hasHl && !this.activeHighlightHadContent) return;
    renderActiveLayer(
      this.activeHighlightCtx,
      this.camera,
      this.activeOverlay,
      this.dprX,
      this.dprY,
      this.background.showA4Guides,
      undefined,
      true,
      'highlighter-only'
    );
    this.activeHighlightHadContent = hasHl;
  }

  public invalidateActiveImmediate(): void {
    this.activeDirty = true;
    const cam = this.camera;
    const cameraChanged =
      cam.x !== this.lastFlushedCam.x ||
      cam.y !== this.lastFlushedCam.y ||
      cam.zoom !== this.lastFlushedCam.zoom ||
      cam.viewportWidth !== this.lastFlushedCam.w ||
      cam.viewportHeight !== this.lastFlushedCam.h;
    if (this.activeCtx && !this.bgDirty && !this.committedDirty && !cameraChanged) {
      this.flushActiveHighlightCanvas();
      renderActiveLayer(
        this.activeCtx,
        cam,
        this.activeOverlay,
        this.dprX,
        this.dprY,
        this.background.showA4Guides,
        this.activeDirtyTracker,
        false,
        this.activeHighlightCtx ? 'non-highlighter' : 'all'
      );
      this.activeDirty = false;
      return;
    }
    this.scheduleRender();
  }

  public invalidateAll(): void {
    this.bgDirty = true;
    this.committedDirty = true;
    this.activeDirty = true;
    this.scheduleRender();
  }

  private scheduleRender(): void {
    if (this.rafId !== null) return;
    const tick = (now: number) => {
      if (this.targetFps < 120 && this.lastRenderTime > 0) {
        // Use 85% interval threshold so normal OS vsync jitter never skips a frame to half FPS
        const minInterval = (1000 / this.targetFps) * 0.85;
        if (now - this.lastRenderTime < minInterval) {
          this.rafId = requestAnimationFrame(tick);
          return;
        }
      }
      this.rafId = null;
      this.lastRenderTime = now;
      this.flush();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public flush(): void {
    const cam = this.camera;
    const cameraChanged =
      cam.x !== this.lastFlushedCam.x ||
      cam.y !== this.lastFlushedCam.y ||
      cam.zoom !== this.lastFlushedCam.zoom ||
      cam.viewportWidth !== this.lastFlushedCam.w ||
      cam.viewportHeight !== this.lastFlushedCam.h;

    if (this.bgDirty && this.bgCtx) {
      renderBackgroundLayer(
        this.bgCtx,
        this.camera,
        this.background,
        this.spaceMode,
        this.dprX,
        this.dprY
      );
      this.bgDirty = false;
    }

    if (this.committedDirty && this.committedCtx) {
      const hasLayeredCommitted = Boolean(this.underlayCtx && this.committedHighlightCtx);
      if (hasLayeredCommitted) {
        renderCommittedLayer(
          this.underlayCtx!,
          this.camera,
          this.elements,
          this.background,
          this.imageCache,
          this.handleRequestAsset,
          this.dprX,
          this.dprY,
          this.handleRequestPdfElement,
          'underlay'
        );
        renderCommittedLayer(
          this.committedHighlightCtx!,
          this.camera,
          this.elements,
          this.background,
          this.imageCache,
          this.handleRequestAsset,
          this.dprX,
          this.dprY,
          this.handleRequestPdfElement,
          'highlighter'
        );
      }
      renderCommittedLayer(
        this.committedCtx,
        this.camera,
        this.elements,
        this.background,
        this.imageCache,
        this.handleRequestAsset,
        this.dprX,
        this.dprY,
        this.handleRequestPdfElement,
        hasLayeredCommitted ? 'foreground' : 'all'
      );
      this.committedDirty = false;
      this.onFlushElements?.(this.elements);
    }

    if (this.activeDirty && this.activeCtx) {
      this.flushActiveHighlightCanvas();
      renderActiveLayer(
        this.activeCtx,
        this.camera,
        this.activeOverlay,
        this.dprX,
        this.dprY,
        this.background.showA4Guides,
        this.activeDirtyTracker,
        cameraChanged,
        this.activeHighlightCtx ? 'non-highlighter' : 'all'
      );
      this.activeDirty = false;
    }

    if (cameraChanged) {
      this.lastFlushedCam.x = cam.x;
      this.lastFlushedCam.y = cam.y;
      this.lastFlushedCam.zoom = cam.zoom;
      this.lastFlushedCam.w = cam.viewportWidth;
      this.lastFlushedCam.h = cam.viewportHeight;
      this.onFlushCamera?.(this.camera);
    }
  }

  public startLaserLoop(): void {
    if (this.laserLoopHandle !== null) return;
    this.laserLoopHandle = startPacedRafLoop(() => {
      const laser = this.activeOverlay.laser;
      if (!laser || !laser.prune()) {
        this.laserLoopHandle = null;
        this.invalidateActive();
        return false;
      }
      this.invalidateActive();
      return true;
    });
  }

  private handleRequestAsset = (assetId: string, filterMode: ImageFilterMode): void => {
    const cacheKey = getFilteredAssetCacheKey(assetId, filterMode);
    if (this.imageCache.get(cacheKey) || this.imageCache.isLoading(cacheKey) || !this.assetLoader) {
      return;
    }
    this.imageCache.markLoading(cacheKey);
    void this.assetLoader(assetId).then(async (blob) => {
      if (!blob) return;
      try {
        const processed = await createFilteredImageBitmap(blob, filterMode);
        this.imageCache.set(cacheKey, processed);
        this.invalidateCommitted();
        this.onAssetLoaded?.();
      } catch {
        // Ignore broken asset
      }
    });
  };

  private handleRequestPdfElement = (el: ImageElement, tierMaxPx: number): void => {
    if (this.deferPdfTierRequests) return;
    const pdfSource = el.pdfSource;
    if (!pdfSource || !this.assetLoader) return;
    const tierKey = getPdfElementTierCacheKey(pdfSource, el.filterMode, tierMaxPx);
    if (this.imageCache.get(tierKey) || this.imageCache.isLoading(tierKey)) {
      return;
    }
    this.imageCache.markLoading(tierKey);
    void (async () => {
      try {
        const blob = await this.assetLoader!(pdfSource.pdfAssetId);
        if (!blob) return;
        const { renderPdfSourceToBitmap } = await import('../../tools/pdf-snipper/pdfLoader');
        const bmp = await renderPdfSourceToBitmap(blob, pdfSource, tierMaxPx, el.filterMode);
        if (!bmp) return;
        this.imageCache.set(tierKey, bmp);
        this.invalidateCommitted();
        this.onAssetLoaded?.();
      } catch {
        // Ignore broken PDF asset
      }
    })();
  };
}
