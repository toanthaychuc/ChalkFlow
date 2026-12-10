import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Loader2,
  Shapes,
  Sparkles,
  X,
} from 'lucide-react';
import { copyTextToClipboard } from '../../core/utils/clipboardCopy';
import {
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  LATEX_FONT_OPTIONS,
  resolveLatexCssFont,
  type LatexElement,
  type LatexFontFamily,
  type LatexFrameStyle,
  type LatexProblemConfig,
} from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { MathSymbolBar } from './MathSymbolBar';
import {
  FRAME_STYLE_OPTIONS,
  PROBLEM_ACCENT_SWATCHES,
  QUESTION_TEMPLATES,
  renderProblemCardToHtml,
  type QuestionTemplateKind,
} from './latexProblemParser';
import {
  checkTikzCompilerHealth,
  compileAllTikzInLatex,
  compileTikzCode,
  extractTikzBlocks,
  getTikzHash,
  TIKZ_SNIPPET_TEMPLATES,
} from './tikzCompilerClient';

export interface LatexSubmitPayload {
  content: string;
  fontSize: number;
  fontFamily: LatexFontFamily;
  color: string;
  width: number;
  height: number;
  editingId?: string;
  renderMode?: 'latex' | 'problem' | 'tikz';
  problemConfig?: LatexProblemConfig;
  compiledSvg?: string;
  tikzTransparentBg?: boolean;
  tikzInvertOnDark?: boolean;
}

interface LatexEditorModalProps {
  open: boolean;
  editingElement: LatexElement | null;
  onClose: () => void;
  onSubmit: (payload: LatexSubmitPayload) => void;
}

const DEFAULT_PROBLEM_CONFIG: LatexProblemConfig = {
  title: 'Câu 1',
  accentColor: '#650f12',
  frameStyle: 'header-bar',
  showAnswer: false,
  showSolution: false,
  fullWidth: true,
  prettyPrint: true,
  templateKind: 'tn',
  tikzSvgs: {},
};

export const LatexEditorModal: React.FC<LatexEditorModalProps> = ({
  open,
  editingElement,
  onClose,
  onSubmit,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const defaultColor = BACKGROUND_PRESETS[background.preset]?.defaultPenColor ?? '#f8fafc';

  const [activeTab, setActiveTab] = useState<'problem' | 'tikz'>('problem');
  const [content, setContent] = useState('');
  const [fontSize, setFontSize] = useState(17);
  const [fontFamily, setFontFamily] = useState<LatexFontFamily>('sans');
  const [showSymbols, setShowSymbols] = useState(false);

  // Problem customization state (Image 2)
  const [templateKind, setTemplateKind] = useState<QuestionTemplateKind>('tn');
  const [title, setTitle] = useState('Câu 1');
  const [accentColor, setAccentColor] = useState('#650f12');
  const [frameStyle, setFrameStyle] = useState<LatexFrameStyle>('header-bar');
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [fullWidth, setFullWidth] = useState(true);
  const [prettyPrint, setPrettyPrint] = useState(true);
  const [inlineTikzCache, setInlineTikzCache] = useState<Record<string, string>>({});
  const [inlineTikzStatus, setInlineTikzStatus] = useState<'idle' | 'compiling' | 'done' | 'error'>('idle');
  const [inlineTikzError, setInlineTikzError] = useState<string | null>(null);

  // Standalone TikZ tab state
  const [tikzTemplateId, setTikzTemplateId] = useState(TIKZ_SNIPPET_TEMPLATES[0].id);
  const [tikzCode, setTikzCode] = useState('');
  const [compiledSvg, setCompiledSvg] = useState<string | null>(null);
  const [compiledSize, setCompiledSize] = useState<{ width: number; height: number }>({
    width: 280,
    height: 220,
  });
  const [tikzScalePercent, setTikzScalePercent] = useState(100);
  const [tikzTransparentBg, setTikzTransparentBg] = useState(true);
  const [tikzInvertOnDark, setTikzInvertOnDark] = useState(true);
  const [tikzCompiling, setTikzCompiling] = useState(false);
  const [tikzError, setTikzError] = useState<string | null>(null);
  const [compilerAvailable, setCompilerAvailable] = useState<boolean | null>(null);

  const [copied, setCopied] = useState(false);
  const problemTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const tikzTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    void checkTikzCompilerHealth().then(setCompilerAvailable);

    if (editingElement) {
      if (editingElement.renderMode === 'tikz') {
        setActiveTab('tikz');
        setTikzTemplateId(TIKZ_SNIPPET_TEMPLATES[0].id);
        setTikzCode(editingElement.content || '');
        setCompiledSvg(editingElement.compiledSvg ?? null);
        setCompiledSize({ width: editingElement.width, height: editingElement.height });
        setTikzScalePercent(100);
        setTikzTransparentBg(editingElement.tikzTransparentBg ?? true);
        setTikzInvertOnDark(editingElement.tikzInvertOnDark ?? true);
        setTikzError(null);
      } else {
        setActiveTab('problem');
        setContent(editingElement.content);
        setFontSize(editingElement.fontSize || 17);
        setFontFamily(editingElement.fontFamily ?? 'sans');
        const cfg = editingElement.problemConfig ?? DEFAULT_PROBLEM_CONFIG;
        setTitle(cfg.title ?? 'Câu 1');
        setAccentColor(cfg.accentColor ?? '#650f12');
        setFrameStyle(cfg.frameStyle ?? 'header-bar');
        setShowAnswer(Boolean(cfg.showAnswer));
        setShowSolution(Boolean(cfg.showSolution));
        setFullWidth(Boolean(cfg.fullWidth));
        setPrettyPrint(cfg.prettyPrint ?? true);
        setTemplateKind(cfg.templateKind ?? 'tn');
        setInlineTikzCache(cfg.tikzSvgs ?? {});
        setInlineTikzStatus('idle');
        setInlineTikzError(null);
      }
    } else {
      setActiveTab('problem');
      setContent('');
      setTemplateKind('tn');
      setFontSize(17);
      setFontFamily('sans');
      setTitle('Câu 1');
      setAccentColor('#650f12');
      setFrameStyle('header-bar');
      setShowAnswer(false);
      setShowSolution(false);
      setFullWidth(true);
      setPrettyPrint(true);
      setInlineTikzCache({});
      setInlineTikzStatus('idle');
      setInlineTikzError(null);

      setTikzTemplateId(TIKZ_SNIPPET_TEMPLATES[0].id);
      setTikzCode('');
      setCompiledSvg(null);
      setCompiledSize({ width: 280, height: 220 });
      setTikzScalePercent(100);
      setTikzTransparentBg(true);
      setTikzInvertOnDark(true);
      setTikzError(null);
    }

    window.setTimeout(() => {
      if (editingElement?.renderMode === 'tikz') {
        tikzTextareaRef.current?.focus();
      } else {
        problemTextareaRef.current?.focus();
      }
    }, 30);
  }, [open, editingElement]);

  // Auto-compile inline TikZ blocks inside Tab 1 (Đề bài LaTeX)
  const detectedInlineTikz = useMemo(() => extractTikzBlocks(content), [content]);

  useEffect(() => {
    if (!open || activeTab !== 'problem' || detectedInlineTikz.length === 0) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setInlineTikzStatus('compiling');
      setInlineTikzError(null);
      void compileAllTikzInLatex(content, inlineTikzCache).then((res) => {
        if (cancelled) return;
        setInlineTikzCache(res.cache);
        if (res.lastError && res.compiledCount < res.total) {
          setInlineTikzStatus('error');
          setInlineTikzError(res.lastError);
        } else {
          setInlineTikzStatus('done');
        }
      });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeTab, content]);

  const currentProblemConfig: LatexProblemConfig = useMemo(
    () => ({
      title,
      accentColor,
      frameStyle,
      showAnswer,
      showSolution,
      fullWidth,
      prettyPrint,
      templateKind,
      tikzSvgs: inlineTikzCache,
    }),
    [
      title,
      accentColor,
      frameStyle,
      showAnswer,
      showSolution,
      fullWidth,
      prettyPrint,
      templateKind,
      inlineTikzCache,
    ]
  );

  const activeProblemSuggestion = useMemo(
    () => QUESTION_TEMPLATES.find((t) => t.id === templateKind) ?? QUESTION_TEMPLATES[0],
    [templateKind]
  );

  const effectiveProblemContent = content.trim() || activeProblemSuggestion.snippet;

  const activeTikzSuggestion = useMemo(
    () => TIKZ_SNIPPET_TEMPLATES.find((t) => t.id === tikzTemplateId) ?? TIKZ_SNIPPET_TEMPLATES[0],
    [tikzTemplateId]
  );

  const effectiveTikzCode = tikzCode.trim() || activeTikzSuggestion.code;

  const cardTargetWidth = fullWidth ? A4_PAGE_WIDTH - 48 : 540;

  const fullPreviewHtml = useMemo(
    () =>
      renderProblemCardToHtml(effectiveProblemContent, currentProblemConfig, {
        isDarkCanvas: false,
      }),
    [effectiveProblemContent, currentProblemConfig]
  );

  const miniFramePreviews = useMemo(() => {
    const sampleSource = effectiveProblemContent;
    const result: Record<LatexFrameStyle, string> = {
      'header-bar': '',
      'title-on-border': '',
      'left-bar': '',
      'dashed-border': '',
      'shadow-card': '',
      'exam-clean': '',
    };
    for (const opt of FRAME_STYLE_OPTIONS) {
      result[opt.id] = renderProblemCardToHtml(
        sampleSource,
        {
          ...currentProblemConfig,
          frameStyle: opt.id,
          showSolution: false,
        },
        { isDarkCanvas: false }
      );
    }
    return result;
  }, [effectiveProblemContent, currentProblemConfig]);

  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const handleInsertSymbol = (snippet: string, cursorBack = 0) => {
    const el = activeTab === 'tikz' ? tikzTextareaRef.current : problemTextareaRef.current;
    const curVal = activeTab === 'tikz' ? tikzCode : content;
    const setter = activeTab === 'tikz' ? setTikzCode : setContent;

    if (!el) {
      setter((c) => c + snippet);
      return;
    }
    const start = el.selectionStart ?? curVal.length;
    const end = el.selectionEnd ?? curVal.length;
    const next = curVal.slice(0, start) + snippet + curVal.slice(end);
    setter(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length - cursorBack;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleCompileStandaloneTikz = async (): Promise<{
    svg: string;
    width: number;
    height: number;
  } | null> => {
    const code = effectiveTikzCode;
    if (!code) {
      setTikzError('Vui lòng nhập mã TikZ trước khi biên dịch.');
      return null;
    }
    setTikzCompiling(true);
    setTikzError(null);
    try {
      const res = await compileTikzCode(code);
      setCompiledSvg(res.svg);
      setCompiledSize({ width: res.width, height: res.height });
      return res;
    } catch (err) {
      setTikzError(err instanceof Error ? err.message : 'Lỗi biên dịch TikZ.');
      return null;
    } finally {
      setTikzCompiling(false);
    }
  };

  const handleSubmitProblem = async () => {
    const trimmed = effectiveProblemContent;
    if (!trimmed) return;

    let finalCache = inlineTikzCache;
    const inlineBlocks = extractTikzBlocks(trimmed);
    if (inlineBlocks.length > 0) {
      const missing = inlineBlocks.some((b) => {
        const resSvg = finalCache[getTikzHash(b)];
        return !resSvg || !resSvg.includes('<svg');
      });
      if (missing) {
        setInlineTikzStatus('compiling');
        const compiled = await compileAllTikzInLatex(trimmed, finalCache);
        finalCache = compiled.cache;
        setInlineTikzCache(finalCache);
      }
    }

    if (measureRef.current) {
      measureRef.current.innerHTML = renderProblemCardToHtml(
        trimmed,
        {
          ...currentProblemConfig,
          tikzSvgs: finalCache,
        },
        { isDarkCanvas: false }
      );
    }
    const measuredW = fullWidth
      ? cardTargetWidth
      : Math.max(260, Math.min(cardTargetWidth, measureRef.current?.scrollWidth ?? cardTargetWidth));
    const measuredH = Math.max(56, (measureRef.current?.scrollHeight ?? 120) + 4);

    onSubmit({
      content: trimmed,
      fontSize,
      fontFamily,
      color: frameStyle === 'exam-clean' ? defaultColor : '#1e293b',
      width: measuredW,
      height: measuredH,
      editingId: editingElement?.id,
      renderMode: 'problem',
      problemConfig: {
        ...currentProblemConfig,
        tikzSvgs: finalCache,
      },
    });
    onClose();
  };

  const handleSubmitTikz = async () => {
    const trimmed = effectiveTikzCode;
    if (!trimmed) return;
    let svg = compiledSvg;
    let dims = compiledSize;
    if (!svg) {
      const compiled = await handleCompileStandaloneTikz();
      if (!compiled) return;
      svg = compiled.svg;
      dims = { width: compiled.width, height: compiled.height };
    }
    const scale = Math.max(0.5, Math.min(3, tikzScalePercent / 100));
    onSubmit({
      content: trimmed,
      fontSize: 16,
      fontFamily: 'sans',
      color: defaultColor,
      width: Math.round(dims.width * scale),
      height: Math.round(dims.height * scale),
      editingId: editingElement?.id,
      renderMode: 'tikz',
      compiledSvg: svg,
      tikzTransparentBg,
      tikzInvertOnDark,
    });
    onClose();
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      onPointerDown={onClose}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        className={`flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header + Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('problem')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'problem'
                  ? 'bg-[#650f12] text-white shadow-sm'
                  : 'border border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              <FileText size={15} />
              <span>Đề bài (LaTeX)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tikz')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'tikz'
                  ? 'bg-[#650f12] text-white shadow-sm'
                  : 'border border-current/15 opacity-75 hover:opacity-100'
              }`}
            >
              <Shapes size={15} />
              <span>Hình TikZ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-current/10"
            title="Đóng (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
          {activeTab === 'problem' ? (
            <>
              {/* Row 1: Chèn mẫu câu hỏi */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium opacity-75">Chèn mẫu câu hỏi:</span>
                  {QUESTION_TEMPLATES.map((tpl) => {
                    const active = templateKind === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setTemplateKind(tpl.id);
                          if (content.trim() !== '') {
                            setContent(tpl.snippet);
                          }
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-[#650f12] bg-[#650f12] text-white shadow-xs'
                            : isDark
                              ? 'border-rose-300/35 text-rose-200 hover:bg-rose-500/15'
                              : 'border-[#650f12]/35 text-[#650f12] hover:bg-[#650f12]/10'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowSymbols((v) => !v)}
                  className="rounded-lg border border-current/15 px-2.5 py-1 text-[11px] font-semibold opacity-80 hover:bg-current/10"
                >
                  {showSymbols ? 'Ẩn ký hiệu' : '+ Ký hiệu Toán'}
                </button>
              </div>

              {showSymbols && <MathSymbolBar onInsert={handleInsertSymbol} />}

              {/* LaTeX Editor */}
              <div>
                <textarea
                  ref={problemTextareaRef}
                  rows={7}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleSubmitProblem();
                    }
                  }}
                  placeholder={activeProblemSuggestion.snippet}
                  className="w-full rounded-xl border border-current/20 bg-current/5 p-3 font-mono text-[13px] leading-relaxed outline-none placeholder:opacity-45 focus:border-[#650f12]"
                />
                <p className="mt-1.5 text-[11px] italic opacity-65">
                  Nhận đoạn văn có công thức $...$, \[...\], align*, enumerate/listEX/enumEX, gói ex_test (\choice, \choiceTF, \shortans, \SA, \dapso, \immini), phím Casio, hình TikZ / tkz-euclide / forest và bảng (vẽ bằng TeX trên máy). Dán cả đề nhiều câu được; hình TikZ trong cả đề và \loigiai đều tự biên dịch.
                </p>

                {detectedInlineTikz.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-current/15 bg-current/5 px-3 py-1.5 text-xs">
                    <div className="flex items-center gap-2">
                      {inlineTikzStatus === 'compiling' ? (
                        <>
                          <Loader2 size={14} className="animate-spin text-amber-500" />
                          <span>Đang biên dịch {detectedInlineTikz.length} hình TikZ bằng TeX Live...</span>
                        </>
                      ) : inlineTikzStatus === 'error' ? (
                        <>
                          <AlertCircle size={14} className="text-rose-500" />
                          <span className="text-rose-500">
                            Lỗi biên dịch TikZ: {inlineTikzError}
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={14} className="text-emerald-500" />
                          <span>
                            Phát hiện {detectedInlineTikz.length} hình TikZ — đã biên dịch vector sắc nét
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInlineTikzStatus('compiling');
                        void compileAllTikzInLatex(content, {}).then((res) => {
                          setInlineTikzCache(res.cache);
                          setInlineTikzStatus(res.lastError ? 'error' : 'done');
                          setInlineTikzError(res.lastError);
                        });
                      }}
                      className="rounded-md border border-current/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-current/10"
                    >
                      Biên dịch lại TikZ
                    </button>
                  </div>
                )}
              </div>

              {/* Customization Bar (Image 2) */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium opacity-80">Tiêu đề</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-9 w-36 rounded-lg border border-current/20 bg-current/5 px-2.5 text-xs font-medium outline-none focus:border-[#650f12]"
                    />
                  </div>

                  {/* Color swatches + picker + hex */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PROBLEM_ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setAccentColor(swatch)}
                        style={{ backgroundColor: swatch }}
                        title={swatch}
                        className={`h-7 w-7 rounded-md transition ${
                          accentColor.toLowerCase() === swatch.toLowerCase()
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
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                    </label>
                    <input
                      type="text"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-8 w-22 rounded-lg border border-current/20 bg-current/5 px-2 font-mono text-xs outline-none focus:border-[#650f12]"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium select-none">
                    <input
                      type="checkbox"
                      checked={showAnswer}
                      onChange={(e) => setShowAnswer(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#650f12]"
                    />
                    <span>Hiện đáp án</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium select-none">
                    <input
                      type="checkbox"
                      checked={fullWidth}
                      onChange={(e) => setFullWidth(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#650f12]"
                    />
                    <span>Rộng hết khổ giấy</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium select-none">
                      <input
                        type="checkbox"
                        checked={showSolution}
                        onChange={(e) => setShowSolution(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#650f12]"
                      />
                      <span>Hiện lời giải</span>
                    </label>

                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium select-none">
                      <input
                        type="checkbox"
                        checked={prettyPrint}
                        onChange={(e) => setPrettyPrint(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#650f12]"
                      />
                      <span>Trình bày đẹp</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="opacity-70">Cỡ chữ:</span>
                      <input
                        type="range"
                        min={14}
                        max={28}
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        className="w-20 accent-[#650f12]"
                      />
                      <span className="w-8 tabular-nums">{fontSize}px</span>
                    </div>
                    <select
                      value={fontFamily}
                      onChange={(e) => setFontFamily(e.target.value as LatexFontFamily)}
                      className="h-7 rounded-md border border-current/20 bg-current/5 px-2 text-xs outline-none"
                    >
                      {LATEX_FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id} className="text-slate-900">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* CHỌN MẪU KHUNG (6 Frame Style Cards - Image 2) */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-70">
                  CHỌN MẪU KHUNG
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FRAME_STYLE_OPTIONS.map((opt) => {
                    const selected = frameStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFrameStyle(opt.id)}
                        className={`flex flex-col items-center justify-between rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? 'border-[#650f12] bg-[#650f12]/5 ring-1 ring-[#650f12]/35'
                            : 'border-current/15 hover:border-current/35 hover:bg-current/5'
                        }`}
                      >
                        <div className="pointer-events-none flex max-h-[156px] w-full items-start justify-center overflow-hidden">
                          <div
                            style={{
                              width: '480px',
                              zoom: 0.56,
                              fontSize: '15px',
                              fontFamily: resolveLatexCssFont(fontFamily),
                            }}
                            dangerouslySetInnerHTML={{ __html: miniFramePreviews[opt.id] }}
                          />
                        </div>
                        <div
                          className={`mt-2 text-xs font-semibold ${
                            selected
                              ? isDark
                                ? 'text-rose-300'
                                : 'text-[#650f12]'
                              : 'opacity-80'
                          }`}
                        >
                          {opt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hidden full-scale measurer for exact board width & height calculation */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed -left-[9999px] top-0 opacity-0"
              >
                <div
                  ref={measureRef}
                  style={{
                    width: `${cardTargetWidth}px`,
                    fontSize: `${fontSize}px`,
                    fontFamily: resolveLatexCssFont(fontFamily),
                  }}
                  dangerouslySetInnerHTML={{ __html: fullPreviewHtml }}
                />
              </div>
            </>
          ) : (
            /* Tab 2: Hình TikZ (Compiled Vector SVG) */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium opacity-75">Mẫu TikZ nhanh:</span>
                  {TIKZ_SNIPPET_TEMPLATES.map((tpl) => {
                    const active = tikzTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setTikzTemplateId(tpl.id);
                          if (tikzCode.trim() !== '') {
                            setTikzCode(tpl.code);
                          }
                          setCompiledSvg(null);
                          setTikzError(null);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-[#650f12] bg-[#650f12] text-white shadow-xs'
                            : isDark
                              ? 'border-current/25 text-neutral-200 hover:bg-white/10'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  {compilerAvailable === true && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold ${
                        isDark ? 'text-emerald-400' : 'text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 size={12} /> TeX Live SVG sẵn sàng
                    </span>
                  )}
                  {compilerAvailable === false && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold ${
                        isDark ? 'text-amber-300' : 'text-amber-700'
                      }`}
                    >
                      <AlertCircle size={12} /> Chưa kết nối được trình biên dịch /api/compile-tikz
                    </span>
                  )}
                </div>
              </div>

              <textarea
                ref={tikzTextareaRef}
                rows={8}
                value={tikzCode}
                onChange={(e) => {
                  setTikzCode(e.target.value);
                  setCompiledSvg(null);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleSubmitTikz();
                  }
                }}
                placeholder={activeTikzSuggestion.code}
                className="w-full rounded-xl border border-current/20 bg-current/5 p-3 font-mono text-[13px] leading-relaxed outline-none placeholder:opacity-45 focus:border-[#650f12]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
                  <label className="flex cursor-pointer items-center gap-1.5 select-none">
                    <input
                      type="checkbox"
                      checked={tikzTransparentBg}
                      onChange={(e) => setTikzTransparentBg(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#650f12]"
                    />
                    <span>Nền trong suốt</span>
                  </label>

                  {tikzTransparentBg && (
                    <label className="flex cursor-pointer items-center gap-1.5 select-none">
                      <input
                        type="checkbox"
                        checked={tikzInvertOnDark}
                        onChange={(e) => setTikzInvertOnDark(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#650f12]"
                      />
                      <span>Tự đổi nét sáng trên nền đen</span>
                    </label>
                  )}

                  <div className="flex items-center gap-1.5">
                    <span className="opacity-70">Tỉ lệ chèn:</span>
                    <input
                      type="range"
                      min={60}
                      max={200}
                      step={5}
                      value={tikzScalePercent}
                      onChange={(e) => setTikzScalePercent(Number(e.target.value))}
                      className="w-24 accent-[#650f12]"
                    />
                    <span className="w-10 tabular-nums">{tikzScalePercent}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={tikzCompiling}
                  onClick={() => void handleCompileStandaloneTikz()}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                    isDark ? 'bg-slate-700 hover:bg-slate-600' : 'bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  {tikzCompiling ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{tikzCompiling ? 'Đang biên dịch...' : 'Biên dịch TikZ'}</span>
                </button>
              </div>

              {tikzError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 font-mono text-xs text-rose-500 whitespace-pre-wrap">
                  {tikzError}
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between text-xs opacity-75">
                  <span className="font-semibold">Xem trước Vector SVG sắc nét</span>
                  {compiledSvg && (
                    <span className="tabular-nums">
                      Kích thước chèn:{' '}
                      {Math.round((compiledSize.width * tikzScalePercent) / 100)} ×{' '}
                      {Math.round((compiledSize.height * tikzScalePercent) / 100)} px (Vector không vỡ nét)
                    </span>
                  )}
                </div>
                <div
                  className="flex min-h-[150px] items-center justify-center overflow-auto rounded-xl border border-current/15 p-4"
                  style={{
                    backgroundColor: tikzTransparentBg ? background.color : '#ffffff',
                  }}
                >
                  {compiledSvg ? (
                    <div
                      style={{
                        width: `${Math.round((compiledSize.width * tikzScalePercent) / 100)}px`,
                        height: `${Math.round((compiledSize.height * tikzScalePercent) / 100)}px`,
                        filter:
                          isDark && tikzTransparentBg && tikzInvertOnDark
                            ? 'invert(1) hue-rotate(180deg)'
                            : undefined,
                      }}
                      dangerouslySetInnerHTML={{
                        __html: compiledSvg.replace(
                          /<svg([^>]*)>/i,
                          '<svg$1 width="100%" height="100%" style="display:block;">'
                        ),
                      }}
                    />
                  ) : (
                    <div className="text-center text-xs opacity-60">
                      Nhấn <strong>Biên dịch TikZ</strong> để xem trước hình vector hoặc bấm thẳng{' '}
                      <strong>Chèn hình TikZ</strong> bên dưới để tự biên dịch và dán lên bảng.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              const textToCopy = activeTab === 'tikz' ? effectiveTikzCode : effectiveProblemContent;
              void copyTextToClipboard(textToCopy).then((ok) => {
                if (ok) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }
              });
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-current/20 px-3.5 text-xs font-semibold hover:bg-current/10"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <ClipboardCopy size={14} />}
            <span>{copied ? 'Đã copy mã!' : activeTab === 'tikz' ? 'Copy TikZ' : 'Copy LaTeX'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-current/15 px-4 text-xs font-semibold hover:bg-current/10"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={activeTab === 'tikz' && tikzCompiling}
              onClick={() => {
                if (activeTab === 'tikz') {
                  void handleSubmitTikz();
                } else {
                  void handleSubmitProblem();
                }
              }}
              className="min-h-[38px] rounded-xl bg-[#650f12] px-5 text-xs font-semibold text-white shadow-sm hover:bg-[#7d1418] disabled:opacity-50"
            >
              {editingElement
                ? 'Cập nhật'
                : activeTab === 'tikz'
                  ? tikzCompiling
                    ? 'Đang biên dịch...'
                    : 'Chèn hình TikZ'
                  : 'Chèn vào trang'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
