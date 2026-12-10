import React from 'react';
import { BACKGROUND_PRESETS, type ImageFilterMode } from '../types/scene';
import { useAppStore } from '../store/useAppStore';

interface ImageMiniBarProps {
  currentMode: ImageFilterMode | null;
  onChangeFilter: (mode: ImageFilterMode) => void;
}

const MODES: { id: ImageFilterMode; label: string; desc: string }[] = [
  { id: 'original', label: 'Gốc', desc: 'Giữ nguyên ảnh gốc' },
  { id: 'transparent-white', label: 'Tách nền', desc: 'Xóa nền trắng cho bảng sáng' },
  { id: 'smart-invert', label: 'Smart Invert', desc: 'Tách nền + chữ sáng cho bảng tối' },
];

export const ImageMiniBar: React.FC<ImageMiniBarProps> = ({
  currentMode,
  onChangeFilter,
}) => {
  const { selectedCount, selectionScreenBBox, background } = useAppStore();

  if (selectedCount !== 1 || !currentMode || !selectionScreenBBox) return null;

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const barClass = isDark
    ? 'bg-neutral-900/92 border-white/15 text-neutral-100'
    : 'bg-white/95 border-slate-900/15 text-slate-900';

  const centerX = (selectionScreenBBox.minX + selectionScreenBBox.maxX) / 2;
  const bottomY = Math.min(window.innerHeight - 96, selectionScreenBBox.maxY + 12);

  return (
    <div
      className={`absolute z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl border p-1 shadow-xl ${barClass}`}
      style={{
        left: `${Math.max(150, Math.min(window.innerWidth - 150, centerX))}px`,
        top: `${bottomY}px`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          title={m.desc}
          onClick={() => onChangeFilter(m.id)}
          className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition ${
            currentMode === m.id
              ? 'bg-[#6b1420] text-white shadow'
              : 'opacity-80 hover:bg-current/10 hover:opacity-100'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
};
