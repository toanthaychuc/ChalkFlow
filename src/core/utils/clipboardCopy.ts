import type { BackgroundConfig, BoardElement, ElementId } from '../../types/scene';
import { renderBoardRegionToCanvas } from '../../tools/exporter/ExportRenderer';
import { cloneElementsForDuplicate, getSelectionBBox } from '../selection/LassoEngine';

let internalCopiedElements: BoardElement[] = [];
let lastCopiedPngSize: number | null = null;

export function getInternalCopiedElements(): BoardElement[] {
  return internalCopiedElements;
}

export function matchesLastCopiedPngSize(size: number): boolean {
  return lastCopiedPngSize !== null && size === lastCopiedPngSize && internalCopiedElements.length > 0;
}

export function buildPastedClonesAtCenter(
  targetCenter: { x: number; y: number },
  maxZ: number
): BoardElement[] {
  if (internalCopiedElements.length === 0) return [];
  const bbox = getSelectionBBox(
    internalCopiedElements,
    new Set(internalCopiedElements.map((e) => e.id))
  );
  if (!bbox) return [];
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const dx = targetCenter.x - cx;
  const dy = targetCenter.y - cy;

  const clones = cloneElementsForDuplicate(internalCopiedElements, maxZ, 0);
  // Shift clones so group center lands at targetCenter
  return clones.map((el) => {
    const shifted = shiftElement(el, dx, dy);
    return shifted;
  });
}

function shiftElement(el: BoardElement, dx: number, dy: number): BoardElement {
  const bbox = {
    minX: el.bbox.minX + dx,
    minY: el.bbox.minY + dy,
    maxX: el.bbox.maxX + dx,
    maxY: el.bbox.maxY + dy,
  };
  switch (el.type) {
    case 'stroke':
      return {
        ...el,
        points: el.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
        bbox,
      };
    case 'geometry':
      return {
        ...el,
        vertices: el.vertices.map((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
        bbox,
      };
    case 'image':
    case 'latex':
    case 'variation-table':
    case 'function-graph':
    case 'curtain':
    case 'frame':
      return { ...el, x: el.x + dx, y: el.y + dy, bbox };
  }
}

export async function copyCanvasToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return false;
  return writePngBlobToClipboard(blob);
}

export async function writePngBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function copySelectionToClipboard(params: {
  elements: BoardElement[];
  selectedIds: Set<ElementId>;
  background: BackgroundConfig;
  loadAssetBlob: (assetId: string) => Promise<Blob | null>;
}): Promise<{ copiedCount: number; copiedImage: boolean; copiedLatexText: boolean }> {
  const { elements, selectedIds, background, loadAssetBlob } = params;
  const selected = elements.filter((el) => selectedIds.has(el.id));
  if (selected.length === 0) {
    return { copiedCount: 0, copiedImage: false, copiedLatexText: false };
  }

  internalCopiedElements = selected.map((el) => structuredClone(el));
  lastCopiedPngSize = null;

  // If single LaTeX element, copy its LaTeX source text too if image clipboard isn't used
  if (selected.length === 1 && selected[0].type === 'latex') {
    const ok = await copyTextToClipboard(selected[0].content);
    return { copiedCount: 1, copiedImage: false, copiedLatexText: ok };
  }

  const bbox = getSelectionBBox(elements, selectedIds);
  if (!bbox) {
    return { copiedCount: selected.length, copiedImage: false, copiedLatexText: false };
  }

  const pad = 16;
  const region = {
    minX: bbox.minX - pad,
    minY: bbox.minY - pad,
    maxX: bbox.maxX + pad,
    maxY: bbox.maxY + pad,
  };
  const canvas = await renderBoardRegionToCanvas({
    elements: selected,
    background,
    region,
    scale: 2,
    printLightMode: false,
    loadAssetBlob,
  });

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    return { copiedCount: selected.length, copiedImage: false, copiedLatexText: false };
  }
  const copiedImage = await writePngBlobToClipboard(blob);
  if (copiedImage) {
    lastCopiedPngSize = blob.size;
  }
  return { copiedCount: selected.length, copiedImage, copiedLatexText: false };
}
