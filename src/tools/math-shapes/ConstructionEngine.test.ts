import { describe, expect, it } from 'vitest';
import {
  CONSTRUCTION_OPTIONS_STORAGE_KEY,
  loadConstructionOptions,
  useAppStore,
} from '../../store/useAppStore';
import {
  ALL_CONSTRUCTION_TOOLS,
  collectExistingPointMeta,
  executeConstruction,
  getConstructionToolMeta,
} from './ConstructionEngine';

describe('ConstructionEngine', () => {
  it('registers all 98 construction tools including GeoGebra and Exambank toolsets', () => {
    expect(ALL_CONSTRUCTION_TOOLS.length).toBe(98);
    expect(getConstructionToolMeta('perp-segment').label).toBe('Đoạn vuông góc');
    expect(getConstructionToolMeta('angle-bisector-segment').label).toBe('Đoạn phân giác');
  });

  it('constructs midpoint, circumcircle, incircle, tangents, and intersection accurately', () => {
    const midRes = executeConstruction({
      toolId: 'midpoint',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 40 },
      ],
      color: '#fff',
      strokeWidth: 3,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(midRes.elements.length).toBe(1);
    const midGeo = midRes.elements[0];
    expect(midGeo.type === 'geometry' && midGeo.vertices[0].x).toBe(50);
    expect(midGeo.type === 'geometry' && midGeo.vertices[0].y).toBe(20);

    const circRes = executeConstruction({
      toolId: 'circumcircle',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
      ],
      color: '#38bdf8',
      strokeWidth: 2.5,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const circGeo = circRes.elements[0];
    expect(circGeo.type === 'geometry' && circGeo.vertices[0].x).toBeCloseTo(50, 3);
    expect(circGeo.type === 'geometry' && circGeo.vertices[0].y).toBeCloseTo(50, 3);

    const interRes = executeConstruction({
      toolId: 'intersection',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 100, y: 0 },
      ],
      color: '#fff',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const interGeo = interRes.elements[0];
    expect(interGeo.type === 'geometry' && interGeo.vertices[0].x).toBeCloseTo(50, 3);
    expect(interGeo.type === 'geometry' && interGeo.vertices[0].y).toBeCloseTo(50, 3);

    const tanRes = executeConstruction({
      toolId: 'tangent-circle',
      points: [
        { x: 200, y: 0 },
        { x: 0, y: 0 },
        { x: 50, y: 0 },
      ],
      color: '#fff',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(tanRes.elements.length).toBe(1);
    const meta = getConstructionToolMeta('divide-segment');
    expect(meta.paramDefault).toBe('3');
  });

  it('keeps construct mode active when picking pen color or size and applies dashed/color/width', () => {
    const store = useAppStore.getState();
    store.setActiveTool('construct');
    store.selectPenSlot(3);
    expect(useAppStore.getState().activeTool).toBe('construct');
    expect(useAppStore.getState().activeSlotId).toBe(3);

    store.selectQuickPenSize(2);
    expect(useAppStore.getState().activeTool).toBe('construct');
    store.updateQuickPenSize(2, 7.5);
    expect(useAppStore.getState().activeTool).toBe('construct');
    expect(
      useAppStore.getState().penSlots.find((s) => s.id === 3)?.size
    ).toBe(7.5);

    const seg = executeConstruction({
      toolId: 'segment-2pt',
      points: [
        { x: 0, y: 0 },
        { x: 120, y: 0 },
      ],
      color: '#ef4444',
      strokeWidth: 7.5,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      dashed: true,
    });
    const el = seg.elements[0];
    expect(el.type).toBe('geometry');
    if (el.type === 'geometry') {
      expect(el.color).toBe('#ef4444');
      expect(el.strokeWidth).toBe(7.5);
      expect(el.edges[0].dashed).toBe(true);
    }

    // Reset back to default tool state
    useAppStore.getState().setActiveTool('pen');
    useAppStore.getState().selectPenSlot(1);
  });

  it('enables auto point labeling by default, keeps pen size across color slots, and avoids duplicate labels', () => {
    expect(useAppStore.getState().shapeAutoLabelPoints).toBe(true);

    // Selecting quick size 6px and switching pen color keeps 6px active for both pen and construct
    useAppStore.getState().setQuickPenSizes([2, 3.5, 6], 2);
    useAppStore.getState().selectQuickPenSize(2);
    useAppStore.getState().selectPenSlot(4);
    expect(
      useAppStore.getState().penSlots.find((s) => s.id === 4)?.size
    ).toBe(6);

    // 1st point gets label A
    const ptA = executeConstruction({
      toolId: 'point',
      points: [{ x: 10, y: 20 }],
      color: '#f87171',
      strokeWidth: 6,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      autoLabelStartIndex: 0,
    });
    expect(ptA.elements[0].type === 'geometry' && ptA.elements[0].vertices[0].label).toBe('A');

    // Drawing segment from snapped A to a new point skips labeling A again and labels new point B
    const meta = collectExistingPointMeta(ptA.elements);
    const segAB = executeConstruction({
      toolId: 'segment-2pt',
      points: [
        { x: 10, y: 20 },
        { x: 110, y: 20 },
      ],
      color: '#f87171',
      strokeWidth: 6,
      zIndex: 2,
      showVertexDots: true,
      autoHiddenDashed: true,
      autoLabelStartIndex: 0,
      existingLabeledPoints: meta.labeledPoints,
      usedLabels: meta.usedLabels,
    });
    const elAB = segAB.elements[0];
    expect(elAB.type).toBe('geometry');
    if (elAB.type === 'geometry') {
      expect(elAB.vertices[0].label).toBeUndefined();
      expect(elAB.vertices[1].label).toBe('B');
    }

    useAppStore.getState().selectPenSlot(1);
    useAppStore.getState().selectQuickPenSize(1);
  });

  it('keeps constructionBarOpen pinned while switching to pen, eraser, highlighter, or lasso', () => {
    const store = useAppStore.getState();
    store.setConstructionBarOpen(true);
    expect(useAppStore.getState().constructionBarOpen).toBe(true);
    expect(useAppStore.getState().activeTool).toBe('construct');

    for (const tool of ['pen', 'highlighter', 'eraser', 'lasso', 'hand'] as const) {
      store.setActiveTool(tool);
      expect(useAppStore.getState().activeTool).toBe(tool);
      expect(useAppStore.getState().constructionBarOpen).toBe(true);
    }

    store.setActiveConstructionTool('segment-2pt');
    expect(useAppStore.getState().activeTool).toBe('construct');
    expect(useAppStore.getState().constructionBarOpen).toBe(true);

    store.setConstructionBarOpen(false);
    expect(useAppStore.getState().constructionBarOpen).toBe(false);
    expect(useAppStore.getState().activeTool).toBe('pen');
  });

  it('constructs GeoGebra vectors, semicircle, compass, ellipse, parabola, regular polygon, and reflect-circle', () => {
    const vec = executeConstruction({
      toolId: 'vector-2pt',
      points: [
        { x: 10, y: 20 },
        { x: 110, y: 20 },
      ],
      color: '#1d4ed8',
      strokeWidth: 2.5,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(vec.elements[0]?.type).toBe('geometry');

    const semi = executeConstruction({
      toolId: 'semicircle',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      color: '#0f172a',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const semiGeo = semi.elements[0];
    expect(semiGeo.type === 'geometry' && semiGeo.arcs?.[0]?.rx).toBe(50);

    const comp = executeConstruction({
      toolId: 'compass',
      points: [
        { x: 0, y: 0 },
        { x: 60, y: 0 },
        { x: 200, y: 200 },
      ],
      color: '#dc2626',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const compGeo = comp.elements[0];
    expect(compGeo.type === 'geometry' && compGeo.arcs?.[0]?.rx).toBe(60);
    expect(compGeo.type === 'geometry' && compGeo.vertices[0]).toMatchObject({ x: 200, y: 200 });

    const ell = executeConstruction({
      toolId: 'ellipse',
      points: [
        { x: 100, y: 200 },
        { x: 220, y: 200 },
        { x: 160, y: 120 },
      ],
      color: '#0f172a',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const ellGeo = ell.elements[0];
    expect(ellGeo.type === 'geometry' && ellGeo.kind).toBe('ellipse');
    expect(ellGeo.type === 'geometry' && ellGeo.arcs?.[0]?.rx).toBe(100);
    expect(ellGeo.type === 'geometry' && ellGeo.arcs?.[0]?.ry).toBe(80);

    const reg = executeConstruction({
      toolId: 'regular-polygon',
      points: [
        { x: 100, y: 100 },
        { x: 180, y: 100 },
      ],
      paramValue: '6',
      color: '#9a3412',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const regGeo = reg.elements[0];
    expect(regGeo.type === 'geometry' && regGeo.vertices.length).toBe(6);

    const inv = executeConstruction({
      toolId: 'reflect-circle',
      points: [
        { x: 50, y: 0 },
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const invGeo = inv.elements[0];
    expect(invGeo.type === 'geometry' && invGeo.vertices[2].x).toBeCloseTo(200, 4);
  });

  it('constructs Exambank tools: point-on-line, projection, parallelogram-4th, double angle marks, integral-region, and bezier-control', () => {
    const pol = executeConstruction({
      toolId: 'point-on-line',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      paramValue: '1.5',
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const polGeo = pol.elements[0];
    expect(polGeo.type === 'geometry' && polGeo.vertices[0].x).toBeCloseTo(150, 4);

    const proj = executeConstruction({
      toolId: 'projection',
      points: [
        { x: 60, y: 100 },
        { x: 0, y: 0 },
        { x: 120, y: 0 },
      ],
      color: '#dc2626',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const projGeo = proj.elements[0];
    expect(projGeo.type === 'geometry' && projGeo.vertices[1]).toMatchObject({ x: 60, y: 0 });

    const para = executeConstruction({
      toolId: 'parallelogram-4th',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 120, y: 60 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const paraGeo = para.elements[0];
    expect(paraGeo.type === 'geometry' && paraGeo.vertices[2]).toMatchObject({ x: 20, y: 60 });

    const dbl = executeConstruction({
      toolId: 'angle-double',
      points: [
        { x: 100, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      color: '#dc2626',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(dbl.elements[0]?.type === 'geometry' && dbl.elements[0].arcs?.length).toBe(2);

    const dblTick = executeConstruction({
      toolId: 'angle-double-tick',
      points: [
        { x: 100, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      color: '#dc2626',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(dblTick.elements[0]?.type === 'geometry' && dblTick.elements[0].edges.length).toBe(2);

    const bez = executeConstruction({
      toolId: 'bezier-control',
      points: [
        { x: 0, y: 0 },
        { x: 50, y: -40 },
        { x: 100, y: 0 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    expect(bez.elements[0]?.type === 'geometry' && bez.elements[0].vertices.length).toBeGreaterThan(10);

    const integ = executeConstruction({
      toolId: 'integral-region',
      points: [
        { x: 20, y: 80 },
        { x: 140, y: 40 },
      ],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: false,
      autoHiddenDashed: true,
    });
    expect(integ.elements[0]?.type === 'geometry' && integ.elements[0].kind).toBe('polygon');
    expect(integ.elements[0]?.type === 'geometry' && Boolean(integ.elements[0].fillColor)).toBe(true);
  });

  it('respects showNewPointLabels toggle and persists construction options in localStorage', () => {
    const labeledSeg = executeConstruction({
      toolId: 'segment-2pt',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      autoLabelStartIndex: 0,
      showNewPointLabels: true,
    });
    const seg1 = labeledSeg.elements[0];
    expect(seg1.type === 'geometry' && seg1.vertices.map((v) => v.label)).toEqual(['A', 'B']);

    const hiddenSeg = executeConstruction({
      toolId: 'segment-2pt',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      autoLabelStartIndex: 0,
      showNewPointLabels: false,
    });
    const seg2 = hiddenSeg.elements[0];
    expect(seg2.type === 'geometry' && seg2.vertices.every((v) => !v.label)).toBe(true);

    const hiddenCentroid = executeConstruction({
      toolId: 'centroid',
      points: [
        { x: 0, y: 0 },
        { x: 90, y: 0 },
        { x: 0, y: 90 },
      ],
      color: '#111827',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      autoLabelStartIndex: 0,
      showNewPointLabels: false,
    });
    const centGeo = hiddenCentroid.elements[0];
    expect(centGeo.type === 'geometry' && centGeo.vertices.every((v) => !v.label)).toBe(true);

    const memory = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: { localStorage: Storage } }).window = {
      localStorage: {
        get length() {
          return memory.size;
        },
        clear: () => memory.clear(),
        getItem: (k: string) => memory.get(k) ?? null,
        key: (i: number) => Array.from(memory.keys())[i] ?? null,
        removeItem: (k: string) => {
          memory.delete(k);
        },
        setItem: (k: string, v: string) => {
          memory.set(k, v);
        },
      },
    };
    try {
      const store = useAppStore.getState();
      store.setShapeShowNewPointLabels(false);
      store.setShapePromptPointLabel(true);
      store.setShapeGridSnap(false);
      expect(useAppStore.getState().shapeShowNewPointLabels).toBe(false);
      expect(useAppStore.getState().shapePromptPointLabel).toBe(true);
      expect(memory.has(CONSTRUCTION_OPTIONS_STORAGE_KEY)).toBe(true);
      const reloaded = loadConstructionOptions();
      expect(reloaded.shapeShowNewPointLabels).toBe(false);
      expect(reloaded.shapePromptPointLabel).toBe(true);
      expect(reloaded.shapeGridSnap).toBe(false);

      store.setShapeShowNewPointLabels(true);
      store.setShapePromptPointLabel(false);
      store.setShapeGridSnap(true);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('supports fraction and negative ratios like 1/2 in homothety-pt and point-on-line', () => {
    // Point P=(100, 50) on left, center O=(300, 50) on right, k=1/2 -> P' at midpoint (200, 50)
    const hHalf = executeConstruction({
      toolId: 'homothety-pt',
      points: [
        { x: 100, y: 50 },
        { x: 300, y: 50 },
      ],
      paramValue: '1/2',
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const geoHalf = hHalf.elements[0];
    expect(geoHalf.type === 'geometry' && geoHalf.vertices).toHaveLength(1);
    expect(geoHalf.type === 'geometry' && geoHalf.vertices[0].x).toBeCloseTo(200, 4);
    expect(geoHalf.type === 'geometry' && geoHalf.edges).toHaveLength(0);

    const customPt = executeConstruction({
      toolId: 'point',
      points: [{ x: 120, y: 140 }],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      showNewPointLabels: false,
      customPointLabel: 'K',
    });
    const customGeo = customPt.elements[0];
    expect(customGeo.type === 'geometry' && customGeo.vertices[0].label).toBe('K');

    const hNeg = executeConstruction({
      toolId: 'homothety-pt',
      points: [
        { x: 100, y: 50 },
        { x: 300, y: 50 },
      ],
      paramValue: '-1/2',
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const geoNeg = hNeg.elements[0];
    expect(geoNeg.type === 'geometry' && geoNeg.vertices[0].x).toBeCloseTo(400, 4);

    const polFrac = executeConstruction({
      toolId: 'point-on-line',
      points: [
        { x: 0, y: 0 },
        { x: 90, y: 0 },
      ],
      paramValue: '1/3',
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
    });
    const polGeo = polFrac.elements[0];
    expect(polGeo.type === 'geometry' && polGeo.vertices[0].x).toBeCloseTo(30, 4);
  });

  it('places vector-2pt, vector-from-pt, line-2pt, and ray-2pt at exact picked points even when dashed mode is active', () => {
    const a = { x: 120, y: 80 };
    const b = { x: 317, y: 153 }; // Arbitrary non-15-deg angle (~20.3 deg)

    const vec = executeConstruction({
      toolId: 'vector-2pt',
      points: [a, b],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      dashed: true,
    });
    const vecGeo = vec.elements[0];
    expect(vecGeo.type).toBe('geometry');
    if (vecGeo.type === 'geometry') {
      expect(vecGeo.vertices[0].x).toBeCloseTo(a.x, 4);
      expect(vecGeo.vertices[0].y).toBeCloseTo(a.y, 4);
      expect(vecGeo.vertices[1].x).toBeCloseTo(b.x, 4);
      expect(vecGeo.vertices[1].y).toBeCloseTo(b.y, 4);
      expect(vecGeo.edges[0].arrowEnd).toBe(true);
      expect(vecGeo.edges[0].dashed).toBe(true);
    }

    const line = executeConstruction({
      toolId: 'line-2pt',
      points: [a, b],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      dashed: true,
    });
    const lineGeo = line.elements[0];
    expect(lineGeo.type).toBe('geometry');
    if (lineGeo.type === 'geometry') {
      expect(lineGeo.vertices[1].x).toBeCloseTo(b.x, 4);
      expect(lineGeo.vertices[1].y).toBeCloseTo(b.y, 4);
      expect(lineGeo.edges[0].dashed).toBe(true);
    }

    const ray = executeConstruction({
      toolId: 'ray-2pt',
      points: [a, b],
      color: '#1d4ed8',
      strokeWidth: 2,
      zIndex: 1,
      showVertexDots: true,
      autoHiddenDashed: true,
      dashed: true,
    });
    const rayGeo = ray.elements[0];
    expect(rayGeo.type).toBe('geometry');
    if (rayGeo.type === 'geometry') {
      expect(rayGeo.vertices[1].x).toBeCloseTo(b.x, 4);
      expect(rayGeo.vertices[1].y).toBeCloseTo(b.y, 4);
      expect(rayGeo.edges[0].dashed).toBe(true);
    }
  });
});

