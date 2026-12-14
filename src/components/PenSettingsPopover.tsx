import React from 'react';
import { Pen, PenTool } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../types/scene';
import { useAppStore } from '../store/useAppStore';
import { PressureProbeCard } from './PressureProbeCard';

const SWATCH_COLORS = [
  '#f8fafc',
  '#fde047',
  '#38bdf8',
  '#f87171',
  '#4ade80',
  '#c084fc',
  '#fb923c',
  '#0f172a',
  '#1d4ed8',
  '#dc2626',
  '#15803d',
  '#7e22ce',
];

export const PenSettingsPopover: React.FC = () => {
  const {
    activeTool,
    penSlots,
    activeSlotId,
    updatePenSlot,
    penStyle,
    setPenStyle,
    pressureEnabled,
    setPressureEnabled,
    inkToShapeEnabled,
    setInkToShapeEnabled,
    stabilizerLevel,
    setStabilizerLevel,
    highlighterColor,
    setHighlighterColor,
    highlighterSlots,
    resetHighlighterColors,
    highlighterSize,
    setHighlighterSize,
    highlighterOpacity,
    setHighlighterOpacity,
    highlighterStraighten,
    setHighlighterStraighten,
    eraserMode,
    setEraserMode,
    eraserRadius,
    setEraserRadius,
    background,
  } = useAppStore();

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const activeSlot = penSlots.find((s) => s.id === activeSlotId) ?? penSlots[0];

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  return (
    <div
      className={`w-80 max-w-[92vw] rounded-2xl border p-4 shadow-xl ${panelClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {activeTool === 'eraser' ? (
        <div className="space-y-4">
          <div className="text-sm font-semibold">Cài đặt Tẩy</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setEraserMode('stroke')}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition ${
                eraserMode === 'stroke'
                  ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              Tẩy theo nét
              <div className="mt-0.5 text-[10px] opacity-70">Chạm là xóa trọn nét</div>
            </button>
            <button
              type="button"
              onClick={() => setEraserMode('precision')}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition ${
                eraserMode === 'precision'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              Tẩy theo vùng
              <div className="mt-0.5 text-[10px] opacity-70">Cắt đôi nét vector</div>
            </button>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Kích thước đầu tẩy</span>
              <span>{eraserRadius}px</span>
            </div>
            <input
              type="range"
              min={6}
              max={48}
              value={eraserRadius}
              onChange={(e) => setEraserRadius(Number(e.target.value))}
              className="w-full accent-[#881337]"
            />
          </div>
        </div>
      ) : activeTool === 'highlighter' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">Bút Dạ quang</span>
            <div className="flex items-center gap-2">
              {highlighterSlots.length > 5 && (
                <button
                  type="button"
                  onClick={resetHighlighterColors}
                  className="rounded-lg border border-current/15 px-2 py-1 text-[11px] font-medium opacity-75 transition hover:bg-current/10 hover:opacity-100"
                  title="Khôi phục 5 màu dạ quang mặc định"
                >
                  Mặc định
                </button>
              )}
              <input
                type="color"
                value={highlighterColor}
                onChange={(e) => setHighlighterColor(e.target.value)}
                className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                title="Chọn màu dạ quang tùy ý"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {highlighterSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                aria-label={`Màu dạ quang ${slot.label}`}
                onClick={() => setHighlighterColor(slot.color)}
                className={`h-9 w-9 rounded-full border-2 transition ${
                  highlighterColor.toLowerCase() === slot.color.toLowerCase()
                    ? 'scale-110 border-white ring-2 ring-[#9f1239]'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: slot.color }}
              />
            ))}
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Độ rộng nét dạ quang</span>
              <span>{highlighterSize}px</span>
            </div>
            <input
              type="range"
              min={10}
              max={48}
              value={highlighterSize}
              onChange={(e) => setHighlighterSize(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Độ đậm mực dạ quang</span>
              <span>{Math.round(highlighterOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={85}
              value={Math.round(highlighterOpacity * 100)}
              onChange={(e) => setHighlighterOpacity(Number(e.target.value) / 100)}
              className="w-full accent-amber-400"
            />
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-xs">
            <span>Tự động nắn thẳng khi gạch chân</span>
            <input
              type="checkbox"
              checked={highlighterStraighten}
              onChange={(e) => setHighlighterStraighten(e.target.checked)}
              className="h-5 w-5 accent-[#881337]"
            />
          </label>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Ô bút #{activeSlot.id}</span>
            <input
              type="color"
              value={activeSlot.color}
              onChange={(e) => updatePenSlot(activeSlot.id, { color: e.target.value })}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
              title="Chọn màu tùy ý"
            />
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Loại bút viết
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPenStyle('standard')}
                className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                  penStyle === 'standard'
                    ? 'border-[#881337] bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#881337]/30'
                    : 'border-current/15 opacity-75 hover:opacity-100'
                }`}
              >
                <Pen size={15} className="shrink-0" />
                <div>
                  <div className="font-semibold">Bút bi</div>
                  <div className="text-[10px] opacity-70">Nét mực đều</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPenStyle('fountain')}
                className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                  penStyle === 'fountain'
                    ? 'border-[#881337] bg-[#881337]/15 text-[#9f1239] ring-1 ring-[#881337]/30'
                    : 'border-current/15 opacity-75 hover:opacity-100'
                }`}
              >
                <PenTool size={15} className="shrink-0" />
                <div>
                  <div className="font-semibold">Bút máy</div>
                  <div className="text-[10px] opacity-70">Thanh – đậm</div>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {SWATCH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Chọn màu ${c}`}
                onClick={() => updatePenSlot(activeSlot.id, { color: c })}
                className={`h-8 w-8 rounded-full border transition ${
                  activeSlot.color.toLowerCase() === c.toLowerCase()
                    ? 'scale-110 ring-2 ring-[#9f1239] border-white'
                    : 'border-white/20'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Độ dày nét</span>
              <span>{activeSlot.size.toFixed(1)}px</span>
            </div>
            <input
              type="range"
              min={1.5}
              max={14}
              step={0.5}
              value={activeSlot.size}
              onChange={(e) => updatePenSlot(activeSlot.id, { size: Number(e.target.value) })}
              className="w-full accent-[#881337]"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Làm mượt nét (Stabilizer)</span>
              <span>{stabilizerLevel}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={stabilizerLevel}
              onChange={(e) => setStabilizerLevel(Number(e.target.value))}
              className="w-full accent-[#881337]"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-xs">
            <span>Cảm biến lực nhấn — Bút máy (Pressure)</span>
            <input
              type="checkbox"
              checked={pressureEnabled}
              onChange={(e) => setPressureEnabled(e.target.checked)}
              className="h-5 w-5 accent-[#881337]"
            />
          </label>

          {pressureEnabled && <PressureProbeCard isDark={isDark} />}

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-xs">
            <span>Giữ bút 0.45s để nắn hình (Ink-to-Shape)</span>
            <input
              type="checkbox"
              checked={inkToShapeEnabled}
              onChange={(e) => setInkToShapeEnabled(e.target.checked)}
              className="h-5 w-5 accent-[#881337]"
            />
          </label>
        </div>
      )}
    </div>
  );
};
