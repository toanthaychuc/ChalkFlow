import type { ImageFilterMode } from '../../types/scene';

export function getFilteredAssetCacheKey(assetId: string, mode: ImageFilterMode): string {
  return `${assetId}::${mode}`;
}

/**
 * Pure pixel buffer processor for exam problem images:
 * - 'original': unchanged
 * - 'transparent-white': removes white/off-white background pixels (luminance > 220 -> alpha 0)
 * - 'smart-invert': removes white background, converts dark text/lines into warm chalk ivory,
 *   and brightens colored diagrams for dark blackboards/greenboards.
 */
export function applyImageFilterToPixels(
  data: Uint8ClampedArray,
  mode: ImageFilterMode
): void {
  if (mode === 'original') return;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (mode === 'transparent-white') {
      if (lum > 236 && chroma < 34) {
        data[i + 3] = 0;
      } else if (lum > 212 && chroma < 34) {
        // Keep mid-tone glyph anti-aliasing solid while removing only near-white paper edges
        const factor = (236 - lum) / 24;
        data[i + 3] = Math.round(a * Math.max(0, Math.min(1, factor)));
      }
    } else if (mode === 'smart-invert') {
      if (lum > 220 && chroma < 36) {
        data[i + 3] = 0;
        continue;
      }
      if (lum > 185 && chroma < 36) {
        const factor = (220 - lum) / 35;
        data[i + 3] = Math.round(a * Math.max(0, Math.min(1, factor)));
      }

      if (chroma < 42) {
        // Neutral grayscale ink -> invert to crisp chalk ivory (#f4f4f2)
        const inv = 255 - lum;
        const boost = Math.min(248, Math.round(inv * 1.06 + 18));
        data[i] = boost;
        data[i + 1] = boost;
        data[i + 2] = Math.max(0, boost - 4);
      } else {
        // Colored strokes/diagrams -> preserve hue and lift brightness for dark board readability
        const lift = lum < 140 ? 1.45 : 1.15;
        data[i] = Math.min(255, Math.round(r * lift + 24));
        data[i + 1] = Math.min(255, Math.round(g * lift + 24));
        data[i + 2] = Math.min(255, Math.round(b * lift + 24));
      }
    }
  }
}

export async function createFilteredImageBitmap(
  blob: Blob,
  mode: ImageFilterMode
): Promise<ImageBitmap | HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  if (mode === 'original') return bitmap;

  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return bitmap;

  ctx.drawImage(bitmap, 0, 0);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  applyImageFilterToPixels(imgData.data, mode);
  ctx.putImageData(imgData, 0, 0);

  if (typeof bitmap.close === 'function') {
    bitmap.close();
  }
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(canvas);
  }
  return canvas;
}
