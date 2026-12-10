import { describe, expect, it, vi } from 'vitest';
import type { FunctionGraphElement } from '../../types/scene';
import { evaluateFunctionCurve } from './evaluator';
import {
  computePaperAlignedGraphLayout,
  isGraphAlignedToPaperGrid,
  niceTickStep,
  renderFunctionGraphElement,
  resolveFunctionPlotRange,
} from './renderer';

describe('FunctionPlotter evaluator', () => {
  it('evaluates a cubic polynomial as a single continuous curve', () => {
    const res = evaluateFunctionCurve('x^3 - 3*x + 1', -4, 4, -10, 10);
    expect(res.error).toBeUndefined();
    expect(res.segments.length).toBe(1);
    expect(res.verticalAsymptotes.length).toBe(0);
  });

  it('splits curve and detects vertical & horizontal asymptotes for (2x-1)/(x+1)', () => {
    const res = evaluateFunctionCurve('(2x - 1)/(x + 1)', -6, 6, -10, 10);
    expect(res.error).toBeUndefined();
    expect(res.segments.length).toBeGreaterThanOrEqual(2);
    expect(res.verticalAsymptotes.some((vx) => Math.abs(vx - -1) < 0.1)).toBe(true);
    expect(res.horizontalAsymptotes.some((hy) => Math.abs(hy - 2) < 0.05)).toBe(true);
  });

  it('returns an error message for invalid expressions', () => {
    const res = evaluateFunctionCurve('2x + * 3', -5, 5, -5, 5);
    expect(res.error).toBeDefined();
    expect(res.segments.length).toBe(0);
  });

  it('supports logarithm notations log_3(x), log_{1/2}(x), log2(x), lg(x), and detects vertical asymptote x=0', () => {
    const log3 = evaluateFunctionCurve('log_3(x)', -5, 5, -5, 5);
    expect(log3.error).toBeUndefined();
    expect(log3.segments.length).toBe(1);
    expect(log3.segments[0].some((p) => p.y < -4)).toBe(true);
    expect(log3.verticalAsymptotes.some((vx) => Math.abs(vx) < 0.05)).toBe(true);

    const logHalf = evaluateFunctionCurve('log_{1/2}(x)', -5, 5, -5, 5);
    expect(logHalf.error).toBeUndefined();
    expect(logHalf.segments.length).toBe(1);

    const log2 = evaluateFunctionCurve('log2(x + 1)', -5, 5, -5, 5);
    expect(log2.error).toBeUndefined();
    expect(log2.segments.length).toBe(1);
    expect(log2.verticalAsymptotes.some((vx) => Math.abs(vx + 1) < 0.05)).toBe(true);
  });
});

describe('FunctionPlotter paper grid alignment', () => {
  it('computes graph bounds whose ticks and origin land on paper grid intersections', () => {
    const data = {
      functions: [{ id: 'f1', expression: 'x^3 - 3*x + 1', color: '#38bdf8' }],
      xMin: -5,
      xMax: 5,
      yMin: -5,
      yMax: 5,
      showGrid: true,
      showLabels: true,
      detectAsymptotes: true,
    };
    const gridSpacing = 32;
    const layout = computePaperAlignedGraphLayout(data, gridSpacing, { x: 407, y: 523 });

    expect(layout.width).toBe(320);
    expect(layout.height).toBe(320);

    const originX = layout.x + ((0 - data.xMin) / (data.xMax - data.xMin)) * layout.width;
    const originY = layout.y + layout.height - ((0 - data.yMin) / (data.yMax - data.yMin)) * layout.height;
    expect(originX % gridSpacing).toBeCloseTo(0, 6);
    expect(originY % gridSpacing).toBeCloseTo(0, 6);

    const el: FunctionGraphElement = {
      id: 'grf_1',
      type: 'function-graph',
      zIndex: 1,
      ...layout,
      axisColor: '#0f172a',
      data,
      bbox: { minX: layout.x, minY: layout.y, maxX: layout.x + layout.width, maxY: layout.y + layout.height },
    };
    expect(isGraphAlignedToPaperGrid(el, gridSpacing)).toBe(true);
    expect(isGraphAlignedToPaperGrid({ ...el, x: el.x + 10 }, gridSpacing)).toBe(false);
    expect(isGraphAlignedToPaperGrid(el, 40)).toBe(false);
  });

  it('keeps non-zero-centered intervals centered near viewport center while aligning ticks to paper grid', () => {
    const data = { xMin: 100, xMax: 110, yMin: 10, yMax: 20 };
    const gridSpacing = 32;
    const stepX = niceTickStep(10);
    expect(stepX).toBe(1);

    const layout = computePaperAlignedGraphLayout(data, gridSpacing, { x: 400, y: 500 });
    expect(Math.abs(layout.x + layout.width / 2 - 400)).toBeLessThanOrEqual(gridSpacing);
    expect(Math.abs(layout.y + layout.height / 2 - 500)).toBeLessThanOrEqual(gridSpacing);

    const tick102X = layout.x + ((102 - data.xMin) / (data.xMax - data.xMin)) * layout.width;
    const tick14Y = layout.y + layout.height - ((14 - data.yMin) / (data.yMax - data.yMin)) * layout.height;
    expect(Math.abs(tick102X - Math.round(tick102X / gridSpacing) * gridSpacing)).toBeLessThan(1e-6);
    expect(Math.abs(tick14Y - Math.round(tick14Y / gridSpacing) * gridSpacing)).toBeLessThan(1e-6);
  });

  it('skips redundant outer frame and internal grid lines when aligned on square paper grid', () => {
    const data = {
      functions: [{ id: 'f1', expression: 'x', color: '#38bdf8' }],
      xMin: -5,
      xMax: 5,
      yMin: -5,
      yMax: 5,
      showGrid: true,
      showLabels: true,
      detectAsymptotes: false,
    };
    const layout = computePaperAlignedGraphLayout(data, 32, { x: 320, y: 320 });
    const el: FunctionGraphElement = {
      id: 'grf_2',
      type: 'function-graph',
      zIndex: 1,
      ...layout,
      axisColor: '#0f172a',
      data,
      bbox: { minX: layout.x, minY: layout.y, maxX: layout.x + layout.width, maxY: layout.y + layout.height },
    };

    const makeMockCtx = () =>
      ({
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        rect: vi.fn(),
        clip: vi.fn(),
        strokeRect: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        fillText: vi.fn(),
        setLineDash: vi.fn(),
        strokeStyle: '',
        fillStyle: '',
        globalAlpha: 1,
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic',
      }) as unknown as CanvasRenderingContext2D;

    const alignedCtx = makeMockCtx();
    renderFunctionGraphElement(alignedCtx, el, {
      paperGridType: 'square',
      paperGridSpacing: 32,
    });
    expect(alignedCtx.strokeRect).not.toHaveBeenCalled();

    const plainCtx = makeMockCtx();
    renderFunctionGraphElement(plainCtx, el, {
      paperGridType: 'none',
      paperGridSpacing: 32,
    });
    expect(plainCtx.strokeRect).toHaveBeenCalledTimes(1);
    // Both Ox and Oy render filled concave stealth arrowheads using axisColor
    expect(plainCtx.closePath).toHaveBeenCalledTimes(2);
    expect(plainCtx.fill).toHaveBeenCalledTimes(2);
    expect(plainCtx.fillStyle).toBe('#0f172a');
  });

  it('defaults omitted per-function domain bounds to viewport xMin/xMax and restricts curve plotting to custom domain', () => {
    expect(resolveFunctionPlotRange({}, -5, 5)).toEqual({
      plotMinX: -5,
      plotMaxX: 5,
      isEmpty: false,
    });
    expect(resolveFunctionPlotRange({ domainMin: 0 }, -5, 5)).toEqual({
      plotMinX: 0,
      plotMaxX: 5,
      isEmpty: false,
    });
    expect(resolveFunctionPlotRange({ domainMin: -1, domainMax: 2 }, -5, 5)).toEqual({
      plotMinX: -1,
      plotMaxX: 2,
      isEmpty: false,
    });
    expect(resolveFunctionPlotRange({ domainMin: 6, domainMax: 8 }, -5, 5).isEmpty).toBe(true);

    // Plotting y = x on [0, 2] within viewport [-5, 5] must keep all drawn curve X inside [x0, x2]
    const el: FunctionGraphElement = {
      id: 'grf_domain',
      type: 'function-graph',
      zIndex: 1,
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      axisColor: '#0f172a',
      data: {
        functions: [{ id: 'f1', expression: 'x', color: '#ef4444', domainMin: 0, domainMax: 2 }],
        xMin: -5,
        xMax: 5,
        yMin: -5,
        yMax: 5,
        showGrid: false,
        showLabels: false,
        detectAsymptotes: false,
      },
      bbox: { minX: 0, minY: 0, maxX: 200, maxY: 200 },
    };

    const curveMoveXs: number[] = [];
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      strokeRect: vi.fn(),
      moveTo: vi.fn((px: number) => curveMoveXs.push(px)),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillText: vi.fn(),
      setLineDash: vi.fn(),
      strokeStyle: '',
      fillStyle: '',
      globalAlpha: 1,
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    } as unknown as CanvasRenderingContext2D;

    renderFunctionGraphElement(ctx, el, { paperGridType: 'none' });
    // After Ox & Oy axes draw, the curve moveTo starts right at x=0 -> canvas px = 100 (and ends at x=2 -> 140)
    const lastMoveX = curveMoveXs[curveMoveXs.length - 1];
    expect(lastMoveX).toBeCloseTo(100, 1);
  });
});
