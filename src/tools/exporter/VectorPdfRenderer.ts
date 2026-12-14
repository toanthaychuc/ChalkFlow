import { GState, type jsPDF } from 'jspdf';
import type { Svg2pdfOptions } from 'svg2pdf.js';
import dejaVuSansUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import dejaVuSansBoldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url';
import dejaVuSerifUrl from 'dejavu-fonts-ttf/ttf/DejaVuSerif.ttf?url';
import dejaVuSerifItalicUrl from 'dejavu-fonts-ttf/ttf/DejaVuSerif-Italic.ttf?url';
import {
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BBox,
  type BoardElement,
  type CalloutFrameElement,
  type CurtainElement,
  type FunctionGraphElement,
  type GeometryElement,
  type ImageElement,
  type ImageFilterMode,
  type LatexElement,
  type Point,
  type StrokeElement,
  type VariationTableElement,
} from '../../types/scene';
import { sortElementsByRenderBand } from '../../core/canvas-engine/ElementRenderer';
import {
  buildCrispCenterlinePoints,
  buildHighlighterCenterlinePoints,
  getFreehandPolygon,
  shouldUseUniformVectorStroke,
  traceCrispCenterline,
} from '../../core/canvas-engine/StrokeSmoother';
import { bboxesIntersect } from '../../core/utils/bbox';
import { frameHexToRgba } from '../callout-frame/calloutFrameRenderer';
import { evaluateFunctionCurve } from '../function-plotter/evaluator';
import {
  isGraphAlignedToPaperGrid,
  niceTickStep,
  resolveFunctionPlotRange,
} from '../function-plotter/renderer';
import { createFilteredImageBitmap } from '../image-processor/ImageFilterEngine';
import { parseLatexQuestions } from '../latex-editor/latexProblemParser';
import {
  DEFAULT_TEXT_FRAME_ACCENT,
  hexToRgba,
  resolveFramedTextColor,
} from '../latex-editor/textFrameStyles';
import { formatVariationToken, splitAsymptoteYText } from '../variation-table/parser';
import { formatLatexToReadableUnicode, mapColorForPrintLightMode } from './ExportRenderer';

interface LoadedPdfFontPack {
  sansNormal: string;
  sansBold: string;
  serifNormal: string;
  serifItalic: string;
}

let cachedFontPackPromise: Promise<LoadedPdfFontPack | null> | null = null;

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

async function fetchFontBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Không thể tải font PDF: ${url}`);
  }
  return arrayBufferToBase64(await res.arrayBuffer());
}

async function loadPdfFontsOnce(): Promise<LoadedPdfFontPack | null> {
  if (typeof fetch !== 'function' || typeof btoa !== 'function') return null;
  if (!cachedFontPackPromise) {
    cachedFontPackPromise = (async () => {
      try {
        const [sansNormal, sansBold, serifNormal, serifItalic] = await Promise.all([
          fetchFontBase64(dejaVuSansUrl),
          fetchFontBase64(dejaVuSansBoldUrl),
          fetchFontBase64(dejaVuSerifUrl),
          fetchFontBase64(dejaVuSerifItalicUrl),
        ]);
        return { sansNormal, sansBold, serifNormal, serifItalic };
      } catch {
        return null;
      }
    })();
  }
  return cachedFontPackPromise;
}

const registeredDocs = new WeakSet<jsPDF>();
const docHasUnicodeFonts = new WeakMap<jsPDF, boolean>();

export async function ensureVectorPdfFonts(doc: jsPDF): Promise<boolean> {
  if (registeredDocs.has(doc)) {
    return docHasUnicodeFonts.get(doc) ?? false;
  }
  registeredDocs.add(doc);
  const pack = await loadPdfFontsOnce();
  if (!pack) {
    docHasUnicodeFonts.set(doc, false);
    return false;
  }
  doc.addFileToVFS('DejaVuSans.ttf', pack.sansNormal);
  doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
  doc.addFileToVFS('DejaVuSans-Bold.ttf', pack.sansBold);
  doc.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');
  doc.addFileToVFS('DejaVuSerif.ttf', pack.serifNormal);
  doc.addFont('DejaVuSerif.ttf', 'DejaVuSerif', 'normal');
  doc.addFileToVFS('DejaVuSerif-Italic.ttf', pack.serifItalic);
  doc.addFont('DejaVuSerif-Italic.ttf', 'DejaVuSerif', 'italic');
  docHasUnicodeFonts.set(doc, true);
  return true;
}

interface ParsedRgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parsePdfColor(raw: string | undefined): ParsedRgba {
  if (!raw) return { r: 15, g: 23, b: 42, a: 1 };
  const s = raw.trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (s === 'white' || s === '#fff') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black' || s === '#000') return { r: 0, g: 0, b: 0, a: 1 };

  const hexMatch = s.match(/^#([0-9a-f]+)$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    if (h.length === 6) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: 1,
      };
    }
    if (h.length === 8) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: parseInt(h.slice(6, 8), 16) / 255,
      };
    }
  }

  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (rgbMatch) {
    return {
      r: clamp(Math.round(Number(rgbMatch[1])), 0, 255),
      g: clamp(Math.round(Number(rgbMatch[2])), 0, 255),
      b: clamp(Math.round(Number(rgbMatch[3])), 0, 255),
      a: rgbMatch[4] !== undefined ? clamp(Number(rgbMatch[4]), 0, 1) : 1,
    };
  }

  return { r: 15, g: 23, b: 42, a: 1 };
}

function setDocOpacity(doc: jsPDF, alpha: number): void {
  const a = clamp(alpha, 0, 1);
  doc.setGState(new GState({ opacity: a, 'stroke-opacity': a }));
}

function withOpacityState(doc: jsPDF, alpha: number, drawFn: () => void): void {
  const a = clamp(alpha, 0, 1);
  if (a <= 0.001) return;
  if (a < 0.999) {
    doc.saveGraphicsState();
    setDocOpacity(doc, a);
    drawFn();
    doc.restoreGraphicsState();
  } else {
    drawFn();
  }
}

function quadCurveToCubic(
  doc: jsPDF,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number
): void {
  const c1x = x0 + (2 / 3) * (cx - x0);
  const c1y = y0 + (2 / 3) * (cy - y0);
  const c2x = x1 + (2 / 3) * (cx - x1);
  const c2y = y1 + (2 / 3) * (cy - y1);
  doc.curveTo(c1x, c1y, c2x, c2y, x1, y1);
}

function traceRoundedRectPathToPdf(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: [number, number, number, number]
): void {
  const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)));
  doc.moveTo(x + tl, y);
  doc.lineTo(x + w - tr, y);
  if (tr > 0) quadCurveToCubic(doc, x + w - tr, y, x + w, y, x + w, y + tr);
  doc.lineTo(x + w, y + h - br);
  if (br > 0) quadCurveToCubic(doc, x + w, y + h - br, x + w, y + h, x + w - br, y + h);
  doc.lineTo(x + bl, y + h);
  if (bl > 0) quadCurveToCubic(doc, x + bl, y + h, x, y + h, x, y + h - bl);
  doc.lineTo(x, y + tl);
  if (tl > 0) quadCurveToCubic(doc, x, y + tl, x, y, x + tl, y);
  doc.close();
}

function traceEllipticArcToPdf(
  doc: jsPDF,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  startAngle: number,
  endAngle: number
): void {
  let sweep = endAngle - startAngle;
  if (Math.abs(sweep) < 1e-6) return;
  if (Math.abs(sweep) > Math.PI * 2) {
    sweep = Math.sign(sweep) * Math.PI * 2;
  }
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const xform = (ux: number, uy: number): Point => {
    const sx = ux * rx;
    const sy = uy * ry;
    return {
      x: cx + sx * cosR - sy * sinR,
      y: cy + sx * sinR + sy * cosR,
    };
  };

  const segments = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 4)));
  const step = sweep / segments;
  const startPt = xform(Math.cos(startAngle), Math.sin(startAngle));
  doc.moveTo(startPt.x, startPt.y);

  for (let i = 0; i < segments; i++) {
    const a0 = startAngle + i * step;
    const a1 = a0 + step;
    const k = (4 / 3) * Math.tan((a1 - a0) / 4);
    const cos0 = Math.cos(a0);
    const sin0 = Math.sin(a0);
    const cos1 = Math.cos(a1);
    const sin1 = Math.sin(a1);

    const cp1 = xform(cos0 - k * sin0, sin0 + k * cos0);
    const cp2 = xform(cos1 + k * sin1, sin1 - k * cos1);
    const end = xform(cos1, sin1);
    doc.curveTo(cp1.x, cp1.y, cp2.x, cp2.y, end.x, end.y);
  }
}

export interface VectorPageRenderContext {
  doc: jsPDF;
  hasUnicodeFonts: boolean;
  region: BBox;
  pdfW: number;
  pdfH: number;
  scaleToPt: number;
  tx: (wx: number) => number;
  ty: (wy: number) => number;
  tLen: (wLen: number) => number;
  printLightMode: boolean;
  isDarkBg: boolean;
  background: BackgroundConfig;
}

function setSansFont(ctx: VectorPageRenderContext, bold = false): void {
  ctx.doc.setFont(ctx.hasUnicodeFonts ? 'DejaVuSans' : 'helvetica', bold ? 'bold' : 'normal');
}

function setSerifFont(ctx: VectorPageRenderContext, italic = false): void {
  ctx.doc.setFont(ctx.hasUnicodeFonts ? 'DejaVuSerif' : 'times', italic ? 'italic' : 'normal');
}

export function isVectorMergeablePdfElement(
  el: BoardElement,
  printLightMode: boolean
): el is ImageElement & { pdfSource: NonNullable<ImageElement['pdfSource']> } {
  if (el.type !== 'image' || !el.pdfSource || el.rotation !== 0) return false;
  const effectiveMode: ImageFilterMode =
    printLightMode && el.filterMode === 'smart-invert' ? 'transparent-white' : el.filterMode;
  return effectiveMode === 'original' || effectiveMode === 'transparent-white';
}

export async function renderBoardPageToVectorPdf(params: {
  doc: jsPDF;
  elements: BoardElement[];
  background: BackgroundConfig;
  region: BBox;
  pdfW: number;
  pdfH: number;
  printLightMode: boolean;
  loadAssetBlob: (assetId: string) => Promise<Blob | null>;
  onlyBackgroundAndGrid?: boolean;
  skipBackgroundAndGrid?: boolean;
  skipElementIds?: Set<string>;
}): Promise<void> {
  const {
    doc,
    elements,
    background,
    region,
    pdfW,
    pdfH,
    printLightMode,
    loadAssetBlob,
    onlyBackgroundAndGrid = false,
    skipBackgroundAndGrid = false,
    skipElementIds,
  } = params;
  const hasUnicodeFonts = onlyBackgroundAndGrid ? false : await ensureVectorPdfFonts(doc);
  const width = Math.max(1, region.maxX - region.minX);
  const scaleToPt = pdfW / width;

  const ctx: VectorPageRenderContext = {
    doc,
    hasUnicodeFonts,
    region,
    pdfW,
    pdfH,
    scaleToPt,
    tx: (wx: number) => (wx - region.minX) * scaleToPt,
    ty: (wy: number) => (wy - region.minY) * scaleToPt,
    tLen: (wLen: number) => wLen * scaleToPt,
    printLightMode,
    isDarkBg: printLightMode ? false : (BACKGROUND_PRESETS[background.preset]?.isDark ?? true),
    background,
  };

  if (!skipBackgroundAndGrid) {
    // 1. Background fill
    const bgRgb = parsePdfColor(printLightMode ? '#ffffff' : background.color);
    doc.setFillColor(bgRgb.r, bgRgb.g, bgRgb.b);
    doc.rect(0, 0, pdfW, pdfH, 'F');
  }

  // Clip page contents strictly to the page box
  doc.saveGraphicsState();
  doc.rect(0, 0, pdfW, pdfH, null);
  doc.clip();
  doc.discardPath();

  if (!skipBackgroundAndGrid) {
    // 2. Vector background grid
    renderGridToPdf(ctx);
  }

  if (onlyBackgroundAndGrid) {
    doc.restoreGraphicsState();
    return;
  }

  // 3. Elements inside page slice
  const pdfElementCount = elements.reduce(
    (count, item) => (item.type === 'image' && item.pdfSource ? count + 1 : count),
    0
  );
  const orderedElements = sortElementsByRenderBand(elements);
  for (const el of orderedElements) {
    if (skipElementIds?.has(el.id)) continue;
    if (!bboxesIntersect(el.bbox, region)) continue;

    switch (el.type) {
      case 'stroke':
        renderStrokeToPdf(ctx, el);
        break;
      case 'geometry':
        renderGeometryToPdf(ctx, el);
        break;
      case 'variation-table':
        await renderVariationTableToPdf(ctx, el);
        break;
      case 'function-graph':
        renderFunctionGraphToPdf(ctx, el);
        break;
      case 'image':
        await renderImageToPdf(ctx, el, loadAssetBlob, pdfElementCount);
        break;
      case 'latex':
        await renderLatexToPdf(ctx, el);
        break;
      case 'curtain':
        if (!printLightMode) {
          renderCurtainToPdf(ctx, el);
        }
        break;
      case 'frame':
        renderCalloutFrameToPdf(ctx, el);
        break;
    }
  }

  doc.restoreGraphicsState();
}

function renderGridToPdf(ctx: VectorPageRenderContext): void {
  const { doc, background, printLightMode, region, tx, ty, tLen } = ctx;
  if (background.gridType === 'none') return;

  const presetInfo = BACKGROUND_PRESETS[background.preset];
  const gridColorStr = printLightMode ? '#94a3b8' : (presetInfo?.gridColor ?? '#ffffff');
  const gridRgb = parsePdfColor(gridColorStr);
  const alpha = printLightMode ? Math.min(0.2, background.gridOpacity) : background.gridOpacity;
  const spacing = Math.max(12, background.gridSpacing);

  const startX = Math.floor(region.minX / spacing) * spacing;
  const startY = Math.floor(region.minY / spacing) * spacing;

  withOpacityState(doc, alpha * gridRgb.a, () => {
    doc.setDrawColor(gridRgb.r, gridRgb.g, gridRgb.b);
    doc.setFillColor(gridRgb.r, gridRgb.g, gridRgb.b);
    doc.setLineWidth(tLen(1));
    doc.setLineDashPattern([], 0);

    if (background.gridType === 'ruled') {
      for (let y = startY; y <= region.maxY; y += spacing) {
        doc.moveTo(tx(region.minX), ty(y));
        doc.lineTo(tx(region.maxX), ty(y));
      }
      doc.stroke();
    } else if (background.gridType === 'square') {
      for (let x = startX; x <= region.maxX; x += spacing) {
        doc.moveTo(tx(x), ty(region.minY));
        doc.lineTo(tx(x), ty(region.maxY));
      }
      for (let y = startY; y <= region.maxY; y += spacing) {
        doc.moveTo(tx(region.minX), ty(y));
        doc.lineTo(tx(region.maxX), ty(y));
      }
      doc.stroke();
    } else if (background.gridType === 'dot') {
      const rPt = tLen(1.2);
      for (let x = startX; x <= region.maxX; x += spacing) {
        for (let y = startY; y <= region.maxY; y += spacing) {
          doc.circle(tx(x), ty(y), rPt, 'F');
        }
      }
    }
  });
}

function renderStrokeToPdf(ctx: VectorPageRenderContext, el: StrokeElement): void {
  if (el.points.length === 0) return;
  const { doc, printLightMode, tx, ty, tLen } = ctx;
  const colorStr = printLightMode ? mapColorForPrintLightMode(el.color) : el.color;
  const col = parsePdfColor(colorStr);
  const alpha = el.opacity * col.a;

  const isUniformStroke = shouldUseUniformVectorStroke(
    el.points,
    el.pressureEnabled,
    el.penStyle
  );

  if (el.tool === 'highlighter' || el.dashed || isUniformStroke) {
    withOpacityState(doc, alpha, () => {
      doc.setDrawColor(col.r, col.g, col.b);
      doc.setLineWidth(tLen(el.size));
      doc.setLineCap('round');
      doc.setLineJoin('round');

      if (el.dashed && el.tool !== 'highlighter') {
        const dashLen = tLen(Math.max(8, el.size * 2.6));
        const gapLen = tLen(Math.max(6, el.size * 2.0));
        doc.setLineDashPattern([dashLen, gapLen], 0);
      } else {
        doc.setLineDashPattern([], 0);
      }

      const pts =
        el.tool === 'highlighter'
          ? buildHighlighterCenterlinePoints(el.points, el.size, true)
          : isUniformStroke
            ? buildCrispCenterlinePoints(el.points, el.size, true)
            : el.points;
      let curX = tx(pts[0].x);
      let curY = ty(pts[0].y);
      traceCrispCenterline(
        {
          moveTo: (wx, wy) => {
            curX = tx(wx);
            curY = ty(wy);
            doc.moveTo(curX, curY);
          },
          lineTo: (wx, wy) => {
            curX = tx(wx);
            curY = ty(wy);
            doc.lineTo(curX, curY);
          },
          quadraticCurveTo: (cx, cy, wx, wy) => {
            const endX = tx(wx);
            const endY = ty(wy);
            quadCurveToCubic(doc, curX, curY, tx(cx), ty(cy), endX, endY);
            curX = endX;
            curY = endY;
          },
        },
        pts,
        Boolean(el.straightened)
      );
      doc.stroke();
      doc.setLineDashPattern([], 0);
    });
    return;
  }

  const outline = getFreehandPolygon(el.points, el.size, el.pressureEnabled, true, {
    penStyle: el.penStyle,
    fountainContrast: el.fountainContrast,
    pressureSensitivity: el.pressureSensitivity,
  });
  if (outline.length === 0) return;

  withOpacityState(doc, alpha, () => {
    doc.setFillColor(col.r, col.g, col.b);
    if (outline.length === 1) {
      doc.circle(tx(outline[0][0]), ty(outline[0][1]), tLen(1.5), 'F');
      return;
    }
    if (outline.length === 2) {
      doc.moveTo(tx(outline[0][0]), ty(outline[0][1]));
      doc.lineTo(tx(outline[1][0]), ty(outline[1][1]));
      doc.close();
      doc.fill();
      return;
    }

    const last = outline[outline.length - 1];
    const first = outline[0];
    let curX = tx((last[0] + first[0]) / 2);
    let curY = ty((last[1] + first[1]) / 2);
    doc.moveTo(curX, curY);
    for (let i = 0; i < outline.length; i++) {
      const p0 = outline[i];
      const p1 = outline[(i + 1) % outline.length];
      const midX = tx((p0[0] + p1[0]) / 2);
      const midY = ty((p0[1] + p1[1]) / 2);
      quadCurveToCubic(doc, curX, curY, tx(p0[0]), ty(p0[1]), midX, midY);
      curX = midX;
      curY = midY;
    }
    doc.close();
    doc.fill();
  });
}

function drawArrowHeadPdf(
  ctx: VectorPageRenderContext,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number,
  fillRgb: ParsedRgba
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const headLen = Math.max(14, strokeWidth * 5.2);
  const wingW = headLen * 0.44;
  const notchDist = headLen * 0.68;

  const leftBarbX = x2 - ux * headLen - nx * wingW;
  const leftBarbY = y2 - uy * headLen - ny * wingW;
  const notchX = x2 - ux * notchDist;
  const notchY = y2 - uy * notchDist;
  const rightBarbX = x2 - ux * headLen + nx * wingW;
  const rightBarbY = y2 - uy * headLen + ny * wingW;

  const { doc, tx, ty } = ctx;
  withOpacityState(doc, fillRgb.a, () => {
    doc.setFillColor(fillRgb.r, fillRgb.g, fillRgb.b);
    doc.moveTo(tx(x2), ty(y2));
    doc.lineTo(tx(leftBarbX), ty(leftBarbY));
    doc.lineTo(tx(notchX), ty(notchY));
    doc.lineTo(tx(rightBarbX), ty(rightBarbY));
    doc.close();
    doc.fill();
  });
}

function renderGeometryToPdf(ctx: VectorPageRenderContext, el: GeometryElement): void {
  const { doc, printLightMode, tx, ty, tLen } = ctx;
  const vertexMap = new Map(el.vertices.map((v) => [v.id, v]));
  const baseColorStr = printLightMode ? mapColorForPrintLightMode(el.color) : el.color;
  const fillColorStr = el.fillColor
    ? printLightMode
      ? mapColorForPrintLightMode(el.fillColor)
      : el.fillColor
    : undefined;

  const baseCol = parsePdfColor(baseColorStr);
  const fillCol = fillColorStr ? parsePdfColor(fillColorStr) : null;

  // Special rounded-rect geometry
  if (el.cornerRadius && el.vertices.length === 4 && el.kind === 'polygon') {
    const xs = el.vertices.map((v) => v.x);
    const ys = el.vertices.map((v) => v.y);
    const rx = Math.min(...xs);
    const ry = Math.min(...ys);
    const rw = Math.max(...xs) - rx;
    const rh = Math.max(...ys) - ry;
    const radius = Math.min(el.cornerRadius, rw / 2, rh / 2);

    if (fillCol && fillCol.a > 0.001) {
      withOpacityState(doc, fillCol.a, () => {
        doc.setFillColor(fillCol.r, fillCol.g, fillCol.b);
        traceRoundedRectPathToPdf(doc, tx(rx), ty(ry), tLen(rw), tLen(rh), [
          tLen(radius),
          tLen(radius),
          tLen(radius),
          tLen(radius),
        ]);
        doc.fill();
      });
    }
    withOpacityState(doc, baseCol.a, () => {
      doc.setDrawColor(baseCol.r, baseCol.g, baseCol.b);
      doc.setLineWidth(tLen(el.strokeWidth));
      doc.setLineDashPattern([], 0);
      traceRoundedRectPathToPdf(doc, tx(rx), ty(ry), tLen(rw), tLen(rh), [
        tLen(radius),
        tLen(radius),
        tLen(radius),
        tLen(radius),
      ]);
      doc.stroke();
    });
    return;
  }

  // Polygon fill
  if (fillCol && fillCol.a > 0.001 && el.vertices.length >= 3 && el.kind === 'polygon') {
    withOpacityState(doc, fillCol.a, () => {
      doc.setFillColor(fillCol.r, fillCol.g, fillCol.b);
      doc.moveTo(tx(el.vertices[0].x), ty(el.vertices[0].y));
      for (let i = 1; i < el.vertices.length; i++) {
        doc.lineTo(tx(el.vertices[i].x), ty(el.vertices[i].y));
      }
      doc.close();
      doc.fill();
    });
  }

  if (el.filledRegions && el.filledRegions.length > 0) {
    for (const region of el.filledRegions) {
      const pts = region.vertexIds
        .map((vid) => vertexMap.get(vid))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));
      if (pts.length < 3) continue;
      const rCol = parsePdfColor(printLightMode ? mapColorForPrintLightMode(region.fillColor) : region.fillColor);
      if (rCol.a <= 0.001) continue;
      withOpacityState(doc, rCol.a, () => {
        doc.setFillColor(rCol.r, rCol.g, rCol.b);
        doc.moveTo(tx(pts[0].x), ty(pts[0].y));
        for (let i = 1; i < pts.length; i++) {
          doc.lineTo(tx(pts[i].x), ty(pts[i].y));
        }
        doc.close();
        doc.fill();
      });
    }
  }

  // Edges
  for (const edge of el.edges) {
    const from = vertexMap.get(edge.from);
    const to = vertexMap.get(edge.to);
    if (!from || !to) continue;

    const edgeColorStr = edge.color
      ? printLightMode
        ? mapColorForPrintLightMode(edge.color)
        : edge.color
      : baseColorStr;
    const edgeCol = parsePdfColor(edgeColorStr);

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

    withOpacityState(doc, edgeCol.a, () => {
      doc.setDrawColor(edgeCol.r, edgeCol.g, edgeCol.b);
      doc.setLineWidth(tLen(el.strokeWidth));
      doc.setLineCap(edge.arrowEnd || edge.arrowStart ? 'butt' : 'round');
      doc.setLineJoin('round');

      if (edge.dashPattern === 'dash-dot') {
        const dashLen = tLen(Math.max(9, el.strokeWidth * 3.2));
        const gapLen = tLen(Math.max(4, el.strokeWidth * 1.6));
        const dotLen = tLen(Math.max(1.5, el.strokeWidth * 0.6));
        doc.setLineDashPattern([dashLen, gapLen, dotLen, gapLen], 0);
      } else if (edge.dashed || edge.dashPattern === 'dashed') {
        const dashLen = tLen(Math.max(7, el.strokeWidth * 2.5));
        const gapLen = tLen(Math.max(5, el.strokeWidth * 1.8));
        doc.setLineDashPattern([dashLen, gapLen], 0);
      } else {
        doc.setLineDashPattern([], 0);
      }

      doc.moveTo(tx(drawFromX), ty(drawFromY));
      doc.lineTo(tx(drawToX), ty(drawToY));
      doc.stroke();
      doc.setLineDashPattern([], 0);

      if (edge.circleStart) {
        const r = tLen(Math.max(4.5, el.strokeWidth * 1.9));
        const cFill = fillCol ?? parsePdfColor('#ffffff');
        doc.setFillColor(cFill.r, cFill.g, cFill.b);
        doc.circle(tx(from.x), ty(from.y), r, 'FD');
      }
    });

    if (edge.arrowEnd) {
      drawArrowHeadPdf(ctx, from.x, from.y, to.x, to.y, el.strokeWidth, edgeCol);
    }
    if (edge.arrowStart) {
      drawArrowHeadPdf(ctx, to.x, to.y, from.x, from.y, el.strokeWidth, edgeCol);
    }
  }

  // Arcs / Circles / Ellipses
  if (el.arcs) {
    for (const arc of el.arcs) {
      const center = vertexMap.get(arc.centerId);
      if (!center) continue;
      const isFullCircle = Math.abs(arc.endAngle - arc.startAngle) >= Math.PI * 1.99;

      if (fillCol && fillCol.a > 0.001 && isFullCircle) {
        withOpacityState(doc, fillCol.a, () => {
          doc.setFillColor(fillCol.r, fillCol.g, fillCol.b);
          traceEllipticArcToPdf(
            doc,
            tx(center.x),
            ty(center.y),
            tLen(arc.rx),
            tLen(arc.ry),
            arc.rotation,
            arc.startAngle,
            arc.endAngle
          );
          doc.close();
          doc.fill();
        });
      }

      withOpacityState(doc, baseCol.a, () => {
        doc.setDrawColor(baseCol.r, baseCol.g, baseCol.b);
        doc.setLineWidth(tLen(el.strokeWidth));
        doc.setLineCap('round');
        doc.setLineJoin('round');
        if (arc.dashed) {
          doc.setLineDashPattern(
            [tLen(Math.max(7, el.strokeWidth * 2.5)), tLen(Math.max(5, el.strokeWidth * 1.8))],
            0
          );
        } else {
          doc.setLineDashPattern([], 0);
        }
        traceEllipticArcToPdf(
          doc,
          tx(center.x),
          ty(center.y),
          tLen(arc.rx),
          tLen(arc.ry),
          arc.rotation,
          arc.startAngle,
          arc.endAngle
        );
        doc.stroke();
        doc.setLineDashPattern([], 0);
      });
    }
  }

  // Vertex dots
  if (el.showVertexDots) {
    const arrowTipIds = new Set<string>();
    for (const edge of el.edges) {
      if (edge.arrowEnd) arrowTipIds.add(edge.to);
      if (edge.arrowStart) arrowTipIds.add(edge.from);
    }
    const dotR = tLen(Math.max(2.6, el.strokeWidth * 1.05));
    withOpacityState(doc, baseCol.a, () => {
      doc.setFillColor(baseCol.r, baseCol.g, baseCol.b);
      for (const v of el.vertices) {
        if (v.hideDot || arrowTipIds.has(v.id)) continue;
        doc.circle(tx(v.x), ty(v.y), dotR, 'F');
      }
    });
  }

  // Vertex labels
  const labelFontSizePt = tLen(Math.max(13, Math.round(el.strokeWidth * 4.2)));
  withOpacityState(doc, baseCol.a, () => {
    doc.setTextColor(baseCol.r, baseCol.g, baseCol.b);
    setSansFont(ctx, true);
    doc.setFontSize(labelFontSizePt);
    for (const v of el.vertices) {
      if (!v.label) continue;
      const ox = v.labelOffset?.dx ?? 0;
      const oy = v.labelOffset?.dy ?? -14;
      doc.text(v.label, tx(v.x + ox), ty(v.y + oy), {
        align: 'center',
        baseline: 'middle',
      });
    }
  });
}

async function renderSvgElementToPdf(
  ctx: VectorPageRenderContext,
  svgString: string,
  x: number,
  y: number,
  width: number,
  height: number,
  withWhiteBg: boolean,
  invertDarkInk: boolean
): Promise<boolean> {
  const { doc, tx, ty, tLen } = ctx;
  const px = tx(x);
  const py = ty(y);
  const pw = tLen(width);
  const ph = tLen(height);

  if (withWhiteBg) {
    doc.setFillColor(255, 255, 255);
    doc.rect(px, py, pw, ph, 'F');
  }

  if (typeof DOMParser === 'undefined') {
    return false;
  }

  try {
    let normalizedSvg = svgString.includes('xmlns=')
      ? svgString
      : svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    if (invertDarkInk) {
      normalizedSvg = normalizedSvg
        .replace(/(stroke|fill)=["'](#000|#000000|black|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))["']/gi, '$1="#f8fafc"')
        .replace(/(stroke|fill):\s*(#000|#000000|black|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))/gi, '$1:#f8fafc');
    }
    const parsed = new DOMParser().parseFromString(normalizedSvg, 'image/svg+xml');
    const svgEl = parsed.documentElement;
    if (!svgEl || svgEl.nodeName.toLowerCase() !== 'svg') return false;

    const svgOpts: Svg2pdfOptions = {
      x: px,
      y: py,
      width: pw,
      height: ph,
    };
    const mod = await import('svg2pdf.js');
    if (typeof mod.svg2pdf === 'function') {
      await mod.svg2pdf(svgEl, doc, svgOpts);
    } else if (typeof doc.svg === 'function') {
      await doc.svg(svgEl, svgOpts);
    } else {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function renderVariationTableToPdf(
  ctx: VectorPageRenderContext,
  el: VariationTableElement
): Promise<void> {
  if (el.compiledSvg) {
    const renderedSvg = await renderSvgElementToPdf(
      ctx,
      el.compiledSvg,
      el.x,
      el.y,
      el.width,
      el.height,
      false,
      ctx.isDarkBg
    );
    if (renderedSvg) return;
  }

  const { doc, printLightMode, tx, ty, tLen } = ctx;
  const { x, y, width, height, data } = el;
  const cols = data.columns;
  if (cols.length < 2) return;

  const colorStr = printLightMode ? mapColorForPrintLightMode(el.color) : el.color;
  const col = parsePdfColor(colorStr);

  const isSignOnly = data.kind === 'sign';
  const headerW = Math.min(72, width * 0.14);
  const row1H = isSignOnly ? height * 0.48 : height * 0.23;
  const row2H = isSignOnly ? height * 0.52 : height * 0.23;
  const row3H = isSignOnly ? 0 : height - row1H - row2H;

  const bodyW = width - headerW;
  const nIntervals = cols.length - 1;
  const colStep = bodyW / nIntervals;
  const edgePad = Math.min(34, colStep * 0.24);

  const colX = (idx: number): number => {
    if (idx === 0) return x + headerW + edgePad;
    if (idx === cols.length - 1) return x + width - edgePad;
    return x + headerW + idx * colStep;
  };

  withOpacityState(doc, col.a, () => {
    doc.setDrawColor(col.r, col.g, col.b);
    doc.setFillColor(col.r, col.g, col.b);
    doc.setTextColor(col.r, col.g, col.b);
    doc.setLineWidth(tLen(1.45));
    doc.setLineCap('round');
    doc.setLineJoin('round');
    doc.setLineDashPattern([], 0);

    // Outer border & dividers
    doc.rect(tx(x), ty(y), tLen(width), tLen(height), 'S');
    doc.moveTo(tx(x + headerW), ty(y));
    doc.lineTo(tx(x + headerW), ty(y + height));
    doc.moveTo(tx(x), ty(y + row1H));
    doc.lineTo(tx(x + width), ty(y + row1H));
    if (!isSignOnly) {
      doc.moveTo(tx(x), ty(y + row1H + row2H));
      doc.lineTo(tx(x + width), ty(y + row1H + row2H));
    }
    doc.stroke();

    const fontBase = Math.max(15, Math.min(20, Math.round(height * 0.09)));
    const fontBasePt = tLen(fontBase);

    drawVariationMathLabelPdf(ctx, data.xLabel, x + headerW / 2, y + row1H / 2, fontBasePt);
    drawVariationMathLabelPdf(ctx, data.yPrimeLabel, x + headerW / 2, y + row1H + row2H / 2, fontBasePt);
    if (!isSignOnly) {
      drawVariationMathLabelPdf(
        ctx,
        data.yLabel,
        x + headerW / 2,
        y + row1H + row2H + row3H / 2,
        fontBasePt
      );
    }

    setSerifFont(ctx, false);
    doc.setFontSize(fontBasePt);
    for (let i = 0; i < cols.length; i++) {
      const cx = colX(i);
      const cell = cols[i];
      doc.text(formatVariationToken(cell.xText).replace(/^-(\d)/, '−$1'), tx(cx), ty(y + row1H / 2), {
        align: 'center',
        baseline: 'middle',
      });

      if (cell.yPrimeAtX === '0') {
        doc.text('0', tx(cx), ty(y + row1H + row2H / 2), {
          align: 'center',
          baseline: 'middle',
        });
      } else if (cell.yPrimeAtX === '||') {
        drawDoubleBarPdf(ctx, cx, y + row1H + 4, y + row1H + row2H - 4);
        if (!isSignOnly) {
          drawDoubleBarPdf(ctx, cx, y + row1H + row2H + 4, y + height - 4);
        }
      }
    }

    // Signs in y' row
    doc.setFontSize(tLen(fontBase + 1));
    for (let i = 0; i < data.intervals.length; i++) {
      const interval = data.intervals[i];
      const midX = (colX(i) + colX(i + 1)) / 2;
      if (interval.sign) {
        doc.text(interval.sign === '-' ? '−' : interval.sign, tx(midX), ty(y + row1H + row2H / 2), {
          align: 'center',
          baseline: 'middle',
        });
      }
    }

    // Row 3 y values & arrows
    if (!isSignOnly) {
      const topY = y + row1H + row2H + 22;
      const botY = y + height - 22;
      const midY = (topY + botY) / 2;
      doc.setFontSize(fontBasePt);

      const getPosY = (colIdx: number, side: 'left' | 'right'): number => {
        const prevTrend = colIdx > 0 ? data.intervals[colIdx - 1]?.trend : undefined;
        const nextTrend = colIdx < data.intervals.length ? data.intervals[colIdx]?.trend : undefined;

        if (cols[colIdx].yPrimeAtX === '||') {
          if (side === 'left') {
            return prevTrend === 'up' ? topY : prevTrend === 'down' ? botY : midY;
          }
          return nextTrend === 'up' ? botY : nextTrend === 'down' ? topY : midY;
        }
        if (prevTrend === 'up' && nextTrend === 'down') return topY;
        if (prevTrend === 'down' && nextTrend === 'up') return botY;
        if (!prevTrend && nextTrend === 'up') return botY;
        if (!prevTrend && nextTrend === 'down') return topY;
        if (prevTrend === 'up' && !nextTrend) return topY;
        if (prevTrend === 'down' && !nextTrend) return botY;
        return midY;
      };

      for (let i = 0; i < cols.length; i++) {
        const cx = colX(i);
        const cell = cols[i];
        if (cell.yPrimeAtX === '||') {
          const { left, right } = splitAsymptoteYText(cell.yText);
          doc.text(left.replace(/^-(\d)/, '−$1'), tx(cx - 8), ty(getPosY(i, 'left')), {
            align: 'right',
            baseline: 'middle',
          });
          doc.text(right.replace(/^-(\d)/, '−$1'), tx(cx + 8), ty(getPosY(i, 'right')), {
            align: 'left',
            baseline: 'middle',
          });
        } else {
          doc.text(
            formatVariationToken(cell.yText).replace(/^-(\d)/, '−$1'),
            tx(cx),
            ty(getPosY(i, 'left')),
            { align: 'center', baseline: 'middle' }
          );
        }
      }

      for (let i = 0; i < data.intervals.length; i++) {
        const x1 = colX(i) + (cols[i].yPrimeAtX === '||' ? 36 : 24);
        const x2 = colX(i + 1) - (cols[i + 1].yPrimeAtX === '||' ? 36 : 24);
        if (x2 <= x1 + 10) continue;
        drawTrendArrowPdf(ctx, x1, getPosY(i, 'right'), x2, getPosY(i + 1, 'left'));
      }
    }
  });
}

function drawDoubleBarPdf(
  ctx: VectorPageRenderContext,
  x: number,
  yTop: number,
  yBot: number
): void {
  const { doc, tx, ty } = ctx;
  doc.moveTo(tx(x - 2.5), ty(yTop));
  doc.lineTo(tx(x - 2.5), ty(yBot));
  doc.moveTo(tx(x + 2.5), ty(yTop));
  doc.lineTo(tx(x + 2.5), ty(yBot));
  doc.stroke();
}

function drawVariationMathLabelPdf(
  ctx: VectorPageRenderContext,
  label: string,
  cx: number,
  cy: number,
  fontSizePt: number
): void {
  const { doc, tx, ty } = ctx;
  const parts: { text: string; italic: boolean }[] = [];
  for (const ch of label) {
    parts.push({ text: ch, italic: /[a-zA-Z]/.test(ch) });
  }
  doc.setFontSize(fontSizePt);
  const widthsPt = parts.map((p) => {
    setSerifFont(ctx, p.italic);
    return doc.getTextWidth(p.text);
  });
  const totalWPt = widthsPt.reduce((a, b) => a + b, 0);
  let cursorXPt = tx(cx) - totalWPt / 2;
  const py = ty(cy);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    setSerifFont(ctx, p.italic);
    doc.text(p.text, cursorXPt, py, { align: 'left', baseline: 'middle' });
    cursorXPt += widthsPt[i];
  }
}

function drawTrendArrowPdf(
  ctx: VectorPageRenderContext,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const { doc, tx, ty } = ctx;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 10.5;
  const wing = 0.38;
  const notch = head * 0.66;
  const shaftEndX = x2 - notch * Math.cos(angle);
  const shaftEndY = y2 - notch * Math.sin(angle);

  doc.moveTo(tx(x1), ty(y1));
  doc.lineTo(tx(shaftEndX), ty(shaftEndY));
  doc.stroke();

  doc.moveTo(tx(x2), ty(y2));
  doc.lineTo(tx(x2 - head * Math.cos(angle - wing)), ty(y2 - head * Math.sin(angle - wing)));
  doc.lineTo(tx(shaftEndX), ty(shaftEndY));
  doc.lineTo(tx(x2 - head * Math.cos(angle + wing)), ty(y2 - head * Math.sin(angle + wing)));
  doc.close();
  doc.fill();
}

function renderFunctionGraphToPdf(ctx: VectorPageRenderContext, el: FunctionGraphElement): void {
  const { doc, background, printLightMode, tx, ty, tLen } = ctx;
  const { x, y, width, height, data } = el;
  const { xMin, xMax, yMin, yMax, showGrid, showLabels, detectAsymptotes } = data;
  if (xMax <= xMin || yMax <= yMin) return;

  const axisColorStr = printLightMode ? mapColorForPrintLightMode(el.axisColor) : el.axisColor;
  const axisCol = parsePdfColor(axisColorStr);

  const toWX = (gx: number) => x + ((gx - xMin) / (xMax - xMin)) * width;
  const toWY = (gy: number) => y + height - ((gy - yMin) / (yMax - yMin)) * height;

  const paperSpacing = Math.max(12, background.gridSpacing);
  const usesPaperSquareGrid =
    background.gridType === 'square' && isGraphAlignedToPaperGrid(el, paperSpacing);

  doc.saveGraphicsState();
  doc.rect(tx(x), ty(y), tLen(width), tLen(height), null);
  doc.clip();
  doc.discardPath();

  // Subtle standalone frame
  if (!usesPaperSquareGrid) {
    withOpacityState(doc, 0.22 * axisCol.a, () => {
      doc.setDrawColor(axisCol.r, axisCol.g, axisCol.b);
      doc.setLineWidth(tLen(1));
      doc.setLineDashPattern([], 0);
      doc.rect(tx(x), ty(y), tLen(width), tLen(height), 'S');
    });
  }

  const stepX = niceTickStep(xMax - xMin);
  const stepY = niceTickStep(yMax - yMin);

  if (showGrid && !usesPaperSquareGrid) {
    withOpacityState(doc, 0.16 * axisCol.a, () => {
      doc.setDrawColor(axisCol.r, axisCol.g, axisCol.b);
      doc.setLineWidth(tLen(1));
      doc.setLineDashPattern([], 0);
      for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
        const cx = tx(toWX(gx));
        doc.moveTo(cx, ty(y));
        doc.lineTo(cx, ty(y + height));
      }
      for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
        const cy = ty(toWY(gy));
        doc.moveTo(tx(x), cy);
        doc.lineTo(tx(x + width), cy);
      }
      doc.stroke();
    });
  }

  // Ox & Oy axes
  const oxY = clamp(toWY(0), y + 10, y + height - 10);
  const oyX = clamp(toWX(0), x + 10, x + width - 10);

  withOpacityState(doc, axisCol.a, () => {
    doc.setDrawColor(axisCol.r, axisCol.g, axisCol.b);
    doc.setFillColor(axisCol.r, axisCol.g, axisCol.b);
    doc.setLineWidth(tLen(1.6));
    doc.setLineDashPattern([], 0);
    doc.setLineCap('round');
    doc.setLineJoin('round');

    if (yMin <= 0 && yMax >= 0) {
      const oxTipX = x + width - 4;
      doc.moveTo(tx(x + 4), ty(oxY));
      doc.lineTo(tx(oxTipX - 8), ty(oxY));
      doc.stroke();
      drawGraphAxisArrowPdf(ctx, oxTipX, oxY, 0);
    }
    if (xMin <= 0 && xMax >= 0) {
      const oyTipY = y + 4;
      doc.moveTo(tx(oyX), ty(y + height - 4));
      doc.lineTo(tx(oyX), ty(oyTipY + 8));
      doc.stroke();
      drawGraphAxisArrowPdf(ctx, oyX, oyTipY, -Math.PI / 2);
    }

    if (showLabels) {
      doc.setLineWidth(tLen(1.2));
      if (yMin <= 0 && yMax >= 0) {
        for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
          if (Math.abs(gx) < 1e-6) continue;
          const wx = toWX(gx);
          if (wx < x + 14 || wx > x + width - 14) continue;
          doc.moveTo(tx(wx), ty(oxY - 2.5));
          doc.lineTo(tx(wx), ty(oxY + 2.5));
        }
      }
      if (xMin <= 0 && xMax >= 0) {
        for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
          if (Math.abs(gy) < 1e-6) continue;
          const wy = toWY(gy);
          if (wy < y + 12 || wy > y + height - 12) continue;
          doc.moveTo(tx(oyX - 2.5), ty(wy));
          doc.lineTo(tx(oyX + 2.5), ty(wy));
        }
      }
      doc.stroke();
    }
  });

  if (showLabels) {
    withOpacityState(doc, 0.8 * axisCol.a, () => {
      doc.setTextColor(axisCol.r, axisCol.g, axisCol.b);
      setSansFont(ctx, false);
      doc.setFontSize(tLen(11));
      for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
        if (Math.abs(gx) < 1e-6) continue;
        const wx = toWX(gx);
        if (wx < x + 14 || wx > x + width - 14) continue;
        doc.text(`${Math.round(gx * 100) / 100}`, tx(wx), ty(oxY + 4), {
          align: 'center',
          baseline: 'top',
        });
      }
      for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
        if (Math.abs(gy) < 1e-6) continue;
        const wy = toWY(gy);
        if (wy < y + 12 || wy > y + height - 12) continue;
        doc.text(`${Math.round(gy * 100) / 100}`, tx(oyX - 6), ty(wy), {
          align: 'right',
          baseline: 'middle',
        });
      }
      if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
        doc.text('O', tx(oyX - 6), ty(oxY + 9), {
          align: 'right',
          baseline: 'middle',
        });
      }
    });
  }

  // Curves & asymptotes (480 samples for ultra-smooth infinite-zoom PDF curves)
  for (const fnCfg of data.functions) {
    const { plotMinX, plotMaxX, isEmpty } = resolveFunctionPlotRange(fnCfg, xMin, xMax);
    if (isEmpty) continue;
    const fnColorStr = printLightMode ? mapColorForPrintLightMode(fnCfg.color) : fnCfg.color;
    const fnCol = parsePdfColor(fnColorStr);
    const evalRes = evaluateFunctionCurve(
      fnCfg.expression,
      plotMinX,
      plotMaxX,
      yMin,
      yMax,
      480,
      detectAsymptotes
    );

    if (detectAsymptotes && (evalRes.verticalAsymptotes.length > 0 || evalRes.horizontalAsymptotes.length > 0)) {
      withOpacityState(doc, 0.55 * fnCol.a, () => {
        doc.setDrawColor(fnCol.r, fnCol.g, fnCol.b);
        doc.setLineWidth(tLen(1.4));
        doc.setLineDashPattern([tLen(6), tLen(5)], 0);
        for (const vx of evalRes.verticalAsymptotes) {
          const cx = tx(toWX(vx));
          doc.moveTo(cx, ty(y));
          doc.lineTo(cx, ty(y + height));
        }
        for (const hy of evalRes.horizontalAsymptotes) {
          const cy = ty(toWY(hy));
          doc.moveTo(tx(x), cy);
          doc.lineTo(tx(x + width), cy);
        }
        doc.stroke();
        doc.setLineDashPattern([], 0);
      });
    }

    withOpacityState(doc, fnCol.a, () => {
      doc.setDrawColor(fnCol.r, fnCol.g, fnCol.b);
      doc.setLineWidth(tLen(2.4));
      doc.setLineCap('round');
      doc.setLineJoin('round');
      doc.setLineDashPattern([], 0);
      for (const seg of evalRes.segments) {
        if (seg.length < 2) continue;
        doc.moveTo(tx(toWX(seg[0].x)), ty(toWY(seg[0].y)));
        for (let i = 1; i < seg.length; i++) {
          doc.lineTo(tx(toWX(seg[i].x)), ty(toWY(seg[i].y)));
        }
        doc.stroke();
      }
    });
  }

  doc.restoreGraphicsState();
}

function drawGraphAxisArrowPdf(
  ctx: VectorPageRenderContext,
  tipX: number,
  tipY: number,
  angle: number
): void {
  const { doc, tx, ty } = ctx;
  const headLen = 12;
  const wingW = headLen * 0.44;
  const notchDist = headLen * 0.68;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const nx = -uy;
  const ny = ux;

  const leftBarbX = tipX - ux * headLen - nx * wingW;
  const leftBarbY = tipY - uy * headLen - ny * wingW;
  const notchX = tipX - ux * notchDist;
  const notchY = tipY - uy * notchDist;
  const rightBarbX = tipX - ux * headLen + nx * wingW;
  const rightBarbY = tipY - uy * headLen + ny * wingW;

  doc.moveTo(tx(tipX), ty(tipY));
  doc.lineTo(tx(leftBarbX), ty(leftBarbY));
  doc.lineTo(tx(notchX), ty(notchY));
  doc.lineTo(tx(rightBarbX), ty(rightBarbY));
  doc.close();
  doc.fill();
}

function renderCalloutFrameToPdf(ctx: VectorPageRenderContext, el: CalloutFrameElement): void {
  const { doc, isDarkBg, printLightMode, tx, ty, tLen } = ctx;
  const { x, y, width: w, height: h } = el;
  const accentStr = printLightMode
    ? mapColorForPrintLightMode(el.color || '#650f12')
    : el.color || '#650f12';
  const accentCol = parsePdfColor(accentStr);
  const title = (el.title ?? '').trim();
  const hasFill = el.fillBackground !== false;
  const cardFillCol = parsePdfColor(
    isDarkBg ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.94)'
  );
  const softTintCol = parsePdfColor(frameHexToRgba(accentStr, isDarkBg ? 0.16 : 0.06));
  const textLightCol = parsePdfColor('#f8fafc');
  const whiteCol = parsePdfColor('#ffffff');

  const fillRoundBox = (bx: number, by: number, bw: number, bh: number, radii: [number, number, number, number], col: ParsedRgba) => {
    withOpacityState(doc, col.a, () => {
      doc.setFillColor(col.r, col.g, col.b);
      traceRoundedRectPathToPdf(doc, tx(bx), ty(by), tLen(bw), tLen(bh), [
        tLen(radii[0]),
        tLen(radii[1]),
        tLen(radii[2]),
        tLen(radii[3]),
      ]);
      doc.fill();
    });
  };

  const strokeRoundBox = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    radii: [number, number, number, number],
    col: ParsedRgba,
    lineW: number,
    dash?: [number, number]
  ) => {
    withOpacityState(doc, col.a, () => {
      doc.setDrawColor(col.r, col.g, col.b);
      doc.setLineWidth(tLen(lineW));
      doc.setLineDashPattern(dash ? [tLen(dash[0]), tLen(dash[1])] : [], 0);
      traceRoundedRectPathToPdf(doc, tx(bx), ty(by), tLen(bw), tLen(bh), [
        tLen(radii[0]),
        tLen(radii[1]),
        tLen(radii[2]),
        tLen(radii[3]),
      ]);
      doc.stroke();
      doc.setLineDashPattern([], 0);
    });
  };

  const drawClippedTitle = (
    text: string,
    cx: number,
    cy: number,
    cw: number,
    ch: number,
    textX: number,
    textY: number,
    fontSize: number,
    textCol: ParsedRgba,
    baseline: 'top' | 'middle'
  ) => {
    if (!text || cw <= 0 || ch <= 0) return;
    doc.saveGraphicsState();
    doc.rect(tx(cx), ty(cy), tLen(cw), tLen(ch), null);
    doc.clip();
    doc.discardPath();
    withOpacityState(doc, textCol.a, () => {
      doc.setTextColor(textCol.r, textCol.g, textCol.b);
      setSansFont(ctx, true);
      doc.setFontSize(tLen(fontSize));
      doc.text(text, tx(textX), ty(textY), { align: 'left', baseline });
    });
    doc.restoreGraphicsState();
  };

  switch (el.style) {
    case 'header-bar': {
      const r = 10;
      const headerH = title ? Math.min(34, Math.max(26, h * 0.28)) : 0;
      if (hasFill) fillRoundBox(x, y, w, h, [r, r, r, r], cardFillCol);
      if (title && headerH > 0) {
        fillRoundBox(x, y, w, headerH, [r, r, 0, 0], accentCol);
        drawClippedTitle(
          title,
          x + 8,
          y,
          Math.max(0, w - 16),
          headerH,
          x + 14,
          y + headerH / 2 + 0.5,
          15,
          whiteCol,
          'middle'
        );
      }
      strokeRoundBox(x, y, w, h, [r, r, r, r], accentCol, 1.8);
      break;
    }

    case 'title-on-border': {
      const r = 10;
      const topOffset = title ? 11 : 0;
      const boxH = Math.max(24, h - topOffset);
      if (hasFill) fillRoundBox(x, y + topOffset, w, boxH, [r, r, r, r], cardFillCol);
      strokeRoundBox(x, y + topOffset, w, boxH, [r, r, r, r], accentCol, 1.8);
      if (title) {
        setSansFont(ctx, true);
        doc.setFontSize(tLen(13.5));
        const textW = doc.getTextWidth(title) / ctx.scaleToPt;
        const pillW = Math.min(Math.max(48, textW + 22), Math.max(48, w - 24));
        const pillH = 24;
        fillRoundBox(x + 14, y, pillW, pillH, [6, 6, 6, 6], accentCol);
        drawClippedTitle(
          title,
          x + 20,
          y,
          Math.max(0, pillW - 12),
          pillH,
          x + 25,
          y + pillH / 2 + 0.5,
          13.5,
          whiteCol,
          'middle'
        );
      }
      break;
    }

    case 'left-bar': {
      if (hasFill) fillRoundBox(x, y, w, h, [0, 8, 8, 0], cardFillCol);
      fillRoundBox(x, y, w, h, [0, 8, 8, 0], softTintCol);
      withOpacityState(doc, accentCol.a, () => {
        doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
        doc.rect(tx(x), ty(y), tLen(Math.min(4.5, w)), tLen(h), 'F');
      });
      if (title) {
        drawClippedTitle(
          title,
          x + 10,
          y + 6,
          Math.max(0, w - 20),
          Math.min(28, h - 10),
          x + 15,
          y + 11,
          15,
          isDarkBg ? textLightCol : accentCol,
          'top'
        );
      }
      break;
    }

    case 'dashed-border': {
      const r = 10;
      if (hasFill) fillRoundBox(x, y, w, h, [r, r, r, r], cardFillCol);
      const borderCol = parsePdfColor(frameHexToRgba(accentStr, isDarkBg ? 0.78 : 0.65));
      strokeRoundBox(x, y, w, h, [r, r, r, r], borderCol, 1.8, [7, 5]);
      if (title) {
        setSansFont(ctx, true);
        doc.setFontSize(tLen(14));
        const textW = doc.getTextWidth(title) / ctx.scaleToPt;
        const badgeW = Math.min(textW + 18, Math.max(40, w - 24));
        const badgeCol = parsePdfColor(frameHexToRgba(accentStr, isDarkBg ? 0.25 : 0.11));
        fillRoundBox(x + 12, y + 10, badgeW, 24, [6, 6, 6, 6], badgeCol);
        withOpacityState(doc, 1, () => {
          const titleCol = isDarkBg ? textLightCol : accentCol;
          doc.setTextColor(titleCol.r, titleCol.g, titleCol.b);
          doc.text(title, tx(x + 21), ty(y + 22.5), { align: 'left', baseline: 'middle' });
        });
      }
      break;
    }

    case 'shadow-card': {
      const r = 8;
      if (hasFill) fillRoundBox(x, y, w, h, [r, r, r, r], cardFillCol);
      const subtleBorder = parsePdfColor(isDarkBg ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)');
      strokeRoundBox(x, y, w, h, [r, r, r, r], subtleBorder, 1);

      doc.saveGraphicsState();
      traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), [
        tLen(r),
        tLen(r),
        tLen(r),
        tLen(r),
      ]);
      doc.clip();
      doc.discardPath();
      doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
      doc.rect(tx(x), ty(y), tLen(w), tLen(3.5), 'F');
      doc.restoreGraphicsState();

      if (title) {
        drawClippedTitle(
          title,
          x + 12,
          y + 8,
          Math.max(0, w - 24),
          26,
          x + 15,
          y + 12,
          15,
          isDarkBg ? textLightCol : accentCol,
          'top'
        );
      }
      break;
    }

    case 'corner-tag': {
      const r = 10;
      if (hasFill) fillRoundBox(x, y, w, h, [r, r, r, r], cardFillCol);
      if (title) {
        doc.saveGraphicsState();
        traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), [
          tLen(r),
          tLen(r),
          tLen(r),
          tLen(r),
        ]);
        doc.clip();
        doc.discardPath();
        setSansFont(ctx, true);
        doc.setFontSize(tLen(13.5));
        const textW = doc.getTextWidth(title) / ctx.scaleToPt;
        const tagW = Math.min(textW + 30, Math.max(56, w - 16));
        const tagH = 26;
        doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
        doc.moveTo(tx(x), ty(y));
        doc.lineTo(tx(x + tagW), ty(y));
        doc.lineTo(tx(x + tagW - 10), ty(y + tagH));
        doc.lineTo(tx(x), ty(y + tagH));
        doc.close();
        doc.fill();

        doc.setTextColor(255, 255, 255);
        doc.text(title, tx(x + 12), ty(y + tagH / 2 + 0.5), {
          align: 'left',
          baseline: 'middle',
        });
        doc.restoreGraphicsState();
      }
      const tagBorder = parsePdfColor(frameHexToRgba(accentStr, 0.8));
      strokeRoundBox(x, y, w, h, [r, r, r, r], tagBorder, 1.6);
      break;
    }
  }
}

function renderCurtainToPdf(ctx: VectorPageRenderContext, el: CurtainElement): void {
  const { doc, tx, ty, tLen } = ctx;
  const col = parsePdfColor(el.color);
  const borderCol = parsePdfColor('#881337');

  withOpacityState(doc, col.a, () => {
    doc.setFillColor(col.r, col.g, col.b);
    doc.setDrawColor(borderCol.r, borderCol.g, borderCol.b);
    doc.setLineWidth(tLen(2));
    traceRoundedRectPathToPdf(doc, tx(el.x), ty(el.y), tLen(el.width), tLen(el.height), [
      tLen(10),
      tLen(10),
      tLen(10),
      tLen(10),
    ]);
    doc.fillStroke();
  });

  // Diagonal stripes clipped inside curtain rounded box
  doc.saveGraphicsState();
  traceRoundedRectPathToPdf(doc, tx(el.x), ty(el.y), tLen(el.width), tLen(el.height), [
    tLen(10),
    tLen(10),
    tLen(10),
    tLen(10),
  ]);
  doc.clip();
  doc.discardPath();
  setDocOpacity(doc, 0.14);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(tLen(2));
  for (let d = -el.height; d < el.width + el.height; d += 22) {
    doc.moveTo(tx(el.x + d), ty(el.y));
    doc.lineTo(tx(el.x + d + el.height), ty(el.y + el.height));
  }
  doc.stroke();
  doc.restoreGraphicsState();

  const barW = Math.min(84, el.width * 0.45);
  const barH = 6;
  doc.setFillColor(159, 18, 57);
  traceRoundedRectPathToPdf(
    doc,
    tx(el.x + el.width / 2 - barW / 2),
    ty(el.y + 6),
    tLen(barW),
    tLen(barH),
    [tLen(3), tLen(3), tLen(3), tLen(3)]
  );
  doc.fill();
  traceRoundedRectPathToPdf(
    doc,
    tx(el.x + el.width / 2 - barW / 2),
    ty(el.y + el.height - 12),
    tLen(barW),
    tLen(barH),
    [tLen(3), tLen(3), tLen(3), tLen(3)]
  );
  doc.fill();

  if (el.label && el.height >= 44) {
    const labelText = el.label;
    withOpacityState(doc, 0.72, () => {
      doc.setTextColor(226, 232, 240);
      setSansFont(ctx, true);
      doc.setFontSize(tLen(12));
      doc.text(labelText, tx(el.x + el.width / 2), ty(el.y + el.height / 2), {
        align: 'center',
        baseline: 'middle',
      });
    });
  }
}

async function renderLatexToPdf(ctx: VectorPageRenderContext, el: LatexElement): Promise<void> {
  if (el.renderMode === 'tikz' && el.compiledSvg) {
    const withWhiteBg = ctx.printLightMode ? true : el.tikzTransparentBg === false;
    const invertDarkInk =
      !ctx.printLightMode &&
      (el.tikzTransparentBg ?? true) &&
      (el.tikzInvertOnDark ?? true);
    const rendered = await renderSvgElementToPdf(
      ctx,
      el.compiledSvg,
      el.x,
      el.y,
      el.width,
      el.height,
      withWhiteBg,
      invertDarkInk
    );
    if (rendered) return;
  }

  const { doc, printLightMode, tx, ty, tLen } = ctx;
  const colorStr = printLightMode ? mapColorForPrintLightMode(el.color) : el.color;
  const sourceText =
    el.renderMode === 'problem' && el.problemConfig
      ? parseLatexQuestions(el.content)
          .map((q, i) => {
            const title = i === 0 ? el.problemConfig?.title || 'Câu 1' : `Câu ${i + 1}`;
            const opts = q.choices.map((c) => `${c.label}. ${c.text}`).join('   ');
            return [
              `${title}. ${q.stem}`,
              opts,
              el.problemConfig?.showAnswer && q.shortAnswer ? `Đáp số: ${q.shortAnswer}` : '',
              el.problemConfig?.showSolution && q.solution ? `Lời giải: ${q.solution}` : '',
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n\n')
      : el.content;

  const frameStyle = el.renderMode === 'latex' || el.renderMode === undefined ? el.textFrameStyle : undefined;
  const hasFrame = Boolean(frameStyle && frameStyle !== 'none');
  const readable = formatLatexToReadableUnicode(sourceText);

  if (hasFrame && frameStyle) {
    const accentStr = el.textFrameAccent || DEFAULT_TEXT_FRAME_ACCENT;
    const accentCol = parsePdfColor(accentStr);
    const x = el.x;
    const y = el.y;
    const w = Math.max(60, el.width);
    const h = Math.max(24, el.height);
    const radii: [number, number, number, number] =
      frameStyle === 'left-bar'
        ? [0, 8, 8, 0]
        : frameStyle === 'shadow-card'
          ? [8, 8, 8, 8]
          : [10, 10, 10, 10];
    const ptRadii: [number, number, number, number] = [
      tLen(radii[0]),
      tLen(radii[1]),
      tLen(radii[2]),
      tLen(radii[3]),
    ];

    doc.setFillColor(255, 255, 255);
    traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), ptRadii);
    doc.fill();

    if (frameStyle === 'left-bar' || frameStyle === 'title-on-border') {
      const tint = parsePdfColor(hexToRgba(accentStr, 0.07));
      withOpacityState(doc, tint.a, () => {
        doc.setFillColor(tint.r, tint.g, tint.b);
        traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), ptRadii);
        doc.fill();
      });
    }

    if (frameStyle === 'left-bar') {
      withOpacityState(doc, accentCol.a, () => {
        doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
        doc.rect(tx(x), ty(y), tLen(4), tLen(h), 'F');
      });
    } else if (frameStyle === 'dashed-border') {
      const dashCol = parsePdfColor(hexToRgba(accentStr, 0.45));
      withOpacityState(doc, dashCol.a, () => {
        doc.setDrawColor(dashCol.r, dashCol.g, dashCol.b);
        doc.setLineWidth(tLen(1.5));
        doc.setLineDashPattern([tLen(6), tLen(4)], 0);
        traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), ptRadii);
        doc.stroke();
        doc.setLineDashPattern([], 0);
      });
    } else if (frameStyle === 'shadow-card') {
      withOpacityState(doc, 0.08, () => {
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(tLen(1));
        traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), ptRadii);
        doc.stroke();
      });
      withOpacityState(doc, accentCol.a, () => {
        doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
        doc.rect(tx(x), ty(y), tLen(w), tLen(3), 'F');
      });
    } else {
      withOpacityState(doc, accentCol.a, () => {
        doc.setDrawColor(accentCol.r, accentCol.g, accentCol.b);
        doc.setLineWidth(tLen(1.5));
        traceRoundedRectPathToPdf(doc, tx(x), ty(y), tLen(w), tLen(h), ptRadii);
        doc.stroke();
        if (frameStyle === 'header-bar') {
          doc.setFillColor(accentCol.r, accentCol.g, accentCol.b);
          doc.rect(tx(x), ty(y), tLen(w), tLen(5), 'F');
        }
      });
    }
  }

  const resolvedColor = resolveFramedTextColor(colorStr, frameStyle);
  const textCol = parsePdfColor(resolvedColor);
  const padX = hasFrame ? 16 : 8;
  const padY = hasFrame ? 10 : 4;
  const boxW = Math.max(60, el.width);
  const maxWPt = tLen(hasFrame ? Math.max(60, el.width - padX * 2) : Math.max(180, el.width + 24));
  const align = el.textAlign ?? 'left';
  const lineH = el.fontSize * 1.45;
  const paragraphs = readable.split('\n');
  const cursorXPt =
    align === 'center'
      ? tx(el.x + boxW / 2)
      : align === 'right'
        ? tx(el.x + boxW - padX)
        : tx(el.x + padX);
  let cursorY = el.y + padY;

  withOpacityState(doc, textCol.a, () => {
    doc.setTextColor(textCol.r, textCol.g, textCol.b);
    setSansFont(ctx, hasFrame);
    doc.setFontSize(tLen(el.fontSize));

    for (const para of paragraphs) {
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (doc.getTextWidth(test) > maxWPt && line) {
          doc.text(line, cursorXPt, ty(cursorY), { align, baseline: 'top' });
          cursorY += lineH;
          line = word;
        } else {
          line = test;
        }
      }
      if (line) {
        doc.text(line, cursorXPt, ty(cursorY), { align, baseline: 'top' });
        cursorY += lineH;
      }
    }
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  const buf = await blob.arrayBuffer();
  const mime = blob.type || 'image/png';
  return `data:${mime};base64,${arrayBufferToBase64(buf)}`;
}

async function renderImageToPdf(
  ctx: VectorPageRenderContext,
  el: ImageElement,
  loadAssetBlob: (assetId: string) => Promise<Blob | null>,
  pdfElementCount = 1
): Promise<void> {
  const { doc, printLightMode, tx, ty, tLen } = ctx;
  const effectiveMode: ImageFilterMode =
    printLightMode && el.filterMode === 'smart-invert' ? 'transparent-white' : el.filterMode;

  let blob: Blob | null = null;
  if (el.pdfSource) {
    const pdfBlob = await loadAssetBlob(el.pdfSource.pdfAssetId);
    if (!pdfBlob) return;
    const { renderPdfSourceToBlob } = await import('../pdf-snipper/pdfLoader');
    // Cap per-page pixel resolution proportionally on large multi-page PDF decks to prevent jsPDF string/memory exhaustion
    const maxTierPx = pdfElementCount >= 20 ? 1800 : pdfElementCount >= 8 ? 2200 : 2800;
    const targetMaxPx = Math.min(maxTierPx, Math.ceil(Math.max(el.width, el.height) * 3));
    // Opaque white-background PDF pages embed as compact JPEG (DCTDecode) instead of huge raw PNG streams
    const mimeType = effectiveMode === 'original' ? 'image/jpeg' : 'image/png';
    blob = await renderPdfSourceToBlob(pdfBlob, el.pdfSource, targetMaxPx, effectiveMode, mimeType, 0.9);
  } else {
    blob = await loadAssetBlob(el.assetId);
  }
  if (!blob) return;

  const px = tx(el.x);
  const py = ty(el.y);
  const pw = tLen(el.width);
  const ph = tLen(el.height);
  const imageAlias = el.pdfSource
    ? `pdf_${el.pdfSource.pdfAssetId}_p${el.pdfSource.pageNumber}_${effectiveMode}`
    : el.assetId
      ? `img_${el.assetId}_${effectiveMode}`
      : undefined;

  // Original unfiltered & unrotated image (or already-filtered PDF render): embed directly without canvas resampling
  if ((effectiveMode === 'original' || Boolean(el.pdfSource)) && el.rotation === 0) {
    const dataUrl = await blobToDataUrl(blob);
    const fmt = blob.type.toLowerCase().includes('jpeg') || blob.type.toLowerCase().includes('jpg')
      ? 'JPEG'
      : 'PNG';
    doc.addImage(dataUrl, fmt, px, py, pw, ph, imageAlias, fmt === 'PNG' ? 'FAST' : 'NONE');
    return;
  }

  if (typeof document === 'undefined') return;
  const bmp = await createFilteredImageBitmap(blob, effectiveMode);
  try {
    const natW = (bmp as { naturalWidth?: number; width: number }).naturalWidth;
    const natH = (bmp as { naturalHeight?: number; height: number }).naturalHeight;
    const bmpW = natW && natW > 0 ? natW : (bmp as { width: number }).width;
    const bmpH = natH && natH > 0 ? natH : (bmp as { height: number }).height;
    if (el.rotation !== 0) {
      const cosA = Math.abs(Math.cos(el.rotation));
      const sinA = Math.abs(Math.sin(el.rotation));
      const rotWorldW = el.width * cosA + el.height * sinA;
      const rotWorldH = el.width * sinA + el.height * cosA;
      const scaleNative = Math.max(bmpW / Math.max(1, el.width), bmpH / Math.max(1, el.height), 1);

      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = Math.max(1, Math.round(rotWorldW * scaleNative));
      rotCanvas.height = Math.max(1, Math.round(rotWorldH * scaleNative));
      const rotCtx = rotCanvas.getContext('2d');
      if (rotCtx) {
        rotCtx.imageSmoothingEnabled = true;
        rotCtx.imageSmoothingQuality = 'high';
        rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
        rotCtx.rotate(el.rotation);
        rotCtx.drawImage(
          bmp,
          (-el.width * scaleNative) / 2,
          (-el.height * scaleNative) / 2,
          el.width * scaleNative,
          el.height * scaleNative
        );
        const rotDataUrl = rotCanvas.toDataURL('image/png');
        rotCanvas.width = 0;
        rotCanvas.height = 0;
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        doc.addImage(
          rotDataUrl,
          'PNG',
          tx(cx - rotWorldW / 2),
          ty(cy - rotWorldH / 2),
          tLen(rotWorldW),
          tLen(rotWorldH),
          undefined,
          'FAST'
        );
      }
    } else {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = Math.max(1, bmpW);
      outCanvas.height = Math.max(1, bmpH);
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.drawImage(bmp, 0, 0, outCanvas.width, outCanvas.height);

      const pngDataUrl = outCanvas.toDataURL('image/png');
      outCanvas.width = 0;
      outCanvas.height = 0;
      doc.addImage(pngDataUrl, 'PNG', px, py, pw, ph, imageAlias, 'FAST');
    }
  } finally {
    if ('close' in bmp && typeof bmp.close === 'function') {
      bmp.close();
    }
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
