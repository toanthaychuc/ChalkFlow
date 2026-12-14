import { describe, expect, it } from 'vitest';
import {
  appendSmoothSample,
  buildCrispCenterlinePoints,
  buildHighlighterCenterlinePoints,
  FOUNTAIN_NIB_WIDTH_BOOST,
  getFreehandPolygon,
  maybeStraightenHighlighter,
  renderFountainStroke,
  renderHighlighterStroke,
  sampleHighlighterCapsulePoints,
  shouldUseUniformVectorStroke,
  StrokeStabilizer,
  traceCrispCenterline,
} from './StrokeSmoother';

describe('StrokeSmoother', () => {
  it('stabilizer smooths jittery points using velocity-adaptive One-Euro filter', () => {
    const stab = new StrokeStabilizer(80);
    const p1 = stab.filterPoint({ x: 0, y: 0, pressure: 0.5, t: 0 });
    const p2 = stab.filterPoint({ x: 10, y: 20, pressure: 0.5, t: 8 });
    expect(p1.x).toBe(0);
    expect(p2.y).toBeLessThan(20);
    expect(p2.y).toBeGreaterThan(0);

    // Fast flick raises cutoff dynamically so filtered tip tracks closely
    const fast = stab.filterPoint({ x: 180, y: 240, pressure: 0.65, t: 16 });
    expect(fast.x).toBeGreaterThan(100);
    expect(fast.y).toBeGreaterThan(140);

    // Flushing to pointer-up closes any residual lag smoothly
    const flushed = stab.flushTo({ x: 195, y: 255, pressure: 0.5, t: 20 });
    expect(flushed.length).toBeGreaterThanOrEqual(1);
    expect(flushed[flushed.length - 1].x).toBeCloseTo(195, 5);
    expect(flushed[flushed.length - 1].y).toBeCloseTo(255, 5);
  });

  it('densifies wide fast swipes smoothly via appendSmoothSample', () => {
    const pts = [
      { x: 0, y: 0, pressure: 0.5, t: 0 },
      { x: 10, y: 2, pressure: 0.5, t: 8 },
    ];
    appendSmoothSample(pts, { x: 50, y: 18, pressure: 0.6, t: 16 }, 10);
    expect(pts.length).toBeGreaterThan(3);
    expect(pts[pts.length - 1].x).toBe(50);
    expect(pts[pts.length - 1].y).toBe(18);
  });

  it('straightens nearly horizontal highlighter stroke', () => {
    const pts = [
      { x: 10, y: 100, pressure: 0.5 },
      { x: 60, y: 104, pressure: 0.5 },
      { x: 120, y: 98, pressure: 0.5 },
      { x: 200, y: 105, pressure: 0.5 },
    ];
    const res = maybeStraightenHighlighter(pts);
    expect(res.straightened).toBe(true);
    expect(res.points.length).toBe(2);
    expect(res.points[0].y).toBe(100);
    expect(res.points[1].y).toBe(100);
  });

  it('generates fluid Option A strokes with solid body width and crisp short dots', () => {
    const strokePts = [0, 12, 24, 36, 48, 60, 72, 84, 96].map((x, idx) => ({
      x,
      y: 0,
      pressure: 0.5,
      t: idx * 8,
    }));
    const outline = getFreehandPolygon(strokePts, 4, true, true);
    expect(outline.length).toBeGreaterThan(6);
    const bodyYs = outline.filter(([x]) => x >= 24 && x <= 72).map(([, y]) => y);
    expect(bodyYs.length).toBeGreaterThanOrEqual(2);
    const span = Math.max(...bodyYs) - Math.min(...bodyYs);
    expect(span).toBeGreaterThan(2.5);

    // Short dots (e.g. decimal point '.') stay crisp and un-tapered
    const dotOutline = getFreehandPolygon(
      [
        { x: 50, y: 50, pressure: 0.5, t: 0 },
        { x: 51, y: 50.5, pressure: 0.5, t: 8 },
      ],
      4,
      true,
      true
    );
    expect(dotOutline.length).toBeGreaterThan(4);
  });

  it('keeps fixed 45-degree oblique nib angle in all directions (thick down-right, slender up-right, invariant vertical)', () => {
    const upward = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({
      x: 50,
      y: 200 - i * 16,
      pressure: 0.5,
      t: i * 8,
    }));
    const downward = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({
      x: 50,
      y: 60 + i * 16,
      pressure: 0.5,
      t: i * 8,
    }));

    const upPoly = getFreehandPolygon(upward, 6, true, true, {
      penStyle: 'fountain',
      fountainContrast: 0.85,
    });
    const downPoly = getFreehandPolygon(downward, 6, true, true, {
      penStyle: 'fountain',
      fountainContrast: 0.85,
    });

    const upMidXs = upPoly.filter(([, y]) => y >= 100 && y <= 168).map(([x]) => x);
    const downMidXs = downPoly.filter(([, y]) => y >= 92 && y <= 160).map(([x]) => x);
    const upWidth = Math.max(...upMidXs) - Math.min(...upMidXs);
    const downWidth = Math.max(...downMidXs) - Math.min(...downMidXs);

    // Fixed 45° chisel nib keeps identical cross-section along vertical up vs vertical down
    expect(Math.abs(upWidth - downWidth)).toBeLessThan(0.35);
  });

  it('produces distinctly thinner light-pressure strokes than firm-pressure strokes', () => {
    const mkLine = (pressure: number) =>
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({
        x: 20 + i * 16,
        y: 100,
        pressure,
        t: i * 8,
      }));

    const lightPoly = getFreehandPolygon(mkLine(0.15), 5, true, true);
    const heavyPoly = getFreehandPolygon(mkLine(0.92), 5, true, true);

    const spanAtMid = (poly: number[][]) => {
      const ys = poly.filter(([x]) => x >= 50 && x <= 115).map(([, y]) => y);
      return Math.max(...ys) - Math.min(...ys);
    };

    const lightWidth = spanAtMid(lightPoly);
    const heavyWidth = spanAtMid(heavyPoly);
    expect(heavyWidth).toBeGreaterThan(lightWidth * 2.0);
  });

  it('keeps slow dense thick fountain strokes cleanly bounded without bloated spikes', () => {
    // 60 densely clustered samples over 48px with slow hand micro-jitter (size = 8px)
    const slowCurve = Array.from({ length: 60 }, (_, i) => {
      const t = i / 59;
      const jitter = (i % 2 === 0 ? 0.4 : -0.4);
      return {
        x: 100 + t * 48 + jitter,
        y: 120 + Math.sin(t * Math.PI) * 32 - jitter * 0.6,
        pressure: 0.5,
        t: i * 16,
      };
    });

    const outline = getFreehandPolygon(slowCurve, 8, true, true, {
      penStyle: 'fountain',
      fountainContrast: 0.75,
    });
    expect(outline.length).toBeGreaterThan(8);

    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    // Outline must stay tightly bounded around stroke without exceeding selected size (+half size margin)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(92);
    expect(Math.max(...xs)).toBeLessThanOrEqual(156);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(112);
    expect(Math.max(...ys)).toBeLessThanOrEqual(162);
  });

  it('routes Bút bi (standard) strokes to crisp uniform vector centerlines even with stylus pressure', () => {
    const constantPts = [
      { x: 100, y: 20, pressure: 0.5 },
      { x: 20, y: 60, pressure: 0.5 },
      { x: 100, y: 100, pressure: 0.5 },
    ];
    expect(shouldUseUniformVectorStroke(constantPts, true, 'standard')).toBe(true);
    expect(shouldUseUniformVectorStroke(constantPts, true, 'fountain')).toBe(false);
    // Ballpoint ("Bút bi") stays cleanly uniform even when stylus sends variable pressure
    expect(
      shouldUseUniformVectorStroke(
        [
          { x: 0, y: 0, pressure: 0.2 },
          { x: 50, y: 0, pressure: 0.85 },
        ],
        true,
        'standard'
      )
    ).toBe(true);
    // Unspecified penStyle with variable pressure preserves variable polygon path
    expect(
      shouldUseUniformVectorStroke(
        [
          { x: 0, y: 0, pressure: 0.2 },
          { x: 50, y: 0, pressure: 0.85 },
        ],
        true
      )
    ).toBe(false);

    const ops: string[] = [];
    const clean = buildCrispCenterlinePoints(constantPts, 10, true);
    traceCrispCenterline(
      {
        moveTo: (x, y) => ops.push(`M ${x} ${y}`),
        lineTo: (x, y) => ops.push(`L ${x} ${y}`),
        quadraticCurveTo: (cx, cy, x, y) => ops.push(`Q ${cx} ${cy} ${x} ${y}`),
      },
      clean,
      false
    );
    // Corner vertex (20, 60) must be traced cleanly with lineTo instead of blobby rounding
    expect(ops).toContain('L 20 60');
  });

  it('renders crisp oblique chisel-nib fountain zig-zags (thick down-right, thin up-right, bounded bevels)', () => {
    const zigzag = [
      { x: 20, y: 40, pressure: 0.5, t: 0 },
      { x: 80, y: 100, pressure: 0.5, t: 20 },
      { x: 140, y: 40, pressure: 0.5, t: 40 },
      { x: 200, y: 100, pressure: 0.5, t: 60 },
    ];
    const poly = getFreehandPolygon(zigzag, 12, false, true, {
      penStyle: 'fountain',
      fountainContrast: 0.75,
    });
    expect(poly.length).toBeGreaterThan(10);

    // Measure vertical boundary span of polygon edges crossing leg midpoints (x=50 down-right '\' vs x=110 up-right '/')
    const spanAtX = (targetX: number) => {
      const hits: number[] = [];
      for (let i = 0; i < poly.length; i++) {
        const [x1, y1] = poly[i];
        const [x2, y2] = poly[(i + 1) % poly.length];
        if ((x1 <= targetX && x2 > targetX) || (x2 <= targetX && x1 > targetX)) {
          const t = (targetX - x1) / (x2 - x1);
          hits.push(y1 + (y2 - y1) * t);
        }
      }
      return Math.max(...hits) - Math.min(...hits);
    };
    const downRightSpan = spanAtX(50);
    const upRightSpan = spanAtX(110);
    expect(downRightSpan).toBeGreaterThan(upRightSpan * 1.45);
  });

  it('prevents sub-pixel tail micro-jitter from flipping sharp corners or jerking live tips backward', () => {
    const base = [
      { x: 100, y: 100, pressure: 0.5, t: 0 },
      { x: 103, y: 100, pressure: 0.5, t: 16 },
      { x: 106, y: 100, pressure: 0.5, t: 32 },
      { x: 109, y: 100, pressure: 0.5, t: 48 },
    ];
    // Simulate two slow consecutive frames advancing monotonically rightwards with 0.4px vertical micro-tremor
    const frameA = [...base, { x: 110.1, y: 100.4, pressure: 0.5, t: 64 }];
    const frameB = [...frameA, { x: 111.0, y: 99.8, pressure: 0.5, t: 80 }];

    const opsA: string[] = [];
    traceCrispCenterline(
      {
        moveTo: (x, y) => opsA.push(`M ${x} ${y}`),
        lineTo: (x, y) => opsA.push(`L ${x} ${y}`),
        quadraticCurveTo: (cx, cy, x, y) => opsA.push(`Q ${cx} ${cy} ${x} ${y}`),
      },
      buildCrispCenterlinePoints(frameA, 12, false),
      false
    );
    // Only the final segment should use L (no interior micro-corner L-snap on <1.5px tip leg)
    expect(opsA.filter((op) => op.startsWith('L '))).toHaveLength(1);

    const cleanB = buildCrispCenterlinePoints(frameB, 12, false);
    expect(cleanB[cleanB.length - 1].x).toBe(111);
  });

  it('produces identical live and committed geometry so strokes never shift on pointer-up', () => {
    const samplePts = [
      { x: 40, y: 80, pressure: 0.5, t: 0 },
      { x: 46, y: 85, pressure: 0.5, t: 8 },
      { x: 54, y: 96, pressure: 0.5, t: 16 },
      { x: 64, y: 88, pressure: 0.5, t: 24 },
      { x: 76, y: 74, pressure: 0.5, t: 32 },
      { x: 92, y: 92, pressure: 0.5, t: 40 },
    ];
    expect(buildCrispCenterlinePoints(samplePts, 6, false)).toEqual(
      buildCrispCenterlinePoints(samplePts, 6, true)
    );
    expect(
      getFreehandPolygon(samplePts, 8, false, false, { penStyle: 'fountain', fountainContrast: 1 })
    ).toEqual(
      getFreehandPolygon(samplePts, 8, false, true, { penStyle: 'fountain', fountainContrast: 1 })
    );
  });

  it('adds +0.5 px nib boost to Bút máy (fountain) strokes relative to nominal nib size', () => {
    let drawnLineWidth = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      rotate: () => {},
      scale: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      stroke: () => {},
      set lineWidth(v: number) {
        drawnLineWidth = v;
      },
      get lineWidth() {
        return drawnLineWidth;
      },
    } as unknown as CanvasRenderingContext2D;

    renderFountainStroke(
      mockCtx,
      [
        { x: 0, y: 0, pressure: 0.5 },
        { x: 40, y: 40, pressure: 0.5 },
      ],
      3.5,
      '#0f172a',
      1,
      1.0
    );
    expect(FOUNTAIN_NIB_WIDTH_BOOST).toBe(0.5);
    expect(drawnLineWidth).toBeCloseTo(4.0, 5);
  });

  it('decimates jittery highlighter points and renders capsule segments with uniform opacity', () => {
    // Simulate dense 120Hz iPadOS jittery zigzag points
    const noisyZigzag = [
      { x: 100, y: 200, pressure: 0.5 },
      { x: 100.6, y: 200.4, pressure: 0.5 },
      { x: 100.3, y: 200.1, pressure: 0.5 },
      { x: 112, y: 215, pressure: 0.5 },
      { x: 124, y: 230, pressure: 0.5 },
      { x: 136, y: 195, pressure: 0.5 },
      { x: 150, y: 232, pressure: 0.5 },
    ];
    const cleaned = buildHighlighterCenterlinePoints(noisyZigzag, 24, true);
    expect(cleaned.length).toBeLessThan(noisyZigzag.length);

    const capsules = sampleHighlighterCapsulePoints(cleaned, 24, false);
    expect(capsules.length).toBeGreaterThanOrEqual(4);

    let drawnAlpha = 0;
    let drawnComposite = '';
    let strokeCalls = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      stroke: () => {
        strokeCalls += 1;
      },
      set globalAlpha(v: number) {
        drawnAlpha = v;
      },
      set globalCompositeOperation(v: string) {
        drawnComposite = v;
      },
    } as unknown as CanvasRenderingContext2D;

    renderHighlighterStroke(mockCtx, noisyZigzag, 24, '#fde047', 0.35, false, false, true);
    expect(drawnAlpha).toBeCloseTo(0.35, 5);
    expect(drawnComposite).toBe('multiply');
    expect(strokeCalls).toBe(1);
  });
});
