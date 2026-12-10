import { db, type SnippetRecord } from '../../storage/db/database';
import type { BoardElement, Point } from '../../types/scene';
import { generateId, mergeBBoxes } from '../../core/utils/bbox';
import { translateElement } from '../../core/selection/LassoEngine';
import { renderGeometryElement, renderStrokeElement } from '../../core/canvas-engine/ElementRenderer';
import { renderVariationTableElement } from '../variation-table/renderer';
import { renderFunctionGraphElement } from '../function-plotter/renderer';

export const PRESET_SNIPPET_TAGS = [
  'Nguyên hàm',
  'Lượng giác',
  'Oxyz',
  'Hình không gian',
  'Hàm số',
  'Mũ - Logarit',
];

export async function listSnippets(): Promise<SnippetRecord[]> {
  return db.snippets.orderBy('createdAt').reverse().toArray();
}

export async function saveElementsAsSnippet(
  title: string,
  tags: string[],
  selectedElements: BoardElement[]
): Promise<SnippetRecord> {
  if (selectedElements.length === 0) {
    throw new Error('Không có đối tượng nào để lưu');
  }

  const bbox = mergeBBoxes(selectedElements.map((e) => e.bbox));
  // Normalize elements relative to (0, 0) top-left of selection
  const normalized = selectedElements.map((el) =>
    translateElement(el, -bbox.minX, -bbox.minY)
  );

  const thumbnailDataUrl = renderSnippetThumbnail(normalized, bbox.maxX - bbox.minX, bbox.maxY - bbox.minY);

  const record: SnippetRecord = {
    id: generateId('snp'),
    title: title.trim() || 'Mẫu công thức',
    tags: tags.map((t) => t.trim()).filter(Boolean),
    elementsJson: JSON.stringify(normalized),
    thumbnailDataUrl,
    createdAt: Date.now(),
  };

  await db.snippets.put(record);
  return record;
}

export async function deleteSnippet(id: string): Promise<void> {
  await db.snippets.delete(id);
}

export function instantiateSnippetElements(
  snippet: SnippetRecord,
  targetCenter: Point,
  baseZIndex: number
): BoardElement[] {
  const parsed = JSON.parse(snippet.elementsJson) as BoardElement[];
  if (!Array.isArray(parsed) || parsed.length === 0) return [];

  const bbox = mergeBBoxes(parsed.map((e) => e.bbox));
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const dx = targetCenter.x - cx;
  const dy = targetCenter.y - cy;
  const groupId = parsed.length > 1 ? generateId('grp') : undefined;

  return parsed.map((el, idx) => {
    const moved = translateElement(el, dx, dy);
    return {
      ...moved,
      id: generateId(el.type === 'stroke' ? 'str' : el.type === 'geometry' ? 'geo' : 'el'),
      zIndex: baseZIndex + idx + 1,
      groupId,
    };
  });
}

function renderSnippetThumbnail(
  normalized: BoardElement[],
  width: number,
  height: number
): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  const tw = 220;
  const th = 110;
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, tw, th);

  const safeW = Math.max(20, width);
  const safeH = Math.max(20, height);
  const scale = Math.min((tw - 16) / safeW, (th - 16) / safeH, 1.5);
  const ox = (tw - safeW * scale) / 2;
  const oy = (th - safeH * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  for (const el of normalized) {
    switch (el.type) {
      case 'stroke':
        renderStrokeElement(ctx, el, true);
        break;
      case 'geometry':
        renderGeometryElement(ctx, el);
        break;
      case 'variation-table':
        renderVariationTableElement(ctx, el);
        break;
      case 'function-graph':
        renderFunctionGraphElement(ctx, el);
        break;
      case 'latex':
        ctx.fillStyle = el.color;
        ctx.font = `${el.fontSize}px Inter, system-ui, sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(el.content.slice(0, 40), el.x, el.y);
        break;
      case 'image':
      case 'curtain':
      case 'frame':
        ctx.strokeStyle = el.type === 'frame' ? el.color : '#38bdf8';
        ctx.strokeRect(el.x, el.y, el.width, el.height);
        break;
    }
  }
  ctx.restore();

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return undefined;
  }
}
