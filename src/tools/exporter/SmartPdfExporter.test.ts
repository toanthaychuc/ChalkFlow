import { jsPDF } from 'jspdf';
import { describe, expect, it } from 'vitest';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  type BackgroundConfig,
  type BoardElement,
  type FunctionGraphElement,
  type GeometryElement,
  type StrokeElement,
  type VariationTableElement,
} from '../../types/scene';
import type { BoardRecord } from '../../types/storage';

const TEST_BACKGROUND: BackgroundConfig = {
  preset: 'whiteboard',
  color: '#ffffff',
  gridType: 'square',
  gridSpacing: 32,
  gridOpacity: 0.25,
  showA4Guides: true,
};
import { mapColorForPrintLightMode } from './ExportRenderer';
import { computePngExportScale } from './PngExporter';
import {
  computeSmartPageBreaks,
  exportBoardToSmartPdf,
  resolveBoardPdfOrientation,
} from './SmartPdfExporter';
import { renderBoardPageToVectorPdf } from './VectorPdfRenderer';

function makeBoxElement(id: string, minY: number, maxY: number): VariationTableElement {
  return {
    id,
    type: 'variation-table',
    zIndex: 1,
    x: 50,
    y: minY,
    width: 400,
    height: maxY - minY,
    color: '#f8fafc',
    data: {
      kind: 'sign',
      xLabel: 'x',
      yPrimeLabel: "f'(x)",
      yLabel: 'y',
      columns: [
        { xText: '-vc', yPrimeAtX: '', yText: '' },
        { xText: '+vc', yPrimeAtX: '', yText: '' },
      ],
      intervals: [{ sign: '+', trend: 'up' }],
    },
    bbox: { minX: 50, minY, maxX: 450, maxY },
  };
}

describe('SmartPdfExporter & High-DPI PngExporter', () => {
  it('shifts page break away from an element straddling ideal A4 boundary', () => {
    // Ideal page height = 1000. Block A ends at 920; Block B starts at 950 and ends at 1120 (straddles y=1000!).
    const elements: BoardElement[] = [
      makeBoxElement('el_1', 100, 920),
      makeBoxElement('el_2', 950, 1120),
    ];

    const slices = computeSmartPageBreaks(elements, 0, 1300, 1000, 150);
    expect(slices.length).toBe(2);
    // Cut should be shifted into the [920, 950] whitespace gap so el_2 stays intact on page 2
    expect(slices[0].yEnd).toBeGreaterThanOrEqual(920);
    expect(slices[0].yEnd).toBeLessThanOrEqual(950);
    expect(slices[1].yStart).toBe(slices[0].yEnd);
  });

  it('maps bright chalk colors to dark print ink in Print Light Mode', () => {
    expect(mapColorForPrintLightMode('#f8fafc')).toBe('#0f172a');
    expect(mapColorForPrintLightMode('#0f172a')).toBe('#0f172a');
    const yellowPrint = mapColorForPrintLightMode('#fde047');
    expect(yellowPrint.startsWith('rgb(')).toBe(true);
  });

  it('computes high-DPI PNG scale (4x, 6x, 8x) without clipping standard A4 boards down to 1x', () => {
    expect(computePngExportScale(A4_PAGE_WIDTH, A4_PAGE_HEIGHT, 6)).toBe(6);
    expect(computePngExportScale(A4_PAGE_WIDTH, A4_PAGE_HEIGHT, 8)).toBe(8);
    expect(computePngExportScale(A4_PAGE_WIDTH, A4_PAGE_HEIGHT, 4)).toBe(4);
    // Huge tall board clamps safely under maxDimensionPx=15000 & maxAreaPx=140M
    const capped = computePngExportScale(800, 6000, 6);
    expect(capped).toBeGreaterThan(2.4);
    expect(capped).toBeLessThanOrEqual(2.5);
  });

  it('renders strokes, geometry, function graphs, and variation tables as true PDF vectors (zero raster JPEG)', async () => {
    const stroke: StrokeElement = {
      id: 'st_1',
      type: 'stroke',
      zIndex: 1,
      tool: 'pen',
      penStyle: 'fountain',
      fountainContrast: 0.8,
      points: [
        { x: 60, y: 120, pressure: 0.4 },
        { x: 110, y: 90, pressure: 0.7 },
        { x: 160, y: 150, pressure: 0.85 },
        { x: 220, y: 130, pressure: 0.5 },
      ],
      color: '#1e293b',
      size: 4,
      opacity: 1,
      dashed: false,
      pressureEnabled: true,
      bbox: { minX: 55, minY: 85, maxX: 225, maxY: 155 },
    };

    const geo: GeometryElement = {
      id: 'geo_1',
      type: 'geometry',
      kind: 'polygon',
      zIndex: 2,
      vertices: [
        { id: 'v1', x: 300, y: 100, label: 'A' },
        { id: 'v2', x: 420, y: 100, label: 'B' },
        { id: 'v3', x: 360, y: 210, label: 'C' },
      ],
      edges: [
        { from: 'v1', to: 'v2', arrowEnd: true },
        { from: 'v2', to: 'v3', dashed: true },
        { from: 'v3', to: 'v1' },
      ],
      color: '#0f172a',
      strokeWidth: 2,
      showVertexDots: true,
      bbox: { minX: 290, minY: 80, maxX: 430, maxY: 220 },
    };

    const graph: FunctionGraphElement = {
      id: 'fg_1',
      type: 'function-graph',
      zIndex: 3,
      x: 60,
      y: 260,
      width: 300,
      height: 220,
      axisColor: '#0f172a',
      data: {
        functions: [{ id: 'f1', expression: 'x^2 - 1', color: '#dc2626' }],
        xMin: -3,
        xMax: 3,
        yMin: -2,
        yMax: 4,
        showGrid: true,
        showLabels: true,
        detectAsymptotes: true,
      },
      bbox: { minX: 60, minY: 260, maxX: 360, maxY: 480 },
    };

    const vtable = makeBoxElement('vt_1', 520, 660);

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
      compress: false,
    });

    await renderBoardPageToVectorPdf({
      doc,
      elements: [stroke, geo, graph, vtable],
      background: TEST_BACKGROUND,
      region: { minX: 0, minY: 0, maxX: A4_PAGE_WIDTH, maxY: A4_PAGE_HEIGHT },
      pdfW: doc.internal.pageSize.getWidth(),
      pdfH: doc.internal.pageSize.getHeight(),
      printLightMode: true,
      loadAssetBlob: async () => null,
    });

    const rawPdf = doc.output();
    // Must emit vector cubic Bezier curves (' c') and fills ('\nf'), and NEVER rasterize the page as JPEG (/DCTDecode) or Image XObject
    expect(rawPdf).toContain(' c\n');
    expect(rawPdf).toContain('\nf\n');
    expect(rawPdf).toContain('\nS\n');
    expect(rawPdf).not.toContain('/DCTDecode');
    expect(rawPdf).not.toContain('/Subtype /Image');

    // End-to-end multi-element PDF blob export
    const board: BoardRecord = {
      id: 'b_vec',
      folderId: 'f_1',
      title: 'Bài giảng Vector',
      createdAt: 1,
      updatedAt: 1,
      spaceMode: 'a4-vertical',
      background: TEST_BACKGROUND,
      camera: { x: 0, y: 0, zoom: 1 },
      elements: [stroke, geo, graph, vtable],
    };
    const exported = await exportBoardToSmartPdf(board, {
      orientation: 'portrait',
      printLightMode: true,
    });
    expect(exported.pageCount).toBe(1);
    expect(exported.blob.type).toContain('pdf');
    expect(exported.blob.size).toBeGreaterThan(500);
  });

  it('merges imported PDF pages as 100% lossless vector XObjects without rasterizing them to JPEG/PNG', async () => {
    const { PDFDocument } = await import('pdf-lib');
    // Build a 2-page pure-vector source PDF using pdf-lib
    const srcPdf = await PDFDocument.create();
    const p1 = srcPdf.addPage([595, 842]);
    p1.drawText('Cau 1: De thi vector goc', { x: 48, y: 760, size: 18 });
    const p2 = srcPdf.addPage([595, 842]);
    p2.drawText('Cau 2: Trang thu hai', { x: 48, y: 760, size: 18 });
    const srcBytes = await srcPdf.save();
    const srcBlob = new Blob([new Uint8Array(srcBytes)], { type: 'application/pdf' });

    const board: BoardRecord = {
      id: 'b_pdf_vec',
      folderId: 'f_1',
      title: 'Đề PDF Vector',
      createdAt: 1,
      updatedAt: 1,
      spaceMode: 'a4-vertical',
      background: TEST_BACKGROUND,
      camera: { x: 0, y: 0, zoom: 1 },
      elements: [
        {
          id: 'pdf_p1',
          type: 'image',
          zIndex: 1,
          assetId: '',
          pdfSource: { pdfAssetId: 'ast_src_pdf', pageNumber: 1 },
          locked: true,
          x: 0,
          y: 0,
          width: A4_PAGE_WIDTH,
          height: A4_PAGE_HEIGHT,
          rotation: 0,
          filterMode: 'original',
          bbox: { minX: 0, minY: 0, maxX: A4_PAGE_WIDTH, maxY: A4_PAGE_HEIGHT },
        },
        {
          id: 'pdf_p2',
          type: 'image',
          zIndex: 2,
          assetId: '',
          pdfSource: { pdfAssetId: 'ast_src_pdf', pageNumber: 2 },
          locked: true,
          x: 0,
          y: A4_PAGE_HEIGHT,
          width: A4_PAGE_WIDTH,
          height: A4_PAGE_HEIGHT,
          rotation: 0,
          filterMode: 'original',
          bbox: {
            minX: 0,
            minY: A4_PAGE_HEIGHT,
            maxX: A4_PAGE_WIDTH,
            maxY: A4_PAGE_HEIGHT * 2,
          },
        },
        {
          id: 'ink_1',
          type: 'stroke',
          zIndex: 3,
          tool: 'pen',
          points: [
            { x: 100, y: 120, pressure: 0.5 },
            { x: 240, y: 180, pressure: 0.5 },
          ],
          color: '#dc2626',
          size: 3,
          opacity: 1,
          dashed: false,
          pressureEnabled: false,
          bbox: { minX: 98, minY: 118, maxX: 242, maxY: 182 },
        },
      ],
    };

    const res = await exportBoardToSmartPdf(board, {
      orientation: 'portrait',
      printLightMode: true,
      loadAssetBlob: async (id) => (id === 'ast_src_pdf' ? srcBlob : null),
    });

    expect(res.pageCount).toBe(2);
    const outBytes = new Uint8Array(await res.blob.arrayBuffer());
    const outPdf = await PDFDocument.load(outBytes);
    expect(outPdf.getPageCount()).toBe(2);

    // Must contain original PDF text operators/streams and zero raster Image XObjects
    const rawLatin = Buffer.from(outBytes).toString('latin1');
    expect(rawLatin).not.toContain('/Subtype /Image');
    expect(rawLatin).not.toContain('/DCTDecode');

    // Orientation auto-follows current writing sheet mode & bounds
    expect(resolveBoardPdfOrientation(board)).toBe('portrait');
    expect(
      resolveBoardPdfOrientation({
        ...board,
        spaceMode: 'infinite',
        elements: [makeBoxElement('wide', 0, 200)],
      })
    ).toBe('landscape');
  });
});
