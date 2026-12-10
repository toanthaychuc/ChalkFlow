import {
  A4_PAGE_WIDTH,
  type VariationTableData,
  type VariationTableElement,
} from '../../types/scene';
import { formatVariationToken, splitAsymptoteYText } from './parser';

export function computePaperAlignedVariationLayout(
  data: Pick<VariationTableData, 'kind' | 'columns'>,
  gridSpacing: number,
  center: { x: number; y: number },
  existingWidth?: number,
  clampToA4 = false
): { x: number; y: number; width: number; height: number } {
  const spacing = Math.max(12, gridSpacing);
  const rawW = existingWidth ?? Math.max(460, data.columns.length * 125);
  const maxCellsX = clampToA4 ? Math.max(8, Math.floor(A4_PAGE_WIDTH / spacing)) : Infinity;
  const cellsX = Math.min(maxCellsX, Math.max(8, Math.round(rawW / spacing)));
  const width = cellsX * spacing;

  const rawH = data.kind === 'sign' ? 120 : 210;
  const minCellsY = data.kind === 'sign' ? 3 : 5;
  const cellsY = Math.max(minCellsY, Math.round(rawH / spacing));
  const height = cellsY * spacing;

  let x = Math.round((center.x - width / 2) / spacing) * spacing;
  let y = Math.round((center.y - height / 2) / spacing) * spacing;

  if (clampToA4) {
    const maxGridX = Math.floor(Math.max(0, A4_PAGE_WIDTH - width) / spacing) * spacing;
    x = Math.max(0, Math.min(maxGridX, x));
    y = Math.max(0, y);
  }

  return { x, y, width, height };
}

export function isVariationTableAlignedToPaperGrid(
  el: Pick<VariationTableElement, 'x' | 'y' | 'width' | 'height'>,
  paperGridSpacing: number,
  tolerance = 0.75
): boolean {
  if (!(paperGridSpacing > 0)) return false;
  const coords = [el.x, el.y, el.x + el.width, el.y + el.height];
  return coords.every(
    (v) => Math.abs(v - Math.round(v / paperGridSpacing) * paperGridSpacing) <= tolerance
  );
}

export function renderVariationTableElement(
  ctx: CanvasRenderingContext2D,
  el: VariationTableElement
): void {
  const { x, y, width, height, color, data } = el;
  const cols = data.columns;
  if (cols.length < 2) return;

  const isSignOnly = data.kind === 'sign';
  const headerW = Math.min(72, width * 0.14);
  const row1H = isSignOnly ? height * 0.48 : height * 0.23;
  const row2H = isSignOnly ? height * 0.52 : height * 0.23;
  const row3H = isSignOnly ? 0 : height - row1H - row2H;

  const bodyW = width - headerW;
  const nIntervals = cols.length - 1;
  const colStep = bodyW / nIntervals;
  const edgePad = Math.min(34, colStep * 0.24);

  const colX = (idx: number): number => {
    if (idx === 0) return x + headerW + edgePad;
    if (idx === cols.length - 1) return x + width - edgePad;
    return x + headerW + idx * colStep;
  };

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer border & horizontal dividers
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  // Vertical header divider
  ctx.moveTo(x + headerW, y);
  ctx.lineTo(x + headerW, y + height);
  // Row 1/2 divider
  ctx.moveTo(x, y + row1H);
  ctx.lineTo(x + width, y + row1H);
  if (!isSignOnly) {
    ctx.moveTo(x, y + row1H + row2H);
    ctx.lineTo(x + width, y + row1H + row2H);
  }
  ctx.stroke();

  // Row headers in LaTeX serif math style (italic letters, upright punctuation)
  const fontBase = Math.max(15, Math.min(20, Math.round(height * 0.09)));
  const serifMain = '"KaTeX_Main", "STIX Two Text", "Times New Roman", serif';
  const serifMath = '"KaTeX_Math", "STIX Two Text", Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'middle';
  drawLatexMathLabel(ctx, data.xLabel, x + headerW / 2, y + row1H / 2, fontBase, serifMath, serifMain);
  drawLatexMathLabel(ctx, data.yPrimeLabel, x + headerW / 2, y + row1H + row2H / 2, fontBase, serifMath, serifMain);
  if (!isSignOnly) {
    drawLatexMathLabel(ctx, data.yLabel, x + headerW / 2, y + row1H + row2H + row3H / 2, fontBase, serifMath, serifMain);
  }

  // Columns: x values, y' marks (0 or ||), and double-bar on y row
  ctx.font = `400 ${fontBase}px ${serifMain}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < cols.length; i++) {
    const cx = colX(i);
    const col = cols[i];
    ctx.fillText(normalizeMathDisplay(formatVariationToken(col.xText)), cx, y + row1H / 2);

    if (col.yPrimeAtX === '0') {
      ctx.fillText('0', cx, y + row1H + row2H / 2);
    } else if (col.yPrimeAtX === '||') {
      drawDoubleBar(ctx, cx, y + row1H + 4, y + row1H + row2H - 4);
      if (!isSignOnly) {
        drawDoubleBar(ctx, cx, y + row1H + row2H + 4, y + height - 4);
      }
    }
  }

  // Intervals: sign in y' row
  ctx.font = `400 ${fontBase + 1}px ${serifMain}`;
  for (let i = 0; i < data.intervals.length; i++) {
    const interval = data.intervals[i];
    const midX = (colX(i) + colX(i + 1)) / 2;
    if (interval.sign) {
      ctx.fillText(interval.sign === '-' ? '−' : interval.sign, midX, y + row1H + row2H / 2);
    }
  }

  // Row 3 (y values & monotonic arrows)
  if (!isSignOnly) {
    const topY = y + row1H + row2H + 22;
    const botY = y + height - 22;
    const midY = (topY + botY) / 2;
    ctx.font = `400 ${fontBase}px ${serifMain}`;

    // Determine vertical position (top/mid/bot) of each column's left and right side
    const getPosY = (colIdx: number, side: 'left' | 'right'): number => {
      const prevTrend = colIdx > 0 ? data.intervals[colIdx - 1]?.trend : undefined;
      const nextTrend = colIdx < data.intervals.length ? data.intervals[colIdx]?.trend : undefined;

      if (cols[colIdx].yPrimeAtX === '||') {
        if (side === 'left') {
          return prevTrend === 'up' ? topY : prevTrend === 'down' ? botY : midY;
        }
        return nextTrend === 'up' ? botY : nextTrend === 'down' ? topY : midY;
      }

      if (prevTrend === 'up' && nextTrend === 'down') return topY;
      if (prevTrend === 'down' && nextTrend === 'up') return botY;
      if (!prevTrend && nextTrend === 'up') return botY;
      if (!prevTrend && nextTrend === 'down') return topY;
      if (prevTrend === 'up' && !nextTrend) return topY;
      if (prevTrend === 'down' && !nextTrend) return botY;
      return midY;
    };

    for (let i = 0; i < cols.length; i++) {
      const cx = colX(i);
      const col = cols[i];
      if (col.yPrimeAtX === '||') {
        const { left, right } = splitAsymptoteYText(col.yText);
        ctx.textAlign = 'right';
        ctx.fillText(normalizeMathDisplay(left), cx - 8, getPosY(i, 'left'));
        ctx.textAlign = 'left';
        ctx.fillText(normalizeMathDisplay(right), cx + 8, getPosY(i, 'right'));
        ctx.textAlign = 'center';
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(normalizeMathDisplay(formatVariationToken(col.yText)), cx, getPosY(i, 'left'));
      }
    }

    // Draw arrows between columns
    for (let i = 0; i < data.intervals.length; i++) {
      const x1 = colX(i) + (cols[i].yPrimeAtX === '||' ? 36 : 24);
      const x2 = colX(i + 1) - (cols[i + 1].yPrimeAtX === '||' ? 36 : 24);
      if (x2 <= x1 + 10) continue;

      const y1 = getPosY(i, 'right');
      const y2 = getPosY(i + 1, 'left');
      drawTrendArrow(ctx, x1, y1, x2, y2);
    }
  }

  ctx.restore();
}

function drawDoubleBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTop: number,
  yBot: number
): void {
  ctx.beginPath();
  ctx.moveTo(x - 2.5, yTop);
  ctx.lineTo(x - 2.5, yBot);
  ctx.moveTo(x + 2.5, yTop);
  ctx.lineTo(x + 2.5, yBot);
  ctx.stroke();
}

function normalizeMathDisplay(text: string): string {
  return text.replace(/^-(\d)/, '−$1');
}

function drawLatexMathLabel(
  ctx: CanvasRenderingContext2D,
  label: string,
  cx: number,
  cy: number,
  fontSize: number,
  serifMath: string,
  serifMain: string
): void {
  const parts: { text: string; italic: boolean }[] = [];
  for (const ch of label) {
    parts.push({ text: ch, italic: /[a-zA-Z]/.test(ch) });
  }
  const widths = parts.map((p) => {
    ctx.font = `${p.italic ? 'italic ' : ''}400 ${fontSize}px ${p.italic ? serifMath : serifMain}`;
    return ctx.measureText(p.text).width;
  });
  const totalW = widths.reduce((a, b) => a + b, 0);
  let cursorX = cx - totalW / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    ctx.font = `${p.italic ? 'italic ' : ''}400 ${fontSize}px ${p.italic ? serifMath : serifMain}`;
    ctx.fillText(p.text, cursorX, cy);
    cursorX += widths[i];
  }
  ctx.textAlign = 'center';
}

function drawTrendArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 10.5;
  const wing = 0.38;
  const notch = head * 0.66;
  const shaftEndX = x2 - notch * Math.cos(angle);
  const shaftEndY = y2 - notch * Math.sin(angle);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - wing), y2 - head * Math.sin(angle - wing));
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.lineTo(x2 - head * Math.cos(angle + wing), y2 - head * Math.sin(angle + wing));
  ctx.closePath();
  ctx.fill();
}
