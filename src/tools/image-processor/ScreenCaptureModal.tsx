import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Download, RefreshCw, X } from 'lucide-react';
import { ScreenshotFrameIcon } from '../../components/ScreenshotFrameIcon';
import { writePngBlobToClipboard } from '../../core/utils/clipboardCopy';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { BACKGROUND_PRESETS } from '../../types/scene';

export interface CapturedScreenPayload {
  blob: Blob;
  width: number;
  height: number;
  copiedToClipboard: boolean;
}

interface ScreenCaptureModalProps {
  open: boolean;
  onClose: () => void;
  capturedScreen: CapturedScreenPayload | null;
  capturing: boolean;
  captureError: string | null;
  onRetakeScreen: () => void;
  onCapturedImage: (blob: Blob, width: number, height: number) => void;
}

export const ScreenCaptureModal: React.FC<ScreenCaptureModalProps> = ({
  open,
  onClose,
  capturedScreen,
  capturing,
  captureError,
  onRetakeScreen,
  onCapturedImage,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [clipboardCopied, setClipboardCopied] = useState(false);
  const [dragBox, setDragBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(
    null
  );

  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!open || !capturedScreen) {
      setDragBox(null);
      setClipboardCopied(false);
      setSnapshotUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    const url = URL.createObjectURL(capturedScreen.blob);
    setSnapshotUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setClipboardCopied(capturedScreen.copiedToClipboard);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [open, capturedScreen]);

  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleSaveToDevice = async () => {
    if (!capturedScreen) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const filename = `ChalkFlow-screen-${stamp}.png`;

    const url = URL.createObjectURL(capturedScreen.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyClipboard = async () => {
    if (!capturedScreen) return;
    const ok = await writePngBlobToClipboard(capturedScreen.blob);
    setClipboardCopied(ok);
  };

  const commitCropToBoard = async (norm?: { x: number; y: number; w: number; h: number }) => {
    if (!capturedScreen) return;
    if (!norm) {
      onCapturedImage(capturedScreen.blob, capturedScreen.width, capturedScreen.height);
      onClose();
      return;
    }

    const img = imgRef.current;
    if (!img) return;
    const sx = Math.floor(norm.x * capturedScreen.width);
    const sy = Math.floor(norm.y * capturedScreen.height);
    const sw = Math.max(16, Math.floor(norm.w * capturedScreen.width));
    const sh = Math.max(16, Math.floor(norm.h * capturedScreen.height));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob) {
      await writePngBlobToClipboard(blob);
      onCapturedImage(blob, sw, sh);
      onClose();
    }
  };

  const selectionRect = dragBox
    ? {
        left: Math.min(dragBox.x0, dragBox.x1),
        top: Math.min(dragBox.y0, dragBox.y1),
        width: Math.abs(dragBox.x1 - dragBox.x0),
        height: Math.abs(dragBox.y1 - dragBox.y0),
      }
    : null;

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onPointerDown={onClose}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        className={`flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border p-4 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
              <ScreenshotFrameIcon size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold">Ảnh chụp màn hình ChalkFlow</h2>
              <p className="text-[11px] opacity-65">
                {capturedScreen
                  ? `Độ phân giải siêu nét ${capturedScreen.width} × ${capturedScreen.height} px · Kéo khung nếu muốn cắt dán lên bảng`
                  : 'Đang chụp màn hình hiện tại của bảng...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-current/10"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Clipboard status banner */}
        {capturedScreen && (
          <div
            className={`mb-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
              clipboardCopied
                ? isDark
                  ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-emerald-500/35 bg-emerald-50 text-emerald-800'
                : isDark
                  ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
                  : 'border-amber-500/35 bg-amber-50 text-amber-800'
            }`}
          >
            <span className="flex items-center gap-1.5 font-medium">
              {clipboardCopied ? (
                <>
                  <Check size={14} className="shrink-0" />
                  Đã lưu ảnh siêu nét vào bộ nhớ tạm của máy (có thể Ctrl+V ngay)
                </>
              ) : (
                <>Chưa thể tự ghi vào bộ nhớ tạm — bấm "Chép bộ nhớ tạm" bên dưới để sao chép.</>
              )}
            </span>
          </div>
        )}

        {captureError && (
          <div className="mb-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
            {captureError}
          </div>
        )}

        {capturing || !snapshotUrl ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-current/20 p-6 text-center">
            <ScreenshotFrameIcon size={32} className="mb-2 opacity-60" />
            <p className="text-xs opacity-75">
              {capturing ? 'Đang kết xuất ảnh chụp màn hình siêu nét...' : 'Chưa có ảnh chụp.'}
            </p>
          </div>
        ) : (
          <div className="relative flex-1 overflow-auto rounded-xl border border-current/15 bg-black/25 p-1">
            <div className="relative mx-auto inline-block">
              <img
                ref={imgRef}
                src={snapshotUrl}
                alt="Ảnh chụp màn hình hiện tại của ứng dụng"
                draggable={false}
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const y = e.clientY - rect.top;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragBox({ x0: x, y0: y, x1: x, y1: y });
                }}
                onPointerMove={(e) => {
                  if (!dragBox) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  setDragBox({
                    ...dragBox,
                    x1: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
                    y1: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
                  });
                }}
                onPointerUp={(e) => {
                  if (!dragBox) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const minX = Math.min(dragBox.x0, dragBox.x1);
                  const minY = Math.min(dragBox.y0, dragBox.y1);
                  const w = Math.abs(dragBox.x1 - dragBox.x0);
                  const h = Math.abs(dragBox.y1 - dragBox.y0);
                  setDragBox(null);
                  if (w >= 16 && h >= 16) {
                    void commitCropToBoard({
                      x: minX / rect.width,
                      y: minY / rect.height,
                      w: w / rect.width,
                      h: h / rect.height,
                    });
                  }
                }}
                className="block max-h-[58vh] w-auto cursor-crosshair select-none rounded-lg"
              />
              {selectionRect && (
                <div
                  className="pointer-events-none absolute border-2 border-[#be123c] bg-[#be123c]/20"
                  style={{
                    left: `${selectionRect.left}px`,
                    top: `${selectionRect.top}px`,
                    width: `${selectionRect.width}px`,
                    height: `${selectionRect.height}px`,
                  }}
                />
              )}
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={capturing}
            onClick={onRetakeScreen}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-current/15 px-3 text-xs font-semibold hover:bg-current/10 disabled:opacity-50"
          >
            <RefreshCw size={14} className={capturing ? 'animate-spin' : ''} />
            Chụp lại
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!capturedScreen || capturing}
              onClick={() => void handleCopyClipboard()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-current/15 px-3.5 text-xs font-semibold hover:bg-current/10 disabled:opacity-50"
            >
              <ClipboardCopy size={14} />
              {clipboardCopied ? 'Chép lại bộ nhớ tạm' : 'Chép bộ nhớ tạm'}
            </button>
            <button
              type="button"
              disabled={!capturedScreen || capturing}
              onClick={() => void commitCropToBoard()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-current/15 px-3.5 text-xs font-semibold hover:bg-current/10 disabled:opacity-50"
            >
              Dán lên bảng
            </button>
            <button
              type="button"
              disabled={!capturedScreen || capturing}
              onClick={() => void handleSaveToDevice()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#6b1420] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#821828] disabled:opacity-50"
            >
              <Download size={15} />
              Lưu về máy (.png)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
