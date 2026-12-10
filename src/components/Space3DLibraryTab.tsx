import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, RotateCcw, Search } from 'lucide-react';
import { renderGeometryElement } from '../core/canvas-engine/ElementRenderer';
import { useAppStore } from '../store/useAppStore';
import { BACKGROUND_PRESETS, type GeometryElement } from '../types/scene';
import {
  buildProjectedSpaceModel,
  flattenSpaceCategoryItems,
  getSwapPairForModel,
  SPACE_MODELS_BY_ID,
  SPACE_PARALLEL_CATEGORIES,
  SPACE_PERPENDICULAR_CATEGORIES,
  type SpaceModelCategory,
  type SpaceModelItem,
} from '../tools/math-shapes/SpaceModelsCatalog';

interface Space3DLibraryTabProps {
  onInsertSolid3D: (el: GeometryElement) => void;
  onClosePopover: () => void;
}

export const Space3DLibraryTab: React.FC<Space3DLibraryTabProps> = ({
  onInsertSolid3D,
  onClosePopover,
}) => {
  const {
    background,
    penSlots,
    activeSlotId,
    shapeAutoHiddenDashed,
  } = useAppStore();
  const preset = BACKGROUND_PRESETS[background.preset];
  const isDark = preset?.isDark ?? true;
  const activeColor =
    penSlots.find((s) => s.id === activeSlotId)?.color ?? preset?.defaultPenColor ?? '#f8fafc';

  const [topic, setTopic] = useState<'parallel' | 'perpendicular'>('parallel');
  const [selectedModelId, setSelectedModelId] = useState<string>('quad_parallelogram');
  const [expandedCatId, setExpandedCatId] = useState<string>('quad');
  const [expandedSubIds, setExpandedSubIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');

  const [yaw, setYaw] = useState(-0.48);
  const [pitch, setPitch] = useState(0.34);
  const [previewScale, setPreviewScale] = useState(52);
  const [showLabels, setShowLabels] = useState(true);
  const [autoDashed, setAutoDashed] = useState(shapeAutoHiddenDashed);
  const [swapLabels, setSwapLabels] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const categories: SpaceModelCategory[] =
    topic === 'parallel' ? SPACE_PARALLEL_CATEGORIES : SPACE_PERPENDICULAR_CATEGORIES;

  const currentModel = SPACE_MODELS_BY_ID[selectedModelId] ?? SPACE_MODELS_BY_ID.quad_parallelogram;

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const pool = categories.flatMap((cat) => {
      const direct = flattenSpaceCategoryItems(cat.items);
      const fromSub = (cat.subgroups ?? []).flatMap((sg) => flattenSpaceCategoryItems(sg.items));
      return [...direct, ...fromSub];
    });
    const seen = new Set<string>();
    const results: { id: string; title: string; subtitle: string }[] = [];
    for (const leaf of pool) {
      if (seen.has(leaf.id)) continue;
      seen.add(leaf.id);
      const def = SPACE_MODELS_BY_ID[leaf.id];
      if (!def) continue;
      const hay = `${def.categoryName} ${def.subName} ${def.name} ${leaf.name}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({ id: leaf.id, title: def.name, subtitle: def.categoryName });
      }
    }
    return results;
  }, [categories, searchQuery]);

  // Draw live interactive 3D wireframe preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 320;
    const h = 250;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid backdrop inside preview for depth perception
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    for (let gx = 20; gx < w; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 20; gy < h; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const previewEl = buildProjectedSpaceModel({
      modelId: selectedModelId,
      cx: w / 2,
      cy: h / 2 + 8,
      scale: previewScale,
      yaw,
      pitch,
      color: activeColor,
      strokeWidth: 2.3,
      zIndex: 1,
      showLabels,
      autoHiddenDashed: autoDashed,
      swapLabels,
    });
    renderGeometryElement(ctx, previewEl);
    ctx.restore();
  }, [
    selectedModelId,
    yaw,
    pitch,
    previewScale,
    showLabels,
    autoDashed,
    swapLabels,
    activeColor,
    background.color,
    isDark,
  ]);

  const handleSelectTopic = (nextTopic: 'parallel' | 'perpendicular') => {
    setTopic(nextTopic);
    setSwapLabels(false);
    if (nextTopic === 'parallel') {
      setExpandedCatId('quad');
      setSelectedModelId('quad_parallelogram');
    } else {
      setExpandedCatId('quad');
      setSelectedModelId('quad_sa_parallelogram');
    }
  };

  const toggleSubExpand = (subKey: string) => {
    setExpandedSubIds((prev) => ({ ...prev, [subKey]: !prev[subKey] }));
  };

  const renderLeafOrNested = (items: SpaceModelItem[], parentKey: string) => (
    <div className="space-y-0.5 pl-2">
      {items.map((item) => {
        if (item.items && item.items.length > 0) {
          const subKey = `${parentKey}:${item.id}`;
          const hasSelected = item.items.some((s) => s.id === selectedModelId);
          const isOpen = expandedSubIds[subKey] ?? hasSelected;
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => toggleSubExpand(subKey)}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[11px] font-medium transition ${
                  hasSelected ? 'text-rose-400 font-semibold' : 'opacity-85 hover:bg-current/10'
                }`}
              >
                <span className="truncate">{item.name}</span>
                {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </button>
              {isOpen && (
                <div className="ml-2 border-l border-current/15 pl-1.5 space-y-0.5 py-0.5">
                  {item.items.map((leaf) => {
                    const active = selectedModelId === leaf.id;
                    return (
                      <button
                        key={leaf.id}
                        type="button"
                        onClick={() => setSelectedModelId(leaf.id)}
                        className={`block w-full rounded-lg px-2 py-1 text-left text-[11px] transition ${
                          active
                            ? 'bg-[#6b1420] font-semibold text-white'
                            : 'opacity-80 hover:bg-current/10'
                        }`}
                      >
                        {leaf.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        const active = selectedModelId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedModelId(item.id)}
            className={`block w-full rounded-lg px-2 py-1 text-left text-[11px] transition ${
              active
                ? 'bg-[#6b1420] font-semibold text-white'
                : 'opacity-85 hover:bg-current/10'
            }`}
          >
            {item.name}
          </button>
        );
      })}
    </div>
  );

  const handleInsert = () => {
    const geo = buildProjectedSpaceModel({
      modelId: selectedModelId,
      cx: 0,
      cy: 0,
      scale: previewScale * 1.45,
      yaw,
      pitch,
      color: activeColor,
      strokeWidth: 2.6,
      zIndex: 1,
      showLabels,
      autoHiddenDashed: autoDashed,
      swapLabels,
    });
    onInsertSolid3D(geo);
    onClosePopover();
  };

  const swapPair = getSwapPairForModel(selectedModelId);

  return (
    <div className="space-y-2.5">
      {/* Topic Selector + Search */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid flex-1 min-w-[260px] grid-cols-2 gap-1 rounded-xl bg-current/5 p-1">
          <button
            type="button"
            onClick={() => handleSelectTopic('parallel')}
            className={`min-h-[32px] rounded-lg px-2 text-xs font-semibold transition ${
              topic === 'parallel'
                ? 'bg-[#6b1420] text-white shadow'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            Quan hệ song song (57)
          </button>
          <button
            type="button"
            onClick={() => handleSelectTopic('perpendicular')}
            className={`min-h-[32px] rounded-lg px-2 text-xs font-semibold transition ${
              topic === 'perpendicular'
                ? 'bg-[#6b1420] text-white shadow'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            Quan hệ vuông góc (90)
          </button>
        </div>

        <div className="relative w-full sm:w-52">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mô hình 3D..."
            className="w-full rounded-xl border border-current/15 bg-current/5 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-rose-400"
          />
        </div>
      </div>

      {/* Two columns: Model tree + 3D interactive preview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_320px]">
        {/* Left: Hierarchical model list */}
        <div className="max-h-[340px] overflow-y-auto rounded-xl border border-current/12 p-1.5 space-y-1">
          {filteredSearchResults ? (
            filteredSearchResults.length === 0 ? (
              <div className="py-8 text-center text-xs opacity-60">
                Không tìm thấy mô hình phù hợp
              </div>
            ) : (
              filteredSearchResults.map((res) => {
                const active = selectedModelId === res.id;
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => setSelectedModelId(res.id)}
                    className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition ${
                      active ? 'bg-[#6b1420] text-white' : 'hover:bg-current/10'
                    }`}
                  >
                    <span className="text-[11px] font-semibold">{res.title}</span>
                    <span className="text-[10px] opacity-70">{res.subtitle}</span>
                  </button>
                );
              })
            )
          ) : (
            categories.map((cat) => {
              const isOpen = expandedCatId === cat.id;
              return (
                <div key={cat.id} className="rounded-lg border border-current/10 bg-current/[0.02]">
                  <button
                    type="button"
                    onClick={() => setExpandedCatId(isOpen ? '' : cat.id)}
                    className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      isOpen ? 'text-rose-400' : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span>{cat.icon}</span>
                      <span className="truncate">{cat.name}</span>
                    </span>
                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  {isOpen && (
                    <div className="border-t border-current/10 px-1 py-1 space-y-1">
                      {cat.subgroups?.map((sg) => {
                        const sgKey = `${cat.id}:${sg.id}`;
                        const sgOpen = expandedSubIds[sgKey] ?? true;
                        return (
                          <div key={sg.id} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => toggleSubExpand(sgKey)}
                              className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] font-bold text-amber-400/90 hover:bg-current/5"
                            >
                              <span className="truncate">{sg.name}</span>
                              {sgOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                            </button>
                            {sgOpen && renderLeafOrNested(sg.items, sgKey)}
                          </div>
                        );
                      })}
                      {cat.items && cat.items.length > 0 && renderLeafOrNested(cat.items, cat.id)}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right: 3D Rotatable Viewport */}
        <div className="flex flex-col gap-2">
          <div className="rounded-xl border border-current/15 bg-current/[0.03] p-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-rose-400">
                  {currentModel.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setYaw(-0.48);
                  setPitch(0.34);
                  setPreviewScale(52);
                }}
                title="Về góc nhìn ban đầu"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/15 hover:bg-current/10"
              >
                <RotateCcw size={13} />
              </button>
            </div>

            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                setYaw(dragRef.current.yaw + dx * 0.015);
                setPitch(Math.max(-1.35, Math.min(1.35, dragRef.current.pitch + dy * 0.015)));
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onWheel={(e) => {
                e.preventDefault();
                setPreviewScale((s) => Math.max(34, Math.min(92, s + (e.deltaY < 0 ? 4 : -4))));
              }}
              className="mx-auto block h-[220px] w-full cursor-grab rounded-lg border border-current/10 active:cursor-grabbing"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={autoDashed}
                onChange={(e) => setAutoDashed(e.target.checked)}
                className="accent-[#881337]"
              />
              <span>Nét khuất</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
                className="accent-[#881337]"
              />
              <span>Tên đỉnh</span>
            </label>
            {swapPair && (
              <button
                type="button"
                onClick={() => setSwapLabels((v) => !v)}
                className={`rounded-lg border px-2 py-0.5 font-semibold transition ${
                  swapLabels
                    ? 'border-sky-400 bg-sky-500/20 text-sky-400'
                    : 'border-current/15 hover:bg-current/10'
                }`}
              >
                Đổi {swapPair[0]}↔{swapPair[1]}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleInsert}
            className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#6b1420] px-3 text-xs font-semibold text-white shadow transition hover:bg-[#881337]"
          >
            <Plus size={15} />
            <span>Đặt mô hình 3D lên bảng (xoay 3D trực tiếp)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
