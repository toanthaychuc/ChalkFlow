import { create } from 'zustand';
import {
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BoardSpaceMode,
  type CalloutFrameElement,
  type FunctionGraphElement,
  type ImageFilterMode,
  type LatexElement,
  type LatexFontFamily,
  type TextAlignMode,
  type TextBoxFrameStyle,
  type VariationTableElement,
} from '../types/scene';
import type { AppSettingsRecord, TargetFps } from '../types/storage';
import { setGlobalTargetFps } from '../core/utils/fpsMotion';
import type { PenCursorId } from '../core/utils/penCursors';
import { saveSettingsShortcuts } from '../storage/db/boardRepository';
import {
  DEFAULT_CALCULATOR_ID,
  DEFAULT_HIGHLIGHTER_SLOTS,
  DEFAULT_PEN_SLOTS,
  DEFAULT_SHORTCUTS,
  VIRTUAL_CALCULATORS,
  type BasicShapeId,
  type ConstructionToolId,
  type EraserMode,
  type HighlighterColorSlot,
  type LaserColor,
  type LaserMode,
  type PenNibStyle,
  type PenSlot,
  type SelectMode,
  type ShortcutMap,
  type StylusBarrelAction,
  type ToolType,
  type ToolbarDockEdge,
  type VirtualCalculatorId,
} from '../types/tools';

export const CALCULATOR_ID_STORAGE_KEY = 'chalkflow.calculatorId.v1';

export function loadSavedCalculatorId(): VirtualCalculatorId {
  if (typeof window === 'undefined') return DEFAULT_CALCULATOR_ID;
  try {
    const saved = window.localStorage.getItem(CALCULATOR_ID_STORAGE_KEY);
    if (saved && VIRTUAL_CALCULATORS.some((item) => item.id === saved)) {
      return saved as VirtualCalculatorId;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_CALCULATOR_ID;
}

export const CONSTRUCTION_OPTIONS_STORAGE_KEY = 'chalkflow.constructionOptions.v1';
export const SHORTCUTS_STORAGE_KEY = 'chalkflow.shortcuts.v1';
export const OPEN_BOARD_TABS_STORAGE_KEY = 'chalkflow.openBoardTabs.v1';

export function loadSavedOpenBoardIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OPEN_BOARD_TABS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

export function persistOpenBoardIds(tabs: OpenBoardTab[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      OPEN_BOARD_TABS_STORAGE_KEY,
      JSON.stringify(tabs.map((t) => t.id))
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedShortcuts(): ShortcutMap {
  if (typeof window === 'undefined') return { ...DEFAULT_SHORTCUTS };
  try {
    const raw = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SHORTCUTS };
    const parsed = JSON.parse(raw) as Partial<ShortcutMap>;
    const merged: ShortcutMap = { ...DEFAULT_SHORTCUTS };
    for (const key of Object.keys(DEFAULT_SHORTCUTS) as (keyof ShortcutMap)[]) {
      const val = parsed[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        merged[key] = val.trim().toLowerCase();
      }
    }
    return merged;
  } catch {
    return { ...DEFAULT_SHORTCUTS };
  }
}

export interface PersistedConstructionOptions {
  snapEnabled: boolean;
  shapeShowVertexDots: boolean;
  shapeGridSnap: boolean;
  shapeAutoLabelPoints: boolean;
  shapeShowNewPointLabels: boolean;
  shapePromptPointLabel: boolean;
  shapeAutoHiddenDashed: boolean;
}

const DEFAULT_CONSTRUCTION_OPTIONS: PersistedConstructionOptions = {
  snapEnabled: true,
  shapeShowVertexDots: true,
  shapeGridSnap: true,
  shapeAutoLabelPoints: true,
  shapeShowNewPointLabels: true,
  shapePromptPointLabel: false,
  shapeAutoHiddenDashed: true,
};

export function loadConstructionOptions(): PersistedConstructionOptions {
  if (typeof window === 'undefined') return { ...DEFAULT_CONSTRUCTION_OPTIONS };
  try {
    const raw = window.localStorage.getItem(CONSTRUCTION_OPTIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONSTRUCTION_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<PersistedConstructionOptions>;
    const showLabels =
      typeof parsed.shapeShowNewPointLabels === 'boolean'
        ? parsed.shapeShowNewPointLabels
        : DEFAULT_CONSTRUCTION_OPTIONS.shapeShowNewPointLabels;
    return {
      snapEnabled:
        typeof parsed.snapEnabled === 'boolean'
          ? parsed.snapEnabled
          : DEFAULT_CONSTRUCTION_OPTIONS.snapEnabled,
      shapeShowVertexDots:
        typeof parsed.shapeShowVertexDots === 'boolean'
          ? parsed.shapeShowVertexDots
          : DEFAULT_CONSTRUCTION_OPTIONS.shapeShowVertexDots,
      shapeGridSnap:
        typeof parsed.shapeGridSnap === 'boolean'
          ? parsed.shapeGridSnap
          : DEFAULT_CONSTRUCTION_OPTIONS.shapeGridSnap,
      shapeAutoLabelPoints: showLabels,
      shapeShowNewPointLabels: showLabels,
      shapePromptPointLabel:
        typeof parsed.shapePromptPointLabel === 'boolean'
          ? parsed.shapePromptPointLabel
          : DEFAULT_CONSTRUCTION_OPTIONS.shapePromptPointLabel,
      shapeAutoHiddenDashed:
        typeof parsed.shapeAutoHiddenDashed === 'boolean'
          ? parsed.shapeAutoHiddenDashed
          : DEFAULT_CONSTRUCTION_OPTIONS.shapeAutoHiddenDashed,
    };
  } catch {
    return { ...DEFAULT_CONSTRUCTION_OPTIONS };
  }
}

export function persistConstructionOptions(opts: Partial<PersistedConstructionOptions>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedConstructionOptions = {
      snapEnabled: Boolean(opts.snapEnabled),
      shapeShowVertexDots: Boolean(opts.shapeShowVertexDots),
      shapeGridSnap: Boolean(opts.shapeGridSnap),
      shapeAutoLabelPoints: Boolean(opts.shapeAutoLabelPoints),
      shapeShowNewPointLabels: Boolean(opts.shapeShowNewPointLabels),
      shapePromptPointLabel: Boolean(opts.shapePromptPointLabel),
      shapeAutoHiddenDashed: Boolean(opts.shapeAutoHiddenDashed),
    };
    window.localStorage.setItem(CONSTRUCTION_OPTIONS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const initialConstructionOptions = loadConstructionOptions();

export type ToolbarPopover =
  | 'none'
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'pen-advanced'
  | 'background'
  | 'eraser'
  | 'quick-size'
  | 'stamps'
  | 'geometry-menu'
  | 'math-menu'
  | 'rulers'
  | 'calculator-menu'
  | 'capture-menu'
  | 'add-page'
  | 'add-color'
  | 'zoom-menu'
  | 'laser';

export type Solid3DDrawMode = 'none' | 'point' | 'edge' | 'centroid' | 'face';
export type Solid3DEdgeDashMode = 'auto' | 'solid' | 'dashed';

export interface InlineTextDraft {
  editingId?: string;
  worldX: number;
  worldY: number;
  boxWidth?: number;
  boxHeight?: number;
  initialContent: string;
  fontSize: number;
  fontFamily: LatexFontFamily;
  textAlign?: TextAlignMode;
  color: string;
  textFrameStyle?: TextBoxFrameStyle;
  textFrameAccent?: string;
}

export interface SheetTabMeta {
  id: string;
  name: string;
}

export interface OpenBoardTab {
  id: string;
  title: string;
}

export interface AppUIState {
  // Active board metadata (mirrored for UI; actual canvas elements live in CanvasEngine ref)
  boardId: string;
  boardTitle: string;
  openBoards: OpenBoardTab[];
  sheetsMeta: SheetTabMeta[];
  activeSheetId: string;
  spaceMode: BoardSpaceMode;
  background: BackgroundConfig;
  zoomPercent: number;
  pageSidebarOpen: boolean | null;

  // Tool state
  activeTool: ToolType;
  selectMode: SelectMode;
  activeBasicShape: BasicShapeId;
  activeConstructionTool: ConstructionToolId;
  constructionPromptHint: string | null;
  eraserMode: EraserMode;
  eraserRadius: number;
  penStyle: PenNibStyle;
  fountainContrast: number;
  penCursorStyle: PenCursorId;
  dashedMode: boolean;
  pressureEnabled: boolean;
  pressureSensitivity: number;
  stabilizerLevel: number;
  highlighterStraighten: boolean;
  highlighterSize: number;
  highlighterOpacity: number;
  highlighterColor: string;
  highlighterSlots: HighlighterColorSlot[];
  penSlots: PenSlot[];
  activeSlotId: number;
  quickPenSizes: [number, number, number];
  activeQuickSizeIndex: number;

  // Cross-platform & UI settings
  palmRejection: boolean;
  multiPenMode: boolean;
  stylusBarrelAction: StylusBarrelAction;
  scribbleEraseEnabled: boolean;
  targetFps: TargetFps;
  toolbarDock: ToolbarDockEdge;
  toolbarCollapsed: boolean;
  shortcuts: ShortcutMap;
  autoSmartInvertOnDark: boolean;
  openLibraryOnLaunch: boolean;

  // Interactive states
  canUndo: boolean;
  canRedo: boolean;
  selectedCount: number;
  canUngroupGeometry: boolean;
  selectionScreenBBox: { minX: number; minY: number; maxX: number; maxY: number } | null;

  // Phase 2: Geometry tools
  snapEnabled: boolean;
  inkToShapeEnabled: boolean;
  shapeShowVertexDots: boolean;
  shapeGridSnap: boolean;
  shapeAutoLabelPoints: boolean;
  shapeShowNewPointLabels: boolean;
  shapePromptPointLabel: boolean;
  shapeAutoHiddenDashed: boolean;
  regularPolygonSides: number;
  rulerVisible: boolean;
  setSquareVisible: boolean;
  setSquareVariant: '45' | '30-60';
  protractorVisible: boolean;
  compassVisible: boolean;
  statusToast: string | null;

  // Phase 3: Algebra, PDF, Image, Laser
  laserColor: LaserColor;
  laserMode: LaserMode;
  pdfPanelOpen: boolean;
  examTexPanelOpen: boolean;
  latexModalOpen: boolean;
  editingLatexElement: LatexElement | null;
  frameModalOpen: boolean;
  editingFrameElement: CalloutFrameElement | null;
  textFontSize: number;
  textFontFamily: LatexFontFamily;
  textAlign: TextAlignMode;
  textColor: string | null;
  textFrameStyle: TextBoxFrameStyle;
  textFrameAccent: string;
  inlineTextDraft: InlineTextDraft | null;
  variationModalOpen: boolean;
  editingVariationElement: VariationTableElement | null;
  plotterModalOpen: boolean;
  editingPlotterElement: FunctionGraphElement | null;
  selectedImageInfo: { id: string; filterMode: ImageFilterMode } | null;
  selectedSolid3DInfo: {
    id: string;
    modelId: string;
    yaw: number;
    pitch: number;
    autoHiddenDashed: boolean;
    showLabels: boolean;
    swapLabels: boolean;
    hasAttachments?: boolean;
  } | null;
  solid3dDrawMode: Solid3DDrawMode;
  solid3dDrawColor: string;
  solid3dDrawDash: Solid3DEdgeDashMode;

  // Phase 4: Snippets, Boards, Export & Media
  snippetsDrawerOpen: boolean;
  saveSnippetModalOpen: boolean;
  boardManagerOpen: boolean;
  driveModalOpen: boolean;
  driveSyncMode: 'none' | 'google-api' | 'local-folder';
  driveSyncStatus: 'disconnected' | 'syncing' | 'synced' | 'error' | 'needs-auth';
  driveAccountLabel: string | null;
  driveLastSyncAt: number | null;
  drivePendingCount: number;
  driveLastError: string | null;
  exportModalOpen: boolean;
  solid3dModalOpen: boolean;
  captureModalOpen: boolean;
  casioOpen: boolean;
  activeCalculatorId: VirtualCalculatorId;
  constructionBarOpen: boolean;

  // Popovers / Modals
  openPopover: ToolbarPopover;
  settingsOpen: boolean;

  // Actions
  setBoardMeta: (meta: {
    boardId: string;
    boardTitle: string;
    spaceMode: BoardSpaceMode;
    background: BackgroundConfig;
    sheetsMeta?: SheetTabMeta[];
    activeSheetId?: string;
  }) => void;
  setOpenBoards: (tabs: OpenBoardTab[]) => void;
  removeBoardTabs: (ids: string[]) => void;
  renameBoardTab: (id: string, title: string) => void;
  setSheetsMeta: (sheetsMeta: SheetTabMeta[], activeSheetId: string) => void;
  setPageSidebarOpen: (open: boolean | null) => void;
  setBackground: (bg: Partial<BackgroundConfig>) => void;
  setSpaceMode: (mode: BoardSpaceMode) => void;
  setZoomPercent: (zoom: number) => void;
  setActiveTool: (tool: ToolType) => void;
  setSelectMode: (mode: SelectMode) => void;
  setActiveBasicShape: (shape: BasicShapeId) => void;
  setActiveConstructionTool: (tool: ConstructionToolId) => void;
  setConstructionPromptHint: (hint: string | null) => void;
  setEraserMode: (mode: EraserMode) => void;
  setEraserRadius: (radius: number) => void;
  setPenStyle: (style: PenNibStyle) => void;
  setFountainContrast: (contrast: number) => void;
  setPenCursorStyle: (cursorStyle: PenCursorId) => void;
  setDashedMode: (dashed: boolean) => void;
  hydrateSavedSettings: (settings: AppSettingsRecord) => void;
  setPressureEnabled: (enabled: boolean) => void;
  setPressureSensitivity: (sensitivity: number) => void;
  setStabilizerLevel: (level: number) => void;
  setHighlighterStraighten: (enabled: boolean) => void;
  setHighlighterSize: (size: number) => void;
  setHighlighterOpacity: (opacity: number) => void;
  setHighlighterColor: (color: string) => void;
  resetHighlighterColors: () => void;
  setHighlighterSlots: (slots: HighlighterColorSlot[]) => void;
  addHighlighterColor: (color: string, label?: string) => HighlighterColorSlot;
  removeHighlighterColor: (slotId: number) => void;
  selectPenSlot: (slotId: number) => void;
  updatePenSlot: (slotId: number, patch: Partial<PenSlot>) => void;
  setPenSlots: (slots: PenSlot[]) => void;
  addPenColor: (color: string, label?: string) => PenSlot;
  removePenColor: (slotId: number) => void;
  setQuickPenSizes: (sizes: [number, number, number], activeIdx?: number) => void;
  selectQuickPenSize: (idx: number) => void;
  updateQuickPenSize: (idx: number, size: number) => void;
  setPalmRejection: (enabled: boolean) => void;
  setMultiPenMode: (enabled: boolean) => void;
  setStylusBarrelAction: (action: StylusBarrelAction) => void;
  setScribbleEraseEnabled: (enabled: boolean) => void;
  setTargetFps: (fps: TargetFps) => void;
  setToolbarDock: (edge: ToolbarDockEdge) => void;
  setToolbarCollapsed: (collapsed: boolean) => void;
  setShortcuts: (shortcuts: ShortcutMap) => void;
  setUndoRedoState: (canUndo: boolean, canRedo: boolean) => void;
  setSelectionInfo: (
    count: number,
    screenBBox: { minX: number; minY: number; maxX: number; maxY: number } | null,
    canUngroupGeometry?: boolean,
    selectedImageInfo?: { id: string; filterMode: ImageFilterMode } | null,
    selectedSolid3DInfo?: {
      id: string;
      modelId: string;
      yaw: number;
      pitch: number;
      autoHiddenDashed: boolean;
      showLabels: boolean;
      swapLabels: boolean;
      hasAttachments?: boolean;
    } | null
  ) => void;
  setSolid3DDrawMode: (mode: Solid3DDrawMode) => void;
  setSolid3DDrawColor: (color: string) => void;
  setSolid3DDrawDash: (dash: Solid3DEdgeDashMode) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setInkToShapeEnabled: (enabled: boolean) => void;
  setShapeShowVertexDots: (enabled: boolean) => void;
  setShapeGridSnap: (enabled: boolean) => void;
  setShapeAutoLabelPoints: (enabled: boolean) => void;
  setShapeShowNewPointLabels: (enabled: boolean) => void;
  setShapePromptPointLabel: (enabled: boolean) => void;
  setShapeAutoHiddenDashed: (enabled: boolean) => void;
  setRegularPolygonSides: (sides: number) => void;
  setRulerVisible: (visible: boolean) => void;
  setSetSquareVisible: (visible: boolean) => void;
  setSetSquareVariant: (variant: '45' | '30-60') => void;
  setProtractorVisible: (visible: boolean) => void;
  setCompassVisible: (visible: boolean) => void;
  setStatusToast: (toast: string | null) => void;
  setLaserColor: (color: LaserColor) => void;
  setLaserMode: (mode: LaserMode) => void;
  setAutoSmartInvertOnDark: (enabled: boolean) => void;
  setOpenLibraryOnLaunch: (open: boolean) => void;
  setPdfPanelOpen: (open: boolean) => void;
  setExamTexPanelOpen: (open: boolean) => void;
  openLatexModal: (editing?: LatexElement | null) => void;
  closeLatexModal: () => void;
  openFrameModal: (editing?: CalloutFrameElement | null) => void;
  closeFrameModal: () => void;
  setTextFontSize: (size: number) => void;
  setTextFontFamily: (family: LatexFontFamily) => void;
  setTextAlign: (align: TextAlignMode) => void;
  setTextColor: (color: string | null) => void;
  setTextFrameStyle: (style: TextBoxFrameStyle) => void;
  setTextFrameAccent: (accent: string) => void;
  openInlineTextDraft: (draft: InlineTextDraft) => void;
  closeInlineTextDraft: () => void;
  openVariationModal: (editing?: VariationTableElement | null) => void;
  closeVariationModal: () => void;
  openPlotterModal: (editing?: FunctionGraphElement | null) => void;
  closePlotterModal: () => void;
  setSnippetsDrawerOpen: (open: boolean) => void;
  setSaveSnippetModalOpen: (open: boolean) => void;
  setBoardManagerOpen: (open: boolean) => void;
  setDriveModalOpen: (open: boolean) => void;
  setDriveSyncState: (patch: {
    driveSyncMode?: 'none' | 'google-api' | 'local-folder';
    driveSyncStatus?: 'disconnected' | 'syncing' | 'synced' | 'error' | 'needs-auth';
    driveAccountLabel?: string | null;
    driveLastSyncAt?: number | null;
    drivePendingCount?: number;
    driveLastError?: string | null;
  }) => void;
  setExportModalOpen: (open: boolean) => void;
  setSolid3dModalOpen: (open: boolean) => void;
  setCaptureModalOpen: (open: boolean) => void;
  setCasioOpen: (open: boolean) => void;
  setActiveCalculatorId: (id: VirtualCalculatorId) => void;
  setConstructionBarOpen: (open: boolean) => void;
  setOpenPopover: (popover: ToolbarPopover) => void;
  setSettingsOpen: (open: boolean) => void;
}

export const useAppStore = create<AppUIState>((set, get) => ({
  boardId: '',
  boardTitle: 'Bài giảng Toán',
  openBoards: [],
  sheetsMeta: [{ id: 'sheet_1', name: 'Sheet 1' }],
  activeSheetId: 'sheet_1',
  spaceMode: 'a4-vertical',
  background: {
    preset: 'blackboard',
    color: BACKGROUND_PRESETS.blackboard.color,
    gridType: 'dot',
    gridSpacing: 32,
    gridOpacity: 0.18,
    showA4Guides: true,
  },
  zoomPercent: 100,
  pageSidebarOpen: null,

  activeTool: 'pen',
  selectMode: 'rect',
  activeBasicShape: 'line-solid',
  activeConstructionTool: 'move-point',
  constructionPromptHint: null,
  eraserMode: 'stroke',
  eraserRadius: 16,
  penStyle: 'standard',
  fountainContrast: 1.0,
  penCursorStyle: 'crosshair',
  dashedMode: false,
  pressureEnabled: true,
  pressureSensitivity: 0.8,
  stabilizerLevel: 15,
  highlighterStraighten: true,
  highlighterSize: 24,
  highlighterOpacity: 0.55,
  highlighterColor: '#fde047',
  highlighterSlots: DEFAULT_HIGHLIGHTER_SLOTS,
  penSlots: DEFAULT_PEN_SLOTS,
  activeSlotId: 1,
  quickPenSizes: [2, 3.5, 6],
  activeQuickSizeIndex: 1,

  palmRejection: true,
  multiPenMode:
    typeof navigator === 'undefined'
      ? true
      : !(
          /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
          (/Macintosh/.test(navigator.userAgent || '') && (navigator.maxTouchPoints ?? 0) > 1)
        ),
  stylusBarrelAction: 'eraser',
  scribbleEraseEnabled: true,
  targetFps: 120,
  toolbarDock: 'top',
  toolbarCollapsed: false,
  shortcuts: loadSavedShortcuts(),
  autoSmartInvertOnDark: true,
  openLibraryOnLaunch: true,

  canUndo: false,
  canRedo: false,
  selectedCount: 0,
  canUngroupGeometry: false,
  selectionScreenBBox: null,

  snapEnabled: initialConstructionOptions.snapEnabled,
  inkToShapeEnabled: true,
  shapeShowVertexDots: initialConstructionOptions.shapeShowVertexDots,
  shapeGridSnap: initialConstructionOptions.shapeGridSnap,
  shapeAutoLabelPoints: initialConstructionOptions.shapeAutoLabelPoints,
  shapeShowNewPointLabels: initialConstructionOptions.shapeShowNewPointLabels,
  shapePromptPointLabel: initialConstructionOptions.shapePromptPointLabel,
  shapeAutoHiddenDashed: initialConstructionOptions.shapeAutoHiddenDashed,
  regularPolygonSides: 5,
  rulerVisible: false,
  setSquareVisible: false,
  setSquareVariant: '45',
  protractorVisible: false,
  compassVisible: false,
  statusToast: null,

  laserColor: '#f43f5e',
  laserMode: 'keep',
  pdfPanelOpen: false,
  examTexPanelOpen: false,
  latexModalOpen: false,
  editingLatexElement: null,
  frameModalOpen: false,
  editingFrameElement: null,
  textFontSize: 22,
  textFontFamily: 'sans',
  textAlign: 'left',
  textColor: null,
  textFrameStyle: 'none',
  textFrameAccent: '#650f12',
  inlineTextDraft: null,
  variationModalOpen: false,
  editingVariationElement: null,
  plotterModalOpen: false,
  editingPlotterElement: null,
  selectedImageInfo: null,
  selectedSolid3DInfo: null,
  solid3dDrawMode: 'none',
  solid3dDrawColor: '#dc2626',
  solid3dDrawDash: 'auto',

  snippetsDrawerOpen: false,
  saveSnippetModalOpen: false,
  boardManagerOpen: false,
  driveModalOpen: false,
  driveSyncMode: 'none',
  driveSyncStatus: 'disconnected',
  driveAccountLabel: null,
  driveLastSyncAt: null,
  drivePendingCount: 0,
  driveLastError: null,
  exportModalOpen: false,
  solid3dModalOpen: false,
  captureModalOpen: false,
  casioOpen: false,
  activeCalculatorId: loadSavedCalculatorId(),
  constructionBarOpen: false,

  openPopover: 'none',
  settingsOpen: false,

  setBoardMeta: (meta) =>
    set((s) => {
      let nextOpenBoards = s.openBoards;
      if (meta.boardId) {
        const idx = s.openBoards.findIndex((t) => t.id === meta.boardId);
        if (idx === -1) {
          nextOpenBoards = [...s.openBoards, { id: meta.boardId, title: meta.boardTitle }];
          persistOpenBoardIds(nextOpenBoards);
        } else if (s.openBoards[idx].title !== meta.boardTitle) {
          nextOpenBoards = s.openBoards.map((t, i) =>
            i === idx ? { ...t, title: meta.boardTitle } : t
          );
        }
      }
      return { ...meta, openBoards: nextOpenBoards };
    }),
  setOpenBoards: (openBoards) => {
    persistOpenBoardIds(openBoards);
    set({ openBoards });
  },
  removeBoardTabs: (ids) =>
    set((s) => {
      if (ids.length === 0) return s;
      const removeSet = new Set(ids);
      const next = s.openBoards.filter((t) => !removeSet.has(t.id));
      if (next.length === s.openBoards.length) return s;
      persistOpenBoardIds(next);
      return { openBoards: next };
    }),
  renameBoardTab: (id, title) =>
    set((s) => ({
      openBoards: s.openBoards.map((t) => (t.id === id ? { ...t, title } : t)),
    })),
  setSheetsMeta: (sheetsMeta, activeSheetId) => set({ sheetsMeta, activeSheetId }),
  setPageSidebarOpen: (pageSidebarOpen) => set({ pageSidebarOpen }),
  setBackground: (bg) =>
    set((s) => ({
      background: { ...s.background, ...bg },
    })),
  setSpaceMode: (spaceMode) => set({ spaceMode }),
  setZoomPercent: (zoomPercent) => {
    const rounded = Math.round(zoomPercent);
    set((s) => (s.zoomPercent === rounded ? s : { zoomPercent: rounded }));
  },
  setActiveTool: (activeTool) =>
    set((s) => ({
      activeTool,
      constructionBarOpen: activeTool === 'construct' ? true : s.constructionBarOpen,
    })),
  setSelectMode: (selectMode) => set({ selectMode, activeTool: 'lasso' }),
  setActiveBasicShape: (activeBasicShape) =>
    set({ activeBasicShape, activeTool: 'shape' }),
  setActiveConstructionTool: (activeConstructionTool) =>
    set({ activeConstructionTool, activeTool: 'construct', constructionBarOpen: true }),
  setConstructionBarOpen: (open) =>
    set((s) => ({
      constructionBarOpen: open,
      activeTool: open
        ? 'construct'
        : s.activeTool === 'construct'
          ? 'pen'
          : s.activeTool,
    })),
  setConstructionPromptHint: (constructionPromptHint) => set({ constructionPromptHint }),
  setEraserMode: (eraserMode) => set({ eraserMode }),
  setEraserRadius: (eraserRadius) => set({ eraserRadius }),
  setPenStyle: (penStyle) => set({ penStyle }),
  setFountainContrast: (fountainContrast) =>
    set({ fountainContrast: Math.max(0.2, Math.min(1, fountainContrast)) }),
  setPenCursorStyle: (penCursorStyle) => set({ penCursorStyle }),
  setDashedMode: (dashedMode) => set({ dashedMode }),
  hydrateSavedSettings: (settings) => {
    const savedFps: TargetFps =
      settings.targetFps === 60 || settings.targetFps === 90 ? settings.targetFps : 120;
    setGlobalTargetFps(savedFps);
    const savedSlots =
      settings.penSlots && settings.penSlots.length > 0 ? settings.penSlots : DEFAULT_PEN_SLOTS;
    const savedSlotId = savedSlots.some((s) => s.id === settings.activeSlotId)
      ? settings.activeSlotId
      : (savedSlots[0]?.id ?? 1);
    const hasQuickSizes = settings.quickPenSizes && settings.quickPenSizes.length === 3;
    const savedQuickIdx = Math.max(0, Math.min(2, settings.activeQuickSizeIndex ?? 1));
    set((s) => ({
      activeTool: settings.activeTool ?? s.activeTool,
      penStyle: settings.penStyle === 'fountain' ? 'fountain' : 'standard',
      fountainContrast:
        typeof settings.fountainContrast === 'number'
          ? Math.max(0.2, Math.min(1, settings.fountainContrast))
          : s.fountainContrast,
      penCursorStyle: settings.penCursorStyle ?? s.penCursorStyle,
      dashedMode: settings.dashedMode ?? s.dashedMode,
      eraserMode: settings.eraserMode ?? s.eraserMode,
      selectMode: settings.selectMode ?? s.selectMode,
      inkToShapeEnabled: settings.inkToShapeEnabled ?? s.inkToShapeEnabled,
      laserColor: settings.laserColor ?? s.laserColor,
      laserMode: settings.laserMode ?? s.laserMode,
      textFontSize: settings.textFontSize ?? s.textFontSize,
      textFontFamily: settings.textFontFamily ?? s.textFontFamily,
      textAlign: settings.textAlign ?? s.textAlign,
      textColor: settings.textColor !== undefined ? settings.textColor : s.textColor,
      textFrameStyle: settings.textFrameStyle ?? s.textFrameStyle,
      textFrameAccent: settings.textFrameAccent ?? s.textFrameAccent,
      activeBasicShape: settings.activeBasicShape ?? s.activeBasicShape,
      regularPolygonSides: settings.regularPolygonSides ?? s.regularPolygonSides,
      setSquareVariant: settings.setSquareVariant ?? s.setSquareVariant,
      palmRejection: settings.palmRejection,
      multiPenMode:
        settings.multiPenMode ??
        (typeof navigator === 'undefined'
          ? true
          : !(
              /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
              (/Macintosh/.test(navigator.userAgent || '') &&
                (navigator.maxTouchPoints ?? 0) > 1)
            )),
      stylusBarrelAction: settings.stylusBarrelAction ?? 'eraser',
      scribbleEraseEnabled: settings.scribbleEraseEnabled ?? true,
      pressureEnabled: settings.pressureEnabled,
      pressureSensitivity:
        typeof settings.pressureSensitivity === 'number'
          ? Math.max(0.35, Math.min(1, settings.pressureSensitivity))
          : s.pressureSensitivity,
      stabilizerLevel: settings.stabilizerLevel,
      targetFps: savedFps,
      highlighterStraighten: settings.highlighterStraighten,
      highlighterSize: settings.highlighterSize,
      highlighterOpacity:
        typeof settings.highlighterOpacity === 'number'
          ? Math.max(0.25, Math.min(0.85, settings.highlighterOpacity))
          : 0.55,
      highlighterColor: settings.highlighterColor,
      highlighterSlots:
        settings.highlighterColors && settings.highlighterColors.length > 0
          ? settings.highlighterColors.length > 20
            ? DEFAULT_HIGHLIGHTER_SLOTS
            : settings.highlighterColors
          : s.highlighterSlots,
      eraserRadius: settings.eraserRadius,
      penSlots: savedSlots,
      activeSlotId: savedSlotId,
      quickPenSizes: hasQuickSizes ? settings.quickPenSizes! : s.quickPenSizes,
      activeQuickSizeIndex: hasQuickSizes ? savedQuickIdx : s.activeQuickSizeIndex,
      toolbarDock: settings.toolbarDock,
      shortcuts: settings.shortcuts
        ? { ...DEFAULT_SHORTCUTS, ...settings.shortcuts }
        : s.shortcuts,
      autoSmartInvertOnDark: settings.autoSmartInvertOnDark ?? true,
      openLibraryOnLaunch: settings.openLibraryOnLaunch ?? true,
    }));
  },
  setPressureEnabled: (pressureEnabled) => set({ pressureEnabled }),
  setPressureSensitivity: (pressureSensitivity) =>
    set({ pressureSensitivity: Math.max(0.35, Math.min(1, pressureSensitivity)) }),
  setStabilizerLevel: (stabilizerLevel) => set({ stabilizerLevel }),
  setHighlighterStraighten: (highlighterStraighten) => set({ highlighterStraighten }),
  setHighlighterSize: (highlighterSize) => set({ highlighterSize }),
  setHighlighterOpacity: (highlighterOpacity) =>
    set({ highlighterOpacity: Math.max(0.25, Math.min(0.85, highlighterOpacity)) }),
  setHighlighterColor: (highlighterColor) => set({ highlighterColor }),
  resetHighlighterColors: () =>
    set({
      highlighterSlots: DEFAULT_HIGHLIGHTER_SLOTS,
      highlighterColor: DEFAULT_HIGHLIGHTER_SLOTS[0].color,
    }),
  setHighlighterSlots: (highlighterSlots) => set({ highlighterSlots }),
  addHighlighterColor: (color, label): HighlighterColorSlot => {
    const normalized = color.trim();
    const state = get();
    const existing = state.highlighterSlots.find(
      (s) => s.color.toLowerCase() === normalized.toLowerCase()
    );
    if (existing) {
      set({ highlighterColor: existing.color });
      return existing;
    }
    const maxId = state.highlighterSlots.reduce((m, s) => Math.max(m, s.id), 0);
    const created: HighlighterColorSlot = {
      id: maxId + 1,
      color: normalized,
      label: label?.trim() || normalized.toUpperCase(),
    };
    set((s) => ({
      highlighterSlots: [...s.highlighterSlots, created],
      highlighterColor: created.color,
    }));
    return created;
  },
  removeHighlighterColor: (slotId) =>
    set((s) => {
      if (s.highlighterSlots.length <= 1) return s;
      const removed = s.highlighterSlots.find((slot) => slot.id === slotId);
      const nextSlots = s.highlighterSlots.filter((slot) => slot.id !== slotId);
      const nextColor =
        removed && s.highlighterColor.toLowerCase() === removed.color.toLowerCase()
          ? (nextSlots[0]?.color ?? '#fde047')
          : s.highlighterColor;
      return { highlighterSlots: nextSlots, highlighterColor: nextColor };
    }),
  selectPenSlot: (slotId) =>
    set((s) => {
      const targetSize = s.quickPenSizes[s.activeQuickSizeIndex] ?? 3.5;
      return {
        activeSlotId: slotId,
        activeTool:
          s.activeTool === 'construct' || s.activeTool === 'shape' ? s.activeTool : 'pen',
        penSlots: s.penSlots.map((slot) =>
          slot.id === slotId ? { ...slot, size: targetSize } : slot
        ),
      };
    }),
  updatePenSlot: (slotId, patch) =>
    set((s) => ({
      penSlots: s.penSlots.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)),
    })),
  setPenSlots: (penSlots) => set({ penSlots }),
  addPenColor: (color, label): PenSlot => {
    const normalized = color.trim();
    const state = get();
    const existing = state.penSlots.find(
      (s) => s.color.toLowerCase() === normalized.toLowerCase()
    );
    if (existing) {
      state.selectPenSlot(existing.id);
      return existing;
    }
    const maxId = state.penSlots.reduce((m, s) => Math.max(m, s.id), 0);
    const activeSize = state.quickPenSizes[state.activeQuickSizeIndex] ?? 3.5;
    const created: PenSlot = {
      id: maxId + 1,
      color: normalized,
      size: activeSize,
      label: label?.trim() || normalized.toUpperCase(),
    };
    set((s) => ({
      penSlots: [...s.penSlots, created],
      activeSlotId: created.id,
      activeTool:
        s.activeTool === 'construct' || s.activeTool === 'shape' ? s.activeTool : 'pen',
    }));
    return created;
  },
  removePenColor: (slotId) =>
    set((s) => {
      if (s.penSlots.length <= 1) return s;
      const nextSlots = s.penSlots.filter((slot) => slot.id !== slotId);
      const nextActiveId =
        s.activeSlotId === slotId ? (nextSlots[0]?.id ?? 1) : s.activeSlotId;
      return { penSlots: nextSlots, activeSlotId: nextActiveId };
    }),
  setQuickPenSizes: (quickPenSizes, activeIdx) =>
    set((s) => {
      const nextIdx =
        activeIdx !== undefined ? Math.max(0, Math.min(2, activeIdx)) : s.activeQuickSizeIndex;
      const targetSize = quickPenSizes[nextIdx] ?? 3.5;
      return {
        quickPenSizes,
        activeQuickSizeIndex: nextIdx,
        penSlots: s.penSlots.map((slot) =>
          slot.id === s.activeSlotId ? { ...slot, size: targetSize } : slot
        ),
      };
    }),
  selectQuickPenSize: (idx) =>
    set((s) => {
      const clampedIdx = Math.max(0, Math.min(2, idx));
      const targetSize = s.quickPenSizes[clampedIdx] ?? 3.5;
      return {
        activeQuickSizeIndex: clampedIdx,
        activeTool:
          s.activeTool === 'construct' || s.activeTool === 'shape' ? s.activeTool : 'pen',
        penSlots: s.penSlots.map((slot) =>
          slot.id === s.activeSlotId ? { ...slot, size: targetSize } : slot
        ),
      };
    }),
  updateQuickPenSize: (idx, size) =>
    set((s) => {
      const clampedIdx = Math.max(0, Math.min(2, idx));
      const clampedSize = Math.max(0.5, Math.min(18, Math.round(size * 2) / 2));
      const nextSizes: [number, number, number] = [...s.quickPenSizes] as [
        number,
        number,
        number,
      ];
      nextSizes[clampedIdx] = clampedSize;
      return {
        quickPenSizes: nextSizes,
        activeQuickSizeIndex: clampedIdx,
        activeTool:
          s.activeTool === 'construct' || s.activeTool === 'shape' ? s.activeTool : 'pen',
        penSlots: s.penSlots.map((slot) =>
          slot.id === s.activeSlotId ? { ...slot, size: clampedSize } : slot
        ),
      };
    }),
  setPalmRejection: (palmRejection) => set({ palmRejection }),
  setMultiPenMode: (multiPenMode) => set({ multiPenMode }),
  setStylusBarrelAction: (stylusBarrelAction) => set({ stylusBarrelAction }),
  setScribbleEraseEnabled: (scribbleEraseEnabled) => set({ scribbleEraseEnabled }),
  setTargetFps: (targetFps) => {
    setGlobalTargetFps(targetFps);
    set({ targetFps });
  },
  setToolbarDock: (toolbarDock) => set({ toolbarDock }),
  setToolbarCollapsed: (toolbarCollapsed) => set({ toolbarCollapsed }),
  setShortcuts: (shortcuts) => {
    const normalized: ShortcutMap = { ...DEFAULT_SHORTCUTS, ...shortcuts };
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Ignore storage restrictions
      }
    }
    void saveSettingsShortcuts(normalized).catch(() => {
      // IndexedDB unavailable in non-browser unit test environments
    });
    set({ shortcuts: normalized });
  },
  setUndoRedoState: (canUndo, canRedo) =>
    set((s) => (s.canUndo === canUndo && s.canRedo === canRedo ? s : { canUndo, canRedo })),
  setSelectionInfo: (
    selectedCount,
    selectionScreenBBox,
    canUngroupGeometry = false,
    selectedImageInfo = null,
    selectedSolid3DInfo = null
  ) =>
    set((s) => ({
      selectedCount,
      selectionScreenBBox,
      canUngroupGeometry,
      selectedImageInfo,
      selectedSolid3DInfo,
      solid3dDrawMode: selectedSolid3DInfo ? s.solid3dDrawMode : 'none',
    })),
  setSolid3DDrawMode: (solid3dDrawMode) => set({ solid3dDrawMode }),
  setSolid3DDrawColor: (solid3dDrawColor) => set({ solid3dDrawColor }),
  setSolid3DDrawDash: (solid3dDrawDash) => set({ solid3dDrawDash }),
  setSnapEnabled: (snapEnabled) =>
    set((state) => {
      persistConstructionOptions({ ...state, snapEnabled });
      return { snapEnabled };
    }),
  setInkToShapeEnabled: (inkToShapeEnabled) => set({ inkToShapeEnabled }),
  setShapeShowVertexDots: (shapeShowVertexDots) =>
    set((state) => {
      persistConstructionOptions({ ...state, shapeShowVertexDots });
      return { shapeShowVertexDots };
    }),
  setShapeGridSnap: (shapeGridSnap) =>
    set((state) => {
      persistConstructionOptions({ ...state, shapeGridSnap });
      return { shapeGridSnap };
    }),
  setShapeAutoLabelPoints: (shapeAutoLabelPoints) =>
    set((state) => {
      const next = {
        ...state,
        shapeAutoLabelPoints,
        shapeShowNewPointLabels: shapeAutoLabelPoints,
      };
      persistConstructionOptions(next);
      return { shapeAutoLabelPoints, shapeShowNewPointLabels: shapeAutoLabelPoints };
    }),
  setShapeShowNewPointLabels: (shapeShowNewPointLabels) =>
    set((state) => {
      const next = {
        ...state,
        shapeShowNewPointLabels,
        shapeAutoLabelPoints: shapeShowNewPointLabels,
      };
      persistConstructionOptions(next);
      return { shapeShowNewPointLabels, shapeAutoLabelPoints: shapeShowNewPointLabels };
    }),
  setShapePromptPointLabel: (shapePromptPointLabel) =>
    set((state) => {
      persistConstructionOptions({ ...state, shapePromptPointLabel });
      return { shapePromptPointLabel };
    }),
  setShapeAutoHiddenDashed: (shapeAutoHiddenDashed) =>
    set((state) => {
      persistConstructionOptions({ ...state, shapeAutoHiddenDashed });
      return { shapeAutoHiddenDashed };
    }),
  setRegularPolygonSides: (sides) =>
    set({ regularPolygonSides: Math.max(3, Math.min(12, Math.round(sides))) }),
  setRulerVisible: (rulerVisible) => set({ rulerVisible }),
  setSetSquareVisible: (setSquareVisible) => set({ setSquareVisible }),
  setSetSquareVariant: (setSquareVariant) => set({ setSquareVariant }),
  setProtractorVisible: (protractorVisible) => set({ protractorVisible }),
  setCompassVisible: (compassVisible) => set({ compassVisible }),
  setStatusToast: (statusToast) => set({ statusToast }),
  setLaserColor: (laserColor) => set({ laserColor }),
  setLaserMode: (laserMode) => set({ laserMode }),
  setAutoSmartInvertOnDark: (autoSmartInvertOnDark) => set({ autoSmartInvertOnDark }),
  setOpenLibraryOnLaunch: (openLibraryOnLaunch) => set({ openLibraryOnLaunch }),
  setPdfPanelOpen: (pdfPanelOpen) =>
    set((s) => ({
      pdfPanelOpen,
      examTexPanelOpen: pdfPanelOpen ? false : s.examTexPanelOpen,
      casioOpen: pdfPanelOpen ? false : s.casioOpen,
    })),
  setExamTexPanelOpen: (examTexPanelOpen) =>
    set((s) => ({
      examTexPanelOpen,
      pdfPanelOpen: examTexPanelOpen ? false : s.pdfPanelOpen,
      casioOpen: examTexPanelOpen ? false : s.casioOpen,
    })),
  setCasioOpen: (casioOpen) =>
    set((s) => ({
      casioOpen,
      pdfPanelOpen: casioOpen ? false : s.pdfPanelOpen,
      examTexPanelOpen: casioOpen ? false : s.examTexPanelOpen,
    })),
  openLatexModal: (editing = null) =>
    set({ latexModalOpen: true, editingLatexElement: editing }),
  closeLatexModal: () => set({ latexModalOpen: false, editingLatexElement: null }),
  openFrameModal: (editing = null) =>
    set({ frameModalOpen: true, editingFrameElement: editing }),
  closeFrameModal: () => set({ frameModalOpen: false, editingFrameElement: null }),
  setTextFontSize: (textFontSize) =>
    set({ textFontSize: Math.max(12, Math.min(72, Math.round(textFontSize))) }),
  setTextFontFamily: (textFontFamily) => set({ textFontFamily }),
  setTextAlign: (textAlign) => set({ textAlign }),
  setTextColor: (textColor) => set({ textColor }),
  setTextFrameStyle: (textFrameStyle) => set({ textFrameStyle }),
  setTextFrameAccent: (textFrameAccent) => set({ textFrameAccent }),
  openInlineTextDraft: (inlineTextDraft) => set({ inlineTextDraft }),
  closeInlineTextDraft: () => set({ inlineTextDraft: null }),
  openVariationModal: (editing = null) =>
    set({ variationModalOpen: true, editingVariationElement: editing }),
  closeVariationModal: () =>
    set({ variationModalOpen: false, editingVariationElement: null }),
  openPlotterModal: (editing = null) =>
    set({ plotterModalOpen: true, editingPlotterElement: editing }),
  closePlotterModal: () => set({ plotterModalOpen: false, editingPlotterElement: null }),
  setSnippetsDrawerOpen: (snippetsDrawerOpen) => set({ snippetsDrawerOpen }),
  setSaveSnippetModalOpen: (saveSnippetModalOpen) => set({ saveSnippetModalOpen }),
  setBoardManagerOpen: (boardManagerOpen) => set({ boardManagerOpen }),
  setDriveModalOpen: (driveModalOpen) => set({ driveModalOpen }),
  setDriveSyncState: (patch) => set(patch),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
  setSolid3dModalOpen: (solid3dModalOpen) => set({ solid3dModalOpen }),
  setCaptureModalOpen: (captureModalOpen) => set({ captureModalOpen }),
  setActiveCalculatorId: (activeCalculatorId) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CALCULATOR_ID_STORAGE_KEY, activeCalculatorId);
      } catch {
        // Ignore storage errors
      }
    }
    set({ activeCalculatorId });
  },
  setOpenPopover: (openPopover) => set({ openPopover }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
}));
