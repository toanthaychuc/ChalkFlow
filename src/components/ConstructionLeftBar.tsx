import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Magnet, SlidersHorizontal, X } from 'lucide-react';
import { getConstructionToolMeta } from '../tools/math-shapes/ConstructionEngine';
import { useAppStore } from '../store/useAppStore';
import type { ConstructionToolId } from '../types/tools';
import { getSlideMotionStyle, useSlidePresence, useTargetFps } from './AnimatedSlidePopover';
import { ConstructionMiniIcon } from './MathStampsPopover';

interface ToolGroupDef {
  id: string;
  label: string;
  tools: ConstructionToolId[];
}

const GEOGEBRA_GROUPS: ToolGroupDef[] = [
  {
    id: 'grp_select',
    label: 'Con trỏ',
    tools: ['move-point'],
  },
  {
    id: 'grp_point',
    label: 'Điểm & Giao điểm',
    tools: [
      'point',
      'point-on-object',
      'point-on-line',
      'midpoint',
      'projection',
      'intersection',
      'parallelogram-4th',
    ],
  },
  {
    id: 'grp_line',
    label: 'Đoạn & Đường thẳng',
    tools: ['segment-2pt', 'line-2pt', 'ray-2pt', 'vector-2pt'],
  },
  {
    id: 'grp_rel_line',
    label: 'Vuông góc · Song song · Phân giác',
    tools: ['perp-line', 'perp-segment', 'parallel-line', 'angle-bisector', 'angle-bisector-segment'],
  },
  {
    id: 'grp_polygon',
    label: 'Đa giác & Tam giác',
    tools: ['polygon-free', 'regular-polygon'],
  },
  {
    id: 'grp_circle',
    label: 'Đường tròn',
    tools: ['circle-center-pt', 'circumcircle'],
  },
  {
    id: 'grp_conic',
    label: 'Đường Conic',
    tools: ['ellipse', 'hyperbola', 'parabola'],
  },
  {
    id: 'grp_angle',
    label: 'Khai báo Góc',
    tools: [
      'angle-mark',
      'angle-double',
      'equal-angle-mark',
      'angle-double-tick',
      'right-angle-mark',
      'fixed-angle',
    ],
  },
  {
    id: 'grp_transform',
    label: 'Phép biến hình',
    tools: [
      'reflect-axis',
      'reflect-center',
      'reflect-circle',
      'rotate-pt',
      'translate-vec',
      'homothety-pt',
    ],
  },
  {
    id: 'grp_bezier',
    label: 'Vẽ bằng control',
    tools: ['bezier-control'],
  },
  {
    id: 'grp_text',
    label: 'Chèn chữ',
    tools: ['text-with-number'],
  },
];

interface ConstructionLeftBarProps {
  leftInset?: boolean;
  onTriggerImageUpload?: () => void;
}

export const ConstructionLeftBar: React.FC<ConstructionLeftBarProps> = ({
  leftInset = false,
  onTriggerImageUpload,
}) => {
  const {
    activeTool,
    constructionBarOpen,
    setConstructionBarOpen,
    activeConstructionTool,
    setActiveConstructionTool,
    shapeShowVertexDots,
    setShapeShowVertexDots,
    shapeGridSnap,
    setShapeGridSnap,
    shapeShowNewPointLabels,
    setShapeShowNewPointLabels,
    shapePromptPointLabel,
    setShapePromptPointLabel,
    shapeAutoHiddenDashed,
    setShapeAutoHiddenDashed,
    snapEnabled,
    setSnapEnabled,
  } = useAppStore();

  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(0);
  const [rememberedTools, setRememberedTools] = useState<Record<string, ConstructionToolId>>({});

  const dockRef = useRef<HTMLDivElement | null>(null);
  const targetFps = useTargetFps();
  const { mounted: barMounted, visible: barVisible } = useSlidePresence(constructionBarOpen, 200);
  const flyoutKeyRef = useRef<number>(1);
  const activeFlyoutKeyRef = useRef<number | null>(null);
  const [flyoutItems, setFlyoutItems] = useState<
    Array<{ key: number; groupId: string; top: number; visible: boolean }>
  >([]);

  const desiredFlyoutId = barVisible && openGroupId ? openGroupId : null;

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let pruneTimer: number | undefined;

    if (desiredFlyoutId === null) {
      activeFlyoutKeyRef.current = null;
      setFlyoutItems((prev) =>
        prev.length === 0 ? prev : prev.map((f) => ({ ...f, visible: false }))
      );
      pruneTimer = window.setTimeout(() => {
        setFlyoutItems((prev) => prev.filter((f) => f.key === activeFlyoutKeyRef.current));
      }, 210);
    } else {
      const existingSame = flyoutItems.find(
        (f) => f.key === activeFlyoutKeyRef.current && f.groupId === desiredFlyoutId
      );
      if (!existingSame) {
        const nextKey = ++flyoutKeyRef.current;
        activeFlyoutKeyRef.current = nextKey;
        setFlyoutItems((prev) => [
          ...prev.map((f) => ({ ...f, visible: false })),
          { key: nextKey, groupId: desiredFlyoutId, top: flyoutTop, visible: false },
        ]);
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            setFlyoutItems((prev) =>
              prev.map((f) => (f.key === nextKey ? { ...f, visible: true } : f))
            );
          });
        });
        pruneTimer = window.setTimeout(() => {
          setFlyoutItems((prev) => prev.filter((f) => f.key === activeFlyoutKeyRef.current));
        }, 210);
      }
    }

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (pruneTimer !== undefined) window.clearTimeout(pruneTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desiredFlyoutId, flyoutTop]);

  // Sync remembered tool whenever activeConstructionTool changes externally
  const activeGroupId = useMemo(() => {
    const found = GEOGEBRA_GROUPS.find((g) => g.tools.includes(activeConstructionTool));
    return found?.id ?? 'grp_select';
  }, [activeConstructionTool]);

  useEffect(() => {
    setRememberedTools((prev) =>
      prev[activeGroupId] === activeConstructionTool
        ? prev
        : { ...prev, [activeGroupId]: activeConstructionTool }
    );
  }, [activeConstructionTool, activeGroupId]);

  // Close flyout when clicking anywhere outside the dock or pressing Escape
  useEffect(() => {
    if (!openGroupId) return;
    const onGlobalDown = (e: PointerEvent) => {
      if (
        e.target instanceof Element &&
        e.target.closest('[data-construction-dock]')
      ) {
        return;
      }
      setOpenGroupId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenGroupId(null);
    };
    window.addEventListener('pointerdown', onGlobalDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onGlobalDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openGroupId]);

  // Close flyout when construction bar closes
  useEffect(() => {
    if (!constructionBarOpen) setOpenGroupId(null);
  }, [constructionBarOpen]);

  if (!barMounted) return null;

  const openFlyoutFor = (groupId: string, btnEl: HTMLElement | null) => {
    if (dockRef.current && btnEl) {
      const dockRect = dockRef.current.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();
      setFlyoutTop(Math.max(0, btnRect.top - dockRect.top));
    }
    setOpenGroupId((prev) => (prev === groupId ? null : groupId));
  };

  const handleGroupClick = (group: ToolGroupDef, e: React.MouseEvent<HTMLButtonElement>) => {
    const targetTool = rememberedTools[group.id] ?? group.tools[0];
    setActiveConstructionTool(targetTool);
    if (group.tools.length <= 1) {
      setOpenGroupId(null);
      return;
    }
    openFlyoutFor(group.id, e.currentTarget);
  };

  return (
    <div
      data-chalkflow-ui="true"
      data-construction-dock="true"
      onPointerDown={(e) => e.stopPropagation()}
      className={`absolute top-1/2 -translate-y-1/2 z-30 select-none transition-[left] duration-200 ease-out ${
        leftInset ? 'left-[154px]' : 'left-2.5'
      }`}
    >
      <div
        ref={dockRef}
        style={getSlideMotionStyle('left', barVisible, targetFps)}
        className="flex items-start gap-2"
      >
      {/* Left Vertical GeoGebra Tool Dock */}
      <div className="flex max-h-[calc(100vh-120px)] flex-col gap-1 overflow-y-auto rounded-2xl border border-[#e2dcd6] bg-white p-1.5 shadow-lg">
        {GEOGEBRA_GROUPS.map((group) => {
          const displayTool = rememberedTools[group.id] ?? group.tools[0];
          const meta = getConstructionToolMeta(displayTool);
          const isGroupActive =
            activeTool === 'construct' && activeGroupId === group.id;
          const isLastQueuedGroup =
            activeTool !== 'construct' && activeGroupId === group.id;
          const isFlyoutOpen = openGroupId === group.id;

          return (
            <button
              key={group.id}
              type="button"
              onClick={(e) => handleGroupClick(group, e)}
              title={`${group.label}: ${meta.label}${group.tools.length > 1 ? ' (Bấm để xem thêm công cụ con)' : ''}`}
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                isGroupActive
                  ? 'border-[#6b1420] bg-[#f6eaec] text-[#5b121b] shadow-xs ring-1 ring-[#6b1420]/25'
                  : isFlyoutOpen
                    ? 'border-[#9f1239]/50 bg-[#faf4f5] text-slate-800'
                    : isLastQueuedGroup
                      ? 'border-[#dfd5d0] bg-[#faf7f5] text-slate-600'
                      : 'border-transparent text-slate-700 hover:border-[#e5dfd9] hover:bg-[#f7f4f1]'
              }`}
            >
              <ConstructionMiniIcon id={displayTool} />

              {group.tools.length > 1 && (
                <span
                  className={`pointer-events-none absolute right-1 bottom-1 h-0 w-0 border-b-[5px] border-l-[5px] border-l-transparent ${
                    isGroupActive ? 'border-b-[#5b121b]' : 'border-b-slate-400'
                  }`}
                />
              )}
            </button>
          );
        })}

        <div className="my-0.5 h-px w-full bg-[#e8e2dc]" />

        {/* Smart Snap & Grid Snap Magnet Toggle */}
        <button
          type="button"
          onClick={() => setSnapEnabled(!snapEnabled)}
          title="Bắt dính thông minh (Smart Snap đỉnh, trung điểm, giao điểm)"
          className={`flex h-9 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
            snapEnabled
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 shadow-xs'
              : 'border-transparent text-slate-500 hover:bg-[#f7f4f1]'
          }`}
        >
          <Magnet size={15} />
        </button>

        {/* Drawing Toggles Submenu */}
        <button
          type="button"
          onClick={(e) => openFlyoutFor('options', e.currentTarget)}
          title="Tùy chọn dựng hình (Chấm tròn đỉnh, Bắt điểm lưới, Tên điểm, Nét khuất)"
          className={`flex h-9 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
            openGroupId === 'options'
              ? 'border-[#6b1420] bg-[#f6eaec] text-[#5b121b]'
              : 'border-transparent text-slate-600 hover:bg-[#f7f4f1]'
          }`}
        >
          <SlidersHorizontal size={15} />
        </button>

        {/* Close / Exit Construction Mode */}
        <button
          type="button"
          onClick={() => {
            setOpenGroupId(null);
            setConstructionBarOpen(false);
          }}
          title="Đóng thanh dựng hình"
          className="flex h-8 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-[#6b1420]"
        >
          <X size={15} />
        </button>
      </div>

      {/* GeoGebra & Options Flyouts: Simultaneous Cross-Slide */}
      {flyoutItems.length > 0 && (
        <div className="relative">
          {flyoutItems.map((item) => {
            const motion = getSlideMotionStyle('left', item.visible);
            if (item.groupId === 'options') {
              return (
                <div
                  key={item.key}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: `${Math.min(item.top, 280)}px`,
                    ...motion,
                  }}
                  className="w-64 rounded-2xl border border-[#e2dcd6] bg-white p-2.5 text-slate-800 shadow-xl"
                >
                  <div className="mb-1.5 border-b border-[#ece7e2] px-1.5 pb-1.5 text-xs font-bold uppercase tracking-wider text-[#5b121b]">
                    Tùy chọn dựng hình
                  </div>
                  <div className="space-y-1 text-xs">
                    {[
                      {
                        label: 'Hiện chấm tròn ở các điểm',
                        checked: shapeShowVertexDots,
                        toggle: () => setShapeShowVertexDots(!shapeShowVertexDots),
                      },
                      {
                        label: 'Bắt điểm lưới',
                        checked: shapeGridSnap,
                        toggle: () => setShapeGridSnap(!shapeGridSnap),
                      },
                      {
                        label: 'Hiển thị tên điểm mới',
                        checked: shapeShowNewPointLabels,
                        toggle: () => setShapeShowNewPointLabels(!shapeShowNewPointLabels),
                      },
                      {
                        label: 'Đặt tên cho điểm mới',
                        checked: shapePromptPointLabel,
                        toggle: () => setShapePromptPointLabel(!shapePromptPointLabel),
                      },
                      {
                        label: 'Nét khuất tự động (hình 3D)',
                        checked: shapeAutoHiddenDashed,
                        toggle: () => setShapeAutoHiddenDashed(!shapeAutoHiddenDashed),
                      },
                    ].map((optItem) => (
                      <button
                        key={optItem.label}
                        type="button"
                        onClick={optItem.toggle}
                        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-medium transition ${
                          optItem.checked
                            ? 'bg-[#f6eaec] text-[#5b121b]'
                            : 'text-slate-600 hover:bg-[#f7f4f1]'
                        }`}
                      >
                        <Check
                          size={14}
                          className={`shrink-0 ${optItem.checked ? 'opacity-100' : 'opacity-25'}`}
                        />
                        <span>{optItem.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            }

            const flyGroup = GEOGEBRA_GROUPS.find((g) => g.id === item.groupId);
            if (!flyGroup) return null;

            return (
              <div
                key={item.key}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: `${Math.min(item.top, 280)}px`,
                  ...motion,
                }}
                className="w-64 max-h-[68vh] overflow-y-auto rounded-2xl border border-[#e2dcd6] bg-white p-2 text-slate-800 shadow-xl"
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-[#ece7e2] px-2 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#5b121b]">
                    {flyGroup.label}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {flyGroup.tools.length} công cụ
                  </span>
                </div>

                <div className="space-y-0.5">
                  {flyGroup.tools.map((toolId) => {
                    const meta = getConstructionToolMeta(toolId);
                    const selected = activeConstructionTool === toolId;
                    return (
                      <button
                        key={toolId}
                        type="button"
                        onClick={() => {
                          if (toolId === 'insert-image-geo') {
                            setOpenGroupId(null);
                            onTriggerImageUpload?.();
                            return;
                          }
                          setRememberedTools((prev) => ({
                            ...prev,
                            [flyGroup.id]: toolId,
                          }));
                          setActiveConstructionTool(toolId);
                          setOpenGroupId(null);
                        }}
                        className={`flex min-h-[34px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          selected
                            ? 'bg-[#f6eaec] text-[#5b121b] ring-1 ring-[#6b1420]/30'
                            : 'text-slate-700 hover:bg-[#f7f4f1]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                            <ConstructionMiniIcon id={toolId} />
                          </span>
                          <span className="leading-snug">{meta.label}</span>
                        </span>
                        {meta.shortcut && (
                          <span className="shrink-0 rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            {meta.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
