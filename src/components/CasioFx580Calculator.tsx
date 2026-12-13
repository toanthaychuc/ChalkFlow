import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCw, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  VIRTUAL_CALCULATORS,
  getVirtualCalculator,
  type VirtualCalculatorId,
} from '../types/tools';
import { getSlideMotionStyle, useSlidePresence, useTargetFps } from './AnimatedSlidePopover';

export const CASIO_VIRTUAL_URL = 'https://bitex-calculator-beta.netlify.app/';
const CALCULATOR_WIDTHS_STORAGE_KEY = 'chalkflow.calculatorWidths.v1';

function loadSavedCalculatorSidebarWidth(id: VirtualCalculatorId): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CALCULATOR_WIDTHS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed?.[id];
    return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : null;
  } catch {
    return null;
  }
}

function saveCalculatorSidebarWidth(id: VirtualCalculatorId, width: number | null): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CALCULATOR_WIDTHS_STORAGE_KEY);
    const parsed = (raw ? JSON.parse(raw) : {}) as Record<string, number>;
    if (width === null) {
      delete parsed[id];
    } else {
      parsed[id] = Math.round(width);
    }
    window.localStorage.setItem(CALCULATOR_WIDTHS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

let activeCalculatorPopup: Window | null = null;

export function isElectronRuntime(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /\bElectron\//i.test(navigator.userAgent);
}

export function computeFittedCalculatorSidebarWidth(
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280,
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800,
  iframeSupported = true
): number {
  const iframeH = Math.max(360, viewportHeight - 84 - 44);
  // Match fx-580VN X chassis aspect ratio (375 / 760) + small horizontal stage padding (14px)
  const idealW = Math.round((iframeH - 12) * (375 / 760)) + 14;
  // Standard desktop browsers enforce a wider minimum outer width on popup windows (~360-376px)
  const minW = !iframeSupported && !isElectronRuntime() ? 376 : 300;
  const maxW = Math.max(minW, Math.round(viewportWidth * 0.45));
  return Math.max(minW, Math.min(432, maxW, idealW));
}

export function closeCalculatorPopupWindow(): void {
  if (activeCalculatorPopup && !activeCalculatorPopup.closed) {
    try {
      activeCalculatorPopup.close();
    } catch {
      // Ignore cross-origin close errors
    }
  }
  activeCalculatorPopup = null;
}

export function openCalculatorPopupWindow(url: string, sidebarWidthPx?: number): Window | null {
  if (typeof window === 'undefined') return null;
  const slotW = Math.max(
    300,
    Math.round(
      sidebarWidthPx ??
        computeFittedCalculatorSidebarWidth(window.innerWidth, window.innerHeight, false)
    )
  );
  // Position inside the right sidebar slot right below the 36px tabs + 48px toolbar + 44px calculator header
  const headerTopOffset = 128;
  const slotH = Math.max(380, window.innerHeight - headerTopOffset);
  const inElectron = isElectronRuntime();

  const borderX = Math.max(0, Math.round((window.outerWidth - window.innerWidth) / 2));
  const chromeTop = Math.max(0, window.outerHeight - window.innerHeight - borderX);
  const slotScreenLeft = window.screenX + borderX + (window.innerWidth - slotW);
  const slotScreenTop = window.screenY + chromeTop + headerTopOffset;

  // In Chrome desktop, popup width/height are inner dimensions; compensate for Chrome frame & URL bar
  const popupLeft = Math.round(inElectron ? slotScreenLeft : slotScreenLeft - 8);
  const popupTop = Math.round(slotScreenTop);
  const popupW = Math.round(inElectron ? slotW : Math.max(300, slotW - 16));
  const popupH = Math.round(inElectron ? slotH : Math.max(340, slotH - 76));

  closeCalculatorPopupWindow();
  const win = window.open(
    url,
    'chalkflow_virtual_calculator',
    `popup=yes,left=${popupLeft},top=${popupTop},width=${popupW},height=${popupH},resizable=yes,scrollbars=yes`
  );
  activeCalculatorPopup = win;
  return win;
}

interface CasioFx580CalculatorProps {
  open: boolean;
  onClose: () => void;
  onWidthChange?: (widthPx: number) => void;
}

export const CasioFx580Calculator: React.FC<CasioFx580CalculatorProps> = ({
  open,
  onClose,
  onWidthChange,
}) => {
  const { mounted, visible: slideVisible } = useSlidePresence(open);
  if (!mounted) return null;
  return (
    <CasioFx580CalculatorPanel
      open={open}
      slideVisible={slideVisible}
      onClose={onClose}
      onWidthChange={onWidthChange}
    />
  );
};

const CasioFx580CalculatorPanel: React.FC<
  CasioFx580CalculatorProps & { slideVisible: boolean }
> = ({ open, slideVisible, onClose, onWidthChange }) => {
  const targetFps = useTargetFps();
  const { activeCalculatorId, setActiveCalculatorId } = useAppStore();
  const activeCalculator = getVirtualCalculator(activeCalculatorId);

  const [autoWidth, setAutoWidth] = useState<number>(() =>
    computeFittedCalculatorSidebarWidth(
      typeof window !== 'undefined' ? window.innerWidth : 1280,
      typeof window !== 'undefined' ? window.innerHeight : 800,
      activeCalculator.iframeSupported
    )
  );
  const [customWidth, setCustomWidth] = useState<number | null>(() =>
    loadSavedCalculatorSidebarWidth(activeCalculator.id)
  );
  const [resizing, setResizing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  const resizeDragRef = useRef<{ startX: number; origW: number } | null>(null);

  useEffect(() => {
    setCustomWidth(loadSavedCalculatorSidebarWidth(activeCalculator.id));
  }, [activeCalculator.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      setAutoWidth(
        computeFittedCalculatorSidebarWidth(
          window.innerWidth,
          window.innerHeight,
          activeCalculator.iframeSupported
        )
      );
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activeCalculator.iframeSupported]);

  useEffect(() => {
    if (!open || activeCalculator.iframeSupported) {
      closeCalculatorPopupWindow();
    }
  }, [open, activeCalculator.iframeSupported]);

  useEffect(() => () => closeCalculatorPopupWindow(), []);

  useEffect(() => {
    if (!open) return;
    setLoading(activeCalculator.iframeSupported);
  }, [open, activeCalculator.id, activeCalculator.iframeSupported]);

  const maxAllowedWidth =
    typeof window !== 'undefined' ? Math.max(300, Math.round(window.innerWidth * 0.52)) : 520;
  const minAllowedWidth = !activeCalculator.iframeSupported && !isElectronRuntime() ? 376 : 296;
  const panelWidthPx = Math.max(minAllowedWidth, Math.min(maxAllowedWidth, customWidth ?? autoWidth));

  useEffect(() => {
    onWidthChange?.(panelWidthPx);
  }, [panelWidthPx, onWidthChange]);

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    resizeDragRef.current = { startX: e.clientX, origW: panelWidthPx };
    setResizing(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeDragRef.current;
    if (!drag) return;
    e.stopPropagation();
    const dx = drag.startX - e.clientX;
    const nextW = Math.max(minAllowedWidth, Math.min(maxAllowedWidth, Math.round(drag.origW + dx)));
    setCustomWidth(nextW);
    saveCalculatorSidebarWidth(activeCalculator.id, nextW);
  };

  const handleResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeDragRef.current) return;
    resizeDragRef.current = null;
    setResizing(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  return (
    <aside
      data-chalkflow-ui="true"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{
        ...getSlideMotionStyle('right', slideVisible, targetFps),
        width: `${panelWidthPx}px`,
      }}
      className="fixed right-0 top-[84px] bottom-0 z-30 flex max-w-[52vw] flex-col border-l border-white/15 bg-[#1b1c20] shadow-2xl"
    >
      {/* Drag-to-resize left edge handle (double-click to reset auto-fitted width) */}
      <div
        onPointerDown={handleResizeStart}
        onPointerMove={handleResizeMove}
        onPointerUp={handleResizeEnd}
        onPointerCancel={handleResizeEnd}
        onDoubleClick={() => {
          setCustomWidth(null);
          saveCalculatorSidebarWidth(activeCalculator.id, null);
        }}
        title="Kéo để chỉnh độ rộng cột máy tính · Nhấp đúp để tự vừa khung máy"
        className="group absolute -left-1.5 top-0 bottom-0 z-40 flex w-3 cursor-ew-resize items-center justify-center"
      >
        <div className="h-12 w-1 rounded-full bg-white/30 opacity-0 transition group-hover:opacity-100" />
      </div>

      {/* Fixed Sidebar Header */}
      <div className="flex h-11 shrink-0 select-none items-center justify-between gap-2 border-b border-white/10 bg-[#141518] px-3 text-xs text-neutral-200">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 font-semibold tracking-tight">
          <select
            aria-label="Chọn dòng máy tính"
            value={activeCalculator.id}
            onChange={(e) => {
              const nextId = e.target.value as VirtualCalculatorId;
              const nextCalc = getVirtualCalculator(nextId);
              setActiveCalculatorId(nextId);
              if (!nextCalc.iframeSupported) {
                const nextWidth =
                  customWidth ??
                  computeFittedCalculatorSidebarWidth(
                    window.innerWidth,
                    window.innerHeight,
                    nextCalc.iframeSupported
                  );
                openCalculatorPopupWindow(nextCalc.url, nextWidth);
              }
            }}
            className="min-w-0 max-w-full flex-1 truncate rounded-lg border border-white/10 bg-[#1f2127] px-2 py-1 text-xs font-semibold text-neutral-100 outline-none hover:bg-white/10 focus:border-rose-400"
          >
            {VIRTUAL_CALCULATORS.map((calc) => (
              <option key={calc.id} value={calc.id} className="bg-[#1b1c20] text-neutral-100">
                {calc.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {activeCalculator.iframeSupported && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              title="Tải lại máy tính"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10"
            >
              <RotateCw size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => openCalculatorPopupWindow(activeCalculator.url, panelWidthPx)}
            title="Mở vừa khung bên phải / đưa lên trên"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10"
          >
            <ExternalLink size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              closeCalculatorPopupWindow();
              onClose();
            }}
            title="Đóng thanh máy tính"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-rose-500/20 hover:text-rose-300"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Embedded Virtual Calculator or Popup Launcher */}
      <div className="relative min-h-0 flex-1 bg-neutral-950">
        {activeCalculator.iframeSupported ? (
          <>
            {loading && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#141518] text-xs text-neutral-300">
                <RotateCw size={18} className="animate-spin text-rose-400" />
                <span>Đang tải {activeCalculator.name}...</span>
              </div>
            )}
            <iframe
              key={`${activeCalculator.id}-${reloadNonce}`}
              src={activeCalculator.url}
              title={activeCalculator.name}
              onLoad={() => setLoading(false)}
              className="h-full w-full border-0 bg-white"
              allow="clipboard-read; clipboard-write"
            />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-5 text-center text-neutral-200">
            <div className="space-y-1.5">
              <div className="text-sm font-bold text-white">{activeCalculator.name}</div>
              <p className="text-xs leading-relaxed text-neutral-400">
                Cửa sổ <span className="text-neutral-200">{activeCalculator.name}</span> đã được căn vừa với khung bên phải.{' '}
                {isElectronRuntime()
                  ? 'Cửa sổ luôn được ghim nổi trên cùng khi bạn viết.'
                  : 'Khi viết trên Chrome, cửa sổ pop-up sẽ bị hạ xuống dưới bảng do giới hạn của trình duyệt (bản app Windows .exe sẽ tự ghim luôn nổi trên đầu).'}
              </p>
            </div>
            <div className="flex w-full max-w-[260px] flex-col gap-2">
              <button
                type="button"
                onClick={() => openCalculatorPopupWindow(activeCalculator.url, panelWidthPx)}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#650f12] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#7d1418]"
              >
                <ExternalLink size={14} />
                <span>Hiện lại {activeCalculator.name} vừa khung</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCalculatorId('casio-580')}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/10"
              >
                Dùng Casio fx-580VN X ngay tại thanh này
              </button>
            </div>
          </div>
        )}

        {resizing && <div className="absolute inset-0 z-20 cursor-ew-resize" />}
      </div>
    </aside>
  );
};
