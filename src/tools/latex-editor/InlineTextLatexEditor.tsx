import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  LayoutTemplate,
  Minus,
  Plus,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import {
  LATEX_FONT_OPTIONS,
  resolveLatexCssFont,
  type LatexFontFamily,
  type TextAlignMode,
  type TextBoxFrameStyle,
} from '../../types/scene';
import type { InlineTextDraft } from '../../store/useAppStore';
import { MathSymbolBar } from './MathSymbolBar';
import { measureMixedLatexBox, renderMixedLatexToHtml } from './latexRenderer';
import {
  DEFAULT_TEXT_FRAME_ACCENT,
  getTextBoxFrameCss,
  resolveFramedTextColor,
  TEXT_FRAME_ACCENT_SWATCHES,
  TEXT_FRAME_STYLE_OPTIONS,
} from './textFrameStyles';

interface InlineTextLatexEditorProps {
  draft: InlineTextDraft | null;
  camera: { x: number; y: number; zoom: number };
  viewportSize: { width: number; height: number };
  isDarkCanvas: boolean;
  onCommit: (payload: {
    editingId?: string;
    worldX: number;
    worldY: number;
    content: string;
    fontSize: number;
    fontFamily: LatexFontFamily;
    textAlign: TextAlignMode;
    color: string;
    width: number;
    height: number;
    textFrameStyle: TextBoxFrameStyle;
    textFrameAccent: string;
  }) => void;
  onDelete?: (editingId: string) => void;
  onCancel: () => void;
}

const LIGHT_SWATCHES = ['#0f172a', '#6b1420', '#1d4ed8', '#dc2626', '#15803d', '#b45309'];
const DARK_SWATCHES = ['#f8fafc', '#fde047', '#38bdf8', '#fb7185', '#4ade80', '#c084fc'];

/**
 * Checks whether `cursorPos` inside `text` currently sits within math delimiters
 * (`$...$`, `$$...$$`, `\(...\)`, or `\[...\]`).
 */
export function isCursorInsideMathDelimiter(text: string, cursorPos: number): boolean {
  let i = 0;
  let inSingleDollar = false;
  let inDoubleDollar = false;
  let inParenMath = false;
  let inBracketMath = false;
  const limit = Math.max(0, Math.min(cursorPos, text.length));

  while (i < limit) {
    if (text[i] === '\\' && i + 1 < text.length) {
      const next = text[i + 1];
      if (!inSingleDollar && !inDoubleDollar) {
        if (next === '(' && !inBracketMath) {
          inParenMath = true;
          i += 2;
          continue;
        }
        if (next === ')' && inParenMath) {
          inParenMath = false;
          i += 2;
          continue;
        }
        if (next === '[' && !inParenMath) {
          inBracketMath = true;
          i += 2;
          continue;
        }
        if (next === ']' && inBracketMath) {
          inBracketMath = false;
          i += 2;
          continue;
        }
      }
      i += 2;
      continue;
    }

    if (text[i] === '$') {
      if (text[i + 1] === '$' && !inSingleDollar) {
        inDoubleDollar = !inDoubleDollar;
        i += 2;
        continue;
      }
      if (!inDoubleDollar) {
        inSingleDollar = !inSingleDollar;
        i += 1;
        continue;
      }
    }
    i += 1;
  }

  return inSingleDollar || inDoubleDollar || inParenMath || inBracketMath;
}

export const InlineTextLatexEditor: React.FC<InlineTextLatexEditorProps> = ({
  draft,
  camera,
  viewportSize,
  isDarkCanvas,
  onCommit,
  onDelete,
  onCancel,
}) => {
  const [content, setContent] = useState('');
  const [fontSize, setFontSize] = useState(22);
  const [fontFamily, setFontFamily] = useState<LatexFontFamily>('sans');
  const [textAlign, setTextAlign] = useState<TextAlignMode>('left');
  const [color, setColor] = useState('#0f172a');
  const [textFrameStyle, setTextFrameStyle] = useState<TextBoxFrameStyle>('none');
  const [textFrameAccent, setTextFrameAccent] = useState(DEFAULT_TEXT_FRAME_ACCENT);
  const [showSymbols, setShowSymbols] = useState(false);
  const [showFramePicker, setShowFramePicker] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!draft) return;
    setContent(draft.initialContent);
    setFontSize(draft.fontSize);
    setFontFamily(draft.fontFamily);
    setTextAlign(draft.textAlign ?? 'left');
    setColor(draft.color);
    setTextFrameStyle(draft.textFrameStyle ?? 'none');
    setTextFrameAccent(draft.textFrameAccent || DEFAULT_TEXT_FRAME_ACCENT);
    setShowSymbols(false);
    setShowFramePicker(false);

    const zoomForBox = Math.max(0.25, camera.zoom || 1);
    const minH = draft.boxHeight ? Math.max(40, Math.round(draft.boxHeight * zoomForBox)) : 40;

    const rafId = window.requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus();
      const len = ta.value.length;
      ta.setSelectionRange(len, len);
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(minH, ta.scrollHeight)}px`;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [draft, camera.zoom]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const zoomForBox = Math.max(0.25, camera.zoom || 1);
    const minH = draft?.boxHeight ? Math.max(40, Math.round(draft.boxHeight * zoomForBox)) : 40;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(minH, ta.scrollHeight)}px`;
  }, [content, fontSize, fontFamily, textFrameStyle, draft?.boxHeight, camera.zoom]);

  const handleConfirm = useCallback(() => {
    if (!draft) return;
    const trimmed = content.trim();
    if (!trimmed) {
      if (draft.editingId && onDelete) {
        onDelete(draft.editingId);
      } else {
        onCancel();
      }
      return;
    }

    const hasFrame = textFrameStyle !== 'none';
    const hasFixedBox = Boolean(draft.boxWidth && draft.boxWidth >= 60);
    const zoomNow = Math.max(0.25, camera.zoom || 1);
    const fallbackBoxScreenW = Math.max(
      hasFrame ? 360 : 320,
      Math.min(hasFrame ? 580 : 560, viewportSize.width - 28)
    );
    const preserveAlignedWidth = !hasFixedBox && textAlign !== 'left';
    const targetBoxWidth = hasFixedBox
      ? Math.max(60, draft.boxWidth!)
      : preserveAlignedWidth
        ? Math.max(60, Math.round(fallbackBoxScreenW / zoomNow))
        : hasFrame
          ? 580
          : 560;
    const measured = measureMixedLatexBox(
      content,
      fontSize,
      fontFamily,
      targetBoxWidth,
      hasFixedBox || preserveAlignedWidth,
      {
        framed: hasFrame,
      }
    );
    onCommit({
      editingId: draft.editingId,
      worldX: draft.worldX,
      worldY: draft.worldY,
      content,
      fontSize,
      fontFamily,
      textAlign,
      color,
      width: hasFixedBox || preserveAlignedWidth ? targetBoxWidth : measured.width,
      height: Math.max(draft.boxHeight ?? 0, measured.height),
      textFrameStyle,
      textFrameAccent,
    });
  }, [
    draft,
    content,
    fontSize,
    fontFamily,
    textAlign,
    color,
    textFrameStyle,
    textFrameAccent,
    camera.zoom,
    viewportSize.width,
    onCommit,
    onDelete,
    onCancel,
  ]);

  // Commit automatically if user clicks outside on the canvas while typing
  useEffect(() => {
    if (!draft) return;
    const onPointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target || containerRef.current?.contains(target)) return;
      // Do not steal clicks from top floating toolbar buttons
      if (target instanceof Element && target.closest('[data-chalkflow-ui]')) {
        handleConfirm();
        return;
      }
      handleConfirm();
    };
    window.addEventListener('pointerdown', onPointerDownOutside, true);
    return () => window.removeEventListener('pointerdown', onPointerDownOutside, true);
  }, [draft, handleConfirm]);

  const hasMathSyntax = useMemo(
    () => /(?<!\\)\$|\\\[|\\\(|\\[a-zA-Z]+|\^\{|_\{|\^[\da-zA-Z]/.test(content),
    [content]
  );

  const previewHtml = useMemo(
    () => (hasMathSyntax && content.trim() ? renderMixedLatexToHtml(content) : ''),
    [content, hasMathSyntax]
  );

  if (!draft) return null;

  const zoom = Math.max(0.25, camera.zoom || 1);
  const rawScreenX = (draft.worldX - camera.x) * zoom;
  const rawScreenY = (draft.worldY - camera.y) * zoom;

  const hasActiveFrame = textFrameStyle !== 'none';
  const boxScreenWidth = draft.boxWidth
    ? Math.max(120, Math.min(viewportSize.width - 28, Math.round(draft.boxWidth * zoom)))
    : Math.max(hasActiveFrame ? 360 : 320, Math.min(hasActiveFrame ? 580 : 560, viewportSize.width - 28));

  const leftPx = Math.max(12, Math.min(viewportSize.width - boxScreenWidth - 12, rawScreenX));
  const topPx = Math.max(12, Math.min(viewportSize.height - 150, rawScreenY));
  const toolbarAbove = topPx > 66;

  const swatches = isDarkCanvas ? DARK_SWATCHES : LIGHT_SWATCHES;
  const editorVisualFontSize = Math.max(14, Math.min(44, Math.round(fontSize * zoom)));
  const effectiveEditorColor = resolveFramedTextColor(color, textFrameStyle);
  const frameBoxCss = hasActiveFrame ? getTextBoxFrameCss(textFrameStyle, textFrameAccent) : undefined;

  const handleInsertSymbol = (snippet: string, cursorBack = 0) => {
    const ta = textareaRef.current;
    if (!ta) {
      setContent((prev) => prev + snippet);
      return;
    }

    const start = ta.selectionStart ?? content.length;
    const end = ta.selectionEnd ?? content.length;
    const insideMath = isCursorInsideMathDelimiter(content, start);
    const isDelimiterSnippet = snippet.startsWith('$') || snippet.startsWith('\\(') || snippet.startsWith('\\[');

    const textToInsert = !insideMath && !isDelimiterSnippet ? `$${snippet}$` : snippet;
    const adjustedCursorBack = !insideMath && !isDelimiterSnippet ? cursorBack + 1 : cursorBack;

    const next = `${content.slice(0, start)}${textToInsert}${content.slice(end)}`;
    setContent(next);
    window.requestAnimationFrame(() => {
      ta.focus();
      const pos = start + textToInsert.length - adjustedCursorBack;
      ta.setSelectionRange(pos, pos);
    });
  };

  return (
    <div
      ref={containerRef}
      data-chalkflow-ui="true"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{
        left: `${leftPx}px`,
        top: `${topPx}px`,
        width: `${boxScreenWidth}px`,
      }}
      className="absolute z-40"
    >
      {/* Floating formatting + LaTeX symbol toolbar */}
      <div
        className={`absolute left-0 z-10 flex w-max max-w-[calc(100vw-24px)] flex-col gap-1.5 rounded-2xl border px-2 py-1.5 shadow-xl ${
          toolbarAbove ? 'bottom-full mb-2' : 'top-full mt-2'
        } ${
          isDarkCanvas
            ? 'border-white/15 bg-neutral-900 text-slate-100'
            : 'border-[#e2dcd6] bg-white text-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Font Size */}
          <div className="flex items-center rounded-lg border border-current/15 bg-current/5 px-1 py-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(12, s - 2))}
              title="Giảm cỡ chữ"
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-current/10"
            >
              <Minus size={12} />
            </button>
            <span className="min-w-[34px] text-center font-semibold tabular-nums">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(72, s + 2))}
              title="Tăng cỡ chữ"
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-current/10"
            >
              <Plus size={12} />
            </button>
          </div>

          {/* Font Family */}
          <select
            value={fontFamily}
            onChange={(e) => setFontFamily(e.target.value as LatexFontFamily)}
            title="Phông chữ"
            className={`h-7 rounded-lg border border-current/15 px-1.5 text-xs font-medium outline-none ${
              isDarkCanvas ? 'bg-neutral-800 text-slate-100' : 'bg-[#f8f5f2] text-slate-800'
            }`}
          >
            {LATEX_FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          {/* Text Alignment: Left / Center / Right */}
          <div className="flex items-center rounded-lg border border-current/15 bg-current/5 p-0.5">
            {(
              [
                { id: 'left', label: 'Canh trái', Icon: AlignLeft },
                { id: 'center', label: 'Canh giữa', Icon: AlignCenter },
                { id: 'right', label: 'Canh phải', Icon: AlignRight },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTextAlign(id);
                  textareaRef.current?.focus();
                }}
                title={label}
                aria-label={label}
                className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
                  textAlign === id
                    ? 'bg-[#6b1420] text-white'
                    : 'opacity-75 hover:bg-current/10 hover:opacity-100'
                }`}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>

          {/* Swatches + Color Picker */}
          <div className="flex items-center gap-1 px-0.5">
            {swatches.map((sw) => {
              const active = color.toLowerCase() === sw.toLowerCase();
              return (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setColor(sw)}
                  style={{ backgroundColor: sw }}
                  title={`Màu chữ ${sw}`}
                  className={`h-4.5 w-4.5 rounded-full border border-black/15 transition ${
                    active ? 'scale-110 ring-2 ring-[#6b1420] ring-offset-1' : 'hover:scale-105'
                  }`}
                />
              );
            })}
            <label
              title="Chọn màu tùy ý"
              className="relative h-4.5 w-4.5 cursor-pointer overflow-hidden rounded-full border border-current/25"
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

          {/* Frame Picker Toggle */}
          <button
            type="button"
            onClick={() => {
              setShowFramePicker((v) => !v);
              setShowSymbols(false);
            }}
            title="Chọn khung 1x1 cho tiêu đề bài học / ghi chú"
            className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition ${
              showFramePicker || hasActiveFrame
                ? 'bg-[#6b1420] text-white'
                : 'border border-current/15 bg-current/5 hover:bg-current/10'
            }`}
          >
            <LayoutTemplate size={13} />
            <span>Khung</span>
          </button>

          {/* Formula Symbol Bar Toggle */}
          <button
            type="button"
            onClick={() => {
              setShowSymbols((v) => !v);
              setShowFramePicker(false);
            }}
            title="Bảng chèn nhanh ký hiệu Toán & LaTeX"
            className={`flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition ${
              showSymbols
                ? 'bg-[#6b1420] text-white'
                : 'border border-current/15 bg-current/5 hover:bg-current/10'
            }`}
          >
            <Sigma size={13} />
            <span>Công thức</span>
          </button>

          {/* Commit / Delete / Cancel */}
          <div className="ml-auto flex items-center gap-1">
            {draft.editingId && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(draft.editingId!)}
                title="Xóa đoạn chữ này"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 transition hover:bg-rose-500/15"
              >
                <Trash2 size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={onCancel}
              title="Hủy (Esc)"
              className="flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-current/10"
            >
              <X size={14} />
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              title="Chèn lên bảng (Ctrl+Enter)"
              className="flex h-7 items-center gap-1 rounded-lg bg-[#6b1420] px-2.5 text-xs font-semibold text-white transition hover:bg-[#821828]"
            >
              <Check size={13} />
              <span>Xong</span>
            </button>
          </div>
        </div>

        {showFramePicker && (
          <div className="space-y-2 border-t border-current/10 pt-2">
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {TEXT_FRAME_STYLE_OPTIONS.map((opt) => {
                const selected = textFrameStyle === opt.id;
                const miniStyle = getTextBoxFrameCss(opt.id, textFrameAccent);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTextFrameStyle(opt.id);
                      textareaRef.current?.focus();
                    }}
                    className={`flex flex-col items-center rounded-xl border p-1.5 transition ${
                      selected
                        ? 'border-[#650f12] bg-[#650f12]/8 ring-1 ring-[#650f12]/35'
                        : 'border-current/15 hover:border-current/35 hover:bg-current/5'
                    }`}
                  >
                    <div className="flex h-10 w-full items-center justify-center rounded-lg bg-slate-100/70 px-1.5 py-1">
                      {opt.id === 'none' ? (
                        <span className="text-[10px] font-medium text-slate-500">Aa</span>
                      ) : (
                        <div
                          style={{
                            ...miniStyle,
                            padding: '3px 7px',
                            width: '100%',
                          }}
                          className="flex items-center justify-center"
                        >
                          <span className="truncate text-[9px] font-bold text-slate-700">
                            Tên bài học
                          </span>
                        </div>
                      )}
                    </div>
                    <span
                      className={`mt-1 text-[10px] font-semibold leading-tight ${
                        selected ? 'text-[#650f12]' : 'opacity-80'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 px-0.5 text-[11px]">
              <span className="font-semibold opacity-70">Màu khung:</span>
              {TEXT_FRAME_ACCENT_SWATCHES.map((sw) => {
                const active = textFrameAccent.toLowerCase() === sw.toLowerCase();
                return (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => {
                      setTextFrameAccent(sw);
                      if (textFrameStyle === 'none') {
                        setTextFrameStyle('header-bar');
                      }
                      textareaRef.current?.focus();
                    }}
                    style={{ backgroundColor: sw }}
                    title={`Màu khung ${sw}`}
                    className={`h-4 w-4 rounded-full border border-black/15 transition ${
                      active ? 'scale-110 ring-2 ring-[#6b1420] ring-offset-1' : 'hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {showSymbols && (
          <div className="border-t border-current/10 pt-1.5">
            <MathSymbolBar onInsert={handleInsertSymbol} compact />
          </div>
        )}
      </div>

      {/* Inline Text + LaTeX Input Box */}
      <div
        style={
          hasActiveFrame && frameBoxCss
            ? {
                ...frameBoxCss,
                padding: 0,
              }
            : undefined
        }
        className={`overflow-hidden ${
          hasActiveFrame
            ? ''
            : `rounded-xl border-2 border-[#6b1420] shadow-lg ${
                isDarkCanvas ? 'bg-neutral-900/92' : 'bg-white/95'
              }`
        }`}
      >
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onCancel();
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              e.stopPropagation();
              handleConfirm();
            }
          }}
          rows={1}
          placeholder={
            hasActiveFrame
              ? 'Nhập tên bài học hoặc nội dung khung... (Dùng $...$ cho công thức)'
              : 'Nhập chữ... Dùng $...$ cho công thức Toán (VD: $x^2 + \\frac{1}{2}$)'
          }
          style={{
            fontSize: `${editorVisualFontSize}px`,
            fontFamily: resolveLatexCssFont(fontFamily),
            fontWeight: hasActiveFrame ? 600 : undefined,
            textAlign,
            color: effectiveEditorColor,
            lineHeight: 1.625,
            padding: hasActiveFrame
              ? `${Math.round(10 * zoom)}px ${Math.round(16 * zoom)}px`
              : `${Math.round(4 * zoom)}px ${Math.round(8 * zoom)}px`,
          }}
          className="box-border block w-full resize-none bg-transparent outline-none placeholder:text-xs placeholder:text-slate-400"
        />

        {previewHtml && (
          <div
            className={`border-t px-2.5 py-1.5 leading-relaxed ${
              !hasActiveFrame && isDarkCanvas
                ? 'border-white/10 bg-black/25'
                : 'border-slate-200 bg-[#fbf9f7]'
            }`}
            style={{
              fontSize: `${editorVisualFontSize}px`,
              fontFamily: resolveLatexCssFont(fontFamily),
              fontWeight: hasActiveFrame ? 600 : undefined,
              textAlign,
              color: effectiveEditorColor,
            }}
          >
            <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Xem trước KaTeX
            </div>
            <div
              className="whitespace-pre-wrap"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
