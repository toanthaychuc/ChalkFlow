import React from 'react';
import {
  BookmarkPlus,
  Check,
  ClipboardCopy,
  Copy,
  Eraser,
  Group,
  Orbit,
  Palette,
  PenTool,
  RotateCcw,
  Trash2,
  Undo2,
  Ungroup,
} from 'lucide-react';
import { BACKGROUND_PRESETS } from '../types/scene';
import {
  useAppStore,
  type Solid3DDrawMode,
  type Solid3DEdgeDashMode,
} from '../store/useAppStore';
import { getSwapPairForModel } from '../tools/math-shapes/SpaceModelsCatalog';

interface SelectionActionBarProps {
  onCopy: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRecolor: (color: string) => void;
  onToggleDashed?: () => void;
  onToggleGroup: () => void;
  onUngroupGeometry: () => void;
  onSaveToSnippets: () => void;
  onSolid3DRotateStart?: () => void;
  onSolid3DRotatePreview?: (deltaYaw: number, deltaPitch: number) => void;
  onSolid3DRotateEnd?: () => void;
  onToggleSolid3DOption?: (option: 'swapLabels' | 'autoHiddenDashed' | 'showLabels' | 'resetAngle') => void;
  onUndoSolid3DAttachment?: () => void;
  onClearSolid3DAttachments?: () => void;
  onResetSolid3DDrawPending?: () => void;
}

const QUICK_RECOLORS = ['#f8fafc', '#fde047', '#38bdf8', '#f87171', '#4ade80', '#0f172a'];
const SOLID3D_DRAW_COLORS = ['#dc2626', '#16a34a', '#ea580c', '#7c3aed', '#2563eb'];
const SOLID3D_MODE_LABELS: { id: Exclude<Solid3DDrawMode, 'none'>; label: string; hint: string }[] = [
  { id: 'point', label: 'Điểm / T.điểm', hint: 'Chạm lên cạnh khối 3D để lấy trung điểm (1/2), 1/3, 2/3 (và 1/4, 3/4 khi đã có trung điểm)' },
  { id: 'edge', label: 'Nối đoạn', hint: 'Nối đoạn 3D: chạm đỉnh/cạnh thứ 1 rồi chạm đỉnh/cạnh thứ 2' },
  { id: 'centroid', label: 'Trọng tâm', hint: 'Trọng tâm 3D: chọn 3 đỉnh của tam giác trên khối 3D' },
  { id: 'face', label: 'Thiết diện', hint: 'Thiết diện 3D: chọn các đỉnh theo vòng rồi chạm lại đỉnh đầu để khép kín' },
];

export const SelectionActionBar: React.FC<SelectionActionBarProps> = ({
  onCopy,
  onDuplicate,
  onDelete,
  onRecolor,
  onToggleDashed,
  onToggleGroup,
  onUngroupGeometry,
  onSaveToSnippets,
  onSolid3DRotateStart,
  onSolid3DRotatePreview,
  onSolid3DRotateEnd,
  onToggleSolid3DOption,
  onUndoSolid3DAttachment,
  onClearSolid3DAttachments,
  onResetSolid3DDrawPending,
}) => {
  const {
    selectedCount,
    canUngroupGeometry,
    selectionScreenBBox,
    selectedSolid3DInfo,
    solid3dDrawMode,
    solid3dDrawColor,
    solid3dDrawDash,
    setSolid3DDrawMode,
    setSolid3DDrawColor,
    setSolid3DDrawDash,
    setConstructionPromptHint,
    background,
  } = useAppStore();
  const [showColors, setShowColors] = React.useState(false);
  const orbitDragRef = React.useRef<{ x: number; y: number } | null>(null);

  if (selectedCount === 0 || !selectionScreenBBox) return null;

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const barClass = isDark
    ? 'bg-neutral-900/90 border-white/15 text-neutral-100'
    : 'bg-white/95 border-slate-900/15 text-slate-900';

  const centerX = (selectionScreenBBox.minX + selectionScreenBBox.maxX) / 2;
  const topY = Math.max(16, selectionScreenBBox.minY - 64);

  return (
    <div
      className={`absolute z-30 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl border px-2 py-1.5 shadow-xl ${barClass}`}
      style={{ left: `${Math.max(180, Math.min(window.innerWidth - 180, centerX))}px`, top: `${topY}px` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-1">
      <span className="px-2 text-xs font-medium opacity-75">{selectedCount} đối tượng</span>

      <button
        type="button"
        onClick={onCopy}
        title="Sao chép vào Clipboard (Ctrl+C — dán sang Word / PowerPoint / Bảng khác)"
        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-rose-400 hover:bg-[#881337]/15"
      >
        <ClipboardCopy size={17} />
      </button>

      <button
        type="button"
        onClick={onDuplicate}
        title="Nhân bản nhanh (Ctrl+D)"
        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl hover:bg-white/10"
      >
        <Copy size={17} />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setShowColors((v) => !v)}
          title="Đổi màu hàng loạt"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl hover:bg-white/10"
        >
          <Palette size={17} />
        </button>
        {showColors && (
          <div
            className={`absolute left-1/2 top-12 flex -translate-x-1/2 gap-1.5 rounded-xl border p-2 shadow-xl ${barClass}`}
          >
            {QUICK_RECOLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  onRecolor(c);
                  setShowColors(false);
                }}
                className="h-7 w-7 rounded-full border border-white/25 transition hover:scale-110"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        )}
      </div>

      {onToggleDashed && (
        <button
          type="button"
          onClick={onToggleDashed}
          title="Chuyển đổi Nét đứt / Nét liền cho cạnh hoặc nét đã chọn"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl hover:bg-white/10"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <line x1="4" y1="12" x2="20" y2="12" strokeDasharray="3.5 3.5" />
          </svg>
        </button>
      )}

      {selectedCount > 1 && (
        <button
          type="button"
          onClick={onToggleGroup}
          title="Gộp / Rã nhóm"
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl hover:bg-white/10"
        >
          <Group size={17} />
        </button>
      )}

      {canUngroupGeometry && (
        <button
          type="button"
          onClick={onUngroupGeometry}
          title="Rã hình học thành từng cạnh độc lập"
          className="flex min-h-[40px] items-center gap-1 rounded-xl px-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
        >
          <Ungroup size={15} />
          <span>Rã cạnh</span>
        </button>
      )}

      <button
        type="button"
        onClick={onSaveToSnippets}
        title="Lưu vùng chọn vào Kho Công thức"
        className="flex min-h-[40px] items-center gap-1 rounded-xl px-2 text-xs font-medium text-rose-300 hover:bg-[#881337]/20"
      >
        <BookmarkPlus size={15} />
        <span>Lưu Kho</span>
      </button>

      {selectedSolid3DInfo && (
        <div className="flex items-center gap-1 border-l border-current/15 pl-1.5">
          <button
            type="button"
            title="Giữ và kéo trái/phải/lên/xuống để xoay mô hình 3D"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              orbitDragRef.current = { x: e.clientX, y: e.clientY };
              onSolid3DRotateStart?.();
            }}
            onPointerMove={(e) => {
              if (!orbitDragRef.current) return;
              const dx = e.clientX - orbitDragRef.current.x;
              const dy = e.clientY - orbitDragRef.current.y;
              onSolid3DRotatePreview?.(dx * 0.015, dy * 0.015);
            }}
            onPointerUp={() => {
              if (!orbitDragRef.current) return;
              orbitDragRef.current = null;
              onSolid3DRotateEnd?.();
            }}
            className="flex min-h-[36px] cursor-grab items-center gap-1 rounded-xl bg-[#6b1420] px-2.5 text-xs font-semibold text-white shadow active:cursor-grabbing"
          >
            <Orbit size={14} />
            <span>Kéo xoay 3D</span>
          </button>

          {(() => {
            const pair = getSwapPairForModel(selectedSolid3DInfo.modelId);
            if (!pair) return null;
            return (
              <button
                type="button"
                onClick={() => onToggleSolid3DOption?.('swapLabels')}
                title={`Đổi tên đỉnh ${pair[0]} ↔ ${pair[1]}`}
                className={`flex min-h-[36px] items-center rounded-xl px-2 text-[11px] font-semibold transition ${
                  selectedSolid3DInfo.swapLabels
                    ? 'bg-sky-500/20 text-sky-400'
                    : 'hover:bg-white/10 opacity-85'
                }`}
              >
                {pair[0]}↔{pair[1]}
              </button>
            );
          })()}

          <button
            type="button"
            onClick={() => onToggleSolid3DOption?.('autoHiddenDashed')}
            title="Bật/tắt nét khuất tự động"
            className={`flex min-h-[36px] items-center rounded-xl px-2 text-[11px] font-semibold transition ${
              selectedSolid3DInfo.autoHiddenDashed
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'hover:bg-white/10 opacity-75'
            }`}
          >
            Nét khuất
          </button>

          <button
            type="button"
            onClick={() => {
              onResetSolid3DDrawPending?.();
              if (solid3dDrawMode === 'none') {
                setSolid3DDrawMode('point');
                setConstructionPromptHint(SOLID3D_MODE_LABELS[0].hint);
              } else {
                setSolid3DDrawMode('none');
                setConstructionPromptHint(null);
              }
            }}
            title="Vẽ điểm, trung điểm, nối đoạn, trọng tâm, thiết diện trực tiếp lên khối 3D"
            className={`flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition ${
              solid3dDrawMode !== 'none'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
            }`}
          >
            <PenTool size={13} />
            <span>Vẽ trên 3D</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSolid3DOption?.('resetAngle')}
            title="Đặt lại góc nhìn 3D mặc định"
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl hover:bg-white/10"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onDelete}
        title="Xóa (Delete)"
        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-red-400 hover:bg-red-500/20"
      >
        <Trash2 size={17} />
      </button>
      </div>

      {selectedSolid3DInfo && solid3dDrawMode !== 'none' && (
        <div className="flex flex-wrap items-center justify-center gap-1 border-t border-current/15 pt-1.5">
          {SOLID3D_MODE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onResetSolid3DDrawPending?.();
                setSolid3DDrawMode(item.id);
                setConstructionPromptHint(item.hint);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                solid3dDrawMode === item.id
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'hover:bg-white/10 opacity-85'
              }`}
            >
              {item.label}
            </button>
          ))}

          <span className="mx-0.5 h-4 w-px bg-current/15" />

          {SOLID3D_DRAW_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSolid3DDrawColor(c)}
              title={`Chọn màu ${c}`}
              className={`h-4 w-4 rounded-full border transition ${
                solid3dDrawColor === c
                  ? 'scale-110 border-white ring-2 ring-amber-400'
                  : 'border-white/35 opacity-85 hover:opacity-100'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}

          <span className="mx-0.5 h-4 w-px bg-current/15" />

          {(
            [
              { id: 'auto', label: 'Tự động' },
              { id: 'solid', label: 'Nét liền' },
              { id: 'dashed', label: 'Nét đứt' },
            ] as { id: Solid3DEdgeDashMode; label: string }[]
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSolid3DDrawDash(d.id)}
              className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold transition ${
                solid3dDrawDash === d.id
                  ? 'bg-sky-500/25 text-sky-400'
                  : 'hover:bg-white/10 opacity-80'
              }`}
            >
              {d.label}
            </button>
          ))}

          {selectedSolid3DInfo.hasAttachments && (
            <>
              <button
                type="button"
                onClick={onUndoSolid3DAttachment}
                title="Hoàn tác nét 3D vừa vẽ"
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-400 hover:bg-white/10"
              >
                <Undo2 size={12} />
                <span>Hoàn tác 3D</span>
              </button>
              <button
                type="button"
                onClick={onClearSolid3DAttachments}
                title="Xóa hết các điểm/đoạn/thiết diện đã gắn lên khối 3D"
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/15"
              >
                <Eraser size={12} />
                <span>Xóa hết 3D</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              onResetSolid3DDrawPending?.();
              setSolid3DDrawMode('none');
              setConstructionPromptHint(null);
            }}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
          >
            <Check size={12} />
            <span>Xong</span>
          </button>
        </div>
      )}
    </div>
  );
};
