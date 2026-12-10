import type { CurtainElement, Point } from '../../types/scene';
import { generateId, recomputeElementBBox } from '../../core/utils/bbox';

export function createCurtainElement(
  center: Point,
  zIndex: number,
  isDarkBg: boolean
): CurtainElement {
  const width = 460;
  const height = 240;
  const el: CurtainElement = {
    id: generateId('cur'),
    type: 'curtain',
    zIndex,
    x: center.x - width / 2,
    y: center.y - height / 2,
    width,
    height,
    color: isDarkBg ? '#1e293b' : '#cbd5e1',
    label: 'Màn che — Kéo mép để mở từng bước',
    bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  };
  el.bbox = recomputeElementBBox(el);
  return el;
}

export function renderCurtainElement(
  ctx: CanvasRenderingContext2D,
  el: CurtainElement
): void {
  ctx.save();

  // Opaque curtain block covering solutions underneath
  ctx.fillStyle = el.color;
  ctx.strokeStyle = '#881337';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(el.x, el.y, el.width, el.height, 10);
  ctx.fill();
  ctx.stroke();

  // Subtle diagonal stripe pattern so teacher immediately recognizes it as a reveal mask
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(el.x, el.y, el.width, el.height, 10);
  ctx.clip();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let d = -el.height; d < el.width + el.height; d += 22) {
    ctx.moveTo(el.x + d, el.y);
    ctx.lineTo(el.x + d + el.height, el.y + el.height);
  }
  ctx.stroke();
  ctx.restore();

  // Top & Bottom resize handle bars (for sliding reveal up/down)
  const barW = Math.min(84, el.width * 0.45);
  const barH = 6;
  ctx.fillStyle = '#9f1239';
  ctx.beginPath();
  ctx.roundRect(el.x + el.width / 2 - barW / 2, el.y + 6, barW, barH, 3);
  ctx.roundRect(el.x + el.width / 2 - barW / 2, el.y + el.height - 12, barW, barH, 3);
  ctx.fill();

  // Label in center
  if (el.label && el.height >= 44) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label, el.x + el.width / 2, el.y + el.height / 2);
  }

  ctx.restore();
}

export type CurtainEdgeHit = 'none' | 'top' | 'bottom' | 'left' | 'right' | 'body';

export function hitTestCurtainHandle(
  el: CurtainElement,
  pt: Point,
  zoom: number
): CurtainEdgeHit {
  const tol = 14 / zoom;
  const inX = pt.x >= el.x - tol && pt.x <= el.x + el.width + tol;
  const inY = pt.y >= el.y - tol && pt.y <= el.y + el.height + tol;
  if (!inX || !inY) return 'none';

  if (Math.abs(pt.y - el.y) <= tol + 6 / zoom) return 'top';
  if (Math.abs(pt.y - (el.y + el.height)) <= tol + 6 / zoom) return 'bottom';
  if (Math.abs(pt.x - el.x) <= tol) return 'left';
  if (Math.abs(pt.x - (el.x + el.width)) <= tol) return 'right';
  if (pt.x >= el.x && pt.x <= el.x + el.width && pt.y >= el.y && pt.y <= el.y + el.height) {
    return 'body';
  }
  return 'none';
}
