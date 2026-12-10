import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardCopy, Plus, Trash2, X } from 'lucide-react';
import { copyCanvasToClipboard } from '../../core/utils/clipboardCopy';
import {
  BACKGROUND_PRESETS,
  type FunctionCurveConfig,
  type FunctionGraphData,
  type FunctionGraphElement,
} from '../../types/scene';
import { generateId } from '../../core/utils/bbox';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { compileFunctionExpression } from './evaluator';
import {
  computePaperAlignedGraphLayout,
  niceTickStep,
  renderFunctionGraphElement,
} from './renderer';

interface FunctionPlotterModalProps {
  open: boolean;
  editingElement: FunctionGraphElement | null;
  onClose: () => void;
  onSubmit: (payload: { data: FunctionGraphData; editingId?: string }) => void;
}

const CURVE_COLORS = ['#6b1420', '#38bdf8', '#4ade80', '#fde047', '#c084fc'];

function parseOptionalDomainBound(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const direct = Number(trimmed);
  if (Number.isFinite(direct)) return direct;
  const compiled = compileFunctionExpression(trimmed);
  if (!compiled.fn) return undefined;
  try {
    const val = compiled.fn.evaluate({ x: 0, e: Math.E, pi: Math.PI });
    return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
  } catch {
    return undefined;
  }
}

export const FunctionPlotterModal: React.FC<FunctionPlotterModalProps> = ({
  open,
  editingElement,
  onClose,
  onSubmit,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const axisColor = BACKGROUND_PRESETS[background.preset]?.defaultPenColor ?? '#f8fafc';

  const [functions, setFunctions] = useState<FunctionCurveConfig[]>([
    { id: 'fn_1', expression: 'x^3 - 3x + 1', color: '#6b1420' },
  ]);
  const [domainDrafts, setDomainDrafts] = useState<Record<string, { min: string; max: string }>>({});
  const [xMin, setXMin] = useState(-5);
  const [xMax, setXMax] = useState(5);
  const [yMin, setYMin] = useState(-5);
  const [yMax, setYMax] = useState(5);
  const [showGrid, setShowGrid] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [detectAsymptotes, setDetectAsymptotes] = useState(true);
  const [copied, setCopied] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  useEffect(() => {
    if (!open) return;
    if (editingElement) {
      const d = editingElement.data;
      setFunctions(d.functions.map((f) => ({ ...f })));
      const drafts: Record<string, { min: string; max: string }> = {};
      for (const f of d.functions) {
        drafts[f.id] = {
          min: typeof f.domainMin === 'number' && Number.isFinite(f.domainMin) ? String(f.domainMin) : '',
          max: typeof f.domainMax === 'number' && Number.isFinite(f.domainMax) ? String(f.domainMax) : '',
        };
      }
      setDomainDrafts(drafts);
      setXMin(d.xMin);
      setXMax(d.xMax);
      setYMin(d.yMin);
      setYMax(d.yMax);
      setShowGrid(d.showGrid);
      setShowLabels(d.showLabels);
      setDetectAsymptotes(d.detectAsymptotes);
    } else {
      const firstId = generateId('fn');
      setFunctions([{ id: firstId, expression: 'x^3 - 3x + 1', color: '#6b1420' }]);
      setDomainDrafts({ [firstId]: { min: '', max: '' } });
      setXMin(-5);
      setXMax(5);
      setYMin(-5);
      setYMax(5);
      setShowGrid(false);
      setShowLabels(false);
      setDetectAsymptotes(true);
    }
  }, [open, editingElement]);

  const previewLayout = computePaperAlignedGraphLayout(
    { xMin, xMax, yMin, yMax },
    background.gridSpacing,
    { x: 0, y: 0 }
  );

  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 520;
    const h = 270;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, w, h);

    if (xMax <= xMin || yMax <= yMin) return;

    const pad = 14;
    const spacing = Math.max(12, background.gridSpacing);
    const aligned = computePaperAlignedGraphLayout(
      { xMin, xMax, yMin, yMax },
      spacing,
      { x: 0, y: 0 }
    );
    const scale = Math.min((w - pad * 2) / aligned.width, (h - pad * 2) / aligned.height);
    const scaledW = aligned.width * scale;
    const scaledH = aligned.height * scale;
    const boxX = (w - scaledW) / 2;
    const boxY = (h - scaledH) / 2;
    const scaledSpacing = spacing * scale;

    const stepX = niceTickStep(xMax - xMin);
    const stepY = niceTickStep(yMax - yMin);
    const refTickX = Math.ceil(xMin / stepX) * stepX;
    const refTickY = Math.ceil(yMin / stepY) * stepY;
    const anchorX = boxX + ((refTickX - xMin) / (xMax - xMin)) * scaledW;
    const anchorY = boxY + scaledH - ((refTickY - yMin) / (yMax - yMin)) * scaledH;

    // Render paper background grid aligned to the graph's ticks
    const gridColor = BACKGROUND_PRESETS[background.preset]?.gridColor ?? '#94a3b8';
    if (background.gridType !== 'none' && scaledSpacing >= 4) {
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.fillStyle = gridColor;
      ctx.globalAlpha = background.gridOpacity;
      ctx.lineWidth = 1;
      const oxStart = anchorX - Math.ceil(anchorX / scaledSpacing) * scaledSpacing;
      const oyStart = anchorY - Math.ceil(anchorY / scaledSpacing) * scaledSpacing;
      if (background.gridType === 'square' || background.gridType === 'ruled') {
        ctx.beginPath();
        for (let gy = oyStart; gy <= h; gy += scaledSpacing) {
          const sy = Math.round(gy) + 0.5;
          ctx.moveTo(0, sy);
          ctx.lineTo(w, sy);
        }
        if (background.gridType === 'square') {
          for (let gx = oxStart; gx <= w; gx += scaledSpacing) {
            const sx = Math.round(gx) + 0.5;
            ctx.moveTo(sx, 0);
            ctx.lineTo(sx, h);
          }
        }
        ctx.stroke();
      } else if (background.gridType === 'dot') {
        ctx.beginPath();
        for (let gx = oxStart; gx <= w; gx += scaledSpacing) {
          for (let gy = oyStart; gy <= h; gy += scaledSpacing) {
            ctx.moveTo(gx + 1, gy);
            ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          }
        }
        ctx.fill();
      }
      ctx.restore();
    }

    renderFunctionGraphElement(
      ctx,
      {
        id: 'preview',
        type: 'function-graph',
        zIndex: 1,
        x: boxX,
        y: boxY,
        width: scaledW,
        height: scaledH,
        axisColor,
        data: { functions, xMin, xMax, yMin, yMax, showGrid, showLabels, detectAsymptotes },
        bbox: { minX: boxX, minY: boxY, maxX: boxX + scaledW, maxY: boxY + scaledH },
      },
      {
        paperGridType: background.gridType,
        paperGridSpacing: scaledSpacing,
      }
    );
  }, [
    open,
    functions,
    xMin,
    xMax,
    yMin,
    yMax,
    showGrid,
    showLabels,
    detectAsymptotes,
    background.color,
    background.preset,
    background.gridType,
    background.gridSpacing,
    background.gridOpacity,
    axisColor,
    mounted,
  ]);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleDomainInputChange = (
    fnId: string,
    idx: number,
    bound: 'min' | 'max',
    rawValue: string
  ) => {
    setDomainDrafts((prev) => ({
      ...prev,
      [fnId]: {
        min: bound === 'min' ? rawValue : (prev[fnId]?.min ?? ''),
        max: bound === 'max' ? rawValue : (prev[fnId]?.max ?? ''),
      },
    }));
    const parsed = parseOptionalDomainBound(rawValue);
    setFunctions((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              ...(bound === 'min' ? { domainMin: parsed } : { domainMax: parsed }),
            }
          : item
      )
    );
  };

  const addCurve = () => {
    const color = CURVE_COLORS[functions.length % CURVE_COLORS.length];
    const id = generateId('fn');
    setFunctions((prev) => [
      ...prev,
      { id, expression: '(2x - 1)/(x + 1)', color },
    ]);
    setDomainDrafts((prev) => ({ ...prev, [id]: { min: '', max: '' } }));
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
        className={`max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {editingElement ? 'Sửa Đồ thị Hàm số' : 'Vẽ Đồ thị Hàm số Tức thì'}
            </h2>
            <p className="text-xs opacity-65">
              Hỗ trợ đa thức, phân thức, mũ, logarit, lượng giác (ví dụ: <code>x^3 - 3x + 1</code>, <code>(2x-1)/(x+1)</code>, <code>sin(x)</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-current/10"
          >
            <X size={19} />
          </button>
        </div>

        {/* Function list */}
        <div className="mb-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] opacity-65">
            <span>Khoảng vẽ [từ ≤ x ≤ đến] (bỏ trống = theo x min, x max bên dưới) · Hàm y = f(x)</span>
          </div>
          {functions.map((fn, idx) => {
            const check = compileFunctionExpression(fn.expression);
            const draft = domainDrafts[fn.id] ?? {
              min:
                typeof fn.domainMin === 'number' && Number.isFinite(fn.domainMin)
                  ? String(fn.domainMin)
                  : '',
              max:
                typeof fn.domainMax === 'number' && Number.isFinite(fn.domainMax)
                  ? String(fn.domainMax)
                  : '',
            };
            const domainInvalid =
              typeof fn.domainMin === 'number' &&
              typeof fn.domainMax === 'number' &&
              fn.domainMin >= fn.domainMax;
            return (
              <div key={fn.id} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                  <input
                    type="color"
                    value={fn.color}
                    onChange={(e) =>
                      setFunctions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, color: e.target.value } : item
                        )
                      )
                    }
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent"
                  />
                  <div
                    title="Khoảng xác định / khoảng vẽ [từ ; đến] (bỏ trống = mặc định theo x min / x max ở dưới)"
                    className={`flex h-[40px] shrink-0 items-center gap-1 rounded-xl border px-2 ${
                      domainInvalid
                        ? 'border-rose-500/60 bg-rose-500/10'
                        : 'border-current/20 bg-current/5'
                    }`}
                  >
                    <input
                      type="text"
                      inputMode="decimal"
                      value={draft.min}
                      onChange={(e) => handleDomainInputChange(fn.id, idx, 'min', e.target.value)}
                      placeholder={String(xMin)}
                      aria-label="Khoảng xác định bắt đầu"
                      className="w-11 bg-transparent text-center font-mono text-xs outline-none placeholder:opacity-45"
                    />
                    <span className="select-none text-[11px] font-medium opacity-60">≤ x ≤</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={draft.max}
                      onChange={(e) => handleDomainInputChange(fn.id, idx, 'max', e.target.value)}
                      placeholder={String(xMax)}
                      aria-label="Khoảng xác định kết thúc"
                      className="w-11 bg-transparent text-center font-mono text-xs outline-none placeholder:opacity-45"
                    />
                  </div>
                  <span className="shrink-0 text-xs font-semibold opacity-70">y =</span>
                  <input
                    value={fn.expression}
                    onChange={(e) =>
                      setFunctions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, expression: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Nhập f(x)..."
                    className="min-h-[40px] min-w-[140px] flex-1 rounded-xl border border-current/20 bg-current/5 px-3 font-mono text-sm outline-none focus:border-[#9f1239]"
                  />
                  {functions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setFunctions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                {domainInvalid && (
                  <div className="pl-11 text-[11px] text-rose-400">
                    Khoảng vẽ không hợp lệ (giá trị bắt đầu phải nhỏ hơn kết thúc).
                  </div>
                )}
                {check.error && (
                  <div className="pl-11 text-[11px] text-rose-400">{check.error}</div>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={addCurve}
              className="flex min-h-[36px] items-center gap-1 rounded-xl border border-[#881337]/40 bg-[#881337]/15 px-3 text-xs font-medium text-rose-300"
            >
              <Plus size={14} /> Thêm đồ thị
            </button>
            <div className="flex flex-wrap gap-1.5">
              {['x^3 - 3x + 1', '(2x-1)/(x+1)', 'sin(x)', 'e^x', 'ln(x)', 'log_3(x)', 'sqrt(x)'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setFunctions((prev) =>
                      prev.map((f, i) => (i === 0 ? { ...f, expression: preset } : f))
                    )
                  }
                  className="rounded-lg border border-current/15 px-2 py-1 font-mono text-[11px] opacity-75 hover:border-[#9f1239] hover:opacity-100"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Viewport bounds & options */}
        <div className="mb-3 grid grid-cols-4 gap-2 text-xs">
          <label className="space-y-1">
            <span className="opacity-70">x min</span>
            <input
              type="number"
              value={xMin}
              onChange={(e) => setXMin(Number(e.target.value))}
              className="w-full rounded-lg border border-current/20 bg-current/5 px-2 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">x max</span>
            <input
              type="number"
              value={xMax}
              onChange={(e) => setXMax(Number(e.target.value))}
              className="w-full rounded-lg border border-current/20 bg-current/5 px-2 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">y min</span>
            <input
              type="number"
              value={yMin}
              onChange={(e) => setYMin(Number(e.target.value))}
              className="w-full rounded-lg border border-current/20 bg-current/5 px-2 py-1.5"
            />
          </label>
          <label className="space-y-1">
            <span className="opacity-70">y max</span>
            <input
              type="number"
              value={yMax}
              onChange={(e) => setYMax(Number(e.target.value))}
              className="w-full rounded-lg border border-current/20 bg-current/5 px-2 py-1.5"
            />
          </label>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
              className="h-4 w-4 accent-[#881337]"
            />
            <span>Lưới ô ly</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="h-4 w-4 accent-[#881337]"
            />
            <span>Đánh số trục</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={detectAsymptotes}
              onChange={(e) => setDetectAsymptotes(e.target.checked)}
              className="h-4 w-4 accent-[#881337]"
            />
            <span>Nhận diện tiệm cận (nét đứt)</span>
          </label>
          <span className="ml-auto rounded-md border border-current/15 bg-current/5 px-2 py-0.5 text-[11px] opacity-75">
            Khớp ô li giấy ({Math.max(12, background.gridSpacing)}px/ô · {Math.round(previewLayout.width)}×
            {Math.round(previewLayout.height)})
          </span>
        </div>

        <canvas
          ref={previewCanvasRef}
          className="mb-4 w-full rounded-xl border border-current/15"
          style={{ height: '270px' }}
        />

        <div className="flex flex-wrap justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (!previewCanvasRef.current) return;
              void copyCanvasToClipboard(previewCanvasRef.current).then((ok) => {
                if (ok) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }
              });
            }}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-current/20 px-4 text-xs font-semibold hover:bg-current/10"
          >
            {copied ? <Check size={15} className="text-emerald-400" /> : <ClipboardCopy size={15} />}
            <span>{copied ? 'Đã copy ảnh Đồ thị!' : 'Copy ảnh Đồ thị'}</span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-current/15 px-4 text-xs font-semibold hover:bg-current/10"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onSubmit({
                  data: {
                    functions,
                    xMin,
                    xMax,
                    yMin,
                    yMax,
                    showGrid,
                    showLabels,
                    detectAsymptotes,
                  },
                  editingId: editingElement?.id,
                });
                onClose();
              }}
              className="min-h-[42px] rounded-xl bg-[#6b1420] px-5 text-xs font-semibold text-white hover:bg-[#821828]"
            >
              {editingElement ? 'Cập nhật Đồ thị' : 'Dán lên bảng'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
