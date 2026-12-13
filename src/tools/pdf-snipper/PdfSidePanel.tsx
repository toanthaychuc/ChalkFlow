import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  FileStack,
  FileUp,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PdfSourceRef } from '../../types/scene';
import { BACKGROUND_PRESETS } from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import {
  clearBoardPdfAttachment,
  getBoardAttachment,
  loadAssetBlob,
  saveAssetBlob,
  saveBoardPdfAttachment,
} from '../../storage/db/boardRepository';
import {
  getSlideMotionStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import {
  getPdfPageBaseSize,
  loadPdfFromBlob,
  loadPdfFromFile,
  renderPdfPageToCanvas,
  snipPdfPageRegion,
  type PdfDocumentProxy,
} from './pdfLoader';

export interface PdfImportPageDescriptor {
  pdfSource: PdfSourceRef;
  width: number;
  height: number;
  pageNumber: number;
}

interface PdfSidePanelProps {
  open: boolean;
  onClose: () => void;
  onSnipImage: (blob: Blob, width: number, height: number) => void;
  onSnipPdf?: (pdfSource: PdfSourceRef, baseWidth: number, baseHeight: number) => void;
  onImportPagesToA4: (pages: PdfImportPageDescriptor[]) => Promise<void>;
}

export const PdfSidePanel: React.FC<PdfSidePanelProps> = ({
  open,
  onClose,
  onSnipImage,
  onSnipPdf,
  onImportPagesToA4,
}) => {
  const { background, boardId } = useAppStore();
  const boardKey = boardId || '__global__';
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open);

  const [pdfDoc, setPdfDoc] = useState<PdfDocumentProxy | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [pageBaseSize, setPageBaseSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [viewportBox, setViewportBox] = useState<{ width: number; height: number }>({
    width: 560,
    height: 780,
  });
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [snipMode, setSnipMode] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dragBox, setDragBox] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);

  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const persistedAssetIdRef = useRef<string | null>(null);
  const loadedForBoardRef = useRef<string | null>(null);
  const latestMetaRef = useRef<{
    boardKey: string;
    assetId: string | null;
    fileName: string;
    pageNum: number;
    zoomMultiplier: number;
  }>({
    boardKey,
    assetId: null,
    fileName: '',
    pageNum: 1,
    zoomMultiplier: 1,
  });

  useEffect(() => {
    const onResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = viewportContainerRef.current;
    if (!el || !mounted || !open) return;
    const updateSize = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w <= 0 || h <= 0) return;
      setViewportBox((prev) =>
        Math.abs(prev.width - w) >= 4 || Math.abs(prev.height - h) >= 4
          ? { width: w, height: h }
          : prev
      );
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [mounted, open, pdfDoc]);

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    void getPdfPageBaseSize(pdfDoc, pageNum).then((sz) => {
      if (!cancelled) {
        setPageBaseSize(sz);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  // Fit 1 full A4 page cleanly to the available panel viewport height & width (quantized to prevent jitter)
  const rawFitScale = Math.max(
    0.25,
    Math.min(
      Math.max(100, viewportBox.width - 8) / Math.max(1, pageBaseSize.width),
      Math.max(100, viewportBox.height - 8) / Math.max(1, pageBaseSize.height)
    )
  );
  const effectiveFitScale = Math.max(0.25, Math.floor(rawFitScale * 100) / 100);
  const activeScale = effectiveFitScale * zoomMultiplier;

  useEffect(() => {
    if (!mounted || !open || !pdfDoc || !pageCanvasRef.current) return;
    let cancelled = false;
    void renderPdfPageToCanvas(
      pdfDoc,
      pageNum,
      pageCanvasRef.current,
      activeScale,
      () => cancelled
    );
    return () => {
      cancelled = true;
    };
  }, [mounted, open, pdfDoc, pageNum, activeScale]);

  useEffect(() => {
    latestMetaRef.current = {
      boardKey,
      assetId: persistedAssetIdRef.current,
      fileName,
      pageNum,
      zoomMultiplier,
    };
  }, [boardKey, fileName, pageNum, zoomMultiplier]);

  // Restore saved PDF from IndexedDB per board whenever panel mounts or board changes
  useEffect(() => {
    let cancelled = false;
    loadedForBoardRef.current = null;
    void (async () => {
      try {
        const rec = await getBoardAttachment(boardKey);
        if (cancelled) return;
        if (rec?.pdfAssetId) {
          const blob = await loadAssetBlob(rec.pdfAssetId);
          if (cancelled) return;
          if (blob) {
            const doc = await loadPdfFromBlob(blob);
            if (cancelled) return;
            const restoredPage = Math.max(1, Math.min(doc.numPages, rec.pdfPage ?? 1));
            const restoredZoom = Math.max(0.6, Math.min(2.6, rec.pdfZoom ?? 1));
            persistedAssetIdRef.current = rec.pdfAssetId;
            setPdfDoc(doc);
            setFileName(rec.pdfFileName || 'Đề bài PDF');
            setNumPages(doc.numPages);
            setPageNum(restoredPage);
            setZoomMultiplier(restoredZoom);
            loadedForBoardRef.current = boardKey;
            return;
          }
        }
      } catch {
        // Ignore corrupted or missing persisted PDF
      }
      if (!cancelled) {
        persistedAssetIdRef.current = null;
        setPdfDoc(null);
        setFileName('');
        setNumPages(0);
        setPageNum(1);
        setZoomMultiplier(1);
        loadedForBoardRef.current = boardKey;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [boardKey]);

  // Persist current PDF page / zoom changes while loaded (kept until user explicitly deletes)
  useEffect(() => {
    if (loadedForBoardRef.current !== boardKey || !persistedAssetIdRef.current) return;
    const assetId = persistedAssetIdRef.current;
    const timer = window.setTimeout(() => {
      void saveBoardPdfAttachment(boardKey, {
        pdfAssetId: assetId,
        pdfFileName: fileName,
        pdfPage: pageNum,
        pdfZoom: zoomMultiplier,
      });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [boardKey, fileName, pageNum, zoomMultiplier]);

  useEffect(() => {
    const flushNow = () => {
      const m = latestMetaRef.current;
      if (loadedForBoardRef.current !== m.boardKey || !m.assetId) return;
      void saveBoardPdfAttachment(m.boardKey, {
        pdfAssetId: m.assetId,
        pdfFileName: m.fileName,
        pdfPage: m.pageNum,
        pdfZoom: m.zoomMultiplier,
      });
    };
    window.addEventListener('beforeunload', flushNow);
    window.addEventListener('pagehide', flushNow);
    return () => {
      flushNow();
      window.removeEventListener('beforeunload', flushNow);
      window.removeEventListener('pagehide', flushNow);
    };
  }, []);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  // Derive default panel width solely from windowSize & page aspect (never viewportBox) so
  // ResizeObserver and panel width can never enter an oscillation feedback loop.
  const pageAspect = pageBaseSize.width / Math.max(1, pageBaseSize.height);
  const estViewportH = Math.max(320, windowSize.height - 48 - 146);
  const idealWidthForFullPage = Math.round(estViewportH * pageAspect) + 8;
  const maxAllowedPanelW = Math.round(windowSize.width * 0.60);
  const panelWidthPx =
    customWidth !== null
      ? Math.max(380, Math.min(maxAllowedPanelW, customWidth))
      : Math.max(460, Math.min(maxAllowedPanelW, idealWidthForFullPage));

  const handleResizeDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = panelWidthPx;
    const onMove = (ev: PointerEvent) => {
      const delta = startX - ev.clientX;
      setCustomWidth(Math.max(380, Math.min(Math.round(window.innerWidth * 0.72), startWidth + delta)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleOpenFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const doc = await loadPdfFromFile(file);
      const savedAsset = await saveAssetBlob(file, 0, 0);
      persistedAssetIdRef.current = savedAsset.id;
      loadedForBoardRef.current = boardKey;
      setPdfDoc(doc);
      setFileName(file.name);
      setNumPages(doc.numPages);
      setPageNum(1);
      setZoomMultiplier(1);
      await saveBoardPdfAttachment(boardKey, {
        pdfAssetId: savedAsset.id,
        pdfFileName: file.name,
        pdfPage: 1,
        pdfZoom: 1,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePdf = async () => {
    setDragBox(null);
    persistedAssetIdRef.current = null;
    setPdfDoc(null);
    setFileName('');
    setNumPages(0);
    setPageNum(1);
    setZoomMultiplier(1);
    await clearBoardPdfAttachment(boardKey);
  };

  const handleImportPages = async (allPages: boolean) => {
    if (!pdfDoc) return;
    setBusy(true);
    try {
      let pdfAssetId = persistedAssetIdRef.current;
      if (!pdfAssetId) {
        const rec = await getBoardAttachment(boardKey);
        pdfAssetId = rec?.pdfAssetId ?? null;
        if (pdfAssetId) {
          persistedAssetIdRef.current = pdfAssetId;
        }
      }
      if (!pdfAssetId) return;

      const targetPages = allPages
        ? Array.from({ length: numPages }, (_, idx) => idx + 1)
        : [pageNum];
      const pages: PdfImportPageDescriptor[] = [];
      for (const p of targetPages) {
        const sz = await getPdfPageBaseSize(pdfDoc, p);
        pages.push({
          pdfSource: { pdfAssetId, pageNumber: p },
          width: sz.width,
          height: sz.height,
          pageNumber: p,
        });
      }
      if (pages.length > 0) {
        await onImportPagesToA4(pages);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!snipMode || !pdfDoc) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragBox({ x0: x, y0: y, x1: x, y1: y });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragBox) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setDragBox({
      ...dragBox,
      x1: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y1: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    });
  };

  const handleCanvasPointerUp = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragBox || !pdfDoc) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const minX = Math.min(dragBox.x0, dragBox.x1);
    const minY = Math.min(dragBox.y0, dragBox.y1);
    const w = Math.abs(dragBox.x1 - dragBox.x0);
    const h = Math.abs(dragBox.y1 - dragBox.y0);
    setDragBox(null);

    if (w < 14 || h < 14) return;
    const normRect = {
      x: Math.max(0, Math.min(1, minX / rect.width)),
      y: Math.max(0, Math.min(1, minY / rect.height)),
      w: Math.max(0.01, Math.min(1, w / rect.width)),
      h: Math.max(0.01, Math.min(1, h / rect.height)),
    };
    const pdfAssetId = persistedAssetIdRef.current;
    if (pdfAssetId && onSnipPdf) {
      onSnipPdf(
        { pdfAssetId, pageNumber: pageNum, cropNorm: normRect },
        normRect.w * pageBaseSize.width,
        normRect.h * pageBaseSize.height
      );
      return;
    }

    setBusy(true);
    try {
      const res = await snipPdfPageRegion(pdfDoc, pageNum, normRect);
      if (res) {
        onSnipImage(res.blob, res.width, res.height);
      }
    } finally {
      setBusy(false);
    }
  };

  const selectionRect = dragBox
    ? {
        left: Math.min(dragBox.x0, dragBox.x1),
        top: Math.min(dragBox.y0, dragBox.y1),
        width: Math.abs(dragBox.x1 - dragBox.x0),
        height: Math.abs(dragBox.y1 - dragBox.y0),
      }
    : null;

  return (
    <aside
      data-chalkflow-ui="true"
      style={{
        ...getSlideMotionStyle('right', visible, targetFps),
        width: `${panelWidthPx}px`,
      }}
      className={`fixed right-0 top-[84px] bottom-0 z-30 flex max-w-[72vw] flex-col border-l shadow-2xl ${panelClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Drag-to-resize left edge handle (double-click to reset auto A4 width) */}
      <div
        onPointerDown={handleResizeDragStart}
        onDoubleClick={() => {
          setCustomWidth(null);
          setZoomMultiplier(1);
        }}
        title="Kéo để chỉnh độ rộng cột PDF · Nhấp đúp để tự vừa 1 trang A4"
        className="group absolute -left-1.5 top-0 bottom-0 z-40 flex w-3 cursor-ew-resize items-center justify-center"
      >
        <div className="h-12 w-1 rounded-full bg-current/20 opacity-0 transition group-hover:opacity-100" />
      </div>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-current/15 px-3 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">
            {fileName || 'Đề bài PDF (Split-view)'}
          </div>
          <div className="text-[11px] opacity-65">
            Kéo khung trực tiếp trên PDF để cắt độ phân giải cao dán sang bảng
          </div>
        </div>
        <div className="flex items-center gap-1">
          {pdfDoc && (
            <button
              type="button"
              onClick={() => void handleDeletePdf()}
              title="Xóa đề bài PDF đã lưu"
              className="flex h-9 items-center gap-1 rounded-xl border border-rose-500/30 px-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/10"
            >
              <Trash2 size={14} />
              <span>Xóa PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-current/10"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-current/15 px-3 py-2 text-xs">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => void handleOpenFile(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#6b1420] px-3 font-semibold text-white hover:bg-[#821828]"
        >
          <FileUp size={15} />
          <span>Mở PDF</span>
        </button>

        <button
          type="button"
          onClick={() => setSnipMode((v) => !v)}
          className={`flex min-h-[36px] items-center gap-1 rounded-xl border px-2.5 font-semibold transition ${
            snipMode
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
              : 'border-current/15 opacity-75'
          }`}
        >
          <Crop size={15} />
          <span>Cắt đề</span>
        </button>

        {pdfDoc && (
          <>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-current/10 disabled:opacity-30"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="tabular-nums">
                {pageNum}/{numPages}
              </span>
              <button
                type="button"
                disabled={pageNum >= numPages}
                onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-current/10 disabled:opacity-30"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setZoomMultiplier((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                title="Thu nhỏ PDF"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-current/10"
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomMultiplier(1);
                  setCustomWidth(null);
                }}
                title="Hiển thị vừa khít 1 trang A4"
                className="rounded-md px-1.5 py-1 text-[11px] font-semibold tabular-nums opacity-80 hover:bg-current/10"
              >
                {zoomMultiplier === 1 ? 'Vừa trang' : `${Math.round(zoomMultiplier * 100)}%`}
              </button>
              <button
                type="button"
                onClick={() => setZoomMultiplier((z) => Math.min(2.6, +(z + 0.15).toFixed(2)))}
                title="Phóng to PDF"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-current/10"
              >
                <ZoomIn size={15} />
              </button>
            </div>

            <div className="flex w-full gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => void handleImportPages(false)}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#881337]/40 bg-[#881337]/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-400 hover:bg-[#881337]/25"
              >
                <FileStack size={13} />
                Dán trang {pageNum} lên A4
              </button>
              {numPages > 1 && (
                <button
                  type="button"
                  onClick={() => void handleImportPages(true)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
                >
                  <FileStack size={13} />
                  Nhập cả {numPages} trang A4
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* PDF Viewport */}
      <div
        ref={viewportContainerRef}
        className={`relative flex-1 ${
          zoomMultiplier <= 1.01 ? 'overflow-hidden' : 'overflow-auto'
        } ${isDark ? 'bg-neutral-950/60' : 'bg-slate-100/75'}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f && f.type === 'application/pdf') {
            void handleOpenFile(f);
          }
        }}
      >
        {!pdfDoc ? (
          <div className="flex h-full flex-col items-center justify-center p-4 text-center">
            <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-current/20 p-6">
              <FileUp size={36} className="mb-3 opacity-50" />
              <p className="text-sm font-semibold">Chưa có file đề bài PDF</p>
              <p className="mt-1 text-xs opacity-65">
                Bấm “Mở PDF” hoặc kéo thả file đề thi (.pdf) vào đây để cắt câu hỏi dán thẳng lên bảng.
              </p>
            </div>
          </div>
        ) : (
          <div
            className={`flex min-h-full min-w-full ${
              zoomMultiplier > 1.02 ? 'items-start justify-start p-1' : 'items-center justify-center p-0.5'
            }`}
          >
            <div className="relative inline-block shadow-md">
              <canvas
                ref={pageCanvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={(e) => void handleCanvasPointerUp(e)}
                className={`block bg-white ${snipMode ? 'cursor-crosshair' : 'cursor-default'}`}
                style={{ touchAction: snipMode ? 'none' : 'auto' }}
              />
              {selectionRect && (
                <div
                  className="pointer-events-none absolute border-2 border-[#be123c] bg-[#be123c]/20"
                  style={{
                    left: `${selectionRect.left}px`,
                    top: `${selectionRect.top}px`,
                    width: `${selectionRect.width}px`,
                    height: `${selectionRect.height}px`,
                  }}
                />
              )}
            </div>
          </div>
        )}

        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs font-semibold text-white">
            Đang xử lý PDF độ phân giải cao...
          </div>
        )}
      </div>
    </aside>
  );
};
