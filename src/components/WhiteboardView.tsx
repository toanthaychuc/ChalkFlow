import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasEngine } from '../core/canvas-engine/CanvasEngine';
import { HistoryManager } from '../core/history/HistoryManager';
import { KeyboardManager } from '../core/input-handler/KeyboardManager';
import { PointerManager } from '../core/input-handler/PointerManager';
import { translateElement } from '../core/selection/LassoEngine';
import { resolvePenCursorCss } from '../core/utils/penCursors';
import { generateId, recomputeElementBBox } from '../core/utils/bbox';
import {
  buildPastedClonesAtCenter,
  copySelectionToClipboard,
  getInternalCopiedElements,
  matchesLastCopiedPngSize,
  writePngBlobToClipboard,
} from '../core/utils/clipboardCopy';
import { Camera } from '../core/viewport/Camera';
import {
  ensureInitialData,
  getBoardById,
  listBoards,
  loadAssetBlob,
  normalizeBoardSheets,
  renameBoard,
  saveAssetBlob,
  saveBoardState,
  saveSettings,
  subscribeBoardStorageEvents,
} from '../storage/db/boardRepository';
import { db, type SnippetRecord } from '../storage/db/database';
import { loadSavedOpenBoardIds, useAppStore } from '../store/useAppStore';
import { exportBoardAsMathboardFile } from '../tools/exporter/MathboardPackager';
import { exportBoardAsPng, type PngQualityScale } from '../tools/exporter/PngExporter';
import { exportBoardToSmartPdf } from '../tools/exporter/SmartPdfExporter';
import { FunctionPlotterModal } from '../tools/function-plotter/FunctionPlotterModal';
import { computePaperAlignedGraphLayout } from '../tools/function-plotter/renderer';
import {
  CasioFx580Calculator,
  computeFittedCalculatorSidebarWidth,
} from './CasioFx580Calculator';
import {
  captureAppViewportToPng,
  type CaptureScreenRect,
} from '../tools/image-processor/AppScreenCapture';
import {
  ScreenCaptureModal,
  type CapturedScreenPayload,
} from '../tools/image-processor/ScreenCaptureModal';
import {
  CalloutFrameModal,
  type CalloutFrameSubmitPayload,
} from '../tools/callout-frame/CalloutFrameModal';
import { InlineTextLatexEditor } from '../tools/latex-editor/InlineTextLatexEditor';
import { ExamTexSidePanel } from '../tools/latex-editor/ExamTexSidePanel';
import {
  LatexEditorModal,
  type LatexSubmitPayload,
} from '../tools/latex-editor/LatexEditorModal';
import {
  LatexOverlayLayer,
  type OverlayBoardElement,
} from '../tools/latex-editor/LatexOverlayLayer';
import { createMathStampElement } from '../tools/math-shapes/MathStamps';
import { getConstructionToolMeta } from '../tools/math-shapes/ConstructionEngine';
import { Solid3DModal } from '../tools/math-shapes/Solid3DModal';
import { PdfSidePanel, type PdfImportPageDescriptor } from '../tools/pdf-snipper/PdfSidePanel';
import { SaveSnippetModal } from '../tools/snippets/SaveSnippetModal';
import {
  instantiateSnippetElements,
  saveElementsAsSnippet,
} from '../tools/snippets/snippetRepository';
import { SnippetsDrawer } from '../tools/snippets/SnippetsDrawer';
import { initDriveAutoSync } from '../storage/cloud/driveAutoSync';
import {
  VariationTableModal,
  type VariationSubmitPayload,
} from '../tools/variation-table/VariationTableModal';
import { computePaperAlignedVariationLayout } from '../tools/variation-table/renderer';
import {
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BoardElement,
  type BoardSpaceMode,
  type CalloutFrameElement,
  type CameraState,
  type FunctionGraphData,
  type FunctionGraphElement,
  type GeometryElement,
  type ImageElement,
  type ImageFilterMode,
  type LatexElement,
  type PdfSourceRef,
  type VariationTableElement,
} from '../types/scene';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  resolvePageBackground,
  type PagePaperOverride,
} from '../types/scene';
import type { BoardRecord } from '../types/storage';
import type { ConstructionToolId, ShortcutAction } from '../types/tools';
import { BackgroundPopover } from './BackgroundPopover';
import { BoardManagerDrawer } from './BoardManagerDrawer';
import { ConstructionLeftBar } from './ConstructionLeftBar';
import { ExportModal } from './ExportModal';
import { FloatingToolbar } from './FloatingToolbar';
import { GoogleDriveSyncModal } from './GoogleDriveSyncModal';
import { ImageMiniBar } from './ImageMiniBar';
import { MathStampsPopover } from './MathStampsPopover';
import { PageThumbnailsSidebar } from './PageThumbnailsSidebar';
import { AnimatedSlidePopover } from './AnimatedSlidePopover';
import { PenSettingsPopover } from './PenSettingsPopover';
import { SelectionActionBar } from './SelectionActionBar';
import { SettingsModal } from './SettingsModal';
import { NotebookTabsBar } from './NotebookTabsBar';

import type { AppSettingsRecord } from '../types/storage';

function buildSettingsSnapshotFromStore(): AppSettingsRecord {
  const s = useAppStore.getState();
  return {
    id: 'default',
    activeTool: s.activeTool,
    penStyle: s.penStyle,
    fountainContrast: s.fountainContrast,
    penCursorStyle: s.penCursorStyle,
    dashedMode: s.dashedMode,
    eraserMode: s.eraserMode,
    selectMode: s.selectMode,
    inkToShapeEnabled: s.inkToShapeEnabled,
    laserColor: s.laserColor,
    laserMode: s.laserMode,
    textFontSize: s.textFontSize,
    textFontFamily: s.textFontFamily,
    textAlign: s.textAlign,
    textColor: s.textColor,
    textFrameStyle: s.textFrameStyle,
    textFrameAccent: s.textFrameAccent,
    activeBasicShape: s.activeBasicShape,
    regularPolygonSides: s.regularPolygonSides,
    setSquareVariant: s.setSquareVariant,
    palmRejection: s.palmRejection,
    multiPenMode: s.multiPenMode,
    stylusBarrelAction: s.stylusBarrelAction,
    scribbleEraseEnabled: s.scribbleEraseEnabled,
    pressureEnabled: s.pressureEnabled,
    pressureSensitivity: s.pressureSensitivity,
    stabilizerLevel: s.stabilizerLevel,
    targetFps: s.targetFps,
    highlighterStraighten: s.highlighterStraighten,
    highlighterSize: s.highlighterSize,
    highlighterOpacity: s.highlighterOpacity,
    highlighterColor: s.highlighterColor,
    highlighterColors: s.highlighterSlots,
    eraserRadius: s.eraserRadius,
    penSlots: s.penSlots,
    activeSlotId: s.activeSlotId,
    quickPenSizes: s.quickPenSizes,
    activeQuickSizeIndex: s.activeQuickSizeIndex,
    shortcuts: s.shortcuts,
    toolbarDock: s.toolbarDock,
    toolbarVersion: 3,
    autoSmartInvertOnDark: s.autoSmartInvertOnDark,
    openLibraryOnLaunch: s.openLibraryOnLaunch,
    activeBoardId: s.boardId || null,
  };
}

function lockImportedFullPdfPages(elements: BoardElement[]): BoardElement[] {
  let changed = false;
  const next = elements.map((el) => {
    if (el.type === 'image' && el.pdfSource && !el.pdfSource.cropNorm && !el.locked) {
      changed = true;
      return { ...el, locked: true };
    }
    return el;
  });
  return changed ? next : elements;
}

export const WhiteboardView: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const underlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const committedHighlightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeHighlightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const committedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const latexTransformRef = useRef<HTMLDivElement | null>(null);

  const engineRef = useRef<CanvasEngine | null>(null);
  const historyRef = useRef<HistoryManager>(new HistoryManager(150));
  const pointerRef = useRef<PointerManager | null>(null);
  const preserveSelectionOnNextToolChangeRef = useRef(false);
  const keyboardRef = useRef<KeyboardManager | null>(null);
  const activeBoardRef = useRef<BoardRecord | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const imageUploadInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const [latexElements, setLatexElements] = useState<OverlayBoardElement[]>([]);
  const [, setInlineCamTick] = useState(0);
  const [snippetsRefreshTick, setSnippetsRefreshTick] = useState(0);
  const [libraryRefreshTick, setLibraryRefreshTick] = useState(0);

  useEffect(() => initDriveAutoSync(), []);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [manualPageCount, setManualPageCount] = useState(2);
  const [pageSidebarDismissed, setPageSidebarDismissed] = useState(false);
  const [pageThumbTick, setPageThumbTick] = useState(0);
  const [regionCaptureActive, setRegionCaptureActive] = useState(false);
  const [regionDragBox, setRegionDragBox] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [lastCaptureRect, setLastCaptureRect] = useState<CaptureScreenRect | undefined>(undefined);
  const [capturedScreen, setCapturedScreen] = useState<CapturedScreenPayload | null>(null);
  const [capturingScreen, setCapturingScreen] = useState(false);
  const [captureScreenError, setCaptureScreenError] = useState<string | null>(null);
  const [casioSidebarWidth, setCasioSidebarWidth] = useState<number>(() =>
    computeFittedCalculatorSidebarWidth()
  );
  const [constructParamReq, setConstructParamReq] = useState<{
    toolId: ConstructionToolId;
    label: string;
    value: string;
    points: { x: number; y: number }[];
  } | null>(null);
  const [pointLabelReq, setPointLabelReq] = useState<{
    title: string;
    value: string;
    onConfirm: (label: string) => void;
  } | null>(null);

  const store = useAppStore();

  const showToast = useCallback((msg: string | null) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    useAppStore.getState().setStatusToast(msg);
    if (msg) {
      toastTimerRef.current = window.setTimeout(() => {
        useAppStore.getState().setStatusToast(null);
      }, 2400);
    }
  }, []);

  const syncLatexOverlayList = useCallback((elements: BoardElement[]) => {
    const nextOverlay = elements.filter(
      (el): el is OverlayBoardElement =>
        el.type === 'latex' || (el.type === 'variation-table' && Boolean(el.compiledSvg))
    );
    setLatexElements((prev) => {
      if (
        prev.length === nextOverlay.length &&
        prev.every((item, idx) => item === nextOverlay[idx])
      ) {
        return prev;
      }
      return nextOverlay;
    });
  }, []);

  const buildBoardWithActiveSheet = useCallback(
    (
      board: BoardRecord,
      spaceMode: BoardSpaceMode,
      background: BackgroundConfig,
      camera: CameraState,
      elements: BoardElement[],
      thumbnailDataUrl?: string
    ): BoardRecord => {
      const { sheets, activeSheetId } = normalizeBoardSheets(board);
      const updatedSheets = sheets.map((s) =>
        s.id === activeSheetId ? { ...s, spaceMode, background, camera, elements } : s
      );
      return {
        ...board,
        spaceMode,
        background,
        camera,
        elements,
        sheets: updatedSheets,
        activeSheetId,
        thumbnailDataUrl: thumbnailDataUrl ?? board.thumbnailDataUrl,
        updatedAt: Date.now(),
      };
    },
    []
  );

  const scheduleBoardSave = useCallback(
    (elements?: BoardElement[]) => {
      const board = activeBoardRef.current;
      const engine = engineRef.current;
      if (!board || !engine) return;

      const list = elements ?? engine.elements;
      syncLatexOverlayList(list);

      const currentState = useAppStore.getState();
      const updated = buildBoardWithActiveSheet(
        board,
        currentState.spaceMode,
        currentState.background,
        engine.camera.toState(),
        list
      );
      activeBoardRef.current = updated;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        if (useAppStore.getState().pageSidebarOpen) {
          setPageThumbTick((t) => t + 1);
        }
        const runSave = () => {
          const latestBoard = activeBoardRef.current;
          if (latestBoard) {
            void saveBoardState(latestBoard);
          }
        };
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (
            window as unknown as {
              requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void;
            }
          ).requestIdleCallback(runSave, { timeout: 1200 });
        } else {
          runSave();
        }
      }, 600);
    },
    [buildBoardWithActiveSheet, syncLatexOverlayList]
  );

  const syncUndoRedo = useCallback(() => {
    useAppStore
      .getState()
      .setUndoRedoState(historyRef.current.canUndo, historyRef.current.canRedo);
  }, []);

  const handleCopySelection = useCallback(async () => {
    const engine = engineRef.current;
    const pointer = pointerRef.current;
    if (!engine || !pointer || pointer.selectedIds.size === 0) return;
    const st = useAppStore.getState();
    const res = await copySelectionToClipboard({
      elements: engine.elements,
      selectedIds: pointer.selectedIds,
      background: st.background,
      loadAssetBlob,
    });
    if (res.copiedLatexText) {
      showToast('Đã sao chép công thức LaTeX vào Clipboard (Ctrl+V để dán)');
    } else if (res.copiedImage) {
      showToast(`Đã sao chép ảnh ${res.copiedCount} đối tượng (Ctrl+V để dán sang Word / bảng khác)`);
    } else if (res.copiedCount > 0) {
      showToast(`Đã sao chép ${res.copiedCount} đối tượng (Ctrl+V để dán)`);
    }
  }, [showToast]);

  const handleUndo = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const prev = historyRef.current.undo(engine.elements);
    if (!prev) return;
    pointerRef.current?.clearSelection();
    engine.setElements(prev);
    syncUndoRedo();
    scheduleBoardSave(prev);
  }, [scheduleBoardSave, syncUndoRedo]);

  const handleRedo = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = historyRef.current.redo(engine.elements);
    if (!next) return;
    pointerRef.current?.clearSelection();
    engine.setElements(next);
    syncUndoRedo();
    scheduleBoardSave(next);
  }, [scheduleBoardSave, syncUndoRedo]);

  const placeImageDescriptorOnBoard = useCallback(
    (opts: {
      assetId: string;
      pdfSource?: PdfSourceRef;
      naturalW: number;
      naturalH: number;
      label: string;
      frameLeftBar: boolean;
    }) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      const st = useAppStore.getState();
      const isDarkBg = BACKGROUND_PRESETS[st.background.preset]?.isDark ?? true;
      const initialFilter: ImageFilterMode = opts.frameLeftBar
        ? isDarkBg && st.autoSmartInvertOnDark
          ? 'smart-invert'
          : 'transparent-white'
        : st.autoSmartInvertOnDark && isDarkBg
          ? 'smart-invert'
          : 'original';

      const maxW = Math.min(opts.naturalW, opts.frameLeftBar ? 540 : 520);
      const scale = maxW / Math.max(1, opts.naturalW);
      const w = opts.naturalW * scale;
      const h = opts.naturalH * scale;

      const viewCenter = engine.camera.screenToWorld(
        st.pdfPanelOpen || st.examTexPanelOpen || st.casioOpen
          ? engine.camera.viewportWidth * 0.34
          : engine.camera.viewportWidth * 0.5,
        engine.camera.viewportHeight * 0.45
      );

      if (opts.frameLeftBar) {
        const padLeft = 18;
        const padRight = 14;
        const padTop = 10;
        const padBottom = 10;
        const frameW = w + padLeft + padRight;
        const frameH = h + padTop + padBottom;
        let frameX = viewCenter.x - frameW / 2;
        const frameY = Math.max(20, viewCenter.y - frameH / 2);
        if (st.background.showA4Guides && frameW < A4_PAGE_WIDTH - 24) {
          frameX = Math.max(16, Math.min(A4_PAGE_WIDTH - frameW - 16, frameX));
        }
        const groupId = generateId('grp');

        const frameEl: CalloutFrameElement = {
          id: generateId('frm'),
          type: 'frame',
          zIndex: 1,
          x: frameX,
          y: frameY,
          width: frameW,
          height: frameH,
          title: '',
          color: '#650f12',
          style: 'left-bar',
          fillBackground: true,
          groupId,
          bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
        };
        frameEl.bbox = recomputeElementBBox(frameEl);

        const imgEl: ImageElement = {
          id: generateId('img'),
          type: 'image',
          zIndex: 1,
          assetId: opts.assetId,
          ...(opts.pdfSource ? { pdfSource: opts.pdfSource } : {}),
          x: frameX + padLeft,
          y: frameY + padTop,
          width: w,
          height: h,
          rotation: 0,
          filterMode: initialFilter,
          groupId,
          bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
        };
        imgEl.bbox = recomputeElementBBox(imgEl);

        pointer.insertBoardElements([frameEl, imgEl], true);
        if (st.activeTool !== 'pen') {
          preserveSelectionOnNextToolChangeRef.current = true;
          st.setActiveTool('pen');
        }
        showToast(`${opts.label} — Đã đóng khung Vạch bên trái tự động`);
        return;
      }

      const imgEl: ImageElement = {
        id: generateId('img'),
        type: 'image',
        zIndex: 1,
        assetId: opts.assetId,
        ...(opts.pdfSource ? { pdfSource: opts.pdfSource } : {}),
        x: viewCenter.x - w / 2,
        y: viewCenter.y - h / 2,
        width: w,
        height: h,
        rotation: 0,
        filterMode: initialFilter,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      imgEl.bbox = recomputeElementBBox(imgEl);
      pointer.insertBoardElement(imgEl, true);
      if (st.activeTool !== 'pen') {
        preserveSelectionOnNextToolChangeRef.current = true;
        st.setActiveTool('pen');
      }
      showToast(`${opts.label} — Sẵn sàng viết bằng bút hiện tại`);
    },
    [showToast]
  );

  const placeImageBlobOnBoard = useCallback(
    async (
      blob: Blob,
      naturalW: number,
      naturalH: number,
      label = 'Dán ảnh',
      frameLeftBar = false
    ) => {
      if (!engineRef.current || !pointerRef.current) return;
      const asset = await saveAssetBlob(blob, naturalW, naturalH);
      placeImageDescriptorOnBoard({
        assetId: asset.id,
        naturalW,
        naturalH,
        label,
        frameLeftBar,
      });
    },
    [placeImageDescriptorOnBoard]
  );

  const placePdfSnipOnBoard = useCallback(
    (pdfSource: PdfSourceRef, baseW: number, baseH: number) => {
      placeImageDescriptorOnBoard({
        assetId: '',
        pdfSource,
        naturalW: Math.max(40, Math.round(baseW * 1.35)),
        naturalH: Math.max(40, Math.round(baseH * 1.35)),
        label: 'Đã cắt đề PDF giữ nguyên nét gốc',
        frameLeftBar: true,
      });
    },
    [placeImageDescriptorOnBoard]
  );

  // Initialize database, CanvasEngine, PointerManager, KeyboardManager
  useEffect(() => {
    let disposed = false;
    let detachPointer: (() => void) | undefined;
    let detachKeyboard: (() => void) | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let cleanupDprListener: (() => void) | undefined;

    void ensureInitialData().then(({ settings, activeBoard }) => {
      if (disposed) return;

      const storeApi = useAppStore.getState();
      const fallbackBg: BackgroundConfig = {
        preset: 'whiteboard',
        color: '#ffffff',
        gridType: 'ruled',
        gridSpacing: 32,
        gridOpacity: 0.22,
        showA4Guides: true,
      };
      const defaultSheet = {
        id: '',
        name: 'Sheet 1',
        spaceMode: 'a4-vertical' as BoardSpaceMode,
        background: fallbackBg,
        camera: { x: -120, y: -32, zoom: 1 },
        elements: [] as BoardElement[],
      };

      const normalized = activeBoard ? normalizeBoardSheets(activeBoard) : null;
      const activeSheet = normalized ? normalized.activeSheet : defaultSheet;
      const hydratedBoard: BoardRecord | null =
        activeBoard && normalized
          ? {
              ...activeBoard,
              sheets: normalized.sheets,
              activeSheetId: normalized.activeSheetId,
              spaceMode: activeSheet.spaceMode,
              background: activeSheet.background,
              camera: activeSheet.camera,
              elements: activeSheet.elements,
            }
          : null;
      activeBoardRef.current = hydratedBoard;

      storeApi.setBoardMeta({
        boardId: hydratedBoard?.id ?? '',
        boardTitle: hydratedBoard?.title ?? 'Chưa có sổ',
        spaceMode: activeSheet.spaceMode,
        background: activeSheet.background,
        sheetsMeta: normalized ? normalized.sheets.map((s) => ({ id: s.id, name: s.name })) : [],
        activeSheetId: normalized?.activeSheetId ?? '',
      });
      const savedTabIds = loadSavedOpenBoardIds();
      if (savedTabIds.length > 0 || hydratedBoard) {
        void listBoards().then((allBoards) => {
          if (disposed) return;
          const boardById = new Map(allBoards.map((b) => [b.id, b]));
          const restored: { id: string; title: string }[] = [];
          for (const id of savedTabIds) {
            const found = boardById.get(id);
            if (found && !restored.some((r) => r.id === id)) {
              restored.push({ id: found.id, title: found.title });
            }
          }
          const curActive = activeBoardRef.current;
          if (curActive && !restored.some((r) => r.id === curActive.id)) {
            restored.push({ id: curActive.id, title: curActive.title });
          }
          if (restored.length > 0) {
            useAppStore.getState().setOpenBoards(restored);
          }
        });
      }
      storeApi.hydrateSavedSettings(settings);
      const savedFps = useAppStore.getState().targetFps;
      const shouldOpenLibraryOnLaunch = !hydratedBoard || (settings.openLibraryOnLaunch ?? true);
      if (shouldOpenLibraryOnLaunch) {
        storeApi.setBoardManagerOpen(true);
      }

      const host = hostRef.current;
      const bg = bgCanvasRef.current;
      const underlay = underlayCanvasRef.current;
      const commHl = committedHighlightCanvasRef.current;
      const actHl = activeHighlightCanvasRef.current;
      const comm = committedCanvasRef.current;
      const act = activeCanvasRef.current;
      if (!host || !bg || !comm || !act) return;

      const rect = host.getBoundingClientRect();
      const camera = new Camera(
        activeSheet.camera,
        rect.width,
        rect.height,
        activeSheet.spaceMode
      );
      if (activeSheet.elements.length === 0 && activeSheet.spaceMode === 'a4-vertical') {
        camera.centerOnA4Page();
      }
      storeApi.setZoomPercent(camera.zoom * 100);

      const engine = new CanvasEngine(camera, activeSheet.background, activeSheet.spaceMode);
      engine.setTargetFps(savedFps);
      engine.setAssetLoader(loadAssetBlob);
      let thumbAssetRaf = 0;
      engine.setOnAssetLoaded(() => {
        if (thumbAssetRaf) return;
        thumbAssetRaf = window.requestAnimationFrame(() => {
          thumbAssetRaf = 0;
          setPageThumbTick((t) => (t + 1) & 0xffff);
        });
      });
      engine.setOnFlushElements(syncLatexOverlayList);
      engine.setOnFlushCamera((cam) => {
        if (latexTransformRef.current) {
          latexTransformRef.current.style.transform = `translate3d(${-cam.x * cam.zoom}px, ${-cam.y * cam.zoom}px, 0) scale(${cam.zoom})`;
        }
        const centerWorldY = cam.y + cam.viewportHeight / (2 * cam.zoom);
        const pageIdx = Math.max(0, Math.floor(centerWorldY / A4_PAGE_HEIGHT));
        setActivePageIndex((prev) => (prev === pageIdx ? prev : pageIdx));
        if (useAppStore.getState().inlineTextDraft) {
          setInlineCamTick((t) => (t + 1) & 0xffff);
        }
      });

      const isInitialDark = BACKGROUND_PRESETS[activeSheet.background.preset]?.isDark ?? true;
      prevIsDarkRef.current = isInitialDark;
      const rawInitialElements = !isInitialDark
        ? activeSheet.elements.map((el) => {
            if (
              (el.type === 'variation-table' || el.type === 'latex') &&
              el.color.toLowerCase() === '#f8fafc'
            ) {
              return { ...el, color: '#0f172a' };
            }
            if (el.type === 'function-graph' && el.axisColor.toLowerCase() === '#f8fafc') {
              return { ...el, axisColor: '#0f172a' };
            }
            return el;
          })
        : activeSheet.elements;
      const initialElements = lockImportedFullPdfPages(rawInitialElements);

      engine.setElements(initialElements);
      syncLatexOverlayList(initialElements);
      engine.mount(bg, comm, act, {
        underlayCanvas: underlay,
        committedHighlightCanvas: commHl,
        activeHighlightCanvas: actHl,
      });
      engineRef.current = engine;

      const keyboard = new KeyboardManager(
        () => useAppStore.getState().shortcuts,
        {
          onAction: (action: ShortcutAction) => {
            const st = useAppStore.getState();
            switch (action) {
              case 'toolPen':
                st.setActiveTool('pen');
                break;
              case 'toolHighlighter':
                st.setActiveTool('highlighter');
                break;
              case 'toolEraser':
                st.setActiveTool('eraser');
                break;
              case 'toolLasso':
                st.setActiveTool('lasso');
                break;
              case 'toolLaser':
                st.setActiveTool('laser');
                break;
              case 'undo':
                handleUndo();
                break;
              case 'redo':
                handleRedo();
                break;
              case 'slot1':
                st.selectPenSlot(1);
                break;
              case 'slot2':
                st.selectPenSlot(2);
                break;
              case 'slot3':
                st.selectPenSlot(3);
                break;
              case 'slot4':
                st.selectPenSlot(4);
                break;
              case 'slot5':
                st.selectPenSlot(5);
                break;
              case 'slot6':
                st.selectPenSlot(6);
                break;
            }
          },
          onOpenLatex: () => useAppStore.getState().openLatexModal(null),
          onSpaceChange: (pressed) => setSpacePanning(pressed),
          onAltChange: () => {},
          onDeleteSelection: () => pointerRef.current?.deleteSelection(),
          onCopySelection: () => {
            void handleCopySelection();
          },
          onDuplicateSelection: () => pointerRef.current?.duplicateSelection(),
          onSelectAll: () => {
            const st = useAppStore.getState();
            if (
              st.latexModalOpen ||
              st.frameModalOpen ||
              st.variationModalOpen ||
              st.plotterModalOpen ||
              st.exportModalOpen ||
              st.settingsOpen ||
              st.boardManagerOpen ||
              st.solid3dModalOpen ||
              st.captureModalOpen ||
              st.inlineTextDraft
            ) {
              return;
            }
            const count = pointerRef.current?.selectAll() ?? 0;
            if (count > 0) {
              if (st.activeTool !== 'lasso') {
                preserveSelectionOnNextToolChangeRef.current = true;
                st.setActiveTool('lasso');
              }
              showToast(`Đã chọn tất cả ${count} đối tượng trên bảng`);
            }
          },
          onPanDelta: (dx, dy) => {
            const st = useAppStore.getState();
            if (
              st.latexModalOpen ||
              st.frameModalOpen ||
              st.variationModalOpen ||
              st.plotterModalOpen ||
              st.exportModalOpen ||
              st.settingsOpen ||
              st.boardManagerOpen ||
              st.solid3dModalOpen ||
              st.captureModalOpen ||
              st.inlineTextDraft
            ) {
              return;
            }
            pointerRef.current?.panByScreenDelta(dx, dy);
          },
          onEscape: () => {
            const st = useAppStore.getState();
            if (st.settingsOpen) {
              st.setSettingsOpen(false);
              return;
            }
            if (st.exportModalOpen) {
              st.setExportModalOpen(false);
              return;
            }
            if (st.solid3dModalOpen) {
              st.setSolid3dModalOpen(false);
              return;
            }
            if (st.captureModalOpen) {
              st.setCaptureModalOpen(false);
              return;
            }
            if (regionCaptureActive) {
              setRegionCaptureActive(false);
              setRegionDragBox(null);
              return;
            }
            if (st.latexModalOpen) {
              st.closeLatexModal();
              return;
            }
            if (st.variationModalOpen) {
              st.closeVariationModal();
              return;
            }
            if (st.plotterModalOpen) {
              st.closePlotterModal();
              return;
            }
            if (st.saveSnippetModalOpen) {
              st.setSaveSnippetModalOpen(false);
              return;
            }

            st.setOpenPopover('none');
            pointerRef.current?.resetConstructionState();

            if (st.activeTool === 'construct' && st.activeConstructionTool !== 'move-point') {
              st.setActiveConstructionTool('move-point');
            } else if (st.activeTool !== 'lasso') {
              st.setActiveTool('lasso');
            } else {
              pointerRef.current?.clearSelection();
            }
          },
          onPaste: async (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            const centerWorld = engine.camera.screenToWorld(
              engine.camera.viewportWidth / 2,
              engine.camera.viewportHeight / 2
            );

            // If user just copied ChalkFlow elements via Ctrl+C, paste exact editable clones
            let hasExternalImage = false;
            if (items) {
              for (const item of items) {
                if (item.type.startsWith('image/')) {
                  const file = item.getAsFile();
                  if (!file) continue;
                  if (matchesLastCopiedPngSize(file.size)) {
                    const maxZ = engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
                    const clones = buildPastedClonesAtCenter(centerWorld, maxZ);
                    if (clones.length > 0 && pointerRef.current) {
                      const next = [...engine.elements, ...clones];
                      historyRef.current.push({
                        label: 'Dán đối tượng',
                        deltas: [{ type: 'add', elements: clones }],
                      });
                      pointerRef.current.selectedIds = new Set(clones.map((c) => c.id));
                      engine.setElements(next);
                      pointerRef.current.syncSelectionUI();
                      engine.invalidateAll();
                      syncLatexOverlayList(next);
                      useAppStore
                        .getState()
                        .setUndoRedoState(historyRef.current.canUndo, historyRef.current.canRedo);
                      scheduleBoardSave();
                      showToast(`Đã dán ${clones.length} đối tượng`);
                      return;
                    }
                  }
                  hasExternalImage = true;
                  const bitmap = await createImageBitmap(file);
                  await placeImageBlobOnBoard(file, bitmap.width, bitmap.height, 'Đã dán ảnh');
                  bitmap.close?.();
                  return;
                }
              }
            }

            if (!hasExternalImage && getInternalCopiedElements().length > 0) {
              const text = e.clipboardData?.getData('text/plain')?.trim() ?? '';
              const singleCopied = getInternalCopiedElements();
              if (
                singleCopied.length === 1 &&
                singleCopied[0].type === 'latex' &&
                singleCopied[0].content.trim() === text
              ) {
                const maxZ = engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
                const clones = buildPastedClonesAtCenter(centerWorld, maxZ);
                if (clones.length > 0 && pointerRef.current) {
                  const next = [...engine.elements, ...clones];
                  historyRef.current.push({
                    label: 'Dán công thức',
                    deltas: [{ type: 'add', elements: clones }],
                  });
                  pointerRef.current.selectedIds = new Set(clones.map((c) => c.id));
                  engine.setElements(next);
                  pointerRef.current.syncSelectionUI();
                  engine.invalidateAll();
                  syncLatexOverlayList(next);
                  useAppStore
                    .getState()
                    .setUndoRedoState(historyRef.current.canUndo, historyRef.current.canRedo);
                  scheduleBoardSave();
                  showToast('Đã dán công thức LaTeX');
                  return;
                }
              }
            }

            const text = e.clipboardData?.getData('text/plain');
            if (text && text.trim()) {
              const st = useAppStore.getState();
              const isDark = BACKGROUND_PRESETS[st.background.preset]?.isDark ?? true;
              const trimmed = text.trim();
              const noteEl: LatexElement = {
                id: generateId('ltx'),
                type: 'latex',
                zIndex: 1,
                content: trimmed,
                x: centerWorld.x - 140,
                y: centerWorld.y - 20,
                fontSize: 22,
                color: isDark ? '#f8fafc' : '#0f172a',
                width: Math.min(600, Math.max(140, trimmed.length * 11)),
                height: 44,
                bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
              };
              noteEl.bbox = recomputeElementBBox(noteEl);
              pointerRef.current?.insertBoardElement(noteEl, true);
              showToast('Đã dán công thức / văn bản LaTeX (nhấp đúp để chỉnh sửa)');
            }
          },
        }
      );
      keyboardRef.current = keyboard;
      detachKeyboard = keyboard.attach();

      const pointer = new PointerManager(engine, historyRef.current, {
        getTool: () => useAppStore.getState().activeTool,
        getSelectMode: () => useAppStore.getState().selectMode,
        getActiveBasicShape: () => useAppStore.getState().activeBasicShape,
        getActiveConstructionTool: () => useAppStore.getState().activeConstructionTool,
        getEraserMode: () => useAppStore.getState().eraserMode,
        getEraserRadius: () => useAppStore.getState().eraserRadius,
        getPenColor: () => {
          const st = useAppStore.getState();
          return (
            st.penSlots.find((s) => s.id === st.activeSlotId)?.color ?? '#f8fafc'
          );
        },
        getPenSize: () => {
          const st = useAppStore.getState();
          return st.penSlots.find((s) => s.id === st.activeSlotId)?.size ?? 3.5;
        },
        getHighlighterColor: () => useAppStore.getState().highlighterColor,
        getHighlighterSize: () => useAppStore.getState().highlighterSize,
        getHighlighterOpacity: () => useAppStore.getState().highlighterOpacity,
        getHighlighterStraighten: () => useAppStore.getState().highlighterStraighten,
        getDashedMode: () => useAppStore.getState().dashedMode,
        getPressureEnabled: () => useAppStore.getState().pressureEnabled,
        getPressureSensitivity: () => useAppStore.getState().pressureSensitivity,
        getPenStyle: () => useAppStore.getState().penStyle,
        getFountainContrast: () => 1,
        getStabilizerLevel: () => useAppStore.getState().stabilizerLevel,
        getPalmRejection: () => useAppStore.getState().palmRejection,
        getMultiPenMode: () => useAppStore.getState().multiPenMode,
        getStylusBarrelAction: () => useAppStore.getState().stylusBarrelAction,
        getScribbleEraseEnabled: () => useAppStore.getState().scribbleEraseEnabled,
        getPenCursorStyle: () => useAppStore.getState().penCursorStyle,
        getSnapEnabled: () => useAppStore.getState().snapEnabled,
        getInkToShapeEnabled: () => useAppStore.getState().inkToShapeEnabled,
        getShapeShowVertexDots: () => useAppStore.getState().shapeShowVertexDots,
        getShapeGridSnap: () => useAppStore.getState().shapeGridSnap,
        getShapeAutoLabelPoints: () => useAppStore.getState().shapeShowNewPointLabels,
        getShapeShowNewPointLabels: () => useAppStore.getState().shapeShowNewPointLabels,
        getShapePromptPointLabel: () => useAppStore.getState().shapePromptPointLabel,
        getShapeAutoHiddenDashed: () => useAppStore.getState().shapeAutoHiddenDashed,
        getRegularPolygonSides: () => useAppStore.getState().regularPolygonSides,
        getSolid3DDrawMode: () => useAppStore.getState().solid3dDrawMode,
        getSolid3DDrawColor: () => useAppStore.getState().solid3dDrawColor,
        getSolid3DDrawDash: () => useAppStore.getState().solid3dDrawDash,
        isSpacePanning: () => keyboard.spacePressed,
        isAltDashed: () => keyboard.altPressed,
        onElementsChanged: (elements) => {
          syncUndoRedo();
          scheduleBoardSave(elements);
        },
        onSelectionChanged: (
          ids,
          screenBBox,
          canUngroupGeometry,
          selectedImageInfo,
          selectedSolid3DInfo
        ) => {
          useAppStore
            .getState()
            .setSelectionInfo(
              ids.size,
              screenBBox,
              canUngroupGeometry,
              selectedImageInfo,
              selectedSolid3DInfo
            );
        },
        onEditElement: (el) => {
          const st = useAppStore.getState();
          if (el.type === 'latex') {
            if (el.renderMode === 'problem' || el.renderMode === 'tikz') {
              st.openLatexModal(el);
            } else {
              st.openInlineTextDraft({
                editingId: el.id,
                worldX: el.x,
                worldY: el.y,
                boxWidth: el.width,
                boxHeight: el.height,
                initialContent: el.content,
                fontSize: el.fontSize || 22,
                fontFamily: el.fontFamily ?? 'sans',
                textAlign: el.textAlign ?? 'left',
                color: el.color,
                textFrameStyle: el.textFrameStyle ?? 'none',
                textFrameAccent: el.textFrameAccent ?? '#650f12',
              });
            }
          } else if (el.type === 'variation-table') st.openVariationModal(el);
          else if (el.type === 'function-graph') st.openPlotterModal(el);
          else if (el.type === 'frame') st.openFrameModal(el);
        },
        onOpenTextEditor: (req) => {
          const st = useAppStore.getState();
          if (req.element) {
            st.openInlineTextDraft({
              editingId: req.element.id,
              worldX: req.element.x,
              worldY: req.element.y,
              boxWidth: req.element.width,
              boxHeight: req.element.height,
              initialContent: req.element.content,
              fontSize: req.element.fontSize || 22,
              fontFamily: req.element.fontFamily ?? 'sans',
              textAlign: req.element.textAlign ?? 'left',
              color: req.element.color,
              textFrameStyle: req.element.textFrameStyle ?? 'none',
              textFrameAccent: req.element.textFrameAccent ?? '#650f12',
            });
            return;
          }
          const defaultCol =
            st.textColor ?? BACKGROUND_PRESETS[st.background.preset]?.defaultPenColor ?? '#0f172a';
          st.openInlineTextDraft({
            worldX: req.worldX,
            worldY: req.worldY,
            boxWidth: req.boxWidth,
            boxHeight: req.boxHeight,
            initialContent: '',
            fontSize: st.textFontSize,
            fontFamily: st.textFontFamily,
            textAlign: st.textAlign,
            color: defaultCol,
            textFrameStyle: st.textFrameStyle,
            textFrameAccent: st.textFrameAccent,
          });
        },
        onZoomChanged: (zoomPercent) => {
          useAppStore.getState().setZoomPercent(zoomPercent);
        },
        onShapeCommitted: () => {
          useAppStore.getState().setActiveTool('pen');
        },
        onRequestToolChange: (tool, preserveSelection) => {
          preserveSelectionOnNextToolChangeRef.current = Boolean(preserveSelection);
          useAppStore.getState().setActiveTool(tool);
        },
        onToast: showToast,
        onConstructionHint: (hint) => useAppStore.getState().setConstructionPromptHint(hint),
        onRequestConstructionParam: (req) => {
          setConstructParamReq({
            toolId: req.toolId,
            label: req.label,
            value: req.defaultValue,
            points: req.points,
          });
        },
        onRequestPointLabel: (req) => {
          setPointLabelReq({
            title: req.title,
            value: req.defaultLabel,
            onConfirm: req.onConfirm,
          });
        },
        onUndo: handleUndo,
        onRedo: handleRedo,
      });
      pointerRef.current = pointer;
      detachPointer = pointer.attach(host);

      const syncCanvasBackingSize = (entry?: ResizeObserverEntry) => {
        const boxRect = host.getBoundingClientRect();
        const cssW = entry?.contentRect.width || boxRect.width;
        const cssH = entry?.contentRect.height || boxRect.height;
        const dpBox = (
          entry as
            | (ResizeObserverEntry & {
                devicePixelContentBoxSize?: ReadonlyArray<{ inlineSize: number; blockSize: number }>;
              })
            | undefined
        )?.devicePixelContentBoxSize?.[0];
        engine.resize(cssW, cssH, dpBox?.inlineSize, dpBox?.blockSize);
      };

      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          syncCanvasBackingSize(entry);
        }
      });
      try {
        resizeObserver.observe(host, { box: 'device-pixel-content-box' });
      } catch {
        resizeObserver.observe(host);
      }

      const onWindowResize = () => syncCanvasBackingSize();
      window.addEventListener('resize', onWindowResize);
      let dprMedia: MediaQueryList | null = null;
      const attachDprWatcher = () => {
        dprMedia?.removeEventListener('change', onDprChange);
        dprMedia = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        dprMedia.addEventListener('change', onDprChange);
      };
      const onDprChange = () => {
        syncCanvasBackingSize();
        attachDprWatcher();
      };
      attachDprWatcher();
      cleanupDprListener = () => {
        window.removeEventListener('resize', onWindowResize);
        dprMedia?.removeEventListener('change', onDprChange);
      };

      setReady(true);
    });

    return () => {
      disposed = true;
      detachPointer?.();
      detachKeyboard?.();
      resizeObserver?.disconnect();
      cleanupDprListener?.();
      engineRef.current?.unmount();
    };
  }, [
    handleRedo,
    handleUndo,
    placeImageBlobOnBoard,
    scheduleBoardSave,
    showToast,
    syncLatexOverlayList,
    syncUndoRedo,
  ]);

  useEffect(() => {
    return subscribeBoardStorageEvents((event) => {
      if (event.type === 'delete') {
        useAppStore.getState().removeBoardTabs(event.boardIds);
      }
    });
  }, []);

  useEffect(() => {
    if (!store.constructionBarOpen) {
      pointerRef.current?.resetConstructionState();
    }
  }, [store.constructionBarOpen]);

  useEffect(() => {
    engineRef.current?.setTargetFps(store.targetFps);
  }, [store.targetFps]);

  // Sync Virtual Ruler, Set Square, Protractor, Compass & Laser color
  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setRulerVisible(store.rulerVisible);
  }, [ready, store.rulerVisible]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setSetSquareVisible(store.setSquareVisible);
  }, [ready, store.setSquareVisible]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setSetSquareVariant(store.setSquareVariant);
  }, [ready, store.setSquareVariant]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setProtractorVisible(store.protractorVisible);
  }, [ready, store.protractorVisible]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setCompassVisible(store.compassVisible);
  }, [ready, store.compassVisible]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setLaserColor(store.laserColor);
  }, [ready, store.laserColor]);

  useEffect(() => {
    if (!ready) return;
    pointerRef.current?.setLaserMode(store.laserMode);
  }, [ready, store.laserMode]);

  useEffect(() => {
    if (!ready) return;
    if (hostRef.current) {
      hostRef.current.style.cursor = '';
    }
    const preserveSelection = preserveSelectionOnNextToolChangeRef.current;
    preserveSelectionOnNextToolChangeRef.current = false;
    pointerRef.current?.handleToolChanged(store.activeTool, preserveSelection);
    if (store.activeTool !== 'laser') {
      pointerRef.current?.clearLaser();
    }
    if (store.activeTool !== 'construct') {
      pointerRef.current?.resetConstructionState();
      store.setConstructionPromptHint(null);
    } else {
      const meta = getConstructionToolMeta(store.activeConstructionTool);
      store.setConstructionPromptHint(`${meta.label}: ${meta.stepPrompts[0]}`);
      pointerRef.current?.resetConstructionState();
    }
  }, [
    ready,
    store.activeTool,
    store.activeConstructionTool,
    store.activeBasicShape,
    store.selectMode,
    store.solid3dDrawMode,
  ]);

  const prevCasioInsetRef = useRef<number>(0);

  // Sync docked right calculator sidebar inset smoothly without extra redraws while closed
  useEffect(() => {
    if (!ready || !pointerRef.current) return;
    const nextInset = store.casioOpen ? casioSidebarWidth : 0;
    if (nextInset === prevCasioInsetRef.current) return;
    prevCasioInsetRef.current = nextInset;
    pointerRef.current.setRightSidebarInsetAnimated(nextInset);
  }, [ready, store.casioOpen, casioSidebarWidth]);

  useEffect(() => {
    if (store.zoomPercent >= 95 && pageSidebarDismissed) {
      setPageSidebarDismissed(false);
    }
  }, [store.zoomPercent, pageSidebarDismissed]);

  const showPageSidebar =
    store.pageSidebarOpen === true
      ? true
      : store.pageSidebarOpen === false
        ? false
        : store.spaceMode === 'a4-vertical' &&
          store.zoomPercent < 95 &&
          !pageSidebarDismissed &&
          !store.snippetsDrawerOpen;

  const handleTogglePageSidebar = useCallback(() => {
    const st = useAppStore.getState();
    const currentlyShown =
      st.pageSidebarOpen === true
        ? true
        : st.pageSidebarOpen === false
          ? false
          : st.spaceMode === 'a4-vertical' &&
            st.zoomPercent < 95 &&
            !pageSidebarDismissed &&
            !st.snippetsDrawerOpen;
    setPageSidebarDismissed(currentlyShown);
    st.setPageSidebarOpen(!currentlyShown);
  }, [pageSidebarDismissed]);

  const maxContentY = (engineRef.current?.elements ?? []).reduce(
    (m, el) => Math.max(m, el.bbox.maxY),
    0
  );
  const totalA4Pages = Math.max(
    manualPageCount,
    Math.ceil((maxContentY + 80) / A4_PAGE_HEIGHT),
    activePageIndex + 1
  );

  const handleJumpToPage = useCallback((pageIndex: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.camera.y = pageIndex * A4_PAGE_HEIGHT - 16 / engine.camera.zoom;
    setActivePageIndex(pageIndex);
    pointerRef.current?.syncSelectionUI();
    engine.invalidateAll();
  }, []);

  const handleAddA4Page = useCallback(() => {
    const nextIdx = totalA4Pages;
    setManualPageCount(nextIdx + 1);
    handleJumpToPage(nextIdx);
  }, [handleJumpToPage, totalA4Pages]);

  const handleInsertA4Page = useCallback(
    (opts: { position: 'before' | 'after'; paperStyle?: PagePaperOverride | null }) => {
      const engine = engineRef.current;
      if (!engine) return;
      const st = useAppStore.getState();
      const currentIdx = Math.max(0, activePageIndex);
      const insertIdx = opts.position === 'before' ? currentIdx : currentIdx + 1;
      const insertY = insertIdx * A4_PAGE_HEIGHT;

      const beforeMoved: BoardElement[] = [];
      const afterMoved: BoardElement[] = [];
      const shiftedElements = engine.elements.map((el) => {
        const centerY = (el.bbox.minY + el.bbox.maxY) * 0.5;
        if (centerY >= insertY) {
          const moved = translateElement(el, 0, A4_PAGE_HEIGHT);
          beforeMoved.push(el);
          afterMoved.push(moved);
          return moved;
        }
        return el;
      });

      if (afterMoved.length > 0) {
        pointerRef.current?.clearSelection();
        engine.setElements(shiftedElements);
        syncLatexOverlayList(shiftedElements);
        historyRef.current?.push({
          label: 'Thêm trang A4',
          deltas: [{ type: 'update', before: beforeMoved, after: afterMoved }],
        });
        syncUndoRedo();
      }

      const currentPageBg = resolvePageBackground(st.background, currentIdx);
      const targetStyle: PagePaperOverride = opts.paperStyle ?? {
        preset: currentPageBg.preset,
        color: currentPageBg.color,
        gridType: currentPageBg.gridType,
      };

      const nextOverrides: Record<number, PagePaperOverride> = {};
      if (st.background.pageOverrides) {
        for (const [kStr, val] of Object.entries(st.background.pageOverrides)) {
          const p = Number(kStr);
          if (!Number.isFinite(p)) continue;
          nextOverrides[p >= insertIdx ? p + 1 : p] = val;
        }
      }

      const matchesBoardBase =
        targetStyle.preset === st.background.preset &&
        targetStyle.color === st.background.color &&
        targetStyle.gridType === st.background.gridType;
      if (!matchesBoardBase) {
        nextOverrides[insertIdx] = targetStyle;
      }

      st.setBackground({
        showA4Guides: true,
        pageOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
      });

      setManualPageCount((prev) => Math.max(prev + 1, totalA4Pages + 1, insertIdx + 1));
      handleJumpToPage(insertIdx);
      scheduleBoardSave(afterMoved.length > 0 ? shiftedElements : undefined);
    },
    [
      activePageIndex,
      handleJumpToPage,
      scheduleBoardSave,
      syncLatexOverlayList,
      syncUndoRedo,
      totalA4Pages,
    ]
  );

  const prevIsDarkRef = useRef<boolean | null>(null);

  // Sync background / spaceMode changes to CanvasEngine + IndexedDB
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !ready) return;

    const isDarkNow = BACKGROUND_PRESETS[store.background.preset]?.isDark ?? true;
    if (prevIsDarkRef.current !== null && prevIsDarkRef.current !== isDarkNow) {
      // Auto-adapt neutral chalk/ink elements (#f8fafc <-> #0f172a) so existing tables/notes never vanish when switching board theme
      const adapted = engine.elements.map((el) => {
        if (
          el.type === 'stroke' ||
          el.type === 'geometry' ||
          el.type === 'latex' ||
          el.type === 'variation-table'
        ) {
          const c = el.color.toLowerCase();
          if (!isDarkNow && (c === '#f8fafc' || c === '#ffffff' || c === '#fef9c3')) {
            return { ...el, color: '#0f172a' };
          }
          if (isDarkNow && (c === '#0f172a' || c === '#1e293b' || c === '#000000')) {
            return { ...el, color: '#f8fafc' };
          }
        } else if (el.type === 'function-graph') {
          const c = el.axisColor.toLowerCase();
          if (!isDarkNow && (c === '#f8fafc' || c === '#ffffff')) {
            return { ...el, axisColor: '#0f172a' };
          }
          if (isDarkNow && (c === '#0f172a' || c === '#1e293b')) {
            return { ...el, axisColor: '#f8fafc' };
          }
        }
        return el;
      });
      engine.setElements(adapted);
    }
    prevIsDarkRef.current = isDarkNow;

    engine.camera.setSpaceMode(store.spaceMode);
    engine.setBackground(store.background, store.spaceMode);
    scheduleBoardSave();
  }, [ready, scheduleBoardSave, store.background, store.spaceMode]);

  // Persist ALL user settings to IndexedDB immediately (short debounce + unload flush)
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void saveSettings(buildSettingsSnapshotFromStore());
    }, 120);
    return () => window.clearTimeout(timer);
  }, [
    ready,
    store.activeTool,
    store.penStyle,
    store.fountainContrast,
    store.penCursorStyle,
    store.dashedMode,
    store.eraserMode,
    store.selectMode,
    store.inkToShapeEnabled,
    store.laserColor,
    store.laserMode,
    store.textFontSize,
    store.textFontFamily,
    store.textAlign,
    store.textColor,
    store.textFrameStyle,
    store.textFrameAccent,
    store.activeBasicShape,
    store.regularPolygonSides,
    store.setSquareVariant,
    store.palmRejection,
    store.multiPenMode,
    store.stylusBarrelAction,
    store.scribbleEraseEnabled,
    store.pressureEnabled,
    store.pressureSensitivity,
    store.stabilizerLevel,
    store.targetFps,
    store.highlighterStraighten,
    store.highlighterSize,
    store.highlighterOpacity,
    store.highlighterColor,
    store.highlighterSlots,
    store.eraserRadius,
    store.penSlots,
    store.activeSlotId,
    store.quickPenSizes,
    store.activeQuickSizeIndex,
    store.shortcuts,
    store.toolbarDock,
    store.autoSmartInvertOnDark,
    store.openLibraryOnLaunch,
    store.boardId,
  ]);

  // Ensure settings are flushed right before tab hide / window close (especially Electron .exe exit)
  useEffect(() => {
    if (!ready) return;
    const flushNow = () => {
      void saveSettings(buildSettingsSnapshotFromStore());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('beforeunload', flushNow);
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushNow);
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready]);

  const handleImportPdfPagesToA4 = useCallback(
    async (pages: PdfImportPageDescriptor[]) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer || pages.length === 0) return;

      const st = useAppStore.getState();
      if (st.spaceMode !== 'a4-vertical') {
        st.setSpaceMode('a4-vertical');
      }
      const isDarkBg = BACKGROUND_PRESETS[st.background.preset]?.isDark ?? true;
      const filterMode: ImageFilterMode =
        st.autoSmartInvertOnDark && isDarkBg ? 'smart-invert' : 'original';

      let maxContentY = 0;
      for (const el of engine.elements) {
        if (el.bbox.maxY > maxContentY) maxContentY = el.bbox.maxY;
      }
      const startPageIdx = engine.elements.length === 0 ? 0 : Math.ceil(maxContentY / A4_PAGE_HEIGHT);

      const newImages: ImageElement[] = [];
      for (let i = 0; i < pages.length; i++) {
        const pg = pages[i];
        const fitScale = Math.min(
          A4_PAGE_WIDTH / Math.max(1, pg.width),
          A4_PAGE_HEIGHT / Math.max(1, pg.height)
        );
        let w = pg.width * fitScale;
        let h = pg.height * fitScale;
        if (Math.abs(w - A4_PAGE_WIDTH) < 2) w = A4_PAGE_WIDTH;
        if (Math.abs(h - A4_PAGE_HEIGHT) < 2) h = A4_PAGE_HEIGHT;
        const pageTop = (startPageIdx + i) * A4_PAGE_HEIGHT;
        const x = Math.abs(w - A4_PAGE_WIDTH) < 0.5 ? 0 : (A4_PAGE_WIDTH - w) / 2;
        const y =
          Math.abs(h - A4_PAGE_HEIGHT) < 0.5 ? pageTop : pageTop + (A4_PAGE_HEIGHT - h) / 2;
        const imgEl: ImageElement = {
          id: generateId('img'),
          type: 'image',
          zIndex: 1,
          assetId: '',
          pdfSource: pg.pdfSource,
          locked: true,
          x,
          y,
          width: w,
          height: h,
          rotation: 0,
          filterMode,
          bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
        };
        imgEl.bbox = recomputeElementBBox(imgEl);
        newImages.push(imgEl);
      }

      const maxZ = engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
      const stamped = newImages.map((img, idx) => ({ ...img, zIndex: maxZ + 1 + idx }));
      const next = [...engine.elements, ...stamped];
      historyRef.current.push({
        label: `Chèn ${stamped.length} trang PDF gốc lên A4`,
        deltas: [{ type: 'add', elements: stamped }],
      });
      engine.setElements(next);
      setManualPageCount((prev) => Math.max(prev, startPageIdx + stamped.length));
      handleJumpToPage(startPageIdx);
      useAppStore.getState().setUndoRedoState(historyRef.current.canUndo, historyRef.current.canRedo);
      useAppStore.getState().setPdfPanelOpen(false);
      useAppStore.getState().setActiveTool('pen');
      scheduleBoardSave();
      showToast(`Đã chèn ${stamped.length} trang PDF giữ nguyên 100% chi tiết gốc!`);
    },
    [handleJumpToPage, scheduleBoardSave, showToast]
  );

  const handleInsertSolid3D = useCallback(
    (solidEl: GeometryElement) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;
      const center = engine.camera.screenToWorld(
        engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      const positioned: GeometryElement = {
        ...solidEl,
        vertices: solidEl.vertices.map((v) => ({ ...v, x: v.x + center.x, y: v.y + center.y })),
        ...(solidEl.solid3d
          ? {
              solid3d: {
                ...solidEl.solid3d,
                cx: solidEl.solid3d.cx + center.x,
                cy: solidEl.solid3d.cy + center.y,
              },
            }
          : {}),
      };
      positioned.bbox = recomputeElementBBox(positioned);
      pointer.insertBoardElement(positioned, true);
      useAppStore.getState().setActiveTool('pen');
      showToast('Đã đặt hình không gian 3D lên bảng — sẵn sàng viết bằng bút hiện tại');
    },
    [showToast]
  );

  const handleUploadImageFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Không đọc được ảnh'));
          el.src = url;
        });
        await placeImageBlobOnBoard(file, img.naturalWidth || 400, img.naturalHeight || 300, 'Đã chèn ảnh');
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [placeImageBlobOnBoard]
  );

  const handleInsertMathStamp = useCallback(
    (stampId: string) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;
      const st = useAppStore.getState();
      const color = st.penSlots.find((s) => s.id === st.activeSlotId)?.color ?? '#f8fafc';
      const center = engine.camera.screenToWorld(
        engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      const geo = createMathStampElement(stampId, center, color, 2.6, 1);
      pointer.insertGeometryElement(geo, true);
      st.setActiveTool('pen');
      showToast('Đã chèn hình học — sẵn sàng viết bằng bút hiện tại');
    },
    [showToast]
  );

  const handleLatexSubmit = useCallback(
    (payload: LatexSubmitPayload) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      if (payload.editingId) {
        const existing = engine.elements.find((e) => e.id === payload.editingId);
        if (existing && existing.type === 'latex') {
          const updated: LatexElement = {
            ...existing,
            content: payload.content,
            fontSize: payload.fontSize,
            fontFamily: payload.fontFamily,
            color: payload.color,
            width: payload.width,
            height: payload.height,
            renderMode: payload.renderMode,
            problemConfig: payload.problemConfig,
            compiledSvg: payload.compiledSvg,
            tikzTransparentBg: payload.tikzTransparentBg,
            tikzInvertOnDark: payload.tikzInvertOnDark,
          };
          updated.bbox = recomputeElementBBox(updated);
          pointer.updateBoardElement(updated);
          useAppStore.getState().setActiveTool('pen');
          return;
        }
      }

      const st = useAppStore.getState();
      const hasRightPanel = st.pdfPanelOpen || st.examTexPanelOpen || st.casioOpen;
      const center = engine.camera.screenToWorld(
        hasRightPanel ? engine.camera.viewportWidth * 0.34 : engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      let placedX = center.x - payload.width / 2;
      const placedY = Math.max(24, center.y - payload.height / 2);
      if (st.background.showA4Guides && payload.width < A4_PAGE_WIDTH - 24) {
        placedX = Math.max(16, Math.min(A4_PAGE_WIDTH - payload.width - 16, placedX));
      }
      const el: LatexElement = {
        id: generateId('ltx'),
        type: 'latex',
        zIndex: 1,
        content: payload.content,
        x: placedX,
        y: placedY,
        fontSize: payload.fontSize,
        fontFamily: payload.fontFamily,
        color: payload.color,
        width: payload.width,
        height: payload.height,
        renderMode: payload.renderMode,
        problemConfig: payload.problemConfig,
        compiledSvg: payload.compiledSvg,
        tikzTransparentBg: payload.tikzTransparentBg,
        tikzInvertOnDark: payload.tikzInvertOnDark,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      el.bbox = recomputeElementBBox(el);
      pointer.insertBoardElement(el, false);
      st.setActiveTool('pen');
      showToast(
        payload.renderMode === 'tikz'
          ? 'Đã chèn hình TikZ sắc nét (nhấp đúp để sửa mã TikZ)'
          : `Đã chèn ${payload.problemConfig?.title || 'Đề bài LaTeX'} (nhấp đúp để chỉnh sửa)`
      );
    },
    [showToast]
  );

  const handleInlineTextCommit = useCallback(
    (payload: {
      editingId?: string;
      worldX: number;
      worldY: number;
      content: string;
      fontSize: number;
      fontFamily: import('../types/scene').LatexFontFamily;
      textAlign: import('../types/scene').TextAlignMode;
      color: string;
      width: number;
      height: number;
      textFrameStyle: import('../types/scene').TextBoxFrameStyle;
      textFrameAccent: string;
    }) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      const st = useAppStore.getState();
      st.setTextFontSize(payload.fontSize);
      st.setTextFontFamily(payload.fontFamily);
      st.setTextAlign(payload.textAlign);
      st.setTextColor(payload.color);
      st.setTextFrameStyle(payload.textFrameStyle);
      st.setTextFrameAccent(payload.textFrameAccent);
      st.closeInlineTextDraft();
      if (!engine || !pointer) return;

      if (payload.editingId) {
        const existing = engine.elements.find((e) => e.id === payload.editingId);
        if (existing && existing.type === 'latex') {
          const updated: LatexElement = {
            ...existing,
            content: payload.content,
            fontSize: payload.fontSize,
            fontFamily: payload.fontFamily,
            textAlign: payload.textAlign,
            color: payload.color,
            width: payload.width,
            height: payload.height,
            renderMode: 'latex',
            textFrameStyle: payload.textFrameStyle,
            textFrameAccent: payload.textFrameAccent,
          };
          updated.bbox = recomputeElementBBox(updated);
          pointer.updateBoardElement(updated);
          return;
        }
      }

      const el: LatexElement = {
        id: generateId('ltx'),
        type: 'latex',
        zIndex: 1,
        content: payload.content,
        x: payload.worldX,
        y: payload.worldY,
        fontSize: payload.fontSize,
        fontFamily: payload.fontFamily,
        textAlign: payload.textAlign,
        color: payload.color,
        width: payload.width,
        height: payload.height,
        renderMode: 'latex',
        textFrameStyle: payload.textFrameStyle,
        textFrameAccent: payload.textFrameAccent,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      el.bbox = recomputeElementBBox(el);
      pointer.insertBoardElement(el, false);
    },
    []
  );

  const handleFrameSubmit = useCallback(
    (payload: CalloutFrameSubmitPayload) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      if (payload.editingId) {
        const existing = engine.elements.find((e) => e.id === payload.editingId);
        if (existing && existing.type === 'frame') {
          const updated: CalloutFrameElement = {
            ...existing,
            title: payload.title,
            color: payload.color,
            style: payload.style,
            width: payload.width,
            height: payload.height,
            fillBackground: payload.fillBackground,
          };
          updated.bbox = recomputeElementBBox(updated);
          pointer.updateBoardElement(updated);
          return;
        }
      }

      const st = useAppStore.getState();
      const center = engine.camera.screenToWorld(
        engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      let x = center.x - payload.width / 2;
      const y = Math.max(24, center.y - payload.height / 2);
      if (st.background.showA4Guides) {
        x = Math.max(16, Math.min(A4_PAGE_WIDTH - payload.width - 16, x));
      }

      const el: CalloutFrameElement = {
        id: generateId('frm'),
        type: 'frame',
        zIndex: 1,
        x,
        y,
        width: payload.width,
        height: payload.height,
        title: payload.title,
        color: payload.color,
        style: payload.style,
        fillBackground: payload.fillBackground,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      el.bbox = recomputeElementBBox(el);
      pointer.insertBoardElement(el, true);
      if (st.activeTool !== 'pen') {
        preserveSelectionOnNextToolChangeRef.current = true;
        st.setActiveTool('pen');
      }
      showToast('Đã chèn khung — có thể dùng Bút hoặc Text viết trực tiếp vào trong khung');
    },
    [showToast]
  );

  const handleVariationSubmit = useCallback(
    (payload: VariationSubmitPayload) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      const st = useAppStore.getState();
      const color = BACKGROUND_PRESETS[st.background.preset]?.defaultPenColor ?? '#f8fafc';
      const gridSpacing = Math.max(12, st.background.gridSpacing);
      const clampToA4 = st.background.showA4Guides;

      const fitSvgLayout = (
        anchorCenter: { x: number; y: number },
        targetW?: number
      ): { x: number; y: number; width: number; height: number } => {
        if (payload.compiledSvg && payload.naturalWidth && payload.naturalHeight) {
          const maxW = clampToA4 ? A4_PAGE_WIDTH - 48 : 820;
          const desiredW = Math.min(
            maxW,
            Math.max(320, targetW ?? payload.naturalWidth * 1.18)
          );
          const desiredH = Math.round((desiredW * payload.naturalHeight) / payload.naturalWidth);
          let lx = anchorCenter.x - desiredW / 2;
          const ly = Math.max(0, anchorCenter.y - desiredH / 2);
          if (clampToA4) {
            lx = Math.max(0, Math.min(A4_PAGE_WIDTH - desiredW, lx));
          }
          return { x: Math.round(lx), y: Math.round(ly), width: Math.round(desiredW), height: desiredH };
        }
        return computePaperAlignedVariationLayout(
          payload.data,
          gridSpacing,
          anchorCenter,
          targetW,
          clampToA4
        );
      };

      if (payload.editingId) {
        const existing = engine.elements.find((e) => e.id === payload.editingId);
        if (existing && existing.type === 'variation-table') {
          const existingCenter = {
            x: existing.x + existing.width / 2,
            y: existing.y + existing.height / 2,
          };
          const layout = fitSvgLayout(existingCenter, existing.width);
          const updated: VariationTableElement = {
            ...existing,
            ...layout,
            data: payload.data,
            compiledSvg: payload.compiledSvg,
          };
          updated.bbox = recomputeElementBBox(updated);
          pointer.updateBoardElement(updated);
          useAppStore.getState().setActiveTool('pen');
          return;
        }
      }

      const center = engine.camera.screenToWorld(
        engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      const layout = fitSvgLayout(center);
      const el: VariationTableElement = {
        id: generateId('bbt'),
        type: 'variation-table',
        zIndex: 1,
        ...layout,
        color,
        data: payload.data,
        compiledSvg: payload.compiledSvg,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      el.bbox = recomputeElementBBox(el);
      pointer.insertBoardElement(el, true);
      if (st.activeTool !== 'pen') {
        preserveSelectionOnNextToolChangeRef.current = true;
        st.setActiveTool('pen');
      }
      showToast(
        payload.compiledSvg
          ? 'Đã chèn Bảng biến thiên chuẩn LaTeX sắc nét (nhấp đúp để sửa)'
          : 'Đã chèn Bảng biến thiên khớp ô ly (kéo để di chuyển, nhấp đúp để sửa)'
      );
    },
    [showToast]
  );

  const handlePlotterSubmit = useCallback(
    (payload: { data: FunctionGraphData; editingId?: string }) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      const st = useAppStore.getState();
      const axisColor = BACKGROUND_PRESETS[st.background.preset]?.defaultPenColor ?? '#f8fafc';
      const gridSpacing = Math.max(12, st.background.gridSpacing);
      const clampToA4 = st.background.showA4Guides;

      if (payload.editingId) {
        const existing = engine.elements.find((e) => e.id === payload.editingId);
        if (existing && existing.type === 'function-graph') {
          const existingCenter = {
            x: existing.x + existing.width / 2,
            y: existing.y + existing.height / 2,
          };
          const layout = computePaperAlignedGraphLayout(
            payload.data,
            gridSpacing,
            existingCenter,
            1,
            clampToA4
          );
          const updated: FunctionGraphElement = {
            ...existing,
            ...layout,
            data: payload.data,
          };
          updated.bbox = recomputeElementBBox(updated);
          pointer.updateBoardElement(updated);
          useAppStore.getState().setActiveTool('pen');
          return;
        }
      }

      const center = engine.camera.screenToWorld(
        engine.camera.viewportWidth / 2,
        engine.camera.viewportHeight / 2
      );
      const layout = computePaperAlignedGraphLayout(
        payload.data,
        gridSpacing,
        center,
        1,
        clampToA4
      );
      const el: FunctionGraphElement = {
        id: generateId('grf'),
        type: 'function-graph',
        zIndex: 1,
        ...layout,
        axisColor,
        data: payload.data,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      el.bbox = recomputeElementBBox(el);
      pointer.insertBoardElement(el, true);
      if (st.activeTool !== 'pen') {
        preserveSelectionOnNextToolChangeRef.current = true;
        st.setActiveTool('pen');
      }
      showToast('Đã dán Đồ thị hàm số khớp ô ly (kéo để di chuyển, nhấp đúp để chỉnh sửa)');
    },
    [showToast]
  );

  const flushCurrentBoardWithThumbnail = useCallback(async (): Promise<BoardRecord | null> => {
    const board = activeBoardRef.current;
    const engine = engineRef.current;
    if (!board || !engine) return null;

    let thumbnailDataUrl = board.thumbnailDataUrl;
    if (bgCanvasRef.current && committedCanvasRef.current) {
      try {
        const srcW = bgCanvasRef.current.width;
        const srcH = bgCanvasRef.current.height;
        const targetRatio = 3 / 4;
        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;
        if (srcW > 0 && srcH > 0) {
          if (srcW / srcH > targetRatio) {
            sw = Math.round(srcH * targetRatio);
            sx = Math.round((srcW - sw) / 2);
          } else {
            sh = Math.round(srcW / targetRatio);
          }
          const thumb = document.createElement('canvas');
          thumb.width = 270;
          thumb.height = 360;
          const tctx = thumb.getContext('2d');
          if (tctx) {
            const isDarkThumbBg =
              BACKGROUND_PRESETS[useAppStore.getState().background.preset]?.isDark ?? true;
            tctx.drawImage(bgCanvasRef.current, sx, sy, sw, sh, 0, 0, thumb.width, thumb.height);
            if (underlayCanvasRef.current) {
              tctx.drawImage(
                underlayCanvasRef.current,
                sx,
                sy,
                sw,
                sh,
                0,
                0,
                thumb.width,
                thumb.height
              );
            }
            if (committedHighlightCanvasRef.current) {
              tctx.save();
              tctx.globalCompositeOperation = isDarkThumbBg ? 'screen' : 'multiply';
              tctx.drawImage(
                committedHighlightCanvasRef.current,
                sx,
                sy,
                sw,
                sh,
                0,
                0,
                thumb.width,
                thumb.height
              );
              tctx.restore();
            }
            tctx.drawImage(
              committedCanvasRef.current,
              sx,
              sy,
              sw,
              sh,
              0,
              0,
              thumb.width,
              thumb.height
            );
            thumbnailDataUrl = thumb.toDataURL('image/jpeg', 0.78);
          }
        }
      } catch {
        // Ignore thumbnail failure
      }
    }

    const st = useAppStore.getState();
    const latest = buildBoardWithActiveSheet(
      board,
      st.spaceMode,
      st.background,
      engine.camera.toState(),
      engine.elements,
      thumbnailDataUrl
    );
    activeBoardRef.current = latest;
    await saveBoardState(latest);
    return latest;
  }, [buildBoardWithActiveSheet]);

  const applySheetToCanvas = useCallback(
    (sheet: {
      spaceMode: BoardSpaceMode;
      background: BackgroundConfig;
      camera: CameraState;
      elements: BoardElement[];
    }) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;

      historyRef.current.clear();
      pointer.clearSelection();
      syncUndoRedo();
      const nextIsDark = BACKGROUND_PRESETS[sheet.background.preset]?.isDark ?? true;
      prevIsDarkRef.current = nextIsDark;

      engine.camera.applyState(sheet.camera);
      engine.camera.setSpaceMode(sheet.spaceMode);
      if (sheet.elements.length === 0 && sheet.spaceMode === 'a4-vertical') {
        engine.camera.centerOnA4Page();
      }
      useAppStore.getState().setZoomPercent(engine.camera.zoom * 100);
      const nextElements = lockImportedFullPdfPages(sheet.elements);
      engine.setBackground(sheet.background, sheet.spaceMode);
      engine.setElements(nextElements);
      syncLatexOverlayList(nextElements);
      engine.invalidateAll();
    },
    [syncLatexOverlayList, syncUndoRedo]
  );

  const handleSelectBoard = useCallback(
    async (nextBoard: BoardRecord | null, options?: { skipFlush?: boolean }) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (!nextBoard) {
        activeBoardRef.current = null;
        const st = useAppStore.getState();
        const emptySheet = {
          spaceMode: 'a4-vertical' as BoardSpaceMode,
          background: {
            preset: 'whiteboard' as const,
            color: '#ffffff',
            gridType: 'ruled' as const,
            gridSpacing: 32,
            gridOpacity: 0.22,
            showA4Guides: true,
          },
          camera: { x: -120, y: -32, zoom: 1 },
          elements: [] as BoardElement[],
        };
        prevIsDarkRef.current = false;
        st.setBoardMeta({
          boardId: '',
          boardTitle: 'Chưa có sổ',
          spaceMode: emptySheet.spaceMode,
          background: emptySheet.background,
          sheetsMeta: [],
          activeSheetId: '',
        });
        applySheetToCanvas(emptySheet);
        return;
      }

      if (nextBoard.id === activeBoardRef.current?.id) {
        activeBoardRef.current = { ...activeBoardRef.current, title: nextBoard.title };
        const st = useAppStore.getState();
        st.setBoardMeta({
          boardId: nextBoard.id,
          boardTitle: nextBoard.title,
          spaceMode: st.spaceMode,
          background: st.background,
        });
        return;
      }
      if (!options?.skipFlush) {
        await flushCurrentBoardWithThumbnail();
      }
      const { sheets, activeSheetId, activeSheet } = normalizeBoardSheets(nextBoard);
      const hydrated: BoardRecord = {
        ...nextBoard,
        sheets,
        activeSheetId,
        spaceMode: activeSheet.spaceMode,
        background: activeSheet.background,
        camera: activeSheet.camera,
        elements: activeSheet.elements,
      };
      activeBoardRef.current = hydrated;

      const st = useAppStore.getState();
      prevIsDarkRef.current = BACKGROUND_PRESETS[activeSheet.background.preset]?.isDark ?? true;
      st.setBoardMeta({
        boardId: hydrated.id,
        boardTitle: hydrated.title,
        spaceMode: activeSheet.spaceMode,
        background: activeSheet.background,
        sheetsMeta: sheets.map((s) => ({ id: s.id, name: s.name })),
        activeSheetId,
      });

      applySheetToCanvas(activeSheet);
    },
    [applySheetToCanvas, flushCurrentBoardWithThumbnail]
  );

  const handleRenameActiveBoard = useCallback((boardId: string, newTitle: string) => {
    const st = useAppStore.getState();
    st.renameBoardTab(boardId, newTitle);
    if (activeBoardRef.current && activeBoardRef.current.id === boardId) {
      activeBoardRef.current = { ...activeBoardRef.current, title: newTitle };
      st.setBoardMeta({
        boardId,
        boardTitle: newTitle,
        spaceMode: st.spaceMode,
        background: st.background,
      });
    }
  }, []);

  const handleSelectBoardTab = useCallback(
    async (targetBoardId: string) => {
      if (targetBoardId === activeBoardRef.current?.id) return;
      const target = await getBoardById(targetBoardId);
      if (!target) {
        useAppStore.getState().removeBoardTabs([targetBoardId]);
        return;
      }
      await handleSelectBoard(target);
    },
    [handleSelectBoard]
  );

  const handleCloseBoardTab = useCallback(
    async (targetBoardId: string) => {
      const st = useAppStore.getState();
      const currentTabs = st.openBoards;
      const closedIdx = currentTabs.findIndex((t) => t.id === targetBoardId);
      if (closedIdx === -1) return;
      const remaining = currentTabs.filter((t) => t.id !== targetBoardId);
      const isClosingActive = activeBoardRef.current?.id === targetBoardId;

      if (isClosingActive) {
        if (remaining.length > 0) {
          const nextTab = remaining[Math.min(closedIdx, remaining.length - 1)];
          const nextBoard = await getBoardById(nextTab.id);
          st.removeBoardTabs([targetBoardId]);
          if (nextBoard) {
            await handleSelectBoard(nextBoard);
          } else {
            await handleSelectBoard(null);
            st.setBoardManagerOpen(true);
          }
        } else {
          await flushCurrentBoardWithThumbnail();
          st.removeBoardTabs([targetBoardId]);
          await handleSelectBoard(null, { skipFlush: true });
          st.setBoardManagerOpen(true);
        }
      } else {
        st.removeBoardTabs([targetBoardId]);
      }
    },
    [flushCurrentBoardWithThumbnail, handleSelectBoard]
  );

  const handleRenameBoardTab = useCallback(
    async (targetBoardId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      await renameBoard(targetBoardId, trimmed);
      handleRenameActiveBoard(targetBoardId, trimmed);
    },
    [handleRenameActiveBoard]
  );

  const handleSaveSelectionToSnippets = useCallback(
    async (title: string, tags: string[]) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer || pointer.selectedIds.size === 0) return;
      const selected = engine.elements.filter((el) => pointer.selectedIds.has(el.id));
      await saveElementsAsSnippet(title, tags, selected);
      setSnippetsRefreshTick((t) => t + 1);
      showToast(`Đã lưu "${title}" vào Kho Công thức`);
    },
    [showToast]
  );

  const handleInsertSnippetAt = useCallback(
    (snippet: SnippetRecord, worldPoint?: { x: number; y: number }) => {
      const engine = engineRef.current;
      const pointer = pointerRef.current;
      if (!engine || !pointer) return;
      const target =
        worldPoint ??
        engine.camera.screenToWorld(
          engine.camera.viewportWidth / 2,
          engine.camera.viewportHeight / 2
        );
      const maxZ = engine.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
      const clones = instantiateSnippetElements(snippet, target, maxZ);
      if (clones.length === 0) return;
      const next = [...engine.elements, ...clones];
      historyRef.current.push({
        label: `Chèn mẫu: ${snippet.title}`,
        deltas: [{ type: 'add', elements: clones }],
      });
      pointer.selectedIds = new Set(clones.map((c) => c.id));
      engine.setElements(next);
      pointer.syncSelectionUI();
      if (useAppStore.getState().activeTool !== 'pen') {
        preserveSelectionOnNextToolChangeRef.current = true;
        useAppStore.getState().setActiveTool('pen');
      }
      syncUndoRedo();
      scheduleBoardSave(next);
      showToast(`Đã chèn "${snippet.title}"`);
    },
    [scheduleBoardSave, showToast, syncUndoRedo]
  );

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = useCallback(
    async (
      scope: 'viewport' | 'full',
      printLightMode: boolean,
      qualityScale: PngQualityScale = 6
    ) => {
      const latest = await flushCurrentBoardWithThumbnail();
      const engine = engineRef.current;
      if (!latest || !engine) return;
      const blob = await exportBoardAsPng(latest, engine.camera, {
        scope,
        printLightMode,
        qualityScale,
      });
      const safeName = latest.title.replace(/[\\/:*?"<>|]/g, '_');
      triggerDownload(blob, `${safeName}.png`);
      showToast(`Đã xuất ảnh PNG siêu nét (${qualityScale}x)`);
    },
    [flushCurrentBoardWithThumbnail, showToast]
  );

  const handleExportPdf = useCallback(async () => {
    const latest = await flushCurrentBoardWithThumbnail();
    if (!latest) return;
    const res = await exportBoardToSmartPdf(latest, {
      printLightMode: false,
    });
    const safeName = latest.title.replace(/[\\/:*?"<>|]/g, '_');
    triggerDownload(res.blob, `${safeName}.pdf`);
    showToast(`Đã xuất PDF phân trang thông minh (${res.pageCount} trang A4)`);
  }, [flushCurrentBoardWithThumbnail, showToast]);

  const handleExportMathboard = useCallback(async () => {
    const latest = await flushCurrentBoardWithThumbnail();
    if (!latest) return;
    const blob = await exportBoardAsMathboardFile(latest);
    const safeName = latest.title.replace(/[\\/:*?"<>|]/g, '_');
    triggerDownload(blob, `${safeName}.mathboard`);
    showToast('Đã xuất tệp dự án .mathboard');
  }, [flushCurrentBoardWithThumbnail, showToast]);

  const handleCaptureAppScreen = useCallback(
    async (screenRect?: CaptureScreenRect) => {
      const engine = engineRef.current;
      if (!engine) return;
      setLastCaptureRect(screenRect);
      useAppStore.getState().setCaptureModalOpen(true);
      setCapturingScreen(true);
      setCaptureScreenError(null);
      try {
        const res = await captureAppViewportToPng({
          engine,
          latexOverlayContainer: latexTransformRef.current?.parentElement ?? null,
          loadAssetBlob,
          screenRect,
        });
        const copied = await writePngBlobToClipboard(res.blob);
        setCapturedScreen({
          blob: res.blob,
          width: res.width,
          height: res.height,
          copiedToClipboard: copied,
        });
        showToast(
          copied
            ? 'Đã chụp màn hình siêu nét & lưu vào bộ nhớ tạm'
            : 'Đã chụp màn hình siêu nét'
        );
      } catch (err) {
        setCaptureScreenError(
          err instanceof Error ? err.message : 'Không thể chụp màn hình hiện tại'
        );
      } finally {
        setCapturingScreen(false);
      }
    },
    [showToast]
  );

  const isPointerCursor =
    store.activeTool === 'lasso' ||
    (store.activeTool === 'construct' && store.activeConstructionTool === 'move-point');

  const isPanCursor =
    spacePanning ||
    store.activeTool === 'hand' ||
    (store.activeTool === 'construct' && store.activeConstructionTool === 'pan-view');

  const useCustomWriteCursor =
    !isPanCursor && store.activeTool !== 'eraser' && !isPointerCursor;

  const cursorClass = isPanCursor
    ? 'cursor-grab active:cursor-grabbing'
    : store.activeTool === 'eraser'
      ? 'cursor-none'
      : isPointerCursor
        ? 'cursor-default'
        : 'cf-custom-write-cursor';

  const customWriteCursorStyle = useCustomWriteCursor
    ? ({ '--cf-write-cursor': resolvePenCursorCss(store.penCursorStyle) } as React.CSSProperties)
    : undefined;

  const isDarkCanvasBg = BACKGROUND_PRESETS[store.background.preset]?.isDark ?? true;
  const highlightCanvasBlendStyle: React.CSSProperties = {
    mixBlendMode: isDarkCanvasBg ? 'screen' : 'multiply',
  };

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      onPointerDown={() => {
        if (store.openPopover !== 'none') {
          store.setOpenPopover('none');
        }
      }}
    >
      {/* Open Notebooks Tabs Bar with Home button */}
      <NotebookTabsBar
        onSelectBoardTab={(id) => void handleSelectBoardTab(id)}
        onCloseBoardTab={(id) => void handleCloseBoardTab(id)}
        onRenameBoardTab={(id, title) => void handleRenameBoardTab(id, title)}
        onOpenLibrary={() => {
          store.setOpenPopover('none');
          store.setBoardManagerOpen(true);
        }}
      />

      {/* Fixed Full-Width Top Toolbar */}
      <FloatingToolbar
        onUndo={handleUndo}
        onRedo={handleRedo}
        onAddPage={handleAddA4Page}
        onInsertPage={handleInsertA4Page}
        activePageIndex={activePageIndex}
        onTriggerImageUpload={() => imageUploadInputRef.current?.click()}
        onCaptureScreen={() => void handleCaptureAppScreen()}
        onStartRegionCapture={() => {
          setRegionDragBox(null);
          setRegionCaptureActive(true);
        }}
        pageSidebarOpen={showPageSidebar}
        onTogglePageSidebar={handleTogglePageSidebar}
      />

      {/* Middle Canvas Workspace */}
      <div className="relative min-h-0 flex-1 w-full overflow-hidden">
        {/* Interactive Canvas Host: contains ONLY the canvas stack so UI chrome never triggers canvas pointer capture */}
        <div
          ref={hostRef}
          style={{ ...customWriteCursorStyle, isolation: 'isolate' }}
          className={`chalkflow-canvas-host absolute inset-0 h-full w-full overflow-hidden ${cursorClass}`}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-chalkflow-snippet')) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            const snippetId = e.dataTransfer.getData('application/x-chalkflow-snippet');
            if (!snippetId || !engineRef.current || !hostRef.current) return;
            e.preventDefault();
            const rect = hostRef.current.getBoundingClientRect();
            const worldPt = engineRef.current.camera.screenToWorld(
              e.clientX - rect.left,
              e.clientY - rect.top
            );
            void db.snippets.get(snippetId).then((rec) => {
              if (rec) handleInsertSnippetAt(rec, worldPt);
            });
          }}
        >
          <canvas
            ref={bgCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <canvas
            ref={underlayCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <canvas
            ref={committedHighlightCanvasRef}
            style={highlightCanvasBlendStyle}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <canvas
            ref={activeHighlightCanvasRef}
            style={highlightCanvasBlendStyle}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <canvas
            ref={committedCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <LatexOverlayLayer
            elements={latexElements.filter((el) => el.id !== store.inlineTextDraft?.editingId)}
            transformRef={latexTransformRef}
          />
          <canvas
            ref={activeCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <InlineTextLatexEditor
            draft={store.inlineTextDraft}
            camera={{
              x: engineRef.current?.camera.x ?? 0,
              y: engineRef.current?.camera.y ?? 0,
              zoom: engineRef.current?.camera.zoom ?? 1,
            }}
            viewportSize={{
              width: engineRef.current?.camera.viewportWidth || window.innerWidth,
              height: engineRef.current?.camera.viewportHeight || window.innerHeight,
            }}
            isDarkCanvas={BACKGROUND_PRESETS[store.background.preset]?.isDark ?? true}
            onCommit={handleInlineTextCommit}
            onDelete={(id) => {
              store.closeInlineTextDraft();
              pointerRef.current?.deleteBoardElementById(id);
            }}
            onCancel={store.closeInlineTextDraft}
          />
        </div>

        <PageThumbnailsSidebar
          visible={showPageSidebar}
          pageCount={totalA4Pages}
          activePageIndex={activePageIndex}
          elements={engineRef.current?.elements ?? []}
          background={store.background}
          renderTick={pageThumbTick}
          imageCache={engineRef.current?.imageCache ?? null}
          onRequestAsset={engineRef.current?.requestAsset}
          onRequestPdfElement={engineRef.current?.requestPdfElement}
          onSelectPage={handleJumpToPage}
          onAddPage={handleAddA4Page}
          onClose={() => {
            setPageSidebarDismissed(true);
            store.setPageSidebarOpen(false);
          }}
        />

        <ConstructionLeftBar
          leftInset={showPageSidebar}
          onTriggerImageUpload={() => imageUploadInputRef.current?.click()}
        />

        {/* Interactive Region Capture Scrim */}
        {regionCaptureActive && (
          <div
            data-chalkflow-ui="true"
            className="absolute inset-0 z-40 cursor-crosshair select-none overflow-hidden"
            style={!regionDragBox ? { backgroundColor: 'rgba(15, 23, 42, 0.36)' } : undefined}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
              e.currentTarget.setPointerCapture(e.pointerId);
              setRegionDragBox({ x0: x, y0: y, x1: x, y1: y });
            }}
            onPointerMove={(e) => {
              if (!regionDragBox) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setRegionDragBox({
                ...regionDragBox,
                x1: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
                y1: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
              });
            }}
            onPointerUp={() => {
              if (!regionDragBox) return;
              const minX = Math.min(regionDragBox.x0, regionDragBox.x1);
              const minY = Math.min(regionDragBox.y0, regionDragBox.y1);
              const w = Math.abs(regionDragBox.x1 - regionDragBox.x0);
              const h = Math.abs(regionDragBox.y1 - regionDragBox.y0);
              setRegionDragBox(null);
              if (w >= 12 && h >= 12) {
                setRegionCaptureActive(false);
                void handleCaptureAppScreen({ x: minX, y: minY, width: w, height: h });
              }
            }}
          >
            {regionDragBox && (
              <div
                className="pointer-events-none absolute border-2 border-[#f43f5e] bg-transparent"
                style={{
                  left: `${Math.min(regionDragBox.x0, regionDragBox.x1)}px`,
                  top: `${Math.min(regionDragBox.y0, regionDragBox.y1)}px`,
                  width: `${Math.abs(regionDragBox.x1 - regionDragBox.x0)}px`,
                  height: `${Math.abs(regionDragBox.y1 - regionDragBox.y0)}px`,
                  boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.42)',
                }}
              >
                <span className="absolute -bottom-6 left-0 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white shadow">
                  {Math.round(Math.abs(regionDragBox.x1 - regionDragBox.x0))} ×{' '}
                  {Math.round(Math.abs(regionDragBox.y1 - regionDragBox.y0))}
                </span>
              </div>
            )}

            <div className="pointer-events-auto absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-white/20 bg-slate-900/95 px-4 py-1.5 text-xs font-medium text-white shadow-xl">
              <span>Kéo khung chọn vùng muốn chụp · Nhấn Esc để hủy</span>
              <button
                type="button"
                onClick={() => {
                  setRegionCaptureActive(false);
                  setRegionDragBox(null);
                }}
                className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/25"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Status toasts & construction step hints stacked cleanly at bottom-left */}
        {(store.statusToast ||
          ((store.activeTool === 'construct' || store.solid3dDrawMode !== 'none') &&
            store.constructionPromptHint)) && (
          <div
            className={`pointer-events-none absolute bottom-3 z-40 flex max-w-[min(86vw,460px)] flex-col items-start gap-1.5 transition-[left] duration-200 ease-out ${
              showPageSidebar ? 'left-[154px]' : 'left-3'
            }`}
          >
            {store.statusToast && (
              <div className="rounded-full border border-[#9f1239]/45 bg-[#2a080d]/95 px-3.5 py-1.5 text-xs font-medium text-rose-100 shadow-lg">
                {store.statusToast}
              </div>
            )}
            {(store.activeTool === 'construct' || store.solid3dDrawMode !== 'none') &&
              store.constructionPromptHint && (
                <div className="rounded-full border border-[#9f1239]/45 bg-[#2a080d]/95 px-3.5 py-1.5 text-xs font-medium text-rose-100 shadow-lg">
                  {store.constructionPromptHint}
                </div>
              )}
          </div>
        )}

        <SelectionActionBar
          onCopy={() => void handleCopySelection()}
          onDuplicate={() => pointerRef.current?.duplicateSelection()}
          onDelete={() => pointerRef.current?.deleteSelection()}
          onRecolor={(color) => pointerRef.current?.recolorSelection(color)}
          onToggleDashed={() => pointerRef.current?.toggleDashedSelection()}
          onToggleGroup={() => pointerRef.current?.toggleGroupSelection()}
          onUngroupGeometry={() => pointerRef.current?.ungroupSelectedGeometry()}
          onSaveToSnippets={() => store.setSaveSnippetModalOpen(true)}
          onSolid3DRotateStart={() => pointerRef.current?.beginSolid3DRotation()}
          onSolid3DRotatePreview={(dyaw, dpitch) =>
            pointerRef.current?.previewSolid3DRotation(dyaw, dpitch)
          }
          onSolid3DRotateEnd={() => pointerRef.current?.commitSolid3DRotation()}
          onToggleSolid3DOption={(opt) => pointerRef.current?.toggleSelectedSolid3DOption(opt)}
          onUndoSolid3DAttachment={() => pointerRef.current?.undoLastSolid3DAttachment()}
          onClearSolid3DAttachments={() => pointerRef.current?.clearSelectedSolid3DAttachments()}
          onResetSolid3DDrawPending={() => pointerRef.current?.resetSolid3DDrawPending()}
        />

        <ImageMiniBar
          currentMode={store.selectedImageInfo?.filterMode ?? null}
          onChangeFilter={(mode) => {
            if (store.selectedImageInfo) {
              pointerRef.current?.setImageFilterMode(store.selectedImageInfo.id, mode);
            }
          }}
        />
      </div>

      <input
        ref={imageUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImageFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {(() => {
        const dockEdge = store.toolbarDock;
        const dockWrapperClass =
          dockEdge === 'top'
            ? 'fixed z-40 top-[90px] left-1/2 -translate-x-1/2'
            : dockEdge === 'left'
              ? 'fixed z-40 left-20 top-1/2 -translate-y-1/2'
              : dockEdge === 'right'
                ? 'fixed z-40 right-20 top-1/2 -translate-y-1/2'
                : 'fixed z-40 bottom-[32px] left-1/2 -translate-x-1/2';
        return (
          <>
            <AnimatedSlidePopover
              open={store.openPopover === 'pen-advanced'}
              edge={dockEdge}
              wrapperClassName={dockWrapperClass}
            >
              <PenSettingsPopover />
            </AnimatedSlidePopover>
            <AnimatedSlidePopover
              open={store.openPopover === 'background'}
              edge={dockEdge}
              wrapperClassName={dockWrapperClass}
            >
              <BackgroundPopover />
            </AnimatedSlidePopover>
            <AnimatedSlidePopover
              open={store.openPopover === 'stamps'}
              edge={dockEdge}
              wrapperClassName={dockWrapperClass}
            >
              <MathStampsPopover
                onInsertStamp={handleInsertMathStamp}
                onInsertSolid3D={handleInsertSolid3D}
              />
            </AnimatedSlidePopover>
          </>
        );
      })()}

      <PdfSidePanel
        open={store.pdfPanelOpen}
        onClose={() => store.setPdfPanelOpen(false)}
        onSnipImage={(blob, w, h) => void placeImageBlobOnBoard(blob, w, h, 'Đã cắt đề PDF', true)}
        onSnipPdf={placePdfSnipOnBoard}
        onImportPagesToA4={handleImportPdfPagesToA4}
      />

      <ExamTexSidePanel
        open={store.examTexPanelOpen}
        onClose={() => store.setExamTexPanelOpen(false)}
        onInsertQuestion={handleLatexSubmit}
      />

      <Solid3DModal
        open={store.solid3dModalOpen}
        onClose={() => store.setSolid3dModalOpen(false)}
        onInsertSolid={handleInsertSolid3D}
      />

      <ScreenCaptureModal
        open={store.captureModalOpen}
        onClose={() => store.setCaptureModalOpen(false)}
        capturedScreen={capturedScreen}
        capturing={capturingScreen}
        captureError={captureScreenError}
        onRetakeScreen={() => void handleCaptureAppScreen(lastCaptureRect)}
        onCapturedImage={(blob, w, h) => void placeImageBlobOnBoard(blob, w, h, 'Đã dán ảnh chụp màn hình')}
      />

      {constructParamReq && (
        <div
          data-chalkflow-ui="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onPointerDown={() => setConstructParamReq(null)}
        >
          <form
            onPointerDown={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              pointerRef.current?.finalizeConstruction(
                constructParamReq.toolId,
                constructParamReq.points,
                constructParamReq.value
              );
              setConstructParamReq(null);
            }}
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-neutral-900 p-4 text-neutral-100 shadow-2xl"
          >
            <div className="mb-2 text-sm font-bold">
              {getConstructionToolMeta(constructParamReq.toolId).label}
            </div>
            <label className="mb-3 block text-xs">
              <span className="mb-1.5 block opacity-75">{constructParamReq.label}</span>
              <input
                autoFocus
                type="text"
                value={constructParamReq.value}
                onChange={(e) =>
                  setConstructParamReq({ ...constructParamReq, value: e.target.value })
                }
                className="w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-sm outline-none focus:border-[#9f1239]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConstructParamReq(null)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold hover:bg-white/10"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#6b1420] px-4 py-2 text-xs font-semibold text-white hover:bg-[#821828]"
              >
                Dựng hình
              </button>
            </div>
          </form>
        </div>
      )}

      {pointLabelReq && (
        <div
          data-chalkflow-ui="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onPointerDown={() => setPointLabelReq(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setPointLabelReq(null);
            }
          }}
        >
          <form
            onPointerDown={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const req = pointLabelReq;
              setPointLabelReq(null);
              req.onConfirm(req.value);
            }}
            className="w-full max-w-xs rounded-2xl border border-white/15 bg-neutral-900 p-4 text-neutral-100 shadow-2xl"
          >
            <div className="mb-1 text-sm font-bold">Đặt tên điểm mới</div>
            <div className="mb-2.5 text-[11px] opacity-70">{pointLabelReq.title}</div>
            <label className="mb-3 block text-xs">
              <span className="mb-1.5 block opacity-80">Tên điểm (để trống nếu không hiện tên)</span>
              <input
                autoFocus
                type="text"
                maxLength={12}
                placeholder="Ví dụ: M, I, K, M'..."
                value={pointLabelReq.value}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) =>
                  setPointLabelReq({ ...pointLabelReq, value: e.target.value })
                }
                className="w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-sm font-semibold outline-none focus:border-[#9f1239]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPointLabelReq(null)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold hover:bg-white/10"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#6b1420] px-4 py-2 text-xs font-semibold text-white hover:bg-[#821828]"
              >
                Xác nhận
              </button>
            </div>
          </form>
        </div>
      )}

      <LatexEditorModal
        open={store.latexModalOpen}
        editingElement={store.editingLatexElement}
        onClose={store.closeLatexModal}
        onSubmit={handleLatexSubmit}
      />

      <CalloutFrameModal
        open={store.frameModalOpen}
        editingElement={store.editingFrameElement}
        onClose={store.closeFrameModal}
        onSubmit={handleFrameSubmit}
      />

      <VariationTableModal
        open={store.variationModalOpen}
        editingElement={store.editingVariationElement}
        onClose={store.closeVariationModal}
        onSubmit={handleVariationSubmit}
      />

      <FunctionPlotterModal
        open={store.plotterModalOpen}
        editingElement={store.editingPlotterElement}
        onClose={store.closePlotterModal}
        onSubmit={handlePlotterSubmit}
      />

      <CasioFx580Calculator
        open={store.casioOpen}
        onClose={() => store.setCasioOpen(false)}
        onWidthChange={setCasioSidebarWidth}
      />

      <SettingsModal />

      <SnippetsDrawer
        open={store.snippetsDrawerOpen}
        refreshTick={snippetsRefreshTick}
        onClose={() => store.setSnippetsDrawerOpen(false)}
        onInsertSnippet={(snp) => handleInsertSnippetAt(snp)}
      />

      <SaveSnippetModal
        open={store.saveSnippetModalOpen}
        onClose={() => store.setSaveSnippetModalOpen(false)}
        onSave={(title, tags) => void handleSaveSelectionToSnippets(title, tags)}
      />

      <BoardManagerDrawer
        open={store.boardManagerOpen}
        activeBoardId={store.boardId}
        refreshTick={libraryRefreshTick}
        onClose={() => store.setBoardManagerOpen(false)}
        onSelectBoard={(b, opts) => void handleSelectBoard(b, opts)}
        onExportActiveBoard={flushCurrentBoardWithThumbnail}
        onBoardRenamed={handleRenameActiveBoard}
      />

      <GoogleDriveSyncModal
        open={store.driveModalOpen}
        onClose={() => store.setDriveModalOpen(false)}
        onRestored={() => setLibraryRefreshTick((t) => t + 1)}
      />

      <ExportModal
        open={store.exportModalOpen}
        onClose={() => store.setExportModalOpen(false)}
        onExportPng={handleExportPng}
        onExportPdf={handleExportPdf}
        onExportMathboard={handleExportMathboard}
      />
    </div>
  );
};
