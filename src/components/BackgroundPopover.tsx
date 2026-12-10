import React from 'react';
import {
  BACKGROUND_PRESETS,
  type BackgroundPresetId,
  type GridType,
} from '../types/scene';
import { useAppStore } from '../store/useAppStore';

const GRID_OPTIONS: { id: GridType; label: string }[] = [
  { id: 'none', label: 'Trống' },
  { id: 'ruled', label: 'Kẻ ngang' },
  { id: 'square', label: 'Ô ly vuông' },
  { id: 'dot', label: 'Chấm bi' },
];

export const BackgroundPopover: React.FC = () => {
  const {
    background,
    setBackground,
    spaceMode,
    setSpaceMode,
    penSlots,
    updatePenSlot,
  } = useAppStore();

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleSelectPreset = (presetId: BackgroundPresetId) => {
    const prevIsDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
    const nextPreset = BACKGROUND_PRESETS[presetId];
    setBackground({ preset: presetId, color: nextPreset.color });

    // Auto-adapt Slot #1 contrast (white chalk <-> dark ink) when switching light/dark board
    if (prevIsDark !== nextPreset.isDark && penSlots[0]) {
      const slot1 = penSlots[0];
      if (nextPreset.isDark && slot1.color.toLowerCase() === '#0f172a') {
        updatePenSlot(1, { color: '#f8fafc', label: 'Trắng phấn' });
      } else if (!nextPreset.isDark && slot1.color.toLowerCase() === '#f8fafc') {
        updatePenSlot(1, { color: '#0f172a', label: 'Đen mực' });
      }
    }
  };

  return (
    <div
      className={`w-80 max-w-[92vw] space-y-4 rounded-2xl border p-4 shadow-xl ${panelClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-70">
          Không gian bảng
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setSpaceMode('a4-vertical');
              setBackground({ showA4Guides: true });
            }}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition ${
              spaceMode === 'a4-vertical'
                ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                : 'border-current/15 opacity-75 hover:opacity-100'
            }`}
          >
            Cuộn dọc A4
          </button>
          <button
            type="button"
            onClick={() => setSpaceMode('infinite')}
            className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition ${
              spaceMode === 'infinite'
                ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                : 'border-current/15 opacity-75 hover:opacity-100'
            }`}
          >
            Bảng vô cực
          </button>
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-70">
          Màu nền bảng
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(BACKGROUND_PRESETS) as BackgroundPresetId[]).map((id) => {
            const p = BACKGROUND_PRESETS[id];
            const selected = background.preset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPreset(id)}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                  selected ? 'border-[#881337] ring-1 ring-[#881337]' : 'border-current/15'
                }`}
              >
                <span
                  className="h-5 w-5 shrink-0 rounded-full border border-white/25"
                  style={{ backgroundColor: p.color }}
                />
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-70">
          Kiểu lưới
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {GRID_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setBackground({ gridType: opt.id })}
              className={`min-h-[40px] rounded-lg border px-1.5 text-[11px] font-medium transition ${
                background.gridType === opt.id
                  ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {background.gridType !== 'none' && (
        <div className="space-y-2.5">
          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Khoảng cách ô lưới</span>
              <span>{background.gridSpacing}px</span>
            </div>
            <input
              type="range"
              min={16}
              max={64}
              step={4}
              value={background.gridSpacing}
              onChange={(e) => setBackground({ gridSpacing: Number(e.target.value) })}
              className="w-full accent-[#881337]"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs opacity-80">
              <span>Độ đậm lưới</span>
              <span>{Math.round(background.gridOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.6}
              step={0.05}
              value={background.gridOpacity}
              onChange={(e) => setBackground({ gridOpacity: Number(e.target.value) })}
              className="w-full accent-[#881337]"
            />
          </div>
        </div>
      )}

      <label className="flex min-h-[40px] cursor-pointer items-center justify-between text-xs">
        <span>Hiện vạch gợi ý khổ trang A4</span>
        <input
          type="checkbox"
          checked={background.showA4Guides}
          onChange={(e) => setBackground({ showA4Guides: e.target.checked })}
          className="h-5 w-5 accent-[#881337]"
        />
      </label>
    </div>
  );
};
