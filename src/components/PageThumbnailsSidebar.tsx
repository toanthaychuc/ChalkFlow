import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  resolvePageBackground,
  type BackgroundConfig,
  type BoardElement,
  type ImageElement,
  type ImageFilterMode,
} from '../types/scene';
import {
  drawCommittedBoardElement,
  type ImageBitmapCache,
} from '../core/canvas-engine/ElementRenderer';
import { getPdfElementCachePrefix } from '../tools/pdf-snipper/pdfCacheKey';
import { bboxesIntersect } from '../core/utils/bbox';
import { renderLatexFallbackToCanvas } from '../tools/exporter/ExportRenderer';
import { renderVariationTableElement } from '../tools/variation-table/renderer';
import { getSlideMotionStyle, useSlidePresence, useTargetFps } from './AnimatedSlidePopover';

const svgThumbCache = new Map<string, HTMLImageElement>();
const svgThumbLoading = new Set<string>();

interface PageThumbnailsSidebarProps {
  visible: boolean;
  pageCount: number;
  activePageIndex: number; // 0-based
  elements: BoardElement[];
  background: BackgroundConfig;
  renderTick: number;
  imageCache?: ImageBitmapCache | null;
  onRequestAsset?: (assetId: string, filterMode: ImageFilterMode) => void;
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void;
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
  imageCache = null,
  onRequestAsset,
  onRequestPdfElement,
  onSelectPage,
  onAddPage,
  onClose,
}) => {
  const targetFps = useTargetFps();
  const { mounted, visible: slideVisible } = useSlidePresence(visible);
  const [svgTick, setSvgTick] = useState(0);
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
                renderTick={renderTick + svgTick}
                imageCache={imageCache}
                onRequestAsset={onRequestAsset}
                onRequestPdfElement={onRequestPdfElement}
                onSvgLoaded={() => setSvgTick((t) => (t + 1) & 0xffff)}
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
  imageCache: ImageBitmapCache | null;
  onRequestAsset?: (assetId: string, filterMode: ImageFilterMode) => void;
  onRequestPdfElement?: (el: ImageElement, tierMaxPx: number) => void;
  onSvgLoaded: () => void;
}> = ({
  pageIndex,
  elements,
  background,
  renderTick,
  imageCache,
  onRequestAsset,
  onRequestPdfElement,
  onSvgLoaded,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(pageIndex < 6);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssW = 88;
    const cssH = Math.round((cssW * A4_PAGE_HEIGHT) / A4_PAGE_WIDTH);
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const scale = (cssW * dpr) / A4_PAGE_WIDTH;
    const yStart = pageIndex * A4_PAGE_HEIGHT;
    const yEnd = yStart + A4_PAGE_HEIGHT;
    const pageBox = { minX: 0, minY: yStart, maxX: A4_PAGE_WIDTH, maxY: yEnd };

    const pageBg = resolvePageBackground(background, pageIndex);
    const presetInfo = BACKGROUND_PRESETS[pageBg.preset];
    const isDark = presetInfo?.isDark ?? true;
    const gridColor = presetInfo?.gridColor ?? '#ffffff';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = pageBg.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.scale(scale, scale);
    ctx.translate(0, -yStart);

    // Miniature grid matching actual page paper style
    if (pageBg.gridType !== 'none') {
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.fillStyle = gridColor;
      ctx.globalAlpha = Math.min(0.24, pageBg.gridOpacity);
      ctx.lineWidth = Math.max(2, 1 / scale);
      const step = Math.max(32, pageBg.gridSpacing * 2);
      if (pageBg.gridType === 'dot') {
        const dotR = Math.max(2, 1.5 / scale);
        ctx.beginPath();
        for (let x = 0; x <= A4_PAGE_WIDTH; x += step) {
          for (let y = yStart; y <= yEnd; y += step) {
            ctx.moveTo(x + dotR, y);
            ctx.arc(x, y, dotR, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      } else {
        ctx.beginPath();
        if (pageBg.gridType === 'square' || pageBg.gridType === 'ruled') {
          for (let y = yStart; y <= yEnd; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(A4_PAGE_WIDTH, y);
          }
        }
        if (pageBg.gridType === 'square') {
          for (let x = 0; x <= A4_PAGE_WIDTH; x += step) {
            ctx.moveTo(x, yStart);
            ctx.lineTo(x, yEnd);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    const reqAsset = inView && onRequestAsset ? onRequestAsset : () => {};
    const reqPdf =
      inView && onRequestPdfElement
        ? (imgEl: ImageElement, tierPx: number) => {
            if (
              imgEl.pdfSource &&
              imageCache?.findBestPdfFallback(
                getPdfElementCachePrefix(imgEl.pdfSource, imgEl.filterMode)
              )
            ) {
              return;
            }
            onRequestPdfElement(imgEl, tierPx);
          }
        : undefined;

    // Render ALL committed elements intersecting this A4 page cleanly
    for (const el of elements) {
      if (!bboxesIntersect(el.bbox, pageBox)) continue;
      if (el.type === 'latex') {
        if (el.compiledSvg) {
          const cachedSvg = svgThumbCache.get(el.compiledSvg);
          if (cachedSvg && cachedSvg.complete && cachedSvg.naturalWidth > 0) {
            ctx.drawImage(cachedSvg, el.x, el.y, el.width, el.height);
          } else {
            if (!svgThumbLoading.has(el.compiledSvg) && typeof Image !== 'undefined') {
              svgThumbLoading.add(el.compiledSvg);
              const img = new Image();
              img.onload = () => {
                svgThumbLoading.delete(el.compiledSvg!);
                svgThumbCache.set(el.compiledSvg!, img);
                onSvgLoaded();
              };
              img.onerror = () => svgThumbLoading.delete(el.compiledSvg!);
              img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(el.compiledSvg)}`;
            }
            renderLatexFallbackToCanvas(ctx, el, el.color);
          }
        } else {
          renderLatexFallbackToCanvas(ctx, el, el.color);
        }
        continue;
      }
      if (el.type === 'variation-table') {
        renderVariationTableElement(ctx, el);
        continue;
      }
      if (imageCache) {
        drawCommittedBoardElement(ctx, el, pageBg, imageCache, reqAsset, isDark, scale, reqPdf);
      }
    }

    ctx.restore();
  }, [
    pageIndex,
    elements,
    background,
    renderTick,
    imageCache,
    inView,
    onRequestAsset,
    onRequestPdfElement,
    onSvgLoaded,
  ]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '88px', aspectRatio: `${A4_PAGE_WIDTH} / ${A4_PAGE_HEIGHT}` }}
      className="shrink-0 rounded border border-black/15 shadow-sm"
    />
  );
};
