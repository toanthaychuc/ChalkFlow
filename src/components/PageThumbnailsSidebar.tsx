import React, { useEffect, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BoardElement,
} from '../types/scene';
import {
  renderGeometryElement,
  renderStrokeElement,
} from '../core/canvas-engine/ElementRenderer';
import { bboxesIntersect } from '../core/utils/bbox';
import { renderFunctionGraphElement } from '../tools/function-plotter/renderer';
import { renderVariationTableElement } from '../tools/variation-table/renderer';
import { getSlideMotionStyle, useSlidePresence, useTargetFps } from './AnimatedSlidePopover';

interface PageThumbnailsSidebarProps {
  visible: boolean;
  pageCount: number;
  activePageIndex: number; // 0-based
  elements: BoardElement[];
  background: BackgroundConfig;
  renderTick: number;
  onSelectPage: (pageIndex: number) => void;
  onAddPage: () => void;
  onClose: () => void;
}

export const PageThumbnailsSidebar: React.FC<PageThumbnailsSidebarProps> = ({
  visible,
  pageCount,
  activePageIndex,
  elements,
  background,
  renderTick,
  onSelectPage,
  onAddPage,
  onClose,
}) => {
  const targetFps = useTargetFps();
  const { mounted, visible: slideVisible } = useSlidePresence(visible);
  if (!mounted) return null;

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const sidebarClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-[#f1f3f5] border-slate-900/15 text-slate-800';

  return (
    <aside
      data-chalkflow-ui="true"
      style={getSlideMotionStyle('left', slideVisible, targetFps)}
      className={`absolute left-0 top-0 bottom-0 z-30 flex w-36 flex-col border-r shadow-xl ${sidebarClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-current/10 px-2.5 py-2 text-[11px] font-bold">
        <span className="opacity-75">Trang A4 ({pageCount})</span>
        <button
          type="button"
          onClick={onClose}
          title="Ẩn thanh trang"
          className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-current/10"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-1.5">
        {Array.from({ length: pageCount }, (_, idx) => {
          const isActive = idx === activePageIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPage(idx)}
              className={`flex w-full items-start gap-2 rounded-lg p-1.5 transition ${
                isActive
                  ? 'bg-[#6b1420] text-white shadow-sm'
                  : 'hover:bg-current/10'
              }`}
            >
              <span
                className={`w-4 shrink-0 text-left text-xs font-semibold tabular-nums ${
                  isActive ? 'text-white' : 'opacity-70'
                }`}
              >
                {idx + 1}
              </span>
              <PageMiniCanvas
                pageIndex={idx}
                elements={elements}
                background={background}
                renderTick={renderTick}
              />
            </button>
          );
        })}
      </div>

      <div className="border-t border-current/10 p-2">
        <button
          type="button"
          onClick={onAddPage}
          className="flex min-h-[34px] w-full items-center justify-center gap-1 rounded-lg border border-current/20 bg-current/5 text-[11px] font-semibold hover:bg-[#881337]/20"
        >
          <Plus size={13} /> Trang mới
        </button>
      </div>
    </aside>
  );
};

const PageMiniCanvas: React.FC<{
  pageIndex: number;
  elements: BoardElement[];
  background: BackgroundConfig;
  renderTick: number;
}> = ({ pageIndex, elements, background, renderTick }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 88;
    const h = Math.round((w * A4_PAGE_HEIGHT) / A4_PAGE_WIDTH);
    canvas.width = w;
    canvas.height = h;

    const scale = w / A4_PAGE_WIDTH;
    const yStart = pageIndex * A4_PAGE_HEIGHT;
    const yEnd = yStart + A4_PAGE_HEIGHT;
    const pageBox = { minX: 0, minY: yStart, maxX: A4_PAGE_WIDTH, maxY: yEnd };

    const presetInfo = BACKGROUND_PRESETS[background.preset];
    const isDark = presetInfo?.isDark ?? true;
    const gridColor = presetInfo?.gridColor ?? '#ffffff';

    ctx.save();
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, w, h);

    ctx.scale(scale, scale);
    ctx.translate(0, -yStart);

    // Subtle miniature grid
    if (background.gridType !== 'none') {
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.globalAlpha = Math.min(0.2, background.gridOpacity);
      ctx.lineWidth = 4;
      const step = Math.max(32, background.gridSpacing * 2);
      ctx.beginPath();
      if (background.gridType === 'square' || background.gridType === 'ruled') {
        for (let y = yStart; y <= yEnd; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(A4_PAGE_WIDTH, y);
        }
      }
      if (background.gridType === 'square') {
        for (let x = 0; x <= A4_PAGE_WIDTH; x += step) {
          ctx.moveTo(x, yStart);
          ctx.lineTo(x, yEnd);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Elements intersecting this A4 page
    for (const el of elements) {
      if (!bboxesIntersect(el.bbox, pageBox)) continue;
      switch (el.type) {
        case 'stroke':
          renderStrokeElement(ctx, el, isDark);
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
          ctx.fillRect(el.x, el.y, Math.min(el.width, 280), Math.max(12, el.fontSize));
          break;
        case 'image':
        case 'curtain':
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)';
          ctx.fillRect(el.x, el.y, el.width, el.height);
          break;
        case 'frame':
          ctx.strokeStyle = el.color;
          ctx.lineWidth = 2;
          ctx.strokeRect(el.x, el.y, el.width, el.height);
          break;
      }
    }

    ctx.restore();
  }, [pageIndex, elements, background, renderTick]);

  return (
    <canvas
      ref={canvasRef}
      className="w-[88px] shrink-0 rounded border border-black/15 shadow-sm"
    />
  );
};
