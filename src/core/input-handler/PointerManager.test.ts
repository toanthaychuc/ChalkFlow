import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  A4_PAGE_WIDTH,
  type BackgroundConfig,
  type FunctionGraphElement,
  type GeometryElement,
  type ImageElement,
  type StrokeElement,
  type VariationTableElement,
} from '../../types/scene';
import { CanvasEngine } from '../canvas-engine/CanvasEngine';
import { HistoryManager } from '../history/HistoryManager';
import type { Solid3DDrawMode } from '../../store/useAppStore';
import { buildProjectedSpaceModel } from '../../tools/math-shapes/SpaceModelsCatalog';
import { clampPointToA4Paper, isInsideA4Paper } from '../utils/bbox';
import { Camera } from '../viewport/Camera';
import {
  PointerManager,
  computeSelectionScaleFactors,
  resolveEffectiveTool,
  resolveScaleCursor,
  snapBlockMoveDeltaToPaperGrid,
} from './PointerManager';

describe('PointerManager tool resolution', () => {
  it('routes right mouse button drag to lasso selection regardless of active tool', () => {
    for (const activeTool of ['pen', 'highlighter', 'eraser', 'shape', 'laser', 'hand'] as const) {
      const res = resolveEffectiveTool(activeTool, 'mouse', 2, 2);
      expect(res.isRightMouseSelect).toBe(true);
      expect(res.isStylusEraser).toBe(false);
      expect(res.tool).toBe('lasso');
    }
  });

  it('keeps configured tool for left mouse button', () => {
    const res = resolveEffectiveTool('pen', 'mouse', 0, 1);
    expect(res.isRightMouseSelect).toBe(false);
    expect(res.tool).toBe('pen');
  });

  it('keeps stylus barrel button / eraser tip mapped to temporary eraser', () => {
    const barrel = resolveEffectiveTool('pen', 'pen', 2, 2);
    expect(barrel.isStylusEraser).toBe(true);
    expect(barrel.isRightMouseSelect).toBe(false);
    expect(barrel.tool).toBe('eraser');
  });

  it('restricts points cleanly inside A4 page bounds', () => {
    expect(isInsideA4Paper({ x: 100, y: 200 })).toBe(true);
    expect(isInsideA4Paper({ x: -12, y: 200 })).toBe(false);
    expect(isInsideA4Paper({ x: A4_PAGE_WIDTH + 15, y: 200 })).toBe(false);
    expect(isInsideA4Paper({ x: 100, y: -5 })).toBe(false);

    expect(clampPointToA4Paper({ x: -40, y: -15 })).toEqual({ x: 0, y: 0 });
    expect(clampPointToA4Paper({ x: A4_PAGE_WIDTH + 90, y: 1500 })).toEqual({
      x: A4_PAGE_WIDTH,
      y: 1500,
    });
  });

  it('snaps function-graph and variation-table drag deltas to paper grid points', () => {
    const graph: FunctionGraphElement = {
      id: 'grf-1',
      type: 'function-graph',
      zIndex: 1,
      x: 64,
      y: 64,
      width: 320,
      height: 320,
      axisColor: '#000',
      data: {
        functions: [{ id: 'f1', expression: 'x^2', color: '#0ea5e9' }],
        xMin: -5,
        xMax: 5,
        yMin: -5,
        yMax: 5,
        showGrid: true,
        showLabels: true,
        detectAsymptotes: true,
      },
      bbox: { minX: 64, minY: 64, maxX: 384, maxY: 384 },
    };

    const gSnap = snapBlockMoveDeltaToPaperGrid([graph], 35, -29, 'square', 32, true);
    expect(gSnap.dx).toBe(32);
    expect(gSnap.dy).toBe(-32);
    expect(gSnap.snapIndicator).toEqual({
      x: 224 + 32,
      y: 224 - 32,
      kind: 'intersection',
      label: 'Ô ly',
    });

    const table: VariationTableElement = {
      id: 'bbt-1',
      type: 'variation-table',
      zIndex: 1,
      x: 96,
      y: 128,
      width: 480,
      height: 224,
      color: '#000',
      data: {
        kind: 'variation',
        xLabel: 'x',
        yPrimeLabel: "y'",
        yLabel: 'y',
        columns: [
          { xText: '-vc', yPrimeAtX: '', yText: '-vc' },
          { xText: '+vc', yPrimeAtX: '', yText: '+vc' },
        ],
        intervals: [{ sign: '+', trend: 'up' }],
      },
      bbox: { minX: 96, minY: 128, maxX: 576, maxY: 352 },
    };

    const tSnap = snapBlockMoveDeltaToPaperGrid([table], 45, 19, 'dot', 32, true);
    expect(tSnap.dx).toBe(32);
    expect(tSnap.dy).toBe(32);
    expect(tSnap.snapIndicator).toEqual({ x: 128, y: 160, kind: 'intersection', label: 'Ô ly' });

    const free = snapBlockMoveDeltaToPaperGrid([table], 45, 19, 'none', 32, true);
    expect(free.dx).toBe(45);
    expect(free.dy).toBe(19);
    expect(free.snapIndicator).toBeNull();
  });

  it('preserves aspect ratio on 4 corner handles and allows free aspect ratio only on 4 edges', () => {
    const bbox = { minX: 100, minY: 100, maxX: 500, maxY: 300 }; // 400 x 200 (2:1)

    // Drag bottom-right corner asymmetrically: must preserve 2:1 aspect ratio
    const br = computeSelectionScaleFactors(bbox, { x: 600, y: 360 }, 1, 1);
    expect(br.anchor).toEqual({ x: 100, y: 100 });
    expect(br.scaleX).toBeCloseTo(br.scaleY, 8);
    expect((400 * br.scaleX) / (200 * br.scaleY)).toBeCloseTo(2, 8);

    // Drag top-left corner asymmetrically: also preserves 2:1 aspect ratio
    const tl = computeSelectionScaleFactors(bbox, { x: 40, y: 80 }, -1, -1);
    expect(tl.anchor).toEqual({ x: 500, y: 300 });
    expect(tl.scaleX).toBeCloseTo(tl.scaleY, 8);

    // Drag right edge or bottom edge: changes aspect ratio along 1 axis only
    const rightEdge = computeSelectionScaleFactors(bbox, { x: 620, y: 260 }, 1, 0);
    expect(rightEdge.scaleX).toBeCloseTo(520 / 400, 8);
    expect(rightEdge.scaleY).toBe(1);

    const bottomEdge = computeSelectionScaleFactors(bbox, { x: 350, y: 380 }, 0, 1);
    expect(bottomEdge.scaleX).toBe(1);
    expect(bottomEdge.scaleY).toBeCloseTo(280 / 200, 8);

    expect(resolveScaleCursor(1, 1)).toBe('nwse-resize');
    expect(resolveScaleCursor(-1, 1)).toBe('nesw-resize');
    expect(resolveScaleCursor(1, 0)).toBe('ew-resize');
    expect(resolveScaleCursor(0, -1)).toBe('ns-resize');
  });
});

describe('PointerManager simultaneous multi-pen writing', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function createHarness(multiPenMode: boolean) {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});

    const bg: BackgroundConfig = {
      preset: 'whiteboard',
      color: '#ffffff',
      gridType: 'square',
      gridSpacing: 32,
      gridOpacity: 0.4,
      showA4Guides: true,
    };
    const camera = new Camera({ x: 0, y: 0, zoom: 1 }, 1200, 900, 'a4-vertical');
    const engine = new CanvasEngine(camera, bg, 'a4-vertical');
    const history = new HistoryManager();
    let stabilizerLevel = 0;
    let multiPen = multiPenMode;
    let inkToShapeEnabled = false;
    let activeTool: 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'shape' | 'construct' = 'pen';
    let penColor = '#0f172a';
    let penSize = 3.5;
    let penCursorStyle: 'crosshair' | 'none' = 'crosshair';
    let activeBasicShape: 'line-solid' | 'triangle' | 'rect' = 'line-solid';
    let activeConstructionTool: 'point' | 'move-point' = 'point';
    let solid3dDrawMode: Solid3DDrawMode = 'none';
    let shapeShowNewPointLabels = true;
    let shapePromptPointLabel = false;
    let pendingPointPrompt: {
      title: string;
      defaultLabel: string;
      onConfirm: (label: string) => void;
    } | null = null;
    let lastSelectedIds: string[] = [];

    const pm = new PointerManager(engine, history, {
      getTool: () => activeTool,
      getSelectMode: () => 'rect',
      getActiveBasicShape: () => activeBasicShape,
      getActiveConstructionTool: () => activeConstructionTool,
      getEraserMode: () => 'stroke',
      getEraserRadius: () => 16,
      getPenColor: () => penColor,
      getPenSize: () => penSize,
      getHighlighterColor: () => '#fde047',
      getHighlighterSize: () => 24,
      getHighlighterStraighten: () => true,
      getDashedMode: () => false,
      getPressureEnabled: () => false,
      getStabilizerLevel: () => stabilizerLevel,
      getPalmRejection: () => true,
      getMultiPenMode: () => multiPen,
      getPenCursorStyle: () => penCursorStyle,
      getSnapEnabled: () => false,
      getInkToShapeEnabled: () => inkToShapeEnabled,
      getShapeShowVertexDots: () => true,
      getShapeGridSnap: () => true,
      getShapeAutoLabelPoints: () => true,
      getShapeShowNewPointLabels: () => shapeShowNewPointLabels,
      getShapePromptPointLabel: () => shapePromptPointLabel,
      getShapeAutoHiddenDashed: () => true,
      getRegularPolygonSides: () => 5,
      getSolid3DDrawMode: () => solid3dDrawMode,
      getSolid3DDrawColor: () => '#dc2626',
      getSolid3DDrawDash: () => 'auto',
      isSpacePanning: () => false,
      isAltDashed: () => false,
      onElementsChanged: () => {},
      onSelectionChanged: (ids) => {
        lastSelectedIds = Array.from(ids);
      },
      onEditElement: () => {},
      onZoomChanged: () => {},
      onRequestToolChange: (nextTool, preserveSelection) => {
        if (
          nextTool === 'pen' ||
          nextTool === 'eraser' ||
          nextTool === 'lasso' ||
          nextTool === 'shape' ||
          nextTool === 'construct'
        ) {
          activeTool = nextTool;
        }
        pm.handleToolChanged(nextTool, Boolean(preserveSelection));
      },
      onToast: () => {},
      onConstructionHint: () => {},
      onRequestConstructionParam: () => {},
      onRequestPointLabel: (req) => {
        pendingPointPrompt = req;
      },
      onUndo: () => {
        undoCount += 1;
      },
      onRedo: () => {},
    });
    let undoCount = 0;

    const listeners: Record<string, (e: unknown) => void> = {};
    const host = {
      style: { cursor: '' },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 900 }),
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      addEventListener: (type: string, fn: (e: unknown) => void) => {
        listeners[type] = fn;
      },
      removeEventListener: (type: string) => {
        delete listeners[type];
      },
    } as unknown as HTMLElement;

    const detach = pm.attach(host);

    const dispatch = (
      type: 'pointerdown' | 'pointermove' | 'pointerup',
      pointerId: number,
      x: number,
      y: number,
      pointerType: 'pen' | 'touch' | 'mouse' = 'touch',
      overrides?: { buttons?: number; pressure?: number; button?: number }
    ) => {
      listeners[type]?.({
        target: host,
        pointerId,
        pointerType,
        button: overrides?.button ?? 0,
        buttons: overrides?.buttons ?? (type === 'pointerup' ? 0 : 1),
        clientX: x,
        clientY: y,
        pressure: overrides?.pressure ?? 0.5,
        timeStamp: Date.now(),
        shiftKey: false,
        altKey: false,
      });
    };

    const dispatchWheel = (e: Partial<WheelEvent>) => {
      listeners['wheel']?.({
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        deltaX: 0,
        deltaY: 0,
        deltaMode: 0,
        clientX: 400,
        clientY: 300,
        preventDefault: () => {},
        ...e,
      });
    };

    return {
      engine,
      history,
      pm,
      host,
      dispatch,
      dispatchWheel,
      detach,
      getUndoCount: () => undoCount,
      setMultiPen: (v: boolean) => {
        multiPen = v;
      },
      setStabilizerLevel: (level: number) => {
        stabilizerLevel = level;
      },
      setTool: (t: 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'shape' | 'construct') => {
        activeTool = t;
      },
      setInkToShapeEnabled: (enabled: boolean) => {
        inkToShapeEnabled = enabled;
      },
      setPenColor: (c: string) => {
        penColor = c;
      },
      setPenSize: (s: number) => {
        penSize = s;
      },
      setPenCursorStyle: (c: 'crosshair' | 'none') => {
        penCursorStyle = c;
      },
      getTool: () => activeTool,
      setBasicShape: (s: 'line-solid' | 'triangle' | 'rect') => {
        activeBasicShape = s;
      },
      setConstructionTool: (c: 'point' | 'move-point') => {
        activeConstructionTool = c;
      },
      setSolid3DDrawMode: (m: Solid3DDrawMode) => {
        solid3dDrawMode = m;
      },
      setShapeShowNewPointLabels: (v: boolean) => {
        shapeShowNewPointLabels = v;
      },
      setShapePromptPointLabel: (v: boolean) => {
        shapePromptPointLabel = v;
      },
      consumePointPrompt: () => {
        const req = pendingPointPrompt;
        pendingPointPrompt = null;
        return req;
      },
      getSelectedIds: () => lastSelectedIds,
    };
  }

  it('allows multiple students (pen and touch pointers) to write independent strokes simultaneously', () => {
    const { engine, pm, dispatch, detach } = createHarness(true);

    // 3 students start writing simultaneously in different regions of the centered A4 page
    dispatch('pointerdown', 101, 350, 120, 'touch');
    dispatch('pointerdown', 102, 520, 140, 'touch');
    dispatch('pointerdown', 103, 720, 160, 'pen');

    expect(pm.getActivePenStrokeCount()).toBe(3);
    expect(engine.activeOverlay.stroke).not.toBeNull();
    expect(engine.activeOverlay.extraStrokes).toHaveLength(2);

    // Interleaved movements never mix coordinates between students
    dispatch('pointermove', 101, 370, 180, 'touch');
    dispatch('pointermove', 103, 740, 220, 'pen');
    dispatch('pointermove', 102, 540, 200, 'touch');
    dispatch('pointermove', 101, 390, 240, 'touch');

    // Student 1 finishes first while Students 2 and 3 keep writing
    dispatch('pointerup', 101, 390, 240, 'touch');
    expect(pm.getActivePenStrokeCount()).toBe(2);
    expect(engine.elements).toHaveLength(1);
    expect(engine.activeOverlay.stroke).not.toBeNull();
    expect(engine.activeOverlay.extraStrokes).toHaveLength(1);

    // Students 2 and 3 keep moving and finish independently
    dispatch('pointermove', 102, 560, 250, 'touch');
    dispatch('pointerup', 102, 560, 250, 'touch');
    expect(pm.getActivePenStrokeCount()).toBe(1);
    expect(engine.elements).toHaveLength(2);

    dispatch('pointerup', 103, 740, 220, 'pen');
    expect(pm.getActivePenStrokeCount()).toBe(0);
    expect(engine.elements).toHaveLength(3);
    expect(engine.activeOverlay.stroke).toBeNull();
    expect(engine.activeOverlay.extraStrokes).toEqual([]);

    const [s1, s2, s3] = engine.elements as StrokeElement[];
    expect(s1.points[0].x).toBeLessThan(s2.points[0].x);
    expect(s2.points[0].x).toBeLessThan(s3.points[0].x);

    detach();
  });

  it('routes touch to pan when multiPenMode is off and palmRejection is on, and blocks concurrent 2nd pen strokes when multiPenMode is off', () => {
    const { engine, pm, dispatch, detach } = createHarness(false);

    dispatch('pointerdown', 201, 400, 200, 'touch');
    expect(pm.getActivePenStrokeCount()).toBe(0);

    // When multiPenMode is off, a second concurrent pen must NOT start a second stroke
    dispatch('pointerdown', 301, 350, 200, 'pen');
    dispatch('pointerdown', 302, 620, 220, 'pen');
    expect(pm.getActivePenStrokeCount()).toBe(1);
    dispatch('pointerup', 301, 360, 210, 'pen');
    dispatch('pointerup', 302, 630, 230, 'pen');
    expect(engine.elements).toHaveLength(1);

    detach();
  });

  it('allows dragging constructed polygons both when selected and directly in move-point / lasso / shape modes', () => {
    const { engine, pm, host, dispatch, detach, setTool, setConstructionTool } = createHarness(true);
    const quad: GeometryElement = {
      id: 'geo-quad',
      type: 'geometry',
      kind: 'polygon',
      zIndex: 1,
      vertices: [
        { id: 'v0', x: 100, y: 120, label: 'A' },
        { id: 'v1', x: 300, y: 120, label: 'B' },
        { id: 'v2', x: 280, y: 280, label: 'C' },
        { id: 'v3', x: 120, y: 260, label: 'D' },
      ],
      edges: [
        { from: 'v0', to: 'v1' },
        { from: 'v1', to: 'v2' },
        { from: 'v2', to: 'v3' },
        { from: 'v3', to: 'v0' },
      ],
      color: '#2563eb',
      strokeWidth: 3,
      bbox: { minX: 83, minY: 103, maxX: 317, maxY: 297 },
    };
    engine.setElements([quad]);

    const cScreen = engine.camera.worldToScreen(200, 200);

    // 1. Direct drag inside closed polygon in construct + move-point mode moves entire shape
    setTool('construct');
    setConstructionTool('move-point');
    dispatch('pointerdown', 1, cScreen.x, cScreen.y, 'mouse');
    expect(host.style.cursor).toBe('move');
    dispatch('pointermove', 1, cScreen.x + 50, cScreen.y + 40, 'mouse');
    dispatch('pointerup', 1, cScreen.x + 50, cScreen.y + 40, 'mouse');

    const moved1 = engine.elements[0] as GeometryElement;
    expect(moved1.vertices[0].x).toBeCloseTo(150, 4);
    expect(moved1.vertices[0].y).toBeCloseTo(160, 4);
    expect(moved1.vertices[2].x).toBeCloseTo(330, 4);

    // 2. While still selected, dragging interior in shape mode also moves instead of redrawing
    setTool('shape');
    dispatch('pointerdown', 2, cScreen.x + 50, cScreen.y + 40, 'mouse');
    dispatch('pointermove', 2, cScreen.x + 80, cScreen.y + 70, 'mouse');
    dispatch('pointerup', 2, cScreen.x + 80, cScreen.y + 70, 'mouse');

    expect(engine.elements).toHaveLength(1);
    const moved2 = engine.elements[0] as GeometryElement;
    expect(moved2.vertices[0].x).toBeCloseTo(180, 4);
    expect(moved2.vertices[0].y).toBeCloseTo(190, 4);

    // 3. Clearing selection and dragging directly in lasso mode selects and moves polygon in 1 gesture
    pm.clearSelection();
    setTool('lasso');
    dispatch('pointerdown', 3, cScreen.x + 80, cScreen.y + 70, 'mouse');
    dispatch('pointermove', 3, cScreen.x + 100, cScreen.y + 90, 'mouse');
    dispatch('pointerup', 3, cScreen.x + 100, cScreen.y + 90, 'mouse');

    const moved3 = engine.elements[0] as GeometryElement;
    expect(moved3.vertices[0].x).toBeCloseTo(200, 4);
    expect(moved3.vertices[0].y).toBeCloseTo(210, 4);

    detach();
  });

  it('decomposes drawn plane/solid shapes into independent editable edges and drags shared vertices together', () => {
    const { engine, pm, dispatch, detach, setTool, setBasicShape } = createHarness(true);
    setTool('shape');
    setBasicShape('triangle');

    const p0 = engine.camera.worldToScreen(100, 100);
    const p1 = engine.camera.worldToScreen(300, 300);
    dispatch('pointerdown', 1, p0.x, p0.y, 'mouse');
    dispatch('pointermove', 1, p1.x, p1.y, 'mouse');
    dispatch('pointerup', 1, p1.x, p1.y, 'mouse');

    // Triangle decomposes into 3 individual edges so each edge can be deleted/dashed independently
    expect(engine.elements).toHaveLength(3);
    const firstEdge = engine.elements[0] as GeometryElement;
    expect(firstEdge.edges).toHaveLength(1);

    // Drag shared top apex vertex in lasso mode: moves BOTH touching slant edges together
    setTool('lasso');
    const apex = firstEdge.vertices[0];
    const apexScreen = engine.camera.worldToScreen(apex.x, apex.y);
    dispatch('pointerdown', 2, apexScreen.x, apexScreen.y, 'mouse');
    dispatch('pointermove', 2, apexScreen.x + 40, apexScreen.y - 25, 'mouse');
    dispatch('pointerup', 2, apexScreen.x + 40, apexScreen.y - 25, 'mouse');

    const touchingUpdated = engine.elements.filter(
      (el) =>
        el.type === 'geometry' &&
        el.vertices.some(
          (v) => Math.hypot(v.x - (apex.x + 40), v.y - (apex.y - 25)) <= 2
        )
    );
    expect(touchingUpdated.length).toBe(2);

    // Select a single edge and toggle dashed & delete only that edge
    pm.selectedIds = new Set([firstEdge.id]);
    pm.toggleDashedSelection();
    const dashedEdge = engine.elements.find((el) => el.id === firstEdge.id) as GeometryElement;
    expect(dashedEdge.edges[0].dashed).toBe(true);

    pm.deleteSelection();
    expect(engine.elements).toHaveLength(2);

    detach();
  });

  it('supports both drag-drop and click-1 / click-2 placement for basic shapes', () => {
    const { engine, dispatch, setTool, setBasicShape, detach } = createHarness(false);
    setTool('shape');
    setBasicShape('rect');

    const p0 = engine.camera.worldToScreen(100, 100);
    const p1 = engine.camera.worldToScreen(300, 260);

    // Click 1 in place -> shows anchor point only (no tiny shape flash!)
    dispatch('pointerdown', 1, p0.x, p0.y, 'mouse');
    expect(engine.activeOverlay.previewGeometry).toBeNull();
    expect(engine.activeOverlay.constructionPoints).toHaveLength(1);
    dispatch('pointerup', 1, p0.x + 1, p0.y + 1, 'mouse');
    expect(engine.elements).toHaveLength(0);
    expect(engine.activeOverlay.previewGeometry).toBeNull();
    expect(engine.activeOverlay.constructionPoints).toHaveLength(1);

    // Move without mouse button pressed -> live preview appears
    dispatch('pointermove', 1, p1.x, p1.y, 'mouse');
    expect(engine.activeOverlay.previewGeometry).not.toBeNull();

    // Click 2 at endpoint -> commits shape (decomposed into 4 edges for rect)
    dispatch('pointerdown', 1, p1.x, p1.y, 'mouse');
    dispatch('pointerup', 1, p1.x, p1.y, 'mouse');
    expect(engine.elements).toHaveLength(4);
    expect(engine.activeOverlay.constructionPoints).toBeNull();
    expect(engine.activeOverlay.previewGeometry).toBeNull();

    detach();
  });

  it('moves latex problem cards and canvas elements in real time mid-drag before pointerup', () => {
    const { engine, pm, dispatch, setTool, detach } = createHarness(false);
    setTool('lasso');

    pm.insertBoardElement(
      {
        id: 'ltx-drag-1',
        type: 'latex',
        renderMode: 'problem',
        zIndex: 1,
        content: 'Câu hỏi $x=1$',
        x: 120,
        y: 120,
        fontSize: 17,
        color: '#1e293b',
        width: 300,
        height: 100,
        bbox: { minX: 120, minY: 120, maxX: 420, maxY: 220 },
      },
      true
    );

    const startScreen = engine.camera.worldToScreen(200, 170);
    dispatch('pointerdown', 1, startScreen.x, startScreen.y, 'mouse');
    dispatch('pointermove', 1, startScreen.x + 64, startScreen.y + 32, 'mouse');

    // Mid-drag (before pointerup): actual element x/y must move together with its selection bbox!
    const movedLive = engine.elements.find((e) => e.id === 'ltx-drag-1')!;
    expect(movedLive.bbox.minX).toBe(184);
    expect(movedLive.bbox.minY).toBe(152);
    expect(engine.activeOverlay.selection?.bbox.minX).toBe(184);
    expect(engine.activeOverlay.selection?.bbox.minY).toBe(152);

    dispatch('pointerup', 1, startScreen.x + 64, startScreen.y + 32, 'mouse');
    detach();
  });

  it('zooms smoothly and rapidly via animated zoomByStep glide', () => {
    const rafQueue: FrameRequestCallback[] = [];
    const { engine, pm, detach } = createHarness(false);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    pm.zoomByStep(1.35);
    pm.zoomByStep(1.35);

    for (let i = 0; i < 40 && rafQueue.length > 0; i++) {
      const cb = rafQueue.shift()!;
      cb(performance.now());
    }

    expect(engine.camera.zoom).toBeCloseTo(1.35 * 1.35, 2);
    detach();
  });

  it('selects all unlocked board elements when selectAll is called', () => {
    const { engine, pm, detach } = createHarness(false);

    pm.insertBoardElements(
      [
        {
          id: 'el-a',
          type: 'frame',
          zIndex: 1,
          x: 100,
          y: 100,
          width: 200,
          height: 120,
          title: 'Chú ý',
          color: '#650f12',
          style: 'left-bar',
          bbox: { minX: 100, minY: 100, maxX: 300, maxY: 220 },
        },
        {
          id: 'el-b',
          type: 'latex',
          zIndex: 2,
          content: '$x^2=1$',
          x: 340,
          y: 140,
          fontSize: 20,
          color: '#0f172a',
          width: 100,
          height: 40,
          bbox: { minX: 340, minY: 140, maxX: 440, maxY: 180 },
        },
        {
          id: 'el-locked',
          type: 'frame',
          zIndex: 3,
          locked: true,
          x: 500,
          y: 500,
          width: 80,
          height: 80,
          title: '',
          color: '#650f12',
          style: 'dashed-border',
          bbox: { minX: 500, minY: 500, maxX: 580, maxY: 580 },
        },
      ],
      false
    );

    const count = pm.selectAll();
    expect(count).toBe(2);
    expect(engine.activeOverlay.selection?.selectedCount).toBe(2);
    expect(engine.activeOverlay.selection?.bbox).toEqual({
      minX: 100,
      minY: 100,
      maxX: 440,
      maxY: 220,
    });
    detach();
  });

  it('keeps locked full-page PDF images fixed so lasso click/drag cannot select or move them', () => {
    const { engine, pm, dispatch, setTool, detach } = createHarness(false);

    pm.insertBoardElements(
      [
        {
          id: 'pdf-page-1',
          type: 'image',
          zIndex: 1,
          assetId: '',
          pdfSource: { pdfAssetId: 'ast_pdf', pageNumber: 1 },
          locked: true,
          x: 0,
          y: 0,
          width: 794,
          height: 1123,
          rotation: 0,
          filterMode: 'original',
          bbox: { minX: 0, minY: 0, maxX: 794, maxY: 1123 },
        },
        {
          id: 'ink-on-pdf',
          type: 'stroke',
          zIndex: 2,
          color: '#dc2626',
          size: 3,
          opacity: 1,
          dashed: false,
          pressureEnabled: false,
          tool: 'pen',
          points: [
            { x: 200, y: 200, pressure: 0.5 },
            { x: 260, y: 200, pressure: 0.5 },
          ],
          bbox: { minX: 198, minY: 198, maxX: 262, maxY: 202 },
        },
      ],
      false
    );

    setTool('lasso');
    // Click & drag over empty PDF area (400, 400 -> 450, 450): PDF must stay unselected and unmoved
    dispatch('pointerdown', 1, 400, 400, 'mouse');
    dispatch('pointermove', 1, 450, 450, 'mouse');
    dispatch('pointerup', 1, 450, 450, 'mouse');

    expect(pm.selectedIds.size).toBe(0);
    const pdfAfter = engine.elements.find((e) => e.id === 'pdf-page-1');
    expect(pdfAfter && pdfAfter.type === 'image' ? pdfAfter.x : -1).toBe(0);
    expect(pdfAfter && pdfAfter.type === 'image' ? pdfAfter.y : -1).toBe(0);

    // Selecting all only picks up the unlocked ink stroke, leaving the PDF page untouched
    const selectedCount = pm.selectAll();
    expect(selectedCount).toBe(1);
    expect(pm.selectedIds.has('ink-on-pdf')).toBe(true);
    expect(pm.selectedIds.has('pdf-page-1')).toBe(false);
    detach();
  });

  it('commits pen strokes incrementally with smooth pointerup tail flush and undo support', () => {
    const { engine, history, dispatch, setTool, detach } = createHarness(false);
    setTool('pen');

    const p0 = engine.camera.worldToScreen(120, 120);
    const p1 = engine.camera.worldToScreen(210, 150);
    const p2 = engine.camera.worldToScreen(300, 200);

    dispatch('pointerdown', 10, p0.x, p0.y, 'pen');
    dispatch('pointermove', 10, p1.x, p1.y, 'pen');
    dispatch('pointerup', 10, p2.x, p2.y, 'pen');

    expect(engine.elements).toHaveLength(1);
    const committed = engine.elements[0] as StrokeElement;
    expect(committed.type).toBe('stroke');
    const lastPt = committed.points[committed.points.length - 1];
    expect(lastPt.x).toBeCloseTo(300, 1);
    expect(lastPt.y).toBeCloseTo(200, 1);
    expect(engine.activeOverlay.stroke).toBeNull();

    // Undo removes the incrementally committed stroke cleanly
    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    expect(undone).toHaveLength(0);
    detach();
  });

  it('ignores hovering pen events and zero-pressure pre-contact triggers until nib pressure > 0', () => {
    const { engine, dispatch, setTool, detach } = createHarness(false);
    setTool('pen');

    const p0 = engine.camera.worldToScreen(150, 150);
    const p1 = engine.camera.worldToScreen(220, 180);
    const p2 = engine.camera.worldToScreen(310, 240);
    const pHover = engine.camera.worldToScreen(650, 500);

    // 1. Hovering pen with buttons === 0 must never start a stroke
    dispatch('pointerdown', 20, p0.x, p0.y, 'pen', { buttons: 0, pressure: 0 });
    dispatch('pointermove', 20, p1.x, p1.y, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.stroke).toBeNull();
    expect(engine.elements).toHaveLength(0);

    // 2. Spurious pointerdown with pressure === 0 (e.g. hover click / pre-contact) draws nothing if lifted with pressure === 0
    dispatch('pointerdown', 21, p0.x, p0.y, 'pen', { buttons: 1, pressure: 0 });
    dispatch('pointermove', 21, p1.x, p1.y, 'pen', { buttons: 1, pressure: 0 });
    expect(engine.activeOverlay.stroke).toBeNull();
    dispatch('pointerup', 21, p1.x, p1.y, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.elements).toHaveLength(0);

    // 3. Deferred contact promotes once real nib pressure > 0 arrives, and stops cleanly if buttons === 0 occurs on move
    dispatch('pointerdown', 22, p0.x, p0.y, 'pen', { buttons: 1, pressure: 0 });
    dispatch('pointermove', 22, p1.x, p1.y, 'pen', { buttons: 1, pressure: 0.25 });
    expect(engine.activeOverlay.stroke).not.toBeNull();
    dispatch('pointermove', 22, p2.x, p2.y, 'pen', { buttons: 1, pressure: 0.4 });
    // Simulate missed pointerup followed by hover movement far away with buttons === 0
    dispatch('pointermove', 22, pHover.x, pHover.y, 'pen', { buttons: 0, pressure: 0 });

    expect(engine.activeOverlay.stroke).toBeNull();
    expect(engine.elements).toHaveLength(1);
    const committed = engine.elements[0] as StrokeElement;
    // Last point stays at p2 (310, 240), NOT dragged out to pHover (650, 500)
    const endPt = committed.points[committed.points.length - 1];
    expect(endPt.x).toBeLessThan(350);
    expect(endPt.y).toBeLessThan(280);

    detach();
  });

  it('clears eraserCursor cleanly on tool change and erases incrementally with undo', () => {
    const { engine, history, pm, dispatch, setTool, detach } = createHarness(false);
    setTool('pen');

    const p0 = engine.camera.worldToScreen(120, 120);
    const p1 = engine.camera.worldToScreen(240, 120);
    dispatch('pointerdown', 30, p0.x, p0.y, 'pen');
    dispatch('pointermove', 30, p1.x, p1.y, 'pen');
    dispatch('pointerup', 30, p1.x, p1.y, 'pen');
    expect(engine.elements).toHaveLength(1);

    // Switch to eraser and hover over the board
    setTool('eraser');
    const mid = engine.camera.worldToScreen(180, 120);
    dispatch('pointermove', 30, mid.x, mid.y, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.eraserCursor).not.toBeNull();

    // Switching back to pen clears the ghost eraser cursor immediately
    setTool('pen');
    pm.handleToolChanged('pen');
    expect(engine.activeOverlay.eraserCursor).toBeNull();

    // Drag with eraser over the stroke -> erases & cleans up cursor, supports undo
    setTool('eraser');
    pm.handleToolChanged('eraser');
    dispatch('pointerdown', 30, mid.x - 10, mid.y, 'pen');
    dispatch('pointermove', 30, mid.x + 15, mid.y, 'pen');
    dispatch('pointerup', 30, mid.x + 15, mid.y, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.elements).toHaveLength(0);
    expect(engine.activeOverlay.eraserCursor).toBeNull();

    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    expect(undone).toHaveLength(1);
    detach();
  });

  it('scales discrete Ctrl+mouse wheel notches gently (~10-14%) while keeping trackpad pinch 1:1', () => {
    const rafQueue: FrameRequestCallback[] = [];
    const { engine, dispatchWheel, detach } = createHarness(false);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    const fireWheel = (deltaY: number, deltaMode = 0) => {
      dispatchWheel({
        ctrlKey: true,
        deltaY,
        deltaMode,
      });
    };

    const initialZoom = engine.camera.zoom;
    fireWheel(-120, 0);
    for (let i = 0; i < 40 && rafQueue.length > 0; i++) {
      const cb = rafQueue.shift()!;
      cb(performance.now());
    }
    // Single 120px wheel notch should zoom ~12% (not 74%)
    expect(engine.camera.zoom).toBeGreaterThan(initialZoom * 1.08);
    expect(engine.camera.zoom).toBeLessThan(initialZoom * 1.16);

    // Trackpad pinch micro-delta tracks immediately
    const beforePinch = engine.camera.zoom;
    fireWheel(-8, 0);
    expect(engine.camera.zoom).toBeCloseTo(beforePinch * Math.exp(8 * 0.0065), 4);
    detach();
  });

  it('suppresses noisy predicted tip points during slow movement while capturing smooth slow steps', () => {
    const { engine, dispatch, detach } = createHarness(false);
    dispatch('pointerdown', 401, 400, 200, 'pen');
    dispatch('pointermove', 401, 401, 200.5, 'pen');
    dispatch('pointermove', 401, 402, 201, 'pen');
    expect(engine.activeOverlay.stroke).not.toBeNull();
    expect(engine.activeOverlay.stroke!.predictedPoints ?? []).toHaveLength(0);
    expect(engine.activeOverlay.stroke!.points.length).toBe(3);
    dispatch('pointerup', 401, 402, 201, 'pen');
    detach();
  });

  it('commits pen strokes at last real contact point when stylus pressure drops to zero at lift-off', () => {
    const { engine, dispatch, detach } = createHarness(false);
    dispatch('pointerdown', 402, 420, 220, 'pen', { buttons: 1, pressure: 0.6 });
    dispatch('pointermove', 402, 460, 240, 'pen', { buttons: 1, pressure: 0.6 });
    // Stylus hovers off (pressure=0, shifted air position) before pointerup arrives
    dispatch('pointermove', 402, 540, 310, 'pen', { buttons: 1, pressure: 0 });
    expect(engine.elements).toHaveLength(1);
    const committed = engine.elements[0] as StrokeElement;
    const endPt = committed.points[committed.points.length - 1];
    expect(endPt.x).toBeLessThan(480);
    expect(endPt.y).toBeLessThan(260);
    detach();
  });

  it('attaches points and segments directly onto a selected 3D solid so they rotate together', () => {
    const { engine, pm, dispatch, setSolid3DDrawMode, detach } = createHarness(false);
    const solid = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 450,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid, true);

    const vA = solid.vertices.find((v) => v.id === 'A')!;
    const vD = solid.vertices.find((v) => v.id === 'D')!;
    const vS = solid.vertices.find((v) => v.id === 'S')!;
    const midAD = { x: (vA.x + vD.x) / 2, y: (vA.y + vD.y) / 2 };
    const midScreen = engine.camera.worldToScreen(midAD.x, midAD.y);
    const sScreen = engine.camera.worldToScreen(vS.x, vS.y);

    // 1. Draw midpoint M directly on AD using Vẽ trên 3D mode ('point')
    setSolid3DDrawMode('point');
    dispatch('pointerdown', 501, midScreen.x, midScreen.y, 'mouse');
    dispatch('pointerup', 501, midScreen.x, midScreen.y, 'mouse', { buttons: 0 });
    expect(engine.elements).toHaveLength(1);
    const updated1 = engine.elements[0] as GeometryElement;
    expect(updated1.solid3d?.attachedPoints).toHaveLength(1);
    expect(updated1.solid3d?.attachedPoints?.[0].label).toBe('M');

    // 2. Connect edge S-M in 'edge' mode
    setSolid3DDrawMode('edge');
    dispatch('pointerdown', 502, sScreen.x, sScreen.y, 'mouse');
    dispatch('pointerup', 502, sScreen.x, sScreen.y, 'mouse', { buttons: 0 });
    dispatch('pointerdown', 503, midScreen.x, midScreen.y, 'mouse');
    dispatch('pointerup', 503, midScreen.x, midScreen.y, 'mouse', { buttons: 0 });

    const updated2 = engine.elements[0] as GeometryElement;
    expect(engine.elements).toHaveLength(1);
    expect(updated2.solid3d?.attachedEdges).toHaveLength(1);

    // 3. Rotating the solid orbits M and S together cleanly
    pm.beginSolid3DRotation();
    pm.previewSolid3DRotation(1.2, 0.15);
    pm.commitSolid3DRotation();
    const rotated = engine.elements[0] as GeometryElement;
    const rA = rotated.vertices.find((v) => v.id === 'A')!;
    const rD = rotated.vertices.find((v) => v.id === 'D')!;
    const rM = rotated.vertices.find((v) => v.label === 'M')!;
    expect(rM.x).toBeCloseTo((rA.x + rD.x) / 2, 1);
    expect(rM.y).toBeCloseTo((rA.y + rD.y) / 2, 1);

    // 4. Construct midpoint tool (B, C) also attaches parametrically to the 3D solid
    setSolid3DDrawMode('none');
    const rB = rotated.vertices.find((v) => v.id === 'B')!;
    const rC = rotated.vertices.find((v) => v.id === 'C')!;
    pm.finalizeConstruction('midpoint', [
      { x: rB.x, y: rB.y },
      { x: rC.x, y: rC.y },
    ]);
    const finalSolid = engine.elements[0] as GeometryElement;
    expect(engine.elements).toHaveLength(1);
    expect(finalSolid.solid3d?.attachedPoints).toHaveLength(2);
    detach();
  });

  it('respects Hiển thị tên điểm mới (off) and Đặt tên cho điểm mới (popup prompt) on 3D solids', () => {
    const {
      engine,
      pm,
      dispatch,
      setSolid3DDrawMode,
      setShapeShowNewPointLabels,
      setShapePromptPointLabel,
      consumePointPrompt,
      detach,
    } = createHarness(false);

    const solid = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 450,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid, true);

    const vA = solid.vertices.find((v) => v.id === 'A')!;
    const vD = solid.vertices.find((v) => v.id === 'D')!;
    const vB = solid.vertices.find((v) => v.id === 'B')!;
    const vC = solid.vertices.find((v) => v.id === 'C')!;
    const midAD = { x: (vA.x + vD.x) / 2, y: (vA.y + vD.y) / 2 };
    const midADScreen = engine.camera.worldToScreen(midAD.x, midAD.y);
    const midBCScreen = engine.camera.worldToScreen((vB.x + vC.x) / 2, (vB.y + vC.y) / 2);

    // 1. When shapeShowNewPointLabels is OFF, newly attached point on AD must have no label
    setShapeShowNewPointLabels(false);
    setSolid3DDrawMode('point');
    dispatch('pointerdown', 601, midADScreen.x, midADScreen.y, 'mouse');
    dispatch('pointerup', 601, midADScreen.x, midADScreen.y, 'mouse', { buttons: 0 });
    const afterHiddenLabel = engine.elements[0] as GeometryElement;
    expect(afterHiddenLabel.solid3d?.attachedPoints).toHaveLength(1);
    expect(afterHiddenLabel.solid3d?.attachedPoints?.[0].label).toBeUndefined();

    // 2. When shapePromptPointLabel is ON, clicking edge BC triggers popup and saves user-typed label 'K'
    setShapePromptPointLabel(true);
    dispatch('pointerdown', 602, midBCScreen.x, midBCScreen.y, 'mouse');
    dispatch('pointerup', 602, midBCScreen.x, midBCScreen.y, 'mouse', { buttons: 0 });
    const promptReq = consumePointPrompt();
    expect(promptReq).not.toBeNull();
    promptReq!.onConfirm('K');

    const afterCustomLabel = engine.elements[0] as GeometryElement;
    expect(afterCustomLabel.solid3d?.attachedPoints).toHaveLength(2);
    expect(afterCustomLabel.solid3d?.attachedPoints?.[1].label).toBe('K');
    expect(afterCustomLabel.vertices.find((v) => v.label === 'K')).toBeDefined();
    detach();
  });

  it('attaches parallel-line and perp-line constructions parametrically onto 3D solids so they rotate together', () => {
    const { engine, pm, detach } = createHarness(false);
    const solid = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 450,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid, true);

    const vS = solid.vertices.find((v) => v.id === 'S')!;
    const vB = solid.vertices.find((v) => v.id === 'B')!;
    const vD = solid.vertices.find((v) => v.id === 'D')!;
    const vC = solid.vertices.find((v) => v.id === 'C')!;

    pm.finalizeConstruction('parallel-line', [
      { x: vS.x, y: vS.y },
      { x: vB.x, y: vB.y },
      { x: vD.x, y: vD.y },
    ]);
    pm.finalizeConstruction('perp-line', [
      { x: vS.x, y: vS.y },
      { x: vC.x, y: vC.y },
      { x: vD.x, y: vD.y },
    ]);

    expect(engine.elements).toHaveLength(1);
    const beforeOrbit = engine.elements[0] as GeometryElement;
    expect(beforeOrbit.solid3d?.attachedLines).toHaveLength(2);
    const parId = beforeOrbit.solid3d!.attachedLines![0].id;
    const parBefore = beforeOrbit.vertices.find((v) => v.id === `__line_${parId}_0`)!;

    pm.beginSolid3DRotation();
    pm.previewSolid3DRotation(1.1, 0.2);
    pm.commitSolid3DRotation();

    const afterOrbit = engine.elements[0] as GeometryElement;
    const parAfter = afterOrbit.vertices.find((v) => v.id === parBefore.id)!;
    expect(parAfter.x).not.toBeCloseTo(parBefore.x, 1);

    // 2. Placing point-on-object on that 3D parallel line + segment O-I + line-plane intersection keeps everything attached on rotation
    const l0 = afterOrbit.vertices.find((v) => v.id === `__line_${parId}_0`)!;
    const l1 = afterOrbit.vertices.find((v) => v.id === `__line_${parId}_1`)!;
    const onLine = { x: l0.x + (l1.x - l0.x) * 0.75, y: l0.y + (l1.y - l0.y) * 0.75 };
    pm.finalizeConstruction('point-on-object', [onLine]);
    expect(engine.elements).toHaveLength(1);
    const afterPointOnLine = engine.elements[0] as GeometryElement;
    const ptI = afterPointOnLine.vertices.find((v) =>
      v.id.startsWith('p3d') && Math.hypot(v.x - onLine.x, v.y - onLine.y) < 10
    )!;
    expect(ptI).toBeDefined();

    const rB = afterPointOnLine.vertices.find((v) => v.id === 'B')!;
    const rS = afterPointOnLine.vertices.find((v) => v.id === 'S')!;
    const rA = afterPointOnLine.vertices.find((v) => v.id === 'A')!;
    const rD = afterPointOnLine.vertices.find((v) => v.id === 'D')!;
    pm.finalizeConstruction('segment-2pt', [
      { x: rB.x, y: rB.y },
      { x: ptI.x, y: ptI.y },
    ]);
    pm.finalizeConstruction('intersect-line-plane', [
      { x: rB.x, y: rB.y },
      { x: ptI.x, y: ptI.y },
      { x: rS.x, y: rS.y },
      { x: rA.x, y: rA.y },
      { x: rD.x, y: rD.y },
    ]);
    expect(engine.elements).toHaveLength(1);
    const withAll3D = engine.elements[0] as GeometryElement;
    expect(withAll3D.solid3d?.attachedPoints?.some((p) => p.kind === 'line-plane')).toBe(true);
    detach();
  });

  it('moves 2D point-on-object points and dependent segments when dragging the host 2D line or endpoint', () => {
    const { engine, history, pm, dispatch, setTool, setConstructionTool, detach } =
      createHarness(false);

    // Construct 2D segment AB
    pm.finalizeConstruction('segment-2pt', [
      { x: 200, y: 200 },
      { x: 400, y: 200 },
    ]);
    // Place point-on-object P at midpoint (300, 200) of AB
    pm.finalizeConstruction('point-on-object', [{ x: 300, y: 204 }]);
    // Connect segment from (300, 100) to P (300, 200)
    pm.finalizeConstruction('segment-2pt', [
      { x: 300, y: 100 },
      { x: 300, y: 200 },
    ]);

    expect(engine.elements).toHaveLength(3);
    const hostSeg = engine.elements[0] as GeometryElement;
    const ptEl = engine.elements[1] as GeometryElement;
    const connSeg = engine.elements[2] as GeometryElement;
    expect(ptEl.constraints?.[0].kind).toBe('point-on-edge');
    expect(connSeg.constraints?.[0].kind).toBe('follow-vertex');

    // Drag endpoint B of AB down to (400, 300) using move-point
    setTool('construct');
    setConstructionTool('move-point');
    const bScreen = engine.camera.worldToScreen(hostSeg.vertices[1].x, hostSeg.vertices[1].y);
    const bTargetScreen = engine.camera.worldToScreen(400, 300);
    dispatch('pointerdown', 701, bScreen.x, bScreen.y, 'mouse');
    dispatch('pointermove', 701, bTargetScreen.x, bTargetScreen.y, 'mouse');
    dispatch('pointerup', 701, bTargetScreen.x, bTargetScreen.y, 'mouse', { buttons: 0 });

    // P should stay at midpoint of rotated AB: (300, 250) and connSeg end follows to (300, 250)!
    const movedPt = engine.elements[1] as GeometryElement;
    const movedConn = engine.elements[2] as GeometryElement;
    expect(movedPt.vertices[0].x).toBeCloseTo(300, 1);
    expect(movedPt.vertices[0].y).toBeCloseTo(250, 1);
    expect(movedConn.vertices[1].x).toBeCloseTo(300, 1);
    expect(movedConn.vertices[1].y).toBeCloseTo(250, 1);

    // Undo restores original positions cleanly
    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    const restoredPt = undone![1] as GeometryElement;
    expect(restoredPt.vertices[0].y).toBeCloseTo(200, 1);
    detach();
  });

  it('moves standalone connected points G, E and dependent midpoint M when dragging segment GE itself', () => {
    const { engine, history, pm, dispatch, setTool, detach } = createHarness(false);

    // Create G, E, segment GE, and midpoint M
    pm.finalizeConstruction('point', [{ x: 192, y: 160 }]);
    pm.finalizeConstruction('point', [{ x: 320, y: 224 }]);
    pm.finalizeConstruction('segment-2pt', [
      { x: 192, y: 160 },
      { x: 320, y: 224 },
    ]);
    pm.finalizeConstruction('midpoint', [
      { x: 192, y: 160 },
      { x: 320, y: 224 },
    ]);

    expect(engine.elements).toHaveLength(4);
    const ptG = engine.elements[0] as GeometryElement;
    const ptE = engine.elements[1] as GeometryElement;
    const segGE = engine.elements[2] as GeometryElement;
    const ptM = engine.elements[3] as GeometryElement;
    expect(ptM.constraints?.[0].kind).toBe('midpoint');

    // Drag ONLY segment GE by exact grid delta (+64, +96) from midpoint (256, 192) -> (320, 288)
    // Wait: first ensure M doesn't intercept at (256, 192) -> click at t=0.25 of GE (224, 176)!
    setTool('lasso');
    const clickOnSeg = engine.camera.worldToScreen(224, 176);
    const dragTarget = engine.camera.worldToScreen(224 + 64, 176 + 96);
    dispatch('pointerdown', 702, clickOnSeg.x, clickOnSeg.y, 'mouse');
    dispatch('pointermove', 702, dragTarget.x, dragTarget.y, 'mouse');
    dispatch('pointerup', 702, dragTarget.x, dragTarget.y, 'mouse', { buttons: 0 });

    const movedG = engine.elements.find((e) => e.id === ptG.id) as GeometryElement;
    const movedE = engine.elements.find((e) => e.id === ptE.id) as GeometryElement;
    const movedSeg = engine.elements.find((e) => e.id === segGE.id) as GeometryElement;
    const movedM = engine.elements.find((e) => e.id === ptM.id) as GeometryElement;

    expect(movedSeg.vertices[0].x).toBeCloseTo(192 + 64, 1);
    expect(movedSeg.vertices[0].y).toBeCloseTo(160 + 96, 1);
    expect(movedG.vertices[0].x).toBeCloseTo(192 + 64, 1);
    expect(movedG.vertices[0].y).toBeCloseTo(160 + 96, 1);
    expect(movedE.vertices[0].x).toBeCloseTo(320 + 64, 1);
    expect(movedE.vertices[0].y).toBeCloseTo(224 + 96, 1);
    expect(movedM.vertices[0].x).toBeCloseTo(256 + 64, 1);
    expect(movedM.vertices[0].y).toBeCloseTo(192 + 96, 1);

    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    const restG = undone!.find((e) => e.id === ptG.id) as GeometryElement;
    expect(restG.vertices[0].x).toBeCloseTo(192, 1);
    expect(restG.vertices[0].y).toBeCloseTo(160, 1);
    detach();
  });

  it('auto-attaches ratio points (1/3, 2/3, 1/2, 1/4, 3/4) placed with point tool so moving the segment moves them too', () => {
    const { engine, pm, dispatch, setTool, detach } = createHarness(false);

    // Draw segment KL from (192, 160) to (384, 160)
    pm.finalizeConstruction('segment-2pt', [
      { x: 192, y: 160 },
      { x: 384, y: 160 },
    ]);
    // Place point P with free point tool directly at 1/3 along KL: (256, 160)
    pm.finalizeConstruction('point', [{ x: 256, y: 160 }]);

    expect(engine.elements).toHaveLength(2);
    const ptP = engine.elements[1] as GeometryElement;
    expect(ptP.constraints?.[0].kind).toBe('point-on-edge');
    if (ptP.constraints?.[0].kind === 'point-on-edge') {
      expect(ptP.constraints[0].t).toBeCloseTo(1 / 3, 4);
    }

    // Drag ONLY segment KL upward by (0, -64) from x=320 (away from P at x=256)
    setTool('lasso');
    const clickSeg = engine.camera.worldToScreen(320, 160);
    const dragUp = engine.camera.worldToScreen(320, 96);
    dispatch('pointerdown', 703, clickSeg.x, clickSeg.y, 'mouse');
    dispatch('pointermove', 703, dragUp.x, dragUp.y, 'mouse');
    dispatch('pointerup', 703, dragUp.x, dragUp.y, 'mouse', { buttons: 0 });

    const movedP = engine.elements[1] as GeometryElement;
    expect(movedP.vertices[0].x).toBeCloseTo(256, 1);
    expect(movedP.vertices[0].y).toBeCloseTo(96, 1);
    detach();
  });

  it('selects and deletes only a single point when clicking the point, and selects only the segment when clicking the segment', () => {
    const { engine, pm, dispatch, setTool, getSelectedIds, detach } = createHarness(false);

    // Standalone K, L, diagonal segment KL, and point P inside KL's bbox (and also Q on KL)
    pm.finalizeConstruction('point', [{ x: 160, y: 120 }]);
    pm.finalizeConstruction('point', [{ x: 360, y: 240 }]);
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 120 },
      { x: 360, y: 240 },
    ]);
    pm.finalizeConstruction('point', [{ x: 220, y: 220 }]);

    expect(engine.elements).toHaveLength(4);
    const segKL = engine.elements[2];
    const ptP = engine.elements[3];

    setTool('lasso');

    // Click strictly on segment KL (say midpoint 260, 180) -> selects ONLY segKL
    const segClick = engine.camera.worldToScreen(260, 180);
    dispatch('pointerdown', 801, segClick.x, segClick.y, 'mouse');
    dispatch('pointerup', 801, segClick.x, segClick.y, 'mouse', { buttons: 0 });
    expect(getSelectedIds()).toEqual([segKL.id]);

    // Click on point P (inside segKL's bounding box) -> switches selection cleanly to ONLY ptP
    const pClick = engine.camera.worldToScreen(220, 220);
    dispatch('pointerdown', 802, pClick.x, pClick.y, 'mouse');
    dispatch('pointerup', 802, pClick.x, pClick.y, 'mouse', { buttons: 0 });
    expect(getSelectedIds()).toEqual([ptP.id]);

    // Deleting selection deletes ONLY P, leaving K, L, KL intact
    pm.deleteSelection();
    expect(engine.elements).toHaveLength(3);
    expect(engine.elements.some((e) => e.id === ptP.id)).toBe(false);
    expect(engine.elements.some((e) => e.id === segKL.id)).toBe(true);
    detach();
  });

  it('keeps intersection point J locked to FG ∩ HI when dragging segment HI', () => {
    const { engine, pm, dispatch, setTool, detach } = createHarness(false);

    // Segment FG: (100, 300) -> (300, 100)  => y = 400 - x
    pm.finalizeConstruction('segment-2pt', [
      { x: 100, y: 300 },
      { x: 300, y: 100 },
    ]);
    // Segment HI: (100, 100) -> (300, 300)  => y = x
    pm.finalizeConstruction('segment-2pt', [
      { x: 100, y: 100 },
      { x: 300, y: 300 },
    ]);
    // Intersection point J at (200, 200) via point tool
    pm.finalizeConstruction('point', [{ x: 200, y: 200 }]);

    expect(engine.elements).toHaveLength(3);
    const ptJ = engine.elements[2] as GeometryElement;
    expect(ptJ.constraints?.[0].kind).toBe('line-line-intersection');

    // Drag HI right by (+64, 0) => HI becomes y = x - 64; new FG ∩ HI: x - 64 = 400 - x => x = 232, y = 168
    setTool('lasso');
    const clickHI = engine.camera.worldToScreen(260, 260);
    const dragHI = engine.camera.worldToScreen(260 + 64, 260);
    dispatch('pointerdown', 810, clickHI.x, clickHI.y, 'mouse');
    dispatch('pointermove', 810, dragHI.x, dragHI.y, 'mouse');
    dispatch('pointerup', 810, dragHI.x, dragHI.y, 'mouse', { buttons: 0 });

    const movedJ = engine.elements[2] as GeometryElement;
    expect(movedJ.vertices[0].x).toBeCloseTo(232, 1);
    expect(movedJ.vertices[0].y).toBeCloseTo(168, 1);
    detach();
  });

  it('keeps 2D parallel and perpendicular lines reactive when moving endpoints or line KL', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Horizontal segment KL: (160, 224) -> (320, 224) and standalone point M (240, 128)
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);
    pm.finalizeConstruction('point', [{ x: 240, y: 128 }]);
    pm.finalizeConstruction('parallel-line', [
      { x: 240, y: 128 },
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);
    pm.finalizeConstruction('perp-line', [
      { x: 240, y: 128 },
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);

    expect(engine.elements).toHaveLength(4);
    expect((engine.elements[2] as GeometryElement).constraints?.[0].kind).toBe('parallel-line');
    expect((engine.elements[3] as GeometryElement).constraints?.[0].kind).toBe('perp-line');

    // Drag endpoint L down from (320, 224) to (320, 384) => KL becomes 45deg diagonal (160,160)
    setTool('construct');
    setConstructionTool('move-point');
    const lScreen = engine.camera.worldToScreen(320, 224);
    const lNewScreen = engine.camera.worldToScreen(320, 384);
    dispatch('pointerdown', 820, lScreen.x, lScreen.y, 'mouse');
    dispatch('pointermove', 820, lNewScreen.x, lNewScreen.y, 'mouse');
    dispatch('pointerup', 820, lNewScreen.x, lNewScreen.y, 'mouse', { buttons: 0 });

    const parLine = engine.elements[2] as GeometryElement;
    const p0 = parLine.vertices.find((v) => v.id === 'v0')!;
    const vp = parLine.vertices.find((v) => v.id === 'vp')!;
    const p1 = parLine.vertices.find((v) => v.id === 'v1')!;
    expect(vp.x).toBeCloseTo(240, 1);
    expect(vp.y).toBeCloseTo(128, 1);
    // Slope of rotated KL is (384 - 224) / (320 - 160) = 1
    expect((p1.y - p0.y) / (p1.x - p0.x)).toBeCloseTo(1, 2);

    const perpLine = engine.elements[3] as GeometryElement;
    const qP = perpLine.vertices.find((v) => v.id === 'p0')!;
    const qH = perpLine.vertices.find((v) => v.id === 'h0')!;
    // Perpendicular to slope 1 has slope -1
    expect((qH.y - qP.y) / (qH.x - qP.x)).toBeCloseTo(-1, 2);
    detach();
  });

  it('selects and deletes only a single point when clicking the point, and selects only the segment when clicking the segment', () => {
    const { engine, pm, dispatch, setTool, getSelectedIds, detach } = createHarness(false);

    // Standalone K, L, diagonal segment KL, and point P inside KL's bbox (and also Q on KL)
    pm.finalizeConstruction('point', [{ x: 160, y: 120 }]);
    pm.finalizeConstruction('point', [{ x: 360, y: 240 }]);
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 120 },
      { x: 360, y: 240 },
    ]);
    pm.finalizeConstruction('point', [{ x: 220, y: 220 }]);

    expect(engine.elements).toHaveLength(4);
    const segKL = engine.elements[2];
    const ptP = engine.elements[3];

    setTool('lasso');

    // Click strictly on segment KL (say midpoint 260, 180) -> selects ONLY segKL
    const segClick = engine.camera.worldToScreen(260, 180);
    dispatch('pointerdown', 801, segClick.x, segClick.y, 'mouse');
    dispatch('pointerup', 801, segClick.x, segClick.y, 'mouse', { buttons: 0 });
    expect(getSelectedIds()).toEqual([segKL.id]);

    // Click on point P (inside segKL's bounding box) -> switches selection cleanly to ONLY ptP
    const pClick = engine.camera.worldToScreen(220, 220);
    dispatch('pointerdown', 802, pClick.x, pClick.y, 'mouse');
    dispatch('pointerup', 802, pClick.x, pClick.y, 'mouse', { buttons: 0 });
    expect(getSelectedIds()).toEqual([ptP.id]);

    // Deleting selection deletes ONLY P, leaving K, L, KL intact
    pm.deleteSelection();
    expect(engine.elements).toHaveLength(3);
    expect(engine.elements.some((e) => e.id === ptP.id)).toBe(false);
    expect(engine.elements.some((e) => e.id === segKL.id)).toBe(true);
    detach();
  });

  it('keeps intersection point J locked to FG ∩ HI when dragging segment HI', () => {
    const { engine, pm, dispatch, setTool, detach } = createHarness(false);

    // Segment FG: (100, 300) -> (300, 100)  => y = 400 - x
    pm.finalizeConstruction('segment-2pt', [
      { x: 100, y: 300 },
      { x: 300, y: 100 },
    ]);
    // Segment HI: (100, 100) -> (300, 300)  => y = x
    pm.finalizeConstruction('segment-2pt', [
      { x: 100, y: 100 },
      { x: 300, y: 300 },
    ]);
    // Intersection point J at (200, 200) via point tool
    pm.finalizeConstruction('point', [{ x: 200, y: 200 }]);

    expect(engine.elements).toHaveLength(3);
    const ptJ = engine.elements[2] as GeometryElement;
    expect(ptJ.constraints?.[0].kind).toBe('line-line-intersection');

    // Drag HI right by (+64, 0) => HI becomes y = x - 64; new FG ∩ HI: x - 64 = 400 - x => x = 232, y = 168
    setTool('lasso');
    const clickHI = engine.camera.worldToScreen(260, 260);
    const dragHI = engine.camera.worldToScreen(260 + 64, 260);
    dispatch('pointerdown', 810, clickHI.x, clickHI.y, 'mouse');
    dispatch('pointermove', 810, dragHI.x, dragHI.y, 'mouse');
    dispatch('pointerup', 810, dragHI.x, dragHI.y, 'mouse', { buttons: 0 });

    const movedJ = engine.elements[2] as GeometryElement;
    expect(movedJ.vertices[0].x).toBeCloseTo(232, 1);
    expect(movedJ.vertices[0].y).toBeCloseTo(168, 1);
    detach();
  });

  it('keeps 2D parallel and perpendicular lines reactive when moving endpoints or line KL', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Horizontal segment KL: (160, 224) -> (320, 224) and standalone point M (240, 128)
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);
    pm.finalizeConstruction('point', [{ x: 240, y: 128 }]);
    pm.finalizeConstruction('parallel-line', [
      { x: 240, y: 128 },
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);
    pm.finalizeConstruction('perp-line', [
      { x: 240, y: 128 },
      { x: 160, y: 224 },
      { x: 320, y: 224 },
    ]);

    expect(engine.elements).toHaveLength(4);
    expect((engine.elements[2] as GeometryElement).constraints?.[0].kind).toBe('parallel-line');
    expect((engine.elements[3] as GeometryElement).constraints?.[0].kind).toBe('perp-line');

    // Drag endpoint L down from (320, 224) to (320, 384) => KL becomes 45deg diagonal (160,160)
    setTool('construct');
    setConstructionTool('move-point');
    const lScreen = engine.camera.worldToScreen(320, 224);
    const lNewScreen = engine.camera.worldToScreen(320, 384);
    dispatch('pointerdown', 820, lScreen.x, lScreen.y, 'mouse');
    dispatch('pointermove', 820, lNewScreen.x, lNewScreen.y, 'mouse');
    dispatch('pointerup', 820, lNewScreen.x, lNewScreen.y, 'mouse', { buttons: 0 });

    const parLine = engine.elements[2] as GeometryElement;
    const p0 = parLine.vertices.find((v) => v.id === 'v0')!;
    const vp = parLine.vertices.find((v) => v.id === 'vp')!;
    const p1 = parLine.vertices.find((v) => v.id === 'v1')!;
    expect(vp.x).toBeCloseTo(240, 1);
    expect(vp.y).toBeCloseTo(128, 1);
    // Slope of rotated KL is (384 - 224) / (320 - 160) = 1
    expect((p1.y - p0.y) / (p1.x - p0.x)).toBeCloseTo(1, 2);

    const perpLine = engine.elements[3] as GeometryElement;
    const qP = perpLine.vertices.find((v) => v.id === 'p0')!;
    const qH = perpLine.vertices.find((v) => v.id === 'h0')!;
    // Perpendicular to slope 1 has slope -1
    expect((qH.y - qP.y) / (qH.x - qP.x)).toBeCloseTo(-1, 2);
    detach();
  });

  it('keeps angle-bisector, median, and perp-bisector reactive when moving rays or vertices', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Ray BA: (160, 160) <- (160, 288)  (vertical up), Ray BC: (160, 288) -> (288, 288) (horizontal right)
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 288 },
      { x: 160, y: 160 },
    ]);
    pm.finalizeConstruction('segment-2pt', [
      { x: 160, y: 288 },
      { x: 288, y: 288 },
    ]);
    // Initially angle ABC = 90deg -> bisector points along (1, -1) => dx = -dy
    pm.finalizeConstruction('angle-bisector', [
      { x: 160, y: 160 },
      { x: 160, y: 288 },
      { x: 288, y: 288 },
    ]);
    pm.finalizeConstruction('median', [
      { x: 160, y: 160 },
      { x: 160, y: 288 },
      { x: 288, y: 288 },
    ]);
    pm.finalizeConstruction('perp-bisector', [
      { x: 160, y: 288 },
      { x: 288, y: 288 },
    ]);

    expect((engine.elements[2] as GeometryElement).constraints?.[0].kind).toBe('angle-bisector');
    expect((engine.elements[3] as GeometryElement).constraints?.[0].kind).toBe('median');
    expect((engine.elements[4] as GeometryElement).constraints?.[0].kind).toBe('perp-bisector');

    // Rotate C from (288, 288) UP to (288, 160) (45deg) => angle ABC shrinks to 45deg!
    setTool('construct');
    setConstructionTool('move-point');
    const cScreen = engine.camera.worldToScreen(288, 288);
    const cNewScreen = engine.camera.worldToScreen(288, 160);
    dispatch('pointerdown', 830, cScreen.x, cScreen.y, 'mouse');
    dispatch('pointermove', 830, cNewScreen.x, cNewScreen.y, 'mouse');
    dispatch('pointerup', 830, cNewScreen.x, cNewScreen.y, 'mouse', { buttons: 0 });

    const bis = engine.elements[2] as GeometryElement;
    const bV = bis.vertices.find((v) => v.id === 'b')!;
    const tV = bis.vertices.find((v) => v.id === 't')!;
    // Angle between BA (0, -1) and BC (1/sqrt2, -1/sqrt2): bisector is at 22.5deg from vertical => dx > 0, -dy / dx = tan(67.5) ≈ 2.414
    const bisAngleFromUp = Math.atan2(tV.x - bV.x, bV.y - tV.y);
    expect(bisAngleFromUp).toBeCloseTo(Math.PI / 8, 2);

    const med = engine.elements[3] as GeometryElement;
    const medM = med.vertices.find((v) => v.id === 'm')!;
    // Midpoint of B(160, 288) and new C(288, 160) is (224, 224)
    expect(medM.x).toBeCloseTo(224, 1);
    expect(medM.y).toBeCloseTo(224, 1);

    const pBis = engine.elements[4] as GeometryElement;
    const pMid = pBis.vertices.find((v) => v.id === 'm')!;
    expect(pMid.x).toBeCloseTo(224, 1);
    expect(pMid.y).toBeCloseTo(224, 1);
    detach();
  });

  it('tracks segment-2pt drawn directly to edge midpoints (medians AF, BG and intersection H) without pre-placed dots', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Triangle ABC on grid multiples (32px): A=(256, 128), B=(128, 320), C=(384, 320)
    pm.finalizeConstruction('polygon-free', [
      { x: 256, y: 128 },
      { x: 128, y: 320 },
      { x: 384, y: 320 },
    ]);
    // Median AF: segment-2pt from A to midpoint of BC (256, 320) directly (no dot F beforehand!)
    pm.finalizeConstruction('segment-2pt', [
      { x: 256, y: 128 },
      { x: 256, y: 320 },
    ]);
    // Median BG: segment-2pt from B to midpoint of AC (320, 224) directly
    pm.finalizeConstruction('segment-2pt', [
      { x: 128, y: 320 },
      { x: 320, y: 224 },
    ]);
    // Centroid H = AF ∩ BG = (256, 256)
    pm.finalizeConstruction('point', [{ x: 256, y: 256 }]);

    expect(engine.elements).toHaveLength(4);
    const segAF = engine.elements[1] as GeometryElement;
    expect(
      segAF.constraints?.find((c) => c.kind === 'point-on-edge' && c.vertexId === 'v1')?.kind
    ).toBe('point-on-edge');

    // Drag vertex C from (384, 320) to grid-aligned (448, 384):
    // New F = (B + C') / 2 = ((128+448)/2, (320+384)/2) = (288, 352)
    // New G = (A + C') / 2 = ((256+448)/2, (128+384)/2) = (352, 256)
    // New H = centroid(A, B, C') = ((256+128+448)/3, (128+320+384)/3) = (277.333, 277.333)
    setTool('construct');
    setConstructionTool('move-point');
    const cScreen = engine.camera.worldToScreen(384, 320);
    const cNewScreen = engine.camera.worldToScreen(448, 384);
    dispatch('pointerdown', 840, cScreen.x, cScreen.y, 'mouse');
    dispatch('pointermove', 840, cNewScreen.x, cNewScreen.y, 'mouse');
    dispatch('pointerup', 840, cNewScreen.x, cNewScreen.y, 'mouse', { buttons: 0 });

    const movedAF = engine.elements[1] as GeometryElement;
    const movedBG = engine.elements[2] as GeometryElement;
    const movedH = engine.elements[3] as GeometryElement;
    expect(movedAF.vertices[1].x).toBeCloseTo(288, 1);
    expect(movedAF.vertices[1].y).toBeCloseTo(352, 1);
    expect(movedBG.vertices[1].x).toBeCloseTo(352, 1);
    expect(movedBG.vertices[1].y).toBeCloseTo(256, 1);
    expect(movedH.vertices[0].x).toBeCloseTo(832 / 3, 1);
    expect(movedH.vertices[0].y).toBeCloseTo(832 / 3, 1);
    detach();
  });

  it('updates point F on circle and downstream circumcircle/angle/conic/reflection dependents across multi-hop edits', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Points D=(256, 256), E=(352, 256) => circle R=96
    pm.finalizeConstruction('point', [{ x: 256, y: 256 }]); // D
    pm.finalizeConstruction('point', [{ x: 352, y: 256 }]); // E
    pm.finalizeConstruction('circle-center-pt', [
      { x: 256, y: 256 },
      { x: 352, y: 256 },
    ]);
    // Place point F on top of circle (256, 160)
    pm.finalizeConstruction('point', [{ x: 256, y: 160 }]);
    // Reflect F across center D => P' at (256, 352)
    pm.finalizeConstruction('reflect-center', [
      { x: 256, y: 160 },
      { x: 256, y: 256 },
    ]);
    // Angle measure ∠EDF = 90° initially
    pm.finalizeConstruction('angle-measure', [
      { x: 352, y: 256 },
      { x: 256, y: 256 },
      { x: 256, y: 160 },
    ]);

    expect(engine.elements).toHaveLength(6);

    // Drag standalone point E from (352, 256) to (416, 256) => R grows from 96 to 160
    setTool('construct');
    setConstructionTool('move-point');
    const eOld = engine.camera.worldToScreen(352, 256);
    const eNew = engine.camera.worldToScreen(416, 256);
    dispatch('pointerdown', 900, eOld.x, eOld.y, 'mouse');
    dispatch('pointermove', 900, eNew.x, eNew.y, 'mouse');
    dispatch('pointerup', 900, eNew.x, eNew.y, 'mouse', { buttons: 0 });

    const circleAfter = engine.elements[2] as GeometryElement;
    const fAfter = engine.elements[3] as GeometryElement;
    const reflAfter = engine.elements[4] as GeometryElement;
    const angAfter = engine.elements[5] as GeometryElement;

    expect(circleAfter.arcs?.[0].rx).toBeCloseTo(160, 1);
    expect(Math.hypot(fAfter.vertices[0].x - 256, fAfter.vertices[0].y - 256)).toBeCloseTo(160, 1);
    expect(fAfter.vertices[0].y).toBeCloseTo(256 - 160, 1);
    // Downstream reflection P' reflects updated F across D -> (256, 256 + 160 = 416)
    const pPrime = reflAfter.vertices.find((v) => v.id === 'pp');
    expect(pPrime?.y).toBeCloseTo(416, 1);
    expect(angAfter.vertices.find((v) => v.id === 'b')?.label).toBe('90°');
    detach();
  });

  it('updates ellipse, circumcircle, and external 2D dependents when rotating a 3D solid', () => {
    const { engine, pm, history, detach } = createHarness(false);

    const solid0 = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 450,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2.4,
      zIndex: 1,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid0, true);

    const v0 = solid0.vertices[0];
    const v1 = solid0.vertices[1];
    const v2 = solid0.vertices[2];
    pm.finalizeConstruction('angle-measure', [v0, v1, v2]);
    pm.finalizeConstruction('circumcircle', [v0, v1, v2]);

    const circBefore = engine.elements[2] as GeometryElement;
    const angBefore = engine.elements[1] as GeometryElement;

    pm.beginSolid3DRotation();
    pm.previewSolid3DRotation(0.65, 0.25);
    pm.commitSolid3DRotation();

    const solidAfter = engine.elements[0] as GeometryElement;
    const angAfter = engine.elements[1] as GeometryElement;
    const circAfter = engine.elements[2] as GeometryElement;

    expect(solidAfter.vertices[0].x).not.toBeCloseTo(v0.x, 1);
    const bAfter = angAfter.vertices.find((v) => v.id === 'b');
    expect(bAfter?.x).toBeCloseTo(solidAfter.vertices[1].x, 2);
    expect(bAfter?.y).toBeCloseTo(solidAfter.vertices[1].y, 2);
    expect(circAfter.arcs?.[0].rx).not.toBeCloseTo(circBefore.arcs?.[0].rx ?? 0, 1);
    expect(angAfter.vertices.find((v) => v.id === 'b')?.label).not.toBe(undefined);
    expect(angBefore.id).toBe(angAfter.id);

    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    const circReverted = undone![2] as GeometryElement;
    expect(circReverted.arcs?.[0].rx).toBeCloseTo(circBefore.arcs?.[0].rx ?? 0, 2);
    detach();
  });

  it('draws exact perpendicular segment (perp-segment) in 2D and 3D without overshoot tails and reacts to updates', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // 2D: point P=(224, 128), segment A=(128, 256) to B=(320, 256) -> foot H=(224, 256)
    pm.finalizeConstruction('point', [{ x: 224, y: 128 }]);
    pm.finalizeConstruction('segment-2pt', [
      { x: 128, y: 256 },
      { x: 320, y: 256 },
    ]);
    pm.finalizeConstruction('perp-segment', [
      { x: 224, y: 128 },
      { x: 128, y: 256 },
      { x: 320, y: 256 },
    ]);

    const perpSeg = engine.elements[2] as GeometryElement;
    const p0 = perpSeg.vertices.find((v) => v.id === 'p0')!;
    const h0 = perpSeg.vertices.find((v) => v.id === 'h0')!;
    expect(p0.x).toBeCloseTo(224, 1);
    expect(p0.y).toBeCloseTo(128, 1);
    expect(h0.x).toBeCloseTo(224, 1);
    expect(h0.y).toBeCloseTo(256, 1);
    expect(perpSeg.vertices.find((v) => v.id === 'h1')).toBeUndefined();
    expect(perpSeg.constraints?.[0].kind).toBe('perp-line');
    if (perpSeg.constraints?.[0].kind === 'perp-line') {
      expect(perpSeg.constraints[0].extend).toBe(false);
    }

    // Moving P to (288, 160) shifts foot H to (288, 256) while keeping endpoints exact
    setTool('construct');
    setConstructionTool('move-point');
    const pOld = engine.camera.worldToScreen(224, 128);
    const pNew = engine.camera.worldToScreen(288, 160);
    dispatch('pointerdown', 950, pOld.x, pOld.y, 'mouse');
    dispatch('pointermove', 950, pNew.x, pNew.y, 'mouse');
    dispatch('pointerup', 950, pNew.x, pNew.y, 'mouse', { buttons: 0 });

    const movedSeg = engine.elements[2] as GeometryElement;
    expect(movedSeg.vertices.find((v) => v.id === 'p0')?.x).toBeCloseTo(288, 1);
    expect(movedSeg.vertices.find((v) => v.id === 'p0')?.y).toBeCloseTo(160, 1);
    expect(movedSeg.vertices.find((v) => v.id === 'h0')?.x).toBeCloseTo(288, 1);
    expect(movedSeg.vertices.find((v) => v.id === 'h0')?.y).toBeCloseTo(256, 1);

    // 3D: perp-segment attaches to solid3d with extend: false
    const solid = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 600,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2,
      zIndex: 10,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid, true);
    const vA = solid.vertices.find((v) => v.id === 'A')!;
    const vS = solid.vertices.find((v) => v.id === 'S')!;
    const vC = solid.vertices.find((v) => v.id === 'C')!;
    pm.finalizeConstruction('perp-segment', [vA, vS, vC]);
    const solidAfter = engine.elements[3] as GeometryElement;
    const attachedPerp = solidAfter.solid3d?.attachedLines?.[0];
    expect(attachedPerp?.kind).toBe('perp');
    expect(attachedPerp && 'extend' in attachedPerp ? attachedPerp.extend : undefined).toBe(false);
    // Endpoint __line_<id>_0 equals vertex A (no overshoot tail past A)
    const lp0 = solidAfter.vertices.find((v) => v.id === `__line_${attachedPerp!.id}_0`)!;
    expect(lp0.x).toBeCloseTo(vA.x, 1);
    expect(lp0.y).toBeCloseTo(vA.y, 1);
    detach();
  });

  it('draws exact angle-bisector segment (angle-bisector-segment) in 2D and 3D without overshoot and keeps dependent foot reactive', () => {
    const { engine, pm, dispatch, setTool, setConstructionTool, detach } = createHarness(false);

    // Triangle with right-angled unequal legs at B=(128, 320): A=(128, 224) (|BA|=96), C=(320, 320) (|BC|=192)
    // Foot D on AC divides AC in ratio |BA|:|BC| = 1:2 -> s = 1/3 -> D = (128 + 192/3, 224 + 96/3) = (192, 256)
    pm.finalizeConstruction('polygon-free', [
      { x: 128, y: 224 },
      { x: 128, y: 320 },
      { x: 320, y: 320 },
    ]);
    pm.finalizeConstruction('angle-bisector-segment', [
      { x: 128, y: 224 },
      { x: 128, y: 320 },
      { x: 320, y: 320 },
    ]);
    const bis0 = engine.elements[1] as GeometryElement;
    const foot0 = bis0.vertices.find((v) => v.id === 't')!;
    expect(foot0.hideDot).not.toBe(true);
    expect(foot0.x).toBeCloseTo(192, 1);
    expect(foot0.y).toBeCloseTo(256, 1);

    // Downstream segment from A to bisector foot D follows D when C moves
    pm.finalizeConstruction('segment-2pt', [
      { x: 128, y: 224 },
      { x: foot0.x, y: foot0.y },
    ]);

    // Move vertex C from (320, 320) to (224, 320) -> |BC|=96=|BA| => foot D becomes exact midpoint (176, 272)
    setTool('construct');
    setConstructionTool('move-point');
    const cOld = engine.camera.worldToScreen(320, 320);
    const cNew = engine.camera.worldToScreen(224, 320);
    dispatch('pointerdown', 960, cOld.x, cOld.y, 'mouse');
    dispatch('pointermove', 960, cNew.x, cNew.y, 'mouse');
    dispatch('pointerup', 960, cNew.x, cNew.y, 'mouse', { buttons: 0 });

    const bisAfter = engine.elements[1] as GeometryElement;
    const footAfter = bisAfter.vertices.find((v) => v.id === 't')!;
    expect(footAfter.x).toBeCloseTo(176, 1);
    expect(footAfter.y).toBeCloseTo(272, 1);
    const segAfter = engine.elements[2] as GeometryElement;
    expect(segAfter.vertices[1].x).toBeCloseTo(176, 1);
    expect(segAfter.vertices[1].y).toBeCloseTo(272, 1);

    // 3D: angle-bisector-segment attaches cleanly onto solid3d (extend: false)
    const solid = buildProjectedSpaceModel({
      modelId: 'quad_sa_square',
      cx: 600,
      cy: 300,
      scale: 80,
      yaw: -0.48,
      pitch: 0.34,
      color: '#1e293b',
      strokeWidth: 2,
      zIndex: 10,
      showLabels: true,
      autoHiddenDashed: true,
    });
    pm.insertBoardElement(solid, true);
    const vS = solid.vertices.find((v) => v.id === 'S')!;
    const vA = solid.vertices.find((v) => v.id === 'A')!;
    const vC = solid.vertices.find((v) => v.id === 'C')!;
    pm.finalizeConstruction('angle-bisector-segment', [vS, vA, vC]);
    const solidAfter = engine.elements[3] as GeometryElement;
    const attachedBis = solidAfter.solid3d?.attachedLines?.[0];
    expect(attachedBis?.kind).toBe('bisector');
    expect(attachedBis && 'extend' in attachedBis ? attachedBis.extend : undefined).toBe(false);
    expect(solidAfter.vertices.find((v) => v.id === `__foot_${attachedBis!.id}`)).toBeDefined();
    detach();
  });

  it('does not trigger undo on 2-finger tap, toggles fit-page zoom on double-tap touch, and supports finger drag/resize/deselect on selected objects', () => {
    const { engine, pm, dispatch, getUndoCount, detach } = createHarness(false);

    // 1. Two-finger tap must NOT trigger Undo
    dispatch('pointerdown', 101, 400, 300, 'touch');
    dispatch('pointerdown', 102, 460, 310, 'touch');
    dispatch('pointerup', 101, 400, 300, 'touch');
    dispatch('pointerup', 102, 460, 310, 'touch');
    expect(getUndoCount()).toBe(0);

    // 2. First double-tap zooms so the A4 sheet fills the screen width cleanly; 2nd double-tap restores previous camera
    engine.camera.applyState({ x: -100, y: 120, zoom: 1.0 });
    const prevCam = engine.camera.toState();
    const doSingleTap = (id1: number, x: number, y: number) => {
      dispatch('pointerdown', id1, x, y, 'touch');
      dispatch('pointerup', id1, x, y, 'touch');
    };
    doSingleTap(110, 500, 350);
    doSingleTap(111, 504, 352);
    const fitCam = engine.camera.toState();
    expect(fitCam.zoom).toBeCloseTo(1200 / A4_PAGE_WIDTH, 2);
    expect(fitCam.x).toBeCloseTo(0, 2);

    // After double-tap fill-width, dragging left/right cannot pan horizontally; only vertical scroll works
    engine.camera.panByScreenDelta(180, -90);
    expect(engine.camera.toState().x).toBeCloseTo(0, 5);
    expect(engine.camera.toState().y).toBeGreaterThan(fitCam.y);

    doSingleTap(112, 500, 350);
    doSingleTap(113, 502, 351);
    const restoredCam = engine.camera.toState();
    expect(restoredCam.zoom).toBeCloseTo(prevCam.zoom, 2);
    expect(restoredCam.y).toBeCloseTo(prevCam.y, 1);

    // 3. When an object is selected, finger drags & resizes it, and tapping outside deselects it cleanly
    pm.insertBoardElement({
      id: 'rect-touch',
      type: 'geometry',
      kind: 'polygon',
      zIndex: 1,
      vertices: [
        { id: 'v0', x: 200, y: 200 },
        { id: 'v1', x: 360, y: 200 },
        { id: 'v2', x: 360, y: 320 },
        { id: 'v3', x: 200, y: 320 },
      ],
      edges: [
        { from: 'v0', to: 'v1' },
        { from: 'v1', to: 'v2' },
        { from: 'v2', to: 'v3' },
        { from: 'v3', to: 'v0' },
      ],
      color: '#1e293b',
      strokeWidth: 2,
      bbox: { minX: 200, minY: 200, maxX: 360, maxY: 320 },
    }, true);
    expect(pm.selectedIds.has('rect-touch')).toBe(true);

    // Drag inside bbox with finger -> moves rectangle
    const inside0 = engine.camera.worldToScreen(280, 260);
    const inside1 = engine.camera.worldToScreen(312, 292);
    dispatch('pointerdown', 120, inside0.x, inside0.y, 'touch');
    dispatch('pointermove', 120, inside1.x, inside1.y, 'touch');
    dispatch('pointerup', 120, inside1.x, inside1.y, 'touch');
    const movedRect = engine.elements[0] as GeometryElement;
    expect(movedRect.bbox.minX).toBeGreaterThan(210);
    expect(pm.selectedIds.has('rect-touch')).toBe(true);

    // Tap corner scale handle with finger -> resizes rectangle
    const brBefore = movedRect.bbox.maxX;
    const corner0 = engine.camera.worldToScreen(movedRect.bbox.maxX, movedRect.bbox.maxY);
    const corner1 = engine.camera.worldToScreen(movedRect.bbox.maxX + 48, movedRect.bbox.maxY + 32);
    dispatch('pointerdown', 121, corner0.x, corner0.y, 'touch');
    dispatch('pointermove', 121, corner1.x, corner1.y, 'touch');
    dispatch('pointerup', 121, corner1.x, corner1.y, 'touch');
    const scaledRect = engine.elements[0] as GeometryElement;
    expect(scaledRect.bbox.maxX).toBeGreaterThan(brBefore + 20);
    expect(pm.selectedIds.has('rect-touch')).toBe(true);

    // Single finger tap outside selection -> deselects cleanly
    const outsideScreen = engine.camera.worldToScreen(50, 50);
    doSingleTap(122, outsideScreen.x, outsideScreen.y);
    expect(pm.selectedIds.size).toBe(0);
    detach();
  });

  it('supports configurable stylus barrel action and Apple Pencil hover nib indicator', () => {
    expect(resolveEffectiveTool('pen', 'pen', 2, 3, 'eraser').tool).toBe('eraser');
    expect(resolveEffectiveTool('pen', 'pen', 0, 32, 'lasso').tool).toBe('lasso');
    expect(resolveEffectiveTool('pen', 'pen', 5, 1, 'highlighter').tool).toBe('highlighter');
    expect(resolveEffectiveTool('pen', 'pen', 2, 2, 'none').tool).toBe('pen');

    const { engine, dispatch, detach } = createHarness(false);
    dispatch('pointermove', 501, 450, 300, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor).not.toBeNull();
    expect(engine.activeOverlay.penHoverCursor?.color).toBe('#0f172a');
    expect(engine.activeOverlay.penHoverCursor?.active).toBe(false);

    // When touching tablet pen down & dragging to write, canvas stylus cursor remains visible (active: true) even if Windows OS hides native cursor
    dispatch('pointerdown', 502, 300, 200, 'pen', { buttons: 1, pressure: 0.6 });
    expect(engine.activeOverlay.penHoverCursor).not.toBeNull();
    expect(engine.activeOverlay.penHoverCursor?.active).toBe(true);
    dispatch('pointermove', 502, 360, 240, 'pen', { buttons: 1, pressure: 0.7 });
    const trackedWorld = engine.camera.screenToWorld(360, 240);
    expect(engine.activeOverlay.penHoverCursor?.active).toBe(true);
    expect(engine.activeOverlay.penHoverCursor?.x).toBeCloseTo(trackedWorld.x, 1);
    expect(engine.activeOverlay.penHoverCursor?.y).toBeCloseTo(trackedWorld.y, 1);
    dispatch('pointerup', 502, 360, 240, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor).toBeNull();
    detach();
  });

  it('matches pen and highlighter hover preview radius, color, and opacity 1:1 with written stroke output', () => {
    const { engine, dispatch, setTool, setPenSize, setPenColor, setPenCursorStyle, detach } =
      createHarness(false);

    // 1pt blue pen -> hover radius is 0.5 world units (1pt diameter) with full opacity
    setTool('pen');
    setPenColor('#2563eb');
    setPenSize(1);
    dispatch('pointermove', 511, 300, 300, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor).toMatchObject({
      color: '#2563eb',
      radius: 0.5,
      opacity: 1,
      tool: 'pen',
      active: false,
    });

    // 2pt pen -> hover radius is 1 world unit (2pt diameter), consistent before and during touchdown
    setPenSize(2);
    dispatch('pointermove', 511, 320, 300, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor?.radius).toBe(1);
    dispatch('pointerdown', 512, 320, 300, 'pen', { buttons: 1, pressure: 0.5 });
    expect(engine.activeOverlay.penHoverCursor?.radius).toBe(1);
    expect(engine.activeOverlay.penHoverCursor?.color).toBe('#2563eb');
    expect(engine.activeOverlay.penHoverCursor?.active).toBe(true);
    dispatch('pointerup', 512, 320, 300, 'pen', { buttons: 0, pressure: 0 });

    // Highlighter 24pt -> hover radius is 12 world units (24pt diameter) with highlighter color & 0.55 opacity
    setTool('highlighter');
    dispatch('pointermove', 513, 350, 300, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor).toMatchObject({
      color: '#fde047',
      radius: 12,
      opacity: 0.55,
      tool: 'highlighter',
      active: false,
    });

    // When penCursorStyle is 'none' (Tablet mode), the nib head remains continuously visible from hover through touchdown without switching to a mouse cursor icon
    setTool('pen');
    setPenCursorStyle('none');
    dispatch('pointermove', 514, 360, 300, 'pen', { buttons: 0, pressure: 0 });
    expect(engine.activeOverlay.penHoverCursor).toMatchObject({
      cursorId: 'none',
      color: '#2563eb',
      radius: 1,
      opacity: 1,
      tool: 'pen',
      active: false,
    });
    dispatch('pointerdown', 515, 360, 300, 'pen', { buttons: 1, pressure: 0.5 });
    expect(engine.activeOverlay.penHoverCursor).toMatchObject({
      cursorId: 'none',
      color: '#2563eb',
      radius: 1,
      opacity: 1,
      tool: 'pen',
      active: true,
    });
    dispatch('pointerup', 515, 360, 300, 'pen', { buttons: 0, pressure: 0 });

    detach();
  });

  it('erases targeted strokes/shapes on scribble-out gesture and supports full Undo restoration', () => {
    const { engine, history, pm, dispatch, setTool, detach } = createHarness(false);

    // Draw an initial line stroke at (200..300, 220) and an untouched stroke elsewhere
    pm.insertBoardElement({
      id: 'str-target',
      type: 'stroke',
      tool: 'pen',
      zIndex: 1,
      points: [
        { x: 200, y: 220, pressure: 0.5 },
        { x: 300, y: 220, pressure: 0.5 },
      ],
      color: '#0f172a',
      size: 3,
      opacity: 1,
      dashed: false,
      pressureEnabled: false,
      bbox: { minX: 200, minY: 220, maxX: 300, maxY: 220 },
    });
    pm.insertBoardElement({
      id: 'str-keep',
      type: 'stroke',
      tool: 'pen',
      zIndex: 2,
      points: [
        { x: 500, y: 500, pressure: 0.5 },
        { x: 580, y: 500, pressure: 0.5 },
      ],
      color: '#0f172a',
      size: 3,
      opacity: 1,
      dashed: false,
      pressureEnabled: false,
      bbox: { minX: 500, minY: 500, maxX: 580, maxY: 500 },
    });
    expect(engine.elements).toHaveLength(2);

    // Perform zigzag scratch-out gesture over str-target using pen tool
    setTool('pen');
    const zig = [
      { x: 210, y: 198 },
      { x: 290, y: 206 },
      { x: 210, y: 216 },
      { x: 290, y: 224 },
      { x: 210, y: 234 },
      { x: 290, y: 242 },
    ].map((w) => engine.camera.worldToScreen(w.x, w.y));

    dispatch('pointerdown', 610, zig[0].x, zig[0].y, 'pen');
    for (let i = 1; i < zig.length; i++) {
      dispatch('pointermove', 610, zig[i].x, zig[i].y, 'pen');
    }
    dispatch('pointerup', 610, zig[zig.length - 1].x, zig[zig.length - 1].y, 'pen', { buttons: 0 });

    // Target stroke was erased AND scribble stroke itself was NOT committed
    expect(engine.elements.map((e) => e.id)).toEqual(['str-keep']);

    // Undo restores str-target cleanly
    const undone = history.undo(engine.elements);
    expect(undone).not.toBeNull();
    expect(undone!.map((e) => e.id)).toContain('str-target');
    detach();
  });

  it('eliminates stabilizer lag and synthetic overshoot for mouse input while preserving pen hover ring', () => {
    const {
      engine,
      dispatch,
      detach,
      setStabilizerLevel,
    } = createHarness(false);
    setStabilizerLevel(75);

    // 1. Hovering stylus still renders penHoverCursor (hover nib ring)
    const hoverScreen = engine.camera.worldToScreen(150, 150);
    dispatch('pointermove', 701, hoverScreen.x, hoverScreen.y, 'pen', { buttons: 0 });
    expect(engine.activeOverlay.penHoverCursor).toBeTruthy();
    expect(engine.activeOverlay.penHoverCursor?.active).toBe(false);

    // 2. Fast mouse stroke tracks exact pointer coordinates with 0 stabilizer drag or overshoot
    const s0 = engine.camera.worldToScreen(100, 100);
    const s1 = engine.camera.worldToScreen(160, 100);
    const s2 = engine.camera.worldToScreen(240, 100);
    dispatch('pointerdown', 1, s0.x, s0.y, 'mouse', { buttons: 1 });
    dispatch('pointermove', 1, s1.x, s1.y, 'mouse', { buttons: 1 });
    dispatch('pointermove', 1, s2.x, s2.y, 'mouse', { buttons: 1 });

    const live = engine.activeOverlay.stroke;
    expect(live).toBeTruthy();
    const lastLivePt = live!.points[live!.points.length - 1];
    expect(lastLivePt.x).toBeCloseTo(240, 4);
    expect(lastLivePt.y).toBeCloseTo(100, 4);
    expect(live!.predictedPoints ?? []).toHaveLength(0);

    detach();
  });

  it('clears current object selection immediately when switching to another tool', () => {
    const { engine, pm, getSelectedIds, detach } = createHarness(false);

    pm.insertBoardElement(
      {
        id: 'seg-selected',
        type: 'geometry',
        kind: 'polyline',
        zIndex: 1,
        vertices: [
          { id: 'v0', x: 100, y: 120 },
          { id: 'v1', x: 260, y: 120 },
        ],
        edges: [{ from: 'v0', to: 'v1' }],
        color: '#881337',
        strokeWidth: 3,
        bbox: { minX: 100, minY: 120, maxX: 260, maxY: 120 },
      },
      true
    );
    expect(pm.selectedIds.has('seg-selected')).toBe(true);
    expect(engine.activeOverlay.selection).toBeTruthy();

    // Switching tool clears selection immediately unless preserveSelection is explicitly set
    pm.handleToolChanged('construct');
    expect(pm.selectedIds.size).toBe(0);
    expect(engine.activeOverlay.selection).toBeNull();
    expect(getSelectedIds()).toEqual([]);

    detach();
  });

  it('selects any object on right-click, switches tool to lasso for left-drag move/resize, and exits to pen on outside click or touch tap', () => {
    const { engine, pm, dispatch, setTool, getTool, getSelectedIds, detach } = createHarness(false);

    const imgEl: ImageElement = {
      id: 'img-box',
      type: 'image',
      zIndex: 1,
      assetId: 'asset_1',
      x: 100,
      y: 120,
      width: 200,
      height: 140,
      rotation: 0,
      filterMode: 'original',
      bbox: { minX: 100, minY: 120, maxX: 300, maxY: 260 },
    };
    const strokeEl: StrokeElement = {
      id: 'ink-1',
      type: 'stroke',
      zIndex: 2,
      color: '#0f172a',
      size: 3,
      opacity: 1,
      dashed: false,
      pressureEnabled: false,
      tool: 'pen',
      points: [
        { x: 420, y: 150, pressure: 0.5 },
        { x: 520, y: 150, pressure: 0.5 },
      ],
      bbox: { minX: 418, minY: 148, maxX: 522, maxY: 152 },
    };
    engine.setElements([imgEl, strokeEl]);
    setTool('pen');

    // 1. Right-click image while in pen mode -> selects image AND switches tool to lasso
    const imgCenter = engine.camera.worldToScreen(200, 190);
    dispatch('pointerdown', 1, imgCenter.x, imgCenter.y, 'mouse', { button: 2, buttons: 2 });
    expect(getSelectedIds()).toEqual(['img-box']);
    expect(getTool()).toBe('lasso');
    dispatch('pointerup', 1, imgCenter.x, imgCenter.y, 'mouse', { button: 2, buttons: 0 });
    expect(getSelectedIds()).toEqual(['img-box']);
    expect(getTool()).toBe('lasso');

    // 2. Left-drag inside selection moves the image
    const dragEnd = engine.camera.worldToScreen(240, 210);
    dispatch('pointerdown', 2, imgCenter.x, imgCenter.y, 'mouse', { button: 0, buttons: 1 });
    dispatch('pointermove', 2, dragEnd.x, dragEnd.y, 'mouse', { button: 0, buttons: 1 });
    dispatch('pointerup', 2, dragEnd.x, dragEnd.y, 'mouse', { button: 0, buttons: 0 });
    const movedImg = engine.elements.find((e) => e.id === 'img-box') as ImageElement;
    expect(movedImg.x).toBeGreaterThan(100);
    expect(movedImg.y).toBeGreaterThan(120);
    expect(getTool()).toBe('lasso');

    // 3. Left-drag bottom-right corner handle resizes the image
    const brCorner = engine.camera.worldToScreen(movedImg.bbox.maxX, movedImg.bbox.maxY);
    const brExpanded = engine.camera.worldToScreen(movedImg.bbox.maxX + 50, movedImg.bbox.maxY + 40);
    dispatch('pointerdown', 3, brCorner.x, brCorner.y, 'mouse', { button: 0, buttons: 1 });
    dispatch('pointermove', 3, brExpanded.x, brExpanded.y, 'mouse', { button: 0, buttons: 1 });
    dispatch('pointerup', 3, brExpanded.x, brExpanded.y, 'mouse', { button: 0, buttons: 0 });
    const resizedImg = engine.elements.find((e) => e.id === 'img-box') as ImageElement;
    expect(resizedImg.width).toBeGreaterThan(200);
    expect(resizedImg.height).toBeGreaterThan(140);

    // 4. Left-click outside selection box -> clears selection and switches back to pen
    const outside = engine.camera.worldToScreen(40, 40);
    dispatch('pointerdown', 4, outside.x, outside.y, 'mouse', { button: 0, buttons: 1 });
    dispatch('pointerup', 4, outside.x, outside.y, 'mouse', { button: 0, buttons: 0 });
    expect(pm.selectedIds.size).toBe(0);
    expect(getSelectedIds()).toEqual([]);
    expect(getTool()).toBe('pen');

    // 5. Right-click stroke while in pen mode -> selects stroke & switches to lasso; touch single-tap outside -> returns to pen
    const strokePt = engine.camera.worldToScreen(470, 150);
    dispatch('pointerdown', 5, strokePt.x, strokePt.y, 'mouse', { button: 2, buttons: 2 });
    dispatch('pointerup', 5, strokePt.x, strokePt.y, 'mouse', { button: 2, buttons: 0 });
    expect(getSelectedIds()).toEqual(['ink-1']);
    expect(getTool()).toBe('lasso');

    const touchOutside = engine.camera.worldToScreen(50, 500);
    dispatch('pointerdown', 6, touchOutside.x, touchOutside.y, 'touch', { button: 0, buttons: 1 });
    dispatch('pointerup', 6, touchOutside.x, touchOutside.y, 'touch', { button: 0, buttons: 0 });
    expect(pm.selectedIds.size).toBe(0);
    expect(getTool()).toBe('pen');

    // 6. Right-click stroke again -> lasso; right-click empty space outside selection -> exits to pen
    dispatch('pointerdown', 7, strokePt.x, strokePt.y, 'mouse', { button: 2, buttons: 2 });
    dispatch('pointerup', 7, strokePt.x, strokePt.y, 'mouse', { button: 2, buttons: 0 });
    expect(getSelectedIds()).toEqual(['ink-1']);
    expect(getTool()).toBe('lasso');

    dispatch('pointerdown', 8, outside.x, outside.y, 'mouse', { button: 2, buttons: 2 });
    dispatch('pointerup', 8, outside.x, outside.y, 'mouse', { button: 2, buttons: 0 });
    expect(pm.selectedIds.size).toBe(0);
    expect(getTool()).toBe('pen');

    // 7. With Palm Rejection ON, single finger tap on an unlocked element selects it like right-click and switches to lasso
    dispatch('pointerdown', 9, imgCenter.x, imgCenter.y, 'touch', { button: 0, buttons: 1 });
    dispatch('pointerup', 9, imgCenter.x, imgCenter.y, 'touch', { button: 0, buttons: 0 });
    expect(getSelectedIds()).toEqual(['img-box']);
    expect(getTool()).toBe('lasso');

    // Finger drag inside selection still pans/moves the object, and tapping empty space returns to pen
    dispatch('pointerdown', 10, touchOutside.x, touchOutside.y, 'touch', { button: 0, buttons: 1 });
    dispatch('pointerup', 10, touchOutside.x, touchOutside.y, 'touch', { button: 0, buttons: 0 });
    expect(pm.selectedIds.size).toBe(0);
    expect(getTool()).toBe('pen');

    // Keyboard/programmatic panByScreenDelta pans vertically at zoom=1 and both axes when zoomed in
    engine.camera.applyState({ x: 0, y: 0, zoom: 2 });
    const beforePan = engine.camera.toState();
    pm.panByScreenDelta(-80, -80);
    const afterPan = engine.camera.toState();
    expect(afterPan.x).toBeGreaterThan(beforePan.x);
    expect(afterPan.y).toBeGreaterThan(beforePan.y);

    detach();
  });

  it('hold-to-straight-line dynamically snaps left/right, up/down, and 45-degree diagonals during ink-adjust', () => {
    if (typeof window === 'undefined') {
      vi.stubGlobal('window', {
        setTimeout: (fn: (...a: unknown[]) => void, ms?: number, ...rest: unknown[]) =>
          globalThis.setTimeout(fn, ms, ...rest),
        clearTimeout: (id?: number) => globalThis.clearTimeout(id),
        addEventListener: () => {},
        removeEventListener: () => {},
      });
    }
    vi.useFakeTimers();
    try {
      const { engine, pm, dispatch, setTool, setInkToShapeEnabled, detach } = createHarness(false);
      setTool('pen');
      setInkToShapeEnabled(true);

      // Draw a short horizontal-ish pen stroke from (150, 300) to (320, 306)
      const pStart = engine.camera.worldToScreen(150, 300);
      dispatch('pointerdown', 10, pStart.x, pStart.y, 'pen');
      for (let i = 1; i <= 10; i++) {
        const pt = engine.camera.worldToScreen(150 + i * 17, 300 + i * 0.6);
        dispatch('pointermove', 10, pt.x, pt.y, 'pen');
      }

      expect(pm.getActivePenStrokeCount()).toBe(1);
      expect(engine.activeOverlay.stroke?.points.length).toBeGreaterThanOrEqual(4);
      // Hold still for 450ms -> snaps to straight line in ink-adjust mode
      vi.advanceTimersByTime(500);
      expect(engine.activeOverlay.previewGeometry?.kind).toBe('polyline');

      // Sweep close to horizontal (right, <= 3 deg & <= 12px) -> snaps to exact horizontal (y = 300)
      const rightPt = engine.camera.worldToScreen(380, 307);
      dispatch('pointermove', 10, rightPt.x, rightPt.y, 'pen');
      let geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].y).toBe(300);
      expect(engine.activeOverlay.snapIndicator).toBeNull();

      // Still slightly outside gentle magnet range (20px away) -> stays free
      const softOutPt = engine.camera.worldToScreen(380, 320);
      dispatch('pointermove', 10, softOutPt.x, softOutPt.y, 'pen');
      geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].y).toBeCloseTo(320, 4);

      // Sweep left across anchor -> snaps horizontal left (y = 300, x < 150)
      const leftPt = engine.camera.worldToScreen(50, 296);
      dispatch('pointermove', 10, leftPt.x, leftPt.y, 'pen');
      geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].y).toBe(300);
      expect(geo.vertices[1].x).toBeLessThan(150);
      expect(engine.activeOverlay.snapIndicator).toBeNull();

      // Sweep down vertically -> snaps to exact vertical (x = 150)
      const downPt = engine.camera.worldToScreen(155, 500);
      dispatch('pointermove', 10, downPt.x, downPt.y, 'pen');
      geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].x).toBe(150);
      expect(engine.activeOverlay.snapIndicator).toBeNull();

      // Sweep diagonally close to 45 deg -> snaps to 45 deg diagonal
      const diagPt = engine.camera.worldToScreen(310, 454);
      dispatch('pointermove', 10, diagPt.x, diagPt.y, 'pen');
      geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].x - 150).toBeCloseTo(geo.vertices[1].y - 300, 4);
      expect(engine.activeOverlay.snapIndicator).toBeNull();

      // Sweep to non-cardinal angle (~22 deg) -> releases snap
      const freePt = engine.camera.worldToScreen(350, 380);
      dispatch('pointermove', 10, freePt.x, freePt.y, 'pen');
      geo = engine.activeOverlay.previewGeometry as GeometryElement;
      expect(geo.vertices[1].x).toBeCloseTo(350, 4);
      expect(geo.vertices[1].y).toBeCloseTo(380, 4);
      expect(engine.activeOverlay.snapIndicator).toBeNull();

      dispatch('pointerup', 10, freePt.x, freePt.y, 'pen');
      expect(engine.elements.some((el) => el.type === 'geometry')).toBe(true);
      detach();
    } finally {
      vi.useRealTimers();
    }
  });
});
