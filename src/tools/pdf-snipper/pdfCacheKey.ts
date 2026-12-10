import type { ImageFilterMode, PdfSourceRef } from '../../types/scene';

const PDF_RENDER_TIERS = [1024, 1536, 2048, 3072, 4096, 6144] as const;

export function pickPdfRenderTier(neededMaxPx: number): number {
  const target = Math.max(64, neededMaxPx);
  for (const tier of PDF_RENDER_TIERS) {
    if (target <= tier) return tier;
  }
  return PDF_RENDER_TIERS[PDF_RENDER_TIERS.length - 1];
}

export function getPdfElementCachePrefix(
  pdfSource: PdfSourceRef,
  mode: ImageFilterMode
): string {
  const cropKey = pdfSource.cropNorm
    ? `${pdfSource.cropNorm.x.toFixed(4)},${pdfSource.cropNorm.y.toFixed(4)},${pdfSource.cropNorm.w.toFixed(4)},${pdfSource.cropNorm.h.toFixed(4)}`
    : 'full';
  return `pdf::${pdfSource.pdfAssetId}::p${pdfSource.pageNumber}::${cropKey}::${mode}::t`;
}

export function getPdfElementTierCacheKey(
  pdfSource: PdfSourceRef,
  mode: ImageFilterMode,
  tierMaxPx: number
): string {
  return `${getPdfElementCachePrefix(pdfSource, mode)}${tierMaxPx}`;
}
