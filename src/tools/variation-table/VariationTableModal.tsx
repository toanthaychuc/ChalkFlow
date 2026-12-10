import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ClipboardCopy, Loader2, Minus, Plus, X } from 'lucide-react';
import { copyCanvasToClipboard, copyTextToClipboard } from '../../core/utils/clipboardCopy';
import {
  BACKGROUND_PRESETS,
  type VariationTableData,
  type VariationTableElement,
} from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { compileTikzCode } from '../latex-editor/tikzCompilerClient';
import {
  buildTkzTabLatex,
  createDefaultVariationData,
  createRationalVariationPreset,
  trendFromSign,
} from './parser';
import { renderVariationTableElement } from './renderer';

export interface VariationSubmitPayload {
  data: VariationTableData;
  compiledSvg?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  editingId?: string;
}

interface VariationTableModalProps {
  open: boolean;
  editingElement: VariationTableElement | null;
  onClose: () => void;
  onSubmit: (payload: VariationSubmitPayload) => void;
}

export const VariationTableModal: React.FC<VariationTableModalProps> = ({
  open,
  editingElement,
  onClose,
  onSubmit,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const textColor = BACKGROUND_PRESETS[background.preset]?.defaultPenColor ?? '#f8fafc';

  const [data, setData] = useState<VariationTableData>(() => createDefaultVariationData('variation'));
  const [compiledSvg, setCompiledSvg] = useState<string | null>(null);
  const [svgDims, setSvgDims] = useState<{ width: number; height: number } | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedTex, setCopiedTex] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  useEffect(() => {
    if (!open) return;
    if (editingElement) {
      setData(JSON.parse(JSON.stringify(editingElement.data)) as VariationTableData);
      setCompiledSvg(editingElement.compiledSvg ?? null);
      setSvgDims(
        editingElement.compiledSvg
          ? { width: editingElement.width, height: editingElement.height }
          : null
      );
    } else {
      setData(createDefaultVariationData('variation'));
      setCompiledSvg(null);
      setSvgDims(null);
    }
  }, [open, editingElement]);

  const tkzCode = useMemo(() => buildTkzTabLatex(data), [data]);

  // Auto-compile authentic LaTeX tkz-tab SVG whenever table data changes
  useEffect(() => {
    if (!open || !tkzCode) return;
    let cancelled = false;
    setCompiling(true);
    const timer = window.setTimeout(() => {
      void compileTikzCode(tkzCode)
        .then((res) => {
          if (cancelled) return;
          setCompiledSvg(res.svg);
          setSvgDims({ width: res.width, height: res.height });
        })
        .catch(() => {
          if (cancelled) return;
          setCompiledSvg(null);
          setSvgDims(null);
        })
        .finally(() => {
          if (!cancelled) setCompiling(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, tkzCode]);

  // Canvas preview renders immediately & acts as fallback when TeX server is offline
  useEffect(() => {
    if (!open) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = 560;
    const h = data.kind === 'sign' ? 120 : 210;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, w, h);

    renderVariationTableElement(ctx, {
      id: 'preview',
      type: 'variation-table',
      zIndex: 1,
      x: 16,
      y: 12,
      width: w - 32,
      height: h - 24,
      color: textColor,
      data,
      bbox: { minX: 0, minY: 0, maxX: w, maxY: h },
    });
  }, [open, mounted, data, background.color, textColor]);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const isFxMode =
    data.yLabel.trim().toLowerCase().startsWith('f(') ||
    data.yPrimeLabel.trim().toLowerCase().startsWith("f'(");

  const setFunctionStyle = (style: 'y' | 'fx') => {
    setData((d) => {
      if (style === 'fx') {
        return {
          ...d,
          yPrimeLabel: d.kind === 'sign' ? 'f(x)' : "f'(x)",
          yLabel: 'f(x)',
        };
      }
      return {
        ...d,
        yPrimeLabel: "y'",
        yLabel: 'y',
      };
    });
  };

  const addColumn = () => {
    setData((prev) => {
      const insertAt = prev.columns.length - 1;
      const nextCols = [
        ...prev.columns.slice(0, insertAt),
        { xText: '0', yPrimeAtX: '0' as const, yText: '0' },
        ...prev.columns.slice(insertAt),
      ];
      const nextIntervals = [
        ...prev.intervals,
        { sign: '+' as const, trend: 'up' as const },
      ];
      return { ...prev, columns: nextCols, intervals: nextIntervals };
    });
  };

  const removeLastInnerColumn = () => {
    setData((prev) => {
      if (prev.columns.length <= 2) return prev;
      const removeAt = prev.columns.length - 2;
      const nextCols = prev.columns.filter((_, i) => i !== removeAt);
      const nextIntervals = prev.intervals.slice(0, -1);
      return { ...prev, columns: nextCols, intervals: nextIntervals };
    });
  };

  const handleSave = async () => {
    let finalSvg = compiledSvg ?? undefined;
    let finalDims = svgDims;
    if (!finalSvg && tkzCode) {
      setCompiling(true);
      try {
        const res = await compileTikzCode(tkzCode);
        finalSvg = res.svg;
        finalDims = { width: res.width, height: res.height };
      } catch {
        // Fallback smoothly to offline canvas BBT
      } finally {
        setCompiling(false);
      }
    }
    onSubmit({
      data,
      compiledSvg: finalSvg,
      naturalWidth: finalDims?.width,
      naturalHeight: finalDims?.height,
      editingId: editingElement?.id,
    });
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
        className={`max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {editingElement ? 'Sửa Bảng biến thiên / Xét dấu' : 'Tạo Bảng biến thiên & Xét dấu'}
            </h2>
            <p className="text-xs opacity-65">
              Nhập nhanh: <code>-vc</code> → −∞, <code>+vc</code> → +∞, <code>1/2</code> → phân số,{' '}
              <code>||</code> → không xác định (ví dụ <code>+vc || -vc</code>).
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

        {/* Mode, Notation (y vs f(x)) & Presets */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setData((d) => ({
                  ...d,
                  kind: 'variation',
                  yPrimeLabel: isFxMode ? "f'(x)" : "y'",
                  yLabel: isFxMode ? 'f(x)' : 'y',
                }))
              }
              className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold ${
                data.kind === 'variation'
                  ? 'border-[#881337] bg-[#881337] text-white'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              Bảng biến thiên (3 dòng)
            </button>
            <button
              type="button"
              onClick={() =>
                setData((d) => ({
                  ...d,
                  kind: 'sign',
                  yPrimeLabel: isFxMode ? "f'(x)" : "y'",
                }))
              }
              className={`min-h-[36px] rounded-xl border px-3 text-xs font-semibold ${
                data.kind === 'sign'
                  ? 'border-[#881337] bg-[#881337] text-white'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              Bảng xét dấu (2 dòng)
            </button>
            <button
              type="button"
              onClick={() => setData(createRationalVariationPreset())}
              className="min-h-[36px] rounded-xl border border-current/15 px-3 text-xs font-medium hover:bg-current/10"
            >
              Mẫu Phân thức (||)
            </button>

            {/* Quick toggle: y / y' vs f(x) / f'(x) */}
            <div className="flex items-center gap-1 rounded-xl border border-current/15 p-0.5 text-xs">
              <span className="px-2 opacity-65">Hàm số:</span>
              <button
                type="button"
                onClick={() => setFunctionStyle('y')}
                className={`rounded-lg px-2.5 py-1 font-serif font-semibold italic transition ${
                  !isFxMode ? 'bg-[#650f12] text-white' : 'opacity-75 hover:opacity-100'
                }`}
              >
                y, y'
              </button>
              <button
                type="button"
                onClick={() => setFunctionStyle('fx')}
                className={`rounded-lg px-2.5 py-1 font-serif font-semibold italic transition ${
                  isFxMode ? 'bg-[#650f12] text-white' : 'opacity-75 hover:opacity-100'
                }`}
              >
                f(x), f'(x)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={removeLastInnerColumn}
              disabled={data.columns.length <= 2}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-current/15 px-2.5 text-xs disabled:opacity-35"
            >
              <Minus size={14} /> Bớt cột
            </button>
            <button
              type="button"
              onClick={addColumn}
              className={`flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                isDark
                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                  : 'border-[#881337]/40 bg-[#881337]/10 text-[#650f12]'
              }`}
            >
              <Plus size={14} /> Thêm mốc x
            </button>
          </div>
        </div>

        {/* Grid editor */}
        <div className="mb-4 overflow-x-auto rounded-xl border border-current/15 p-3">
          <div
            className="grid items-center gap-2"
            style={{
              gridTemplateColumns: `76px repeat(${data.columns.length * 2 - 1}, minmax(56px, 1fr))`,
            }}
          >
            {/* Row 1: x */}
            <input
              value={data.xLabel}
              onChange={(e) => setData({ ...data, xLabel: e.target.value })}
              className="rounded-lg border border-current/15 bg-current/5 px-2 py-1.5 text-center text-xs font-bold"
            />
            {data.columns.map((col, idx) => (
              <React.Fragment key={`x_${idx}`}>
                <input
                  value={col.xText}
                  onChange={(e) => {
                    const cols = [...data.columns];
                    cols[idx] = { ...col, xText: e.target.value };
                    setData({ ...data, columns: cols });
                  }}
                  className="rounded-lg border border-current/20 bg-current/5 px-2 py-1.5 text-center text-xs font-medium outline-none focus:border-[#9f1239]"
                />
                {idx < data.intervals.length && <div />}
              </React.Fragment>
            ))}

            {/* Row 2: y' / f'(x) */}
            <input
              value={data.yPrimeLabel}
              onChange={(e) => setData({ ...data, yPrimeLabel: e.target.value })}
              className="rounded-lg border border-current/15 bg-current/5 px-2 py-1.5 text-center text-xs font-bold"
            />
            {data.columns.map((col, idx) => (
              <React.Fragment key={`yp_${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    const nextMark: '0' | '||' | '' =
                      col.yPrimeAtX === '' ? '0' : col.yPrimeAtX === '0' ? '||' : '';
                    const cols = [...data.columns];
                    cols[idx] = { ...col, yPrimeAtX: nextMark };
                    setData({ ...data, columns: cols });
                  }}
                  title="Bấm để xoay vòng: Trống → 0 → ||"
                  className="min-h-[36px] rounded-lg border border-current/20 bg-current/5 text-xs font-bold hover:border-[#9f1239]"
                >
                  {col.yPrimeAtX || '·'}
                </button>
                {idx < data.intervals.length && (
                  <button
                    type="button"
                    onClick={() => {
                      const cur = data.intervals[idx].sign;
                      const nextSign: '+' | '-' | '' =
                        cur === '+' ? '-' : cur === '-' ? '' : '+';
                      const ints = [...data.intervals];
                      ints[idx] = { sign: nextSign, trend: trendFromSign(nextSign) };
                      setData({ ...data, intervals: ints });
                    }}
                    title="Bấm để đổi dấu (+ / -)"
                    className={`min-h-[36px] rounded-lg border text-sm font-bold ${
                      data.intervals[idx].sign === '+'
                        ? isDark
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                          : 'border-emerald-600/40 bg-emerald-50 text-emerald-700'
                        : data.intervals[idx].sign === '-'
                          ? isDark
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                            : 'border-rose-600/40 bg-rose-50 text-rose-700'
                          : 'border-current/15 opacity-50'
                    }`}
                  >
                    {data.intervals[idx].sign || '·'}
                  </button>
                )}
              </React.Fragment>
            ))}

            {/* Row 3: y / f(x) */}
            {data.kind === 'variation' && (
              <>
                <input
                  value={data.yLabel}
                  onChange={(e) => setData({ ...data, yLabel: e.target.value })}
                  className="rounded-lg border border-current/15 bg-current/5 px-2 py-1.5 text-center text-xs font-bold"
                />
                {data.columns.map((col, idx) => (
                  <React.Fragment key={`y_${idx}`}>
                    <input
                      value={col.yText}
                      onChange={(e) => {
                        const cols = [...data.columns];
                        cols[idx] = { ...col, yText: e.target.value };
                        setData({ ...data, columns: cols });
                      }}
                      placeholder="y"
                      className="rounded-lg border border-current/20 bg-current/5 px-2 py-1.5 text-center text-xs font-medium outline-none focus:border-[#9f1239]"
                    />
                    {idx < data.intervals.length && (
                      <div className="text-center text-sm opacity-70">
                        {data.intervals[idx].trend === 'up'
                          ? '↗'
                          : data.intervals[idx].trend === 'down'
                            ? '↘'
                            : '→'}
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Live LaTeX Vector Preview */}
        <div className="mb-4">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold opacity-75">Xem trước chuẩn LaTeX (Vector SVG)</span>
            {compiling ? (
              <span className="inline-flex items-center gap-1 opacity-75">
                <Loader2 size={12} className="animate-spin" /> Đang biên dịch tkz-tab...
              </span>
            ) : compiledSvg ? (
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isDark ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                <CheckCircle2 size={12} /> Chuẩn TeX tkz-tab sắc nét
              </span>
            ) : null}
          </div>

          <div
            className="flex min-h-[140px] items-center justify-center overflow-hidden rounded-xl border border-current/15 p-3"
            style={{ backgroundColor: background.color }}
          >
            {compiledSvg ? (
              <div
                className="flex w-full items-center justify-center"
                style={{
                  filter: isDark ? 'invert(1) hue-rotate(180deg)' : undefined,
                }}
                dangerouslySetInnerHTML={{
                  __html: compiledSvg.replace(
                    /<svg([^>]*)>/i,
                    `<svg$1 style="width:${Math.min(620, svgDims?.width ?? 480)}px;max-width:100%;height:auto;display:block;">`
                  ),
                }}
              />
            ) : (
              <canvas
                ref={previewCanvasRef}
                className="w-full"
                style={{ height: data.kind === 'sign' ? '120px' : '210px' }}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!previewCanvasRef.current) return;
                void copyCanvasToClipboard(previewCanvasRef.current).then((ok) => {
                  if (ok) {
                    setCopiedImg(true);
                    window.setTimeout(() => setCopiedImg(false), 1800);
                  }
                });
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-current/20 px-3.5 text-xs font-semibold hover:bg-current/10"
            >
              {copiedImg ? <Check size={15} className="text-emerald-400" /> : <ClipboardCopy size={15} />}
              <span>{copiedImg ? 'Đã copy ảnh!' : 'Copy ảnh BBT'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void copyTextToClipboard(tkzCode).then((ok) => {
                  if (ok) {
                    setCopiedTex(true);
                    window.setTimeout(() => setCopiedTex(false), 1800);
                  }
                });
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-current/20 px-3.5 text-xs font-semibold hover:bg-current/10"
            >
              {copiedTex ? <Check size={15} className="text-emerald-400" /> : <ClipboardCopy size={15} />}
              <span>{copiedTex ? 'Đã copy tkz-tab!' : 'Copy mã LaTeX'}</span>
            </button>
          </div>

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
              disabled={compiling}
              onClick={() => void handleSave()}
              className="min-h-[40px] rounded-xl bg-[#650f12] px-5 text-xs font-semibold text-white hover:bg-[#821828] disabled:opacity-50"
            >
              {editingElement ? 'Cập nhật Bảng' : 'Chèn lên bảng'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
