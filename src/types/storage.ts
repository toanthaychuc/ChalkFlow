import type {
  BackgroundConfig,
  BoardElement,
  BoardSpaceMode,
  CameraState,
  LatexFontFamily,
  LatexFrameStyle,
  TextAlignMode,
  TextBoxFrameStyle,
} from './scene';
import type { PenCursorId } from '../core/utils/penCursors';
import type {
  BasicShapeId,
  EraserMode,
  HighlighterColorSlot,
  LaserMode,
  PenNibStyle,
  PenSlot,
  SelectMode,
  ShortcutMap,
  StylusBarrelAction,
  ToolType,
  ToolbarDockEdge,
} from './tools';

export interface FolderRecord {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

export interface SheetRecord {
  id: string;
  name: string;
  spaceMode: BoardSpaceMode;
  background: BackgroundConfig;
  camera: CameraState;
  elements: BoardElement[];
}

export interface BoardRecord {
  id: string;
  folderId: string;
  title: string;
  spaceMode: BoardSpaceMode;
  background: BackgroundConfig;
  camera: CameraState;
  elements: BoardElement[];
  sheets?: SheetRecord[];
  activeSheetId?: string;
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
}

export interface AssetRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface PersistedExamTexState {
  rawTex: string;
  fileName: string;
  showSourceInput: boolean;
  frameStyle: LatexFrameStyle;
  accentColor: string;
  showAnswer: boolean;
  showSolution: boolean;
  fullWidth: boolean;
  prettyPrint: boolean;
  fontSize: number;
  fontFamily: LatexFontFamily;
  activeSectionFilter: number | 'all';
  insertedIds: Record<string, boolean>;
  tikzCacheByQuestion: Record<string, Record<string, string>>;
}

export interface BoardAttachmentRecord {
  boardId: string;
  pdfAssetId?: string | null;
  pdfFileName?: string;
  pdfPage?: number;
  pdfZoom?: number;
  examTex?: PersistedExamTexState | null;
  updatedAt: number;
}

export type TargetFps = 60 | 90 | 120;

export interface AppSettingsRecord {
  id: 'default';
  activeTool?: ToolType;
  penStyle?: PenNibStyle;
  fountainContrast?: number;
  penCursorStyle?: PenCursorId;
  dashedMode?: boolean;
  eraserMode?: EraserMode;
  selectMode?: SelectMode;
  inkToShapeEnabled?: boolean;
  laserColor?: string;
  laserMode?: LaserMode;
  textFontSize?: number;
  textFontFamily?: LatexFontFamily;
  textAlign?: TextAlignMode;
  textColor?: string | null;
  textFrameStyle?: TextBoxFrameStyle;
  textFrameAccent?: string;
  activeBasicShape?: BasicShapeId;
  regularPolygonSides?: number;
  setSquareVariant?: '45' | '30-60';
  palmRejection: boolean;
  multiPenMode?: boolean;
  stylusBarrelAction?: StylusBarrelAction;
  scribbleEraseEnabled?: boolean;
  pressureEnabled: boolean;
  pressureSensitivity?: number;
  stabilizerLevel: number; // 0..100
  targetFps?: TargetFps;
  highlighterStraighten: boolean;
  highlighterSize: number;
  highlighterOpacity?: number;
  highlighterColor: string;
  highlighterColors?: HighlighterColorSlot[];
  eraserRadius: number;
  penSlots: PenSlot[];
  activeSlotId: number;
  quickPenSizes?: [number, number, number];
  activeQuickSizeIndex?: number;
  shortcuts: ShortcutMap;
  toolbarDock: ToolbarDockEdge;
  toolbarVersion?: number;
  autoSmartInvertOnDark: boolean;
  openLibraryOnLaunch?: boolean;
  activeBoardId: string | null;
}
