import React, { useState } from 'react';
import { Download, FileArchive, FileImage, FileText, X } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../types/scene';
import { useAppStore } from '../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from './AnimatedSlidePopover';

import type { PngQualityScale } from '../tools/exporter/PngExporter';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  onExportPng: (
    scope: 'viewport' | 'full',
    printLightMode: boolean,
    qualityScale: PngQualityScale
  ) => Promise<void>;
  onExportPdf: () => Promise<void>;
  onExportMathboard: () => Promise<void>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  onExportPng,
  onExportPdf,
  onExportMathboard,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [pngScope, setPngScope] = useState<'viewport' | 'full'>('full');
  const [pngScale, setPngScale] = useState<PngQualityScale>(6);
  const [busy, setBusy] = useState(false);
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onPointerDown={onClose}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download size={19} className="text-rose-400" />
            <h2 className="text-base font-bold">Xuất Bài giảng & Chia sẻ</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-current/10"
          >
            <X size={19} />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Smart PDF Export */}
          <div className="space-y-2.5 rounded-xl border border-current/15 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FileText size={16} className="text-rose-400" />
                  <span>Xuất PDF Vector 100% — Phân trang thông minh</span>
                </div>
                <p className="mt-1 text-[11px] opacity-70">
                  Giữ nguyên khổ trang hiện tại, giữ nguyên nền & chi tiết Vector gốc của file PDF, nét viết, đồ thị và công thức.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => onExportPdf())}
                className="min-h-[38px] shrink-0 rounded-xl bg-[#6b1420] px-4 font-semibold text-white hover:bg-[#821828] disabled:opacity-50"
              >
                Xuất PDF
              </button>
            </div>
          </div>

          {/* PNG Export */}
          <div className="space-y-2.5 rounded-xl border border-current/15 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FileImage size={16} className="text-emerald-400" />
                <span>Xuất ảnh PNG siêu nét (High-DPI)</span>
              </div>
              <span className="text-[11px] opacity-65">Độ phân giải {pngScale}x</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { scale: 4 as PngQualityScale, label: '4x Nét' },
                  { scale: 6 as PngQualityScale, label: '6x Siêu nét' },
                  { scale: 8 as PngQualityScale, label: '8x Cực nét' },
                ]
              ).map((opt) => (
                <button
                  key={opt.scale}
                  type="button"
                  onClick={() => setPngScale(opt.scale)}
                  className={`min-h-[30px] flex-1 rounded-lg border text-[11px] font-medium ${
                    pngScale === opt.scale
                      ? isDark
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-emerald-600 bg-emerald-500/15 text-emerald-700'
                      : 'border-current/15 opacity-75'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPngScope('full')}
                className={`min-h-[36px] flex-1 rounded-lg border font-medium ${
                  pngScope === 'full'
                    ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                    : 'border-current/15 opacity-75'
                }`}
              >
                Toàn bộ bảng
              </button>
              <button
                type="button"
                onClick={() => setPngScope('viewport')}
                className={`min-h-[36px] flex-1 rounded-lg border font-medium ${
                  pngScope === 'viewport'
                    ? 'border-[#881337] bg-[#881337]/20 text-rose-400'
                    : 'border-current/15 opacity-75'
                }`}
              >
                Vùng đang xem
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(() => onExportPng(pngScope, false, pngScale))
                }
                className="min-h-[38px] rounded-xl bg-emerald-500 px-4 font-semibold text-white hover:bg-emerald-400 disabled:opacity-50"
              >
                Xuất PNG
              </button>
            </div>
          </div>

          {/* .mathboard ZIP Export */}
          <div className="flex items-center justify-between rounded-xl border border-current/15 p-3.5">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FileArchive size={16} className="text-amber-400" />
                <span>Tệp dự án .mathboard (Windows ↔ iPad)</span>
              </div>
              <div className="mt-0.5 text-[11px] opacity-70">
                Đóng gói toàn bộ nét vẽ vector và ảnh gốc thành 1 file nhẹ.
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(onExportMathboard)}
              className="min-h-[38px] shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
            >
              Lưu .mathboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
