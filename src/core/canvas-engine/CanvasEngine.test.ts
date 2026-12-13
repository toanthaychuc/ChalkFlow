import { afterEach, describe, expect, it, vi } from 'vitest';
import { Camera } from '../viewport/Camera';
import { CanvasEngine } from './CanvasEngine';

describe('CanvasEngine target FPS pacing', () => {
  const originalRaf = globalThis.requestAnimationFrame;
  const originalCancel = globalThis.cancelAnimationFrame;

  afterEach(() => {
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCancel;
  });

  function createEngineWithFakeRaf() {
    let nextId = 1;
    const queue = new Map<number, FrameRequestCallback>();
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
      const id = nextId++;
      queue.set(id, cb);
      return id;
    };
    globalThis.cancelAnimationFrame = (id: number) => {
      queue.delete(id);
    };

    const cam = new Camera({ x: 0, y: 0, zoom: 1 }, 800, 600, 'a4-vertical');
    const engine = new CanvasEngine(
      cam,
      {
        preset: 'whiteboard',
        color: '#ffffff',
        gridType: 'ruled',
        gridSpacing: 32,
        gridOpacity: 0.2,
        showA4Guides: true,
      },
      'a4-vertical'
    );

    const stepFrame = (nowMs: number) => {
      const batch = Array.from(queue.entries());
      queue.clear();
      for (const [, cb] of batch) {
        cb(nowMs);
      }
    };

    return { engine, stepFrame, pendingCount: () => queue.size };
  }

  it('defaults to 120 FPS and flushes every 8.33ms tick without throttling', () => {
    const { engine, stepFrame } = createEngineWithFakeRaf();
    expect(engine.getTargetFps()).toBe(120);
    const flushSpy = vi.spyOn(engine, 'flush');

    engine.invalidateActive();
    stepFrame(100);
    engine.invalidateActive();
    stepFrame(108.33);
    engine.invalidateActive();
    stepFrame(116.66);

    expect(flushSpy).toHaveBeenCalledTimes(3);
  });

  it('paces 60 FPS and 90 FPS modes without dropping pending frames', () => {
    const { engine, stepFrame, pendingCount } = createEngineWithFakeRaf();
    const flushSpy = vi.spyOn(engine, 'flush');

    engine.setTargetFps(60);
    engine.invalidateActive();
    stepFrame(100);
    expect(flushSpy).toHaveBeenCalledTimes(1);

    // 8.33ms later on a 120Hz display -> deferred cleanly for 60 FPS battery saving
    engine.invalidateActive();
    stepFrame(108.33);
    expect(flushSpy).toHaveBeenCalledTimes(1);
    expect(pendingCount()).toBe(1);

    // Next 120Hz tick at +16.66ms -> pending frame flushes cleanly
    stepFrame(116.66);
    expect(flushSpy).toHaveBeenCalledTimes(2);

    // Switch to 90 FPS (~11.1ms cadence)
    engine.setTargetFps(90);
    engine.invalidateActive();
    stepFrame(200);
    expect(flushSpy).toHaveBeenCalledTimes(3);

    engine.invalidateActive();
    stepFrame(206);
    expect(flushSpy).toHaveBeenCalledTimes(3);
    stepFrame(211.5);
    expect(flushSpy).toHaveBeenCalledTimes(4);
  });

  it('requests desynchronized low-latency active canvas context and flushes synchronously when layers are clean', () => {
    const { engine, stepFrame, pendingCount } = createEngineWithFakeRaf();
    const calls: Array<{ opts?: CanvasRenderingContext2DSettings }> = [];
    const clearRect = vi.fn();
    const noop = vi.fn();
    const fakeCtx = new Proxy(
      { clearRect, measureText: vi.fn(() => ({ width: 20 })) } as Record<string, unknown>,
      {
        get(target, prop) {
          if (prop in target) return target[prop as string];
          return noop;
        },
      }
    ) as unknown as CanvasRenderingContext2D;

    const makeCanvas = (recordOpts = false) =>
      ({
        width: 800,
        height: 600,
        getContext: (_type: string, opts?: CanvasRenderingContext2DSettings) => {
          if (recordOpts) calls.push({ opts });
          return fakeCtx;
        },
      }) as unknown as HTMLCanvasElement;

    engine.mount(makeCanvas(), makeCanvas(), makeCanvas(true));
    expect(calls[0]?.opts?.desynchronized).toBe(true);

    // Clear initial bgDirty / committedDirty via the scheduled mount frame
    stepFrame(100);
    expect(pendingCount()).toBe(0);
    const clearCallsBefore = clearRect.mock.calls.length;

    // Immediate invalidation with active overlay content draws synchronously without scheduling rAF
    engine.activeOverlay.penHoverCursor = {
      x: 100,
      y: 100,
      color: '#be123c',
      radius: 4,
      active: false,
    };
    engine.invalidateActiveImmediate();
    expect(pendingCount()).toBe(0);
    expect(clearRect.mock.calls.length).toBeGreaterThan(clearCallsBefore);
  });

  it('requests higher zoom-tier vector PDF rasterization and reuses cached fallback without flashing blank', async () => {
    const { ImageBitmapCache, renderCommittedLayer } = await import('./ElementRenderer');
    const {
      getPdfElementCachePrefix,
      getPdfElementTierCacheKey,
      pickPdfRenderTier,
    } = await import('../../tools/pdf-snipper/pdfCacheKey');

    expect(pickPdfRenderTier(900)).toBe(1024);
    expect(pickPdfRenderTier(2200)).toBe(3072);
    expect(pickPdfRenderTier(5000)).toBe(6144);

    const cache = new ImageBitmapCache();
    const pdfSource = { pdfAssetId: 'ast_pdf_src', pageNumber: 2 };
    const lowKey = getPdfElementTierCacheKey(pdfSource, 'original', 1024);
    const fakeBitmap = { width: 1024, height: 1448 } as unknown as ImageBitmap;
    cache.set(lowKey, fakeBitmap);

    expect(
      cache.findBestPdfFallback(getPdfElementCachePrefix(pdfSource, 'original'))
    ).toBe(fakeBitmap);

    const drawImage = vi.fn();
    const noop = vi.fn();
    const ctx = new Proxy(
      { drawImage } as Record<string, unknown>,
      {
        get(target, prop) {
          if (prop in target) return target[prop as string];
          return noop;
        },
      }
    ) as unknown as CanvasRenderingContext2D;

    const requestedTiers: number[] = [];
    const cam = new Camera({ x: 0, y: 0, zoom: 3.0 }, 800, 600, 'a4-vertical');
    renderCommittedLayer(
      ctx,
      cam,
      [
        {
          id: 'pdf_img_1',
          type: 'image',
          zIndex: 1,
          assetId: '',
          pdfSource,
          x: 20,
          y: 20,
          width: 760,
          height: 1070,
          rotation: 0,
          filterMode: 'original',
          bbox: { minX: 20, minY: 20, maxX: 780, maxY: 1090 },
        },
      ],
      {
        preset: 'whiteboard',
        color: '#ffffff',
        gridType: 'ruled',
        gridSpacing: 32,
        gridOpacity: 0.2,
        showA4Guides: true,
      },
      cache,
      () => {},
      1,
      1,
      (_el, tier) => requestedTiers.push(tier)
    );

    // At 3x zoom, demands higher tier (4096) while still drawing cached 1024 fallback immediately
    expect(requestedTiers).toEqual([4096]);
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(drawImage.mock.calls[0][0]).toBe(fakeBitmap);
  });

  it('bounds cached PDF bitmaps via LRU eviction so GPU memory never grows unbounded', async () => {
    const { ImageBitmapCache } = await import('./ElementRenderer');
    const cache = new ImageBitmapCache();
    for (let i = 1; i <= 32; i++) {
      cache.set(`pdf::doc::p${i}::full::original::t2048`, { width: 100, height: 100 } as HTMLCanvasElement);
    }
    expect(cache.get('pdf::doc::p1::full::original::t2048')).toBeUndefined();
    expect(cache.get('pdf::doc::p4::full::original::t2048')).toBeUndefined();
    expect(cache.get('pdf::doc::p5::full::original::t2048')).toBeDefined();
    expect(cache.get('pdf::doc::p32::full::original::t2048')).toBeDefined();
  });

  it('resolves per-page paper style overrides while defaulting other pages to board background', async () => {
    const { resolvePageBackground } = await import('../../types/scene');
    const baseBg = {
      preset: 'whiteboard' as const,
      color: '#ffffff',
      gridType: 'ruled' as const,
      gridSpacing: 32,
      gridOpacity: 0.22,
      showA4Guides: true,
      pageOverrides: {
        1: { preset: 'greenboard' as const, color: '#16382c', gridType: 'square' as const },
      },
    };
    expect(resolvePageBackground(baseBg, 0)).toBe(baseBg);
    expect(resolvePageBackground(baseBg, 1)).toMatchObject({
      preset: 'greenboard',
      color: '#16382c',
      gridType: 'square',
      gridSpacing: 32,
    });
  });
});
