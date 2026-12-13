import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  FileCode2,
  FileUp,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  A4_PAGE_WIDTH,
  BACKGROUND_PRESETS,
  LATEX_FONT_OPTIONS,
  resolveLatexCssFont,
  type LatexFontFamily,
  type LatexFrameStyle,
  type LatexProblemConfig,
} from '../../types/scene';
import type { PersistedExamTexState } from '../../types/storage';
import {
  getBoardAttachment,
  saveBoardExamTexAttachment,
} from '../../storage/db/boardRepository';
import { useAppStore } from '../../store/useAppStore';
import {
  getSlideMotionStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import type { LatexSubmitPayload } from './LatexEditorModal';
import {
  FRAME_STYLE_OPTIONS,
  measureHtmlProblemCard,
  parseExamTexQuestions,
  PROBLEM_ACCENT_SWATCHES,
  renderProblemCardToHtml,
  type ExamTexQuestionItem,
} from './latexProblemParser';
import { compileAllTikzInLatex, extractTikzBlocks } from './tikzCompilerClient';

interface ExamTexSidePanelProps {
  open: boolean;
  onClose: () => void;
  onInsertQuestion: (payload: LatexSubmitPayload) => void;
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export const ExamTexSidePanel: React.FC<ExamTexSidePanelProps> = ({
  open,
  onClose,
  onInsertQuestion,
}) => {
  const { background, boardId } = useAppStore();
  const boardKey = boardId || '__global__';
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open);

  const [rawTex, setRawTex] = useState('');
  const [fileName, setFileName] = useState('');
  const [showSourceInput, setShowSourceInput] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const [frameStyle, setFrameStyle] = useState<LatexFrameStyle>('header-bar');
  const [accentColor, setAccentColor] = useState('#650f12');
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [fullWidth, setFullWidth] = useState(false);
  const [prettyPrint, setPrettyPrint] = useState(true);
  const [fontSize, setFontSize] = useState(17);
  const [fontFamily, setFontFamily] = useState<LatexFontFamily>('sans');

  const [activeSectionFilter, setActiveSectionFilter] = useState<number | 'all'>('all');
  const [insertedIds, setInsertedIds] = useState<Record<string, boolean>>({});
  const [compilingQuestionId, setCompilingQuestionId] = useState<string | null>(null);
  const [tikzCacheByQuestion, setTikzCacheByQuestion] = useState<
    Record<string, Record<string, string>>
  >({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedForBoardRef = useRef<string | null>(null);
  const latestPersistRef = useRef<{ boardKey: string; state: PersistedExamTexState | null }>({
    boardKey,
    state: null,
  });

  const questions = useMemo(() => parseExamTexQuestions(rawTex), [rawTex]);

  const sections = useMemo(() => {
    const grouped = new Map<
      number,
      { sectionIndex: number; sectionLabel: string; items: ExamTexQuestionItem[] }
    >();
    for (const q of questions) {
      let grp = grouped.get(q.sectionIndex);
      if (!grp) {
        grp = { sectionIndex: q.sectionIndex, sectionLabel: q.sectionLabel, items: [] };
        grouped.set(q.sectionIndex, grp);
      }
      grp.items.push(q);
    }
    return Array.from(grouped.values());
  }, [questions]);

  const visibleSections = useMemo(
    () =>
      activeSectionFilter === 'all'
        ? sections
        : sections.filter((s) => s.sectionIndex === activeSectionFilter),
    [sections, activeSectionFilter]
  );

  // Keep snapshot ref updated for synchronous unload flushes
  useEffect(() => {
    const hasContent = rawTex.trim().length > 0 || fileName.trim().length > 0;
    latestPersistRef.current = {
      boardKey,
      state: hasContent
        ? {
            rawTex,
            fileName,
            showSourceInput,
            frameStyle,
            accentColor,
            showAnswer,
            showSolution,
            fullWidth,
            prettyPrint,
            fontSize,
            fontFamily,
            activeSectionFilter,
            insertedIds,
            tikzCacheByQuestion,
          }
        : null,
    };
  }, [
    boardKey,
    rawTex,
    fileName,
    showSourceInput,
    frameStyle,
    accentColor,
    showAnswer,
    showSolution,
    fullWidth,
    prettyPrint,
    fontSize,
    fontFamily,
    activeSectionFilter,
    insertedIds,
    tikzCacheByQuestion,
  ]);

  // Restore persisted .tex exam when app starts or board switches
  useEffect(() => {
    let cancelled = false;
    loadedForBoardRef.current = null;
    void (async () => {
      try {
        const rec = await getBoardAttachment(boardKey);
        if (cancelled) return;
        const saved = rec?.examTex;
        if (saved && (saved.rawTex.trim().length > 0 || saved.fileName.trim().length > 0)) {
          setRawTex(saved.rawTex);
          setFileName(saved.fileName || '');
          setShowSourceInput(
            typeof saved.showSourceInput === 'boolean'
              ? saved.showSourceInput
              : parseExamTexQuestions(saved.rawTex).length === 0
          );
          if (saved.frameStyle) setFrameStyle(saved.frameStyle);
          if (saved.accentColor) setAccentColor(saved.accentColor);
          if (typeof saved.showAnswer === 'boolean') setShowAnswer(saved.showAnswer);
          if (typeof saved.showSolution === 'boolean') setShowSolution(saved.showSolution);
          if (typeof saved.fullWidth === 'boolean') setFullWidth(saved.fullWidth);
          if (typeof saved.prettyPrint === 'boolean') setPrettyPrint(saved.prettyPrint);
          if (typeof saved.fontSize === 'number') setFontSize(saved.fontSize);
          if (saved.fontFamily) setFontFamily(saved.fontFamily);
          setActiveSectionFilter(saved.activeSectionFilter ?? 'all');
          setInsertedIds(saved.insertedIds ?? {});
          setTikzCacheByQuestion(saved.tikzCacheByQuestion ?? {});
          loadedForBoardRef.current = boardKey;
          return;
        }
      } catch {
        // Ignore read error
      }
      if (!cancelled) {
        setRawTex('');
        setFileName('');
        setShowSourceInput(true);
        setActiveSectionFilter('all');
        setInsertedIds({});
        setTikzCacheByQuestion({});
        loadedForBoardRef.current = boardKey;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [boardKey]);

  // Auto-save any changes to IndexedDB (kept across app restarts until user deletes)
  useEffect(() => {
    if (loadedForBoardRef.current !== boardKey) return;
    const hasContent = rawTex.trim().length > 0 || fileName.trim().length > 0;
    const snapshot: PersistedExamTexState | null = hasContent
      ? {
          rawTex,
          fileName,
          showSourceInput,
          frameStyle,
          accentColor,
          showAnswer,
          showSolution,
          fullWidth,
          prettyPrint,
          fontSize,
          fontFamily,
          activeSectionFilter,
          insertedIds,
          tikzCacheByQuestion,
        }
      : null;
    const timer = window.setTimeout(() => {
      void saveBoardExamTexAttachment(boardKey, snapshot);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    boardKey,
    rawTex,
    fileName,
    showSourceInput,
    frameStyle,
    accentColor,
    showAnswer,
    showSolution,
    fullWidth,
    prettyPrint,
    fontSize,
    fontFamily,
    activeSectionFilter,
    insertedIds,
    tikzCacheByQuestion,
  ]);

  useEffect(() => {
    const flushNow = () => {
      const cur = latestPersistRef.current;
      if (loadedForBoardRef.current !== cur.boardKey) return;
      void saveBoardExamTexAttachment(cur.boardKey, cur.state);
    };
    window.addEventListener('beforeunload', flushNow);
    window.addEventListener('pagehide', flushNow);
    return () => {
      flushNow();
      window.removeEventListener('beforeunload', flushNow);
      window.removeEventListener('pagehide', flushNow);
    };
  }, []);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const applyNewTexSource = (nextText: string, name = '') => {
    const hasQuestions = parseExamTexQuestions(nextText).length > 0;
    const nextShowSource = !hasQuestions;
    setRawTex(nextText);
    setFileName(name);
    setInsertedIds({});
    setTikzCacheByQuestion({});
    setActiveSectionFilter('all');
    if (hasQuestions) {
      setShowSourceInput(false);
    }
    loadedForBoardRef.current = boardKey;
    const hasContent = nextText.trim().length > 0 || name.trim().length > 0;
    void saveBoardExamTexAttachment(
      boardKey,
      hasContent
        ? {
            rawTex: nextText,
            fileName: name,
            showSourceInput: hasQuestions ? nextShowSource : showSourceInput,
            frameStyle,
            accentColor,
            showAnswer,
            showSolution,
            fullWidth,
            prettyPrint,
            fontSize,
            fontFamily,
            activeSectionFilter: 'all',
            insertedIds: {},
            tikzCacheByQuestion: {},
          }
        : null
    );
  };

  const handleDeleteExam = () => {
    setRawTex('');
    setFileName('');
    setInsertedIds({});
    setTikzCacheByQuestion({});
    setActiveSectionFilter('all');
    setShowSourceInput(true);
    latestPersistRef.current = { boardKey, state: null };
    void saveBoardExamTexAttachment(boardKey, null);
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const content = await file.text();
    applyNewTexSource(content, file.name);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        applyNewTexSource(text, 'Từ Clipboard');
      }
    } catch {
      // Clipboard API unavailable; user can paste directly into textarea
    }
  };

  const handleInsertSingleQuestion = async (q: ExamTexQuestionItem) => {
    let tikzSvgs = tikzCacheByQuestion[q.id] ?? {};
    const blocks = extractTikzBlocks(q.rawSource);
    if (blocks.length > 0 && Object.keys(tikzSvgs).length === 0) {
      setCompilingQuestionId(q.id);
      try {
        const res = await compileAllTikzInLatex(q.rawSource, tikzSvgs);
        tikzSvgs = res.cache;
        setTikzCacheByQuestion((prev) => ({ ...prev, [q.id]: tikzSvgs }));
      } finally {
        setCompilingQuestionId(null);
      }
    }

    const problemConfig: LatexProblemConfig = {
      title: q.defaultTitle,
      accentColor,
      frameStyle,
      showAnswer,
      showSolution,
      fullWidth,
      prettyPrint,
      templateKind: q.kind,
      tikzSvgs,
    };

    const html = renderProblemCardToHtml(q.rawSource, problemConfig, { isDarkCanvas: false });
    const targetWidth = fullWidth ? A4_PAGE_WIDTH - 48 : 540;
    const measured = measureHtmlProblemCard(html, targetWidth, fontSize, fontFamily);
    const defaultBoardColor =
      BACKGROUND_PRESETS[background.preset]?.defaultPenColor ?? '#0f172a';

    onInsertQuestion({
      content: q.rawSource,
      fontSize,
      fontFamily,
      color: defaultBoardColor,
      width: measured.width,
      height: measured.height,
      renderMode: 'problem',
      problemConfig,
    });

    setInsertedIds((prev) => ({ ...prev, [q.id]: true }));
  };

  return (
    <aside
      data-chalkflow-ui="true"
      onPointerDown={(e) => e.stopPropagation()}
      style={getSlideMotionStyle('right', visible, targetFps)}
      className={`fixed right-0 top-[84px] bottom-0 z-30 flex w-[450px] max-w-[46vw] flex-col border-l shadow-2xl ${panelClass}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-current/12 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 items-center rounded-md bg-[#650f12] px-1.5 text-[10px] font-extrabold text-white">
              ĐỀ .TEX
            </span>
            <span className="truncate text-sm font-bold">
              {fileName || 'Nhập nguyên đề LaTeX (.tex)'}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] opacity-65">
            {questions.length > 0
              ? `Nhận diện ${questions.length} câu (${sections.length} phần) — Chọn từng câu để chèn lên bảng`
              : 'Kéo thả file .tex hoặc dán mã nguồn đề chứa \\begin{ex} / \\begin{bt}'}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {(rawTex.trim().length > 0 || fileName.trim().length > 0) && (
            <button
              type="button"
              onClick={handleDeleteExam}
              title="Xóa đề .tex đã lưu"
              className="flex h-8 items-center gap-1 rounded-lg border border-rose-500/30 px-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 size={13} />
              <span>Xóa đề</span>
            </button>
          )}
          {questions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSourceInput((v) => !v)}
              title={showSourceInput ? 'Ẩn ô nhập mã .tex' : 'Đổi / Dán đề .tex khác'}
              className="flex h-8 items-center gap-1 rounded-lg border border-current/15 px-2 text-xs font-semibold hover:bg-current/10"
            >
              <RotateCcw size={13} />
              <span>{showSourceInput ? 'Xem danh sách' : 'Đổi đề'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Đóng cột đề .tex"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-current/10"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {/* Upload / Drag-Drop / Paste Source Area */}
      {(showSourceInput || questions.length === 0) && (
        <div className="space-y-2.5 border-b border-current/12 px-3.5 py-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".tex,.txt,text/plain"
            className="hidden"
            onChange={(e) => {
              void handleFileUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileUpload(file);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-3 py-3.5 text-center transition ${
              dragOver
                ? 'border-[#650f12] bg-[#650f12]/10'
                : 'border-current/20 bg-current/[0.03] hover:border-[#650f12]/60'
            }`}
          >
            <FileCode2 size={22} className="mb-1 opacity-75" />
            <div className="text-xs font-semibold">
              Kéo thả file <span className="font-mono text-[#9f1239]">.tex</span> vào đây
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-[#650f12] px-3 text-xs font-semibold text-white hover:bg-[#7d1418]"
              >
                <FileUp size={14} />
                <span>Chọn file .tex</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePasteClipboard()}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-current/20 px-2.5 text-xs font-semibold hover:bg-current/10"
              >
                <ClipboardPaste size={14} />
                <span>Dán từ Clipboard</span>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium opacity-75">
              <span>Hoặc dán trực tiếp mã LaTeX của đề:</span>
              {rawTex && (
                <button
                  type="button"
                  onClick={handleDeleteExam}
                  className="text-rose-500 hover:underline"
                >
                  Xóa trắng
                </button>
              )}
            </div>
            <textarea
              value={rawTex}
              onChange={(e) => {
                setRawTex(e.target.value);
                setInsertedIds({});
              }}
              rows={4}
              placeholder="Dán toàn bộ nội dung file .tex vào đây (hỗ trợ \begin{ex}...\end{ex} và \begin{bt}...\end{bt})..."
              className="w-full resize-y rounded-xl border border-current/20 bg-current/5 p-2 font-mono text-[11px] outline-none focus:border-[#650f12]"
            />
            {questions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSourceInput(false)}
                className="mt-1.5 w-full rounded-lg bg-[#650f12]/10 py-1.5 text-xs font-bold text-[#650f12] hover:bg-[#650f12]/15"
              >
                Xem danh sách {questions.length} câu đã tách →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Frame Style & Display Settings Bar */}
      {questions.length > 0 && (
        <div className="space-y-2 border-b border-current/12 px-3.5 py-2.5 text-xs">
          {/* Frame styles row */}
          <div className="flex flex-wrap items-center gap-1">
            {FRAME_STYLE_OPTIONS.map((opt) => {
              const selected = frameStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrameStyle(opt.id)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    selected
                      ? 'border-[#650f12] bg-[#650f12] text-white'
                      : 'border-current/15 hover:bg-current/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Colors + checkboxes + size */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {PROBLEM_ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  onClick={() => setAccentColor(sw)}
                  style={{ backgroundColor: sw }}
                  title={sw}
                  className={`h-5 w-5 rounded-md transition ${
                    accentColor.toLowerCase() === sw.toLowerCase()
                      ? 'ring-2 ring-current ring-offset-1'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
              <label
                title="Màu khung tùy chọn"
                className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border border-current/25"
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
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <label className="flex cursor-pointer items-center gap-1 select-none">
                <input
                  type="checkbox"
                  checked={showAnswer}
                  onChange={(e) => setShowAnswer(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#650f12]"
                />
                <span>Đáp án</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1 select-none">
                <input
                  type="checkbox"
                  checked={showSolution}
                  onChange={(e) => setShowSolution(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#650f12]"
                />
                <span>Lời giải</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1 select-none">
                <input
                  type="checkbox"
                  checked={fullWidth}
                  onChange={(e) => setFullWidth(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#650f12]"
                />
                <span>Rộng A4</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="opacity-70">Cỡ chữ:</span>
              <input
                type="range"
                min={14}
                max={24}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-20 accent-[#650f12]"
              />
              <span className="w-8 tabular-nums font-semibold">{fontSize}px</span>
            </div>

            <div className="flex items-center gap-1.5">
              <label className="flex cursor-pointer items-center gap-1 select-none">
                <input
                  type="checkbox"
                  checked={prettyPrint}
                  onChange={(e) => setPrettyPrint(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#650f12]"
                />
                <span>Trình bày đẹp</span>
              </label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value as LatexFontFamily)}
                className="h-6 rounded-md border border-current/20 bg-current/5 px-1.5 text-[11px] outline-none"
              >
                {LATEX_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id} className="text-slate-900">
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section filter tabs */}
          {sections.length > 1 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => setActiveSectionFilter('all')}
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                  activeSectionFilter === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'bg-current/10 hover:bg-current/15'
                }`}
              >
                Tất cả ({questions.length})
              </button>
              {sections.map((sec) => {
                const roman = ROMAN_NUMERALS[sec.sectionIndex - 1] ?? String(sec.sectionIndex);
                const shortKind =
                  sec.items[0]?.kind === 'tn'
                    ? 'TN'
                    : sec.items[0]?.kind === 'ds'
                      ? 'Đ/S'
                      : sec.items[0]?.kind === 'tln'
                        ? 'TLN'
                        : 'TL';
                return (
                  <button
                    key={sec.sectionIndex}
                    type="button"
                    onClick={() => setActiveSectionFilter(sec.sectionIndex)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      activeSectionFilter === sec.sectionIndex
                        ? 'bg-[#650f12] text-white'
                        : 'bg-current/10 hover:bg-current/15'
                    }`}
                  >
                    Phần {roman} · {shortKind} ({sec.items.length})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Question Cards List */}
      <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3">
        {questions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-current/20 p-5 text-center text-xs opacity-65">
            Chưa có câu hỏi nào. Hãy kéo thả file <span className="font-mono">.tex</span> hoặc dán
            mã chứa các khối <span className="font-mono">\begin{'{ex}'}</span> /{' '}
            <span className="font-mono">\begin{'{bt}'}</span> ở khung phía trên.
          </div>
        ) : (
          visibleSections.map((sec) => {
            const roman = ROMAN_NUMERALS[sec.sectionIndex - 1] ?? String(sec.sectionIndex);
            return (
              <div key={sec.sectionIndex} className="space-y-2.5">
                <div
                  className={`sticky top-0 z-10 flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                    isDark
                      ? 'border-white/10 bg-neutral-800 text-rose-300'
                      : 'border-[#650f12]/15 bg-[#fbf5f5] text-[#650f12]'
                  }`}
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wide">
                    Phần {roman}. {sec.sectionLabel}
                  </span>
                  <span className="rounded-full bg-[#650f12] px-2 py-0.5 text-[10px] font-bold text-white">
                    1 – {sec.items.length}
                  </span>
                </div>

                {sec.items.map((q) => {
                  const previewHtml = renderProblemCardToHtml(
                    q.rawSource,
                    {
                      title: q.defaultTitle,
                      accentColor,
                      frameStyle,
                      showAnswer,
                      showSolution,
                      fullWidth: false,
                      prettyPrint,
                      templateKind: q.kind,
                      tikzSvgs: tikzCacheByQuestion[q.id],
                    },
                    { isDarkCanvas: false }
                  );
                  const isInserted = Boolean(insertedIds[q.id]);
                  const isBusy = compilingQuestionId === q.id;
                  const hasTikz = extractTikzBlocks(q.rawSource).length > 0;

                  return (
                    <div
                      key={q.id}
                      className={`group rounded-xl border p-2 transition ${
                        isInserted
                          ? 'border-emerald-500/50 bg-emerald-500/[0.04]'
                          : 'border-current/15 hover:border-[#650f12]/60 hover:bg-current/[0.02]'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-[#650f12] px-2 py-0.5 text-[11px] font-bold text-white">
                            {q.defaultTitle}
                          </span>
                          <span className="rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] opacity-75">
                            {q.env}
                          </span>
                          {hasTikz && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600">
                              TikZ
                            </span>
                          )}
                          {isInserted && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600">
                              <Check size={10} /> Đã chèn
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleInsertSingleQuestion(q)}
                          className="flex h-7 items-center gap-1 rounded-lg bg-[#650f12] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#801419] disabled:opacity-60"
                        >
                          {isBusy ? (
                            <>
                              <Loader2 size={12} className="animate-spin" />
                              <span>Đang vẽ hình...</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} />
                              <span>{isInserted ? 'Chèn thêm' : 'Chèn lên bảng'}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div
                        onClick={() => !isBusy && void handleInsertSingleQuestion(q)}
                        title="Bấm để chèn câu này lên bảng"
                        className="max-h-[168px] cursor-pointer overflow-hidden rounded-lg"
                      >
                        <div
                          style={{
                            width: '540px',
                            zoom: 0.68,
                            fontSize: `${fontSize}px`,
                            fontFamily: resolveLatexCssFont(fontFamily),
                          }}
                          dangerouslySetInnerHTML={{ __html: previewHtml }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
