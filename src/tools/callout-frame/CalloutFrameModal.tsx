import React, { useEffect, useMemo, useState } from 'react';
import { Check, SquarePlus, X } from 'lucide-react';
import {
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  type CalloutFrameElement,
  type CalloutFrameStyle,
} from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { PROBLEM_ACCENT_SWATCHES } from '../latex-editor/latexProblemParser';
import {
  CALLOUT_PRESETS,
  CALLOUT_STYLE_OPTIONS,
  renderCalloutFramePreviewHtml,
} from './calloutFrameRenderer';

export interface CalloutFrameSubmitPayload {
  editingId?: string;
  title: string;
  color: string;
  style: CalloutFrameStyle;
  width: number;
  height: number;
  fillBackground: boolean;
}

interface CalloutFrameModalProps {
  open: boolean;
  editingElement: CalloutFrameElement | null;
  onClose: () => void;
  onSubmit: (payload: CalloutFrameSubmitPayload) => void;
}

const SIZE_PRESETS = [
  { id: 'sm', label: 'Nhỏ (360×170)', width: 360, height: 170 },
  { id: 'md', label: 'Vừa (520×230)', width: 520, height: 230 },
  { id: 'wide', label: 'Rộng khổ A4 (746×250)', width: A4_PAGE_WIDTH - 48, height: 250 },
];

export const CalloutFrameModal: React.FC<CalloutFrameModalProps> = ({
  open,
  editingElement,
  onClose,
  onSubmit,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [title, setTitle] = useState('Chú ý');
  const [color, setColor] = useState('#ea580c');
  const [style, setStyle] = useState<CalloutFrameStyle>('header-bar');
  const [width, setWidth] = useState(520);
  const [height, setHeight] = useState(230);
  const [fillBackground, setFillBackground] = useState(true);
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  useEffect(() => {
    if (!open) return;
    if (editingElement) {
      setTitle(editingElement.title ?? '');
      setColor(editingElement.color || '#650f12');
      setStyle(editingElement.style ?? 'header-bar');
      setWidth(Math.round(editingElement.width));
      setHeight(Math.round(editingElement.height));
      setFillBackground(editingElement.fillBackground !== false);
    } else {
      setTitle('Chú ý');
      setColor('#ea580c');
      setStyle('header-bar');
      setWidth(520);
      setHeight(230);
      setFillBackground(true);
    }
  }, [open, editingElement]);

  const stylePreviews = useMemo(() => {
    const map: Record<CalloutFrameStyle, string> = {
      'header-bar': '',
      'title-on-border': '',
      'left-bar': '',
      'dashed-border': '',
      'shadow-card': '',
      'corner-tag': '',
    };
    for (const opt of CALLOUT_STYLE_OPTIONS) {
      map[opt.id] = renderCalloutFramePreviewHtml(title, color, opt.id, fillBackground);
    }
    return map;
  }, [title, color, fillBackground]);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'border-white/15 bg-neutral-900 text-neutral-100'
    : 'border-slate-900/15 bg-white text-slate-900';

  const handleConfirm = (e?: React.FormEvent) => {
    e?.preventDefault();
    onSubmit({
      editingId: editingElement?.id,
      title: title.trim(),
      color: color.trim() || '#650f12',
      style,
      width: Math.max(160, Math.min(1200, width)),
      height: Math.max(80, Math.min(900, height)),
      fillBackground,
    });
    onClose();
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <form
        style={getModalDialogStyle(visible, targetFps)}
        onSubmit={handleConfirm}
        className={`flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${panelClass}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-current/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#650f12] text-white">
              <SquarePlus size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {editingElement ? 'Chỉnh sửa Khung ghi chú' : 'Chèn Khung viết bài & Ghi chú'}
              </h3>
              <p className="text-[11px] opacity-70">
                Chọn mẫu khung Chú ý, Lưu ý, Note, Phương pháp giải — sau đó dùng Bút hoặc Text viết trực tiếp vào khung
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-current/10"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Quick Presets */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-70">
              MẪU MỤC ĐÍCH NHANH
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CALLOUT_PRESETS.map((preset) => {
                const active =
                  title.trim().toLowerCase() === preset.title.toLowerCase() &&
                  style === preset.style &&
                  color.toLowerCase() === preset.color.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setTitle(preset.title);
                      setColor(preset.color);
                      setStyle(preset.style);
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'border-[#650f12] bg-[#650f12] text-white shadow-xs'
                        : 'border-current/20 hover:bg-current/10'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.color }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title + Color */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold opacity-80">Tiêu đề khung</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Để trống nếu chỉ lấy khung..."
                className="h-9 w-48 rounded-lg border border-current/20 bg-current/5 px-2.5 text-xs font-semibold outline-none focus:border-[#650f12]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PROBLEM_ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setColor(sw)}
                  style={{ backgroundColor: sw }}
                  title={sw}
                  className={`h-7 w-7 rounded-md transition ${
                    color.toLowerCase() === sw.toLowerCase()
                      ? 'ring-2 ring-current ring-offset-2'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                />
              ))}
              <label
                className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-current/20"
                title="Chọn màu tùy ý"
                style={{
                  background:
                    'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
                }}
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>

          {/* Size & Background Fill */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold opacity-80">Kích thước:</span>
              {SIZE_PRESETS.map((sz) => {
                const selected = Math.abs(width - sz.width) <= 8 && Math.abs(height - sz.height) <= 8;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => {
                      setWidth(sz.width);
                      setHeight(sz.height);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? 'border-[#650f12] bg-[#650f12]/10 font-semibold text-[#650f12]'
                        : 'border-current/15 hover:bg-current/5'
                    }`}
                  >
                    {sz.label}
                  </button>
                );
              })}
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium select-none">
              <input
                type="checkbox"
                checked={fillBackground}
                onChange={(e) => setFillBackground(e.target.checked)}
                className="h-4 w-4 rounded accent-[#650f12]"
              />
              <span>Có nền khung (tắt để hiện lưới)</span>
            </label>
          </div>

          {/* 6 Frame Style Cards */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-70">
              CHỌN KIỂU KHUNG
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CALLOUT_STYLE_OPTIONS.map((opt) => {
                const selected = style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={`flex flex-col items-stretch justify-between rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#650f12] bg-[#650f12]/5 ring-1 ring-[#650f12]/35'
                        : 'border-current/15 hover:border-current/35 hover:bg-current/5'
                    }`}
                  >
                    <div
                      className="pointer-events-none"
                      dangerouslySetInnerHTML={{ __html: stylePreviews[opt.id] }}
                    />
                    <div className="mt-2.5 flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold ${
                          selected ? (isDark ? 'text-rose-300' : 'text-[#650f12]') : 'opacity-80'
                        }`}
                      >
                        {opt.label}
                      </span>
                      {selected && (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#650f12] text-white">
                          <Check size={10} />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-current/10 px-5 py-3">
          <span className="text-[11px] opacity-65">
            Mẹo: Nhấp đúp vào khung trên bảng để đổi tiêu đề, màu hoặc kiểu khung bất cứ lúc nào.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-current/20 px-4 py-2 text-xs font-semibold hover:bg-current/10"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#650f12] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7d1418]"
            >
              {editingElement ? 'Cập nhật khung' : 'Chèn khung lên bảng'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
