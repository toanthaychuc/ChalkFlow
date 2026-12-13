import React, { useLayoutEffect, useRef, useState } from 'react';
import { FileText, Home, Plus, X } from 'lucide-react';
import { getFpsTimingFunction } from '../core/utils/fpsMotion';
import { useAppStore } from '../store/useAppStore';

interface NotebookTabsBarProps {
  onSelectBoardTab: (boardId: string) => void;
  onCloseBoardTab: (boardId: string) => void;
  onRenameBoardTab: (boardId: string, newTitle: string) => void;
  onOpenLibrary: () => void;
}

export const NotebookTabsBar: React.FC<NotebookTabsBarProps> = ({
  onSelectBoardTab,
  onCloseBoardTab,
  onRenameBoardTab,
  onOpenLibrary,
}) => {
  const { openBoards, boardId, targetFps } = useAppStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const tabsStripRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const hasMeasuredRef = useRef(false);

  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
    animate: boolean;
  }>({ left: 0, width: 0, visible: false, animate: false });

  useLayoutEffect(() => {
    const measure = () => {
      const strip = tabsStripRef.current;
      const activeEl = boardId ? tabRefs.current.get(boardId) : undefined;
      if (!strip || !activeEl || !strip.contains(activeEl)) {
        hasMeasuredRef.current = false;
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const left = activeEl.offsetLeft;
      const width = activeEl.offsetWidth;
      const shouldAnimate = hasMeasuredRef.current;
      hasMeasuredRef.current = true;
      setIndicator({ left, width, visible: width > 0, animate: shouldAnimate });
      if (shouldAnimate && typeof activeEl.scrollIntoView === 'function') {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    };

    measure();
    const strip = tabsStripRef.current;
    if (!strip || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(strip);
    const activeEl = boardId ? tabRefs.current.get(boardId) : undefined;
    if (activeEl) ro.observe(activeEl);
    return () => ro.disconnect();
  }, [boardId, openBoards, editingId]);

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameBoardTab(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <nav
      data-chalkflow-ui="true"
      aria-label="Thanh tab sổ tay đang mở"
      onPointerDown={(e) => e.stopPropagation()}
      className="relative z-40 flex h-9 w-full shrink-0 items-end gap-1 bg-[#ece6df] px-2 pt-1.5 text-xs text-slate-700 select-none"
    >
      <button
        type="button"
        onClick={onOpenLibrary}
        title="Về thư viện sổ tay"
        aria-label="Về thư viện sổ tay"
        className="mb-0.5 flex h-7 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 transition hover:bg-[#fcfbfa]/70 hover:text-[#5b121b] active:scale-95"
      >
        <Home size={16} />
      </button>

      <div
        ref={tabsStripRef}
        onWheel={(e) => {
          if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth && e.deltaY !== 0) {
            e.currentTarget.scrollLeft += e.deltaY;
          }
        }}
        className="cf-no-scrollbar relative flex min-w-0 flex-1 touch-pan-x items-end gap-1 overflow-x-auto overflow-y-hidden pl-2.5 pr-2"
      >
        {/* Smooth sliding Chrome-style curved active tab backdrop matching toolbar color */}
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            width: `${indicator.width}px`,
            opacity: indicator.visible ? 1 : 0,
            transitionProperty: indicator.animate ? 'transform, width, opacity' : 'opacity',
            transitionDuration: '220ms',
            transitionTimingFunction: getFpsTimingFunction(220, 'standard', targetFps),
          }}
          className="pointer-events-none absolute bottom-0 left-0 z-0 h-[30px] rounded-t-[11px] bg-[#fcfbfa]"
        >
          <svg
            viewBox="0 0 10 10"
            className="absolute bottom-0 -left-[10px] h-[10px] w-[10px]"
            fill="none"
          >
            <path d="M10 0 A10 10 0 0 1 0 10 L10 10 Z" fill="#fcfbfa" />
          </svg>
          <svg
            viewBox="0 0 10 10"
            className="absolute bottom-0 -right-[10px] h-[10px] w-[10px]"
            fill="none"
          >
            <path d="M0 0 A10 10 0 0 0 10 10 L0 10 Z" fill="#fcfbfa" />
          </svg>
        </div>

        {openBoards.map((tab) => {
          const isActive = tab.id === boardId;
          const isEditing = editingId === tab.id;

          return (
            <div
              key={tab.id}
              ref={(el) => {
                if (el) tabRefs.current.set(tab.id, el);
                else tabRefs.current.delete(tab.id);
              }}
              onClick={() => {
                if (!isEditing) onSelectBoardTab(tab.id);
              }}
              onDoubleClick={() => {
                setEditingId(tab.id);
                setEditingTitle(tab.title);
              }}
              title={`${tab.title} • Bấm để chuyển • Nháy đúp để đổi tên`}
              className={`group relative z-10 flex h-[30px] shrink-0 cursor-pointer items-center gap-1.5 rounded-t-[11px] px-3 transition-colors duration-200 ${
                isActive
                  ? 'font-semibold text-[#5b121b]'
                  : 'text-slate-600 hover:bg-[#fcfbfa]/45 hover:text-slate-900'
              }`}
            >
              <FileText
                size={13}
                className={`shrink-0 transition-colors duration-200 ${
                  isActive ? 'text-[#881337]' : 'text-slate-400 group-hover:text-slate-600'
                }`}
              />

              {isEditing ? (
                <input
                  type="text"
                  autoFocus
                  value={editingTitle}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  onBlur={() => commitRename(tab.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(tab.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="w-28 rounded bg-white px-1.5 py-0.5 text-xs font-medium text-slate-900 ring-1 ring-[#5b121b]/40 focus:outline-none"
                />
              ) : (
                <span className="max-w-[170px] truncate">{tab.title}</span>
              )}

              {!isEditing && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseBoardTab(tab.id);
                  }}
                  title="Đóng thẻ sổ tay"
                  aria-label={`Đóng ${tab.title}`}
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all duration-150 hover:bg-rose-100 hover:text-rose-600 ${
                    isActive
                      ? 'text-slate-500 opacity-90'
                      : 'text-slate-400 opacity-60 group-hover:opacity-100'
                  }`}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenLibrary}
          title="Mở thêm hoặc tạo sổ tay mới"
          aria-label="Mở thêm hoặc tạo sổ tay mới"
          className="relative z-10 mb-1 ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-[#fcfbfa]/75 hover:text-[#5b121b] active:scale-95"
        >
          <Plus size={14} />
        </button>
      </div>
    </nav>
  );
};
