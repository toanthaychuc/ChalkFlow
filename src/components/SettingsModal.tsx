import React from 'react';
import { Check, ChevronDown, Gauge, MousePointer, PenTool, X } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../types/scene';
import type { TargetFps } from '../types/storage';
import { DEFAULT_SHORTCUTS, type ShortcutAction } from '../types/tools';
import { useAppStore } from '../store/useAppStore';
import { PressureProbeCard } from './PressureProbeCard';
import { normalizeKeyCombo } from '../core/input-handler/KeyboardManager';
import {
  PEN_CURSOR_CATEGORIES,
  PEN_CURSOR_PRESETS,
  getPenCursorPreset,
  getPenCursorPreviewUri,
} from '../core/utils/penCursors';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
} from './AnimatedSlidePopover';

const FPS_OPTIONS: { fps: TargetFps; badge: string; desc: string }[] = [
  { fps: 120, badge: 'Siêu mượt', desc: 'Tối đa cho Wacom & iPad 120Hz' },
  { fps: 90, badge: 'Cân bằng', desc: 'Mượt cao & giảm tải GPU' },
  { fps: 60, badge: 'Tiết kiệm pin', desc: 'Giảm tiêu thụ pin tối đa' },
];

const SHORTCUT_LABELS: { action: ShortcutAction; label: string }[] = [
  { action: 'toolPen', label: 'Bút mực' },
  { action: 'toolHighlighter', label: 'Bút dạ quang' },
  { action: 'toolEraser', label: 'Tẩy' },
  { action: 'toolLasso', label: 'Lasso khoanh chọn' },
  { action: 'toolLaser', label: 'Con trỏ Laser' },
  { action: 'undo', label: 'Hoàn tác (Undo)' },
  { action: 'redo', label: 'Làm lại (Redo)' },
  { action: 'slot1', label: 'Ô màu 1' },
  { action: 'slot2', label: 'Ô màu 2' },
  { action: 'slot3', label: 'Ô màu 3' },
  { action: 'slot4', label: 'Ô màu 4' },
  { action: 'slot5', label: 'Ô màu 5' },
  { action: 'slot6', label: 'Ô màu 6' },
];

export const SettingsModal: React.FC = () => {
  const {
    settingsOpen,
    setSettingsOpen,
    palmRejection,
    setPalmRejection,
    multiPenMode,
    setMultiPenMode,
    stylusBarrelAction,
    setStylusBarrelAction,
    scribbleEraseEnabled,
    setScribbleEraseEnabled,
    shortcuts,
    setShortcuts,
    autoSmartInvertOnDark,
    setAutoSmartInvertOnDark,
    targetFps,
    setTargetFps,
    penCursorStyle,
    setPenCursorStyle,
    pressureEnabled,
    setPressureEnabled,
    pressureSensitivity,
    setPressureSensitivity,
    background,
  } = useAppStore();

  const [capturing, setCapturing] = React.useState<ShortcutAction | null>(null);
  const [shortcutSavedFlash, setShortcutSavedFlash] = React.useState(false);
  const [cursorSectionOpen, setCursorSectionOpen] = React.useState(false);
  const { mounted, visible } = useSlidePresence(settingsOpen, 200);
  const activeCursorPreset = getPenCursorPreset(penCursorStyle);

  React.useEffect(() => {
    if (!settingsOpen && capturing !== null) {
      setCapturing(null);
    }
  }, [settingsOpen, capturing]);

  React.useEffect(() => {
    if (!capturing) return;
    const onCaptureKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        setCapturing(null);
        return;
      }
      const combo = normalizeKeyCombo(e);
      if (!combo) return;
      const latest = useAppStore.getState().shortcuts;
      setShortcuts({ ...latest, [capturing]: combo });
      setCapturing(null);
      setShortcutSavedFlash(true);
    };
    window.addEventListener('keydown', onCaptureKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onCaptureKeyDown, true);
    };
  }, [capturing, setShortcuts]);

  React.useEffect(() => {
    if (!shortcutSavedFlash) return;
    const timer = window.setTimeout(() => setShortcutSavedFlash(false), 1800);
    return () => window.clearTimeout(timer);
  }, [shortcutSavedFlash]);

  if (!mounted) return null;

  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onPointerDown={() => setSettingsOpen(false)}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        className={`max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Cài đặt ChalkFlow</h2>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5">
          {/* Frame Rate / Battery Mode */}
          <div className="rounded-xl border border-current/15 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Gauge size={16} className="text-[#881337]" />
                <span>Độ mượt hiển thị (FPS)</span>
              </div>
              <span className="rounded-full bg-[#881337]/15 px-2 py-0.5 text-[11px] font-bold text-[#881337]">
                {targetFps} FPS
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FPS_OPTIONS.map((opt) => {
                const active = targetFps === opt.fps;
                return (
                  <button
                    key={opt.fps}
                    type="button"
                    onClick={() => setTargetFps(opt.fps)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#881337] bg-[#881337]/15 ring-1 ring-[#881337]/30'
                        : 'border-current/15 opacity-80 hover:bg-current/5 hover:opacity-100'
                    }`}
                  >
                    <div className="flex w-full items-baseline justify-between gap-1.5">
                      <span
                        className={`whitespace-nowrap text-sm font-bold tabular-nums ${
                          active ? (isDark ? 'text-rose-300' : 'text-[#6b1420]') : ''
                        }`}
                      >
                        {opt.fps} FPS
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-[10px] font-semibold opacity-75">
                        {opt.badge}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] leading-snug opacity-70">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-[11px] opacity-65">
              Tốc độ thực tế phụ thuộc tần số quét màn hình (trên iPad Pro Safari: vào{' '}
              <span className="font-medium">Cài đặt → Safari → Nâng cao → Feature Flags</span> và
              tắt <span className="font-mono text-[10px]">Prefer Page Rendering Updates near 60fps</span>{' '}
              để đạt trọn 120Hz).
            </div>
          </div>

          {/* Collapsible Pen Writing Cursor Picker */}
          <div className="rounded-xl border border-current/15 p-3.5">
            <button
              type="button"
              onClick={() => setCursorSectionOpen((o) => !o)}
              aria-expanded={cursorSectionOpen}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-2">
                <MousePointer size={16} className="shrink-0 text-[#881337]" />
                <div>
                  <div className="text-sm font-semibold">Con trỏ chuột khi đang viết</div>
                  <div className="text-[11px] opacity-65">
                    Thay dấu cộng mặc định bằng bút, mũi tên hoặc hình nghệ thuật ({PEN_CURSOR_PRESETS.length} mẫu)
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full border border-current/15 bg-current/5 px-2.5 py-1 text-[11px] font-semibold">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md ${
                      isDark ? 'bg-white/15' : 'bg-slate-200/80'
                    }`}
                  >
                    <img
                      src={getPenCursorPreviewUri(activeCursorPreset.id)}
                      alt=""
                      className="h-4 w-4 object-contain"
                    />
                  </span>
                  <span className="max-w-[110px] truncate">{activeCursorPreset.label}</span>
                </span>
                <ChevronDown
                  size={16}
                  className={`opacity-70 transition-transform duration-200 ${
                    cursorSectionOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {cursorSectionOpen && (
              <div className="mt-3 max-h-[340px] space-y-3.5 overflow-y-auto border-t border-current/10 pt-3 pr-1">
                {PEN_CURSOR_CATEGORIES.map((cat) => {
                  const items = PEN_CURSOR_PRESETS.filter((p) => p.category === cat.id);
                  return (
                    <div key={cat.id}>
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                        {cat.label}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {items.map((preset) => {
                          const selected = activeCursorPreset.id === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setPenCursorStyle(preset.id)}
                              className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition ${
                                selected
                                  ? 'border-[#881337] bg-[#881337]/15 ring-1 ring-[#881337]/35'
                                  : 'border-current/15 opacity-85 hover:bg-current/5 hover:opacity-100'
                              }`}
                            >
                              {selected && (
                                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#881337] text-white">
                                  <Check size={10} strokeWidth={3} />
                                </span>
                              )}
                              <span
                                className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                                  isDark ? 'bg-white/15' : 'bg-slate-100'
                                }`}
                              >
                                <img
                                  src={getPenCursorPreviewUri(preset.id)}
                                  alt={preset.label}
                                  className="h-8 w-8 object-contain"
                                />
                              </span>
                              <span className="line-clamp-2 text-[11px] font-medium leading-tight">
                                {preset.label}
                              </span>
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

          {/* Stylus Pressure Sensitivity Section */}
          <div className="space-y-3 rounded-xl border border-current/15 p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <PenTool size={16} className="shrink-0 text-[#881337]" />
                <div>
                  <div className="text-sm font-semibold">Cảm ứng lực nhấn khi viết (Pressure)</div>
                  <div className="mt-0.5 text-xs opacity-70">
                    Ấn nhẹ nét mảnh, ấn mạnh nét đậm (dùng với Wacom / Apple Pencil)
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={pressureEnabled}
                onChange={(e) => setPressureEnabled(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#881337]"
              />
            </label>

            {pressureEnabled && (
              <>
                <div className="h-px bg-current/10" />
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium opacity-85">Độ nhạy lực nhấn (Biên độ mảnh – đậm)</span>
                    <span
                      className={`font-bold tabular-nums ${
                        isDark ? 'text-rose-300' : 'text-[#881337]'
                      }`}
                    >
                      {Math.round(pressureSensitivity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={100}
                    step={5}
                    value={Math.round(pressureSensitivity * 100)}
                    onChange={(e) => setPressureSensitivity(Number(e.target.value) / 100)}
                    className="w-full accent-[#881337]"
                  />
                  <div className="mt-1 flex justify-between text-[10px] opacity-60">
                    <span>Nhẹ (Ít biến thiên)</span>
                    <span>Chuẩn (80%)</span>
                    <span>Rất rõ (100%)</span>
                  </div>
                </div>

                <PressureProbeCard isDark={isDark} />
              </>
            )}
          </div>

          {/* iPadOS Palm Rejection */}
          <div className="space-y-3 rounded-xl border border-current/15 p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  Palm Rejection (Chỉ vẽ bằng bút trên iPad)
                </div>
                <div className="mt-0.5 text-xs opacity-70">
                  Bút vẽ (Apple Pencil) để viết; ngón tay dùng kéo bảng, chụm phóng to thu nhỏ, chạm để chọn đối tượng như chuột phải, chạm đúp để phóng vừa trang giấy / quay lại, và kéo/đổi kích thước đối tượng đang chọn (chạm ra ngoài để bỏ chọn).
                </div>
              </div>
              <input
                type="checkbox"
                checked={palmRejection}
                onChange={(e) => setPalmRejection(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#881337]"
              />
            </label>

            <div className="h-px bg-current/10" />

            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  Nhiều bút viết cùng lúc (Nhiều học sinh lên bảng)
                </div>
                <div className="mt-0.5 text-xs opacity-70">
                  Cho phép nhiều học sinh dùng ngón tay hoặc nhiều bút viết song song cùng lúc trên bảng tương tác (dùng công cụ Bàn tay để cuộn trang).
                </div>
              </div>
              <input
                type="checkbox"
                checked={multiPenMode}
                onChange={(e) => setMultiPenMode(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-emerald-600"
              />
            </label>

            <div className="h-px bg-current/10" />

            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  Xoáy tô vào đối tượng để xóa nhanh
                </div>
                <div className="mt-0.5 text-xs opacity-70">
                  Khi đang viết bằng bút, xoáy tròn hoặc gạch tô qua lại trực tiếp lên nét chữ hay hình để xóa nhanh mà không cần đổi sang Tẩy.
                </div>
              </div>
              <input
                type="checkbox"
                checked={scribbleEraseEnabled}
                onChange={(e) => setScribbleEraseEnabled(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#881337]"
              />
            </label>

            <div className="h-px bg-current/10" />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-semibold">Phím tắt nút thân bút (Stylus)</div>
                <div className="mt-0.5 text-xs opacity-70">
                  Áp dụng khi nhấn nút thân bút (Wacom / bút hỗ trợ PointerEvent). Lưu ý: trên iPad Safari PWA, iPadOS tự giữ thao tác gõ/bóp thân Apple Pencil ở cấp hệ thống và không gửi sự kiện cho trình duyệt web; tính năng nghiêng bút, lực nhấn và Hover vẫn hoạt động đầy đủ.
                </div>
              </div>
              <select
                value={stylusBarrelAction}
                onChange={(e) =>
                  setStylusBarrelAction(
                    e.target.value as 'eraser' | 'lasso' | 'highlighter' | 'none'
                  )
                }
                className="shrink-0 rounded-lg border border-current/20 bg-transparent px-2.5 py-1.5 text-xs font-medium outline-none"
              >
                <option value="eraser" className="bg-neutral-900 text-white">
                  Tẩy nhanh
                </option>
                <option value="lasso" className="bg-neutral-900 text-white">
                  Chọn / Khoanh vùng
                </option>
                <option value="highlighter" className="bg-neutral-900 text-white">
                  Bút nhớ dòng
                </option>
                <option value="none" className="bg-neutral-900 text-white">
                  Tắt
                </option>
              </select>
            </div>

            <div className="h-px bg-current/10" />

            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">
                  Tự động áp dụng Smart Invert khi đang dùng nền tối
                </div>
                <div className="mt-0.5 text-xs opacity-70">
                  Ảnh đề bài dán từ Clipboard hoặc cắt từ PDF tự động tách nền trắng và chuyển sang chữ sáng dịu mắt.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoSmartInvertOnDark}
                onChange={(e) => setAutoSmartInvertOnDark(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#881337]"
              />
            </label>
          </div>

          {/* Windows Shortcuts */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider opacity-70">
                Phím tắt Windows (Bấm vào ô để đổi phím)
              </div>
              <div className="flex items-center gap-2">
                {shortcutSavedFlash && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <Check size={12} />
                    Đã lưu
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCapturing(null);
                    setShortcuts({ ...DEFAULT_SHORTCUTS });
                    setShortcutSavedFlash(true);
                  }}
                  className="rounded-lg border border-current/15 px-2 py-0.5 text-[11px] font-medium opacity-75 transition hover:bg-current/10 hover:opacity-100"
                >
                  Mặc định
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SHORTCUT_LABELS.map(({ action, label }) => {
                const isCapturing = capturing === action;
                return (
                  <div
                    key={action}
                    className="flex items-center justify-between rounded-xl border border-current/15 px-3 py-2 text-xs"
                  >
                    <span className="opacity-85">{label}</span>
                    <button
                      type="button"
                      onClick={() => setCapturing(isCapturing ? null : action)}
                      className={`min-w-[68px] rounded-lg px-2 py-1 font-mono text-[11px] uppercase ${
                        isCapturing
                          ? 'bg-[#6b1420] text-white'
                          : 'bg-current/10 hover:bg-current/20'
                      }`}
                    >
                      {isCapturing ? 'Nhấn phím...' : shortcuts[action]}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 text-[11px] opacity-65">
              Phím giữ nhanh: <kbd className="rounded bg-current/10 px-1">Space</kbd> + Kéo để di chuyển bảng •{' '}
              <kbd className="rounded bg-current/10 px-1">Alt</kbd> khi vẽ để tạo nét đứt •{' '}
              <kbd className="rounded bg-current/10 px-1">Ctrl + V</kbd> dán ảnh/chữ.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
