import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ImageFilterMode, PdfSourceRef } from '../../types/scene';
import { applyImageFilterToPixels } from '../image-processor/ImageFilterEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfDocumentProxy = pdfjsLib.PDFDocumentProxy;

const pdfProxyCache = new Map<string, Promise<PdfDocumentProxy>>();

export function getCachedPdfDocument(
  pdfAssetId: string,
  blob: Blob
): Promise<PdfDocumentProxy> {
  const existing = pdfProxyCache.get(pdfAssetId);
  if (existing) return existing;

  const task = loadPdfFromBlob(blob).catch((err) => {
    pdfProxyCache.delete(pdfAssetId);
    throw err;
  });
  // Bound cache size cleanly so memory stays tidy across many notebooks
  if (pdfProxyCache.size >= 12) {
    const oldestKey = pdfProxyCache.keys().next().value;
    if (oldestKey) pdfProxyCache.delete(oldestKey);
  }
  pdfProxyCache.set(pdfAssetId, task);
  return task;
}

export async function loadPdfFromBlob(blob: Blob): Promise<PdfDocumentProxy> {
  const buffer = await blob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  return loadingTask.promise;
}

export async function loadPdfFromFile(file: File): Promise<PdfDocumentProxy> {
  return loadPdfFromBlob(file);
}

export async function getPdfPageBaseSize(
  pdf: PdfDocumentProxy,
  pageNumber: number
): Promise<{ width: number; height: number }> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  return { width: viewport.width, height: viewport.height };
}

export async function renderPdfPageToCanvas(
  pdf: PdfDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  cssScale: number,
  isCancelled?: () => boolean
): Promise<{ width: number; height: number; baseWidth: number; baseHeight: number }> {
  const page = await pdf.getPage(pageNumber);
  if (isCancelled?.()) {
    const bv = page.getViewport({ scale: 1 });
    return { width: 1, height: 1, baseWidth: bv.width, baseHeight: bv.height };
  }

  const baseViewport = page.getViewport({ scale: 1 });
  const cssViewport = page.getViewport({ scale: cssScale });
  const rawDpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
  const maxDim = Math.max(baseViewport.width, baseViewport.height, 1);
  const renderScale = Math.min(3.2, 3200 / maxDim, Math.max(2.2, cssScale * Math.max(2, rawDpr)));
  const renderViewport = page.getViewport({ scale: renderScale });
  const cssW = Math.max(1, Math.floor(cssViewport.width));
  const cssH = Math.max(1, Math.floor(cssViewport.height));
  const targetW = Math.max(1, Math.floor(renderViewport.width));
  const targetH = Math.max(1, Math.floor(renderViewport.height));

  // Render on an offscreen buffer first so the visible canvas never flashes blank while resizing/repainting
  const buffer = document.createElement('canvas');
  buffer.width = targetW;
  buffer.height = targetH;
  const bufCtx = buffer.getContext('2d');
  if (!bufCtx) {
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    return {
      width: cssW,
      height: cssH,
      baseWidth: baseViewport.width,
      baseHeight: baseViewport.height,
    };
  }

  bufCtx.fillStyle = '#ffffff';
  bufCtx.fillRect(0, 0, targetW, targetH);

  const task = page.render({
    canvas: buffer,
    canvasContext: bufCtx,
    viewport: renderViewport,
  });
  await task.promise;
  if (isCancelled?.()) {
    return {
      width: cssW,
      height: cssH,
      baseWidth: baseViewport.width,
      baseHeight: baseViewport.height,
    };
  }

  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const dstCtx = canvas.getContext('2d');
  if (dstCtx) {
    dstCtx.drawImage(buffer, 0, 0);
  }

  return {
    width: cssW,
    height: cssH,
    baseWidth: baseViewport.width,
    baseHeight: baseViewport.height,
  };
}

/**
 * Applies a subtle 3x3 document-text unsharp filter so cropped PDF glyphs remain crisp when downscaled.
 */
function sharpenCrispTextCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, k = 0.22): void {
  if (w < 4 || h < 4 || typeof ImageData === 'undefined') return;
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  const centerWeight = 1 + 4 * k;
  const rowStride = w * 4;

  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * rowStride;
    for (let x = 1; x < w - 1; x++) {
      const idx = rowOff + x * 4;
      for (let c = 0; c < 3; c++) {
        const val =
          centerWeight * src[idx + c] -
          k * (src[idx - 4 + c] + src[idx + 4 + c] + src[idx - rowStride + c] + src[idx + rowStride + c]);
        dst[idx + c] = val <= 0 ? 0 : val >= 255 ? 255 : Math.round(val);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Crops an ultra-crisp max-DPI region directly from a PDF page (up to 6.5x scale / 4096px)
 * with subtle document sharpening into a PNG Blob.
 */
export async function snipPdfPageRegion(
  pdf: PdfDocumentProxy,
  pageNumber: number,
  normRect: { x: number; y: number; w: number; h: number }
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const cropBaseW = Math.max(12, normRect.w * baseViewport.width);
  const cropBaseH = Math.max(12, normRect.h * baseViewport.height);
  const targetScale = Math.max(3.2, Math.min(6.5, 4096 / Math.max(cropBaseW, cropBaseH)));
  const viewport = page.getViewport({ scale: targetScale });

  const sx = Math.max(0, Math.floor(normRect.x * viewport.width));
  const sy = Math.max(0, Math.floor(normRect.y * viewport.height));
  const sw = Math.max(16, Math.min(Math.ceil(viewport.width) - sx, Math.floor(normRect.w * viewport.width)));
  const sh = Math.max(16, Math.min(Math.ceil(viewport.height) - sy, Math.floor(normRect.h * viewport.height)));

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = sw;
  cropCanvas.height = sh;
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!cropCtx) return null;

  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.fillStyle = '#ffffff';
  cropCtx.fillRect(0, 0, sw, sh);

  await page.render({
    canvas: cropCanvas,
    canvasContext: cropCtx,
    viewport,
    transform: [1, 0, 0, 1, -sx, -sy],
  }).promise;

  sharpenCrispTextCanvas(cropCtx, sw, sh, 0.22);

  const blob = await new Promise<Blob | null>((resolve) =>
    cropCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, width: sw, height: sh };
}

/**
 * Renders an entire PDF page cleanly at max crisp DPI into a PNG Blob for direct A4 sheet overlay.
 */
export async function renderPdfPageToBlob(
  pdf: PdfDocumentProxy,
  pageNumber: number,
  scale = 4.0
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const maxBaseDim = Math.max(1, baseViewport.width, baseViewport.height);
  const effectiveScale = Math.min(scale, 4096 / maxBaseDim);
  const viewport = page.getViewport({ scale: effectiveScale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, width: canvas.width, height: canvas.height };
}

/**
 * Renders a PDF page (or normalized crop region) directly from the original vector PDF binary
 * at the requested resolution tier and optional color filter.
 */
export async function renderPdfSourceToCanvas(
  pdfBlob: Blob,
  pdfSource: PdfSourceRef,
  targetMaxPx: number,
  filterMode: ImageFilterMode
): Promise<HTMLCanvasElement | null> {
  if (typeof document === 'undefined') return null;
  const pdf = await getCachedPdfDocument(pdfSource.pdfAssetId, pdfBlob);
  const pageNum = Math.max(1, Math.min(pdf.numPages, pdfSource.pageNumber));
  const page = await pdf.getPage(pageNum);
  const baseViewport = page.getViewport({ scale: 1 });
  const crop = pdfSource.cropNorm ?? { x: 0, y: 0, w: 1, h: 1 };
  const baseCropW = Math.max(8, crop.w * baseViewport.width);
  const baseCropH = Math.max(8, crop.h * baseViewport.height);
  const maxCropDim = Math.max(baseCropW, baseCropH);

  const clampedMaxPx = Math.max(64, Math.min(6144, targetMaxPx));
  const scale = Math.max(1, clampedMaxPx / maxCropDim);
  const viewport = page.getViewport({ scale });

  const sx = Math.max(0, Math.floor(crop.x * viewport.width));
  const sy = Math.max(0, Math.floor(crop.y * viewport.height));
  const sw = Math.max(
    1,
    Math.min(Math.ceil(viewport.width) - sx, Math.floor(crop.w * viewport.width))
  );
  const sh = Math.max(
    1,
    Math.min(Math.ceil(viewport.height) - sy, Math.floor(crop.h * viewport.height))
  );

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: filterMode !== 'original' });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sw, sh);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: pdfSource.cropNorm ? [1, 0, 0, 1, -sx, -sy] : undefined,
  }).promise;

  if (filterMode !== 'original') {
    const imgData = ctx.getImageData(0, 0, sw, sh);
    applyImageFilterToPixels(imgData.data, filterMode);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

export async function renderPdfSourceToBitmap(
  pdfBlob: Blob,
  pdfSource: PdfSourceRef,
  targetMaxPx: number,
  filterMode: ImageFilterMode
): Promise<ImageBitmap | HTMLCanvasElement | null> {
  const canvas = await renderPdfSourceToCanvas(pdfBlob, pdfSource, targetMaxPx, filterMode);
  if (!canvas) return null;
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(canvas);
    } catch {
      return canvas;
    }
  }
  return canvas;
}

export async function renderPdfSourceToBlob(
  pdfBlob: Blob,
  pdfSource: PdfSourceRef,
  targetMaxPx: number,
  filterMode: ImageFilterMode,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.91
): Promise<Blob | null> {
  const canvas = await renderPdfSourceToCanvas(pdfBlob, pdfSource, targetMaxPx, filterMode);
  if (!canvas) return null;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), mimeType, mimeType === 'image/jpeg' ? quality : undefined)
  );
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}
