import { jsPDF } from 'jspdf';
import { PDFDocument, rgb, type PDFEmbeddedPage } from 'pdf-lib';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  resolvePageBackground,
  type BBox,
  type BoardElement,
} from '../../types/scene';
import type { BoardRecord } from '../../types/storage';
import { bboxesIntersect, mergeBBoxes } from '../../core/utils/bbox';
import { loadAssetBlob } from '../../storage/db/boardRepository';
import {
  isVectorMergeablePdfElement,
  renderBoardPageToVectorPdf,
} from './VectorPdfRenderer';

export interface PageSlice {
  yStart: number;
  yEnd: number;
}

/**
 * Smart PDF Pagination Algorithm:
 * Scans vertical density of element bounding boxes near each ideal A4 boundary
 * and shifts the cut to the nearest whitespace gap so formulas, graphs,
 * variation tables, and cropped images are never cut in half across pages.
 */
export function computeSmartPageBreaks(
  elements: BoardElement[],
  contentMinY: number,
  contentMaxY: number,
  pageHeight: number,
  searchUpRadius = 140
): PageSlice[] {
  if (contentMaxY <= contentMinY) {
    return [{ yStart: contentMinY, yEnd: contentMinY + pageHeight }];
  }

  const slices: PageSlice[] = [];
  let currentY = contentMinY;
  const maxSafeLoops = 200;

  for (let iter = 0; iter < maxSafeLoops && currentY < contentMaxY; iter++) {
    const idealCut = currentY + pageHeight;
    if (idealCut >= contentMaxY) {
      slices.push({ yStart: currentY, yEnd: Math.max(currentY + 100, contentMaxY) });
      break;
    }

    const searchMin = Math.max(currentY + pageHeight * 0.45, idealCut - searchUpRadius);
    const searchMax = Math.min(contentMaxY, idealCut + 20);

    let bestY = idealCut;
    let bestCost = Infinity;

    for (let candY = Math.floor(searchMax); candY >= Math.ceil(searchMin); candY -= 2) {
      let crossings = 0;
      for (const el of elements) {
        // Full-page A4 PDF sheets already align to exact page boundaries and shouldn't push page cuts upward
        if (el.type === 'image' && el.pdfSource && !el.pdfSource.cropNorm) continue;
        // Require a 2px safety margin around each foreground element bbox so borders/ascenders are never clipped
        if (el.bbox.minY - 2 < candY && el.bbox.maxY + 2 > candY) {
          crossings++;
        }
      }

      const distPenalty = Math.abs(idealCut - candY) * 0.002;
      const overflowPenalty = candY > idealCut ? 0.5 : 0;
      const cost = crossings * 100 + distPenalty + overflowPenalty;

      if (cost < bestCost) {
        bestCost = cost;
        bestY = candY;
        if (crossings === 0 && candY <= idealCut && idealCut - candY <= 6) {
          break;
        }
      }
    }

    if (bestY <= currentY + 20) {
      bestY = idealCut;
    }

    slices.push({ yStart: currentY, yEnd: bestY });
    currentY = bestY;
  }

  return slices;
}

export function resolveBoardPdfOrientation(board: BoardRecord): 'portrait' | 'landscape' {
  if (board.spaceMode === 'a4-vertical') {
    return 'portrait';
  }
  if (board.elements.length > 0) {
    const allBox = mergeBBoxes(board.elements.map((e) => e.bbox));
    const w = allBox.maxX - allBox.minX;
    const h = allBox.maxY - allBox.minY;
    if (w > h * 1.05) {
      return 'landscape';
    }
    return 'portrait';
  }
  if (typeof window !== 'undefined' && window.innerWidth > window.innerHeight) {
    return 'landscape';
  }
  return 'portrait';
}

export async function exportBoardToSmartPdf(
  board: BoardRecord,
  options: {
    orientation?: 'portrait' | 'landscape';
    printLightMode?: boolean;
    loadAssetBlob?: (assetId: string) => Promise<Blob | null>;
  } = {}
): Promise<{ blob: Blob; pageCount: number }> {
  const orientation = options.orientation ?? resolveBoardPdfOrientation(board);
  const printLightMode = options.printLightMode ?? false;
  const assetLoader = options.loadAssetBlob ?? loadAssetBlob;
  const pageW = orientation === 'portrait' ? A4_PAGE_WIDTH : A4_PAGE_HEIGHT;
  const pageH = orientation === 'portrait' ? A4_PAGE_HEIGHT : A4_PAGE_WIDTH;

  const elements = board.elements;
  let minX = 0;
  let maxX = pageW;
  let minY = 0;
  let maxY = pageH;

  if (elements.length > 0) {
    if (board.spaceMode === 'a4-vertical' && orientation === 'portrait') {
      // Lock strictly to the A4 printable sheet column [0 .. A4_PAGE_WIDTH] so outer-margin notes never shrink the PDF
      const insideA4 = elements.filter(
        (e) => e.bbox.maxX >= 0 && e.bbox.minX <= A4_PAGE_WIDTH
      );
      if (insideA4.length > 0) {
        const allBox = mergeBBoxes(insideA4.map((e) => e.bbox));
        minY = 0;
        maxY = Math.max(pageH, allBox.maxY);
      }
    } else {
      const allBox = mergeBBoxes(elements.map((e) => e.bbox));
      minX = Math.min(0, allBox.minX - 24);
      maxX = Math.max(pageW, allBox.maxX + 24);
      minY = Math.min(0, allBox.minY - 24);
      maxY = allBox.maxY + 32;
    }
  }

  const contentW = maxX - minX;
  const fitScale = pageW / contentW;
  const worldPageHeight = pageH / fitScale;

  const slices = computeSmartPageBreaks(elements, minY, maxY, worldPageHeight);
  const hasVectorPdfBg = elements.some((el) => isVectorMergeablePdfElement(el, printLightMode));

  if (!hasVectorPdfBg) {
    const doc = new jsPDF({
      orientation,
      unit: 'pt',
      format: 'a4',
      compress: true,
    });
    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();

    for (let i = 0; i < slices.length; i++) {
      if (i > 0) doc.addPage('a4', orientation);
      const slice = slices[i];
      const slicePageIdx = Math.max(0, Math.floor((slice.yStart + 10) / A4_PAGE_HEIGHT));
      const sliceBackground = resolvePageBackground(board.background, slicePageIdx);
      const region: BBox = {
        minX,
        minY: slice.yStart,
        maxX,
        maxY: Math.max(slice.yEnd, slice.yStart + worldPageHeight),
      };

      await renderBoardPageToVectorPdf({
        doc,
        elements,
        background: sliceBackground,
        region,
        pdfW,
        pdfH,
        printLightMode,
        loadAssetBlob: assetLoader,
      });
    }

    return {
      blob: doc.output('blob'),
      pageCount: slices.length,
    };
  }

  // Hybrid 100% Vector Merge Pipeline:
  // Keeps imported PDF pages & cropped PDF snips as original lossless Form XObject vectors via pdf-lib,
  // layered cleanly between ChalkFlow's background grid and ChalkFlow's vector annotations.
  const mergedDoc = await PDFDocument.create();
  const bgGridDoc = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const annotationDoc = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = bgGridDoc.internal.pageSize.getWidth();
  const pdfH = bgGridDoc.internal.pageSize.getHeight();

  const sourcePdfCache = new Map<string, PDFDocument | null>();
  const embeddedPdfCache = new Map<string, PDFEmbeddedPage>();

  const loadSourcePdfDoc = async (assetId: string): Promise<PDFDocument | null> => {
    if (sourcePdfCache.has(assetId)) return sourcePdfCache.get(assetId) ?? null;
    try {
      const blob = await assetLoader(assetId);
      if (!blob) {
        sourcePdfCache.set(assetId, null);
        return null;
      }
      const bytes = await blob.arrayBuffer();
      const loaded = await PDFDocument.load(bytes, { ignoreEncryption: true });
      sourcePdfCache.set(assetId, loaded);
      return loaded;
    } catch {
      sourcePdfCache.set(assetId, null);
      return null;
    }
  };

  interface EmbeddedDrawPlacement {
    embedded: PDFEmbeddedPage;
    x: number;
    y: number;
    width: number;
    height: number;
    opaqueWhitePaper: boolean;
  }

  const slicePlacements: EmbeddedDrawPlacement[][] = [];

  for (let i = 0; i < slices.length; i++) {
    if (i > 0) {
      bgGridDoc.addPage('a4', orientation);
      annotationDoc.addPage('a4', orientation);
    }
    const slice = slices[i];
    const region: BBox = {
      minX,
      minY: slice.yStart,
      maxX,
      maxY: Math.max(slice.yEnd, slice.yStart + worldPageHeight),
    };
    const scaleToPt = pdfW / Math.max(1, region.maxX - region.minX);

    const placements: EmbeddedDrawPlacement[] = [];
    const embeddedElementIds = new Set<string>();

    const pdfEls = elements
      .filter(
        (el) =>
          bboxesIntersect(el.bbox, region) &&
          Math.min(el.bbox.maxY, region.maxY) - Math.max(el.bbox.minY, region.minY) > 1 &&
          isVectorMergeablePdfElement(el, printLightMode)
      )
      .sort((a, b) => a.zIndex - b.zIndex);

    for (const el of pdfEls) {
      if (el.type !== 'image' || !el.pdfSource) continue;
      const srcDoc = await loadSourcePdfDoc(el.pdfSource.pdfAssetId);
      if (!srcDoc || srcDoc.getPageCount() === 0) continue;

      const pageIdx = Math.max(0, Math.min(srcDoc.getPageCount() - 1, el.pdfSource.pageNumber - 1));
      const srcPage = srcDoc.getPage(pageIdx);
      const rot = ((srcPage.getRotation().angle % 360) + 360) % 360;
      if (rot !== 0 || !srcPage.node.Contents()) continue;

      const box = srcPage.getCropBox();
      const crop = el.pdfSource.cropNorm ?? { x: 0, y: 0, w: 1, h: 1 };
      const embedBox = {
        left: box.x + crop.x * box.width,
        right: box.x + (crop.x + crop.w) * box.width,
        top: box.y + (1 - crop.y) * box.height,
        bottom: box.y + (1 - crop.y - crop.h) * box.height,
      };
      if (embedBox.right <= embedBox.left + 0.5 || embedBox.top <= embedBox.bottom + 0.5) {
        continue;
      }

      const embedKey = `${el.pdfSource.pdfAssetId}::p${pageIdx}::${embedBox.left.toFixed(2)},${embedBox.bottom.toFixed(2)},${embedBox.right.toFixed(2)},${embedBox.top.toFixed(2)}`;
      let embedded = embeddedPdfCache.get(embedKey);
      if (!embedded) {
        try {
          embedded = await mergedDoc.embedPage(srcPage, embedBox);
          embeddedPdfCache.set(embedKey, embedded);
        } catch {
          continue;
        }
      }

      placements.push({
        embedded,
        x: (el.x - region.minX) * scaleToPt,
        y: pdfH - (el.y - region.minY + el.height) * scaleToPt,
        width: el.width * scaleToPt,
        height: el.height * scaleToPt,
        opaqueWhitePaper: el.filterMode === 'original' || !el.pdfSource.cropNorm,
      });
      embeddedElementIds.add(el.id);
    }

    slicePlacements.push(placements);

    const sliceBg = resolvePageBackground(
      board.background,
      Math.max(0, Math.floor((slice.yStart + 10) / A4_PAGE_HEIGHT))
    );

    await renderBoardPageToVectorPdf({
      doc: bgGridDoc,
      elements,
      background: sliceBg,
      region,
      pdfW,
      pdfH,
      printLightMode,
      loadAssetBlob: assetLoader,
      onlyBackgroundAndGrid: true,
    });

    await renderBoardPageToVectorPdf({
      doc: annotationDoc,
      elements,
      background: sliceBg,
      region,
      pdfW,
      pdfH,
      printLightMode,
      loadAssetBlob: assetLoader,
      skipBackgroundAndGrid: true,
      skipElementIds: embeddedElementIds,
    });
  }

  const [bgGridPdf, annotationPdf] = await Promise.all([
    PDFDocument.load(bgGridDoc.output('arraybuffer')),
    PDFDocument.load(annotationDoc.output('arraybuffer')),
  ]);
  const [embeddedBgPages, embeddedAnnPages] = await Promise.all([
    mergedDoc.embedPages(bgGridPdf.getPages()),
    mergedDoc.embedPages(annotationPdf.getPages()),
  ]);

  for (let i = 0; i < slices.length; i++) {
    const outPage = mergedDoc.addPage([pdfW, pdfH]);
    outPage.drawPage(embeddedBgPages[i], { x: 0, y: 0, width: pdfW, height: pdfH });
    for (const item of slicePlacements[i]) {
      if (item.opaqueWhitePaper) {
        // Preserve solid white paper of white-background PDFs so board grid lines never bleed through
        outPage.drawRectangle({
          x: item.x,
          y: item.y,
          width: item.width,
          height: item.height,
          color: rgb(1, 1, 1),
        });
      }
      outPage.drawPage(item.embedded, {
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
      });
    }
    outPage.drawPage(embeddedAnnPages[i], { x: 0, y: 0, width: pdfW, height: pdfH });
  }

  const savedBytes = await mergedDoc.save({ useObjectStreams: true });
  return {
    blob: new Blob([new Uint8Array(savedBytes)], { type: 'application/pdf' }),
    pageCount: slices.length,
  };
}
