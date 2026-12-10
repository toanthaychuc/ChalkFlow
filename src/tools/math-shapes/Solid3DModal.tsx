import React, { useEffect, useRef, useState } from 'react';
import { Box, Check, ClipboardCopy, RotateCcw, X } from 'lucide-react';
import { copyCanvasToClipboard } from '../../core/utils/clipboardCopy';
import { BACKGROUND_PRESETS, type GeometryElement } from '../../types/scene';
import { renderGeometryElement } from '../../core/canvas-engine/ElementRenderer';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import {
  buildProjectedSolid3D,
  SOLID_3D_OPTIONS,
  type Solid3DKind,
} from './Solid3DBuilder';

interface Solid3DModalProps {
  open: boolean;
  onClose: () => void;
  onInsertSolid: (el: GeometryElement) => void;
}

export const Solid3DModal: React.FC<Solid3DModalProps> = ({
  open,
  onClose,
  onInsertSolid,
}) => {
  const { background } = useAppStore();
  const preset = BACKGROUND_PRESETS[background.preset];
  const isDark = preset?.isDark ?? true;
  const inkColor = preset?.defaultPenColor ?? '#f8fafc';

  const [kind, setKind] = useState<Solid3DKind>('pyramid-quad');
  const [yaw, setYaw] = useState(0.55);
  const [pitch, setPitch] = useState(0.32);
  const [showLabels, setShowLabels] = useState(true);
  const [autoHiddenDashed, setAutoHiddenDashed] = useState(true);
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  useEffect(() => {
    if (!open || !mounted || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 380;
    const h = 280;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, w, h);

    const previewGeo = buildProjectedSolid3D({
      kind,
      cx: w / 2,
      cy: h / 2 + 6,
      scale: 92,
      yaw,
      pitch,
      color: inkColor,
      strokeWidth: 2.5,
      zIndex: 1,
      showLabels,
      autoHiddenDashed,
    });
    renderGeometryElement(ctx, previewGeo);
    ctx.restore();
  }, [open, mounted, kind, yaw, pitch, showLabels, autoHiddenDashed, background.color, inkColor]);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleInsert = () => {
    const el = buildProjectedSolid3D({
      kind,
      cx: 0,
      cy: 0,
      scale: 120,
      yaw,
      pitch,
      color: inkColor,
      strokeWidth: 2.8,
      zIndex: 1,
      showLabels,
      autoHiddenDashed,
    });
    onInsertSolid(el);
    onClose();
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
        className={`w-full max-w-xl rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Box size={19} className="text-rose-400" />
            <div>
              <h2 className="text-base font-bold">Hình không gian 3D xoay tương tác</h2>
              <p className="text-xs opacity-65">
                Kéo trên khung xem trước để xoay góc nhìn — nét khuất tự động chuyển nét đứt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-current/10"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {SOLID_3D_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setKind(opt.id)}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                kind === opt.id
                  ? 'border-[#9f1239] bg-[#6b1420] text-white'
                  : 'border-current/15 hover:bg-current/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative mb-3 overflow-hidden rounded-xl border border-current/15">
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
              setYaw(dragRef.current.yaw + dx * 0.012);
              setPitch(Math.max(-1.2, Math.min(1.2, dragRef.current.pitch + dy * 0.012)));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            className="mx-auto block h-[280px] w-[380px] max-w-full cursor-grab active:cursor-grabbing"
          />
          <button
            type="button"
            onClick={() => {
              setYaw(0.55);
              setPitch(0.32);
            }}
            title="Đặt lại góc nhìn"
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-black/45 text-white hover:bg-black/65"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-4 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={autoHiddenDashed}
              onChange={(e) => setAutoHiddenDashed(e.target.checked)}
              className="accent-[#881337]"
            />
            <span>Tự động nét khuất (nét đứt)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="accent-[#881337]"
            />
            <span>Hiện tên đỉnh (S, A, B, C...)</span>
          </label>
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (!canvasRef.current) return;
              void copyCanvasToClipboard(canvasRef.current).then((ok) => {
                if (ok) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }
              });
            }}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-current/20 px-4 text-xs font-semibold hover:bg-current/10"
          >
            {copied ? <Check size={15} className="text-emerald-400" /> : <ClipboardCopy size={15} />}
            <span>{copied ? 'Đã copy ảnh 3D!' : 'Copy ảnh 3D'}</span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-current/15 px-4 text-xs font-semibold hover:bg-current/10"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleInsert}
              className="min-h-[40px] rounded-xl bg-[#6b1420] px-5 text-xs font-semibold text-white hover:bg-[#821828]"
            >
              Đặt hình vector lên bảng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
