import {
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  type BBox,
  type BoardElement,
  type CameraState,
  type CurtainElement,
  type ElementId,
  type GeoConstraint,
  type GeometryElement,
  type ImageFilterMode,
  type LatexElement,
  type Point,
  type Solid3DPointDef,
  type StrokeElement,
  type StrokePoint,
} from '../../types/scene';
import type { Solid3DDrawMode, Solid3DEdgeDashMode } from '../../store/useAppStore';
import type {
  BasicShapeId,
  ConstructionToolId,
  EraserMode,
  LaserColor,
  LaserMode,
  PenNibStyle,
  SelectMode,
  StylusBarrelAction,
  ToolType,
} from '../../types/tools';
import {
  buildBasicShapeGeometry,
  countLabelableVertices,
  isLineBasicShape,
} from '../../tools/math-shapes/BasicShapes';
import {
  getEditableGeometryHandles,
  moveGeometryVertex,
} from '../../tools/math-shapes/GeometryEditor';
import {
  applyLabels,
  collectExistingPointMeta,
  executeConstruction,
  getConstructionToolMeta,
} from '../../tools/math-shapes/ConstructionEngine';
import {
  attachEdgeToSolid3D,
  attachFaceToSolid3D,
  attachLineToSolid3D,
  attachPointToSolid3D,
  clearSolid3DAttachments,
  dragSolid3DAttachedPoint,
  hitTestSolid3DTarget,
  nextAvailableSolid3DLabel,
  removeLastSolid3DAttachment,
  reprojectSolid3DElement,
  type Solid3DTargetHit,
} from '../../tools/math-shapes/SpaceModelsCatalog';
import {
  buildGeoPointRef,
  cleanupConstraintsForDeletedIds,
  find2DEdgeIntersectionMatch,
  find2DLineArcIntersectionMatch,
  find2DVertexMatch,
  findNearest2DArcAnchor,
  findNearest2DEdgeAnchor,
  moveConstrained2DVertex,
  propagateDrivenPointHosts,
  recomputeDependentGeometryElements,
} from '../../tools/math-shapes/GeoConstraints';
import {
  hitTestCurtainHandle,
  type CurtainEdgeHit,
} from '../../tools/curtain-mask/CurtainController';
import { LaserEngine } from '../../tools/laser-pointer/LaserEngine';
import {
  recognizeInkToShape,
  snapLineToCardinal45,
  snapPointToSpecialAngles,
} from '../../tools/math-shapes/InkToShape';
import { ungroupGeometryElement } from '../../tools/math-shapes/MathStamps';
import { measureMixedLatexBox } from '../../tools/latex-editor/latexRenderer';
import {
  niceTickStep,
} from '../../tools/function-plotter/renderer';
import {
  collectSnapTargets,
  findNearestSnap,
  type SnapTarget,
} from '../../tools/math-shapes/SmartSnap';
import {
  buildCompassArcGeometry,
  createInitialCompass,
  createInitialProtractor,
  createInitialRuler,
  createInitialSetSquare,
  hitTestCompass,
  hitTestProtractor,
  hitTestRuler,
  hitTestSetSquare,
  projectPointOntoProtractor,
  projectPointOntoRulerEdge,
  projectPointOntoSetSquareEdge,
  rotateRulerAngleByWheelDelta,
  snapRulerAngle,
  type CompassState,
  type ProtractorState,
  type RulerState,
  type SetSquareState,
} from '../../tools/math-shapes/VirtualInstruments';
import type { ActiveStrokePreview } from '../canvas-engine/ActiveRenderer';
import type { CanvasEngine } from '../canvas-engine/CanvasEngine';
import {
  appendSmoothSample,
  FOUNTAIN_NIB_WIDTH_BOOST,
  maybeStraightenHighlighter,
  StrokeStabilizer,
} from '../canvas-engine/StrokeSmoother';
import type { HistoryManager } from '../history/HistoryManager';
import { hitTestElement } from '../selection/HitTest';
import {
  cloneElementsForDuplicate,
  getSelectionBBox,
  isStandalonePointElement,
  recolorElement,
  selectElementAtPoint,
  selectElementsInLasso,
  selectElementsInRect,
  transformElement,
  translateElement,
} from '../selection/LassoEngine';
import { applyPrecisionEraser, applyStrokeEraser } from '../selection/VectorEraser';
import { findScribbleEraseTargetIds } from '../selection/ScribbleErase';
import {
  clampPointToA4Paper,
  generateId,
  isInsideA4Paper,
  mergeBBoxes,
  recomputeElementBBox,
} from '../utils/bbox';
import { clampZoom } from '../viewport/Camera';
import { startPacedRafLoop, type PacedRafHandle } from '../utils/fpsMotion';
import type { PenCursorId } from '../utils/penCursors';
import { TouchGestureManager } from './TouchGestureManager';

export interface PointerControllerConfig {
  getTool: () => ToolType;
  getSelectMode: () => SelectMode;
  getActiveBasicShape: () => BasicShapeId;
  getActiveConstructionTool: () => ConstructionToolId;
  getEraserMode: () => EraserMode;
  getEraserRadius: () => number;
  getPenColor: () => string;
  getPenSize: () => number;
  getHighlighterColor: () => string;
  getHighlighterSize: () => number;
  getHighlighterOpacity?: () => number;
  getHighlighterStraighten: () => boolean;
  getDashedMode: () => boolean;
  getPressureEnabled: () => boolean;
  getPressureSensitivity?: () => number;
  getPenStyle?: () => PenNibStyle;
  getFountainContrast?: () => number;
  getStabilizerLevel: () => number;
  getPalmRejection: () => boolean;
  getMultiPenMode?: () => boolean;
  getStylusBarrelAction?: () => StylusBarrelAction;
  getScribbleEraseEnabled?: () => boolean;
  getPenCursorStyle?: () => PenCursorId;
  getSnapEnabled: () => boolean;
  getInkToShapeEnabled: () => boolean;
  getShapeShowVertexDots: () => boolean;
  getShapeGridSnap: () => boolean;
  getShapeAutoLabelPoints: () => boolean;
  getShapeShowNewPointLabels?: () => boolean;
  getShapePromptPointLabel?: () => boolean;
  getShapeAutoHiddenDashed: () => boolean;
  getRegularPolygonSides: () => number;
  getSolid3DDrawMode?: () => Solid3DDrawMode;
  getSolid3DDrawColor?: () => string;
  getSolid3DDrawDash?: () => Solid3DEdgeDashMode;
  isSpacePanning: () => boolean;
  isAltDashed: () => boolean;
  onElementsChanged: (elements: BoardElement[]) => void;
  onSelectionChanged: (
    selectedIds: Set<ElementId>,
    screenBBox: { minX: number; minY: number; maxX: number; maxY: number } | null,
    canUngroupGeometry: boolean,
    selectedImageInfo: { id: string; filterMode: ImageFilterMode } | null,
    selectedSolid3DInfo?: {
      id: string;
      modelId: string;
      yaw: number;
      pitch: number;
      autoHiddenDashed: boolean;
      showLabels: boolean;
      swapLabels: boolean;
      hasAttachments: boolean;
    } | null
  ) => void;
  onEditElement: (el: BoardElement) => void;
  onOpenTextEditor?: (req: {
    element?: LatexElement;
    worldX: number;
    worldY: number;
    boxWidth?: number;
    boxHeight?: number;
  }) => void;
  onZoomChanged: (zoomPercent: number) => void;
  onShapeCommitted?: () => void;
  onRequestToolChange?: (tool: ToolType, preserveSelection?: boolean) => void;
  onToast: (msg: string | null) => void;
  onConstructionHint: (hint: string | null) => void;
  onRequestConstructionParam: (req: {
    toolId: ConstructionToolId;
    label: string;
    defaultValue: string;
    points: Point[];
  }) => void;
  onRequestPointLabel?: (req: {
    title: string;
    defaultLabel: string;
    onConfirm: (label: string) => void;
  }) => void;
  onUndo: () => void;
  onRedo: () => void;
}

type ActiveMode =
  | 'none'
  | 'pan'
  | 'laser'
  | 'draw'
  | 'shift-line'
  | 'shape-draw'
  | 'ruler-draw'
  | 'set-square-draw'
  | 'protractor-draw'
  | 'ink-adjust'
  | 'erase'
  | 'text-box-drag'
  | 'rect-select'
  | 'lasso-draw'
  | 'lasso-move'
  | 'lasso-scale'
  | 'lasso-rotate'
  | 'geo-vertex-drag'
  | 'construct-drag'
  | 'curtain-drag'
  | 'ruler-move'
  | 'ruler-rotate'
  | 'set-square-move'
  | 'set-square-rotate'
  | 'protractor-move'
  | 'protractor-rotate'
  | 'compass-pivot'
  | 'compass-radius'
  | 'compass-sweep';

interface ActivePenStroke {
  pointerId: number;
  tool: 'pen' | 'highlighter';
  color: string;
  size: number;
  dashed: boolean;
  pressureEnabled: boolean;
  pressureSensitivity?: number;
  penStyle?: PenNibStyle;
  fountainContrast?: number;
  isDarkBg: boolean;
  stabilizer: StrokeStabilizer;
  rawPoints: StrokePoint[];
  predictedPoints: StrokePoint[];
  preview: ActiveStrokePreview;
  lastRawPoint: StrokePoint;
  pad: number;
}

export class PointerManager {
  private engine: CanvasEngine;
  private history: HistoryManager;
  private config: PointerControllerConfig;
  private stabilizer: StrokeStabilizer;
  private touchManager: TouchGestureManager;

  private activePointerId: number | null = null;
  private activeMode: ActiveMode = 'none';
  private lassoStartedByRightMouse = false;
  private hadSelectionBeforeMarquee = false;
  private lastScreenPoint: Point = { x: 0, y: 0 };
  private cachedHostRect: { left: number; top: number } | null = null;

  // Simultaneous multi-pen / multi-touch drawing state (keyed by pointerId)
  private activePenStrokes = new Map<number, ActivePenStroke>();
  // Pen pointerdowns that arrived with zero tip pressure (hover/pre-contact guard)
  private pendingPenContacts = new Set<number>();

  // Drawing state (single-pointer lines/rulers/adjustments)
  private rawPoints: StrokePoint[] = [];
  private activeStrokeTool: 'pen' | 'highlighter' = 'pen';
  private activeStrokeDashed = false;
  private lineStartPoint: Point = { x: 0, y: 0 };
  private rulerEdgeSide: -1 | 1 = -1;
  private setSquareEdgeIdx: 0 | 1 | 2 = 0;
  private protractorDrawMode: 'baseline' | 'arc' = 'baseline';
  private protractorSweepStartRad = 0;
  private protractorSweepCurrentRad = 0;
  private protractorLastAngle = 0;

  // Hold-to-snap state
  private holdAnchorPoint: Point | null = null;
  private holdTimerId: number | null = null;
  private zoomAnimHandle: PacedRafHandle | null = null;
  private zoomTarget: number | null = null;
  private zoomAnchorScreen: Point = { x: 0, y: 0 };
  private rightInsetAnimHandle: PacedRafHandle | null = null;
  private preRightInsetZoom: number | null = null;
  private preFitCameraState: CameraState | null = null;
  private lastAppliedFitZoom: number | null = null;
  private adjustedVertexId: string | null = null;

  // Eraser state
  private eraserTrail: Point[] = [];
  private eraseBeforeSnapshot: BoardElement[] | null = null;

  // Lasso & Selection state
  public selectedIds = new Set<ElementId>();
  private lassoPoints: Point[] = [];
  private rectSelectStart: Point | null = null;
  private rectSelectCurrent: Point | null = null;
  private selectionBeforeTransform: BoardElement[] = [];
  private transformOrigin: Point = { x: 0, y: 0 };
  private transformStartPoint: Point = { x: 0, y: 0 };
  private initialSelectionBBox: BBox | null = null;
  private scaleCornerSign: { sx: number; sy: number } = { sx: 1, sy: 1 };
  private draggingVertexId: string | null = null;
  private draggingGeoBefore: GeometryElement | null = null;
  private draggingCoincident: { before: GeometryElement; vertexIds: string[] }[] = [];

  // Smart Snap cache during active gesture & hover
  private snapCache: SnapTarget[] = [];
  private snapCacheElementsRef: BoardElement[] | null = null;
  private snapCacheExcludeKey = '';
  private hoverSnapElementsRef: BoardElement[] | null = null;
  private hoverSnapTargets: SnapTarget[] = [];
  private hoverPointMetaElementsRef: BoardElement[] | null = null;
  private hoverPointMeta: ReturnType<typeof collectExistingPointMeta> | undefined = undefined;
  private lastConstructHoverKey = '';
  private autoLabelIndex = 0;
  private constructionPoints: Point[] = [];
  private solid3dPendingVertexIds: string[] = [];
  private elementsBeforeTransformSnapshot: BoardElement[] | null = null;
  private constructDragStartScreen: Point | null = null;
  private shapeDragStartScreen: Point | null = null;
  private shapeClickPendingOrigin: Point | null = null;

  // Curtain drag state
  private curtainBefore: CurtainElement | null = null;
  private curtainEdge: CurtainEdgeHit = 'none';
  private curtainDragStart: Point = { x: 0, y: 0 };

  // Laser pointer
  public readonly laser = new LaserEngine();

  // Virtual Ruler, Set Square, Protractor & Compass state
  public ruler: RulerState = createInitialRuler({ x: 350, y: 280 });
  public setSquare: SetSquareState = createInitialSetSquare({ x: 360, y: 310 });
  public protractor: ProtractorState = createInitialProtractor({ x: 360, y: 320 });
  public compass: CompassState = createInitialCompass({ x: 380, y: 300 });
  private rulerDragOffset: Point = { x: 0, y: 0 };
  private compassLastAngle = 0;

  constructor(
    engine: CanvasEngine,
    history: HistoryManager,
    config: PointerControllerConfig
  ) {
    this.engine = engine;
    this.history = history;
    this.config = config;
    this.stabilizer = new StrokeStabilizer(config.getStabilizerLevel());
    this.engine.activeOverlay.ruler = this.ruler;
    this.engine.activeOverlay.setSquare = this.setSquare;
    this.engine.activeOverlay.protractor = this.protractor;
    this.engine.activeOverlay.compass = this.compass;
    this.engine.activeOverlay.laser = this.laser;

    this.touchManager = new TouchGestureManager({
      onPan: (dx, dy) => {
        this.panByScreenDelta(dx, dy);
      },
      onPinchZoom: (factor, cx, cy) => {
        this.cancelZoomAnimation();
        this.cancelRightInsetAnimation();
        this.preRightInsetZoom = null;
        this.engine.camera.zoomByFactor(factor, cx, cy);
        this.config.onZoomChanged(this.engine.camera.zoom * 100);
        if (this.selectedIds.size > 0) this.syncSelectionUI();
        this.engine.invalidateAll();
      },
      onSingleTap: (x, y) => {
        const worldPt = this.engine.camera.screenToWorld(x, y);
        const touchHitTol = Math.max(8, 16 / this.engine.camera.zoom);
        const hitIds = selectElementAtPoint(this.engine.elements, worldPt, touchHitTol);
        const pickedIds =
          hitIds.length > 0
            ? hitIds
            : (() => {
                const vertexHit = this.findGeometryVertexAtPoint(
                  worldPt,
                  Math.max(12, 20 / this.engine.camera.zoom)
                );
                return vertexHit ? [vertexHit.el.id] : [];
              })();
        if (pickedIds.length > 0) {
          this.selectedIds = new Set(pickedIds);
          this.syncSelectionUI();
          if (this.config.getTool() !== 'lasso') {
            this.config.onRequestToolChange?.('lasso', true);
          }
          this.engine.invalidateActive();
          return true;
        }
        if (this.selectedIds.size > 0) {
          this.clearSelection();
          if (this.config.getTool() !== 'pen') {
            this.config.onRequestToolChange?.('pen', false);
          }
          this.engine.invalidateActive();
          return true;
        }
        return false;
      },
      onDoubleTap: (_x, y) => {
        this.toggleFitPageToScreen(y);
      },
      onThreeFingerTap: () => this.config.onRedo(),
    });
  }

  /**
   * Toggles zooming so the A4 paper fills the full open viewport width (edge-to-edge screen fit);
   * triggering a second time restores the previous camera zoom & scroll position.
   */
  public toggleFitPageToScreen(tapScreenY?: number): void {
    this.cancelZoomAnimation();
    this.cancelRightInsetAnimation();
    this.preRightInsetZoom = null;
    const cam = this.engine.camera;
    const openW = Math.max(200, cam.viewportWidth - cam.leftInsetPx - cam.rightInsetPx);
    const availableW = Math.max(220, openW - 32);
    const topClearance = 0;
    const bottomClearance = 24;
    const availableH = Math.max(220, cam.viewportHeight - topClearance - bottomClearance);
    const fitWidthZoom = clampZoom(openW / A4_PAGE_WIDTH);

    const isCurrentlyAtFit =
      this.preFitCameraState !== null &&
      this.lastAppliedFitZoom !== null &&
      Math.abs(cam.zoom - this.lastAppliedFitZoom) < 0.035;

    if (isCurrentlyAtFit && this.preFitCameraState) {
      const prev = this.preFitCameraState;
      this.preFitCameraState = null;
      this.lastAppliedFitZoom = null;
      cam.applyState(prev);
    } else {
      this.preFitCameraState = cam.toState();
      if (this.engine.spaceMode === 'a4-vertical') {
        const targetX = -cam.leftInsetPx / fitWidthZoom;
        let targetY = -topClearance / fitWidthZoom;
        if (typeof tapScreenY === 'number' && cam.y > 0) {
          const focusWorldY = cam.y + tapScreenY / cam.zoom;
          targetY = focusWorldY - tapScreenY / fitWidthZoom;
        } else if (cam.y > 0) {
          const centerWorldY = cam.y + (cam.viewportHeight / 2) / cam.zoom;
          targetY = centerWorldY - (cam.viewportHeight / 2) / fitWidthZoom;
        }
        cam.applyState({ x: targetX, y: targetY, zoom: fitWidthZoom });
      } else {
        const elements = this.engine.elements;
        let box: BBox | null = null;
        for (const el of elements) {
          box = box
            ? {
                minX: Math.min(box.minX, el.bbox.minX),
                minY: Math.min(box.minY, el.bbox.minY),
                maxX: Math.max(box.maxX, el.bbox.maxX),
                maxY: Math.max(box.maxY, el.bbox.maxY),
              }
            : { ...el.bbox };
        }
        if (box) {
          const bw = Math.max(100, box.maxX - box.minX);
          const bh = Math.max(100, box.maxY - box.minY);
          const z = clampZoom(Math.min(availableW / bw, availableH / bh));
          const cx = (box.minX + box.maxX) / 2;
          const cy = (box.minY + box.maxY) / 2;
          const x = cx - (cam.leftInsetPx + openW / 2) / z;
          const y = cy - (cam.viewportHeight / 2) / z;
          cam.applyState({ x, y, zoom: z });
        } else {
          cam.applyState({
            x: -cam.leftInsetPx / fitWidthZoom,
            y: -topClearance / fitWidthZoom,
            zoom: fitWidthZoom,
          });
        }
      }
      this.lastAppliedFitZoom = cam.zoom;
    }

    this.config.onZoomChanged(Math.round(cam.zoom * 100));
    if (this.selectedIds.size > 0) this.syncSelectionUI();
    this.engine.invalidateAll();
  }

  private isInsideA4(pt: Point, padding = 0): boolean {
    if (!this.engine.background.showA4Guides) return true;
    return isInsideA4Paper(pt, padding);
  }

  private clampA4(pt: Point, padding = 0): Point {
    if (!this.engine.background.showA4Guides) return pt;
    return clampPointToA4Paper(pt, padding);
  }

  public setRulerVisible(visible: boolean): void {
    if (visible && !this.ruler.visible) {
      const c = this.engine.camera.screenToWorld(
        this.engine.camera.viewportWidth / 2,
        this.engine.camera.viewportHeight / 2
      );
      this.ruler.cx = c.x;
      this.ruler.cy = c.y;
    }
    this.ruler.visible = visible;
    this.engine.activeOverlay.ruler = this.ruler;
    this.engine.invalidateActive();
  }

  public setSetSquareVisible(visible: boolean): void {
    if (visible && !this.setSquare.visible) {
      const c = this.engine.camera.screenToWorld(
        this.engine.camera.viewportWidth / 2,
        this.engine.camera.viewportHeight / 2
      );
      this.setSquare.cx = c.x;
      this.setSquare.cy = c.y;
    }
    this.setSquare.visible = visible;
    this.engine.activeOverlay.setSquare = this.setSquare;
    this.engine.invalidateActive();
  }

  public setSetSquareVariant(variant: '45' | '30-60'): void {
    this.setSquare.variant = variant;
    this.engine.invalidateActive();
  }

  public setProtractorVisible(visible: boolean): void {
    if (visible && !this.protractor.visible) {
      const c = this.engine.camera.screenToWorld(
        this.engine.camera.viewportWidth / 2,
        this.engine.camera.viewportHeight / 2
      );
      this.protractor.cx = c.x;
      this.protractor.cy = c.y;
    }
    this.protractor.visible = visible;
    this.engine.activeOverlay.protractor = this.protractor;
    this.engine.invalidateActive();
  }

  public setCompassVisible(visible: boolean): void {
    if (visible && !this.compass.visible) {
      const c = this.engine.camera.screenToWorld(
        this.engine.camera.viewportWidth / 2,
        this.engine.camera.viewportHeight / 2
      );
      this.compass.cx = c.x;
      this.compass.cy = c.y;
    }
    this.compass.visible = visible;
    this.engine.activeOverlay.compass = this.compass;
    this.syncCompassStyle();
    this.engine.invalidateActive();
  }

  public setLaserColor(color: LaserColor): void {
    this.laser.color = color;
    this.engine.invalidateActive();
  }

  public setLaserMode(mode: LaserMode): void {
    this.laser.mode = mode;
    if (mode === 'fade') {
      this.engine.startLaserLoop();
    }
    this.engine.invalidateActive();
  }

  public clearLaser(): void {
    if (this.laser.strokes.length === 0 && !this.laser.currentTip) return;
    this.laser.clear();
    this.engine.invalidateActive();
  }

  public resetConstructionState(): void {
    this.constructionPoints = [];
    this.constructDragStartScreen = null;
    this.shapeDragStartScreen = null;
    this.shapeClickPendingOrigin = null;
    this.engine.activeOverlay.constructionPoints = null;
    this.engine.activeOverlay.constructionHoverPoint = null;
    this.engine.activeOverlay.constructionPreviewElements = null;
    this.engine.activeOverlay.previewGeometry = null;
    this.engine.invalidateActive();
  }

  public handleToolChanged(nextTool: ToolType, preserveSelection = false): void {
    const isActiveLassoDrag =
      preserveSelection &&
      nextTool === 'lasso' &&
      (this.activeMode === 'lasso-move' ||
        this.activeMode === 'lasso-scale' ||
        this.activeMode === 'lasso-rotate' ||
        this.activeMode === 'geo-vertex-drag' ||
        this.activeMode === 'rect-select' ||
        this.activeMode === 'lasso-draw');
    if (isActiveLassoDrag) {
      return;
    }
    this.pendingPenContacts.clear();
    this.touchManager.reset();
    this.lastConstructHoverKey = '';
    this.cancelHoldTimer();
    if (!preserveSelection && this.selectedIds.size > 0) {
      this.clearSelection();
    }
    if (this.activeMode === 'erase') {
      this.commitErase();
    }
    if (this.activePenStrokes.size > 0) {
      for (const entry of Array.from(this.activePenStrokes.values())) {
        this.activePenStrokes.delete(entry.pointerId);
        this.commitPenStroke(entry);
      }
      this.syncActiveStrokesOverlay();
    }
    this.activePointerId = null;
    this.activeMode = 'none';
    this.constructDragStartScreen = null;
    this.shapeDragStartScreen = null;
    this.shapeClickPendingOrigin = null;
    if (nextTool !== 'eraser') {
      this.engine.activeOverlay.eraserCursor = null;
    }
    this.engine.activeOverlay.snapIndicator = null;
    this.engine.activeOverlay.lassoPath = null;
    this.engine.activeOverlay.selectionRect = null;
    this.engine.activeOverlay.constructionHoverPoint = null;
    this.engine.activeOverlay.constructionPreviewElements = null;
    this.engine.activeOverlay.previewGeometry = null;
    this.engine.invalidateActive();
  }

  private resolveShapeTargetPoint(worldPt: Point, shapeId: BasicShapeId): {
    point: Point;
    snapped: SnapTarget | null;
  } {
    const snapEnd = this.applySmartSnap(worldPt, true);
    const rawTarget =
      snapEnd.snapped && isLineBasicShape(shapeId)
        ? snapEnd.point
        : snapEnd.snapped
          ? snapEnd.point
          : worldPt;
    return { point: this.clampA4(rawTarget), snapped: snapEnd.snapped };
  }

  private buildShapePreview(
    startPt: Point,
    endPt: Point,
    shiftKey: boolean,
    altKey: boolean
  ): GeometryElement {
    const shapeId = this.config.getActiveBasicShape();
    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const showNewLabels = this.config.getShapeShowNewPointLabels
      ? this.config.getShapeShowNewPointLabels()
      : true;
    return buildBasicShapeGeometry(
      shapeId,
      startPt,
      endPt,
      this.config.getPenColor(),
      this.config.getPenSize(),
      maxZ + 1,
      shiftKey,
      this.config.getDashedMode() || this.config.isAltDashed() || altKey,
      {
        showVertexDots: this.config.getShapeShowVertexDots(),
        autoHiddenDashed: this.config.getShapeAutoHiddenDashed(),
        regularSides: this.config.getRegularPolygonSides(),
        autoLabelStartIndex: showNewLabels
          ? this.config.getShapeAutoLabelPoints()
            ? this.autoLabelIndex
            : 0
          : undefined,
      }
    );
  }

  public finalizeConstruction(
    toolId: ConstructionToolId,
    points: Point[],
    paramValue?: string,
    customPointLabel?: string
  ): void {
    if (
      toolId === 'point' ||
      toolId === 'point-on-object' ||
      toolId === 'attach-detach-point' ||
      toolId === 'midpoint' ||
      toolId === 'segment-2pt' ||
      toolId === 'centroid' ||
      toolId === 'polygon-free' ||
      toolId === 'cross-section-3pt' ||
      toolId === 'median' ||
      toolId === 'parallel-line' ||
      toolId === 'perp-line' ||
      toolId === 'perp-segment' ||
      toolId === 'altitude' ||
      toolId === 'angle-bisector' ||
      toolId === 'angle-bisector-segment' ||
      toolId === 'proj-ortho' ||
      toolId === 'projection' ||
      toolId === 'intersection' ||
      toolId === 'intersect-line-plane'
    ) {
      if (this.tryAttachConstructionToSolid3D(toolId, points, customPointLabel)) {
        return;
      }
    }
    if (
      customPointLabel === undefined &&
      !paramValue &&
      this.shouldPromptPointLabel() &&
      this.isPointCreationConstructionTool(toolId)
    ) {
      const meta = getConstructionToolMeta(toolId);
      this.config.onRequestPointLabel!({
        title: meta.label,
        defaultLabel: this.suggest2DPointLabel(toolId),
        onConfirm: (lbl) => this.finalizeConstruction(toolId, points, paramValue, lbl),
      });
      return;
    }
    const maxZ = this.engine.elements.reduce((m, item) => Math.max(m, item.zIndex), 0);
    const showNewLabels = this.shouldShowNewPointLabels();
    const autoIncrement = this.config.getShapeAutoLabelPoints();
    let existingMeta: ReturnType<typeof collectExistingPointMeta> | undefined;
    if (showNewLabels && autoIncrement) {
      if (this.hoverPointMetaElementsRef !== this.engine.elements) {
        this.hoverPointMetaElementsRef = this.engine.elements;
        this.hoverPointMeta = collectExistingPointMeta(this.engine.elements);
      }
      existingMeta = this.hoverPointMeta;
    }
    const res = executeConstruction({
      toolId,
      points,
      paramValue,
      color: this.config.getPenColor(),
      strokeWidth: this.config.getPenSize(),
      zIndex: maxZ + 1,
      showVertexDots: this.config.getShapeShowVertexDots(),
      autoHiddenDashed: this.config.getShapeAutoHiddenDashed(),
      autoLabelStartIndex: showNewLabels ? 0 : undefined,
      showNewPointLabels: showNewLabels,
      customPointLabel,
      dashed: this.config.getDashedMode(),
      existingLabeledPoints: existingMeta?.labeledPoints,
      usedLabels: existingMeta?.usedLabels,
      existingElements: this.engine.elements,
    });
    if (showNewLabels && autoIncrement) {
      this.autoLabelIndex += res.labelCountUsed;
    }
    if (res.elements.length > 0) {
      const boundElements = this.attach2DConstraintsToNewElements(
        toolId,
        points,
        res.elements,
        this.engine.elements,
        paramValue
      );
      const next = [...this.engine.elements, ...boundElements];
      this.history.push({
        label: `Dựng hình: ${getConstructionToolMeta(toolId).label}`,
        deltas: [{ type: 'add', elements: boundElements }],
      });
      this.engine.setElements(next);
      this.config.onElementsChanged(next);
    }
    this.constructionPoints = [];
    this.engine.activeOverlay.constructionPoints = null;
    this.engine.activeOverlay.constructionPreviewElements = null;
    this.engine.invalidateActive();
    if (res.toast) {
      this.config.onToast(res.toast);
    }
    const meta = getConstructionToolMeta(toolId);
    this.config.onConstructionHint(`${meta.label}: ${meta.stepPrompts[0]}`);
  }

  public insertBoardElement(el: BoardElement, selectAfter = true): void {
    this.insertBoardElements([el], selectAfter);
  }

  public insertBoardElements(elements: BoardElement[], selectAfter = true): void {
    if (elements.length === 0) return;
    let maxZ = this.engine.elements.reduce((m, item) => Math.max(m, item.zIndex), 0);
    const placed = elements.map((el) => {
      maxZ += 1;
      return { ...el, zIndex: maxZ };
    });
    const next = [...this.engine.elements, ...placed];
    this.history.push({
      label: 'Chèn đối tượng',
      deltas: [{ type: 'add', elements: placed }],
    });
    this.engine.setElements(next);
    if (selectAfter) {
      this.selectedIds = new Set(placed.map((p) => p.id));
      this.syncSelectionUI();
    }
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public updateBoardElement(updated: BoardElement): void {
    const before = this.engine.elements.find((el) => el.id === updated.id);
    if (!before) return;
    const next = this.engine.elements.map((el) => (el.id === updated.id ? updated : el));
    this.history.push({
      label: 'Cập nhật đối tượng',
      deltas: [{ type: 'update', before: [before], after: [updated] }],
    });
    this.engine.setElements(next);
    this.syncSelectionUI();
    this.config.onElementsChanged(next);
  }

  public deleteBoardElementById(id: string): void {
    const target = this.engine.elements.find((el) => el.id === id);
    if (!target) return;
    const next = this.engine.elements.filter((el) => el.id !== id);
    this.history.push({
      label: 'Xóa đối tượng',
      deltas: [{ type: 'remove', elements: [target] }],
    });
    if (this.selectedIds.delete(id)) {
      this.engine.activeOverlay.selection = null;
    }
    this.engine.setElements(next);
    this.invalidateAfterChange(next);
  }

  public setImageFilterMode(imageId: string, mode: ImageFilterMode): void {
    const target = this.engine.elements.find(
      (el) => el.id === imageId && el.type === 'image'
    );
    if (!target || target.type !== 'image' || target.filterMode === mode) return;
    const updated = { ...target, filterMode: mode };
    this.updateBoardElement(updated);
  }

  public insertGeometryElement(geo: GeometryElement, selectAfter = true): void {
    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const placed: GeometryElement = { ...geo, zIndex: maxZ + 1 };
    const next = [...this.engine.elements, placed];
    this.history.push({
      label: 'Chèn hình học',
      deltas: [{ type: 'add', elements: [placed] }],
    });
    this.engine.setElements(next);
    if (selectAfter) {
      this.selectedIds = new Set([placed.id]);
      this.syncSelectionUI();
    }
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public ungroupSelectedGeometry(): void {
    if (this.selectedIds.size !== 1) return;
    const target = this.engine.elements.find((el) => this.selectedIds.has(el.id));
    if (!target || target.type !== 'geometry') return;
    const pieces = ungroupGeometryElement(target);
    if (pieces.length <= 1) return;

    const remaining = this.engine.elements.filter((el) => el.id !== target.id);
    const next = [...remaining, ...pieces];
    this.history.push({
      label: 'Rã nhóm hình học',
      deltas: [{ type: 'replace', removed: [target], added: pieces }],
    });
    this.selectedIds = new Set(pieces.map((p) => p.id));
    this.engine.setElements(next);
    this.syncSelectionUI();
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public attach(element: HTMLElement): () => void {
    this.refreshHostRect(element);
    const onWindowResize = () => {
      this.cachedHostRect = null;
    };
    const onPointerDown = (e: PointerEvent) => this.handlePointerDown(element, e);
    const onPointerMove = (e: PointerEvent) => this.handlePointerMove(element, e);
    const onPointerUp = (e: PointerEvent) => this.handlePointerUp(element, e);
    const onPointerCancel = (e: PointerEvent) => this.handlePointerCancel(element, e);
    const onLostPointerCapture = (e: PointerEvent) => {
      this.pendingPenContacts.delete(e.pointerId);
      const activePen = this.activePenStrokes.get(e.pointerId);
      if (activePen) {
        this.finishActivePenStrokeAtLastPoint(element, activePen);
        return;
      }
      if (e.pointerId === this.activePointerId) {
        if (this.activeMode === 'erase') {
          this.handlePointerUp(element, e);
        } else {
          this.handlePointerCancel(element, e);
        }
      }
    };
    const onWindowBlur = () => {
      this.pendingPenContacts.clear();
      this.touchManager.reset();
      if (this.activeMode === 'erase') {
        this.commitErase();
      }
      if (this.activePenStrokes.size > 0) {
        for (const entry of Array.from(this.activePenStrokes.values())) {
          this.finishActivePenStrokeAtLastPoint(element, entry);
        }
      }
      if (this.activePointerId !== null || this.engine.activeOverlay.eraserCursor) {
        this.activePointerId = null;
        this.activeMode = 'none';
        this.cancelHoldTimer();
        this.engine.activeOverlay.stroke = null;
        this.engine.activeOverlay.eraserCursor = null;
        this.engine.activeOverlay.penHoverCursor = null;
        this.engine.activeOverlay.previewGeometry = null;
        this.engine.activeOverlay.snapIndicator = null;
        this.engine.invalidateActive();
      }
    };
    const onWheel = (e: WheelEvent) => this.handleWheel(element, e);
    const onDoubleClick = (e: MouseEvent) => this.handleDoubleClick(element, e);
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerLeave = () => {
      element.style.cursor = '';
      if (
        this.activePointerId === null &&
        this.activePenStrokes.size === 0 &&
        (this.engine.activeOverlay.eraserCursor ||
          this.engine.activeOverlay.penHoverCursor ||
          this.engine.activeOverlay.constructionHoverPoint ||
          this.engine.activeOverlay.constructionPreviewElements ||
          this.engine.activeOverlay.snapIndicator)
      ) {
        this.engine.activeOverlay.eraserCursor = null;
        this.engine.activeOverlay.penHoverCursor = null;
        this.engine.activeOverlay.constructionHoverPoint = null;
        this.engine.activeOverlay.constructionPreviewElements = null;
        this.engine.activeOverlay.snapIndicator = null;
        this.lastConstructHoverKey = '';
        this.engine.invalidateActive();
      }
    };

    const preventTouchDefault = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerCancel);
    element.addEventListener('lostpointercapture', onLostPointerCapture);
    element.addEventListener('pointerleave', onPointerLeave);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('dblclick', onDoubleClick);
    element.addEventListener('contextmenu', onContextMenu);
    element.addEventListener('touchstart', preventTouchDefault, { passive: false });
    element.addEventListener('touchmove', preventTouchDefault, { passive: false });
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWindowResize);
      window.addEventListener('blur', onWindowBlur);
    }

    return () => {
      this.cancelHoldTimer();
      this.cancelZoomAnimation();
      this.cancelRightInsetAnimation();
      this.pendingPenContacts.clear();
      this.cachedHostRect = null;
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onWindowResize);
        window.removeEventListener('blur', onWindowBlur);
      }
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerCancel);
      element.removeEventListener('lostpointercapture', onLostPointerCapture);
      element.removeEventListener('pointerleave', onPointerLeave);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('dblclick', onDoubleClick);
      element.removeEventListener('contextmenu', onContextMenu);
      element.removeEventListener('touchstart', preventTouchDefault);
      element.removeEventListener('touchmove', preventTouchDefault);
    };
  }

  public clearSelection(): void {
    if (this.selectedIds.size === 0) return;
    this.selectedIds.clear();
    this.engine.activeOverlay.selection = null;
    this.engine.invalidateActive();
    this.config.onSelectionChanged(this.selectedIds, null, false, null);
  }

  public selectAll(): number {
    const ids = this.engine.elements.filter((el) => !el.locked).map((el) => el.id);
    if (ids.length === 0) {
      this.clearSelection();
      return 0;
    }
    this.selectedIds = new Set(ids);
    this.syncSelectionUI();
    this.engine.invalidateActive();
    return ids.length;
  }

  public deleteSelection(): void {
    if (this.selectedIds.size === 0) return;
    const removed = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
    if (removed.length === 0) return;
    const deletedIds = new Set(removed.map((el) => el.id));
    const beforeUpdated: BoardElement[] = [];
    const afterUpdated: BoardElement[] = [];

    const next = this.engine.elements
      .filter((el) => !deletedIds.has(el.id))
      .map((el) => {
        if ((el.type !== 'geometry' && el.type !== 'latex') || !el.constraints || el.constraints.length === 0) {
          return el;
        }
        const filtered = cleanupConstraintsForDeletedIds(
          el.constraints,
          deletedIds,
          this.engine.elements
        );
        if (filtered === el.constraints) return el;
        if (
          filtered &&
          el.constraints.length === filtered.length &&
          filtered.every((item, idx) => item === el.constraints![idx])
        ) {
          return el;
        }
        const cleaned = {
          ...el,
          constraints: filtered,
        } as BoardElement;
        beforeUpdated.push(el);
        afterUpdated.push(cleaned);
        return cleaned;
      });

    if (afterUpdated.length > 0) {
      this.history.push({
        label: 'Xóa đối tượng đã chọn',
        deltas: [
          { type: 'remove', elements: removed },
          { type: 'update', before: beforeUpdated, after: afterUpdated },
        ],
      });
    } else {
      this.history.push({
        label: 'Xóa đối tượng đã chọn',
        deltas: [{ type: 'remove', elements: removed }],
      });
    }
    this.selectedIds.clear();
    this.engine.activeOverlay.selection = null;
    this.engine.setElements(next);
    this.invalidateAfterChange(next);
  }

  private invalidateAfterChange(next: BoardElement[]): void {
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
    this.config.onSelectionChanged(this.selectedIds, null, false, null);
  }

  public duplicateSelection(): void {
    if (this.selectedIds.size === 0) return;
    const selected = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
    if (selected.length === 0) return;
    const maxZ = this.engine.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
    const offset =
      selected.some((e) => e.type === 'function-graph') &&
      this.engine.background.gridType === 'square'
        ? Math.max(12, this.engine.background.gridSpacing)
        : 28;
    const clones = cloneElementsForDuplicate(selected, maxZ, offset);
    const next = [...this.engine.elements, ...clones];
    this.history.push({
      label: 'Nhân bản đối tượng',
      deltas: [{ type: 'add', elements: clones }],
    });
    this.selectedIds = new Set(clones.map((c) => c.id));
    this.engine.setElements(next);
    this.syncSelectionUI();
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public recolorSelection(color: string): void {
    if (this.selectedIds.size === 0) return;
    const before = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
    const after = before.map((el) => recolorElement(el, color));
    const afterMap = new Map(after.map((e) => [e.id, e]));
    const next = this.engine.elements.map((el) => afterMap.get(el.id) ?? el);

    this.history.push({
      label: 'Đổi màu hàng loạt',
      deltas: [{ type: 'update', before, after }],
    });
    this.engine.setElements(next);
    this.config.onElementsChanged(next);
  }

  public toggleDashedSelection(): void {
    if (this.selectedIds.size === 0) return;
    const before = this.engine.elements.filter(
      (el) => this.selectedIds.has(el.id) && (el.type === 'geometry' || el.type === 'stroke')
    );
    if (before.length === 0) return;

    const hasSolid = before.some((el) =>
      el.type === 'stroke' ? !el.dashed : el.type === 'geometry' && el.edges.some((e) => !e.dashed)
    );
    const nextDashed = hasSolid;

    const after = before.map((el) => {
      if (el.type === 'stroke') {
        return { ...el, dashed: nextDashed };
      }
      if (el.type === 'geometry') {
        return {
          ...el,
          edges: el.edges.map((e) => ({
            ...e,
            dashed: nextDashed,
            dashPattern: nextDashed ? ('dashed' as const) : ('solid' as const),
          })),
        };
      }
      return el;
    });

    const afterMap = new Map(after.map((e) => [e.id, e]));
    const next = this.engine.elements.map((el) => afterMap.get(el.id) ?? el);
    this.history.push({
      label: nextDashed ? 'Chuyển nét đứt' : 'Chuyển nét liền',
      deltas: [{ type: 'update', before, after }],
    });
    this.engine.setElements(next);
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public toggleGroupSelection(): void {
    if (this.selectedIds.size < 2) return;
    const before = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
    const existingGroups = new Set(before.map((el) => el.groupId).filter(Boolean));
    const allSameGroup = existingGroups.size === 1 && before.every((el) => el.groupId);
    const newGroupId = allSameGroup ? undefined : generateId('grp');

    const after = before.map((el) => ({ ...el, groupId: newGroupId }));
    const afterMap = new Map(after.map((e) => [e.id, e]));
    const next = this.engine.elements.map((el) => afterMap.get(el.id) ?? el);

    this.history.push({
      label: allSameGroup ? 'Rã nhóm' : 'Gộp nhóm',
      deltas: [{ type: 'update', before, after }],
    });
    this.engine.setElements(next);
    this.config.onElementsChanged(next);
  }

  private getSelectedSolid3DElement(): GeometryElement | null {
    if (this.selectedIds.size !== 1) return null;
    return (
      this.engine.elements.find(
        (el): el is GeometryElement =>
          this.selectedIds.has(el.id) && el.type === 'geometry' && Boolean(el.solid3d)
      ) ?? null
    );
  }

  private isSolid3DDrawActive(tool: ToolType, isRightMouseSelect: boolean): boolean {
    if (isRightMouseSelect || tool === 'hand' || tool === 'eraser' || tool === 'laser') {
      return false;
    }
    const mode = this.config.getSolid3DDrawMode?.() ?? 'none';
    return mode !== 'none' && Boolean(this.getSelectedSolid3DElement());
  }

  private commitSolid3DUpdate(
    target: GeometryElement,
    updated: GeometryElement,
    historyLabel: string,
    toastMsg?: string
  ): void {
    const beforeSnapshot = this.engine.elements;
    const rawNext = beforeSnapshot.map((el) => (el.id === target.id ? updated : el));
    const next = recomputeDependentGeometryElements(rawNext);
    const beforeMap = new Map(beforeSnapshot.map((el) => [el.id, el]));
    const beforeList: BoardElement[] = [];
    const afterList: BoardElement[] = [];
    for (const cur of next) {
      const prev = beforeMap.get(cur.id);
      if (prev && prev !== cur) {
        beforeList.push(prev);
        afterList.push(cur);
      }
    }
    if (afterList.length > 0) {
      this.history.push({
        label: historyLabel,
        deltas: [{ type: 'update', before: beforeList, after: afterList }],
      });
    }
    this.engine.setElements(next);
    if (this.selectedIds.has(target.id)) {
      this.syncSelectionUI();
    }
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
    if (toastMsg) {
      this.config.onToast(toastMsg);
    }
  }

  public resetSolid3DDrawPending(): void {
    this.solid3dPendingVertexIds = [];
    this.engine.activeOverlay.constructionPoints = null;
    this.engine.activeOverlay.constructionHoverPoint = null;
    this.engine.activeOverlay.snapIndicator = null;
    if (this.engine.activeOverlay.previewGeometry?.id === '__solid3d_preview__') {
      this.engine.activeOverlay.previewGeometry = null;
    }
    this.engine.invalidateActive();
  }

  public undoLastSolid3DAttachment(): void {
    const target = this.getSelectedSolid3DElement();
    if (!target || !target.solid3d) return;
    const totalBefore =
      (target.solid3d.attachedPoints?.length ?? 0) +
      (target.solid3d.attachedEdges?.length ?? 0) +
      (target.solid3d.attachedFaces?.length ?? 0) +
      (target.solid3d.attachedLines?.length ?? 0);
    if (totalBefore === 0) return;
    const updated = removeLastSolid3DAttachment(target);
    this.solid3dPendingVertexIds = [];
    this.commitSolid3DUpdate(target, updated, 'Hoàn tác nét 3D', 'Đã hoàn tác nét 3D vừa vẽ');
  }

  public clearSelectedSolid3DAttachments(): void {
    const target = this.getSelectedSolid3DElement();
    if (!target || !target.solid3d) return;
    const totalBefore =
      (target.solid3d.attachedPoints?.length ?? 0) +
      (target.solid3d.attachedEdges?.length ?? 0) +
      (target.solid3d.attachedFaces?.length ?? 0) +
      (target.solid3d.attachedLines?.length ?? 0);
    if (totalBefore === 0) return;
    const updated = clearSolid3DAttachments(target);
    this.solid3dPendingVertexIds = [];
    this.commitSolid3DUpdate(target, updated, 'Xóa nét vẽ 3D', 'Đã xóa toàn bộ nét gắn lên khối 3D');
  }

  private shouldShowNewPointLabels(): boolean {
    return this.config.getShapeShowNewPointLabels
      ? this.config.getShapeShowNewPointLabels()
      : true;
  }

  private shouldPromptPointLabel(): boolean {
    return Boolean(this.config.getShapePromptPointLabel?.() && this.config.onRequestPointLabel);
  }

  private isPointCreationConstructionTool(toolId: ConstructionToolId): boolean {
    return (
      toolId === 'point' ||
      toolId === 'point-on-object' ||
      toolId === 'midpoint' ||
      toolId === 'intersection' ||
      toolId === 'centroid' ||
      toolId === 'circumcenter' ||
      toolId === 'incenter' ||
      toolId === 'orthocenter' ||
      toolId === 'reflect-center' ||
      toolId === 'reflect-axis' ||
      toolId === 'reflect-circle'
    );
  }

  private suggest2DPointLabel(toolId: ConstructionToolId): string {
    if (!this.shouldShowNewPointLabels()) return '';
    if (toolId === 'midpoint') return 'M';
    if (toolId === 'centroid') return 'G';
    if (toolId === 'orthocenter') return 'H';
    if (toolId === 'circumcenter') return 'O';
    if (toolId === 'incenter' || toolId === 'intersection') return 'I';
    const meta = this.config.getShapeAutoLabelPoints()
      ? collectExistingPointMeta(this.engine.elements)
      : undefined;
    const used = meta?.usedLabels ?? new Set<string>();
    for (let i = 0; i < 52; i++) {
      const ch = i < 26 ? String.fromCharCode(65 + i) : `${String.fromCharCode(65 + (i % 26))}'`;
      if (!used.has(ch)) return ch;
    }
    return 'P';
  }

  private resolveHitToSolid3DVertex(
    solid: GeometryElement,
    hit: Solid3DTargetHit,
    color: string,
    explicitLabel?: string
  ): { nextSolid: GeometryElement; vertexId: string; label: string; created: boolean } {
    if (hit.kind === 'vertex') {
      return { nextSolid: solid, vertexId: hit.vertexId, label: hit.label, created: false };
    }
    const label =
      explicitLabel !== undefined
        ? explicitLabel.trim() || undefined
        : this.shouldShowNewPointLabels()
          ? nextAvailableSolid3DLabel(solid)
          : undefined;
    const id = generateId('p3d');
    const ptDef: Solid3DPointDef =
      hit.kind === 'intersection'
        ? {
            id,
            ...(label ? { label } : {}),
            kind: 'line-line',
            a: hit.aId,
            b: hit.bId,
            c: hit.cId,
            d: hit.dId,
            color,
          }
        : {
            id,
            ...(label ? { label } : {}),
            kind: 'edge-ratio',
            a: hit.fromId,
            b: hit.toId,
            t: hit.t,
            color,
          };
    return {
      nextSolid: attachPointToSolid3D(solid, ptDef),
      vertexId: id,
      label: label ?? '',
      created: true,
    };
  }

  private tryAttachConstructionToSolid3D(
    toolId:
      | 'point'
      | 'point-on-object'
      | 'attach-detach-point'
      | 'midpoint'
      | 'segment-2pt'
      | 'centroid'
      | 'polygon-free'
      | 'cross-section-3pt'
      | 'median'
      | 'parallel-line'
      | 'perp-line'
      | 'perp-segment'
      | 'altitude'
      | 'angle-bisector'
      | 'angle-bisector-segment'
      | 'proj-ortho'
      | 'projection'
      | 'intersection'
      | 'intersect-line-plane',
    points: Point[],
    customPointLabel?: string
  ): boolean {
    if (points.length === 0) return false;
    const isSinglePointTool =
      toolId === 'point' || toolId === 'point-on-object' || toolId === 'attach-detach-point';
    const tol = (isSinglePointTool ? 22 : 14) / this.engine.camera.zoom;
    const color = this.config.getPenColor();
    const dashMode: Solid3DEdgeDashMode =
      this.config.getDashedMode() || this.config.isAltDashed()
        ? 'dashed'
        : this.config.getShapeAutoHiddenDashed()
          ? 'auto'
          : 'solid';

    for (let i = this.engine.elements.length - 1; i >= 0; i--) {
      const candidate = this.engine.elements[i];
      if (candidate.type !== 'geometry' || !candidate.solid3d) continue;

      // Every point must land on a vertex or edge/line of this solid
      const firstHits = points.map((p) => hitTestSolid3DTarget(candidate, p, tol));
      if (firstHits.some((h) => h === null)) continue;

      if (isSinglePointTool && points.length === 1 && firstHits[0]?.kind === 'vertex') {
        this.config.onToast(`Đỉnh ${firstHits[0].label} đã có sẵn trên khối 3D`);
        return true;
      }

      if (
        customPointLabel === undefined &&
        this.shouldPromptPointLabel() &&
        (isSinglePointTool ||
          toolId === 'midpoint' ||
          toolId === 'centroid' ||
          toolId === 'median' ||
          toolId === 'intersection' ||
          toolId === 'intersect-line-plane')
      ) {
        this.config.onRequestPointLabel!({
          title: getConstructionToolMeta(toolId).label,
          defaultLabel: this.shouldShowNewPointLabels() ? nextAvailableSolid3DLabel(candidate) : '',
          onConfirm: (lbl) => this.finalizeConstruction(toolId, points, undefined, lbl),
        });
        return true;
      }

      let working = candidate;
      const resolvedIds: string[] = [];
      for (const pt of points) {
        const hit = hitTestSolid3DTarget(working, pt, tol);
        if (!hit) {
          working = candidate;
          resolvedIds.length = 0;
          break;
        }
        const resolved = this.resolveHitToSolid3DVertex(
          working,
          hit,
          color,
          isSinglePointTool ? customPointLabel : undefined
        );
        working = resolved.nextSolid;
        resolvedIds.push(resolved.vertexId);
      }

      if (resolvedIds.length !== points.length) continue;

      if (isSinglePointTool) {
        const addedLabel = working.vertices.find((v) => v.id === resolvedIds[0])?.label ?? '';
        this.commitSolid3DUpdate(
          candidate,
          working,
          'Gắn điểm lên khối 3D',
          addedLabel
            ? `Đã gắn điểm ${addedLabel} lên khối 3D (tự xoay theo hình)`
            : 'Đã gắn điểm lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (toolId === 'midpoint' && resolvedIds.length === 2) {
        if (resolvedIds[0] === resolvedIds[1]) continue;
        const label =
          customPointLabel !== undefined
            ? customPointLabel.trim() || undefined
            : this.shouldShowNewPointLabels()
              ? nextAvailableSolid3DLabel(working)
              : undefined;
        const withMid = attachPointToSolid3D(working, {
          id: generateId('p3d'),
          ...(label ? { label } : {}),
          kind: 'edge-ratio',
          a: resolvedIds[0],
          b: resolvedIds[1],
          t: 0.5,
          color,
        });
        this.commitSolid3DUpdate(
          candidate,
          withMid,
          'Gắn trung điểm lên khối 3D',
          label
            ? `Đã gắn trung điểm ${label} lên khối 3D (tự xoay theo hình)`
            : 'Đã gắn trung điểm lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (toolId === 'segment-2pt' && resolvedIds.length === 2) {
        if (resolvedIds[0] === resolvedIds[1]) continue;
        const withEdge = attachEdgeToSolid3D(working, {
          id: generateId('e3d'),
          from: resolvedIds[0],
          to: resolvedIds[1],
          color,
          dashMode,
        });
        this.commitSolid3DUpdate(
          candidate,
          withEdge,
          'Nối đoạn lên khối 3D',
          'Đã nối đoạn lên khối 3D (tự xoay & cập nhật nét khuất)'
        );
        return true;
      }

      if (toolId === 'centroid' && resolvedIds.length === 3) {
        const unique = Array.from(new Set(resolvedIds));
        if (unique.length !== 3) continue;
        const label =
          customPointLabel !== undefined
            ? customPointLabel.trim() || undefined
            : this.shouldShowNewPointLabels()
              ? nextAvailableSolid3DLabel(working)
              : undefined;
        const withCentroid = attachPointToSolid3D(working, {
          id: generateId('p3d'),
          ...(label ? { label } : {}),
          kind: 'centroid',
          vertexIds: [unique[0], unique[1], unique[2]],
          color,
        });
        this.commitSolid3DUpdate(
          candidate,
          withCentroid,
          'Gắn trọng tâm lên khối 3D',
          label
            ? `Đã gắn trọng tâm ${label} lên khối 3D (tự xoay theo hình)`
            : 'Đã gắn trọng tâm lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if ((toolId === 'polygon-free' || toolId === 'cross-section-3pt') && resolvedIds.length >= 3) {
        const unique = Array.from(new Set(resolvedIds));
        if (unique.length < 3) continue;
        const withFace = attachFaceToSolid3D(
          working,
          { id: generateId('f3d'), vertexIds: unique, fillColor: color },
          color,
          dashMode
        );
        this.commitSolid3DUpdate(
          candidate,
          withFace,
          'Gắn thiết diện lên khối 3D',
          'Đã gắn thiết diện lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (toolId === 'median' && resolvedIds.length === 3) {
        if (resolvedIds[1] === resolvedIds[2]) continue;
        const label =
          customPointLabel !== undefined
            ? customPointLabel.trim() || undefined
            : this.shouldShowNewPointLabels()
              ? nextAvailableSolid3DLabel(working)
              : undefined;
        const midId = generateId('p3d');
        const withMid = attachPointToSolid3D(working, {
          id: midId,
          ...(label ? { label } : {}),
          kind: 'edge-ratio',
          a: resolvedIds[1],
          b: resolvedIds[2],
          t: 0.5,
          color,
        });
        const withMed = attachEdgeToSolid3D(withMid, {
          id: generateId('e3d'),
          from: resolvedIds[0],
          to: midId,
          color,
          dashMode,
        });
        this.commitSolid3DUpdate(
          candidate,
          withMed,
          'Gắn trung tuyến lên khối 3D',
          'Đã gắn trung tuyến lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (toolId === 'intersection' && resolvedIds.length === 4) {
        if (resolvedIds[0] === resolvedIds[1] || resolvedIds[2] === resolvedIds[3]) continue;
        const label =
          customPointLabel !== undefined
            ? customPointLabel.trim() || undefined
            : this.shouldShowNewPointLabels()
              ? nextAvailableSolid3DLabel(working)
              : undefined;
        const withInter = attachPointToSolid3D(working, {
          id: generateId('p3d'),
          ...(label ? { label } : {}),
          kind: 'line-line',
          a: resolvedIds[0],
          b: resolvedIds[1],
          c: resolvedIds[2],
          d: resolvedIds[3],
          color,
        });
        this.commitSolid3DUpdate(
          candidate,
          withInter,
          'Gắn giao điểm 3D',
          label ? `Đã gắn giao điểm ${label} lên khối 3D` : 'Đã gắn giao điểm lên khối 3D'
        );
        return true;
      }

      if (toolId === 'intersect-line-plane' && resolvedIds.length === 5) {
        if (resolvedIds[0] === resolvedIds[1]) continue;
        const label =
          customPointLabel !== undefined
            ? customPointLabel.trim() || undefined
            : this.shouldShowNewPointLabels()
              ? nextAvailableSolid3DLabel(working)
              : undefined;
        const interId = generateId('p3d');
        const withInter = attachPointToSolid3D(working, {
          id: interId,
          ...(label ? { label } : {}),
          kind: 'line-plane',
          p: resolvedIds[0],
          q: resolvedIds[1],
          a: resolvedIds[2],
          b: resolvedIds[3],
          c: resolvedIds[4],
          color,
        });
        const withRay = attachEdgeToSolid3D(withInter, {
          id: generateId('e3d'),
          from: resolvedIds[0],
          to: interId,
          color,
          dashMode: 'dashed',
        });
        this.commitSolid3DUpdate(
          candidate,
          withRay,
          'Gắn giao điểm đường & mặt 3D',
          label
            ? `Đã gắn giao điểm đường và mặt (${label}) lên khối 3D`
            : 'Đã gắn giao điểm đường và mặt lên khối 3D'
        );
        return true;
      }

      if (toolId === 'parallel-line' && resolvedIds.length === 3) {
        if (resolvedIds[1] === resolvedIds[2]) continue;
        const withParallel = attachLineToSolid3D(working, {
          id: generateId('l3d'),
          kind: 'parallel',
          throughId: resolvedIds[0],
          lineA: resolvedIds[1],
          lineB: resolvedIds[2],
          color,
          dashMode,
        });
        this.commitSolid3DUpdate(
          candidate,
          withParallel,
          'Gắn đường song song 3D',
          'Đã gắn đường song song lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (
        (toolId === 'perp-line' ||
          toolId === 'perp-segment' ||
          toolId === 'altitude' ||
          toolId === 'proj-ortho' ||
          toolId === 'projection') &&
        resolvedIds.length === 3
      ) {
        if (resolvedIds[1] === resolvedIds[2]) continue;
        const isProjection = toolId === 'proj-ortho' || toolId === 'projection';
        const withPerp = attachLineToSolid3D(working, {
          id: generateId('l3d'),
          kind: 'perp',
          throughId: resolvedIds[0],
          lineA: resolvedIds[1],
          lineB: resolvedIds[2],
          extend: toolId === 'perp-line',
          color,
          dashMode: isProjection ? 'dashed' : dashMode,
        });
        this.commitSolid3DUpdate(
          candidate,
          withPerp,
          toolId === 'perp-segment' ? 'Gắn đoạn vuông góc 3D' : 'Gắn đường vuông góc 3D',
          toolId === 'perp-segment'
            ? 'Đã gắn đoạn vuông góc lên khối 3D (tự xoay theo hình)'
            : 'Đã gắn đường vuông góc lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }

      if (
        (toolId === 'angle-bisector' || toolId === 'angle-bisector-segment') &&
        resolvedIds.length === 3
      ) {
        if (resolvedIds[0] === resolvedIds[1] || resolvedIds[1] === resolvedIds[2] || resolvedIds[0] === resolvedIds[2]) {
          continue;
        }
        const withBisector = attachLineToSolid3D(working, {
          id: generateId('l3d'),
          kind: 'bisector',
          throughId: resolvedIds[1],
          lineA: resolvedIds[0],
          lineB: resolvedIds[2],
          extend: toolId === 'angle-bisector',
          color,
          dashMode,
        });
        this.commitSolid3DUpdate(
          candidate,
          withBisector,
          toolId === 'angle-bisector-segment' ? 'Gắn đoạn phân giác 3D' : 'Gắn đường phân giác 3D',
          toolId === 'angle-bisector-segment'
            ? 'Đã gắn đoạn phân giác lên khối 3D (tự xoay theo hình)'
            : 'Đã gắn đường phân giác lên khối 3D (tự xoay theo hình)'
        );
        return true;
      }
    }
    return false;
  }

  private attach2DConstraintsToNewElements(
    toolId: ConstructionToolId,
    points: Point[],
    newElements: BoardElement[],
    existingElements: BoardElement[],
    paramValue?: string
  ): BoardElement[] {
    const tol = Math.max(10, 12 / this.engine.camera.zoom);
    const edgeRadius = Math.max(10, 14 / this.engine.camera.zoom);
    const interTol = Math.max(8, 12 / this.engine.camera.zoom);

    const bindVertexConstraint = (
      pt: Point,
      vertexId: string,
      searchEdgeRadius: number
    ): GeoConstraint | null => {
      const interMatch = find2DEdgeIntersectionMatch(pt, existingElements, interTol);
      if (interMatch) {
        return {
          kind: 'line-line-intersection',
          vertexId,
          refs: interMatch.refs,
        };
      }
      const lineArcMatch = find2DLineArcIntersectionMatch(pt, existingElements, interTol);
      if (lineArcMatch) {
        return {
          kind: 'line-arc-intersection',
          vertexId,
          lineA: lineArcMatch.lineA,
          lineB: lineArcMatch.lineB,
          arcElementId: lineArcMatch.arcElementId,
          arcIndex: lineArcMatch.arcIndex,
          branch: lineArcMatch.branch,
        };
      }
      const vMatch = find2DVertexMatch(pt, existingElements, tol);
      if (vMatch) {
        return {
          kind: 'follow-vertex',
          vertexId,
          targetElementId: vMatch.elementId,
          targetVertexId: vMatch.vertexId,
        };
      }
      const anchor = findNearest2DEdgeAnchor(pt, existingElements, searchEdgeRadius);
      if (anchor) {
        return {
          kind: 'point-on-edge',
          vertexId,
          targetElementId: anchor.targetElementId,
          fromId: anchor.fromId,
          toId: anchor.toId,
          t: anchor.t,
        };
      }
      const arcAnchor = findNearest2DArcAnchor(pt, existingElements, searchEdgeRadius);
      if (arcAnchor) {
        return {
          kind: 'point-on-arc',
          vertexId,
          targetElementId: arcAnchor.targetElementId,
          arcIndex: arcAnchor.arcIndex,
          theta: arcAnchor.theta,
        };
      }
      return null;
    };

    const resolvePair = (p1: Point, p2: Point) => {
      const m1 = find2DVertexMatch(p1, existingElements, tol);
      const m2 = find2DVertexMatch(p2, existingElements, tol);
      if (m1 && m2) {
        return [
          { elementId: m1.elementId, vertexId: m1.vertexId },
          { elementId: m2.elementId, vertexId: m2.vertexId },
        ] as const;
      }
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const a = findNearest2DEdgeAnchor(mid, existingElements, 18 / this.engine.camera.zoom);
      if (a) {
        return [
          { elementId: a.targetElementId, vertexId: a.fromId },
          { elementId: a.targetElementId, vertexId: a.toId },
        ] as const;
      }
      return null;
    };

    const resolveLineInputRefs = (p1: Point, p2: Point) => {
      const pair = resolvePair(p1, p2);
      if (pair) {
        return [
          { kind: 'vertex' as const, elementId: pair[0].elementId, vertexId: pair[0].vertexId },
          { kind: 'vertex' as const, elementId: pair[1].elementId, vertexId: pair[1].vertexId },
        ] as const;
      }
      const r1 = buildGeoPointRef(p1, existingElements, tol, edgeRadius);
      const r2 = buildGeoPointRef(p2, existingElements, tol, edgeRadius);
      return r1.kind !== 'fixed' && r2.kind !== 'fixed' ? ([r1, r2] as const) : null;
    };

    const buildReconstructConstraint = (outputIndex: number): GeoConstraint | null => {
      if (points.length === 0) return null;
      const inputRefs = points.map((p) => buildGeoPointRef(p, existingElements, tol, edgeRadius));
      if (!inputRefs.some((r) => r.kind !== 'fixed')) return null;
      return {
        kind: 'reconstruct',
        toolId,
        ...(paramValue !== undefined ? { paramValue } : {}),
        inputRefs,
        lastInputs: points.map((p) => ({ x: p.x, y: p.y })),
        ...(newElements.length > 1 ? { outputIndex } : {}),
      };
    };

    return newElements.map((el, outputIndex) => {
      if (el.type === 'latex') {
        const rc = buildReconstructConstraint(outputIndex);
        return rc ? { ...el, constraints: [rc] } : el;
      }
      if (el.type !== 'geometry') return el;
      const constraints: GeoConstraint[] = [];

      if (
        (toolId === 'point' ||
          toolId === 'point-on-object' ||
          toolId === 'attach-detach-point') &&
        points.length === 1 &&
        el.vertices.length === 1
      ) {
        const ptInterTol = toolId === 'point' ? interTol : Math.max(14, interTol);
        const curveSearchRadius = toolId === 'point' ? edgeRadius : Math.max(42, edgeRadius);
        const interMatch = find2DEdgeIntersectionMatch(points[0], existingElements, ptInterTol);
        if (interMatch) {
          constraints.push({
            kind: 'line-line-intersection',
            vertexId: el.vertices[0].id,
            refs: interMatch.refs,
          });
        } else {
          const lineArcMatch = find2DLineArcIntersectionMatch(
            points[0],
            existingElements,
            ptInterTol
          );
          if (lineArcMatch) {
            constraints.push({
              kind: 'line-arc-intersection',
              vertexId: el.vertices[0].id,
              lineA: lineArcMatch.lineA,
              lineB: lineArcMatch.lineB,
              arcElementId: lineArcMatch.arcElementId,
              arcIndex: lineArcMatch.arcIndex,
              branch: lineArcMatch.branch,
            });
          } else {
            const anchor = findNearest2DEdgeAnchor(
              points[0],
              existingElements,
              curveSearchRadius
            );
            if (anchor && anchor.t > 0.01 && anchor.t < 0.99) {
              constraints.push({
                kind: 'point-on-edge',
                vertexId: el.vertices[0].id,
                targetElementId: anchor.targetElementId,
                fromId: anchor.fromId,
                toId: anchor.toId,
                t: anchor.t,
              });
            } else {
              const vMatch = find2DVertexMatch(points[0], existingElements, tol);
              if (vMatch) {
                constraints.push({
                  kind: 'follow-vertex',
                  vertexId: el.vertices[0].id,
                  targetElementId: vMatch.elementId,
                  targetVertexId: vMatch.vertexId,
                });
              } else if (anchor) {
                constraints.push({
                  kind: 'point-on-edge',
                  vertexId: el.vertices[0].id,
                  targetElementId: anchor.targetElementId,
                  fromId: anchor.fromId,
                  toId: anchor.toId,
                  t: anchor.t,
                });
              } else {
                const arcAnchor = findNearest2DArcAnchor(
                  points[0],
                  existingElements,
                  curveSearchRadius
                );
                if (arcAnchor) {
                  constraints.push({
                    kind: 'point-on-arc',
                    vertexId: el.vertices[0].id,
                    targetElementId: arcAnchor.targetElementId,
                    arcIndex: arcAnchor.arcIndex,
                    theta: arcAnchor.theta,
                  });
                }
              }
            }
          }
        }
      } else if (
        (toolId === 'segment-2pt' ||
          toolId === 'line-2pt' ||
          toolId === 'ray-2pt' ||
          toolId === 'vector-2pt' ||
          toolId === 'polygon-free' ||
          toolId === 'cross-section-3pt') &&
        points.length >= 2 &&
        el.vertices.length >= points.length
      ) {
        for (let idx = 0; idx < points.length; idx++) {
          const v = el.vertices[idx];
          if (!v) continue;
          const c = bindVertexConstraint(points[idx], v.id, edgeRadius);
          if (c) constraints.push(c);
        }
      } else if (toolId === 'circle-center-radius' && points.length === 1 && el.vertices.length >= 1) {
        const c = bindVertexConstraint(points[0], 'c0', edgeRadius);
        if (c) constraints.push(c);
      } else if (toolId === 'midpoint' && points.length === 2 && el.vertices.length === 1) {
        const mA = find2DVertexMatch(points[0], existingElements, tol);
        const mB = find2DVertexMatch(points[1], existingElements, tol);
        if (mA && mB) {
          constraints.push({
            kind: 'midpoint',
            vertexId: el.vertices[0].id,
            a: { elementId: mA.elementId, vertexId: mA.vertexId },
            b: { elementId: mB.elementId, vertexId: mB.vertexId },
          });
        } else {
          const rc = buildReconstructConstraint(outputIndex);
          if (rc) constraints.push(rc);
        }
      } else if (toolId === 'intersection' && points.length === 4 && el.vertices.length === 1) {
        const pair1 = resolvePair(points[0], points[1]);
        const pair2 = resolvePair(points[2], points[3]);
        if (pair1 && pair2) {
          constraints.push({
            kind: 'line-line-intersection',
            vertexId: el.vertices[0].id,
            refs: [pair1[0], pair1[1], pair2[0], pair2[1]],
          });
        } else {
          const rc = buildReconstructConstraint(outputIndex);
          if (rc) constraints.push(rc);
        }
      } else if (
        (toolId === 'parallel-line' ||
          toolId === 'perp-line' ||
          toolId === 'perp-segment' ||
          toolId === 'altitude' ||
          toolId === 'proj-ortho' ||
          toolId === 'projection') &&
        points.length === 3
      ) {
        const linePair = resolvePair(points[1], points[2]);
        const throughMatch = find2DVertexMatch(points[0], existingElements, tol);
        const throughRef = throughMatch
          ? { kind: 'vertex' as const, elementId: throughMatch.elementId, vertexId: throughMatch.vertexId }
          : buildGeoPointRef(points[0], existingElements, tol, edgeRadius);
        if (linePair && (throughMatch || throughRef.kind === 'fixed')) {
          if (toolId === 'parallel-line') {
            constraints.push({
              kind: 'parallel-line',
              vStartId: 'v0',
              vThroughId: 'vp',
              vEndId: 'v1',
              ...(throughMatch
                ? { through: { elementId: throughMatch.elementId, vertexId: throughMatch.vertexId } }
                : {}),
              lineA: linePair[0],
              lineB: linePair[1],
            });
          } else {
            const rm = el.vertices.filter((v) => v.id.startsWith('rm')).map((v) => v.id);
            constraints.push({
              kind: 'perp-line',
              vPId: 'p0',
              vHId: 'h0',
              ...(toolId === 'perp-line' ? { vEndId: 'h1' } : {}),
              extend: toolId === 'perp-line',
              ...(rm.length === 3 ? { markIds: [rm[0], rm[1], rm[2]] } : {}),
              ...(throughMatch
                ? { through: { elementId: throughMatch.elementId, vertexId: throughMatch.vertexId } }
                : {}),
              fallbackP: { ...points[0] },
              lineA: linePair[0],
              lineB: linePair[1],
            });
          }
        } else {
          const lineRefs = resolveLineInputRefs(points[1], points[2]);
          if (lineRefs && throughRef.kind !== 'fixed') {
            constraints.push({
              kind: 'reconstruct',
              toolId,
              ...(paramValue !== undefined ? { paramValue } : {}),
              inputRefs: [throughRef, lineRefs[0], lineRefs[1]],
              lastInputs: points.map((p) => ({ x: p.x, y: p.y })),
            });
          } else {
            const rc = buildReconstructConstraint(outputIndex);
            if (rc) constraints.push(rc);
          }
        }
      } else if (
        (toolId === 'angle-bisector' || toolId === 'angle-bisector-segment' || toolId === 'median') &&
        points.length === 3
      ) {
        const mB = find2DVertexMatch(points[1], existingElements, tol);
        const resolveRayPoint = (
          p: Point,
          pivot?: { elementId: ElementId; vertexId: string } | null
        ) => {
          const direct = find2DVertexMatch(p, existingElements, tol);
          if (direct) return { elementId: direct.elementId, vertexId: direct.vertexId };
          const anchor = findNearest2DEdgeAnchor(p, existingElements, edgeRadius);
          if (anchor) {
            if (pivot && anchor.targetElementId === pivot.elementId) {
              const otherId = anchor.fromId !== pivot.vertexId ? anchor.fromId : anchor.toId;
              return { elementId: anchor.targetElementId, vertexId: otherId };
            }
            return {
              elementId: anchor.targetElementId,
              vertexId: anchor.t < 0.5 ? anchor.fromId : anchor.toId,
            };
          }
          return null;
        };
        const dA = find2DVertexMatch(points[0], existingElements, tol);
        const dC = find2DVertexMatch(points[2], existingElements, tol);
        const isDirectEdgeMid =
          toolId === 'median' &&
          (((findNearest2DEdgeAnchor(points[0], existingElements, edgeRadius)?.t ?? 0) > 0.01 &&
            !dA) ||
            ((findNearest2DEdgeAnchor(points[2], existingElements, edgeRadius)?.t ?? 0) > 0.01 &&
              !dC));
        const refA = resolveRayPoint(points[0], mB);
        const refB = mB
          ? { elementId: mB.elementId, vertexId: mB.vertexId }
          : resolveRayPoint(points[1], null);
        const refC = resolveRayPoint(points[2], mB);
        if (!isDirectEdgeMid && refA && refB && refC && mB && dA && dC) {
          if (toolId === 'angle-bisector' || toolId === 'angle-bisector-segment') {
            constraints.push({
              kind: 'angle-bisector',
              vVertexId: 'b',
              vTipId: 't',
              ...(toolId === 'angle-bisector-segment' ? { segmentOnly: true } : {}),
              a: refA,
              b: refB,
              c: refC,
            });
          } else {
            constraints.push({
              kind: 'median',
              vAId: 'a',
              vMId: 'm',
              a: refA,
              b: refB,
              c: refC,
            });
          }
        } else {
          const rc = buildReconstructConstraint(outputIndex);
          if (rc) constraints.push(rc);
        }
      } else if (toolId === 'perp-bisector' && points.length === 2) {
        const mA = find2DVertexMatch(points[0], existingElements, tol);
        const mB = find2DVertexMatch(points[1], existingElements, tol);
        if (mA && mB) {
          const rm = el.vertices.filter((v) => v.id.startsWith('rm')).map((v) => v.id);
          constraints.push({
            kind: 'perp-bisector',
            vTopId: 't',
            vMidId: 'm',
            vBotId: 'bt',
            ...(rm.length === 3 ? { markIds: [rm[0], rm[1], rm[2]] } : {}),
            a: { elementId: mA.elementId, vertexId: mA.vertexId },
            b: { elementId: mB.elementId, vertexId: mB.vertexId },
          });
        } else {
          const rc = buildReconstructConstraint(outputIndex);
          if (rc) constraints.push(rc);
        }
      } else {
        const rc = buildReconstructConstraint(outputIndex);
        if (rc) constraints.push(rc);
      }

      return constraints.length > 0 ? { ...el, constraints } : el;
    });
  }

  private advanceSolid3DDrawStep(
    latestSolid: GeometryElement,
    hitPoint: Point,
    vertexId: string,
    vertexLabel: string,
    mode: Exclude<Solid3DDrawMode, 'none' | 'point'>,
    color: string,
    dashMode: Solid3DEdgeDashMode
  ): void {
    const labelHint = vertexLabel || 'điểm';
    if (mode === 'edge') {
      if (this.solid3dPendingVertexIds.length === 0) {
        this.solid3dPendingVertexIds = [vertexId];
        this.engine.activeOverlay.constructionPoints = [hitPoint];
        this.engine.invalidateActive();
        this.config.onConstructionHint(
          `Nối đoạn 3D: đã chọn ${labelHint} — chạm đỉnh/cạnh thứ 2`
        );
      } else {
        const firstId = this.solid3dPendingVertexIds[0];
        if (firstId === vertexId) {
          this.config.onConstructionHint('Hãy chọn điểm thứ 2 khác điểm vừa chọn');
          return;
        }
        const withEdge = attachEdgeToSolid3D(latestSolid, {
          id: generateId('e3d'),
          from: firstId,
          to: vertexId,
          color,
          dashMode,
        });
        this.resetSolid3DDrawPending();
        this.commitSolid3DUpdate(
          latestSolid,
          withEdge,
          'Nối đoạn 3D',
          'Đã nối đoạn lên khối 3D (tự xoay & nét khuất)'
        );
        this.config.onConstructionHint('Nối đoạn 3D: chạm điểm thứ 1 tiếp theo hoặc nhấn Xong');
      }
      return;
    }

    if (mode === 'centroid') {
      if (this.solid3dPendingVertexIds.includes(vertexId)) {
        this.config.onConstructionHint('Đỉnh này đã chọn — chạm đỉnh khác cho tam giác');
        return;
      }
      const nextPending = [...this.solid3dPendingVertexIds, vertexId];
      if (nextPending.length >= 3) {
        const commitCentroid = (explicitLabel?: string) => {
          const cur = this.getSelectedSolid3DElement() ?? latestSolid;
          const label =
            explicitLabel !== undefined
              ? explicitLabel.trim() || undefined
              : this.shouldShowNewPointLabels()
                ? nextAvailableSolid3DLabel(cur)
                : undefined;
          const withCentroid = attachPointToSolid3D(cur, {
            id: generateId('p3d'),
            ...(label ? { label } : {}),
            kind: 'centroid',
            vertexIds: [nextPending[0], nextPending[1], nextPending[2]],
            color,
          });
          this.resetSolid3DDrawPending();
          this.commitSolid3DUpdate(
            cur,
            withCentroid,
            'Gắn trọng tâm 3D',
            label ? `Đã gắn trọng tâm ${label} lên khối 3D` : 'Đã gắn trọng tâm lên khối 3D'
          );
          this.config.onConstructionHint('Trọng tâm 3D: chọn 3 đỉnh mới hoặc nhấn Xong');
        };
        if (this.shouldPromptPointLabel()) {
          this.config.onRequestPointLabel!({
            title: 'Đặt tên trọng tâm 3D',
            defaultLabel: this.shouldShowNewPointLabels() ? nextAvailableSolid3DLabel(latestSolid) : '',
            onConfirm: (lbl) => commitCentroid(lbl),
          });
          return;
        }
        commitCentroid();
      } else {
        this.solid3dPendingVertexIds = nextPending;
        this.engine.activeOverlay.constructionPoints = nextPending
          .map((id) => latestSolid.vertices.find((v) => v.id === id))
          .filter((v): v is NonNullable<typeof v> => Boolean(v))
          .map((v) => ({ x: v.x, y: v.y }));
        this.engine.invalidateActive();
        this.config.onConstructionHint(
          `Trọng tâm 3D: đã chọn ${nextPending.length}/3 đỉnh — chạm đỉnh tiếp theo`
        );
      }
      return;
    }

    if (mode === 'face') {
      if (this.solid3dPendingVertexIds.length >= 3 && vertexId === this.solid3dPendingVertexIds[0]) {
        const withFace = attachFaceToSolid3D(
          latestSolid,
          {
            id: generateId('f3d'),
            vertexIds: [...this.solid3dPendingVertexIds],
            fillColor: color,
          },
          color,
          dashMode
        );
        this.resetSolid3DDrawPending();
        this.commitSolid3DUpdate(
          latestSolid,
          withFace,
          'Gắn thiết diện 3D',
          'Đã tô thiết diện & nối các cạnh lên khối 3D'
        );
        this.config.onConstructionHint('Thiết diện 3D: chọn các đỉnh mới hoặc nhấn Xong');
        return;
      }
      if (this.solid3dPendingVertexIds.includes(vertexId)) {
        this.config.onConstructionHint(
          'Đỉnh này đã chọn — chạm đỉnh mới hoặc chạm lại đỉnh đầu để khép kín'
        );
        return;
      }
      const nextPending = [...this.solid3dPendingVertexIds, vertexId];
      this.solid3dPendingVertexIds = nextPending;
      this.engine.activeOverlay.constructionPoints = nextPending
        .map((id) => latestSolid.vertices.find((v) => v.id === id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v))
        .map((v) => ({ x: v.x, y: v.y }));
      this.engine.invalidateActive();
      this.config.onConstructionHint(
        nextPending.length >= 3
          ? `Thiết diện 3D: đã chọn ${nextPending.length} đỉnh — chạm lại đỉnh đầu để khép kín`
          : `Thiết diện 3D: đã chọn ${nextPending.length} đỉnh — chạm đỉnh/cạnh tiếp theo`
      );
    }
  }

  private handleSolid3DDrawDown(solid: GeometryElement, worldPt: Point): void {
    const mode = this.config.getSolid3DDrawMode?.() ?? 'none';
    if (mode === 'none' || !solid.solid3d) return;
    const color = this.config.getSolid3DDrawColor?.() ?? '#dc2626';
    const dashMode = this.config.getSolid3DDrawDash?.() ?? 'auto';
    const tol = 18 / this.engine.camera.zoom;
    const hit = hitTestSolid3DTarget(solid, worldPt, tol);
    if (!hit) {
      this.config.onConstructionHint('Hãy chạm vào đỉnh hoặc cạnh của khối 3D');
      return;
    }

    if (mode === 'point') {
      if (hit.kind === 'vertex') {
        this.config.onConstructionHint(
          `Đỉnh ${hit.label} đã có trên khối 3D — chạm lên cạnh để lấy trung điểm/tỉ lệ`
        );
        return;
      }
      const commitPoint = (explicitLabel?: string) => {
        const cur = this.getSelectedSolid3DElement() ?? solid;
        const res = this.resolveHitToSolid3DVertex(cur, hit, color, explicitLabel);
        const detailLabel = hit.kind === 'intersection' ? 'Giao điểm 3D' : hit.snappedLabel;
        this.commitSolid3DUpdate(
          cur,
          res.nextSolid,
          'Gắn điểm lên khối 3D',
          res.label
            ? detailLabel
              ? `Đã gắn điểm ${res.label} (${detailLabel})`
              : `Đã gắn điểm ${res.label} lên cạnh 3D`
            : detailLabel
              ? `Đã gắn điểm (${detailLabel})`
              : 'Đã gắn điểm lên cạnh 3D'
        );
      };
      if (this.shouldPromptPointLabel()) {
        this.activeMode = 'none';
        this.config.onRequestPointLabel!({
          title: 'Đặt tên điểm 3D',
          defaultLabel: this.shouldShowNewPointLabels() ? nextAvailableSolid3DLabel(solid) : '',
          onConfirm: (lbl) => commitPoint(lbl),
        });
        return;
      }
      commitPoint();
      this.activeMode = 'none';
      return;
    }

    if ((hit.kind === 'edge' || hit.kind === 'intersection') && this.shouldPromptPointLabel()) {
      this.activeMode = 'none';
      this.config.onRequestPointLabel!({
        title: 'Đặt tên điểm trên cạnh 3D',
        defaultLabel: this.shouldShowNewPointLabels() ? nextAvailableSolid3DLabel(solid) : '',
        onConfirm: (lbl) => {
          const cur = this.getSelectedSolid3DElement() ?? solid;
          const resolved = this.resolveHitToSolid3DVertex(cur, hit, color, lbl);
          if (resolved.created) {
            this.commitSolid3DUpdate(cur, resolved.nextSolid, 'Gắn điểm lên khối 3D');
          }
          const latestSolid = this.getSelectedSolid3DElement() ?? resolved.nextSolid;
          this.advanceSolid3DDrawStep(
            latestSolid,
            hit.point,
            resolved.vertexId,
            resolved.label,
            mode,
            color,
            dashMode
          );
        },
      });
      return;
    }

    const resolved = this.resolveHitToSolid3DVertex(solid, hit, color);
    if (resolved.created) {
      this.commitSolid3DUpdate(solid, resolved.nextSolid, 'Gắn điểm lên khối 3D');
    }
    const latestSolid = this.getSelectedSolid3DElement() ?? resolved.nextSolid;
    this.advanceSolid3DDrawStep(
      latestSolid,
      hit.point,
      resolved.vertexId,
      resolved.label,
      mode,
      color,
      dashMode
    );
    this.activeMode = 'none';
  }

  public toggleSelectedSolid3DOption(
    option: 'swapLabels' | 'autoHiddenDashed' | 'showLabels' | 'resetAngle'
  ): void {
    if (this.selectedIds.size !== 1) return;
    const target = this.engine.elements.find(
      (el): el is GeometryElement =>
        this.selectedIds.has(el.id) && el.type === 'geometry' && Boolean(el.solid3d)
    );
    if (!target || !target.solid3d) return;
    const patch =
      option === 'swapLabels'
        ? { swapLabels: !target.solid3d.swapLabels }
        : option === 'autoHiddenDashed'
          ? { autoHiddenDashed: !target.solid3d.autoHiddenDashed }
          : option === 'showLabels'
            ? { showLabels: !target.solid3d.showLabels }
            : { yaw: -0.48, pitch: 0.34 };
    const beforeSnapshot = this.engine.elements;
    const updated = reprojectSolid3DElement(target, patch);
    const next = recomputeDependentGeometryElements(
      beforeSnapshot.map((el) => (el.id === target.id ? updated : el))
    );
    const beforeMap = new Map(beforeSnapshot.map((el) => [el.id, el]));
    const beforeList: BoardElement[] = [];
    const afterList: BoardElement[] = [];
    for (const cur of next) {
      const prev = beforeMap.get(cur.id);
      if (prev && prev !== cur) {
        beforeList.push(prev);
        afterList.push(cur);
      }
    }
    this.history.push({
      label: 'Cập nhật góc nhìn 3D',
      deltas: [{ type: 'update', before: beforeList, after: afterList }],
    });
    this.engine.setElements(next);
    this.syncSelectionUI();
    this.engine.invalidateActive();
    this.config.onElementsChanged(next);
  }

  public beginSolid3DRotation(): void {
    if (this.selectedIds.size !== 1) return;
    const target = this.engine.elements.find(
      (el): el is GeometryElement =>
        this.selectedIds.has(el.id) && el.type === 'geometry' && Boolean(el.solid3d)
    );
    if (!target) return;
    this.selectionBeforeTransform = [target];
    this.elementsBeforeTransformSnapshot = [...this.engine.elements];
  }

  public previewSolid3DRotation(deltaYaw: number, deltaPitch: number): void {
    const base = this.selectionBeforeTransform[0];
    if (!base || base.type !== 'geometry' || !base.solid3d) return;
    const updated = reprojectSolid3DElement(base, {
      yaw: base.solid3d.yaw + deltaYaw,
      pitch: Math.max(-1.35, Math.min(1.35, base.solid3d.pitch + deltaPitch)),
    });
    const baseSnapshot = this.elementsBeforeTransformSnapshot ?? this.engine.elements;
    const next = recomputeDependentGeometryElements(
      baseSnapshot.map((el) => (el.id === base.id ? updated : el))
    );
    this.engine.setElements(next);
    this.syncSelectionUI();
    this.engine.invalidateActive();
  }

  public commitSolid3DRotation(): void {
    const base = this.selectionBeforeTransform[0];
    const beforeSnapshot = this.elementsBeforeTransformSnapshot;
    this.selectionBeforeTransform = [];
    this.elementsBeforeTransformSnapshot = null;
    if (!base) return;
    const beforeList: BoardElement[] = [];
    const afterList: BoardElement[] = [];
    if (beforeSnapshot) {
      const beforeMap = new Map(beforeSnapshot.map((e) => [e.id, e]));
      for (const cur of this.engine.elements) {
        const prev = beforeMap.get(cur.id);
        if (prev && prev !== cur) {
          beforeList.push(prev);
          afterList.push(cur);
        }
      }
    } else {
      const after = this.engine.elements.find((el) => el.id === base.id);
      if (after && after !== base) {
        beforeList.push(base);
        afterList.push(after);
      }
    }
    if (afterList.length === 0) return;
    this.history.push({
      label: 'Xoay mô hình 3D',
      deltas: [{ type: 'update', before: beforeList, after: afterList }],
    });
    this.syncSelectionUI();
    this.engine.invalidateActive();
    this.config.onElementsChanged(this.engine.elements);
  }

  public syncSelectionUI(): void {
    const bbox = getSelectionBBox(this.engine.elements, this.selectedIds);
    if (!bbox) {
      this.engine.activeOverlay.selection = null;
      this.config.onSelectionChanged(this.selectedIds, null, false, null, null);
      return;
    }

    let geometryVertices = undefined;
    let canUngroup = false;
    let selectedImageInfo: { id: string; filterMode: ImageFilterMode } | null = null;
    let selectedSolid3DInfo: {
      id: string;
      modelId: string;
      yaw: number;
      pitch: number;
      autoHiddenDashed: boolean;
      showLabels: boolean;
      swapLabels: boolean;
      hasAttachments: boolean;
    } | null = null;
    if (this.selectedIds.size === 1) {
      const single = this.engine.elements.find((el) => this.selectedIds.has(el.id));
      if (single?.type === 'geometry') {
        geometryVertices = single.solid3d ? undefined : getEditableGeometryHandles(single);
        canUngroup = single.edges.length + (single.arcs?.length ?? 0) > 1;
        if (single.solid3d) {
          selectedSolid3DInfo = {
            id: single.id,
            modelId: single.solid3d.modelId,
            yaw: single.solid3d.yaw,
            pitch: single.solid3d.pitch,
            autoHiddenDashed: single.solid3d.autoHiddenDashed,
            showLabels: single.solid3d.showLabels,
            swapLabels: Boolean(single.solid3d.swapLabels),
            hasAttachments:
              (single.solid3d.attachedPoints?.length ?? 0) +
                (single.solid3d.attachedEdges?.length ?? 0) +
                (single.solid3d.attachedFaces?.length ?? 0) +
                (single.solid3d.attachedLines?.length ?? 0) >
              0,
          };
        }
      } else if (single?.type === 'image') {
        selectedImageInfo = { id: single.id, filterMode: single.filterMode };
      }
    } else if (this.selectedIds.size === 2) {
      const pair = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
      const imgInPair = pair.find((el) => el.type === 'image');
      const frameInPair = pair.find((el) => el.type === 'frame');
      if (imgInPair && frameInPair && imgInPair.type === 'image') {
        selectedImageInfo = { id: imgInPair.id, filterMode: imgInPair.filterMode };
      }
    }

    this.engine.activeOverlay.selection = {
      bbox,
      rotation: 0,
      selectedCount: this.selectedIds.size,
      geometryVertices,
    };
    const tl = this.engine.camera.worldToScreen(bbox.minX, bbox.minY);
    const br = this.engine.camera.worldToScreen(bbox.maxX, bbox.maxY);
    this.config.onSelectionChanged(
      this.selectedIds,
      {
        minX: tl.x,
        minY: tl.y,
        maxX: br.x,
        maxY: br.y,
      },
      canUngroup,
      selectedImageInfo,
      selectedSolid3DInfo
    );
  }

  private refreshHostRect(el: HTMLElement): { left: number; top: number } {
    const rect = el.getBoundingClientRect();
    const cached = { left: rect.left, top: rect.top };
    this.cachedHostRect = cached;
    return cached;
  }

  private getLocalScreenPoint(el: HTMLElement, e: PointerEvent | WheelEvent): Point {
    const rect = this.cachedHostRect ?? this.refreshHostRect(el);
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private collectPredictedPoints(
    host: HTMLElement,
    e: PointerEvent,
    entry: ActivePenStroke
  ): void {
    entry.predictedPoints.length = 0;
    if (entry.dashed) return;

    const lastReal = entry.rawPoints[entry.rawPoints.length - 1];
    if (!lastReal) return;

    const zoom = Math.max(0.25, this.engine.camera.zoom);
    let anchorX = lastReal.x;
    let anchorY = lastReal.y;

    const rawGap = Math.hypot(entry.lastRawPoint.x - anchorX, entry.lastRawPoint.y - anchorY);
    const rawGapScreen = rawGap * zoom;

    const n = entry.rawPoints.length;
    let prevStep = 0;
    let dirX = 0;
    let dirY = 0;
    if (n >= 2) {
      const pPrev = entry.rawPoints[n - 2];
      const sdx = lastReal.x - pPrev.x;
      const sdy = lastReal.y - pPrev.y;
      prevStep = Math.hypot(sdx, sdy);
      if (prevStep > 0.01) {
        dirX = sdx / prevStep;
        dirY = sdy / prevStep;
      }
    }

    // Always bridge the live tip straight to the latest hardware pointer sample (no gap behind cursor)
    if (rawGapScreen >= 0.35) {
      entry.predictedPoints.push({ ...entry.lastRawPoint });
      if (rawGap > 0.01) {
        dirX = (entry.lastRawPoint.x - anchorX) / rawGap;
        dirY = (entry.lastRawPoint.y - anchorY) / rawGap;
      }
      anchorX = entry.lastRawPoint.x;
      anchorY = entry.lastRawPoint.y;
    }

    const prevStepScreen = prevStep * zoom;
    if (prevStepScreen < 5.0 && rawGapScreen < 4.5) {
      return;
    }

    const predicted =
      typeof e.getPredictedEvents === 'function' ? e.getPredictedEvents() : [];
    const maxStepWorld = 48 / zoom;
    if (predicted.length > 0) {
      const limit = Math.min(2, predicted.length);
      for (let i = 0; i < limit; i++) {
        const pe = predicted[i];
        const ppt = this.getLocalScreenPoint(host, pe);
        const pw = this.clampA4(this.engine.camera.screenToWorld(ppt.x, ppt.y), entry.pad);
        const pdx = pw.x - anchorX;
        const pdy = pw.y - anchorY;
        const step = Math.hypot(pdx, pdy);
        if (step * zoom < 2.0 || step > maxStepWorld) break;
        if (dirX !== 0 || dirY !== 0) {
          const cos = (pdx * dirX + pdy * dirY) / step;
          if (cos < 0.65) break;
          dirX = pdx / step;
          dirY = pdy / step;
        }
        entry.predictedPoints.push({
          x: pw.x,
          y: pw.y,
          pressure: entry.lastRawPoint.pressure,
          t: pe.timeStamp,
        });
        anchorX = pw.x;
        anchorY = pw.y;
      }
      return;
    }

    // For mouse input without OS prediction, stop cleanly at the exact cursor tip without overshoot
    if (e.pointerType === 'mouse') {
      return;
    }

    // Lightweight tangent lookahead on fast collinear stylus movement when driver omits getPredictedEvents
    if (n >= 3) {
      const pPrev = entry.rawPoints[n - 2];
      const dx = anchorX - pPrev.x;
      const dy = anchorY - pPrev.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 4 && dist <= 40) {
        const prevPrev = entry.rawPoints[n - 3];
        const dx0 = pPrev.x - prevPrev.x;
        const dy0 = pPrev.y - prevPrev.y;
        const dist0 = Math.hypot(dx0, dy0);
        if (dist0 >= 2) {
          const cos = (dx0 * dx + dy0 * dy) / (dist0 * dist);
          if (cos > 0.85) {
            const ahead = Math.min(14 / Math.max(0.5, this.engine.camera.zoom), dist * 0.45);
            const proj = this.clampA4(
              { x: anchorX + (dx / dist) * ahead, y: anchorY + (dy / dist) * ahead },
              entry.pad
            );
            entry.predictedPoints.push({
              x: proj.x,
              y: proj.y,
              pressure: entry.lastRawPoint.pressure,
              t: entry.lastRawPoint.t,
            });
          }
        }
      }
    }
  }

  private refreshSnapCache(excludeId?: ElementId | Set<ElementId>): void {
    if (!this.config.getSnapEnabled()) {
      this.snapCache = [];
      this.snapCacheElementsRef = null;
      this.snapCacheExcludeKey = '';
      return;
    }
    const excludeKey =
      excludeId instanceof Set
        ? Array.from(excludeId).sort().join(',')
        : (excludeId ?? '');
    if (
      this.snapCacheElementsRef === this.engine.elements &&
      this.snapCacheExcludeKey === excludeKey
    ) {
      return;
    }
    this.snapCacheElementsRef = this.engine.elements;
    this.snapCacheExcludeKey = excludeKey;
    this.snapCache = collectSnapTargets(this.engine.elements, excludeId);
  }

  private beginVertexDrag(el: GeometryElement, vertexId: string): void {
    this.activeMode = 'geo-vertex-drag';
    this.draggingVertexId = vertexId;
    this.draggingGeoBefore = el;
    this.elementsBeforeTransformSnapshot = [...this.engine.elements];

    const handles = el.solid3d
      ? (el.solid3d.attachedPoints ?? [])
          .filter((p) => p.kind === 'edge-ratio')
          .map((p) => el.vertices.find((v) => v.id === p.id))
          .filter((v): v is NonNullable<typeof v> => Boolean(v))
      : getEditableGeometryHandles(el);
    const clickedHandle = handles.find((h) => h.id === vertexId);
    const items: { before: GeometryElement; vertexIds: string[] }[] = [
      { before: el, vertexIds: [vertexId] },
    ];

    if (!el.solid3d && clickedHandle && !vertexId.startsWith('__')) {
      for (const other of this.engine.elements) {
        if (other.id === el.id || other.type !== 'geometry' || other.locked || other.solid3d) continue;
        const matchedIds = getEditableGeometryHandles(other)
          .filter(
            (h) =>
              !h.id.startsWith('__') &&
              Math.hypot(h.x - clickedHandle.x, h.y - clickedHandle.y) <= 2.5
          )
          .map((h) => h.id);
        if (matchedIds.length > 0) {
          items.push({ before: other, vertexIds: matchedIds });
        }
      }
    }

    this.draggingCoincident = items;
    this.refreshSnapCache(new Set(items.map((i) => i.before.id)));
  }

  private shouldAutoUngroupBasicShape(geo: GeometryElement): boolean {
    if (
      geo.stampType === 'parabola' ||
      geo.stampType === 'hyperbola' ||
      geo.stampType === 'pill' ||
      geo.stampType === 'annulus' ||
      geo.stampType === 'line-infinite' ||
      geo.stampType === 'ray' ||
      geo.stampType === 'arrow-double' ||
      geo.stampType === 'axis-oxy' ||
      geo.stampType === 'axis-oxyz' ||
      geo.stampType === 'trig-circle' ||
      geo.stampType === 'bbt-2rows' ||
      geo.stampType === 'bbt-2rows-open' ||
      geo.stampType === 'bbt-3rows' ||
      geo.stampType === 'bbt-3rows-open'
    ) {
      return false;
    }
    return geo.edges.length + (geo.arcs?.length ?? 0) > 1;
  }

  private applySmartSnap(pt: Point, allowGridSnap = false): { point: Point; snapped: SnapTarget | null } {
    if (this.config.getSnapEnabled() && this.snapCache.length > 0) {
      const tol = 14 / this.engine.camera.zoom;
      const hit = findNearestSnap(pt, this.snapCache, tol);
      if (hit) {
        return { point: { x: hit.x, y: hit.y }, snapped: hit };
      }
    }
    if (allowGridSnap && this.config.getShapeGridSnap() && this.engine.background.gridType !== 'none') {
      const spacing = Math.max(12, this.engine.background.gridSpacing);
      const gx = Math.round(pt.x / spacing) * spacing;
      const gy = Math.round(pt.y / spacing) * spacing;
      const tol = Math.min(spacing * 0.35, 12 / this.engine.camera.zoom);
      if (Math.hypot(pt.x - gx, pt.y - gy) <= tol) {
        return {
          point: { x: gx, y: gy },
          snapped: { x: gx, y: gy, kind: 'vertex', label: 'Lưới' },
        };
      }
    }
    return { point: pt, snapped: null };
  }

  private syncCompassStyle(): void {
    this.engine.activeOverlay.compassStyle = {
      color: this.config.getPenColor(),
      width: this.config.getPenSize(),
      dashed: this.config.getDashedMode() || this.config.isAltDashed(),
    };
  }

  private handlePointerDown(host: HTMLElement, e: PointerEvent): void {
    // Never capture pointer events originating from UI chrome (toolbars, popovers, drawers, modals)
    if (
      typeof Element !== 'undefined' &&
      e.target instanceof Element &&
      e.target !== host &&
      e.target.closest('[data-chalkflow-ui]')
    ) {
      return;
    }

    this.refreshHostRect(host);
    const pt = this.getLocalScreenPoint(host, e);

    if (e.pointerType === 'touch' && this.shouldRouteTouchToGestures()) {
      if (
        (this.activePointerId !== null && this.activeMode !== 'none') ||
        this.activePenStrokes.size > 0
      ) {
        return;
      }
      // When objects are already selected, allow a single finger touching handles or selection interior to drag/resize/rotate them
      if (this.selectedIds.size > 0 && this.touchManager.activeTouchCount === 0) {
        const worldPt = this.engine.camera.screenToWorld(pt.x, pt.y);
        if (this.tryBeginSelectedHandleEdit(worldPt, true, true)) {
          this.activePointerId = e.pointerId;
          try {
            host.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic events
          }
          this.lastScreenPoint = pt;
          this.engine.invalidateActive();
          return;
        }
      }
      this.touchManager.handleTouchDown(e.pointerId, pt.x, pt.y);
      return;
    }

    if (e.pointerType === 'pen') {
      this.touchManager.reset();
      // Never start any pen action while hovering (no contact / no button pressed)
      if (typeof e.buttons === 'number' && e.buttons === 0) {
        return;
      }
    }

    const worldPt = this.engine.camera.screenToWorld(pt.x, pt.y);
    const { tool, isStylusEraser, isRightMouseSelect } = resolveEffectiveTool(
      this.config.getTool(),
      e.pointerType,
      e.button,
      e.buttons,
      this.config.getStylusBarrelAction?.() ?? 'eraser'
    );
    if (e.pointerType === 'pen') {
      this.updateActiveStylusCursor(e.pointerType, worldPt, true, undefined, tool);
    }

    // Wacom / Windows Ink hover guard: some stylus drivers emit pointerdown with pressure === 0
    // before the nib physically touches the screen (e.g. hover click or pre-contact trigger).
    // Defer starting pen ink/laser/erase until a positive pressure sample arrives.
    if (
      e.pointerType === 'pen' &&
      !isStylusEraser &&
      e.buttons === 1 &&
      e.pressure === 0 &&
      !this.isSolid3DDrawActive(tool, isRightMouseSelect) &&
      (tool === 'pen' || tool === 'highlighter' || tool === 'laser' || tool === 'eraser')
    ) {
      this.pendingPenContacts.add(e.pointerId);
      return;
    }

    // Simultaneous multi-pen / multi-touch strokes only when Multi-Pen mode is explicitly enabled
    if (this.activePenStrokes.size > 0) {
      if (
        this.config.getMultiPenMode?.() &&
        (tool === 'pen' || tool === 'highlighter') &&
        !this.config.isSpacePanning() &&
        e.buttons !== 4 &&
        !isRightMouseSelect
      ) {
        this.beginConcurrentPenStroke(host, e, worldPt, tool);
      }
      return;
    }

    if (this.activePointerId !== null) {
      if (this.activeMode === 'none') {
        this.activePointerId = null;
      } else {
        return;
      }
    }

    this.activePointerId = e.pointerId;
    try {
      host.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    this.lastScreenPoint = pt;

    if (
      this.config.isSpacePanning() ||
      e.buttons === 4 ||
      (!isRightMouseSelect && this.config.getTool() === 'hand')
    ) {
      this.activeMode = 'pan';
      this.syncActiveDragCursor(host);
      return;
    }

    // 1. Check Virtual Compass handles first
    const compassHit = hitTestCompass(this.compass, worldPt, this.engine.camera.zoom);
    if (compassHit !== 'none') {
      this.syncCompassStyle();
      if (compassHit === 'pivot') {
        this.activeMode = 'compass-pivot';
        this.refreshSnapCache();
      } else if (compassHit === 'radius-knob') {
        this.activeMode = 'compass-radius';
      } else {
        this.activeMode = 'compass-sweep';
        const startAng = Math.atan2(worldPt.y - this.compass.cy, worldPt.x - this.compass.cx);
        this.compass.sweeping = true;
        this.compass.sweepStartRad = startAng;
        this.compass.sweepCurrentRad = startAng;
        this.compassLastAngle = startAng;
      }
      this.syncActiveDragCursor(host);
      this.engine.invalidateActive();
      return;
    }

    // 2. Check Virtual Ruler, Set Square & Protractor handles/body
    const rulerHit = hitTestRuler(this.ruler, worldPt, this.engine.camera.zoom);
    if (rulerHit !== 'none') {
      if (rulerHit === 'body') {
        this.activeMode = 'ruler-move';
        this.rulerDragOffset = { x: worldPt.x - this.ruler.cx, y: worldPt.y - this.ruler.cy };
      } else {
        this.activeMode = 'ruler-rotate';
      }
      this.syncActiveDragCursor(host);
      return;
    }

    const sqHit = hitTestSetSquare(this.setSquare, worldPt, this.engine.camera.zoom);
    if (sqHit !== 'none') {
      if (sqHit === 'body') {
        this.activeMode = 'set-square-move';
        this.rulerDragOffset = { x: worldPt.x - this.setSquare.cx, y: worldPt.y - this.setSquare.cy };
      } else {
        this.activeMode = 'set-square-rotate';
      }
      this.syncActiveDragCursor(host);
      return;
    }

    const prHit = hitTestProtractor(this.protractor, worldPt, this.engine.camera.zoom);
    if (prHit !== 'none') {
      if (prHit === 'body') {
        this.activeMode = 'protractor-move';
        this.rulerDragOffset = {
          x: worldPt.x - this.protractor.cx,
          y: worldPt.y - this.protractor.cy,
        };
      } else {
        this.activeMode = 'protractor-rotate';
      }
      this.syncActiveDragCursor(host);
      return;
    }

    // 2b. Check Curtain Mask edge handles (top/bottom/left/right) so teacher can slide reveal anytime
    for (let i = this.engine.elements.length - 1; i >= 0; i--) {
      const el = this.engine.elements[i];
      if (el.type !== 'curtain' || el.locked) continue;
      const edgeHit = hitTestCurtainHandle(el, worldPt, this.engine.camera.zoom);
      if (edgeHit !== 'none' && edgeHit !== 'body') {
        this.activeMode = 'curtain-drag';
        this.curtainBefore = el;
        this.curtainEdge = edgeHit;
        this.curtainDragStart = worldPt;
        this.syncActiveDragCursor(host);
        return;
      }
    }

    if (this.isSolid3DDrawActive(tool, isRightMouseSelect)) {
      const solid = this.getSelectedSolid3DElement();
      if (solid) {
        this.handleSolid3DDrawDown(solid, worldPt);
        this.syncActiveDragCursor(host);
        return;
      }
    }

    if (tool === 'laser') {
      this.activeMode = 'laser';
      this.laser.startStroke(worldPt.x, worldPt.y);
      this.engine.startLaserLoop();
      this.engine.invalidateActive();
      return;
    }

    if (tool === 'eraser') {
      this.activeMode = 'erase';
      this.eraserTrail = [worldPt];
      this.eraseBeforeSnapshot = [...this.engine.elements];
      this.engine.activeOverlay.eraserCursor = {
        x: worldPt.x,
        y: worldPt.y,
        radius: this.config.getEraserRadius() / this.engine.camera.zoom,
        mode: isStylusEraser ? 'stroke' : this.config.getEraserMode(),
      };
      this.runEraserStep(worldPt, isStylusEraser ? 'stroke' : this.config.getEraserMode());
      this.engine.invalidateActive();
      return;
    }

    if (tool === 'lasso') {
      this.handleLassoDown(worldPt, isRightMouseSelect);
      this.syncActiveDragCursor(host);
      return;
    }

    if (tool === 'text') {
      const tol = 8 / this.engine.camera.zoom;
      for (let i = this.engine.elements.length - 1; i >= 0; i--) {
        const el = this.engine.elements[i];
        if (
          el.type === 'latex' &&
          el.renderMode !== 'problem' &&
          el.renderMode !== 'tikz' &&
          hitTestElement(el, worldPt, tol)
        ) {
          this.activePointerId = null;
          this.activeMode = 'none';
          try {
            host.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
          this.config.onOpenTextEditor?.({
            element: el,
            worldX: el.x,
            worldY: el.y,
            boxWidth: el.width,
            boxHeight: el.height,
          });
          return;
        }
      }
      this.clearSelection();
      const origin = this.clampA4(worldPt);
      this.activeMode = 'text-box-drag';
      this.rectSelectStart = origin;
      this.shapeDragStartScreen = pt;
      this.engine.activeOverlay.selectionRect = null;
      this.syncActiveDragCursor(host);
      return;
    }

    if (tool === 'construct') {
      this.handleConstructDown(worldPt, pt);
      this.syncActiveDragCursor(host);
      return;
    }

    if (tool === 'shape') {
      if (this.shapeClickPendingOrigin) {
        const origin = this.shapeClickPendingOrigin;
        const shapeId = this.config.getActiveBasicShape();
        this.refreshSnapCache();
        const resolved = this.resolveShapeTargetPoint(worldPt, shapeId);
        const distWorld = Math.hypot(resolved.point.x - origin.x, resolved.point.y - origin.y);
        try {
          host.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        if (distWorld < 4 / this.engine.camera.zoom) {
          this.activeMode = 'none';
          this.activePointerId = null;
          return;
        }
        this.activeMode = 'shape-draw';
        this.engine.activeOverlay.previewGeometry = this.buildShapePreview(
          origin,
          resolved.point,
          e.shiftKey,
          e.altKey
        );
        this.shapeClickPendingOrigin = null;
        this.shapeDragStartScreen = null;
        this.engine.activeOverlay.constructionPoints = null;
        this.engine.activeOverlay.constructionHoverPoint = null;
        this.engine.activeOverlay.snapIndicator = null;
        this.commitPreviewGeometry();
        this.activeMode = 'none';
        this.activePointerId = null;
        this.engine.invalidateActive();
        return;
      }
      if (this.tryBeginSelectedHandleEdit(worldPt, true)) {
        this.syncActiveDragCursor(host);
        return;
      }
      this.clearSelection();
      this.refreshSnapCache();
      const snapStart = this.applySmartSnap(worldPt, true);
      if (!this.isInsideA4(snapStart.point)) return;
      this.activeMode = 'shape-draw';
      this.lineStartPoint = snapStart.point;
      this.shapeDragStartScreen = pt;
      this.engine.activeOverlay.snapIndicator = snapStart.snapped;
      this.engine.activeOverlay.constructionPoints = [snapStart.point];
      this.engine.activeOverlay.previewGeometry = null;
      this.engine.invalidateActive();
      return;
    }

    // Pen or Highlighter
    this.clearSelection();
    this.activeStrokeTool = tool === 'highlighter' ? 'highlighter' : 'pen';
    this.activeStrokeDashed =
      this.activeStrokeTool === 'pen' &&
      (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);

    this.refreshSnapCache();

    // 3. Check if drawing along Virtual Ruler, Set Square, or Protractor edge
    const rulerProj = projectPointOntoRulerEdge(
      this.ruler,
      worldPt,
      24 / this.engine.camera.zoom
    );
    if (rulerProj && this.isInsideA4(rulerProj.projected)) {
      this.activeMode = 'ruler-draw';
      this.rulerEdgeSide = rulerProj.edgeSide;
      this.lineStartPoint = rulerProj.projected;
      this.updatePreviewLine(this.lineStartPoint, rulerProj.projected);
      this.engine.invalidateActive();
      return;
    }

    const sqProj = projectPointOntoSetSquareEdge(
      this.setSquare,
      worldPt,
      22 / this.engine.camera.zoom
    );
    if (sqProj && this.isInsideA4(sqProj.projected)) {
      this.activeMode = 'set-square-draw';
      this.setSquareEdgeIdx = sqProj.edgeIdx;
      this.lineStartPoint = sqProj.projected;
      this.updatePreviewLine(this.lineStartPoint, sqProj.projected);
      this.engine.invalidateActive();
      return;
    }

    const prProj = projectPointOntoProtractor(
      this.protractor,
      worldPt,
      22 / this.engine.camera.zoom
    );
    if (prProj && this.isInsideA4(prProj.projected)) {
      this.activeMode = 'protractor-draw';
      this.protractorDrawMode = prProj.mode;
      this.lineStartPoint = prProj.projected;
      if (prProj.mode === 'arc') {
        const ang = Math.atan2(
          prProj.projected.y - this.protractor.cy,
          prProj.projected.x - this.protractor.cx
        );
        this.protractorSweepStartRad = ang;
        this.protractorSweepCurrentRad = ang;
        this.protractorLastAngle = ang;
        this.updateProtractorArcPreview();
      } else {
        this.updatePreviewLine(this.lineStartPoint, prProj.projected);
      }
      this.engine.invalidateActive();
      return;
    }

    // 4. Shift straight line + angle lock
    if (e.shiftKey && this.activeStrokeTool === 'pen') {
      const snapStart = this.applySmartSnap(worldPt);
      if (!this.isInsideA4(snapStart.point)) return;
      this.activeMode = 'shift-line';
      this.lineStartPoint = snapStart.point;
      this.engine.activeOverlay.snapIndicator = snapStart.snapped;
      this.updatePreviewLine(this.lineStartPoint, snapStart.point);
      this.engine.invalidateActive();
      return;
    }

    // 5. Normal Freehand Pen / Highlighter (supports 1 or many simultaneous pens per pointerId)
    this.activePointerId = null;
    this.activeMode = 'none';
    this.beginConcurrentPenStroke(host, e, worldPt, this.activeStrokeTool);
  }

  private handlePointerMove(host: HTMLElement, e: PointerEvent): void {
    const pt = this.getLocalScreenPoint(host, e);

    // Promote a deferred zero-pressure pen contact only once real physical pressure (> 0) arrives
    if (e.pointerType === 'pen' && this.pendingPenContacts.has(e.pointerId)) {
      if (typeof e.buttons === 'number' && e.buttons === 0) {
        this.pendingPenContacts.delete(e.pointerId);
      } else {
        const coalesced =
          typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
        const list = coalesced.length > 0 ? coalesced : [e];
        const firstContactIdx = list.findIndex(
          (ce) => (typeof ce.buttons !== 'number' || ce.buttons > 0) && ce.pressure > 0
        );
        if (firstContactIdx < 0) {
          return;
        }
        this.pendingPenContacts.delete(e.pointerId);
        this.handlePointerDown(host, list[firstContactIdx]);
        for (let i = firstContactIdx + 1; i < list.length; i++) {
          const ce = list[i];
          if (typeof ce.buttons === 'number' && ce.buttons === 0) break;
          this.handlePointerMove(host, ce);
        }
        return;
      }
    }

    if (
      e.pointerType === 'touch' &&
      this.shouldRouteTouchToGestures() &&
      !this.activePenStrokes.has(e.pointerId) &&
      e.pointerId !== this.activePointerId
    ) {
      if (
        (this.activePointerId !== null && this.activeMode !== 'none') ||
        this.activePenStrokes.size > 0
      ) {
        return;
      }
      this.touchManager.handleTouchMove(e.pointerId, pt.x, pt.y);
      return;
    }

    // Hover feedback (Eraser cursor OR SmartSnap / Construction ghost dot & live preview)
    if (this.activePointerId === null && this.activePenStrokes.size === 0) {
      const w = this.engine.camera.screenToWorld(pt.x, pt.y);
      this.updateHoverCursor(host, w, e.pointerType);
      if (this.config.getTool() === 'eraser' && e.pointerType !== 'touch') {
        this.engine.activeOverlay.penHoverCursor = null;
        this.engine.activeOverlay.eraserCursor = {
          x: w.x,
          y: w.y,
          radius: this.config.getEraserRadius() / this.engine.camera.zoom,
          mode: this.config.getEraserMode(),
        };
        this.engine.activeOverlay.snapIndicator = null;
        this.engine.activeOverlay.constructionHoverPoint = null;
        this.engine.activeOverlay.constructionPreviewElements = null;
        this.engine.invalidateActiveImmediate();
      } else {
        if (this.engine.activeOverlay.eraserCursor) {
          this.engine.activeOverlay.eraserCursor = null;
        }
        const curTool = this.config.getTool();
        const solidDrawMode = this.config.getSolid3DDrawMode?.() ?? 'none';
        const selectedSolid = solidDrawMode !== 'none' ? this.getSelectedSolid3DElement() : null;
        if (selectedSolid && e.pointerType !== 'touch') {
          const hit = hitTestSolid3DTarget(selectedSolid, w, 18 / this.engine.camera.zoom);
          this.engine.activeOverlay.snapIndicator = hit
            ? {
                x: hit.point.x,
                y: hit.point.y,
                kind:
                  hit.kind === 'vertex'
                    ? 'vertex'
                    : hit.kind === 'intersection'
                      ? 'intersection'
                      : Math.abs(hit.t - 0.5) < 1e-6
                        ? 'midpoint'
                        : 'center',
                label:
                  hit.kind === 'vertex'
                    ? hit.label
                    : hit.kind === 'intersection'
                      ? 'Giao điểm 3D'
                      : hit.snappedLabel ?? 'Điểm trên cạnh 3D',
              }
            : null;
          this.engine.activeOverlay.constructionHoverPoint = hit ? hit.point : null;
          const pendingCoords = this.solid3dPendingVertexIds
            .map((id) => selectedSolid.vertices.find((v) => v.id === id))
            .filter((v): v is NonNullable<typeof v> => Boolean(v))
            .map((v) => ({ x: v.x, y: v.y }));
          this.engine.activeOverlay.constructionPoints =
            pendingCoords.length > 0 ? pendingCoords : null;
          this.engine.activeOverlay.constructionPreviewElements = null;
          if (hit && pendingCoords.length > 0) {
            const previewColor = this.config.getSolid3DDrawColor?.() ?? '#dc2626';
            const pts = [...pendingCoords, hit.point];
            const verts = pts.map((p, idx) => ({ id: `pv${idx}`, x: p.x, y: p.y }));
            const edges =
              solidDrawMode === 'edge'
                ? [
                    {
                      from: 'pv0',
                      to: 'pv1',
                      dashed: (this.config.getSolid3DDrawDash?.() ?? 'auto') === 'dashed',
                    },
                  ]
                : verts.slice(0, -1).map((_, idx) => ({
                    from: `pv${idx}`,
                    to: `pv${idx + 1}`,
                    dashed: false,
                  }));
            this.engine.activeOverlay.previewGeometry = {
              id: '__solid3d_preview__',
              type: 'geometry',
              kind: 'polyline',
              vertices: verts,
              edges,
              color: previewColor,
              strokeWidth: Math.max(2, selectedSolid.strokeWidth),
              zIndex: selectedSolid.zIndex + 1,
              bbox: selectedSolid.bbox,
              showVertexDots: true,
            };
          } else if (this.engine.activeOverlay.previewGeometry?.id === '__solid3d_preview__') {
            this.engine.activeOverlay.previewGeometry = null;
          }
          this.engine.invalidateActive();
          return;
        }
        if (this.engine.activeOverlay.previewGeometry?.id === '__solid3d_preview__') {
          this.engine.activeOverlay.previewGeometry = null;
        }
        if (curTool !== 'shape' && this.shapeClickPendingOrigin) {
          this.shapeClickPendingOrigin = null;
          this.engine.activeOverlay.previewGeometry = null;
        }
        const isConstructHover =
          curTool === 'construct' &&
          this.config.getActiveConstructionTool() !== 'move-point' &&
          e.pointerType !== 'touch';
        const isShapeHover = curTool === 'shape' && e.pointerType !== 'touch';
        const hasShapePending = curTool === 'shape' && this.shapeClickPendingOrigin !== null;

        if (((isConstructHover || isShapeHover) && this.isInsideA4(w)) || hasShapePending) {
          this.refreshSnapCache();
          const snap = this.applySmartSnap(w, true);
          const ptClamped = this.clampA4(snap.point);
          const subTool =
            curTool === 'construct'
              ? this.config.getActiveConstructionTool()
              : this.config.getActiveBasicShape();
          const hoverKey = [
            curTool,
            subTool,
            Math.round(ptClamped.x * 4),
            Math.round(ptClamped.y * 4),
            this.constructionPoints.length,
            hasShapePending ? '1' : '0',
            e.shiftKey ? '1' : '0',
            e.altKey ? '1' : '0',
            snap.snapped?.label ?? '',
            this.config.getDashedMode() ? '1' : '0',
            this.config.getPenColor(),
            this.config.getPenSize(),
            Math.round(this.engine.camera.zoom * 100),
            this.engine.elements.length,
          ].join('|');

          if (hoverKey === this.lastConstructHoverKey) {
            return;
          }
          this.lastConstructHoverKey = hoverKey;

          this.engine.activeOverlay.snapIndicator = snap.snapped;
          this.engine.activeOverlay.constructionHoverPoint = ptClamped;
          if (hasShapePending && this.shapeClickPendingOrigin) {
            const shapeId = this.config.getActiveBasicShape();
            const resolved = this.resolveShapeTargetPoint(w, shapeId);
            const distWorld = Math.hypot(
              resolved.point.x - this.shapeClickPendingOrigin.x,
              resolved.point.y - this.shapeClickPendingOrigin.y
            );
            this.engine.activeOverlay.constructionPoints = [this.shapeClickPendingOrigin];
            this.engine.activeOverlay.constructionHoverPoint = resolved.point;
            this.engine.activeOverlay.snapIndicator = resolved.snapped;
            this.engine.activeOverlay.previewGeometry =
              distWorld >= 8 / this.engine.camera.zoom
                ? this.buildShapePreview(
                    this.shapeClickPendingOrigin,
                    resolved.point,
                    e.shiftKey,
                    e.altKey
                  )
                : null;
            this.engine.activeOverlay.constructionPreviewElements = null;
          } else if (isConstructHover && this.constructionPoints.length > 0) {
            this.updateConstructionHoverPreview(ptClamped);
          } else {
            this.engine.activeOverlay.constructionPreviewElements = null;
          }
          this.engine.invalidateActiveImmediate();
        } else if (
          curTool === 'pen' &&
          e.shiftKey &&
          this.config.getSnapEnabled() &&
          e.pointerType !== 'touch'
        ) {
          if (this.hoverSnapElementsRef !== this.engine.elements) {
            this.hoverSnapElementsRef = this.engine.elements;
            this.hoverSnapTargets = collectSnapTargets(this.engine.elements);
          }
          const hit = findNearestSnap(w, this.hoverSnapTargets, 14 / this.engine.camera.zoom);
          this.engine.activeOverlay.constructionHoverPoint = null;
          this.engine.activeOverlay.constructionPreviewElements = null;
          if (hit !== this.engine.activeOverlay.snapIndicator) {
            this.engine.activeOverlay.snapIndicator = hit;
            this.engine.invalidateActiveImmediate();
          }
        } else if (
          e.pointerType === 'pen' &&
          (typeof e.buttons !== 'number' || e.buttons === 0) &&
          (curTool === 'pen' || curTool === 'highlighter' || curTool === 'laser')
        ) {
          this.engine.activeOverlay.snapIndicator = null;
          this.engine.activeOverlay.constructionHoverPoint = null;
          this.engine.activeOverlay.constructionPreviewElements = null;
          this.updateActiveStylusCursor(e.pointerType, w, false, undefined, curTool);
          this.engine.invalidateActiveImmediate();
        } else if (
          this.engine.activeOverlay.snapIndicator ||
          this.engine.activeOverlay.constructionHoverPoint ||
          this.engine.activeOverlay.constructionPreviewElements ||
          this.engine.activeOverlay.penHoverCursor
        ) {
          this.engine.activeOverlay.snapIndicator = null;
          this.engine.activeOverlay.constructionHoverPoint = null;
          this.engine.activeOverlay.constructionPreviewElements = null;
          this.engine.activeOverlay.penHoverCursor = null;
          this.lastConstructHoverKey = '';
          this.engine.invalidateActiveImmediate();
        }
      }
      return;
    }

    const activePen = this.activePenStrokes.get(e.pointerId);
    if (activePen) {
      // Hover / lift guard: if buttons === 0 OR pressure stylus loses contact (pressure === 0),
      // commit immediately at the last physical contact sample instead of drawing a stray air tail.
      if (
        (typeof e.buttons === 'number' && e.buttons === 0) ||
        (e.pointerType === 'pen' &&
          e.pressure === 0 &&
          activePen.lastRawPoint.pressure > 0.05)
      ) {
        this.finishActivePenStrokeAtLastPoint(host, activePen);
        return;
      }

      const worldPt = this.engine.camera.screenToWorld(pt.x, pt.y);
      // Allow live switch to Shift straight line mid-stroke when drawing with a single pen
      if (
        this.activePenStrokes.size === 1 &&
        e.shiftKey &&
        activePen.tool === 'pen' &&
        activePen.rawPoints.length > 0
      ) {
        this.cancelHoldTimer();
        this.activePenStrokes.delete(e.pointerId);
        this.syncActiveStrokesOverlay();
        this.activePointerId = e.pointerId;
        this.activeMode = 'shift-line';
        this.activeStrokeTool = activePen.tool;
        this.activeStrokeDashed = activePen.dashed;
        this.lineStartPoint = { x: activePen.rawPoints[0].x, y: activePen.rawPoints[0].y };
        this.updatePreviewLine(
          this.lineStartPoint,
          snapPointToSpecialAngles(this.lineStartPoint, worldPt)
        );
        this.engine.invalidateActiveImmediate();
        return;
      }

      const coalesced =
        typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const events = coalesced.length > 0 ? coalesced : [e];
      const minStepWorld =
        e.pointerType === 'mouse'
          ? Math.max(0.15, 0.25 / Math.max(0.5, this.engine.camera.zoom))
          : Math.max(0.35, 0.55 / Math.max(0.5, this.engine.camera.zoom));
      const maxSegWorld = Math.max(6, 10 / Math.max(0.5, this.engine.camera.zoom));
      let lostContactMidBatch = false;
      for (const ce of events) {
        if (
          e.pointerType === 'pen' &&
          ((typeof ce.buttons === 'number' && ce.buttons === 0) ||
            (ce.pressure === 0 && activePen.lastRawPoint.pressure > 0.05))
        ) {
          lostContactMidBatch = true;
          break;
        }
        const cpt = this.getLocalScreenPoint(host, ce);
        const w = this.clampA4(this.engine.camera.screenToWorld(cpt.x, cpt.y), activePen.pad);
        const rawSample: StrokePoint = {
          x: w.x,
          y: w.y,
          pressure: normalizePressure(ce, activePen.lastRawPoint.pressure),
          t: ce.timeStamp,
        };
        activePen.lastRawPoint = rawSample;
        const last = activePen.rawPoints[activePen.rawPoints.length - 1];
        if (last && Math.hypot(w.x - last.x, w.y - last.y) < minStepWorld) continue;
        const smoothed = activePen.stabilizer.filterPoint(rawSample);
        const clampedSmoothed = this.clampA4(smoothed, activePen.pad);
        appendSmoothSample(
          activePen.rawPoints,
          {
            ...smoothed,
            x: clampedSmoothed.x,
            y: clampedSmoothed.y,
          },
          maxSegWorld
        );
      }

      if (lostContactMidBatch) {
        this.finishActivePenStrokeAtLastPoint(host, activePen);
        return;
      }

      this.collectPredictedPoints(host, e, activePen);

      if (
        this.activePenStrokes.size === 1 &&
        activePen.tool === 'pen' &&
        this.config.getInkToShapeEnabled()
      ) {
        const anchor = this.holdAnchorPoint;
        const moveTol = 6 / this.engine.camera.zoom;
        if (!anchor || Math.hypot(worldPt.x - anchor.x, worldPt.y - anchor.y) > moveTol) {
          this.resetHoldTimer(worldPt);
        }
      }

      if (this.engine.activeOverlay.snapIndicator && activePen.rawPoints.length > 2) {
        this.engine.activeOverlay.snapIndicator = null;
      }

      if (this.activePenStrokes.size > 1 || this.engine.activeOverlay.stroke !== activePen.preview) {
        this.syncActiveStrokesOverlay();
      }
      if (e.pointerType === 'pen') {
        this.updateActiveStylusCursor(
          e.pointerType,
          activePen.lastRawPoint,
          true,
          activePen.color,
          activePen.tool
        );
      }
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (e.pointerId !== this.activePointerId) return;

    // If a drag/draw mode is active with pen/mouse but buttons === 0 (hover), end it immediately
    if (
      (e.pointerType === 'pen' || e.pointerType === 'mouse') &&
      this.activeMode !== 'none' &&
      typeof e.buttons === 'number' &&
      e.buttons === 0
    ) {
      this.handlePointerUp(host, e);
      return;
    }

    if (this.activeMode === 'pan') {
      const dx = pt.x - this.lastScreenPoint.x;
      const dy = pt.y - this.lastScreenPoint.y;
      this.lastScreenPoint = pt;
      this.engine.camera.panByScreenDelta(dx, dy);
      if (e.pointerType === 'pen') {
        this.updateActiveStylusCursor(
          e.pointerType,
          this.engine.camera.screenToWorld(pt.x, pt.y),
          true
        );
      }
      this.syncSelectionUI();
      this.engine.invalidateAll();
      return;
    }

    const worldPt = this.engine.camera.screenToWorld(pt.x, pt.y);
    if (e.pointerType === 'pen' && this.activeMode !== 'erase') {
      this.updateActiveStylusCursor(e.pointerType, worldPt, true);
    }

    if (this.activeMode === 'laser') {
      this.laser.addPoint(worldPt.x, worldPt.y, 1.2 / this.engine.camera.zoom);
      this.engine.startLaserLoop();
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (this.activeMode === 'curtain-drag' && this.curtainBefore) {
      const dx = worldPt.x - this.curtainDragStart.x;
      const dy = worldPt.y - this.curtainDragStart.y;
      const b = this.curtainBefore;
      let { x, y, width, height } = b;
      if (this.curtainEdge === 'bottom') {
        height = Math.max(36, b.height + dy);
      } else if (this.curtainEdge === 'top') {
        const nextH = Math.max(36, b.height - dy);
        y = b.y + (b.height - nextH);
        height = nextH;
      } else if (this.curtainEdge === 'right') {
        width = Math.max(60, b.width + dx);
      } else if (this.curtainEdge === 'left') {
        const nextW = Math.max(60, b.width - dx);
        x = b.x + (b.width - nextW);
        width = nextW;
      }
      const updated: CurtainElement = { ...b, x, y, width, height };
      updated.bbox = recomputeElementBBox(updated);
      const next = this.engine.elements.map((el) => (el.id === updated.id ? updated : el));
      this.engine.setElements(next);
      return;
    }

    // Virtual Ruler interactions
    if (this.activeMode === 'ruler-move') {
      this.ruler.cx = worldPt.x - this.rulerDragOffset.x;
      this.ruler.cy = worldPt.y - this.rulerDragOffset.y;
      this.engine.invalidateActiveImmediate();
      return;
    }
    if (this.activeMode === 'ruler-rotate') {
      const rawAngle = Math.atan2(worldPt.y - this.ruler.cy, worldPt.x - this.ruler.cx);
      // Adjust if grabbed left handle
      const cosDiff = Math.cos(rawAngle - this.ruler.angleRad);
      const adjusted = cosDiff < 0 ? rawAngle + Math.PI : rawAngle;
      this.ruler.angleRad = snapRulerAngle(adjusted);
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Virtual Set Square interactions
    if (this.activeMode === 'set-square-move') {
      this.setSquare.cx = worldPt.x - this.rulerDragOffset.x;
      this.setSquare.cy = worldPt.y - this.rulerDragOffset.y;
      this.engine.invalidateActiveImmediate();
      return;
    }
    if (this.activeMode === 'set-square-rotate') {
      const w = this.setSquare.legLength;
      const h =
        this.setSquare.variant === '30-60' ? Math.round(this.setSquare.legLength * 1.45) : w;
      const handleOffset = Math.atan2(h / 3 - 12, (2 * w) / 3 - 24);
      const rawAngle =
        Math.atan2(worldPt.y - this.setSquare.cy, worldPt.x - this.setSquare.cx) - handleOffset;
      this.setSquare.angleRad = snapRulerAngle(rawAngle);
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Virtual Protractor interactions
    if (this.activeMode === 'protractor-move') {
      this.protractor.cx = worldPt.x - this.rulerDragOffset.x;
      this.protractor.cy = worldPt.y - this.rulerDragOffset.y;
      this.engine.invalidateActiveImmediate();
      return;
    }
    if (this.activeMode === 'protractor-rotate') {
      const rawAngle =
        Math.atan2(worldPt.y - this.protractor.cy, worldPt.x - this.protractor.cx) + Math.PI / 2;
      this.protractor.angleRad = snapRulerAngle(rawAngle);
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Virtual Compass interactions
    if (this.activeMode === 'compass-pivot') {
      const snap = this.applySmartSnap(worldPt);
      this.compass.cx = snap.point.x;
      this.compass.cy = snap.point.y;
      this.engine.activeOverlay.snapIndicator = snap.snapped;
      this.engine.invalidateActiveImmediate();
      return;
    }
    if (this.activeMode === 'compass-radius') {
      const r = Math.max(24, Math.hypot(worldPt.x - this.compass.cx, worldPt.y - this.compass.cy));
      this.compass.radius = r;
      this.compass.angleRad = Math.atan2(worldPt.y - this.compass.cy, worldPt.x - this.compass.cx);
      this.engine.invalidateActiveImmediate();
      return;
    }
    if (this.activeMode === 'compass-sweep') {
      const ang = Math.atan2(worldPt.y - this.compass.cy, worldPt.x - this.compass.cx);
      let diff = ang - this.compassLastAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.compass.sweepCurrentRad += diff;
      this.compass.angleRad = ang;
      this.compassLastAngle = ang;
      this.syncCompassStyle();
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Basic Shape drag-to-draw
    if (this.activeMode === 'shape-draw') {
      const shapeId = this.config.getActiveBasicShape();
      const resolved = this.resolveShapeTargetPoint(worldPt, shapeId);
      const distWorld = Math.hypot(
        resolved.point.x - this.lineStartPoint.x,
        resolved.point.y - this.lineStartPoint.y
      );
      this.engine.activeOverlay.snapIndicator = resolved.snapped;
      if (distWorld >= 8 / this.engine.camera.zoom) {
        this.engine.activeOverlay.constructionPoints = null;
        this.engine.activeOverlay.previewGeometry = this.buildShapePreview(
          this.lineStartPoint,
          resolved.point,
          e.shiftKey,
          e.altKey
        );
      } else {
        this.engine.activeOverlay.constructionPoints = [this.lineStartPoint];
        this.engine.activeOverlay.previewGeometry = null;
      }
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Ruler / Set Square / Protractor edge drawing
    if (this.activeMode === 'ruler-draw') {
      const proj = projectPointOntoRulerEdge(
        this.ruler,
        worldPt,
        9999,
        this.rulerEdgeSide
      );
      if (proj) {
        this.activeStrokeDashed =
          this.activeStrokeTool === 'pen' &&
          (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);
        this.updatePreviewLine(this.lineStartPoint, this.clampA4(proj.projected));
        this.engine.invalidateActiveImmediate();
      }
      return;
    }

    if (this.activeMode === 'set-square-draw') {
      const proj = projectPointOntoSetSquareEdge(
        this.setSquare,
        worldPt,
        9999,
        this.setSquareEdgeIdx
      );
      if (proj) {
        this.activeStrokeDashed =
          this.activeStrokeTool === 'pen' &&
          (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);
        this.updatePreviewLine(this.lineStartPoint, this.clampA4(proj.projected));
        this.engine.invalidateActiveImmediate();
      }
      return;
    }

    if (this.activeMode === 'protractor-draw') {
      this.activeStrokeDashed =
        this.activeStrokeTool === 'pen' &&
        (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);
      if (this.protractorDrawMode === 'arc') {
        const ang = Math.atan2(
          worldPt.y - this.protractor.cy,
          worldPt.x - this.protractor.cx
        );
        let diff = ang - this.protractorLastAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.protractorSweepCurrentRad += diff;
        this.protractorLastAngle = ang;
        this.updateProtractorArcPreview();
        this.engine.invalidateActiveImmediate();
      } else {
        const proj = projectPointOntoProtractor(this.protractor, worldPt, 9999, 'baseline');
        if (proj) {
          this.updatePreviewLine(this.lineStartPoint, this.clampA4(proj.projected));
          this.engine.invalidateActiveImmediate();
        }
      }
      return;
    }

    // Shift straight line
    if (this.activeMode === 'shift-line') {
      this.activeStrokeDashed =
        this.activeStrokeTool === 'pen' &&
        (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);
      const snapEnd = this.applySmartSnap(worldPt);
      const target = this.clampA4(
        snapEnd.snapped
          ? snapEnd.point
          : snapPointToSpecialAngles(this.lineStartPoint, worldPt)
      );
      this.engine.activeOverlay.snapIndicator = snapEnd.snapped;
      this.updatePreviewLine(this.lineStartPoint, target);
      this.engine.invalidateActiveImmediate();
      return;
    }

    // Live adjustment of newly snapped Ink-to-Shape before lifting pen
    if (this.activeMode === 'ink-adjust' && this.engine.activeOverlay.previewGeometry) {
      const geo = this.engine.activeOverlay.previewGeometry;
      if (geo.kind === 'ellipse' && geo.arcs && geo.arcs.length > 0) {
        const c = geo.vertices[0];
        const rx = Math.max(12, Math.abs(worldPt.x - c.x));
        const ry = Math.max(12, Math.abs(worldPt.y - c.y));
        const r = Math.abs(rx - ry) < 16 ? (rx + ry) / 2 : 0;
        geo.arcs[0].rx = r > 0 ? r : rx;
        geo.arcs[0].ry = r > 0 ? r : ry;
        geo.bbox = recomputeElementBBox(geo);
      } else if (this.adjustedVertexId) {
        const resolved = this.resolveInkAdjustVertexTarget(geo, this.adjustedVertexId, worldPt);
        this.engine.activeOverlay.snapIndicator = resolved.snapIndicator;
        geo.vertices = geo.vertices.map((v) =>
          v.id === this.adjustedVertexId
            ? { ...v, x: resolved.point.x, y: resolved.point.y }
            : v
        );
        geo.bbox = recomputeElementBBox(geo);
      }
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (this.activeMode === 'draw') {
      // Allow live switch to Shift straight line mid-stroke
      if (e.shiftKey && this.activeStrokeTool === 'pen' && this.rawPoints.length > 0) {
        this.cancelHoldTimer();
        this.activeMode = 'shift-line';
        this.lineStartPoint = { x: this.rawPoints[0].x, y: this.rawPoints[0].y };
        this.engine.activeOverlay.stroke = null;
        this.updatePreviewLine(
          this.lineStartPoint,
          snapPointToSpecialAngles(this.lineStartPoint, worldPt)
        );
        this.engine.invalidateActiveImmediate();
        return;
      }

      const coalesced =
        typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const events = coalesced.length > 0 ? coalesced : [e];
      const pad =
        this.activeStrokeTool === 'highlighter'
          ? Math.min(8, this.config.getHighlighterSize() * 0.25)
          : Math.min(4, this.config.getPenSize() * 0.35);
      const fallbackStep = e.pointerType === 'mouse' ? 0.25 : 0.75;
      for (const ce of events) {
        const cpt = this.getLocalScreenPoint(host, ce);
        const w = this.clampA4(this.engine.camera.screenToWorld(cpt.x, cpt.y), pad);
        const last = this.rawPoints[this.rawPoints.length - 1];
        if (last && Math.hypot(w.x - last.x, w.y - last.y) < fallbackStep) continue;
        const smoothed =
          e.pointerType === 'mouse'
            ? {
                x: w.x,
                y: w.y,
                pressure: normalizePressure(ce, this.rawPoints[this.rawPoints.length - 1]?.pressure),
                t: ce.timeStamp,
              }
            : this.stabilizer.filterPoint({
                x: w.x,
                y: w.y,
                pressure: normalizePressure(ce, this.rawPoints[this.rawPoints.length - 1]?.pressure),
                t: ce.timeStamp,
              });
        const clampedSmoothed = this.clampA4(smoothed, pad);
        this.rawPoints.push({
          ...smoothed,
          x: clampedSmoothed.x,
          y: clampedSmoothed.y,
        });
      }

      if (this.engine.activeOverlay.stroke) {
        this.engine.activeOverlay.stroke.points = this.rawPoints;
      }

      if (this.activeStrokeTool === 'pen' && this.config.getInkToShapeEnabled()) {
        const anchor = this.holdAnchorPoint;
        const moveTol = 6 / this.engine.camera.zoom;
        if (!anchor || Math.hypot(worldPt.x - anchor.x, worldPt.y - anchor.y) > moveTol) {
          this.resetHoldTimer(worldPt);
        }
      }

      this.engine.invalidateActiveImmediate();
      return;
    }

    if (this.activeMode === 'erase') {
      const worldRadius = this.config.getEraserRadius() / this.engine.camera.zoom;
      const isStylusEraser = e.pointerType === 'pen' && (e.buttons === 32 || e.buttons === 2);
      const mode = isStylusEraser ? 'stroke' : this.config.getEraserMode();
      this.engine.activeOverlay.eraserCursor = {
        x: worldPt.x,
        y: worldPt.y,
        radius: worldRadius,
        mode,
      };
      const lastErasePt = this.eraserTrail[this.eraserTrail.length - 1];
      const minStep = Math.max(1.5, worldRadius * 0.12);
      if (
        !lastErasePt ||
        Math.hypot(worldPt.x - lastErasePt.x, worldPt.y - lastErasePt.y) >= minStep
      ) {
        this.eraserTrail.push(worldPt);
        this.runEraserStep(worldPt, mode);
      }
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (this.activeMode === 'text-box-drag' && this.rectSelectStart) {
      const dragDist = this.shapeDragStartScreen
        ? Math.hypot(pt.x - this.shapeDragStartScreen.x, pt.y - this.shapeDragStartScreen.y)
        : 0;
      if (dragDist >= 12) {
        const end = this.clampA4(worldPt);
        this.engine.activeOverlay.selectionRect = {
          minX: Math.min(this.rectSelectStart.x, end.x),
          minY: Math.min(this.rectSelectStart.y, end.y),
          maxX: Math.max(this.rectSelectStart.x, end.x),
          maxY: Math.max(this.rectSelectStart.y, end.y),
        };
        this.engine.invalidateActiveImmediate();
      }
      return;
    }

    if (this.activeMode === 'rect-select' && this.rectSelectStart) {
      this.rectSelectCurrent = worldPt;
      this.engine.activeOverlay.selectionRect = {
        minX: Math.min(this.rectSelectStart.x, worldPt.x),
        minY: Math.min(this.rectSelectStart.y, worldPt.y),
        maxX: Math.max(this.rectSelectStart.x, worldPt.x),
        maxY: Math.max(this.rectSelectStart.y, worldPt.y),
      };
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (this.activeMode === 'lasso-draw') {
      const last = this.lassoPoints[this.lassoPoints.length - 1];
      if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 3) {
        this.lassoPoints.push(worldPt);
        this.engine.activeOverlay.lassoPath = this.lassoPoints;
        this.engine.invalidateActiveImmediate();
      }
      return;
    }

    if (this.activeMode === 'geo-vertex-drag' && this.draggingGeoBefore && this.draggingVertexId) {
      if (this.draggingGeoBefore.solid3d) {
        const updated3D = dragSolid3DAttachedPoint(
          this.draggingGeoBefore,
          this.draggingVertexId,
          worldPt
        );
        if (updated3D) {
          const baseSnapshot = this.elementsBeforeTransformSnapshot ?? this.engine.elements;
          const next = recomputeDependentGeometryElements(
            baseSnapshot.map((el) => (el.id === updated3D.id ? updated3D : el))
          );
          this.engine.setElements(next);
          this.syncSelectionUI();
          this.engine.invalidateActive();
        }
        return;
      }
      const snap = this.applySmartSnap(worldPt, true);
      this.engine.activeOverlay.snapIndicator = snap.snapped;
      const updatedMap = new Map<ElementId, GeometryElement>();
      for (const item of this.draggingCoincident) {
        let cur = item.before;
        for (const vid of item.vertexIds) {
          const constrained = moveConstrained2DVertex(
            cur,
            vid,
            snap.point,
            this.engine.elements
          );
          cur = constrained ?? moveGeometryVertex(cur, vid, snap.point);
        }
        updatedMap.set(cur.id, cur);
      }
      const next = recomputeDependentGeometryElements(
        this.engine.elements.map((el) => updatedMap.get(el.id) ?? el)
      );
      this.engine.setElements(next);
      this.syncSelectionUI();
      this.engine.invalidateActive();
      return;
    }

    if (this.activeMode === 'construct-drag') {
      this.refreshSnapCache();
      const snap = this.applySmartSnap(worldPt, true);
      const ptClamped = this.clampA4(snap.point);
      this.engine.activeOverlay.snapIndicator = snap.snapped;
      this.engine.activeOverlay.constructionHoverPoint = ptClamped;
      this.updateConstructionHoverPreview(ptClamped);
      this.engine.invalidateActiveImmediate();
      return;
    }

    if (
      this.activeMode === 'lasso-move' ||
      this.activeMode === 'lasso-scale' ||
      this.activeMode === 'lasso-rotate'
    ) {
      this.handleSelectionDrag(worldPt, e.shiftKey);
    }
  }

  private finishActivePenStrokeAtLastPoint(host: HTMLElement, activePen: ActivePenStroke): void {
    this.finalizeActivePenStroke(host, activePen, activePen.lastRawPoint);
  }

  private finalizeActivePenStroke(
    host: HTMLElement,
    activePen: ActivePenStroke,
    flushTarget: StrokePoint
  ): void {
    this.activePenStrokes.delete(activePen.pointerId);
    activePen.predictedPoints.length = 0;
    const flushed = activePen.stabilizer.flushTo(flushTarget);
    for (const fp of flushed) {
      const clamped = this.clampA4(fp, activePen.pad);
      activePen.rawPoints.push({ ...fp, x: clamped.x, y: clamped.y });
    }
    try {
      host.releasePointerCapture(activePen.pointerId);
    } catch {
      // Ignore
    }
    if (this.activePenStrokes.size === 0) {
      this.cancelHoldTimer();
      this.engine.activeOverlay.snapIndicator = null;
      this.engine.activeOverlay.penHoverCursor = null;
    }
    this.commitPenStroke(activePen);
    this.syncActiveStrokesOverlay();
    this.engine.invalidateActiveImmediate();
  }

  private handlePointerUp(host: HTMLElement, e: PointerEvent): void {
    this.pendingPenContacts.delete(e.pointerId);
    const activePen = this.activePenStrokes.get(e.pointerId);
    if (activePen) {
      if (
        e.pointerType === 'pen' &&
        e.pressure === 0 &&
        activePen.lastRawPoint.pressure > 0.05
      ) {
        this.finishActivePenStrokeAtLastPoint(host, activePen);
        return;
      }
      const upPt = this.getLocalScreenPoint(host, e);
      const upWorld = this.clampA4(this.engine.camera.screenToWorld(upPt.x, upPt.y), activePen.pad);
      this.finalizeActivePenStroke(host, activePen, {
        x: upWorld.x,
        y: upWorld.y,
        pressure: normalizePressure(e, activePen.lastRawPoint.pressure),
        t: e.timeStamp,
      });
      return;
    }

    if (
      e.pointerType === 'touch' &&
      this.shouldRouteTouchToGestures() &&
      e.pointerId !== this.activePointerId
    ) {
      if (this.activePointerId !== null && this.activeMode !== 'none') return;
      this.touchManager.handleTouchUp(e.pointerId);
      return;
    }

    if (e.pointerId !== this.activePointerId) return;

    this.activePointerId = null;
    this.cancelHoldTimer();
    try {
      host.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (this.activeMode === 'draw') {
      this.commitStroke();
    } else if (this.activeMode === 'laser') {
      this.laser.endStroke();
      this.engine.startLaserLoop();
    } else if (this.activeMode === 'curtain-drag' && this.curtainBefore) {
      const after = this.engine.elements.find((el) => el.id === this.curtainBefore!.id);
      if (after) {
        this.history.push({
          label: 'Kéo màn che',
          deltas: [{ type: 'update', before: [this.curtainBefore], after: [after] }],
        });
        this.config.onElementsChanged(this.engine.elements);
      }
      this.curtainBefore = null;
      this.curtainEdge = 'none';
    } else if (this.activeMode === 'shape-draw') {
      const upPt = this.getLocalScreenPoint(host, e);
      const upWorld = this.engine.camera.screenToWorld(upPt.x, upPt.y);
      const shapeId = this.config.getActiveBasicShape();
      const resolved = this.resolveShapeTargetPoint(upWorld, shapeId);
      const dragDistScreen = this.shapeDragStartScreen
        ? Math.hypot(
            upPt.x - this.shapeDragStartScreen.x,
            upPt.y - this.shapeDragStartScreen.y
          )
        : 0;
      const distWorld = Math.hypot(
        resolved.point.x - this.lineStartPoint.x,
        resolved.point.y - this.lineStartPoint.y
      );
      this.shapeDragStartScreen = null;
      if (dragDistScreen >= 8 && distWorld >= 8 / this.engine.camera.zoom) {
        this.engine.activeOverlay.constructionPoints = null;
        this.engine.activeOverlay.previewGeometry = this.buildShapePreview(
          this.lineStartPoint,
          resolved.point,
          e.shiftKey,
          e.altKey
        );
        this.commitPreviewGeometry();
      } else {
        // Click 1 tại chỗ -> giữ điểm đầu để người dùng di chuột xem trước và click lần 2 chọn điểm cuối
        this.shapeClickPendingOrigin = { ...this.lineStartPoint };
        this.engine.activeOverlay.previewGeometry = null;
        this.engine.activeOverlay.constructionPoints = [this.shapeClickPendingOrigin];
        this.engine.activeOverlay.constructionHoverPoint = { ...this.shapeClickPendingOrigin };
      }
    } else if (
      this.activeMode === 'shift-line' ||
      this.activeMode === 'ruler-draw' ||
      this.activeMode === 'set-square-draw' ||
      this.activeMode === 'protractor-draw' ||
      this.activeMode === 'ink-adjust'
    ) {
      this.commitPreviewGeometry();
    } else if (this.activeMode === 'compass-sweep') {
      this.commitCompassArc();
    } else if (this.activeMode === 'compass-pivot') {
      this.engine.activeOverlay.snapIndicator = null;
      this.engine.invalidateActive();
    } else if (this.activeMode === 'erase') {
      this.commitErase();
    } else if (this.activeMode === 'text-box-drag' && this.rectSelectStart) {
      const upPt = this.getLocalScreenPoint(host, e);
      const upWorld = this.clampA4(this.engine.camera.screenToWorld(upPt.x, upPt.y));
      const dragDistScreen = this.shapeDragStartScreen
        ? Math.hypot(
            upPt.x - this.shapeDragStartScreen.x,
            upPt.y - this.shapeDragStartScreen.y
          )
        : 0;
      const minX = Math.min(this.rectSelectStart.x, upWorld.x);
      const minY = Math.min(this.rectSelectStart.y, upWorld.y);
      const maxX = Math.max(this.rectSelectStart.x, upWorld.x);
      const maxY = Math.max(this.rectSelectStart.y, upWorld.y);
      const startOrigin = { ...this.rectSelectStart };
      this.rectSelectStart = null;
      this.shapeDragStartScreen = null;
      this.engine.activeOverlay.selectionRect = null;
      this.config.onOpenTextEditor?.(
        dragDistScreen >= 18 && maxX - minX >= 60
          ? {
              worldX: minX,
              worldY: minY,
              boxWidth: Math.round(maxX - minX),
              boxHeight: Math.max(40, Math.round(maxY - minY)),
            }
          : { worldX: startOrigin.x, worldY: startOrigin.y }
      );
    } else if (this.activeMode === 'rect-select') {
      this.commitRectSelect();
    } else if (this.activeMode === 'lasso-draw') {
      this.commitLassoLoop();
    } else if (this.activeMode === 'geo-vertex-drag') {
      this.commitVertexDrag();
    } else if (this.activeMode === 'construct-drag') {
      const upPt = this.getLocalScreenPoint(host, e);
      const upWorld = this.engine.camera.screenToWorld(upPt.x, upPt.y);
      const snap = this.applySmartSnap(upWorld, true);
      const endPt = this.clampA4(snap.point);
      const dragDistScreen = this.constructDragStartScreen
        ? Math.hypot(
            upPt.x - this.constructDragStartScreen.x,
            upPt.y - this.constructDragStartScreen.y
          )
        : 0;
      const distWorld =
        this.constructionPoints.length > 0
          ? Math.hypot(endPt.x - this.constructionPoints[0].x, endPt.y - this.constructionPoints[0].y)
          : 0;
      this.constructDragStartScreen = null;
      if (
        this.constructionPoints.length === 1 &&
        dragDistScreen >= 8 &&
        distWorld >= 8 / this.engine.camera.zoom
      ) {
        const constructId = this.config.getActiveConstructionTool();
        const pts = [this.constructionPoints[0], endPt];
        this.constructionPoints = [];
        this.engine.activeOverlay.constructionPoints = null;
        this.engine.activeOverlay.constructionHoverPoint = null;
        this.engine.activeOverlay.constructionPreviewElements = null;
        this.finalizeConstruction(constructId, pts);
        const meta = getConstructionToolMeta(constructId);
        this.config.onConstructionHint(
          `${meta.label}: ${meta.stepPrompts[0] ?? 'Đã dựng xong'}`
        );
      }
    } else if (
      this.activeMode === 'lasso-move' ||
      this.activeMode === 'lasso-scale' ||
      this.activeMode === 'lasso-rotate'
    ) {
      this.commitSelectionTransform();
    }

    this.engine.activeOverlay.snapIndicator = null;
    this.engine.activeOverlay.penHoverCursor = null;
    this.engine.invalidateActive();
    this.activeMode = 'none';
    const releaseWorld = this.engine.camera.screenToWorld(
      ...(() => {
        const p = this.getLocalScreenPoint(host, e);
        return [p.x, p.y] as const;
      })()
    );
    this.updateHoverCursor(host, releaseWorld, e.pointerType);
  }

  private handlePointerCancel(host: HTMLElement, e: PointerEvent): void {
    this.pendingPenContacts.delete(e.pointerId);
    if (this.activePenStrokes.has(e.pointerId)) {
      this.activePenStrokes.delete(e.pointerId);
      try {
        host.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (this.activePenStrokes.size === 0) {
        this.cancelHoldTimer();
        this.engine.activeOverlay.snapIndicator = null;
        this.engine.activeOverlay.penHoverCursor = null;
      }
      this.syncActiveStrokesOverlay();
      this.engine.invalidateActive();
      return;
    }
    if (e.pointerType === 'touch' && this.shouldRouteTouchToGestures()) {
      this.touchManager.handleTouchUp(e.pointerId);
      return;
    }

    if (e.pointerId !== this.activePointerId) return;
    if (this.activeMode === 'erase') {
      this.commitErase();
    }
    host.style.cursor = '';
    this.activePointerId = null;
    this.activeMode = 'none';
    this.constructDragStartScreen = null;
    this.shapeDragStartScreen = null;
    this.shapeClickPendingOrigin = null;
    this.cancelHoldTimer();
    this.compass.sweeping = false;
    this.engine.activeOverlay.stroke = null;
    this.engine.activeOverlay.eraserCursor = null;
    this.engine.activeOverlay.penHoverCursor = null;
    this.engine.activeOverlay.previewGeometry = null;
    this.engine.activeOverlay.constructionPoints = null;
    this.engine.activeOverlay.lassoPath = null;
    this.engine.activeOverlay.selectionRect = null;
    this.engine.activeOverlay.snapIndicator = null;
    this.engine.invalidateActive();
  }

  private handleDoubleClick(host: HTMLElement, e: MouseEvent): void {
    const rect = host.getBoundingClientRect();
    const worldPt = this.engine.camera.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    if (this.config.getTool() === 'construct') {
      const constructId = this.config.getActiveConstructionTool();
      const meta = getConstructionToolMeta(constructId);
      if (meta.variablePolygon && this.constructionPoints.length >= meta.requiredPoints) {
        const pts = [...this.constructionPoints];
        this.finalizeConstruction(constructId, pts);
        return;
      }
    }
    for (let i = this.engine.elements.length - 1; i >= 0; i--) {
      const el = this.engine.elements[i];
      if (
        el.type === 'latex' ||
        el.type === 'variation-table' ||
        el.type === 'function-graph' ||
        el.type === 'frame'
      ) {
        if (
          worldPt.x >= el.bbox.minX &&
          worldPt.x <= el.bbox.maxX &&
          worldPt.y >= el.bbox.minY &&
          worldPt.y <= el.bbox.maxY
        ) {
          this.config.onEditElement(el);
          return;
        }
      }
    }
  }

  private handleWheel(host: HTMLElement, e: WheelEvent): void {
    e.preventDefault();
    this.refreshHostRect(host);
    const pt = this.getLocalScreenPoint(host, e);
    if (!e.ctrlKey && !e.metaKey) {
      const worldPt = this.engine.camera.screenToWorld(pt.x, pt.y);
      const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
      if (this.ruler.visible && hitTestRuler(this.ruler, worldPt, this.engine.camera.zoom) !== 'none') {
        if (delta !== 0) {
          this.ruler.angleRad = rotateRulerAngleByWheelDelta(
            this.ruler.angleRad,
            delta,
            e.deltaMode,
            e.shiftKey
          );
          this.engine.invalidateActive();
        }
        return;
      }
      if (
        this.setSquare.visible &&
        hitTestSetSquare(this.setSquare, worldPt, this.engine.camera.zoom) !== 'none'
      ) {
        if (delta !== 0) {
          this.setSquare.angleRad = rotateRulerAngleByWheelDelta(
            this.setSquare.angleRad,
            delta,
            e.deltaMode,
            e.shiftKey
          );
          this.engine.invalidateActive();
        }
        return;
      }
      if (
        this.protractor.visible &&
        hitTestProtractor(this.protractor, worldPt, this.engine.camera.zoom) !== 'none'
      ) {
        if (delta !== 0) {
          this.protractor.angleRad = rotateRulerAngleByWheelDelta(
            this.protractor.angleRad,
            delta,
            e.deltaMode,
            e.shiftKey
          );
          this.engine.invalidateActive();
        }
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) {
      const unitScale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
      const normalizedDeltaY = e.deltaY * unitScale;
      if (normalizedDeltaY !== 0) {
        // Trackpad micro-pinch uses immediate 1:1 tracking; discrete mouse wheel ticks glide smoothly at 60fps
        const isTrackpadPinch = e.deltaMode === 0 && Math.abs(e.deltaY) < 28;
        if (isTrackpadPinch) {
          this.cancelZoomAnimation();
          const factor = Math.exp(-normalizedDeltaY * 0.0065);
          this.engine.camera.zoomByFactor(factor, pt.x, pt.y);
          this.config.onZoomChanged(this.engine.camera.zoom * 100);
          if (this.selectedIds.size > 0) this.syncSelectionUI();
          this.engine.invalidateAll();
        } else {
          // Scale discrete mouse wheel notches gently (~10-14% per tick) and cap oversized deltas
          const clampedDelta =
            Math.sign(normalizedDeltaY) * Math.min(Math.abs(normalizedDeltaY), 140);
          const factor = Math.exp(-clampedDelta * 0.00095);
          this.zoomByStep(factor, pt.x, pt.y);
        }
      }
      return;
    } else {
      this.cancelZoomAnimation();
      const unitScale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1;
      const normX = e.deltaX * unitScale;
      const normY = e.deltaY * unitScale;
      const dx = e.shiftKey ? -normY : -normX;
      const dy = e.shiftKey ? 0 : -normY;
      this.engine.camera.panByScreenDelta(dx, dy);
    }
    if (this.selectedIds.size > 0) {
      this.syncSelectionUI();
    }
    this.engine.invalidateAll();
  }

  public panByScreenDelta(dx: number, dy: number): void {
    this.cancelZoomAnimation();
    this.engine.camera.panByScreenDelta(dx, dy);
    if (this.selectedIds.size > 0) this.syncSelectionUI();
    this.engine.invalidateAll();
  }

  public cancelZoomAnimation(): void {
    if (this.zoomAnimHandle !== null) {
      this.zoomAnimHandle.cancel();
      this.zoomAnimHandle = null;
    }
    this.zoomTarget = null;
    if (!this.rightInsetAnimHandle && this.engine.deferPdfTierRequests) {
      this.engine.deferPdfTierRequests = false;
      this.engine.invalidateCommitted();
    }
  }

  public cancelRightInsetAnimation(): void {
    if (this.rightInsetAnimHandle !== null) {
      this.rightInsetAnimHandle.cancel();
      this.rightInsetAnimHandle = null;
    }
    if (!this.zoomAnimHandle && this.engine.deferPdfTierRequests) {
      this.engine.deferPdfTierRequests = false;
      this.engine.invalidateCommitted();
    }
  }

  public setRightSidebarInsetAnimated(targetInsetPx: number): void {
    this.cancelZoomAnimation();
    this.cancelRightInsetAnimation();
    const cam = this.engine.camera;
    const clampedTargetInset = Math.max(0, targetInsetPx);
    const startInset = cam.rightInsetPx;
    const startZoom = cam.zoom;
    const startCenterWorldY = cam.y + (cam.viewportHeight / 2) / cam.zoom;

    let targetZoom = startZoom;
    if (clampedTargetInset > 0) {
      if (startInset <= 0.5) {
        this.preRightInsetZoom = startZoom;
      }
      if (this.engine.spaceMode === 'a4-vertical') {
        const openW = Math.max(200, cam.viewportWidth - cam.leftInsetPx - clampedTargetInset);
        const fitOpenZoom = clampZoom(openW / A4_PAGE_WIDTH);
        if (A4_PAGE_WIDTH * startZoom > openW - 2) {
          targetZoom = fitOpenZoom;
        }
      }
    } else if (this.preRightInsetZoom !== null) {
      targetZoom = clampZoom(this.preRightInsetZoom);
      this.preRightInsetZoom = null;
    }

    if (
      Math.abs(clampedTargetInset - startInset) < 0.5 &&
      Math.abs(targetZoom - startZoom) < 0.001
    ) {
      cam.setRightInsetPx(clampedTargetInset);
      if (this.selectedIds.size > 0) this.syncSelectionUI();
      this.engine.invalidateAll();
      return;
    }

    const durationMs = 220;
    let elapsedMs = 0;
    this.engine.deferPdfTierRequests = true;

    this.rightInsetAnimHandle = startPacedRafLoop((_now, dtSec) => {
      elapsedMs += Math.max(4, Math.min(50, dtSec * 1000));
      const progress = Math.min(1, elapsedMs / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);

      const nextInset = startInset + (clampedTargetInset - startInset) * eased;
      const nextZoom = clampZoom(startZoom + (targetZoom - startZoom) * eased);
      const nextY = Math.max(0, startCenterWorldY - (cam.viewportHeight / 2) / nextZoom);

      cam.rightInsetPx = nextInset;
      cam.applyState({ x: cam.x, y: nextY, zoom: nextZoom });
      if (this.selectedIds.size > 0) this.syncSelectionUI();

      if (progress >= 1) {
        this.rightInsetAnimHandle = null;
        this.engine.deferPdfTierRequests = false;
        this.config.onZoomChanged(cam.zoom * 100);
        this.engine.invalidateAll();
        return false;
      }
      this.engine.invalidateAll();
      return true;
    });
  }

  public zoomByStep(factor: number, screenX?: number, screenY?: number): void {
    this.preRightInsetZoom = null;
    const cx = screenX ?? (this.engine.camera.viewportWidth - this.engine.camera.rightInsetPx) / 2;
    const cy = screenY ?? this.engine.camera.viewportHeight / 2;
    const baseZoom = this.zoomTarget ?? this.engine.camera.zoom;
    this.zoomTarget = clampZoom(baseZoom * factor);
    this.zoomAnchorScreen = { x: cx, y: cy };
    this.scheduleZoomGlide();
  }

  private scheduleZoomGlide(): void {
    if (this.zoomAnimHandle !== null) return;
    this.engine.deferPdfTierRequests = true;
    this.zoomAnimHandle = startPacedRafLoop((_now, dtSec) => {
      if (this.zoomTarget === null) {
        this.zoomAnimHandle = null;
        this.engine.deferPdfTierRequests = false;
        return false;
      }
      const cur = this.engine.camera.zoom;
      const diff = this.zoomTarget - cur;
      let shouldContinue = false;
      if (Math.abs(diff) <= 0.0012) {
        this.engine.camera.zoomAtScreenPoint(
          this.zoomTarget,
          this.zoomAnchorScreen.x,
          this.zoomAnchorScreen.y
        );
        this.zoomTarget = null;
        this.zoomAnimHandle = null;
        this.engine.deferPdfTierRequests = false;
      } else {
        const alpha = Math.max(0.24, Math.min(0.85, 1 - Math.pow(0.015, dtSec * 12)));
        this.engine.camera.zoomAtScreenPoint(
          cur + diff * alpha,
          this.zoomAnchorScreen.x,
          this.zoomAnchorScreen.y
        );
        shouldContinue = true;
      }
      if (!shouldContinue) {
        this.config.onZoomChanged(this.engine.camera.zoom * 100);
      }
      if (this.selectedIds.size > 0) {
        this.syncSelectionUI();
      }
      this.engine.invalidateAll();
      return shouldContinue;
    });
  }

  private updatePreviewLine(a: Point, b: Point): void {
    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const geo: GeometryElement = {
      id: generateId('geo'),
      type: 'geometry',
      kind: 'polyline',
      zIndex: maxZ + 1,
      vertices: [
        { id: 'v0', x: a.x, y: a.y },
        { id: 'v1', x: b.x, y: b.y },
      ],
      edges: [{ from: 'v0', to: 'v1', dashed: this.activeStrokeDashed }],
      color:
        this.activeStrokeTool === 'highlighter'
          ? this.config.getHighlighterColor()
          : this.config.getPenColor(),
      strokeWidth:
        this.activeStrokeTool === 'highlighter'
          ? this.config.getHighlighterSize()
          : this.config.getPenSize(),
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    geo.bbox = recomputeElementBBox(geo);
    this.engine.activeOverlay.previewGeometry = geo;
  }

  private updateProtractorArcPreview(): void {
    const delta = this.protractorSweepCurrentRad - this.protractorSweepStartRad;
    if (Math.abs(delta) < 0.02) {
      this.engine.activeOverlay.previewGeometry = null;
      return;
    }
    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const startAngle = delta >= 0 ? this.protractorSweepStartRad : this.protractorSweepCurrentRad;
    const endAngle = delta >= 0 ? this.protractorSweepCurrentRad : this.protractorSweepStartRad;
    const geo: GeometryElement = {
      id: generateId('geo'),
      type: 'geometry',
      kind: 'arc',
      zIndex: maxZ + 1,
      vertices: [{ id: 'c0', x: this.protractor.cx, y: this.protractor.cy }],
      edges: [],
      arcs: [
        {
          centerId: 'c0',
          rx: this.protractor.radius,
          ry: this.protractor.radius,
          rotation: 0,
          startAngle,
          endAngle,
          dashed: this.activeStrokeDashed,
        },
      ],
      color:
        this.activeStrokeTool === 'highlighter'
          ? this.config.getHighlighterColor()
          : this.config.getPenColor(),
      strokeWidth:
        this.activeStrokeTool === 'highlighter'
          ? this.config.getHighlighterSize()
          : this.config.getPenSize(),
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    geo.bbox = recomputeElementBBox(geo);
    this.engine.activeOverlay.previewGeometry = geo;
  }

  private updateConstructionHoverPreview(hoverPt: Point): void {
    const constructId = this.config.getActiveConstructionTool();
    const meta = getConstructionToolMeta(constructId);
    const pts = [...this.constructionPoints, hoverPt];
    const color = this.config.getPenColor();
    const strokeWidth = this.config.getPenSize();
    const showNewLabels = this.config.getShapeShowNewPointLabels
      ? this.config.getShapeShowNewPointLabels()
      : true;
    const autoIncrement = this.config.getShapeAutoLabelPoints();
    let existingMeta: ReturnType<typeof collectExistingPointMeta> | undefined;
    if (showNewLabels && autoIncrement) {
      if (this.hoverPointMetaElementsRef !== this.engine.elements) {
        this.hoverPointMetaElementsRef = this.engine.elements;
        this.hoverPointMeta = collectExistingPointMeta(this.engine.elements);
      }
      existingMeta = this.hoverPointMeta;
    }

    if (meta.variablePolygon) {
      this.lastConstructHoverKey = '';
      if (constructId === 'bezier-control' && pts.length >= 2) {
        const res = executeConstruction({
          toolId: constructId,
          points: pts,
          color,
          strokeWidth,
          zIndex: 1,
          showVertexDots: true,
          autoHiddenDashed: this.config.getShapeAutoHiddenDashed(),
          showNewPointLabels: showNewLabels,
          dashed: this.config.getDashedMode(),
          existingElements: this.engine.elements,
        });
        const geos = res.elements.filter((el): el is GeometryElement => el.type === 'geometry');
        if (geos.length > 0) {
          this.engine.activeOverlay.constructionPreviewElements = geos;
          return;
        }
      }
      const rawVertices = pts.map((p, idx) => ({ id: `p${idx}`, x: p.x, y: p.y }));
      const vertices = showNewLabels
        ? applyLabels(rawVertices, 0, existingMeta?.labeledPoints, existingMeta?.usedLabels)
        : rawVertices;
      const edges = pts
        .slice(0, -1)
        .map((_, idx) => ({ from: `p${idx}`, to: `p${idx + 1}`, dashed: this.config.getDashedMode() }));
      if (!meta.openPolyline && pts.length >= 3) {
        edges.push({ from: `p${pts.length - 1}`, to: 'p0', dashed: this.config.getDashedMode() });
      }
      const poly: GeometryElement = {
        id: '__preview_poly__',
        type: 'geometry',
        kind: meta.openPolyline ? 'polyline' : 'polygon',
        zIndex: 1,
        vertices,
        edges,
        color,
        strokeWidth,
        showVertexDots: true,
        bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      };
      poly.bbox = recomputeElementBBox(poly);
      this.engine.activeOverlay.constructionPreviewElements = [poly];
      return;
    }

    if (pts.length === meta.requiredPoints) {
      const res = executeConstruction({
        toolId: constructId,
        points: pts,
        paramValue: meta.paramDefault,
        color,
        strokeWidth,
        zIndex: 1,
        showVertexDots: true,
        autoHiddenDashed: this.config.getShapeAutoHiddenDashed(),
        autoLabelStartIndex: showNewLabels ? 0 : undefined,
        showNewPointLabels: showNewLabels,
        dashed: this.config.getDashedMode(),
        existingLabeledPoints: existingMeta?.labeledPoints,
        usedLabels: existingMeta?.usedLabels,
        existingElements: this.engine.elements,
      });
      const geos = res.elements.filter(
        (el): el is GeometryElement => el.type === 'geometry'
      );
      this.engine.activeOverlay.constructionPreviewElements = geos.length > 0 ? geos : null;
      return;
    }

    // Intermediate guide polyline through picked points up to hoverPt
    const rawVertices = pts.map((p, idx) => ({ id: `g${idx}`, x: p.x, y: p.y }));
    const vertices = showNewLabels
      ? applyLabels(rawVertices, 0, existingMeta?.labeledPoints, existingMeta?.usedLabels)
      : rawVertices;
    const edges = pts
      .slice(0, -1)
      .map((_, idx) => ({ from: `g${idx}`, to: `g${idx + 1}`, dashed: true }));
    const guide: GeometryElement = {
      id: '__preview_guide__',
      type: 'geometry',
      kind: 'polyline',
      zIndex: 1,
      vertices,
      edges,
      color,
      strokeWidth,
      showVertexDots: true,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    guide.bbox = recomputeElementBBox(guide);
    this.engine.activeOverlay.constructionPreviewElements = [guide];
  }

  private isTwoPointDraggableTool(toolId: ConstructionToolId): boolean {
    return (
      toolId === 'segment-2pt' ||
      toolId === 'line-2pt' ||
      toolId === 'ray-2pt' ||
      toolId === 'opposite-ray' ||
      toolId === 'circle-center-pt' ||
      toolId === 'vector-2pt' ||
      toolId === 'semicircle' ||
      toolId === 'integral-region'
    );
  }

  private handleConstructDown(worldPt: Point, screenPt?: Point): void {
    const constructId = this.config.getActiveConstructionTool();
    if (constructId === 'pan-view') {
      this.activeMode = 'pan';
      return;
    }
    if (constructId === 'move-point') {
      if (this.tryBeginSelectedHandleEdit(worldPt, true)) {
        return;
      }
      const vertexHit = this.findGeometryVertexAtPoint(worldPt, 16 / this.engine.camera.zoom);
      if (vertexHit) {
        this.selectedIds = new Set([vertexHit.el.id]);
        this.beginVertexDrag(vertexHit.el, vertexHit.vertexId);
        this.syncSelectionUI();
        this.engine.invalidateActive();
        return;
      }
      this.handleLassoDown(worldPt);
      return;
    }

    this.refreshSnapCache();
    const snap = this.applySmartSnap(worldPt, true);
    if (!this.isInsideA4(snap.point)) return;
    const meta = getConstructionToolMeta(constructId);

    if (meta.variablePolygon) {
      this.lastConstructHoverKey = '';
      const tol = 14 / this.engine.camera.zoom;
      if (this.constructionPoints.length >= meta.requiredPoints) {
        const first = this.constructionPoints[0];
        const last = this.constructionPoints[this.constructionPoints.length - 1];
        const hitFirst = Math.hypot(snap.point.x - first.x, snap.point.y - first.y) <= tol;
        const hitLast =
          Boolean(meta.openPolyline) &&
          Math.hypot(snap.point.x - last.x, snap.point.y - last.y) <= tol;
        if (hitFirst || hitLast) {
          const pts =
            hitFirst && !hitLast && constructId === 'bezier-control' && this.constructionPoints.length >= 3
              ? [...this.constructionPoints, first]
              : [...this.constructionPoints];
          this.finalizeConstruction(constructId, pts);
          return;
        }
      }
      this.constructionPoints.push(snap.point);
      this.engine.activeOverlay.constructionPoints = [...this.constructionPoints];
      this.updateConstructionHoverPreview(snap.point);
      this.engine.invalidateActive();
      this.config.onConstructionHint(
        meta.openPolyline
          ? `${meta.label}: Đã chọn ${this.constructionPoints.length} điểm — chạm lại điểm đầu/cuối để kết thúc`
          : `${meta.label}: Đã chọn ${this.constructionPoints.length} đỉnh — chạm lại đỉnh đầu để khép kín`
      );
      return;
    }

    this.constructionPoints.push(snap.point);
    if (this.constructionPoints.length >= meta.requiredPoints) {
      const pts = [...this.constructionPoints];
      this.constructionPoints = [];
      this.engine.activeOverlay.constructionPoints = null;
      this.engine.activeOverlay.constructionPreviewElements = null;
      this.engine.invalidateActive();

      if (meta.paramLabel) {
        this.config.onRequestConstructionParam({
          toolId: constructId,
          label: meta.paramLabel,
          defaultValue: meta.paramDefault ?? '1',
          points: pts,
        });
      } else {
        this.finalizeConstruction(constructId, pts);
      }
      return;
    }

    this.engine.activeOverlay.constructionPoints = [...this.constructionPoints];
    this.updateConstructionHoverPreview(snap.point);
    if (
      this.constructionPoints.length === 1 &&
      this.isTwoPointDraggableTool(constructId) &&
      !meta.paramLabel &&
      screenPt
    ) {
      this.activeMode = 'construct-drag';
      this.constructDragStartScreen = screenPt;
    }
    this.engine.invalidateActive();
    const nextHint = meta.stepPrompts[this.constructionPoints.length] ?? meta.stepPrompts[0];
    this.config.onConstructionHint(`${meta.label}: ${nextHint}`);
  }

  private commitPreviewGeometry(): void {
    const geo = this.engine.activeOverlay.previewGeometry;
    const wasShapeDraw = this.activeMode === 'shape-draw';
    this.engine.activeOverlay.previewGeometry = null;
    this.adjustedVertexId = null;
    this.rawPoints = [];

    if (!geo) return;
    // Ignore tiny accidental zero-length segments
    if (geo.edges.length === 1 && geo.vertices.length === 2 && !geo.arcs?.length) {
      const len = Math.hypot(
        geo.vertices[1].x - geo.vertices[0].x,
        geo.vertices[1].y - geo.vertices[0].y
      );
      if (len < 4) return;
    }

    if (
      (this.config.getShapeShowNewPointLabels
        ? this.config.getShapeShowNewPointLabels()
        : true) &&
      this.config.getShapeAutoLabelPoints() &&
      wasShapeDraw
    ) {
      this.autoLabelIndex += countLabelableVertices(geo);
    }

    const toAdd =
      wasShapeDraw && this.shouldAutoUngroupBasicShape(geo)
        ? ungroupGeometryElement(geo)
        : [geo];

    const next = [...this.engine.elements, ...toAdd];
    this.history.push({
      label: 'Hình học',
      deltas: [{ type: 'add', elements: toAdd }],
    });
    this.engine.setElements(next);
    if (wasShapeDraw) {
      // Single piece stays selected for direct move/resize; decomposed multi-edge shapes
      // remain immediately individually clickable by edge just like construction tools.
      this.selectedIds = toAdd.length === 1 ? new Set([toAdd[0].id]) : new Set();
      this.syncSelectionUI();
    }
    this.config.onElementsChanged(next);
    if (wasShapeDraw) {
      this.config.onShapeCommitted?.();
    }
  }

  private commitCompassArc(): void {
    this.compass.sweeping = false;
    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const dashed = this.config.getDashedMode() || this.config.isAltDashed();
    const arcGeo = buildCompassArcGeometry(
      this.compass,
      this.config.getPenColor(),
      this.config.getPenSize(),
      dashed,
      maxZ + 1
    );
    if (!arcGeo) return;
    const next = [...this.engine.elements, arcGeo];
    this.history.push({
      label: 'Vẽ cung tròn (Compa)',
      deltas: [{ type: 'add', elements: [arcGeo] }],
    });
    this.engine.setElements(next);
    this.selectedIds = new Set([arcGeo.id]);
    this.syncSelectionUI();
    this.config.onElementsChanged(next);
  }

  private resetHoldTimer(anchor: Point): void {
    this.cancelHoldTimer();
    this.holdAnchorPoint = { ...anchor };
    this.holdTimerId = window.setTimeout(() => {
      this.triggerInkToShape();
    }, 450);
  }

  private cancelHoldTimer(): void {
    if (this.holdTimerId !== null) {
      window.clearTimeout(this.holdTimerId);
      this.holdTimerId = null;
    }
  }

  private resolveInkAdjustVertexTarget(
    geo: GeometryElement,
    vertexId: string,
    cursorPt: Point
  ): { point: Point; snapIndicator: SnapTarget | null } {
    const snap = this.applySmartSnap(cursorPt);
    if (snap.snapped) {
      return { point: this.clampA4(snap.point), snapIndicator: snap.snapped };
    }

    if (geo.kind === 'polyline' && geo.vertices.length === 2) {
      const anchor = geo.vertices.find((v) => v.id !== vertexId);
      if (anchor) {
        const angleSnap = snapLineToCardinal45(
          anchor,
          cursorPt,
          3,
          12 / this.engine.camera.zoom
        );
        if (angleSnap.snappedAngleDeg !== null) {
          return {
            point: this.clampA4(angleSnap.point),
            snapIndicator: null,
          };
        }
      }
    }

    return { point: this.clampA4(cursorPt), snapIndicator: null };
  }

  private triggerInkToShape(): void {
    if (this.activePenStrokes.size !== 1) return;
    const only = Array.from(this.activePenStrokes.values())[0];
    if (!only || only.tool !== 'pen' || only.rawPoints.length < 4) return;
    this.cancelHoldTimer();

    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const res = recognizeInkToShape(
      only.rawPoints,
      only.color,
      only.size,
      only.dashed,
      maxZ + 1
    );

    if (!res.recognized || !res.element) return;

    // Snap recognized vertices to nearby geometry if SmartSnap is enabled
    const geo = res.element;
    if (this.config.getSnapEnabled() && this.snapCache.length > 0 && geo.kind !== 'ellipse') {
      geo.vertices = geo.vertices.map((v) => {
        const s = this.applySmartSnap(v);
        return { ...v, x: s.point.x, y: s.point.y };
      });
      geo.bbox = recomputeElementBBox(geo);
    }

    // Find closest vertex to current pen tip so user can immediately tweak shape before lifting
    const tip = only.rawPoints[only.rawPoints.length - 1];
    let nearestId: string | null = null;
    let bestD = Infinity;
    for (const v of geo.vertices) {
      const d = Math.hypot(tip.x - v.x, tip.y - v.y);
      if (d < bestD) {
        bestD = d;
        nearestId = v.id;
      }
    }
    this.adjustedVertexId = nearestId;
    if (nearestId && geo.kind === 'polyline' && geo.vertices.length === 2) {
      const nearestVertex = geo.vertices.find((v) => v.id === nearestId);
      if (nearestVertex) {
        const resolved = this.resolveInkAdjustVertexTarget(geo, nearestId, nearestVertex);
        geo.vertices = geo.vertices.map((v) =>
          v.id === nearestId ? { ...v, x: resolved.point.x, y: resolved.point.y } : v
        );
        geo.bbox = recomputeElementBBox(geo);
        this.engine.activeOverlay.snapIndicator = resolved.snapIndicator;
      }
    }
    this.activePenStrokes.delete(only.pointerId);
    this.syncActiveStrokesOverlay();
    this.activePointerId = only.pointerId;
    this.activeStrokeTool = only.tool;
    this.activeStrokeDashed = only.dashed;
    this.activeMode = 'ink-adjust';
    this.engine.activeOverlay.previewGeometry = geo;
    this.engine.invalidateActive();
    this.config.onToast(`Đã nắn: ${res.shapeName}`);
  }

  public getActivePenStrokeCount(): number {
    return this.activePenStrokes.size;
  }

  private shouldRouteTouchToGestures(): boolean {
    if (this.config.getMultiPenMode?.()) return false;
    return this.config.getPalmRejection();
  }

  private beginConcurrentPenStroke(
    host: HTMLElement,
    e: PointerEvent,
    worldPt: Point,
    strokeTool: 'pen' | 'highlighter'
  ): void {
    if (!this.isInsideA4(worldPt)) {
      return;
    }

    try {
      host.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    const dashed =
      strokeTool === 'pen' &&
      (this.config.getDashedMode() || this.config.isAltDashed() || e.altKey);
    const color =
      strokeTool === 'highlighter' ? this.config.getHighlighterColor() : this.config.getPenColor();
    const size =
      strokeTool === 'highlighter' ? this.config.getHighlighterSize() : this.config.getPenSize();
    const pad =
      strokeTool === 'highlighter' ? Math.min(8, size * 0.25) : Math.min(4, size * 0.35);
    const clampedStart = this.clampA4(worldPt, pad);

    const stabilizer = new StrokeStabilizer(
      e.pointerType === 'mouse'
        ? 0
        : strokeTool === 'highlighter'
          ? 36
          : this.config.getStabilizerLevel()
    );
    const first = stabilizer.filterPoint({
      x: clampedStart.x,
      y: clampedStart.y,
      pressure: normalizePressure(e),
      t: e.timeStamp,
    });

    const isDarkBg = BACKGROUND_PRESETS[this.engine.background.preset]?.isDark ?? true;
    const pressureSensitivity =
      strokeTool === 'pen' ? (this.config.getPressureSensitivity?.() ?? 0.8) : undefined;
    const penStyle: PenNibStyle =
      strokeTool === 'pen' ? (this.config.getPenStyle?.() ?? 'standard') : 'standard';
    const fountainContrast =
      strokeTool === 'pen' && penStyle === 'fountain'
        ? (this.config.getFountainContrast?.() ?? 1)
        : undefined;
    const rawPoints: StrokePoint[] = [first];
    const predictedPoints: StrokePoint[] = [];
    const preview: ActiveStrokePreview = {
      tool: strokeTool,
      points: rawPoints,
      predictedPoints,
      color,
      size,
      opacity: strokeTool === 'highlighter' ? this.getHighlighterInkOpacity() : 1,
      dashed,
      pressureEnabled: strokeTool === 'pen' ? this.config.getPressureEnabled() : false,
      pressureSensitivity,
      penStyle,
      fountainContrast,
      isDarkBg,
    };
    const entry: ActivePenStroke = {
      pointerId: e.pointerId,
      tool: strokeTool,
      color,
      size,
      dashed,
      pressureEnabled: preview.pressureEnabled,
      pressureSensitivity,
      penStyle,
      fountainContrast,
      isDarkBg,
      stabilizer,
      rawPoints,
      predictedPoints,
      preview,
      lastRawPoint: first,
      pad,
    };

    this.activePenStrokes.set(e.pointerId, entry);
    this.engine.activeOverlay.snapIndicator = null;
    if (e.pointerType === 'pen') {
      this.updateActiveStylusCursor(e.pointerType, clampedStart, true, color, strokeTool);
    }

    if (this.activePenStrokes.size === 1 && strokeTool === 'pen' && this.config.getInkToShapeEnabled()) {
      this.resetHoldTimer(clampedStart);
    } else {
      this.cancelHoldTimer();
    }

    this.syncActiveStrokesOverlay();
    this.engine.invalidateActiveImmediate();
  }

  private syncActiveStrokesOverlay(): void {
    const count = this.activePenStrokes.size;
    if (count === 0) {
      this.engine.activeOverlay.stroke = null;
      this.engine.activeOverlay.extraStrokes = [];
      return;
    }
    let idx = 0;
    const extras: ActiveStrokePreview[] = [];
    for (const entry of this.activePenStrokes.values()) {
      if (idx === 0) {
        this.engine.activeOverlay.stroke = entry.preview;
      } else {
        extras.push(entry.preview);
      }
      idx += 1;
    }
    this.engine.activeOverlay.extraStrokes = extras;
  }

  private commitPenStroke(entry: ActivePenStroke): void {
    if (entry.rawPoints.length === 0) return;

    let finalPoints = entry.rawPoints;
    let straightened = false;
    if (entry.tool === 'highlighter' && this.config.getHighlighterStraighten()) {
      const res = maybeStraightenHighlighter(entry.rawPoints);
      finalPoints = res.points;
      straightened = res.straightened;
    }

    if (
      entry.tool === 'pen' &&
      !entry.dashed &&
      (this.config.getScribbleEraseEnabled?.() ?? true)
    ) {
      const scribbleTargets = findScribbleEraseTargetIds(
        finalPoints,
        this.engine.elements,
        entry.size * 0.5 + 1.5 / Math.max(0.5, this.engine.camera.zoom)
      );
      if (scribbleTargets.length > 0) {
        const deletedIds = new Set(scribbleTargets);
        const removed = this.engine.elements.filter((el) => deletedIds.has(el.id));
        const beforeUpdated: BoardElement[] = [];
        const afterUpdated: BoardElement[] = [];
        const next = this.engine.elements
          .filter((el) => !deletedIds.has(el.id))
          .map((el) => {
            if (
              (el.type !== 'geometry' && el.type !== 'latex') ||
              !el.constraints ||
              el.constraints.length === 0
            ) {
              return el;
            }
            const filtered = cleanupConstraintsForDeletedIds(
              el.constraints,
              deletedIds,
              this.engine.elements
            );
            if (filtered === el.constraints) return el;
            if (
              filtered &&
              el.constraints.length === filtered.length &&
              filtered.every((item, idx) => item === el.constraints![idx])
            ) {
              return el;
            }
            const cleaned = {
              ...el,
              constraints: filtered,
            } as BoardElement;
            beforeUpdated.push(el);
            afterUpdated.push(cleaned);
            return cleaned;
          });
        for (const id of deletedIds) {
          this.selectedIds.delete(id);
        }
        const deltas: (
          | { type: 'remove'; elements: BoardElement[] }
          | { type: 'update'; before: BoardElement[]; after: BoardElement[] }
        )[] = [{ type: 'remove', elements: removed }];
        if (afterUpdated.length > 0) {
          deltas.push({ type: 'update', before: beforeUpdated, after: afterUpdated });
        }
        this.history.push({
          label: 'Xoáy tô xóa đối tượng',
          deltas,
        });
        this.engine.setElements(next);
        this.syncSelectionUI();
        this.engine.invalidateActive();
        this.config.onElementsChanged(next);
        this.config.onToast(`Đã xóa ${removed.length} đối tượng`);
        return;
      }
    }

    const maxZ = this.engine.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const stroke: StrokeElement = {
      id: generateId('str'),
      type: 'stroke',
      tool: entry.tool,
      zIndex: maxZ + 1,
      points: finalPoints,
      color: entry.color,
      size: entry.size,
      opacity: entry.tool === 'highlighter' ? entry.preview.opacity : 1,
      dashed: entry.dashed,
      pressureEnabled: entry.pressureEnabled,
      pressureSensitivity: entry.pressureSensitivity,
      penStyle: entry.penStyle,
      fountainContrast: entry.fountainContrast,
      straightened,
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
    stroke.bbox = recomputeElementBBox(stroke);

    const next = this.engine.appendCommittedElement(stroke);
    this.history.push({
      label: entry.tool === 'highlighter' ? 'Dạ quang' : 'Nét viết',
      deltas: [{ type: 'add', elements: [stroke] }],
    });
    this.config.onElementsChanged(next);
  }

  private commitStroke(): void {
    this.engine.activeOverlay.stroke = null;
    this.engine.invalidateActive();

    if (this.rawPoints.length === 0) return;

    const tool = this.activeStrokeTool;
    const color =
      tool === 'highlighter' ? this.config.getHighlighterColor() : this.config.getPenColor();
    const size =
      tool === 'highlighter' ? this.config.getHighlighterSize() : this.config.getPenSize();
    const pressureEnabled = tool === 'pen' ? this.config.getPressureEnabled() : false;
    const pressureSensitivity =
      tool === 'pen' ? (this.config.getPressureSensitivity?.() ?? 0.8) : undefined;
    const penStyle: PenNibStyle =
      tool === 'pen' ? (this.config.getPenStyle?.() ?? 'standard') : 'standard';
    const fountainContrast =
      tool === 'pen' && penStyle === 'fountain'
        ? (this.config.getFountainContrast?.() ?? 1)
        : undefined;
    const isDarkBg = BACKGROUND_PRESETS[this.engine.background.preset]?.isDark ?? true;
    const fallbackEntry: ActivePenStroke = {
      pointerId: -1,
      tool,
      color,
      size,
      dashed: this.activeStrokeDashed,
      pressureEnabled,
      pressureSensitivity,
      penStyle,
      fountainContrast,
      isDarkBg,
      stabilizer: this.stabilizer,
      rawPoints: this.rawPoints,
      predictedPoints: [],
      preview: {
        tool,
        points: this.rawPoints,
        color,
        size,
        opacity: tool === 'highlighter' ? this.getHighlighterInkOpacity() : 1,
        dashed: this.activeStrokeDashed,
        pressureEnabled,
        pressureSensitivity,
        penStyle,
        fountainContrast,
        isDarkBg,
      },
      lastRawPoint: this.rawPoints[this.rawPoints.length - 1],
      pad: 0,
    };
    this.commitPenStroke(fallbackEntry);
    this.rawPoints = [];
  }

  private runEraserStep(worldPt: Point, mode: EraserMode): void {
    const worldRadius = this.config.getEraserRadius() / this.engine.camera.zoom;
    const recentSegment =
      this.eraserTrail.length >= 2
        ? [this.eraserTrail[this.eraserTrail.length - 2], worldPt]
        : [worldPt];

    const res =
      mode === 'stroke'
        ? applyStrokeEraser(this.engine.elements, recentSegment, worldRadius)
        : applyPrecisionEraser(this.engine.elements, recentSegment, worldRadius);

    if (res.removed.length > 0 || res.added.length > 0) {
      const affectedBoxes = [...res.removed, ...res.added].map((el) => el.bbox);
      const merged = affectedBoxes.length > 0 ? mergeBBoxes(affectedBoxes) : null;
      const pad = worldRadius + 24;
      const dirtyBox = merged
        ? {
            minX: merged.minX - pad,
            minY: merged.minY - pad,
            maxX: merged.maxX + pad,
            maxY: merged.maxY + pad,
          }
        : null;
      this.engine.updateElementsRegion(res.nextElements, dirtyBox);
    }
  }

  private commitErase(): void {
    this.engine.activeOverlay.eraserCursor = null;
    this.engine.invalidateActive();

    if (!this.eraseBeforeSnapshot) return;
    const beforeMap = new Map(this.eraseBeforeSnapshot.map((e) => [e.id, e]));
    const afterMap = new Map(this.engine.elements.map((e) => [e.id, e]));

    const removed = this.eraseBeforeSnapshot.filter((e) => !afterMap.has(e.id));
    const added = this.engine.elements.filter((e) => !beforeMap.has(e.id));

    if (removed.length > 0 || added.length > 0) {
      this.history.push({
        label: 'Tẩy',
        deltas: [{ type: 'replace', removed, added }],
      });
      this.config.onElementsChanged(this.engine.elements);
    }
    this.eraseBeforeSnapshot = null;
    this.eraserTrail = [];
  }

  private tryBeginSelectedHandleEdit(
    worldPt: Point,
    includeInteriorMove: boolean,
    isTouch = false
  ): boolean {
    if (this.selectedIds.size === 1) {
      const single = this.engine.elements.find((el) => this.selectedIds.has(el.id));
      if (single?.type === 'geometry' && !single.locked) {
        const tol = (isTouch ? 24 : 15) / this.engine.camera.zoom;
        if (!isStandalonePointElement(single)) {
          const hitPoint = this.findStandalonePointAtPoint(
            worldPt,
            (isTouch ? 20 : 12) / this.engine.camera.zoom
          );
          if (hitPoint) {
            this.selectedIds = new Set([hitPoint.el.id]);
            this.beginVertexDrag(hitPoint.el, hitPoint.vertexId);
            this.syncSelectionUI();
            this.engine.invalidateActive();
            return true;
          }
        }
        const handles = single.solid3d
          ? (single.solid3d.attachedPoints ?? [])
              .filter((p) => p.kind === 'edge-ratio')
              .map((p) => single.vertices.find((v) => v.id === p.id))
              .filter((v): v is NonNullable<typeof v> => Boolean(v))
          : getEditableGeometryHandles(single);
        for (const v of handles) {
          if (Math.hypot(worldPt.x - v.x, worldPt.y - v.y) <= tol) {
            this.beginVertexDrag(single, v.id);
            return true;
          }
        }
      }
    }

    const selBBox = getSelectionBBox(this.engine.elements, this.selectedIds);
    if (selBBox) {
      const hitHandle = this.hitTestSelectionHandle(selBBox, worldPt, isTouch);
      if (hitHandle === 'rotate') {
        this.activeMode = 'lasso-rotate';
        this.beginSelectionTransform(selBBox, worldPt);
        return true;
      }
      if (hitHandle !== 'none') {
        this.activeMode = 'lasso-scale';
        this.scaleCornerSign = hitHandle;
        this.beginSelectionTransform(selBBox, worldPt);
        return true;
      }
      if (this.selectedIds.size > 1) {
        const hitPoint = this.findStandalonePointAtPoint(
          worldPt,
          (isTouch ? 20 : 12) / this.engine.camera.zoom
        );
        if (hitPoint) {
          this.selectedIds = new Set([hitPoint.el.id]);
          this.beginVertexDrag(hitPoint.el, hitPoint.vertexId);
          this.syncSelectionUI();
          this.engine.invalidateActive();
          return true;
        }
      }
      const pad = isTouch ? 12 / this.engine.camera.zoom : 0;
      if (
        includeInteriorMove &&
        worldPt.x >= selBBox.minX - pad &&
        worldPt.x <= selBBox.maxX + pad &&
        worldPt.y >= selBBox.minY - pad &&
        worldPt.y <= selBBox.maxY + pad
      ) {
        this.activeMode = 'lasso-move';
        this.beginSelectionTransform(selBBox, worldPt);
        return true;
      }
    }
    return false;
  }

  private handleLassoDown(worldPt: Point, isRightMouseSelect = false): void {
    this.engine.activeOverlay.eraserCursor = null;
    this.engine.activeOverlay.snapIndicator = null;
    this.lassoStartedByRightMouse = isRightMouseSelect;
    const hadSelection = this.selectedIds.size > 0;
    this.hadSelectionBeforeMarquee = false;

    // 1. Check vertex/rim/bbox handles of current selection
    if (this.tryBeginSelectedHandleEdit(worldPt, true)) {
      if (isRightMouseSelect && this.config.getTool() !== 'lasso') {
        this.config.onRequestToolChange?.('lasso', true);
      }
      return;
    }

    // Left-click / stylus tap outside active selection clears it and returns to pen tool
    if (hadSelection && !isRightMouseSelect) {
      this.clearSelection();
      this.activeMode = 'none';
      this.lassoStartedByRightMouse = false;
      this.engine.invalidateActive();
      if (this.config.getTool() !== 'pen') {
        this.config.onRequestToolChange?.('pen', false);
      }
      return;
    }

    // 2. Direct-hit any unlocked GeometryElement's vertex handle so user can drag any vertex in 1 gesture
    const vertexHit = this.findGeometryVertexAtPoint(worldPt);
    if (vertexHit) {
      this.selectedIds = new Set([vertexHit.el.id]);
      this.beginVertexDrag(vertexHit.el, vertexHit.vertexId);
      this.syncSelectionUI();
      if (isRightMouseSelect && this.config.getTool() !== 'lasso') {
        this.config.onRequestToolChange?.('lasso', true);
      }
      this.engine.invalidateActive();
      return;
    }

    // 2b. Direct-click inside inserted block elements (or right-click on any selectable element) selects & drags in 1 gesture
    const hitIds = selectElementAtPoint(this.engine.elements, worldPt);
    if (hitIds.length > 0) {
      const hitEl = this.engine.elements.find((el) => el.id === hitIds[0]);
      if (this.isDirectDraggableBlock(hitEl) || (isRightMouseSelect && hitEl && !hitEl.locked)) {
        this.selectedIds = new Set(hitIds);
        this.syncSelectionUI();
        const box = getSelectionBBox(this.engine.elements, this.selectedIds);
        if (box) {
          this.activeMode = 'lasso-move';
          this.beginSelectionTransform(box, worldPt);
          if (isRightMouseSelect && this.config.getTool() !== 'lasso') {
            this.config.onRequestToolChange?.('lasso', true);
          }
          this.engine.invalidateActive();
          return;
        }
      }
    }

    // 3. Start new selection (rectangular marquee or freehand lasso)
    this.clearSelection();
    this.hadSelectionBeforeMarquee = hadSelection;
    if (this.config.getSelectMode() === 'rect') {
      this.activeMode = 'rect-select';
      this.rectSelectStart = worldPt;
      this.rectSelectCurrent = worldPt;
      this.engine.activeOverlay.selectionRect = {
        minX: worldPt.x,
        minY: worldPt.y,
        maxX: worldPt.x,
        maxY: worldPt.y,
      };
    } else {
      this.activeMode = 'lasso-draw';
      this.lassoPoints = [worldPt];
      this.engine.activeOverlay.lassoPath = this.lassoPoints;
    }
    this.engine.invalidateActive();
  }

  private commitVertexDrag(): void {
    if (!this.draggingGeoBefore) return;
    const beforeSnapshot = this.elementsBeforeTransformSnapshot;
    const beforeList: BoardElement[] = [];
    const afterList: BoardElement[] = [];
    if (beforeSnapshot) {
      const beforeMap = new Map(beforeSnapshot.map((b) => [b.id, b]));
      for (const cur of this.engine.elements) {
        const prev = beforeMap.get(cur.id);
        if (prev && prev !== cur) {
          beforeList.push(prev);
          afterList.push(cur);
        }
      }
    }
    if (afterList.length > 0) {
      this.history.push({
        label: 'Chỉnh đỉnh hình học',
        deltas: [{ type: 'update', before: beforeList, after: afterList }],
      });
      this.config.onElementsChanged(this.engine.elements);
    }
    this.draggingGeoBefore = null;
    this.draggingVertexId = null;
    this.draggingCoincident = [];
    this.elementsBeforeTransformSnapshot = null;
    this.syncSelectionUI();
  }

  private hitTestSelectionHandle(
    bbox: BBox,
    pt: Point,
    isTouch = false
  ): 'none' | 'rotate' | { sx: number; sy: number } {
    const tol = (isTouch ? 24 : 14) / this.engine.camera.zoom;
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const rotY = bbox.minY - 26 / this.engine.camera.zoom;
    if (Math.hypot(pt.x - cx, pt.y - rotY) <= tol) return 'rotate';

    const handles: { x: number; y: number; sx: number; sy: number }[] = [
      { x: bbox.minX, y: bbox.minY, sx: -1, sy: -1 },
      { x: bbox.maxX, y: bbox.minY, sx: 1, sy: -1 },
      { x: bbox.maxX, y: bbox.maxY, sx: 1, sy: 1 },
      { x: bbox.minX, y: bbox.maxY, sx: -1, sy: 1 },
      { x: cx, y: bbox.minY, sx: 0, sy: -1 },
      { x: bbox.maxX, y: cy, sx: 1, sy: 0 },
      { x: cx, y: bbox.maxY, sx: 0, sy: 1 },
      { x: bbox.minX, y: cy, sx: -1, sy: 0 },
    ];
    for (const c of handles) {
      if (Math.hypot(pt.x - c.x, pt.y - c.y) <= tol) {
        return { sx: c.sx, sy: c.sy };
      }
    }
    return 'none';
  }

  private beginSelectionTransform(bbox: BBox, startPt: Point): void {
    this.elementsBeforeTransformSnapshot = [...this.engine.elements];
    this.selectionBeforeTransform = this.engine.elements.filter((el) =>
      this.selectedIds.has(el.id)
    );
    this.initialSelectionBBox = bbox;
    this.transformStartPoint = startPt;
    this.transformOrigin = {
      x: (bbox.minX + bbox.maxX) / 2,
      y: (bbox.minY + bbox.maxY) / 2,
    };
  }

  private handleSelectionDrag(worldPt: Point, preserveAspect = false): void {
    if (!this.initialSelectionBBox) return;

    let transformedMap: Map<ElementId, BoardElement>;
    if (this.activeMode === 'lasso-move') {
      const rawDx = worldPt.x - this.transformStartPoint.x;
      const rawDy = worldPt.y - this.transformStartPoint.y;
      const snappedMove = snapBlockMoveDeltaToPaperGrid(
        this.selectionBeforeTransform,
        rawDx,
        rawDy,
        this.engine.background.gridType,
        this.engine.background.gridSpacing,
        this.config.getShapeGridSnap()
      );
      this.engine.activeOverlay.snapIndicator = snappedMove.snapIndicator;
      transformedMap = new Map(
        this.selectionBeforeTransform.map((el) => [
          el.id,
          translateElement(el, snappedMove.dx, snappedMove.dy),
        ])
      );
    } else if (this.activeMode === 'lasso-rotate') {
      const onlyBefore =
        this.selectionBeforeTransform.length === 1 ? this.selectionBeforeTransform[0] : null;
      if (onlyBefore?.type === 'geometry' && onlyBefore.solid3d) {
        const deltaYaw = (worldPt.x - this.transformStartPoint.x) * 0.015;
        const deltaPitch = (worldPt.y - this.transformStartPoint.y) * 0.015;
        const rotated3D = reprojectSolid3DElement(onlyBefore, {
          yaw: onlyBefore.solid3d.yaw + deltaYaw,
          pitch: Math.max(-1.35, Math.min(1.35, onlyBefore.solid3d.pitch + deltaPitch)),
        });
        transformedMap = new Map([[onlyBefore.id, rotated3D]]);
        if (this.engine.activeOverlay.selection) {
          this.engine.activeOverlay.selection.rotation = 0;
        }
      } else {
        const a0 = Math.atan2(
          this.transformStartPoint.y - this.transformOrigin.y,
          this.transformStartPoint.x - this.transformOrigin.x
        );
        const a1 = Math.atan2(
          worldPt.y - this.transformOrigin.y,
          worldPt.x - this.transformOrigin.x
        );
        const delta = a1 - a0;
        transformedMap = new Map(
          this.selectionBeforeTransform.map((el) => [
            el.id,
            transformElement(el, this.transformOrigin, 1, 1, delta),
          ])
        );
        if (this.engine.activeOverlay.selection) {
          this.engine.activeOverlay.selection.rotation = delta;
        }
      }
    } else {
      const { scaleX, scaleY, anchor } = computeSelectionScaleFactors(
        this.initialSelectionBBox,
        worldPt,
        this.scaleCornerSign.sx,
        this.scaleCornerSign.sy,
        preserveAspect
      );
      transformedMap = new Map(
        this.selectionBeforeTransform.map((el) => {
          let nextEl = transformElement(el, anchor, scaleX, scaleY, 0);
          if (nextEl.type === 'latex' && nextEl.renderMode === 'latex') {
            const measured = measureMixedLatexBox(
              nextEl.content,
              nextEl.fontSize,
              nextEl.fontFamily ?? 'sans',
              nextEl.width,
              true
            );
            const fittedH =
              this.scaleCornerSign.sy === 0
                ? measured.height
                : Math.max(nextEl.height, measured.height);
            if (fittedH !== nextEl.height) {
              nextEl = { ...nextEl, height: fittedH };
              nextEl.bbox = recomputeElementBBox(nextEl);
            }
          }
          return [el.id, nextEl];
        })
      );
    }

    const baseSnapshot = this.elementsBeforeTransformSnapshot ?? this.engine.elements;
    const expandedMap = propagateDrivenPointHosts(baseSnapshot, transformedMap);
    const next = recomputeDependentGeometryElements(
      baseSnapshot.map((el) => expandedMap.get(el.id) ?? el)
    );
    this.engine.setElements(next);
    const isSolid3dOrbit =
      this.activeMode === 'lasso-rotate' &&
      this.selectionBeforeTransform.length === 1 &&
      this.selectionBeforeTransform[0].type === 'geometry' &&
      Boolean(this.selectionBeforeTransform[0].solid3d);
    if (this.activeMode !== 'lasso-rotate' || isSolid3dOrbit) {
      this.syncSelectionUI();
    }
    this.engine.invalidateActive();
  }

  private commitSelectionTransform(): void {
    const beforeSnapshot = this.elementsBeforeTransformSnapshot;
    const beforeList: BoardElement[] = [];
    const afterList: BoardElement[] = [];
    if (beforeSnapshot) {
      const beforeMap = new Map(beforeSnapshot.map((e) => [e.id, e]));
      for (const cur of this.engine.elements) {
        const prev = beforeMap.get(cur.id);
        if (prev && prev !== cur) {
          beforeList.push(prev);
          afterList.push(cur);
        }
      }
    } else {
      const after = this.engine.elements.filter((el) => this.selectedIds.has(el.id));
      if (after.length === this.selectionBeforeTransform.length) {
        for (let i = 0; i < after.length; i++) {
          if (after[i] !== this.selectionBeforeTransform[i]) {
            beforeList.push(this.selectionBeforeTransform[i]);
            afterList.push(after[i]);
          }
        }
      }
    }
    if (afterList.length > 0) {
      this.history.push({
        label: 'Biến đổi vùng chọn',
        deltas: [{ type: 'update', before: beforeList, after: afterList }],
      });
      this.config.onElementsChanged(this.engine.elements);
    }
    this.syncSelectionUI();
    this.engine.invalidateActive();
    this.selectionBeforeTransform = [];
    this.elementsBeforeTransformSnapshot = null;
  }

  private commitRectSelect(): void {
    const start = this.rectSelectStart;
    const end = this.rectSelectCurrent;
    this.rectSelectStart = null;
    this.rectSelectCurrent = null;
    this.engine.activeOverlay.selectionRect = null;

    if (!start || !end) {
      this.engine.invalidateActive();
      return;
    }

    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);
    let ids: ElementId[];
    if (w < 6 && h < 6) {
      ids = selectElementAtPoint(this.engine.elements, start);
    } else {
      ids = selectElementsInRect(this.engine.elements, {
        minX: Math.min(start.x, end.x),
        minY: Math.min(start.y, end.y),
        maxX: Math.max(start.x, end.x),
        maxY: Math.max(start.y, end.y),
      });
    }

    this.selectedIds = new Set(ids);
    const shouldSwitchToLasso =
      this.lassoStartedByRightMouse && ids.length > 0 && this.config.getTool() !== 'lasso';
    const shouldReturnToPen =
      ids.length === 0 && this.hadSelectionBeforeMarquee && this.config.getTool() !== 'pen';
    this.lassoStartedByRightMouse = false;
    this.hadSelectionBeforeMarquee = false;
    this.syncSelectionUI();
    if (shouldSwitchToLasso) {
      this.config.onRequestToolChange?.('lasso', true);
    } else if (shouldReturnToPen) {
      this.config.onRequestToolChange?.('pen', false);
    }
    this.engine.invalidateActive();
  }

  private commitLassoLoop(): void {
    const poly = this.lassoPoints;
    this.lassoPoints = [];
    this.engine.activeOverlay.lassoPath = null;

    let ids: ElementId[];
    if (poly.length < 4) {
      ids = poly.length > 0 ? selectElementAtPoint(this.engine.elements, poly[0]) : [];
    } else {
      ids = selectElementsInLasso(this.engine.elements, poly);
      if (ids.length === 0) {
        ids = selectElementAtPoint(this.engine.elements, poly[poly.length - 1]);
      }
    }

    this.selectedIds = new Set(ids);
    const shouldSwitchToLasso =
      this.lassoStartedByRightMouse && ids.length > 0 && this.config.getTool() !== 'lasso';
    const shouldReturnToPen =
      ids.length === 0 && this.hadSelectionBeforeMarquee && this.config.getTool() !== 'pen';
    this.lassoStartedByRightMouse = false;
    this.hadSelectionBeforeMarquee = false;
    this.syncSelectionUI();
    if (shouldSwitchToLasso) {
      this.config.onRequestToolChange?.('lasso', true);
    } else if (shouldReturnToPen) {
      this.config.onRequestToolChange?.('pen', false);
    }
    this.engine.invalidateActive();
  }

  private findStandalonePointAtPoint(
    worldPt: Point,
    directTol = 12 / this.engine.camera.zoom
  ): { el: GeometryElement; vertexId: string } | null {
    for (let i = this.engine.elements.length - 1; i >= 0; i--) {
      const el = this.engine.elements[i];
      if (el.type !== 'geometry' || el.locked || !isStandalonePointElement(el)) continue;
      const v = el.vertices[0];
      if (!v.hideDot && Math.hypot(worldPt.x - v.x, worldPt.y - v.y) <= directTol) {
        return { el, vertexId: v.id };
      }
    }
    return null;
  }

  private findGeometryVertexAtPoint(
    worldPt: Point,
    directTol = 12 / this.engine.camera.zoom
  ): { el: GeometryElement; vertexId: string } | null {
    const standaloneHit = this.findStandalonePointAtPoint(worldPt, directTol);
    if (standaloneHit) return standaloneHit;

    for (let i = this.engine.elements.length - 1; i >= 0; i--) {
      const el = this.engine.elements[i];
      if (el.type !== 'geometry' || el.locked) continue;
      if (isStandalonePointElement(el)) continue;
      const handles = el.solid3d
        ? (el.solid3d.attachedPoints ?? [])
            .filter((p) => p.kind === 'edge-ratio')
            .map((p) => el.vertices.find((v) => v.id === p.id))
            .filter((v): v is NonNullable<typeof v> => Boolean(v))
        : getEditableGeometryHandles(el);
      for (const v of handles) {
        if (Math.hypot(worldPt.x - v.x, worldPt.y - v.y) <= directTol) {
          return { el, vertexId: v.id };
        }
      }
    }
    return null;
  }

  private isDirectDraggableBlock(el: BoardElement | undefined): boolean {
    if (!el || el.locked) return false;
    return (
      el.type === 'geometry' ||
      el.type === 'function-graph' ||
      el.type === 'variation-table' ||
      el.type === 'latex' ||
      el.type === 'image' ||
      el.type === 'curtain' ||
      el.type === 'frame'
    );
  }

  private syncActiveDragCursor(host: HTMLElement): void {
    let cursor = '';
    if (
      this.activeMode === 'lasso-move' ||
      this.activeMode === 'geo-vertex-drag' ||
      this.activeMode === 'curtain-drag' ||
      this.activeMode === 'ruler-move' ||
      this.activeMode === 'set-square-move' ||
      this.activeMode === 'protractor-move' ||
      this.activeMode === 'compass-pivot'
    ) {
      cursor = 'move';
    } else if (this.activeMode === 'lasso-scale') {
      cursor = resolveScaleCursor(this.scaleCornerSign.sx, this.scaleCornerSign.sy);
    } else if (
      this.activeMode === 'lasso-rotate' ||
      this.activeMode === 'ruler-rotate' ||
      this.activeMode === 'set-square-rotate' ||
      this.activeMode === 'protractor-rotate' ||
      this.activeMode === 'compass-radius' ||
      this.activeMode === 'compass-sweep' ||
      this.activeMode === 'pan'
    ) {
      cursor = 'grabbing';
    } else if (this.activeMode === 'text-box-drag') {
      cursor = 'crosshair';
    }
    if (host.style.cursor !== cursor) {
      host.style.cursor = cursor;
    }
  }

  private getHighlighterInkOpacity(): number {
    return this.config.getHighlighterOpacity?.() ?? 0.55;
  }

  private updateActiveStylusCursor(
    pointerType: string,
    worldPt: Point,
    active: boolean,
    overrideColor?: string,
    toolOverride?: ToolType
  ): void {
    if (pointerType !== 'pen') return;
    const cursorStyle = this.config.getPenCursorStyle?.() ?? 'crosshair';
    const curTool = toolOverride ?? this.config.getTool();
    if (curTool === 'eraser' && active) {
      this.engine.activeOverlay.penHoverCursor = null;
      return;
    }
    const penStyle: PenNibStyle =
      curTool === 'pen' ? (this.config.getPenStyle?.() ?? 'standard') : 'standard';
    const fountainContrast =
      curTool === 'pen' && penStyle === 'fountain'
        ? (this.config.getFountainContrast?.() ?? 1)
        : undefined;
    const isDarkBg = BACKGROUND_PRESETS[this.engine.background.preset]?.isDark ?? true;
    const radius =
      curTool === 'highlighter'
        ? this.config.getHighlighterSize() * 0.5
        : curTool === 'laser'
          ? 5 / this.engine.camera.zoom
          : (penStyle === 'fountain'
              ? this.config.getPenSize() + FOUNTAIN_NIB_WIDTH_BOOST
              : this.config.getPenSize()) * 0.5;
    const opacity = curTool === 'highlighter' ? this.getHighlighterInkOpacity() : 1;
    const color =
      overrideColor ??
      (curTool === 'highlighter'
        ? this.config.getHighlighterColor()
        : curTool === 'laser'
          ? this.laser.color
          : this.config.getPenColor());
    this.engine.activeOverlay.penHoverCursor = {
      x: worldPt.x,
      y: worldPt.y,
      color,
      radius,
      tool: curTool,
      opacity,
      isDarkBg,
      penStyle,
      fountainContrast,
      cursorId: cursorStyle,
      active,
    };
  }

  private updateHoverCursor(host: HTMLElement, worldPt: Point, pointerType: string): void {
    if (pointerType === 'touch') {
      if (host.style.cursor !== '') host.style.cursor = '';
      return;
    }

    let cursor = '';
    const compassHit = hitTestCompass(this.compass, worldPt, this.engine.camera.zoom);
    if (compassHit !== 'none') {
      cursor = compassHit === 'pivot' ? 'move' : 'grab';
    } else {
      const rulerHit = hitTestRuler(this.ruler, worldPt, this.engine.camera.zoom);
      const sqHit = hitTestSetSquare(this.setSquare, worldPt, this.engine.camera.zoom);
      const prHit = hitTestProtractor(this.protractor, worldPt, this.engine.camera.zoom);
      if (rulerHit !== 'none') {
        cursor = rulerHit === 'body' ? 'move' : 'grab';
      } else if (sqHit !== 'none') {
        cursor = sqHit === 'body' ? 'move' : 'grab';
      } else if (prHit !== 'none') {
        cursor = prHit === 'body' ? 'move' : 'grab';
      }
    }

    if (!cursor) {
      const curTool = this.config.getTool();
      const selBBox = getSelectionBBox(this.engine.elements, this.selectedIds);

      if (
        curTool === 'lasso' ||
        (curTool === 'construct' && this.config.getActiveConstructionTool() === 'move-point')
      ) {
        if (selBBox) {
          const hitHandle = this.hitTestSelectionHandle(selBBox, worldPt);
          if (hitHandle === 'rotate') {
            cursor = 'grab';
          } else if (hitHandle !== 'none') {
            cursor = resolveScaleCursor(hitHandle.sx, hitHandle.sy);
          } else if (
            worldPt.x >= selBBox.minX &&
            worldPt.x <= selBBox.maxX &&
            worldPt.y >= selBBox.minY &&
            worldPt.y <= selBBox.maxY
          ) {
            cursor = 'move';
          }
        }
        if (!cursor && this.findGeometryVertexAtPoint(worldPt)) {
          cursor = 'move';
        }
        if (!cursor) {
          const hitIds = selectElementAtPoint(this.engine.elements, worldPt);
          if (hitIds.length > 0) {
            const hitEl = this.engine.elements.find((el) => el.id === hitIds[0]);
            if (this.isDirectDraggableBlock(hitEl)) {
              cursor = 'move';
            }
          }
        }
      } else if (curTool === 'shape' && selBBox) {
        const hitHandle = this.hitTestSelectionHandle(selBBox, worldPt);
        if (hitHandle === 'rotate') {
          cursor = 'grab';
        } else if (hitHandle !== 'none') {
          cursor = resolveScaleCursor(hitHandle.sx, hitHandle.sy);
        } else if (
          worldPt.x >= selBBox.minX &&
          worldPt.x <= selBBox.maxX &&
          worldPt.y >= selBBox.minY &&
          worldPt.y <= selBBox.maxY
        ) {
          cursor = 'move';
        }
      } else if (curTool === 'text') {
        cursor = 'text';
      }
    }

    if (host.style.cursor !== cursor) {
      host.style.cursor = cursor;
    }
  }
}

export function resolveScaleCursor(sx: number, sy: number): string {
  if (sx === 0) return 'ns-resize';
  if (sy === 0) return 'ew-resize';
  return sx * sy > 0 ? 'nwse-resize' : 'nesw-resize';
}

export function computeSelectionScaleFactors(
  bbox: BBox,
  worldPt: Point,
  dirX: number,
  dirY: number,
  _preserveAspect = false
): { scaleX: number; scaleY: number; anchor: Point } {
  const w0 = Math.max(12, bbox.maxX - bbox.minX);
  const h0 = Math.max(12, bbox.maxY - bbox.minY);
  const anchor: Point = {
    x: dirX === 0 ? (bbox.minX + bbox.maxX) / 2 : dirX > 0 ? bbox.minX : bbox.maxX,
    y: dirY === 0 ? (bbox.minY + bbox.maxY) / 2 : dirY > 0 ? bbox.minY : bbox.maxY,
  };
  let scaleX = dirX === 0 ? 1 : Math.max(12, (worldPt.x - anchor.x) * dirX) / w0;
  let scaleY = dirY === 0 ? 1 : Math.max(12, (worldPt.y - anchor.y) * dirY) / h0;

  // Resizing from the 4 corners always preserves aspect ratio; only the 4 edges change aspect ratio.
  if (dirX !== 0 && dirY !== 0) {
    const minUniform = Math.max(12 / w0, 12 / h0);
    const uniform = Math.max(minUniform, (scaleX + scaleY) / 2);
    scaleX = uniform;
    scaleY = uniform;
  }

  return { scaleX, scaleY, anchor };
}

export function snapBlockMoveDeltaToPaperGrid(
  elements: BoardElement[],
  rawDx: number,
  rawDy: number,
  gridType: string,
  gridSpacing: number,
  gridSnapEnabled: boolean
): { dx: number; dy: number; snapIndicator: SnapTarget | null } {
  if (!gridSnapEnabled || gridType === 'none') {
    return { dx: rawDx, dy: rawDy, snapIndicator: null };
  }

  const spacing = Math.max(12, gridSpacing);
  const movedGraph = elements.find(
    (el): el is Extract<BoardElement, { type: 'function-graph' }> => el.type === 'function-graph'
  );
  if (movedGraph) {
    const spanX = movedGraph.data.xMax - movedGraph.data.xMin;
    const spanY = movedGraph.data.yMax - movedGraph.data.yMin;
    if (spanX > 0 && spanY > 0) {
      const stepX = niceTickStep(spanX);
      const stepY = niceTickStep(spanY);
      const refTickX =
        movedGraph.data.xMin <= 0 && movedGraph.data.xMax >= 0
          ? 0
          : Math.ceil(movedGraph.data.xMin / stepX) * stepX;
      const refTickY =
        movedGraph.data.yMin <= 0 && movedGraph.data.yMax >= 0
          ? 0
          : Math.ceil(movedGraph.data.yMin / stepY) * stepY;
      const baseTickX = movedGraph.x + ((refTickX - movedGraph.data.xMin) / spanX) * movedGraph.width;
      const baseTickY =
        movedGraph.y + movedGraph.height - ((refTickY - movedGraph.data.yMin) / spanY) * movedGraph.height;
      const dx = Math.round((baseTickX + rawDx) / spacing) * spacing - baseTickX;
      const dy = Math.round((baseTickY + rawDy) / spacing) * spacing - baseTickY;
      return {
        dx,
        dy,
        snapIndicator: { x: baseTickX + dx, y: baseTickY + dy, kind: 'intersection', label: 'Ô ly' },
      };
    }
  }

  const movedTable = elements.find(
    (el): el is Extract<BoardElement, { type: 'variation-table' }> => el.type === 'variation-table'
  );
  if (movedTable) {
    const dx = Math.round((movedTable.x + rawDx) / spacing) * spacing - movedTable.x;
    const dy = Math.round((movedTable.y + rawDy) / spacing) * spacing - movedTable.y;
    return {
      dx,
      dy,
      snapIndicator: { x: movedTable.x + dx, y: movedTable.y + dy, kind: 'intersection', label: 'Ô ly' },
    };
  }

  return { dx: rawDx, dy: rawDy, snapIndicator: null };
}

export function resolveEffectiveTool(
  configuredTool: ToolType,
  pointerType: string,
  button: number,
  buttons: number,
  stylusBarrelAction: StylusBarrelAction = 'eraser'
): { tool: ToolType; isStylusEraser: boolean; isRightMouseSelect: boolean } {
  // Stylus eraser end (32) or barrel button (2 / 5) -> configured barrel action (default eraser)
  const hasStylusBarrel =
    pointerType === 'pen' &&
    stylusBarrelAction !== 'none' &&
    ((buttons & 32) !== 0 || (buttons & 2) !== 0 || button === 2 || button === 5);
  const isStylusEraser = hasStylusBarrel && stylusBarrelAction === 'eraser';

  // Right mouse button (2) -> temporary object selection (marquee / lasso)
  const isRightMouseSelect =
    pointerType !== 'pen' && (button === 2 || (buttons & 2) !== 0);

  const tool: ToolType = isRightMouseSelect
    ? 'lasso'
    : hasStylusBarrel
      ? stylusBarrelAction
      : configuredTool;

  return { tool, isStylusEraser, isRightMouseSelect };
}

function normalizePressure(e: PointerEvent, fallbackPenPressure?: number): number {
  if (e.pointerType === 'mouse') return 0.5;
  if (Number.isNaN(e.pressure)) return 0.5;
  if (e.pressure === 0) {
    if (e.pointerType === 'pen') {
      return fallbackPenPressure !== undefined ? fallbackPenPressure : 0.04;
    }
    return 0.5;
  }
  return Math.max(0.04, Math.min(1, e.pressure));
}
