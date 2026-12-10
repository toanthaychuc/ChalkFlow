import {
  A4_PAGE_WIDTH,
  type FunctionCurveConfig,
  type FunctionGraphData,
  type FunctionGraphElement,
  type GridType,
} from '../../types/scene';
import { evaluateFunctionCurve } from './evaluator';

export interface FunctionGraphRenderOptions {
  paperGridType?: GridType;
  paperGridSpacing?: number;
}

export function resolveFunctionPlotRange(
  fnCfg: Pick<FunctionCurveConfig, 'domainMin' | 'domainMax'>,
  xMin: number,
  xMax: number
): { plotMinX: number; plotMaxX: number; isEmpty: boolean } {
  const plotMinX =
    typeof fnCfg.domainMin === 'number' && Number.isFinite(fnCfg.domainMin)
      ? Math.max(xMin, fnCfg.domainMin)
      : xMin;
  const plotMaxX =
    typeof fnCfg.domainMax === 'number' && Number.isFinite(fnCfg.domainMax)
      ? Math.min(xMax, fnCfg.domainMax)
      : xMax;
  return {
    plotMinX,
    plotMaxX,
    isEmpty: plotMinX >= plotMaxX,
  };
}

export function computePaperAlignedGraphLayout(
  data: Pick<FunctionGraphData, 'xMin' | 'xMax' | 'yMin' | 'yMax'>,
  gridSpacing: number,
  center: { x: number; y: number },
  cellsPerStep = 1,
  clampToA4 = false
): { x: number; y: number; width: number; height: number } {
  const spacing = Math.max(12, gridSpacing);
  const spanX = Math.max(0.001, data.xMax - data.xMin);
  const spanY = Math.max(0.001, data.yMax - data.yMin);
  const stepX = niceTickStep(spanX);
  const stepY = niceTickStep(spanY);
  const cellPx = spacing * Math.max(1, cellsPerStep);
  const pxPerUnitX = cellPx / stepX;
  const pxPerUnitY = cellPx / stepY;
  const width = spanX * pxPerUnitX;
  const height = spanY * pxPerUnitY;

  // Align math ticks (gx = k * stepX, gy = m * stepY, including Ox/Oy at 0) directly
  // onto paper grid lines (n * spacing) while keeping the box centered near `center`.
  const midX = (data.xMin + data.xMax) / 2;
  const midY = (data.yMin + data.yMax) / 2;
  const alignedOriginX = Math.round((center.x - midX * pxPerUnitX) / spacing) * spacing;
  const alignedOriginY = Math.round((center.y + midY * pxPerUnitY) / spacing) * spacing;

  let x = alignedOriginX + data.xMin * pxPerUnitX;
  let y = alignedOriginY - data.yMax * pxPerUnitY;

  if (clampToA4) {
    if (width <= A4_PAGE_WIDTH) {
      if (x < 0) {
        x += Math.ceil(-x / spacing) * spacing;
      } else if (x + width > A4_PAGE_WIDTH) {
        x -= Math.ceil((x + width - A4_PAGE_WIDTH) / spacing) * spacing;
      }
    }
    if (y < 0) {
      y += Math.ceil(-y / spacing) * spacing;
    }
  }

  return {
    x,
    y,
    width,
    height,
  };
}

export function isGraphAlignedToPaperGrid(
  el: Pick<FunctionGraphElement, 'x' | 'y' | 'width' | 'height' | 'data'>,
  paperGridSpacing: number,
  tolerance = 0.75
): boolean {
  if (!(paperGridSpacing > 0)) return false;
  const spanX = el.data.xMax - el.data.xMin;
  const spanY = el.data.yMax - el.data.yMin;
  if (spanX <= 0 || spanY <= 0) return false;

  const stepX = niceTickStep(spanX);
  const stepY = niceTickStep(spanY);
  const tickPxX = (stepX / spanX) * el.width;
  const tickPxY = (stepY / spanY) * el.height;

  const multX = Math.round(tickPxX / paperGridSpacing);
  const multY = Math.round(tickPxY / paperGridSpacing);
  if (multX < 1 || multY < 1) return false;
  if (Math.abs(tickPxX - multX * paperGridSpacing) > tolerance) return false;
  if (Math.abs(tickPxY - multY * paperGridSpacing) > tolerance) return false;

  const refTickX = Math.ceil(el.data.xMin / stepX) * stepX;
  const refTickY = Math.ceil(el.data.yMin / stepY) * stepY;
  const cx = el.x + ((refTickX - el.data.xMin) / spanX) * el.width;
  const cy = el.y + el.height - ((refTickY - el.data.yMin) / spanY) * el.height;

  const offsetX = Math.abs(cx - Math.round(cx / paperGridSpacing) * paperGridSpacing);
  const offsetY = Math.abs(cy - Math.round(cy / paperGridSpacing) * paperGridSpacing);
  return offsetX <= tolerance && offsetY <= tolerance;
}

export function renderFunctionGraphElement(
  ctx: CanvasRenderingContext2D,
  el: FunctionGraphElement,
  options?: FunctionGraphRenderOptions
): void {
  const { x, y, width, height, axisColor, data } = el;
  const { xMin, xMax, yMin, yMax, showGrid, showLabels, detectAsymptotes } = data;
  if (xMax <= xMin || yMax <= yMin) return;

  const toCanvasX = (wx: number) => x + ((wx - xMin) / (xMax - xMin)) * width;
  const toCanvasY = (wy: number) => y + height - ((wy - yMin) / (yMax - yMin)) * height;

  const usesPaperSquareGrid =
    options?.paperGridType === 'square' &&
    options.paperGridSpacing !== undefined &&
    options.paperGridSpacing > 0 &&
    isGraphAlignedToPaperGrid(el, options.paperGridSpacing);

  ctx.save();

  // Clip strictly to graph box
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  // Subtle frame border only when the graph renders its own standalone grid box
  if (!usesPaperSquareGrid) {
    ctx.strokeStyle = axisColor;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);
    ctx.globalAlpha = 1;
  }

  // Grid lines
  const stepX = niceTickStep(xMax - xMin);
  const stepY = niceTickStep(yMax - yMin);

  if (showGrid && !usesPaperSquareGrid) {
    ctx.save();
    ctx.strokeStyle = axisColor;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
      const cx = toCanvasX(gx);
      ctx.moveTo(cx, y);
      ctx.lineTo(cx, y + height);
    }
    for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
      const cy = toCanvasY(gy);
      ctx.moveTo(x, cy);
      ctx.lineTo(x + width, cy);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Axes Ox & Oy
  ctx.save();
  ctx.strokeStyle = axisColor;
  ctx.fillStyle = axisColor;
  ctx.lineWidth = 1.6;
  const oxY = clamp(toCanvasY(0), y + 10, y + height - 10);
  const oyX = clamp(toCanvasX(0), x + 10, x + width - 10);

  if (yMin <= 0 && yMax >= 0) {
    const oxTipX = x + width - 4;
    ctx.beginPath();
    ctx.moveTo(x + 4, oxY);
    ctx.lineTo(oxTipX - 8, oxY);
    ctx.stroke();
    drawAxisArrow(ctx, oxTipX, oxY, 0);
  }
  if (xMin <= 0 && xMax >= 0) {
    const oyTipY = y + 4;
    ctx.beginPath();
    ctx.moveTo(oyX, y + height - 4);
    ctx.lineTo(oyX, oyTipY + 8);
    ctx.stroke();
    drawAxisArrow(ctx, oyX, oyTipY, -Math.PI / 2);
  }

  // Axis tick notches & labels
  if (showLabels) {
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (yMin <= 0 && yMax >= 0) {
      for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
        if (Math.abs(gx) < 1e-6) continue;
        const cx = toCanvasX(gx);
        if (cx < x + 14 || cx > x + width - 14) continue;
        ctx.moveTo(cx, oxY - 2.5);
        ctx.lineTo(cx, oxY + 2.5);
      }
    }
    if (xMin <= 0 && xMax >= 0) {
      for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
        if (Math.abs(gy) < 1e-6) continue;
        const cy = toCanvasY(gy);
        if (cy < y + 12 || cy > y + height - 12) continue;
        ctx.moveTo(oyX - 2.5, cy);
        ctx.lineTo(oyX + 2.5, cy);
      }
    }
    ctx.stroke();

    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.globalAlpha = 0.8;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let gx = Math.ceil(xMin / stepX) * stepX; gx <= xMax + stepX * 1e-6; gx += stepX) {
      if (Math.abs(gx) < 1e-6) continue;
      const cx = toCanvasX(gx);
      if (cx < x + 14 || cx > x + width - 14) continue;
      ctx.fillText(formatTick(gx), cx, oxY + 4);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let gy = Math.ceil(yMin / stepY) * stepY; gy <= yMax + stepY * 1e-6; gy += stepY) {
      if (Math.abs(gy) < 1e-6) continue;
      const cy = toCanvasY(gy);
      if (cy < y + 12 || cy > y + height - 12) continue;
      ctx.fillText(formatTick(gy), oyX - 6, cy);
    }
    if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
      ctx.fillText('O', oyX - 6, oxY + 9);
    }
  }
  ctx.restore();

  // Plot each function + asymptotes
  for (const fnCfg of data.functions) {
    const { plotMinX, plotMaxX, isEmpty } = resolveFunctionPlotRange(fnCfg, xMin, xMax);
    if (isEmpty) continue;
    const evalRes = evaluateFunctionCurve(
      fnCfg.expression,
      plotMinX,
      plotMaxX,
      yMin,
      yMax,
      360,
      detectAsymptotes
    );

    if (detectAsymptotes) {
      ctx.save();
      ctx.strokeStyle = fnCfg.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (const vx of evalRes.verticalAsymptotes) {
        const cx = toCanvasX(vx);
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + height);
      }
      for (const hy of evalRes.horizontalAsymptotes) {
        const cy = toCanvasY(hy);
        ctx.moveTo(x, cy);
        ctx.lineTo(x + width, cy);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = fnCfg.color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of evalRes.segments) {
      if (seg.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(toCanvasX(seg[0].x), toCanvasY(seg[0].y));
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(toCanvasX(seg[i].x), toCanvasY(seg[i].y));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawAxisArrow(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angle: number
): void {
  const headLen = 12;
  const wingW = headLen * 0.44;
  const notchDist = headLen * 0.68;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const nx = -uy;
  const ny = ux;

  const leftBarbX = tipX - ux * headLen - nx * wingW;
  const leftBarbY = tipY - uy * headLen - ny * wingW;
  const notchX = tipX - ux * notchDist;
  const notchY = tipY - uy * notchDist;
  const rightBarbX = tipX - ux * headLen + nx * wingW;
  const rightBarbY = tipY - uy * headLen + ny * wingW;

  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(leftBarbX, leftBarbY);
  ctx.lineTo(notchX, notchY);
  ctx.lineTo(rightBarbX, rightBarbY);
  ctx.closePath();
  ctx.fill();
}

export function niceTickStep(span: number): number {
  const rough = span / 10;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

function formatTick(v: number): string {
  const rounded = Math.round(v * 100) / 100;
  return `${rounded}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
