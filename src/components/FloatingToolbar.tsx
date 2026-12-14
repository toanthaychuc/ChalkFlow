import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BoxSelect,
  Calculator,
  Check,
  ChevronDown,
  Compass,
  Crop,
  Download,
  DraftingCompass,
  Eraser,
  FilePlus2,
  Gauge,
  Grid3X3,
  GripHorizontal,
  GripVertical,
  Hand,
  Highlighter,
  ImagePlus,
  Lasso,
  LineChart,
  Maximize2,
  Pen,
  PenTool,
  Plus,
  Redo2,
  Ruler,
  Settings,
  Shapes,
  SlidersHorizontal,
  Table2,
  Undo2,
} from 'lucide-react';
import {
  BACKGROUND_PRESETS,
  resolvePageBackground,
  type BackgroundPresetId,
  type GridType,
  type PagePaperOverride,
} from '../types/scene';
import { LASER_COLOR_OPTIONS, VIRTUAL_CALCULATORS, getVirtualCalculator } from '../types/tools';
import { useAppStore } from '../store/useAppStore';
import { BasicShapeIcon } from './MathStampsPopover';
import { ScreenshotFrameIcon } from './ScreenshotFrameIcon';
import {
  computeFittedCalculatorSidebarWidth,
  openCalculatorPopupWindow,
} from './CasioFx580Calculator';
import {
  AnimatedSlidePopover,
  getSlideMotionStyle,
  type SlideEdge,
} from './AnimatedSlidePopover';

interface FloatingToolbarProps {
  onUndo: () => void;
  onRedo: () => void;
  onAddPage?: () => void;
  onInsertPage?: (opts: {
    position: 'before' | 'after';
    paperStyle?: PagePaperOverride | null;
  }) => void;
  activePageIndex?: number;
  onTriggerImageUpload: () => void;
  onCaptureScreen?: () => void;
  onStartRegionCapture?: () => void;
  pageSidebarOpen: boolean;
  onTogglePageSidebar: () => void;
}

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  onUndo,
  onRedo,
  onInsertPage,
  activePageIndex = 0,
  onTriggerImageUpload,
  onCaptureScreen,
  onStartRegionCapture,
  pageSidebarOpen,
  onTogglePageSidebar,
}) => {
  const {
    activeTool,
    setActiveTool,
    selectMode,
    setSelectMode,
    activeBasicShape,
    penSlots,
    activeSlotId,
    selectPenSlot,
    addPenColor,
    removePenColor,
    quickPenSizes,
    activeQuickSizeIndex,
    setQuickPenSizes,
    selectQuickPenSize,
    updateQuickPenSize,
    highlighterColor,
    setHighlighterColor,
    highlighterSlots,
    addHighlighterColor,
    removeHighlighterColor,
    resetHighlighterColors,
    highlighterSize,
    setHighlighterSize,
    eraserMode,
    setEraserMode,
    eraserRadius,
    setEraserRadius,
    penStyle,
    setPenStyle,
    dashedMode,
    setDashedMode,
    canUndo,
    canRedo,
    background,
    openPopover,
    setOpenPopover,
    setSettingsOpen,
    shortcuts,
    rulerVisible,
    setRulerVisible,
    setSquareVisible,
    setSetSquareVisible,
    protractorVisible,
    setProtractorVisible,
    compassVisible,
    setCompassVisible,
    laserColor,
    setLaserColor,
    laserMode,
    setLaserMode,
    pdfPanelOpen,
    setPdfPanelOpen,
    examTexPanelOpen,
    setExamTexPanelOpen,
    openLatexModal,
    openFrameModal,
    openVariationModal,
    openPlotterModal,
    setExportModalOpen,
    setCaptureModalOpen,
    casioOpen,
    setCasioOpen,
    activeCalculatorId,
    setActiveCalculatorId,
    constructionBarOpen,
    setConstructionBarOpen,
  } = useAppStore();

  const penBtnRef = useRef<HTMLButtonElement | null>(null);
  const highlighterBtnRef = useRef<HTMLButtonElement | null>(null);
  const eraserBtnRef = useRef<HTMLButtonElement | null>(null);
  const toolSubBarRef = useRef<HTMLDivElement | null>(null);
  const [subBarEdge, setSubBarEdge] = useState<SlideEdge>(() => {
    if (typeof window === 'undefined') return 'top';
    try {
      const saved = window.localStorage.getItem('chalkflow_tool_subbar_edge');
      if (saved === 'top' || saved === 'bottom' || saved === 'left' || saved === 'right') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'top';
  });
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragHoverEdge, setDragHoverEdge] = useState<SlideEdge>('top');
  const subBarDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [toolSubPopover, setToolSubPopover] = useState<'none' | 'quick-size' | 'add-color'>('none');
  const sizePillRef = useRef<HTMLDivElement | null>(null);
  const [sizePopoverAnchor, setSizePopoverAnchor] = useState<{ left: number; top: number } | null>(
    null
  );
  const colorPillRef = useRef<HTMLDivElement | null>(null);
  const [colorPopoverAnchor, setColorPopoverAnchor] = useState<{ left: number; top: number } | null>(
    null
  );
  const [draftCustomColor, setDraftCustomColor] = useState<string>('#c084fc');
  const rulersBtnRef = useRef<HTMLButtonElement | null>(null);
  const [rulersPopoverLeft, setRulersPopoverLeft] = useState<number | null>(null);
  const calculatorBtnRef = useRef<HTMLButtonElement | null>(null);
  const [calculatorPopoverLeft, setCalculatorPopoverLeft] = useState<number | null>(null);
  const captureBtnRef = useRef<HTMLButtonElement | null>(null);
  const [capturePopoverLeft, setCapturePopoverLeft] = useState<number | null>(null);
  const addPageBtnRef = useRef<HTMLButtonElement | null>(null);
  const [addPagePopoverLeft, setAddPagePopoverLeft] = useState<number | null>(null);
  const [newPagePreset, setNewPagePreset] = useState<BackgroundPresetId | null>(null);
  const [newPageGrid, setNewPageGrid] = useState<GridType | null>(null);

  const persistentTool: 'pen' | 'highlighter' | 'eraser' | null =
    activeTool === 'pen' || activeTool === 'construct' || activeTool === 'shape'
      ? 'pen'
      : activeTool === 'highlighter' || activeTool === 'eraser'
        ? activeTool
        : null;
  const subBarKeyRef = useRef<number>(1);
  const [subBars, setSubBars] = useState<
    Array<{ key: number; tool: 'pen' | 'highlighter' | 'eraser'; visible: boolean }>
  >(() => (persistentTool ? [{ key: 1, tool: persistentTool, visible: true }] : []));
  const activeSubBarKeyRef = useRef<number | null>(persistentTool ? 1 : null);

  // Simultaneous 60 FPS cross-slide: outgoing panel glides out while incoming panel glides in
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let pruneTimer: number | undefined;

    if (persistentTool === null) {
      activeSubBarKeyRef.current = null;
      setSubBars((prev) =>
        prev.length === 0 ? prev : prev.map((b) => ({ ...b, visible: false }))
      );
      pruneTimer = window.setTimeout(() => {
        setSubBars((prev) => prev.filter((b) => b.key === activeSubBarKeyRef.current));
      }, 210);
    } else {
      const currentActive = subBars.find(
        (b) => b.key === activeSubBarKeyRef.current && b.tool === persistentTool
      );
      if (!currentActive) {
        const nextKey = ++subBarKeyRef.current;
        activeSubBarKeyRef.current = nextKey;
        setSubBars((prev) => [
          ...prev.map((b) => ({ ...b, visible: false })),
          { key: nextKey, tool: persistentTool, visible: false },
        ]);
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            setSubBars((prev) =>
              prev.map((b) => (b.key === nextKey ? { ...b, visible: true } : b))
            );
          });
        });
        pruneTimer = window.setTimeout(() => {
          setSubBars((prev) => prev.filter((b) => b.key === activeSubBarKeyRef.current));
        }, 210);
      }
    }

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (pruneTimer !== undefined) window.clearTimeout(pruneTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistentTool]);

  useEffect(() => {
    setToolSubPopover('none');
  }, [activeTool, openPopover]);

  // Close temporary nested quick-size / add-color popovers when clicking the canvas
  useEffect(() => {
    if (toolSubPopover === 'none') return;
    const handleGlobalDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-chalkflow-ui="true"]')) return;
      setToolSubPopover('none');
    };
    window.addEventListener('pointerdown', handleGlobalDown);
    return () => window.removeEventListener('pointerdown', handleGlobalDown);
  }, [toolSubPopover]);

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const activeSlot = penSlots.find((s) => s.id === activeSlotId) ?? penSlots[0];
  const usesPenStyle =
    activeTool === 'pen' || activeTool === 'construct' || activeTool === 'shape';
  const activeRulerCount =
    (rulerVisible ? 1 : 0) +
    (setSquareVisible ? 1 : 0) +
    (protractorVisible ? 1 : 0) +
    (compassVisible ? 1 : 0);

  const dropdownStyle = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const togglePopover = (
    target:
      | 'select'
      | 'pen'
      | 'highlighter'
      | 'pen-advanced'
      | 'quick-size'
      | 'add-color'
      | 'background'
      | 'stamps'
      | 'rulers'
      | 'calculator-menu'
      | 'capture-menu'
      | 'add-page'
      | 'zoom-menu'
      | 'laser'
      | 'eraser'
  ) => {
    setOpenPopover(openPopover === target ? 'none' : target);
  };

  const selectPersistentSubTool = (target: 'pen' | 'highlighter' | 'eraser') => {
    setActiveTool(target);
    setOpenPopover('none');
    setToolSubPopover('none');
  };

  const computeSubPopoverAnchor = (rect: DOMRect, estW = 256, estH = 220) => {
    const edge = subBarEdge;
    if (edge === 'left') {
      return {
        left: Math.min(window.innerWidth - estW - 8, rect.right + 10),
        top: Math.max(90, Math.min(window.innerHeight - estH - 8, rect.top - 24)),
      };
    }
    if (edge === 'right') {
      return {
        left: Math.max(8, rect.left - estW - 10),
        top: Math.max(90, Math.min(window.innerHeight - estH - 8, rect.top - 24)),
      };
    }
    if (edge === 'bottom') {
      return {
        left: Math.max(12, Math.min(window.innerWidth - estW - 12, rect.left - estW / 3)),
        top: Math.max(90, rect.top - estH - 10),
      };
    }
    return {
      left: Math.max(12, Math.min(window.innerWidth - estW - 12, rect.left - estW / 3)),
      top: Math.min(window.innerHeight - estH - 8, rect.bottom + 10),
    };
  };

  const detectDockEdge = (clientX: number, clientY: number): SlideEdge => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const sideThreshold = Math.min(200, w * 0.22);
    if (clientX < sideThreshold && clientY > 112 && clientY < h - 76) return 'left';
    if (clientX > w - sideThreshold && clientY > 112 && clientY < h - 76) return 'right';
    if (clientY > h * 0.56) return 'bottom';
    return 'top';
  };

  const handleSubBarDragStart = (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    const barEl = toolSubBarRef.current;
    if (!barEl) return;
    const rect = barEl.getBoundingClientRect();
    subBarDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
    };
    setToolSubPopover('none');
    setDragHoverEdge(subBarEdge);
    setDragPos({ x: Math.round(rect.left), y: Math.round(rect.top) });
    try {
      barEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handleSubBarDragMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = subBarDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const barEl = toolSubBarRef.current;
    const barW = barEl?.offsetWidth ?? 240;
    const barH = barEl?.offsetHeight ?? 48;
    const nextX = Math.max(
      8,
      Math.min(window.innerWidth - barW - 8, drag.originX + (e.clientX - drag.startX))
    );
    const nextY = Math.max(
      88,
      Math.min(window.innerHeight - barH - 8, drag.originY + (e.clientY - drag.startY))
    );
    setDragPos({ x: Math.round(nextX), y: Math.round(nextY) });
    setDragHoverEdge(detectDockEdge(e.clientX, e.clientY));
  };

  const handleSubBarDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    const drag = subBarDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    subBarDragRef.current = null;
    try {
      toolSubBarRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const nextEdge = detectDockEdge(e.clientX, e.clientY);
    setDragPos(null);
    setSubBarEdge(nextEdge);
    try {
      window.localStorage.setItem('chalkflow_tool_subbar_edge', nextEdge);
    } catch {
      // Ignore storage errors
    }
  };

  const btnBase =
    'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition hover:bg-[#efeae5] active:scale-95';
  const btnActive = 'bg-[#f4e5e7] text-[#5b121b] ring-1 ring-[#5b121b]/25';

  return (
    <>
      <header
        data-chalkflow-ui="true"
        onPointerDown={(e) => e.stopPropagation()}
        className="relative z-40 flex h-12 w-full shrink-0 items-center gap-0.5 overflow-hidden border-b border-[#e5dfd9] bg-[#fcfbfa] px-2 text-slate-700 select-none"
      >
        {/* Fixed Left + Primary Writing Tools */}
        <div className="flex shrink-0 items-center gap-0.5">
        {/* Page Sidebar */}
        <button
          type="button"
          onClick={onTogglePageSidebar}
          title="Hiện / Ẩn thanh trang A4"
          className={`${btnBase} ${pageSidebarOpen ? btnActive : ''}`}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4.5" width="18" height="15" rx="3" />
            <line x1="11.5" y1="4.5" x2="11.5" y2="19.5" />
            <line x1="6" y1="8.7" x2="9" y2="8.7" />
            <line x1="6" y1="12" x2="9" y2="12" />
            <line x1="6" y1="15.3" x2="9" y2="15.3" />
          </svg>
        </button>

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Hoàn tác (Ctrl+Z)"
          className={`${btnBase} disabled:opacity-30`}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Làm lại (Ctrl+Y)"
          className={`${btnBase} disabled:opacity-30`}
        >
          <Redo2 size={16} />
        </button>

        {/* Paper Style / Export / Pen Config / Capture */}
        <button
          type="button"
          onClick={() => togglePopover('background')}
          title="Nền bảng, Lưới & Không gian A4 / Vô cực"
          className={`${btnBase} ${openPopover === 'background' ? btnActive : ''}`}
        >
          <Grid3X3 size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            setExportModalOpen(true);
          }}
          title="Xuất PDF / PNG / .mathboard"
          className={btnBase}
        >
          <Download size={16} />
        </button>

        <button
          ref={captureBtnRef}
          type="button"
          onClick={() => {
            if (captureBtnRef.current) {
              const rect = captureBtnRef.current.getBoundingClientRect();
              setCapturePopoverLeft(
                Math.max(12, Math.min(window.innerWidth - 260, rect.left - 80))
              );
            }
            togglePopover('capture-menu');
          }}
          title="Chụp màn hình (Chụp toàn bộ hoặc Chụp 1 vùng)"
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-slate-700 transition hover:bg-[#efeae5] active:scale-95 ${
            openPopover === 'capture-menu' ? btnActive : ''
          }`}
        >
          <ScreenshotFrameIcon size={16} />
          <ChevronDown size={10} className="opacity-65" />
        </button>

        {onInsertPage && (
          <button
            ref={addPageBtnRef}
            type="button"
            onClick={() => {
              if (addPageBtnRef.current) {
                const rect = addPageBtnRef.current.getBoundingClientRect();
                setAddPagePopoverLeft(
                  Math.max(12, Math.min(window.innerWidth - 316, rect.left - 80))
                );
              }
              togglePopover('add-page');
            }}
            title="Thêm trang A4 (Phía trước / Sau & Chọn mẫu giấy)"
            className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-slate-700 transition hover:bg-[#efeae5] active:scale-95 ${
              openPopover === 'add-page' ? btnActive : ''
            }`}
          >
            <FilePlus2 size={16} />
            <ChevronDown size={10} className="opacity-65" />
          </button>
        )}

        <div className="mx-1 h-5 w-px shrink-0 bg-[#e2dbd4]" />

        {/* Primary Tools: Pen / Highlighter / Select / Hand / Laser */}
        <button
          type="button"
          onClick={() => {
            setActiveTool('hand');
            setOpenPopover('none');
          }}
          title="Kéo bảng (Hoặc giữ Space + Kéo)"
          className={`${btnBase} ${activeTool === 'hand' ? btnActive : ''}`}
        >
          <Hand size={15} />
        </button>

        <button
          type="button"
          onClick={() => {
            if (activeTool === 'lasso') togglePopover('select');
            else {
              setActiveTool('lasso');
              setOpenPopover('none');
            }
          }}
          title={`Chọn đối tượng (${shortcuts.toolLasso.toUpperCase()}) — Bấm lần 2 để chọn kiểu Quét / Khoanh`}
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            activeTool === 'lasso' ? btnActive : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          {selectMode === 'rect' ? <BoxSelect size={15} /> : <Lasso size={15} />}
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          ref={penBtnRef}
          type="button"
          onClick={() => {
            if (activeTool === 'pen') {
              togglePopover('pen-advanced');
            } else {
              selectPersistentSubTool('pen');
            }
          }}
          title={
            penStyle === 'fountain'
              ? `Bút máy — Nét thanh nét đậm (${shortcuts.toolPen.toUpperCase()}) · Bấm lần 2 để tùy chỉnh`
              : `Bút bi — Nét mực đều (${shortcuts.toolPen.toUpperCase()}) · Bấm lần 2 để chọn Bút máy & tùy chỉnh`
          }
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            activeTool === 'pen' ? btnActive : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          <span className="relative flex items-center justify-center">
            {penStyle === 'fountain' ? <PenTool size={15} /> : <Pen size={15} />}
            <span
              className="absolute -bottom-1 left-0 right-0 h-[2.5px] rounded-full"
              style={{ backgroundColor: activeSlot?.color ?? '#0f172a' }}
            />
          </span>
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          ref={highlighterBtnRef}
          type="button"
          onClick={() => selectPersistentSubTool('highlighter')}
          title={`Bút dạ quang (${shortcuts.toolHighlighter.toUpperCase()}) — Chọn độ to & màu`}
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            activeTool === 'highlighter'
              ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-400/50'
              : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          <span className="relative flex items-center justify-center">
            <Highlighter size={15} />
            <span
              className="absolute -bottom-1 left-0 right-0 h-[2.5px] rounded-full"
              style={{ backgroundColor: highlighterColor }}
            />
          </span>
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          ref={eraserBtnRef}
          type="button"
          onClick={() => selectPersistentSubTool('eraser')}
          title={`Tẩy (${shortcuts.toolEraser.toUpperCase()}) — Chọn Tẩy nét / Tẩy vùng & kích thước`}
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            activeTool === 'eraser'
              ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-400/50'
              : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          <Eraser size={15} />
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (activeTool === 'laser') togglePopover('laser');
            else {
              setActiveTool('laser');
              setOpenPopover('none');
            }
          }}
          title={`Bút Laser (${shortcuts.toolLaser.toUpperCase()}) — Bấm lần 2 để chọn giữ nét / mờ dần & đổi màu`}
          style={
            activeTool === 'laser'
              ? { backgroundColor: `${laserColor}20`, color: laserColor }
              : undefined
          }
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            activeTool === 'laser' ? 'ring-1 ring-current/30' : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          <LaserSparkleIcon
            size={18}
            dotColor={activeTool === 'laser' ? laserColor : '#dc2626'}
          />
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTool('text');
            setOpenPopover('none');
          }}
          title="Chèn chữ & Công thức Toán (LaTeX) — Bấm lên bảng để gõ"
          className={`${btnBase} ${activeTool === 'text' ? btnActive : ''}`}
        >
          <TextBoxToolIcon size={16} />
        </button>

        </div>

        <div className="mx-1 h-5 w-px shrink-0 bg-[#e2dbd4]" />

        {/* Scrollable Right Group: Shapes, Construction, Graphing, Inserts, Calculator, Settings */}
        <div
          onWheel={(e) => {
            if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth && e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          className="cf-no-scrollbar flex min-w-0 flex-1 touch-pan-x items-center gap-0.5 overflow-x-auto overflow-y-hidden overscroll-x-contain"
        >

        {/* ALL Geometry, Math & Teaching Tools Directly on Top Bar */}
        <button
          type="button"
          onClick={() => togglePopover('stamps')}
          title="Hình cơ bản & Hình không gian (Kéo vẽ / Hình mẫu)"
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 transition ${
            openPopover === 'stamps' || activeTool === 'shape'
              ? btnActive
              : 'text-slate-700 hover:bg-[#efeae5]'
          }`}
        >
          {activeTool === 'shape' ? (
            <BasicShapeIcon id={activeBasicShape} size={16} />
          ) : (
            <Shapes size={16} />
          )}
          <ChevronDown size={11} className="opacity-65" />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            setConstructionBarOpen(!constructionBarOpen);
          }}
          title="Dựng hình (Bấm để bật/tắt thanh công cụ GeoGebra bên trái)"
          className={`${btnBase} ${constructionBarOpen || activeTool === 'construct' ? btnActive : ''}`}
        >
          <DraftingCompass size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            openPlotterModal(null);
          }}
          title="Vẽ Đồ thị Hàm số"
          className={btnBase}
        >
          <LineChart size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            openVariationModal(null);
          }}
          title="Bảng biến thiên & Xét dấu"
          className={btnBase}
        >
          <Table2 size={16} />
        </button>

        <button
          ref={rulersBtnRef}
          type="button"
          onClick={() => {
            if (rulersBtnRef.current) {
              const rect = rulersBtnRef.current.getBoundingClientRect();
              setRulersPopoverLeft(
                Math.max(12, Math.min(window.innerWidth - 236, rect.left - 80))
              );
            }
            togglePopover('rulers');
          }}
          title="Nhóm thước ảo (Thước thẳng, Ê-ke, Đo góc, Compa)"
          className={`relative flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-slate-700 transition hover:bg-[#efeae5] active:scale-95 ${
            activeRulerCount > 0 || openPopover === 'rulers' ? btnActive : ''
          }`}
        >
          <Ruler size={16} />
          <ChevronDown size={10} className="opacity-65" />
          {activeRulerCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#6b1420] px-1 text-[9px] font-bold text-white">
              {activeRulerCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            onTriggerImageUpload();
          }}
          title="Chèn Ảnh từ máy"
          className={btnBase}
        >
          <ImagePlus size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            setPdfPanelOpen(!pdfPanelOpen);
          }}
          title="Mở & Nhập PDF lên A4"
          className={`${btnBase} ${pdfPanelOpen ? btnActive : ''}`}
        >
          <PdfFileToolIcon size={17} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            openLatexModal(null);
          }}
          title="Chèn Đề bài LaTeX & Hình TikZ (T)"
          className={btnBase}
        >
          <ExQuestionToolIcon size={17} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            setExamTexPanelOpen(!examTexPanelOpen);
          }}
          title="Chèn nguyên đề (.tex) — Tải file hoặc dán mã để liệt kê & chọn từng câu"
          className={`${btnBase} ${examTexPanelOpen ? btnActive : ''}`}
        >
          <ExamPackToolIcon size={17} />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            openFrameModal(null);
          }}
          title="Chèn Khung (Chú ý, Lưu ý, Note, Phương pháp giải...)"
          className={btnBase}
        >
          <CalloutFrameToolIcon size={16} />
        </button>

        <button
          ref={calculatorBtnRef}
          type="button"
          onClick={() => {
            if (calculatorBtnRef.current) {
              const rect = calculatorBtnRef.current.getBoundingClientRect();
              setCalculatorPopoverLeft(
                Math.max(12, Math.min(window.innerWidth - 264, rect.left - 80))
              );
            }
            togglePopover('calculator-menu');
          }}
          title={`Chọn máy tính cầm tay ảo (${getVirtualCalculator(activeCalculatorId).name})`}
          className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-slate-700 transition hover:bg-[#efeae5] active:scale-95 ${
            casioOpen || openPopover === 'calculator-menu' ? btnActive : ''
          }`}
        >
          <Calculator size={16} />
          <ChevronDown size={10} className="opacity-65" />
        </button>

        <button
          type="button"
          onClick={() => {
            setOpenPopover('none');
            setSettingsOpen(true);
          }}
          title="Cài đặt & Phím tắt"
          className={btnBase}
        >
          <Settings size={16} />
        </button>
        </div>
      </header>

      {/* Grouped Virtual Rulers Vertical Dropdown */}
      <AnimatedSlidePopover
        open={openPopover === 'rulers'}
        edge="top"
        wrapperStyle={rulersPopoverLeft !== null ? { left: `${rulersPopoverLeft}px` } : undefined}
        wrapperClassName={`fixed top-[90px] z-40 ${
          rulersPopoverLeft === null ? 'left-1/2 -translate-x-1/2' : ''
        }`}
      >
        <div
          className={`w-56 rounded-2xl border p-2 shadow-xl ${dropdownStyle}`}
        >
          <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider opacity-60">
            Thước & Dụng cụ đo
          </div>
          <div className="flex flex-col gap-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setRulerVisible(!rulerVisible);
                setOpenPopover('none');
              }}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                rulerVisible
                  ? 'bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#9f1239]/40'
                  : 'hover:bg-current/10'
              }`}
            >
              <Ruler size={16} />
              <span className="flex-1 text-left">Thước thẳng ảo</span>
              <span className="text-[10px] font-semibold opacity-75">
                {rulerVisible ? 'Đang bật' : 'Bật'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSetSquareVisible(!setSquareVisible);
                setOpenPopover('none');
              }}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                setSquareVisible
                  ? 'bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#9f1239]/40'
                  : 'hover:bg-current/10'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none">
                <path
                  d="M4 20 L4 4 L20 20 Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M8.5 15.5 L8.5 11.5 L12.5 15.5 Z" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <span className="flex-1 text-left">Ê-ke vuông ảo</span>
              <span className="text-[10px] font-semibold opacity-75">
                {setSquareVisible ? 'Đang bật' : 'Bật'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProtractorVisible(!protractorVisible);
                setOpenPopover('none');
              }}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                protractorVisible
                  ? 'bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#9f1239]/40'
                  : 'hover:bg-current/10'
              }`}
            >
              <Gauge size={16} />
              <span className="flex-1 text-left">Thước đo góc ảo</span>
              <span className="text-[10px] font-semibold opacity-75">
                {protractorVisible ? 'Đang bật' : 'Bật'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCompassVisible(!compassVisible);
                setOpenPopover('none');
              }}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                compassVisible
                  ? 'bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#9f1239]/40'
                  : 'hover:bg-current/10'
              }`}
            >
              <Compass size={16} />
              <span className="flex-1 text-left">Compa ảo</span>
              <span className="text-[10px] font-semibold opacity-75">
                {compassVisible ? 'Đang bật' : 'Bật'}
              </span>
            </button>

            {activeRulerCount > 0 && (
              <>
                <div className="my-0.5 h-px bg-current/10" />
                <button
                  type="button"
                  onClick={() => {
                    setRulerVisible(false);
                    setSetSquareVisible(false);
                    setProtractorVisible(false);
                    setCompassVisible(false);
                    setOpenPopover('none');
                  }}
                  className="flex min-h-[34px] w-full items-center justify-center rounded-xl text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10"
                >
                  Ẩn tất cả thước
                </button>
              </>
            )}
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Virtual Calculator Vertical Dropdown */}
      <AnimatedSlidePopover
        open={openPopover === 'calculator-menu'}
        edge="top"
        wrapperStyle={calculatorPopoverLeft !== null ? { left: `${calculatorPopoverLeft}px` } : undefined}
        wrapperClassName={`fixed top-[90px] z-40 ${
          calculatorPopoverLeft === null ? 'left-1/2 -translate-x-1/2' : ''
        }`}
      >
        <div className={`w-64 rounded-2xl border p-2 shadow-xl ${dropdownStyle}`}>
          <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider opacity-60">
            Máy tính cầm tay ảo
          </div>
          <div className="flex flex-col gap-1 text-xs">
            {VIRTUAL_CALCULATORS.map((calc) => {
              const isSelected = casioOpen && activeCalculatorId === calc.id;
              const isEmbeddedOpen = isSelected && calc.iframeSupported;
              return (
                <button
                  key={calc.id}
                  type="button"
                  onClick={() => {
                    setActiveCalculatorId(calc.id);
                    setOpenPopover('none');
                    setCasioOpen(true);
                    if (!calc.iframeSupported) {
                      const fittedW = computeFittedCalculatorSidebarWidth(
                        window.innerWidth,
                        window.innerHeight,
                        calc.iframeSupported
                      );
                      openCalculatorPopupWindow(calc.url, fittedW);
                    }
                  }}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left transition ${
                    isSelected
                      ? 'bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#9f1239]/40'
                      : 'hover:bg-current/10'
                  }`}
                >
                  <Calculator size={16} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{calc.name}</div>
                    <div className="truncate text-[10px] opacity-70">
                      {isEmbeddedOpen ? 'Đang mở trong bảng' : calc.description}
                    </div>
                  </div>
                  {isSelected && <Check size={14} className="shrink-0" />}
                </button>
              );
            })}

            {casioOpen && (
              <>
                <div className="my-0.5 h-px bg-current/10" />
                <button
                  type="button"
                  onClick={() => {
                    setCasioOpen(false);
                    setOpenPopover('none');
                  }}
                  className="flex min-h-[34px] w-full items-center justify-center rounded-xl text-[11px] font-semibold text-rose-500 hover:bg-rose-500/10"
                >
                  Đóng khung máy tính
                </button>
              </>
            )}
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Dock Dropzone Guide Indicator while dragging */}
      {dragPos !== null && (
        <div
          className={`pointer-events-none fixed z-20 rounded-2xl border-2 border-dashed border-[#6b1420]/55 bg-[#6b1420]/10 transition-all duration-150 ${
            dragHoverEdge === 'top'
              ? 'top-[92px] left-1/2 h-11 w-72 -translate-x-1/2'
              : dragHoverEdge === 'bottom'
                ? 'bottom-[14px] left-1/2 h-11 w-72 -translate-x-1/2'
                : dragHoverEdge === 'left'
                  ? 'left-[10px] top-1/2 h-64 w-11 -translate-y-1/2'
                  : 'right-[10px] top-1/2 h-64 w-11 -translate-y-1/2'
          }`}
        />
      )}

      {/* Persistent & 4-Edge Draggable Floating Sub-Bar: Simultaneous Cross-Slide */}
      {subBars.length > 0 && (() => {
        const effectiveEdge: SlideEdge = dragPos ? dragHoverEdge : subBarEdge;
        const isVertical = effectiveEdge === 'left' || effectiveEdge === 'right';

        const dockWrapperClass =
          dragPos !== null
            ? 'fixed z-40'
            : effectiveEdge === 'top'
              ? 'fixed top-[92px] left-1/2 -translate-x-1/2 z-30'
              : effectiveEdge === 'bottom'
                ? 'fixed bottom-[14px] left-1/2 -translate-x-1/2 z-30'
                : effectiveEdge === 'left'
                  ? 'fixed left-[10px] top-1/2 -translate-y-1/2 z-30'
                  : 'fixed right-[10px] top-1/2 -translate-y-1/2 z-30';

        const dockWrapperStyle: React.CSSProperties =
          dragPos !== null
            ? { left: `${dragPos.x}px`, top: `${dragPos.y}px`, display: 'grid' }
            : { display: 'grid' };

        return (
          <div data-chalkflow-ui="true" style={dockWrapperStyle} className={dockWrapperClass}>
            {subBars.map((barItem) => {
              const displayTool = barItem.tool;
              const isCurrentBar = barItem.key === activeSubBarKeyRef.current;
              const motionStyle: React.CSSProperties =
                dragPos !== null && isCurrentBar
                  ? { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 }
                  : getSlideMotionStyle(effectiveEdge, barItem.visible);

              return (
                <div
                  key={barItem.key}
                  ref={isCurrentBar ? toolSubBarRef : undefined}
                  style={{
                    gridArea: '1 / 1',
                    justifySelf: 'center',
                    alignSelf: 'center',
                    ...motionStyle,
                  }}
                  className={`flex ${
                    isVertical ? 'flex-col py-1.5 px-1.5' : 'flex-row px-1.5 py-1.5'
                  } max-h-[82vh] max-w-[96vw] items-center gap-1.5 rounded-2xl border border-[#e5dfd9] bg-[#fcfbfa] text-slate-700 shadow-lg select-none touch-none`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (isCurrentBar && e.target === e.currentTarget) {
                      handleSubBarDragStart(e);
                    }
                  }}
                  onPointerMove={isCurrentBar ? handleSubBarDragMove : undefined}
                  onPointerUp={isCurrentBar ? handleSubBarDragEnd : undefined}
                  onPointerCancel={isCurrentBar ? handleSubBarDragEnd : undefined}
                >
                  {/* 4-way Drag Handle */}
                  <div
                    onPointerDown={isCurrentBar ? handleSubBarDragStart : undefined}
                    title="Kéo lên/xuống hoặc sang trái/phải để đổi vị trí thanh tùy chọn"
                    className={`flex shrink-0 cursor-grab items-center justify-center rounded-lg text-slate-400 transition hover:bg-[#efeae5] hover:text-slate-700 active:cursor-grabbing ${
                      isVertical ? 'h-5 w-7' : 'h-7 w-5'
                    }`}
                  >
                    {isVertical ? <GripHorizontal size={14} /> : <GripVertical size={14} />}
                  </div>

                  {displayTool === 'eraser' ? (
                    <>
                      {/* Stroke vs Area Eraser Toggle */}
                      <div
                        className={`flex shrink-0 ${
                          isVertical ? 'flex-col w-8' : 'h-8 flex-row'
                        } items-center gap-0.5 rounded-xl bg-[#f3efeb] p-0.5 text-xs font-semibold`}
                      >
                        <button
                          type="button"
                          onClick={() => setEraserMode('stroke')}
                          title="Tẩy theo nét (chạm là xóa cả nét)"
                          className={`flex items-center justify-center rounded-lg transition ${
                            isVertical ? 'h-7 w-7 text-[10px]' : 'h-7 px-2.5'
                          } ${
                            eraserMode === 'stroke'
                              ? 'bg-white text-[#7f1d28] ring-1 ring-[#7f1d28]/35 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>Nét</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEraserMode('precision')}
                          title="Tẩy theo vùng (xóa từng đoạn nét)"
                          className={`flex items-center justify-center rounded-lg transition ${
                            isVertical ? 'h-7 w-7 text-[10px]' : 'h-7 px-2.5'
                          } ${
                            eraserMode === 'precision'
                              ? 'bg-white text-amber-700 ring-1 ring-amber-500/40 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span>Vùng</span>
                        </button>
                      </div>

                      <div className={isVertical ? 'h-px w-5 bg-[#e2dbd4]' : 'h-5 w-px bg-[#e2dbd4]'} />

                      {/* 3 Quick Eraser Sizes */}
                      <div
                        className={`flex shrink-0 ${
                          isVertical ? 'flex-col py-1 px-0.5' : 'h-8 flex-row px-1.5 py-0.5'
                        } items-center gap-1 rounded-xl bg-[#f3efeb]`}
                      >
                        {([10, 18, 32] as const).map((rad, idx) => {
                          const isSelectedRad =
                            idx === 0
                              ? eraserRadius <= 13
                              : idx === 1
                                ? eraserRadius > 13 && eraserRadius <= 24
                                : eraserRadius > 24;
                          const dotPx = idx === 0 ? 10 : idx === 1 ? 15 : 21;
                          return (
                            <button
                              key={rad}
                              type="button"
                              onClick={() => setEraserRadius(rad)}
                              title={`Cỡ tẩy ${idx === 0 ? 'nhỏ' : idx === 1 ? 'vừa' : 'lớn'} (${rad}px)`}
                              className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                                isSelectedRad
                                  ? 'bg-white ring-1 ring-[#6b1420]/45 shadow-xs'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                            >
                              <span
                                className="rounded-full border border-slate-500/70 bg-white shadow-inner"
                                style={{
                                  width: `${dotPx}px`,
                                  height: `${dotPx}px`,
                                  backgroundImage:
                                    'radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)',
                                  backgroundSize: '4px 4px',
                                }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Nib Style: Standard vs Fountain Pen (Nét thanh nét đậm) — ONLY for Pen */}
                      {displayTool === 'pen' && (
                        <div
                          className={`flex shrink-0 ${
                            isVertical ? 'flex-col' : 'h-8 flex-row'
                          } items-center gap-0.5 rounded-xl bg-[#f3efeb] p-0.5`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setPenStyle('standard');
                              if (activeTool !== 'pen') setActiveTool('pen');
                            }}
                            title={
                              activeTool === 'pen'
                                ? 'Bút bi (Nét mực đều)'
                                : 'Chuyển sang viết bằng Bút bi'
                            }
                            className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition ${
                              activeTool === 'pen' && penStyle === 'standard'
                                ? 'bg-white text-[#5b121b] ring-1 ring-[#6b1420]/30 shadow-xs'
                                : penStyle === 'standard'
                                  ? 'bg-white/65 text-slate-700 hover:bg-white hover:text-[#5b121b]'
                                  : 'text-slate-600 opacity-75 hover:opacity-100'
                            }`}
                          >
                            <Pen size={13} />
                            {!isVertical && <span>Bút bi</span>}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPenStyle('fountain');
                              if (activeTool !== 'pen') setActiveTool('pen');
                            }}
                            title={
                              activeTool === 'pen'
                                ? 'Bút máy (Nét thanh nét đậm)'
                                : 'Chuyển sang viết bằng Bút máy'
                            }
                            className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition ${
                              activeTool === 'pen' && penStyle === 'fountain'
                                ? 'bg-white text-[#5b121b] ring-1 ring-[#6b1420]/30 shadow-xs'
                                : penStyle === 'fountain'
                                  ? 'bg-white/65 text-slate-700 hover:bg-white hover:text-[#5b121b]'
                                  : 'text-slate-600 opacity-75 hover:opacity-100'
                            }`}
                          >
                            <PenTool size={13} />
                            {!isVertical && <span>Bút máy</span>}
                          </button>
                        </div>
                      )}

                      {/* Solid vs Dashed line mode — ONLY for Pen (hidden for Highlighter) */}
                      {displayTool === 'pen' && (
                        <div
                          className={`flex shrink-0 ${
                            isVertical ? 'flex-col' : 'h-8 flex-row'
                          } items-center gap-0.5 rounded-xl bg-[#f3efeb] p-0.5`}
                        >
                          <button
                            type="button"
                            onClick={() => setDashedMode(false)}
                            title="Nét liền"
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-slate-800 transition ${
                              !dashedMode ? 'bg-white shadow-xs' : 'opacity-55 hover:opacity-100'
                            }`}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <line
                                x1="2.5"
                                y1="8"
                                x2="13.5"
                                y2="8"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                              />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDashedMode(true)}
                            title="Nét đứt tức thì (Hoặc giữ Alt)"
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-slate-800 transition ${
                              dashedMode
                                ? 'bg-white text-[#7f1d28] ring-1 ring-[#7f1d28]/50 shadow-xs'
                                : 'opacity-55 hover:opacity-100'
                            }`}
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <line
                                x1="2"
                                y1="8"
                                x2="14"
                                y2="8"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeDasharray="3.2 3.2"
                              />
                            </svg>
                          </button>
                        </div>
                      )}

                      {/* Thickness Presets */}
                      {displayTool === 'pen' ? (
                        <div
                          ref={isCurrentBar ? sizePillRef : undefined}
                          className={`flex shrink-0 ${
                            isVertical ? 'flex-col' : 'h-8 flex-row'
                          } items-center gap-0.5 rounded-xl bg-[#f3efeb] p-0.5`}
                        >
                          {quickPenSizes.map((sz, idx) => {
                            const isActiveSize =
                              usesPenStyle &&
                              activeQuickSizeIndex === idx &&
                              activeSlot &&
                              Math.abs(activeSlot.size - sz) < 0.25;
                            const lineThickness = Math.min(8, Math.max(1.5, 1 + sz * 0.85));
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  if (isActiveSize) {
                                    if (sizePillRef.current) {
                                      setSizePopoverAnchor(
                                        computeSubPopoverAnchor(
                                          sizePillRef.current.getBoundingClientRect(),
                                          256,
                                          195
                                        )
                                      );
                                    }
                                    setToolSubPopover((cur) =>
                                      cur === 'quick-size' ? 'none' : 'quick-size'
                                    );
                                  } else {
                                    selectQuickPenSize(idx);
                                    setToolSubPopover('none');
                                  }
                                }}
                                title={`Cỡ nét #${idx + 1}: ${sz.toFixed(1)}px — Bấm lại để chỉnh độ to/nhỏ`}
                                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                                  isActiveSize
                                    ? 'bg-white ring-1 ring-[#6b1420]/35 shadow-xs'
                                    : 'opacity-65 hover:opacity-100'
                                }`}
                              >
                                <span
                                  className="rounded-full"
                                  style={{
                                    width: '15px',
                                    height: `${lineThickness}px`,
                                    backgroundColor: isActiveSize ? '#5b121b' : '#1e293b',
                                  }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div
                          className={`flex shrink-0 ${
                            isVertical ? 'flex-col' : 'h-8 flex-row'
                          } items-center gap-0.5 rounded-xl bg-[#f3efeb] p-0.5`}
                        >
                          {([14, 24, 36] as const).map((sz, idx) => {
                            const isSelectedSize =
                              idx === 0
                                ? highlighterSize <= 18
                                : idx === 1
                                  ? highlighterSize > 18 && highlighterSize <= 30
                                  : highlighterSize > 30;
                            const barH = idx === 0 ? 3 : idx === 1 ? 5.5 : 8.5;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => {
                                  setHighlighterSize(sz);
                                  setToolSubPopover('none');
                                }}
                                title={`Cỡ dạ quang: ${sz}px`}
                                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                                  isSelectedSize
                                    ? 'bg-white ring-1 ring-amber-500/50 shadow-xs'
                                    : 'opacity-65 hover:opacity-100'
                                }`}
                              >
                                <span
                                  className="rounded-full"
                                  style={{
                                    width: '15px',
                                    height: `${barH}px`,
                                    backgroundColor: isSelectedSize ? '#b45309' : '#334155',
                                  }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Independent Palette (Pen vs Highlighter) + Add Custom Color */}
                      <div
                        ref={isCurrentBar ? colorPillRef : undefined}
                        className={`flex shrink-0 ${
                          isVertical ? 'flex-col py-1.5 px-1' : 'h-8 flex-row px-1.5'
                        } items-center gap-1 rounded-xl bg-[#f3efeb]`}
                      >
                        {(displayTool === 'highlighter' ? highlighterSlots : penSlots).map((slot) => {
                          const isSelected =
                            displayTool === 'highlighter'
                              ? highlighterColor.toLowerCase() === slot.color.toLowerCase()
                              : usesPenStyle && activeSlotId === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => {
                                if (displayTool === 'highlighter') {
                                  setHighlighterColor(slot.color);
                                } else {
                                  selectPenSlot(slot.id);
                                }
                                setToolSubPopover('none');
                              }}
                              title={
                                displayTool === 'highlighter'
                                  ? `Màu dạ quang: ${slot.label}`
                                  : `${slot.label}${slot.id <= 6 ? ` (Phím ${slot.id})` : ''}`
                              }
                              className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                                isSelected
                                  ? displayTool === 'highlighter'
                                    ? 'ring-2 ring-amber-500 ring-offset-1 bg-white'
                                    : 'ring-2 ring-[#5b121b] ring-offset-1 bg-white'
                                  : 'hover:scale-110'
                              }`}
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-black/15 shadow-xs"
                                style={{
                                  backgroundColor: slot.color,
                                  opacity: displayTool === 'highlighter' ? 0.9 : 1,
                                }}
                              />
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => {
                            if (colorPillRef.current) {
                              setColorPopoverAnchor(
                                computeSubPopoverAnchor(
                                  colorPillRef.current.getBoundingClientRect(),
                                  256,
                                  230
                                )
                              );
                            }
                            setToolSubPopover((cur) => (cur === 'add-color' ? 'none' : 'add-color'));
                          }}
                          title={
                            displayTool === 'highlighter'
                              ? 'Tùy chỉnh & thêm màu Highlight riêng'
                              : 'Tùy chỉnh & thêm màu Bút riêng'
                          }
                          className={`flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-400/80 text-slate-600 transition hover:border-[#6b1420] hover:bg-white hover:text-[#6b1420] ${
                            toolSubPopover === 'add-color'
                              ? 'border-[#6b1420] bg-white text-[#6b1420]'
                              : ''
                          }`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => togglePopover('pen-advanced')}
                        title="Tùy chỉnh nâng cao (lực nhấn, làm mượt, nắn hình)"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-[#efeae5] hover:text-slate-800"
                      >
                        <SlidersHorizontal size={14} />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Add / Customize Independent Color Popover (Pen vs Highlighter) */}
      {(() => {
        const colorOpen =
          openPopover === 'add-color' ||
          ((usesPenStyle || activeTool === 'highlighter') &&
            toolSubPopover === 'add-color');
        const isHl = activeTool === 'highlighter';
        const currentPalette = isHl ? highlighterSlots : penSlots;
        const quickSuggestions = isHl
          ? ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#fb923c', '#c084fc', '#2dd4bf']
          : ['#c084fc', '#f472b6', '#fb923c', '#0ea5e9', '#14b8a6', '#881337', '#eab308'];
        const applyColor = (c: string) => {
          if (isHl) addHighlighterColor(c);
          else addPenColor(c);
        };
        const removeColor = (id: number) => {
          if (isHl) removeHighlighterColor(id);
          else removePenColor(id);
        };
        return (
          <AnimatedSlidePopover
            open={colorOpen}
            edge={openPopover === 'add-color' ? 'top' : subBarEdge}
            wrapperStyle={
              colorPopoverAnchor
                ? { left: `${colorPopoverAnchor.left}px`, top: `${colorPopoverAnchor.top}px` }
                : { top: '140px' }
            }
            wrapperClassName={`fixed z-40 ${!colorPopoverAnchor ? 'left-1/2 -translate-x-1/2' : ''}`}
          >
            <div
              className={`w-64 rounded-2xl border p-3.5 shadow-xl ${dropdownStyle}`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold">
                  {isHl ? 'Tùy chỉnh màu Highlight' : 'Tùy chỉnh màu Bút'}
                </span>
                <span className="text-[10px] opacity-65">Độc lập · Tự lưu</span>
              </div>

              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {quickSuggestions.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      applyColor(preset);
                      if (openPopover === 'add-color') setOpenPopover('none');
                      else setToolSubPopover('none');
                    }}
                    title={`Thêm & dùng màu ${preset}`}
                    className="h-6 w-6 rounded-full border border-black/15 transition hover:scale-110"
                    style={{ backgroundColor: preset }}
                  />
                ))}
              </div>

              <div className="mb-2.5 flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(draftCustomColor) ? draftCustomColor : '#c084fc'}
                  onChange={(e) => setDraftCustomColor(e.target.value)}
                  className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-current/20 bg-transparent p-0.5"
                />
                <input
                  type="text"
                  value={draftCustomColor}
                  onChange={(e) => setDraftCustomColor(e.target.value)}
                  placeholder="#c084fc"
                  className="h-8 w-full rounded-lg border border-current/20 bg-current/5 px-2 text-xs font-mono outline-none focus:border-[#881337]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const valid = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(draftCustomColor.trim())
                      ? draftCustomColor.trim()
                      : '#c084fc';
                    applyColor(valid);
                    if (openPopover === 'add-color') setOpenPopover('none');
                    else setToolSubPopover('none');
                  }}
                  className="h-8 shrink-0 rounded-lg bg-[#6b1420] px-3 text-xs font-semibold text-white hover:bg-[#881337]"
                >
                  Thêm
                </button>
              </div>

              {currentPalette.length > 1 && (
                <div className="border-t border-current/10 pt-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
                      {isHl ? 'Bảng màu Highlight' : 'Bảng màu Bút'} ({currentPalette.length})
                    </span>
                    {isHl && currentPalette.length > 5 && (
                      <button
                        type="button"
                        onClick={resetHighlighterColors}
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#881337] hover:bg-[#881337]/10"
                      >
                        Mặc định
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {currentPalette.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center gap-1 rounded-full border border-current/15 bg-current/5 py-0.5 pr-1.5 pl-1 text-[10px]"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: slot.color }}
                        />
                        <button
                          type="button"
                          onClick={() => removeColor(slot.id)}
                          title={`Xóa màu ${slot.color}`}
                          className="ml-0.5 text-[11px] font-bold opacity-65 hover:text-rose-500 hover:opacity-100"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </AnimatedSlidePopover>
        );
      })()}

      {/* Quick Pen Size Adjuster Popover (opened on 2nd click of active size preset) */}
      <AnimatedSlidePopover
        open={
          openPopover === 'quick-size' ||
          (usesPenStyle && toolSubPopover === 'quick-size')
        }
        edge={openPopover === 'quick-size' ? 'top' : subBarEdge}
        wrapperStyle={
          sizePopoverAnchor
            ? { left: `${sizePopoverAnchor.left}px`, top: `${sizePopoverAnchor.top}px` }
            : { top: '140px' }
        }
        wrapperClassName={`fixed z-40 ${!sizePopoverAnchor ? 'left-1/2 -translate-x-1/2' : ''}`}
      >
        <div
          className={`w-64 rounded-2xl border p-3.5 shadow-xl ${dropdownStyle}`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold">
              Cỡ nét nhanh #{activeQuickSizeIndex + 1}
            </span>
            <span className="rounded-full bg-[#6b1420] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
              {quickPenSizes[activeQuickSizeIndex].toFixed(1)}px
            </span>
          </div>

          <div className="mb-3 flex h-10 items-center justify-center rounded-xl border border-current/10 bg-current/5">
            <div
              className="rounded-full transition-all"
              style={{
                width: `${Math.min(28, Math.max(4, quickPenSizes[activeQuickSizeIndex] * 1.8))}px`,
                height: `${Math.min(28, Math.max(4, quickPenSizes[activeQuickSizeIndex] * 1.8))}px`,
                backgroundColor: activeSlot?.color ?? '#0f172a',
              }}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateQuickPenSize(
                  activeQuickSizeIndex,
                  quickPenSizes[activeQuickSizeIndex] - 0.5
                )
              }
              title="Giảm 0.5px"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/15 text-sm font-bold hover:bg-current/10"
            >
              −
            </button>
            <input
              type="range"
              min={0.5}
              max={18}
              step={0.5}
              value={quickPenSizes[activeQuickSizeIndex]}
              onChange={(e) =>
                updateQuickPenSize(activeQuickSizeIndex, Number(e.target.value))
              }
              className="w-full accent-[#881337]"
            />
            <button
              type="button"
              onClick={() =>
                updateQuickPenSize(
                  activeQuickSizeIndex,
                  quickPenSizes[activeQuickSizeIndex] + 0.5
                )
              }
              title="Tăng 0.5px"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/15 text-sm font-bold hover:bg-current/10"
            >
              +
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="opacity-65">Tự động lưu cho lần sau</span>
            <button
              type="button"
              onClick={() => {
                const defaults: [number, number, number] = [2, 3.5, 6];
                setQuickPenSizes(defaults, activeQuickSizeIndex);
                selectQuickPenSize(activeQuickSizeIndex);
              }}
              className="font-semibold text-rose-400 hover:underline"
            >
              Mặc định
            </button>
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Laser Mode & Color Popover */}
      <AnimatedSlidePopover
        open={openPopover === 'laser'}
        edge="top"
        wrapperClassName="fixed top-[90px] left-1/2 -translate-x-1/2 z-40"
      >
        <div
          className={`w-72 rounded-2xl border p-2.5 shadow-xl ${dropdownStyle}`}
        >
          <div className="space-y-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setLaserMode('keep');
                setOpenPopover('none');
              }}
              className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                laserMode === 'keep'
                  ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-400/40'
                  : 'hover:bg-current/10 opacity-85'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none">
                <path
                  d="M4 17 C7 10, 10 10, 12 13 C14 16, 16 12, 18 7"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <circle cx="18" cy="7" r="2.7" fill="currentColor" />
              </svg>
              <span>Giữ nét tới khi đổi công cụ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLaserMode('fade');
                setOpenPopover('none');
              }}
              className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                laserMode === 'fade'
                  ? 'bg-rose-500/15 text-rose-500 ring-1 ring-rose-400/40'
                  : 'hover:bg-current/10 opacity-85'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none">
                <path
                  d="M4 17 C6 13, 8 11, 10 12"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeDasharray="1.5 2.5"
                />
                <path
                  d="M11 12.5 C13 14, 15.5 12, 18 7"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <circle cx="18" cy="7" r="2.7" fill="currentColor" />
              </svg>
              <span>Mờ dần sau khi viết</span>
            </button>
          </div>

          <div className="my-2 h-px bg-current/10" />

          <div className="px-1">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-60">
              Màu bút Laser
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {LASER_COLOR_OPTIONS.map((opt) => {
                const isActive = laserColor.toLowerCase() === opt.color.toLowerCase();
                return (
                  <button
                    key={opt.color}
                    type="button"
                    title={opt.label}
                    onClick={() => {
                      setLaserColor(opt.color);
                      setActiveTool('laser');
                    }}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      isActive ? 'scale-110 border-white ring-2 ring-[#9f1239]' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: opt.color }}
                  />
                );
              })}
              <label
                title="Chọn màu Laser tùy ý"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-current/25 text-[11px] font-bold hover:bg-current/10"
              >
                +
                <input
                  type="color"
                  value={laserColor}
                  onChange={(e) => {
                    setLaserColor(e.target.value);
                    setActiveTool('laser');
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Selection Mode Popover */}
      <AnimatedSlidePopover
        open={openPopover === 'select'}
        edge="top"
        wrapperClassName="fixed top-[90px] left-1/2 -translate-x-1/2 z-40"
      >
        <div
          className={`w-64 rounded-2xl border p-2.5 shadow-xl ${dropdownStyle}`}
        >
          <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider opacity-60">
            Kiểu chọn đối tượng
          </div>
          <div className="space-y-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setSelectMode('rect');
                setOpenPopover('none');
              }}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                selectMode === 'rect'
                  ? 'bg-[#881337]/20 text-rose-400 ring-1 ring-[#9f1239]/50'
                  : 'hover:bg-current/10'
              }`}
            >
              <BoxSelect size={18} />
              <div className="text-left">
                <div>Quét hình chữ nhật</div>
                <div className="text-[10px] opacity-65">Kéo khung vuông chọn nhanh</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectMode('lasso');
                setOpenPopover('none');
              }}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition ${
                selectMode === 'lasso'
                  ? 'bg-[#881337]/20 text-rose-400 ring-1 ring-[#9f1239]/50'
                  : 'hover:bg-current/10'
              }`}
            >
              <Lasso size={18} />
              <div className="text-left">
                <div>Khoanh tự do (Lasso)</div>
                <div className="text-[10px] opacity-65">Vẽ vòng tùy ý quanh vùng chọn</div>
              </div>
            </button>
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Screenshot Mode Popover (Full Screen vs Region) */}
      <AnimatedSlidePopover
        open={openPopover === 'capture-menu'}
        edge="top"
        wrapperStyle={capturePopoverLeft !== null ? { left: `${capturePopoverLeft}px` } : undefined}
        wrapperClassName={`fixed top-[90px] z-40 ${
          capturePopoverLeft === null ? 'left-1/2 -translate-x-1/2' : ''
        }`}
      >
        <div
          className={`w-64 rounded-2xl border p-2.5 shadow-xl ${dropdownStyle}`}
        >
          <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider opacity-60">
            <ScreenshotFrameIcon size={13} />
            <span>Chụp màn hình hiện tại</span>
          </div>
          <div className="space-y-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setOpenPopover('none');
                onCaptureScreen?.();
              }}
              className="flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition hover:bg-[#881337]/15"
            >
              <Maximize2 size={17} className="shrink-0 text-rose-500" />
              <div className="text-left">
                <div className="font-semibold">Chụp toàn bộ</div>
                <div className="text-[10px] opacity-65">Chụp toàn màn hình bảng siêu nét</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover('none');
                if (onStartRegionCapture) {
                  onStartRegionCapture();
                } else {
                  setCaptureModalOpen(true);
                }
              }}
              className="flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-3 font-medium transition hover:bg-emerald-500/15"
            >
              <Crop size={17} className="shrink-0 text-emerald-500" />
              <div className="text-left">
                <div className="font-semibold">Chụp 1 vùng</div>
                <div className="text-[10px] opacity-65">Kéo khung chọn phần cần chụp</div>
              </div>
            </button>
          </div>
        </div>
      </AnimatedSlidePopover>

      {/* Add A4 Page Popover (Before / After + Paper Template Selector) */}
      <AnimatedSlidePopover
        open={openPopover === 'add-page'}
        edge="top"
        wrapperStyle={addPagePopoverLeft !== null ? { left: `${addPagePopoverLeft}px` } : undefined}
        wrapperClassName={`fixed top-[90px] z-40 ${
          addPagePopoverLeft === null ? 'left-1/2 -translate-x-1/2' : ''
        }`}
      >
        {(() => {
          const curPageBg = resolvePageBackground(background, activePageIndex);
          const curGridLabel =
            curPageBg.gridType === 'none'
              ? 'Trống'
              : curPageBg.gridType === 'ruled'
                ? 'Kẻ ngang'
                : curPageBg.gridType === 'square'
                  ? 'Ô ly'
                  : 'Chấm bi';
          const curPresetInfo = BACKGROUND_PRESETS[curPageBg.preset];
          const isUsingCurrentPage = newPagePreset === null && newPageGrid === null;

          const triggerInsert = (position: 'before' | 'after') => {
            if (!onInsertPage) return;
            const paperStyle: PagePaperOverride | null = isUsingCurrentPage
              ? null
              : {
                  preset: newPagePreset ?? curPageBg.preset,
                  color:
                    newPagePreset !== null
                      ? BACKGROUND_PRESETS[newPagePreset].color
                      : curPageBg.color,
                  gridType: newPageGrid ?? curPageBg.gridType,
                };
            onInsertPage({ position, paperStyle });
            setNewPagePreset(null);
            setNewPageGrid(null);
            setOpenPopover('none');
          };

          return (
            <div className={`w-76 rounded-2xl border p-3 shadow-xl ${dropdownStyle}`}>
              <div className="mb-2 flex items-center justify-between px-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                  Thêm trang (Trang #{activePageIndex + 1})
                </span>
              </div>

              {/* Default option: Same as current page */}
              <button
                type="button"
                onClick={() => {
                  setNewPagePreset(null);
                  setNewPageGrid(null);
                }}
                className={`mb-2.5 flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                  isUsingCurrentPage
                    ? 'border-[#881337] bg-[#881337]/15 font-semibold text-[#5b121b] dark:text-rose-300'
                    : 'border-current/15 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-current/25"
                    style={{ backgroundColor: curPageBg.color }}
                  />
                  <span className="truncate">
                    Giống trang hiện tại ({curPresetInfo?.label} · {curGridLabel})
                  </span>
                </div>
                {isUsingCurrentPage && <Check size={14} className="shrink-0" />}
              </button>

              {/* Paper Color */}
              <div className="mb-2.5">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-60">
                  Màu giấy (tùy chọn)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(BACKGROUND_PRESETS) as BackgroundPresetId[]).map((id) => {
                    const p = BACKGROUND_PRESETS[id];
                    const selected = newPagePreset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setNewPagePreset(selected ? null : id)}
                        title={p.label}
                        className={`flex flex-col items-center gap-1 rounded-xl border px-1.5 py-1.5 text-[10px] font-medium transition ${
                          selected
                            ? 'border-[#881337] bg-[#881337]/15 ring-1 ring-[#881337]/40'
                            : 'border-current/15 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-current/25"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="w-full truncate text-center">
                          {p.label.replace('Bảng ', '').replace('Giấy ', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Grid */}
              <div className="mb-3">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-60">
                  Mẫu kẻ giấy (tùy chọn)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'Trống' },
                      { id: 'ruled', label: 'Kẻ ngang' },
                      { id: 'square', label: 'Ô ly' },
                      { id: 'dot', label: 'Chấm bi' },
                    ] as { id: GridType; label: string }[]
                  ).map((g) => {
                    const selected = newPageGrid === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setNewPageGrid(selected ? null : g.id)}
                        className={`h-8 rounded-lg border px-1 text-[11px] font-medium transition ${
                          selected
                            ? 'border-[#881337] bg-[#881337]/15 ring-1 ring-[#881337]/40'
                            : 'border-current/15 opacity-80 hover:opacity-100'
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Position Actions */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => triggerInsert('before')}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-current/20 bg-current/5 px-2.5 text-xs font-semibold transition hover:bg-[#881337] hover:text-white"
                >
                  <ArrowUp size={14} />
                  <span>Phía trước</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerInsert('after')}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#650f12] px-2.5 text-xs font-semibold text-white transition hover:bg-[#7d1418]"
                >
                  <ArrowDown size={14} />
                  <span>Phía sau</span>
                </button>
              </div>
            </div>
          );
        })()}
      </AnimatedSlidePopover>
    </>
  );
};

const LaserSparkleIcon: React.FC<{ size?: number; dotColor?: string }> = ({
  size = 20,
  dotColor = '#dc2626',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Slanted handheld laser presenter body */}
    <g transform="translate(7.5 16.5) rotate(-45)">
      <rect
        x="-5.8"
        y="-3.1"
        width="11.6"
        height="6.2"
        rx="3.1"
        fill="#78716c"
        stroke="#1e293b"
        strokeWidth="1.6"
      />
      <circle
        cx="-2.3"
        cy="0"
        r="1.75"
        fill="#f8fafc"
        stroke="#1e293b"
        strokeWidth="1.3"
      />
    </g>
    {/* Red laser dot + 8 radiating rays */}
    <circle cx="17" cy="7" r="1.8" fill={dotColor} />
    <path
      d="M17 3.9V2.4M17 10.1V11.6M13.9 7H12.4M20.1 7H21.6M19.2 4.8L20.3 3.7M14.8 4.8L13.7 3.7M19.2 9.2L20.3 10.3M14.8 9.2L13.7 10.3"
      stroke={dotColor}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const TextBoxToolIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Framed text box with 4 corner handles + crisp T */}
    <path
      d="M7 4.5H17M19.5 7V17M17 19.5H7M4.5 17V7"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <rect x="2.5" y="2.5" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="17.5" y="2.5" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="2.5" y="17.5" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="17.5" y="17.5" width="4" height="4" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <path
      d="M8.5 9.2H15.5M12 9.2V16.2"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
  </svg>
);

const CalloutFrameToolIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Callout frame outline with floating title badge on top border */}
    <rect
      x="3"
      y="6.5"
      width="18"
      height="14"
      rx="3"
      stroke="currentColor"
      strokeWidth="1.75"
    />
    <rect x="6" y="4" width="8.5" height="4.5" rx="1.5" fill="currentColor" />
    <path
      d="M7 12.5H16.5M7 16H13"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const PdfFileToolIcon: React.FC<{ size?: number }> = ({ size = 17 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Dog-eared document outline */}
    <path
      d="M14.5 2.5H7C5.895 2.5 5 3.395 5 4.5V19.5C5 20.605 5.895 21.5 7 21.5H17C18.105 21.5 19 20.605 19 19.5V7L14.5 2.5Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 2.5V7H19"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Crisp red PDF badge with bold white PDF label */}
    <rect x="2" y="10.8" width="20" height="8.4" rx="2.2" fill="#dc2626" />
    <text
      x="12"
      y="15.1"
      textAnchor="middle"
      dominantBaseline="central"
      fill="#ffffff"
      fontSize="6.9"
      fontWeight="800"
      fontFamily="system-ui, -apple-system, sans-serif"
      letterSpacing="0.35"
    >
      PDF
    </text>
  </svg>
);

const ExQuestionToolIcon: React.FC<{ size?: number }> = ({ size = 17 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Dog-eared document outline */}
    <path
      d="M14.5 2.5H7C5.895 2.5 5 3.395 5 4.5V19.5C5 20.605 5.895 21.5 7 21.5H17C18.105 21.5 19 20.605 19 19.5V7L14.5 2.5Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 2.5V7H19"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Crisp crimson EX badge for \begin{ex} question insert */}
    <rect x="2.5" y="10.6" width="19" height="8.8" rx="2.2" fill="#650f12" />
    <text
      x="12"
      y="15.1"
      textAnchor="middle"
      dominantBaseline="central"
      fill="#ffffff"
      fontSize="7.6"
      fontWeight="800"
      fontFamily="system-ui, -apple-system, sans-serif"
      letterSpacing="0.45"
    >
      EX
    </text>
  </svg>
);

const ExamPackToolIcon: React.FC<{ size?: number }> = ({ size = 17 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Back stacked sheet */}
    <path
      d="M7.5 2.5H15.5L19 6V16.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.55"
    />
    {/* Front sheet */}
    <path
      d="M13 4.5H6C4.895 4.5 4 5.395 4 6.5V19.5C4 20.605 4.895 21.5 6 21.5H15.5C16.605 21.5 17.5 20.605 17.5 19.5V9L13 4.5Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M13 4.5V9H17.5"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Crisp teal/crimson ĐỀ badge */}
    <rect x="2" y="11" width="18" height="8.5" rx="2.2" fill="#0f766e" />
    <text
      x="11"
      y="15.3"
      textAnchor="middle"
      dominantBaseline="central"
      fill="#ffffff"
      fontSize="7.4"
      fontWeight="800"
      fontFamily="system-ui, -apple-system, sans-serif"
      letterSpacing="0.4"
    >
      ĐỀ
    </text>
  </svg>
);
