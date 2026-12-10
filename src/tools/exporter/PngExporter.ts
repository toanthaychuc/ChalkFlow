import type { BBox } from '../../types/scene';
import type { BoardRecord } from '../../types/storage';
import type { Camera } from '../../core/viewport/Camera';
import { mergeBBoxes } from '../../core/utils/bbox';
import { loadAssetBlob } from '../../storage/db/boardRepository';
import { renderBoardRegionToCanvas } from './ExportRenderer';

export type PngQualityScale = 4 | 6 | 8;

export function computePngExportScale(
  regionWidth: number,
  regionHeight: number,
  requestedScale: PngQualityScale = 6,
  maxDimensionPx = 15000,
  maxAreaPx = 140_000_000
): number {
  const safeW = Math.max(1, regionWidth);
  const safeH = Math.max(1, regionHeight);
  const byDim = maxDimensionPx / Math.max(safeW, safeH);
  const byArea = Math.sqrt(maxAreaPx / (safeW * safeH));
  return Math.max(1, Math.min(requestedScale, byDim, byArea));
}

export async function exportBoardAsPng(
  board: BoardRecord,
  camera: Camera,
  options: {
    scope: 'viewport' | 'full';
    printLightMode: boolean;
    qualityScale?: PngQualityScale;
  }
): Promise<Blob> {
  let region: BBox;
  if (options.scope === 'viewport') {
    region = camera.getVisibleWorldBBox(0);
  } else if (board.elements.length > 0) {
    const b = mergeBBoxes(board.elements.map((e) => e.bbox));
    region = {
      minX: b.minX - 36,
      minY: b.minY - 36,
      maxX: b.maxX + 36,
      maxY: b.maxY + 36,
    };
  } else {
    region = camera.getVisibleWorldBBox(0);
  }

  const w = Math.max(1, region.maxX - region.minX);
  const h = Math.max(1, region.maxY - region.minY);
  let scale = computePngExportScale(w, h, options.qualityScale ?? 6);

  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = await renderBoardRegionToCanvas({
      elements: board.elements,
      background: board.background,
      region,
      scale,
      printLightMode: options.printLightMode,
      loadAssetBlob,
    });

    if (canvas.width > 0 && canvas.height > 0) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob) return blob;
    }

    // Gracefully step down if a mobile browser (e.g. iPad Safari) hits a lower canvas memory cap
    scale = Math.max(1, scale * 0.72);
  }

  throw new Error('Không thể xuất ảnh PNG');
}
