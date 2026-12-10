import {
  resolveLatexCssFont,
  type LatexFontFamily,
  type LatexFrameStyle,
  type LatexProblemConfig,
} from '../../types/scene';
import { escapeHtml, extractBracedBlocks, renderKatexSafe } from './latexRenderer';
import { findDiagramBlocks, getTikzHash } from './tikzCompilerClient';

export { extractBracedBlocks };

export type QuestionTemplateKind = 'tn' | 'ds' | 'tln' | 'tl';

export const QUESTION_TEMPLATES: {
  id: QuestionTemplateKind;
  label: string;
  snippet: string;
}[] = [
  {
    id: 'tn',
    label: 'Trắc nghiệm (TN)',
    snippet: `\\begin{ex}%Trắc nghiệm: 4 phương án, \\True trước phương án đúng
Nghiệm của phương trình $2^x=8$ là
\\choice
{$x=2$}
{\\True $x=3$}
{$x=4$}
{$x=\\log_3 2$}
\\loigiai{Ta có $2^x=8=2^3$ nên $x=3$.}
\\end{ex}`,
  },
  {
    id: 'ds',
    label: 'Đúng / sai (ĐS)',
    snippet: `\\begin{ex}%Đúng / sai: 4 mệnh đề, \\True trước mệnh đề đúng
Cho hàm số $f(x)=x^3-3x$.
\\choiceTF
{\\True $f'(x)=3x^2-3$}
{Hàm số đồng biến trên $\\mathbb{R}$}
{\\True Hàm số có hai điểm cực trị}
{\\True Giá trị cực đại của hàm số là $-2$}
\\loigiai{Ta có $f'(x)=3x^2-3=0 \\Leftrightarrow x=\\pm 1$ và $f_{\\text{CĐ}}=f(-1)=2$.}
\\end{ex}`,
  },
  {
    id: 'tln',
    label: 'Trả lời ngắn (TLN)',
    snippet: `\\begin{ex}%Trả lời ngắn: điền đáp số trong \\shortans{...}
Cấp số cộng $(u_n)$ có $u_1=2$ và công sai $d=3$. Tính $u_{10}$.
\\shortans{29}
\\loigiai{Ta có $u_{10} = u_1 + 9d = 2 + 9 \\cdot 3 = 29$.}
\\end{ex}`,
  },
  {
    id: 'tl',
    label: 'Tự luận (TL)',
    snippet: `\\begin{ex}%Tự luận
Giải phương trình $x^2-5x+6=0$.
\\loigiai{Ta có $x^2-5x+6=(x-2)(x-3)=0 \\Leftrightarrow x=2$ hoặc $x=3$.}
\\end{ex}`,
  },
];

export const FRAME_STYLE_OPTIONS: {
  id: LatexFrameStyle;
  label: string;
}[] = [
  { id: 'header-bar', label: 'Thanh tiêu đề' },
  { id: 'title-on-border', label: 'Tiêu đề trên viền' },
  { id: 'left-bar', label: 'Vạch bên trái' },
  { id: 'dashed-border', label: 'Viền nét đứt' },
  { id: 'shadow-card', label: 'Đổ bóng' },
  { id: 'exam-clean', label: 'Kiểu đề thi' },
];

export const PROBLEM_ACCENT_SWATCHES = [
  '#650f12',
  '#1d4ed8',
  '#15803d',
  '#ea580c',
  '#6d28d9',
  '#334155',
];

export interface ParsedChoiceItem {
  label: string;
  text: string;
  isCorrect: boolean;
}

export interface ParsedLatexQuestion {
  kind: QuestionTemplateKind;
  stem: string;
  sideFigure?: string;
  sideOnLeft?: boolean;
  choices: ParsedChoiceItem[];
  choiceCols?: 1 | 2 | 4;
  shortAnswer?: string;
  solution?: string;
}

function stripLatexComments(text: string): string {
  return text.replace(/((?:^|[^\\])(?:\\\\)*)%.*$/gm, '$1').trim();
}

function extractCommandBlock(text: string, commandRegex: RegExp): {
  inner: string | null;
  cleaned: string;
} {
  const match = commandRegex.exec(text);
  if (!match) return { inner: null, cleaned: text };
  const cmdStart = match.index;
  const afterCmd = text.slice(cmdStart + match[0].length);
  const { blocks, rest } = extractBracedBlocks(afterCmd, 1);
  if (blocks.length === 0) return { inner: null, cleaned: text };
  return {
    inner: blocks[0].trim(),
    cleaned: `${text.slice(0, cmdStart).trim()} ${rest}`.trim(),
  };
}

function extractDocumentBodyIfPresent(raw: string): string {
  const docMatch = /\\begin\{document\}([\s\S]*?)\\end\{document\}/i.exec(raw);
  return docMatch ? docMatch[1] : raw;
}

function splitExBlocks(raw: string): string[] {
  const source = extractDocumentBodyIfPresent(raw);
  const blocks: string[] = [];
  const envRe = /\\begin\{(ex|bt|vd|chc|printex)\}([\s\S]*?)\\end\{\1\}/gi;
  let m: RegExpExecArray | null;
  while ((m = envRe.exec(source)) !== null) {
    blocks.push(m[2]);
  }
  if (blocks.length > 0) return blocks;
  const trimmed = source.trim();
  return trimmed ? [trimmed] : [];
}

export function parseLatexQuestions(rawInput: string): ParsedLatexQuestion[] {
  const rawBlocks = splitExBlocks(rawInput);
  return rawBlocks.map((rawBlock) => parseSingleQuestionBlock(rawBlock));
}

export interface ExamTexQuestionItem {
  id: string;
  env: 'ex' | 'bt';
  kind: QuestionTemplateKind;
  sectionIndex: number;
  numberInSection: number;
  defaultTitle: string;
  sectionLabel: string;
  rawSource: string;
  parsed: ParsedLatexQuestion;
}

const SECTION_KIND_LABELS: Record<QuestionTemplateKind, string> = {
  tn: 'Trắc nghiệm nhiều lựa chọn',
  ds: 'Trắc nghiệm Đúng / Sai',
  tln: 'Trả lời ngắn',
  tl: 'Tự luận',
};

/**
 * Parses a full `.tex` exam file or pasted source, extracting all `\begin{ex}...\end{ex}`
 * and `\begin{bt}...\end{bt}` blocks with automatic per-section numbering reset
 * (e.g. 1..12 for TN -> resets to 1 for Đúng/Sai -> resets to 1 for Trả lời ngắn -> resets to 1 for Tự luận).
 */
export function parseExamTexQuestions(rawInput: string): ExamTexQuestionItem[] {
  const source = extractDocumentBodyIfPresent(rawInput);
  const envRe = /\\begin\{(ex|bt)\}([\s\S]*?)\\end\{\1\}/gi;
  const items: ExamTexQuestionItem[] = [];

  let prevKind: QuestionTemplateKind | null = null;
  let sectionIndex = 0;
  let countInSection = 0;
  let lastEnd = 0;
  let match: RegExpExecArray | null;

  while ((match = envRe.exec(source)) !== null) {
    const env = match[1].toLowerCase() === 'bt' ? 'bt' : 'ex';
    const rawSource = match[0];
    const between = source.slice(lastEnd, match.index);
    lastEnd = match.index + match[0].length;

    const parsed = parseSingleQuestionBlock(match[2]);
    const hasCounterReset = /\\setcounter\{(?:ex|bt)\}\{0\}/i.test(between);

    if (prevKind === null || parsed.kind !== prevKind || hasCounterReset) {
      sectionIndex += 1;
      countInSection = 1;
    } else {
      countInSection += 1;
    }
    prevKind = parsed.kind;

    items.push({
      id: `exam_q_${items.length + 1}`,
      env,
      kind: parsed.kind,
      sectionIndex,
      numberInSection: countInSection,
      defaultTitle: `Câu ${countInSection}`,
      sectionLabel: SECTION_KIND_LABELS[parsed.kind],
      rawSource,
      parsed,
    });
  }

  return items;
}

/**
 * Measures rendered HTML problem card dimensions offscreen so board placement and
 * bounding box match `LatexOverlayLayer` accurately.
 */
export function measureHtmlProblemCard(
  html: string,
  width: number,
  fontSize: number,
  fontFamily: LatexFontFamily = 'sans'
): { width: number; height: number } {
  const targetW = Math.max(240, Math.round(width));
  if (typeof document === 'undefined') {
    return { width: targetW, height: 180 };
  }
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.left = '-99999px';
  probe.style.top = '-99999px';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.lineHeight = '1.625';
  probe.style.width = `${targetW}px`;
  probe.style.fontSize = `${fontSize}px`;
  probe.style.fontFamily = resolveLatexCssFont(fontFamily);
  probe.innerHTML = html;

  document.body.appendChild(probe);
  const rect = probe.getBoundingClientRect();
  document.body.removeChild(probe);

  return {
    width: targetW,
    height: Math.max(72, Math.ceil(rect.height)),
  };
}

function stripCorrectFlags(rawOpt: string): { isCorrect: boolean; text: string } {
  const isCorrect = /\\True(?:TF|EXn|EX)?\b/i.test(rawOpt);
  const text = rawOpt.replace(/\\True(?:TF|EXn|EX)?\b/gi, '').trim();
  return { isCorrect, text };
}

function extractBracketArg(str: string, startPos = 0): { value: string | null; endPos: number } {
  let i = startPos;
  while (i < str.length && /\s/.test(str[i])) i++;
  if (str[i] !== '[') return { value: null, endPos: startPos };
  let depth = 0;
  const openIdx = i + 1;
  while (i < str.length) {
    if (str[i] === '\\' && i + 1 < str.length) {
      i += 2;
      continue;
    }
    if (str[i] === '[') depth++;
    else if (str[i] === ']') {
      depth--;
      if (depth === 0) {
        return { value: str.slice(openIdx, i), endPos: i + 1 };
      }
    }
    i++;
  }
  return { value: null, endPos: startPos };
}

function parseSingleQuestionBlock(rawBlock: string): ParsedLatexQuestion {
  let block = stripLatexComments(rawBlock);
  // Strip ex_test optional bracket tags like [1D1N2-4] or [Nguồn: ...]
  block = block.replace(/^\s*(?:\[[^\]]*\]\s*)+/g, '').trim();

  // Extract \begin{loigiai}...\end{loigiai}, \begin{onlysolution}...\end{onlysolution}, or \loigiai{...}
  let solution: string | undefined;
  const envSol = /\\begin\{(loigiai|onlysolution)\}([\s\S]*?)\\end\{\1\}/i.exec(block);
  if (envSol) {
    solution = envSol[2].trim();
    block = block.replace(envSol[0], '').trim();
  } else {
    const cmdSol = extractCommandBlock(block, /\\loigiai\b/i);
    if (cmdSol.inner !== null) {
      solution = cmdSol.inner;
      block = cmdSol.cleaned;
    }
  }

  // Extract top-level \immini{...}{...}, \imminiL{...}{...}, or \impicinpar{...}{...}
  let sideFigure: string | undefined;
  let sideOnLeft = false;
  const imminiMatch = /\\(imminiL|immini|impicinpar)(?:\[[^\]]*\])?\s*(?=\{)/i.exec(block);
  if (imminiMatch) {
    sideOnLeft = imminiMatch[1].toLowerCase() === 'imminil';
    const afterCmd = block.slice(imminiMatch.index + imminiMatch[0].length);
    const { blocks, rest } = extractBracedBlocks(afterCmd, 2);
    if (blocks.length === 2) {
      sideFigure = blocks[1].trim();
      block = `${block.slice(0, imminiMatch.index)}\n${blocks[0]}\n${rest}`.trim();
    }
  }

  // Determine question type: choiceTF/choiceTFn, shortans/SA, choice/motcot/haicot/boncot, dapso, or essay
  const tfMatch = /\\choiceTFn?(?:\[[^\]]*\])?/i.exec(block);
  if (tfMatch) {
    const before = block.slice(0, tfMatch.index).trim();
    const { blocks, rest } = extractBracedBlocks(block.slice(tfMatch.index + tfMatch[0].length), 8);
    const stem = rest ? `${before}\n${rest}`.trim() : before;
    const keys = ['a', 'b', 'c', 'd', 'e', 'f'];
    const choices: ParsedChoiceItem[] = blocks.map((rawOpt, idx) => {
      const { isCorrect, text } = stripCorrectFlags(rawOpt);
      return {
        label: keys[idx] ?? `${idx + 1}`,
        isCorrect,
        text,
      };
    });
    return { kind: 'ds', stem, sideFigure, sideOnLeft, choices, solution };
  }

  const saMatch = /\\(shortans|SA)(?:\[[^\]]*\])?/i.exec(block);
  if (saMatch) {
    const before = block.slice(0, saMatch.index).replace(/\\par\s*$/i, '').trim();
    const { blocks, rest } = extractBracedBlocks(block.slice(saMatch.index + saMatch[0].length), 1);
    const stem = rest ? `${before}\n${rest}`.trim() : before;
    const shortAnswer = (blocks[0] ?? '')
      .replace(/\{,\}/g, ',')
      .replace(/\$/g, '')
      .trim();
    return { kind: 'tln', stem, sideFigure, sideOnLeft, choices: [], shortAnswer, solution };
  }

  const mcMatch = /\\(choice|boncot|haicot|motcot)(?:\[([^\]]*)\])?/i.exec(block);
  if (mcMatch) {
    const cmdName = mcMatch[1].toLowerCase();
    const optVal = (mcMatch[2] ?? '').trim();
    let choiceCols: 1 | 2 | 4 | undefined =
      cmdName === 'boncot' ? 4 : cmdName === 'haicot' ? 2 : cmdName === 'motcot' ? 1 : undefined;
    if (!choiceCols && (optVal === '1' || optVal === '2' || optVal === '4')) {
      choiceCols = Number(optVal) as 1 | 2 | 4;
    }
    const before = block.slice(0, mcMatch.index).trim();
    const { blocks, rest } = extractBracedBlocks(block.slice(mcMatch.index + mcMatch[0].length), 6);
    const stem = rest ? `${before}\n${rest}`.trim() : before;
    const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
    const choices: ParsedChoiceItem[] = blocks.map((rawOpt, idx) => {
      const { isCorrect, text } = stripCorrectFlags(rawOpt);
      return {
        label: keys[idx] ?? String.fromCharCode(65 + idx),
        isCorrect,
        text,
      };
    });
    return { kind: 'tn', stem, sideFigure, sideOnLeft, choices, choiceCols, solution };
  }

  const dapsoMatch = /\\dapso(?:\[[^\]]*\])?/i.exec(block);
  if (dapsoMatch) {
    const before = block.slice(0, dapsoMatch.index).replace(/\\par\s*$/i, '').trim();
    const { blocks, rest } = extractBracedBlocks(block.slice(dapsoMatch.index + dapsoMatch[0].length), 1);
    const stem = rest ? `${before}\n${rest}`.trim() : before;
    const shortAnswer = (blocks[0] ?? '')
      .replace(/\{,\}/g, ',')
      .replace(/\$/g, '')
      .trim();
    return { kind: 'tln', stem, sideFigure, sideOnLeft, choices: [], shortAnswer, solution };
  }

  return {
    kind: 'tl',
    stem: block,
    sideFigure,
    sideOnLeft,
    choices: [],
    solution,
  };
}

function findMatchingEnvEnd(text: string, envName: string, searchFrom: number): {
  innerEnd: number;
  fullEnd: number;
} | null {
  const escaped = envName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagRe = new RegExp(`\\\\(begin|end)\\{${escaped}\\}`, 'gi');
  tagRe.lastIndex = searchFrom;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(text)) !== null) {
    if (m[1].toLowerCase() === 'begin') {
      depth++;
    } else {
      depth--;
      if (depth === 0) {
        return { innerEnd: m.index, fullEnd: m.index + m[0].length };
      }
    }
  }
  return null;
}

function expandCellMacros(cell: string): string {
  // Support \makecell[...]{line1 \\ line2}
  let out = cell.replace(/\\makecell(?:\[[^\]]*\])?\s*\{/g, '__MAKECELL__{');
  let idx = out.indexOf('__MAKECELL__{');
  while (idx !== -1) {
    const { blocks, rest } = extractBracedBlocks(out.slice(idx + '__MAKECELL__'.length), 1);
    if (blocks.length === 0) break;
    out = `${out.slice(0, idx)}${blocks[0]}${rest ? ` ${rest}` : ''}`;
    idx = out.indexOf('__MAKECELL__{');
  }
  // Unwrap \multirow{rows}{width}{content}
  let mrIdx = out.search(/\\multirow\b/);
  while (mrIdx !== -1) {
    const afterCmd = out.slice(mrIdx).replace(/^\\multirow(?:\[[^\]]*\])?/, '');
    const { blocks, rest } = extractBracedBlocks(afterCmd, 3);
    if (blocks.length < 3) break;
    out = `${out.slice(0, mrIdx)}${blocks[2]}${rest ? ` ${rest}` : ''}`;
    mrIdx = out.search(/\\multirow\b/);
  }
  return out;
}

function renderTabularHtml(
  tableBody: string,
  tikzSvgs?: Record<string, string>
): string {
  const cleanedBody = tableBody
    .replace(/\\(?:hline|cline\{[^}]*\}|toprule|midrule|bottomrule|arrayrulecolor\{[^}]*\})\b/g, '');
  const rows = splitTableRowsOutsideBraces(cleanedBody)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rows.length === 0) return '';

  const rowsHtml = rows
    .map((row, rowIdx) => {
      const rawCells = splitTableCellsOutsideBraces(row);
      const tag = rowIdx === 0 ? 'th' : 'td';
      const cellsHtml = rawCells
        .map((rawCell) => {
          const trimmed = expandCellMacros(rawCell.trim());
          const mcMatch = /^\\multicolumn\{(\d+)\}\{[^}]*\}/.exec(trimmed);
          if (mcMatch) {
            const colspan = Math.max(1, parseInt(mcMatch[1], 10) || 1);
            const { blocks } = extractBracedBlocks(trimmed.slice(mcMatch[0].length), 1);
            const cellContent = renderInlineRichLatex((blocks[0] ?? '').trim(), tikzSvgs);
            return `<${tag} colspan="${colspan}" style="border:1px solid rgba(100,116,139,0.45);padding:4px 8px;text-align:center;">${cellContent}</${tag}>`;
          }
          return `<${tag} style="border:1px solid rgba(100,116,139,0.45);padding:4px 8px;text-align:center;">${renderInlineRichLatex(
            trimmed,
            tikzSvgs
          )}</${tag}>`;
        })
        .join('');
      return `<tr>${cellsHtml}</tr>`;
    })
    .join('');

  return `<table style="border-collapse:collapse;margin:6px 0;font-size:0.94em;">${rowsHtml}</table>`;
}

function splitTableRowsOutsideBraces(body: string): string[] {
  const rows: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) depth--;
    else if (depth === 0 && ch === '\\' && body[i + 1] === '\\') {
      rows.push(body.slice(start, i));
      i += 1;
      // Skip optional \\[4pt] height
      if (body[i + 1] === '[') {
        const close = body.indexOf(']', i + 2);
        if (close !== -1) i = close;
      }
      start = i + 1;
    }
  }
  if (start < body.length) rows.push(body.slice(start));
  return rows;
}

function splitTableCellsOutsideBraces(row: string): string[] {
  const cells: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '\\' && i + 1 < row.length) {
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}' && depth > 0) depth--;
    else if (depth === 0 && ch === '&') {
      cells.push(row.slice(start, i));
      start = i + 1;
    }
  }
  cells.push(row.slice(start));
  return cells;
}

function formatListMarker(styleHint: string | null, index: number): string {
  const n = index + 1;
  const s = (styleHint ?? '').trim();
  if (!s) return `${n}.`;
  if (s === 'a)' || s === 'a.') return `${String.fromCharCode(96 + n)}${s[1]}`;
  if (s === '(a)') return `(${String.fromCharCode(96 + n)})`;
  if (s === 'A)' || s === 'A.') return `${String.fromCharCode(64 + n)}${s[1]}`;
  if (s === '(A)') return `(${String.fromCharCode(64 + n)})`;
  if (s === '1)' || s === '1.') return `${n}${s[1]}`;
  if (s === '(1)') return `(${n})`;
  const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'][index] ?? `${n}`;
  if (s === 'i)' || s === 'i.') return `${roman}${s[1]}`;
  if (s === '(i)') return `(${roman})`;
  if (s === 'I)' || s === 'I.') return `${roman.toUpperCase()}${s[1]}`;
  if (s === '(I)') return `(${roman.toUpperCase()})`;
  return `${n}.`;
}

function renderListHtml(
  ordered: boolean,
  body: string,
  tikzSvgs?: Record<string, string>,
  options: { labelStyle?: string | null; columns?: number } = {}
): string {
  const items = body
    .split(/\\item\b/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return '';

  const cols = options.columns && options.columns > 1 ? Math.min(4, options.columns) : 1;
  if (cols > 1 || options.labelStyle) {
    const gridStyle =
      cols > 1
        ? `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:4px 12px;margin:4px 0;`
        : 'display:flex;flex-direction:column;gap:2px;margin:4px 0;';
    return `<div style="${gridStyle}">${items
      .map((item, idx) => {
        const marker = ordered ? formatListMarker(options.labelStyle ?? 'a)', idx) : '•';
        return `<div style="display:flex;align-items:baseline;gap:6px;"><span style="font-weight:600;flex-shrink:0;">${escapeHtml(
          marker
        )}</span><div style="flex:1;min-width:0;">${renderInlineRichLatex(item, tikzSvgs)}</div></div>`;
      })
      .join('')}</div>`;
  }

  const tag = ordered ? 'ol' : 'ul';
  const listStyle = ordered ? 'list-style-type:decimal;' : 'list-style-type:disc;';
  return `<${tag} style="${listStyle}padding-left:1.4em;margin:4px 0;">${items
    .map((item) => `<li style="margin:2px 0;">${renderInlineRichLatex(item, tikzSvgs)}</li>`)
    .join('')}</${tag}>`;
}

function normalizeResponsiveSvg(svg: string): string {
  const wAttr = svg.match(/\bwidth="([\d.]+)(pt|px)?"/i);
  const vbAttr = svg.match(/\bviewBox="[\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)"/i);
  let pxW = 280;
  if (wAttr) {
    const rawVal = parseFloat(wAttr[1]);
    const isPt = (wAttr[2] ?? '').toLowerCase() === 'pt';
    pxW = Math.round(isPt ? rawVal * (96 / 72) * 1.25 : rawVal);
  } else if (vbAttr) {
    pxW = Math.round(parseFloat(vbAttr[1]) * (96 / 72) * 1.25);
  }
  pxW = Math.max(48, Math.min(640, pxW));

  return svg.replace(/<svg([^>]*)>/i, (_full, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth="[^"]*"/gi, '')
      .replace(/\sheight="[^"]*"/gi, '');
    return `<svg${cleaned} width="${pxW}" style="width:${pxW}px;max-width:100%;height:auto;display:block;">`;
  });
}

function renderCompiledDiagramHtml(
  code: string,
  tikzSvgs?: Record<string, string>
): string {
  const hash = getTikzHash(code);
  const compiled = tikzSvgs?.[hash];
  if (compiled) {
    return `<div style="display:inline-block;max-width:100%;margin:4px 0;padding:4px;border-radius:8px;background:rgba(255,255,255,0.96);vertical-align:middle;">${normalizeResponsiveSvg(
      compiled
    )}</div>`;
  }
  return `<div style="display:inline-flex;align-items:center;gap:6px;margin:4px 0;padding:4px 10px;border-radius:8px;border:1px dashed rgba(217,119,6,0.65);background:rgba(245,158,11,0.1);font-size:0.8em;color:#b45309;"><span>Hình TikZ đang biên dịch bằng TeX Live...</span></div>`;
}

function wrapMathEnvForKatex(envName: string, body: string): string {
  const lower = envName.toLowerCase();
  const cleanBody = body.replace(/\\(?:label|tag)\{[^}]*\}/g, '').trim();
  if (lower === 'align' || lower === 'align*' || lower === 'eqnarray' || lower === 'eqnarray*') {
    return `\\begin{aligned}${cleanBody}\\end{aligned}`;
  }
  if (lower === 'gather' || lower === 'gather*') {
    return `\\begin{gathered}${cleanBody}\\end{gathered}`;
  }
  if (lower === 'equation' || lower === 'equation*') {
    return cleanBody;
  }
  return `\\begin{${envName}}${cleanBody}\\end{${envName}}`;
}

const CALLOUT_LABELS: Record<string, { label: string; border: string; bg: string }> = {
  luuy: { label: 'Lưu ý', border: '#64748b', bg: 'rgba(100,116,139,0.08)' },
  note: { label: 'Lưu ý', border: '#dc2626', bg: 'rgba(220,38,38,0.07)' },
  tomtat: { label: 'Tóm tắt', border: '#475569', bg: 'rgba(71,85,105,0.06)' },
  dl: { label: 'Định lý', border: '#334155', bg: 'rgba(51,65,85,0.07)' },
  dn: { label: 'Định nghĩa', border: '#0891b2', bg: 'rgba(8,145,178,0.08)' },
  dang: { label: 'Dạng toán', border: '#1e293b', bg: 'rgba(30,41,59,0.06)' },
  tc: { label: 'Tính chất', border: '#4f46e5', bg: 'rgba(79,70,229,0.06)' },
  hq: { label: 'Hệ quả', border: '#0d9488', bg: 'rgba(13,148,136,0.06)' },
  nx: { label: 'Nhận xét', border: '#d97706', bg: 'rgba(217,119,6,0.07)' },
  tcolorbox: { label: '', border: '#64748b', bg: 'rgba(100,116,139,0.06)' },
};

const CASIO_KEY_HTML: Record<string, string> = {
  onk: 'ON',
  ack: 'AC',
  shiftk: 'SHIFT',
  alphak: 'ALPHA',
  menuk: 'MENU',
  delk: 'DEL',
  calck: 'CALC',
  engk: 'ENG',
  optnk: 'OPTN',
  stok: 'STO',
  abovek: '▲',
  belowk: '▼',
  leftk: '◀',
  rightk: '▶',
  intk: '∫',
  vark: 'x',
  dfrack: '□/□',
  sqrtk: '√□',
  inversek: 'x⁻¹',
  logk: 'log',
  lnk: 'ln',
  tank: 'tan',
  cosk: 'cos',
  sink: 'sin',
  circk: '° ′ ″',
  signk: '(−)',
  openk: '(',
  closek: ')',
  convertk: 'S⇔D',
  dotk: '.',
  ansk: 'Ans',
  subk: '−',
  addk: '+',
  mulk: '×',
  divk: '÷',
  equalk: '=',
  morerememberk: 'M+',
  zerok: '0',
  onek: '1',
  twok: '2',
  threek: '3',
  fourk: '4',
  fivek: '5',
  sixk: '6',
  sevenk: '7',
  eightk: '8',
  ninek: '9',
};

function resolveLatexColor(spec: string): string {
  const first = spec.split('!')[0].trim().toLowerCase();
  const map: Record<string, string> = {
    red: '#dc2626',
    blue: '#2563eb',
    green: '#16a34a',
    cyan: '#0891b2',
    magenta: '#db2777',
    yellow: '#ca8a04',
    orange: '#ea580c',
    violet: '#7c3aed',
    purple: '#7c3aed',
    brown: '#92400e',
    gray: '#64748b',
    black: '#0f172a',
    white: '#ffffff',
  };
  return map[first] ?? (spec.startsWith('#') ? spec : 'inherit');
}

function renderProseFragment(prose: string): string {
  if (!prose) return '';

  // Preprocess harmless layout commands & line breaks safely
  let normalized = prose
    .replace(/\r\n/g, '\n')
    .replace(/\\(?:centering|noindent|hfill|smallskip|medskip|bigskip|leavevmode|strut)\b/g, '')
    .replace(/\\newline\b|\\linebreak(?:\[\d+\])?/g, '<BR_LINE>')
    .replace(/\n{2,}|\\par\b/g, '<BR_PARA>')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '<BR_LINE>')
    .replace(/\n/g, ' ');

  const renderBraceRange = (input: string): string => {
    let out = '';
    let i = 0;
    const n = input.length;

    while (i < n) {
      // Escaped special LaTeX chars
      if (input[i] === '\\' && i + 1 < n) {
        const next = input[i + 1];
        if (next === '$' || next === '%' || next === '_' || next === '&' || next === '#' || next === '{' || next === '}') {
          out += escapeHtml(next);
          i += 2;
          continue;
        }
        if (next === ',' || next === ':' || next === ';') {
          out += '&thinsp;';
          i += 2;
          continue;
        }
        if (next === ' ') {
          out += '&nbsp;';
          i += 2;
          continue;
        }

        const cmdMatch = /^\\([a-zA-Z@]+)/.exec(input.slice(i));
        if (cmdMatch) {
          const cmd = cmdMatch[1];
          const afterCmdIdx = i + cmdMatch[0].length;

          if (cmd === 'quad') {
            out += '&emsp;';
            i = afterCmdIdx;
            continue;
          }
          if (cmd === 'qquad') {
            out += '&emsp;&emsp;';
            i = afterCmdIdx;
            continue;
          }
          if (cmd === 'dangersign') {
            i = afterCmdIdx;
            const opt = extractBracketArg(input, i);
            i = opt.endPos;
            out += '<span style="color:#dc2626;font-weight:700;" title="Chú ý">⚠</span>';
            continue;
          }
          if (cmd === 'faEdit') {
            out += '✎';
            i = afterCmdIdx;
            continue;
          }
          if (cmd === 'faFolderOpen' || cmd === 'faFolderOpenO') {
            out += '📂';
            i = afterCmdIdx;
            continue;
          }
          if (cmd === 'faCheck') {
            out += '✓';
            i = afterCmdIdx;
            continue;
          }
          if (CASIO_KEY_HTML[cmd]) {
            out += `<kbd style="display:inline-block;padding:0 4px;margin:0 1px;border-radius:4px;border:1px solid rgba(100,116,139,0.5);background:rgba(148,163,184,0.16);font-family:sans-serif;font-size:0.78em;font-weight:700;line-height:1.45;">${escapeHtml(
              CASIO_KEY_HTML[cmd]
            )}</kbd>`;
            i = afterCmdIdx;
            continue;
          }

          if (cmd === 'textbf' || cmd === 'textit' || cmd === 'emph' || cmd === 'underline' || cmd === 'texttt' || cmd === 'text' || cmd === 'textrm' || cmd === 'textsf' || cmd === 'textsc' || cmd === 'circled' || cmd === 'boxEX' || cmd === 'url') {
            let argStart = afterCmdIdx;
            if (cmd === 'boxEX') {
              argStart = extractBracketArg(input, argStart).endPos;
            }
            const { blocks } = extractBracedBlocks(input.slice(argStart), 1);
            if (blocks.length === 1) {
              const innerHtml = renderBraceRange(blocks[0]);
              if (cmd === 'textbf') out += `<strong>${innerHtml}</strong>`;
              else if (cmd === 'textit' || cmd === 'emph') out += `<em>${innerHtml}</em>`;
              else if (cmd === 'underline') out += `<span style="text-decoration:underline">${innerHtml}</span>`;
              else if (cmd === 'texttt' || cmd === 'url') out += `<code style="font-family:monospace;font-size:0.92em;">${innerHtml}</code>`;
              else if (cmd === 'circled') out += `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.25em;height:1.25em;border:1px solid currentColor;border-radius:9999px;font-size:0.85em;padding:0 3px;">${innerHtml}</span>`;
              else if (cmd === 'boxEX') out += `<span style="display:inline-block;border:1px solid currentColor;border-radius:3px;padding:0 4px;">${innerHtml}</span>`;
              else out += innerHtml;
              i = argStart + getConsumedLength(input, argStart, 1);
              continue;
            }
          }

          if (cmd === 'textcolor' || cmd === 'href') {
            const { blocks } = extractBracedBlocks(input.slice(afterCmdIdx), 2);
            if (blocks.length === 2) {
              const consumed = getConsumedLength(input, afterCmdIdx, 2);
              const innerHtml = renderBraceRange(blocks[1]);
              if (cmd === 'textcolor') {
                out += `<span style="color:${resolveLatexColor(blocks[0])}">${innerHtml}</span>`;
              } else {
                out += `<span style="text-decoration:underline">${innerHtml}</span>`;
              }
              i = afterCmdIdx + consumed;
              continue;
            }
          }
        }
      }

      // Brace group { ... } e.g. {\color{red} text}, {\bf text}, {\it text}, {,}
      if (input[i] === '{') {
        const { blocks } = extractBracedBlocks(input.slice(i), 1);
        if (blocks.length === 1) {
          const inner = blocks[0];
          const consumed = getConsumedLength(input, i, 1);
          const colorMatch = /^\\color\{([^}]+)\}\s*([\s\S]*)$/.exec(inner);
          const bfMatch = /^\\(?:bfseries|bf)\b\s*([\s\S]*)$/.exec(inner);
          const itMatch = /^\\(?:itshape|it)\b\s*([\s\S]*)$/.exec(inner);
          if (colorMatch) {
            out += `<span style="color:${resolveLatexColor(colorMatch[1])}">${renderBraceRange(colorMatch[2])}</span>`;
          } else if (bfMatch) {
            out += `<strong>${renderBraceRange(bfMatch[1])}</strong>`;
          } else if (itMatch) {
            out += `<em>${renderBraceRange(itMatch[1])}</em>`;
          } else {
            out += renderBraceRange(inner);
          }
          i += consumed;
          continue;
        }
      }

      if (input[i] === '~') {
        out += '&nbsp;';
        i++;
        continue;
      }

      if (input.startsWith('``', i) || input.startsWith("''", i)) {
        out += '"';
        i += 2;
        continue;
      }

      if (input.startsWith('<BR_PARA>', i)) {
        out += '<br/>';
        i += '<BR_PARA>'.length;
        continue;
      }
      if (input.startsWith('<BR_LINE>', i)) {
        out += '<br/>';
        i += '<BR_LINE>'.length;
        continue;
      }

      out += escapeHtml(input[i]);
      i++;
    }

    return out;
  };

  normalized = renderBraceRange(normalized);
  return normalized;
}

function getConsumedLength(source: string, start: number, count: number): number {
  let i = start;
  let found = 0;
  while (i < source.length && found < count) {
    while (i < source.length && /\s/.test(source[i])) i++;
    if (source[i] !== '{') break;
    let depth = 0;
    while (i < source.length) {
      if (source[i] === '\\' && i + 1 < source.length) {
        i += 2;
        continue;
      }
      if (source[i] === '{') depth++;
      else if (source[i] === '}') {
        depth--;
        if (depth === 0) {
          i++;
          found++;
          break;
        }
      }
      i++;
    }
  }
  return i - start;
}

const LAYOUT_ENVS = new Set(['center', 'flushleft', 'flushright']);
const TABLE_ENVS = new Set(['tabular', 'tabularx', 'array']);
const LIST_ENVS = new Set(['enumerate', 'itemize', 'listex', 'enumex', 'enumexv', 'taskex']);
const MATH_ENVS = new Set([
  'align',
  'align*',
  'aligned',
  'gather',
  'gather*',
  'eqnarray',
  'eqnarray*',
  'equation',
  'equation*',
  'cases',
]);

/**
 * Renders rich LaTeX fragment supporting $...$, $$...$$, \[...\], \(...\), align/cases,
 * center, enumerate/listEX/enumEX, tabular, \immini, callouts, and compiled TikZ/forest SVGs.
 */
export function renderInlineRichLatex(
  raw: string,
  tikzSvgs?: Record<string, string>
): string {
  if (!raw.trim()) return '';

  const diagrams = findDiagramBlocks(raw);
  let diagIdx = 0;
  let out = '';
  let pos = 0;
  const n = raw.length;

  const nextTokenRe =
    /\\begin\{(center|flushleft|flushright|tabularx?|array|enumerate|itemize|listEX|enumEXV?|taskEX|align\*?|aligned|gather\*?|eqnarray\*?|equation\*?|cases|luuy|tomtat|dl|dn|dang|note|nx|tc|hq|tcolorbox)\}|\\(imminiL|immini|impicinpar)\b|\$\$|\\\[|\\\(|(?<!\\)\$/gi;

  while (pos < n) {
    while (diagIdx < diagrams.length && diagrams[diagIdx].end <= pos) {
      diagIdx++;
    }
    const nextDiagram = diagIdx < diagrams.length ? diagrams[diagIdx] : null;

    nextTokenRe.lastIndex = pos;
    const tokenMatch = nextTokenRe.exec(raw);

    const diagStart = nextDiagram ? nextDiagram.start : Infinity;
    const tokStart = tokenMatch ? tokenMatch.index : Infinity;

    if (diagStart === Infinity && tokStart === Infinity) {
      out += renderProseFragment(raw.slice(pos));
      break;
    }

    // 1. Diagram block comes first (or starts before any inner \begin{...} inside it)
    if (nextDiagram && diagStart <= tokStart) {
      if (diagStart > pos) {
        out += renderProseFragment(raw.slice(pos, diagStart));
      }
      out += renderCompiledDiagramHtml(nextDiagram.code, tikzSvgs);
      pos = nextDiagram.end;
      diagIdx++;
      continue;
    }

    if (!tokenMatch) break;
    if (tokStart > pos) {
      out += renderProseFragment(raw.slice(pos, tokStart));
    }

    const tok = tokenMatch[0];
    const tokLower = tok.toLowerCase();

    // 2. \begin{env}
    if (tokenMatch[1]) {
      const envName = tokenMatch[1];
      const envLower = envName.toLowerCase();
      const afterBegin = tokStart + tok.length;
      const endInfo = findMatchingEnvEnd(raw, envName, afterBegin);
      if (!endInfo) {
        out += renderProseFragment(tok);
        pos = afterBegin;
        continue;
      }

      const rawInner = raw.slice(afterBegin, endInfo.innerEnd);

      if (LAYOUT_ENVS.has(envLower)) {
        const align = envLower === 'flushright' ? 'right' : envLower === 'flushleft' ? 'left' : 'center';
        out += `<div style="text-align:${align};margin:6px 0;">${renderInlineRichLatex(
          rawInner,
          tikzSvgs
        )}</div>`;
      } else if (TABLE_ENVS.has(envLower)) {
        let cursor = 0;
        const optPos = extractBracketArg(rawInner, cursor);
        cursor = optPos.endPos;
        if (envLower === 'tabularx') {
          cursor += getConsumedLength(rawInner, cursor, 1); // width arg
        }
        cursor += getConsumedLength(rawInner, cursor, 1); // colspec arg
        out += renderTabularHtml(rawInner.slice(cursor), tikzSvgs);
      } else if (LIST_ENVS.has(envLower)) {
        let cursor = 0;
        const opt1 = extractBracketArg(rawInner, cursor);
        cursor = opt1.endPos;
        let labelStyle: string | null = opt1.value;
        let columns = 1;

        if (envLower === 'listex' && opt1.value && /^\d+$/.test(opt1.value.trim())) {
          columns = parseInt(opt1.value.trim(), 10);
          labelStyle = 'a)';
        } else if (envLower === 'enumex' || envLower === 'enumexv') {
          const { blocks } = extractBracedBlocks(rawInner.slice(cursor), 1);
          if (blocks.length === 1 && /^\d+$/.test(blocks[0].trim())) {
            columns = parseInt(blocks[0].trim(), 10);
            cursor += getConsumedLength(rawInner, cursor, 1);
          }
          if (!labelStyle) labelStyle = 'a)';
        } else if (envLower === 'taskex') {
          while (cursor < rawInner.length && /\s/.test(rawInner[cursor])) cursor++;
          if (rawInner[cursor] === '(') {
            const closeParen = rawInner.indexOf(')', cursor + 1);
            if (closeParen !== -1) {
              const colStr = rawInner.slice(cursor + 1, closeParen).trim();
              if (/^\d+$/.test(colStr)) columns = parseInt(colStr, 10);
              cursor = closeParen + 1;
            }
          }
        }

        const ordered = envLower !== 'itemize';
        out += renderListHtml(ordered, rawInner.slice(cursor), tikzSvgs, {
          labelStyle: ordered ? labelStyle : null,
          columns,
        });
      } else if (MATH_ENVS.has(envLower)) {
        const mathTex = wrapMathEnvForKatex(envName, rawInner);
        out += `<div style="margin:4px 0;text-align:center;">${renderKatexSafe(mathTex, true)}</div>`;
      } else if (CALLOUT_LABELS[envLower]) {
        const meta = CALLOUT_LABELS[envLower];
        let cursor = 0;
        const optArg = extractBracketArg(rawInner, cursor);
        cursor = optArg.endPos;
        let header = meta.label;
        if (envLower === 'dang') {
          const { blocks } = extractBracedBlocks(rawInner.slice(cursor), 1);
          if (blocks.length === 1) {
            header = blocks[0].trim() ? `Dạng: ${blocks[0].trim()}` : meta.label;
            cursor += getConsumedLength(rawInner, cursor, 1);
          }
        }
        const titleHtml = header
          ? `<div style="font-weight:700;color:${meta.border};margin-bottom:2px;">${escapeHtml(header)}</div>`
          : '';
        out += `<div style="margin:6px 0;padding:6px 10px;border-radius:6px;background:${meta.bg};border-left:3px solid ${meta.border};">${titleHtml}${renderInlineRichLatex(
          rawInner.slice(cursor),
          tikzSvgs
        )}</div>`;
      }

      pos = endInfo.fullEnd;
      continue;
    }

    // 3. Inline \immini / \imminiL / \impicinpar (e.g. inside \loigiai)
    if (tokenMatch[2]) {
      const sideOnLeft = tokenMatch[2].toLowerCase() === 'imminil';
      const afterCmd = tokStart + tok.length;
      const opt = extractBracketArg(raw, afterCmd);
      const { blocks } = extractBracedBlocks(raw.slice(opt.endPos), 2);
      if (blocks.length === 2) {
        const consumed = getConsumedLength(raw, opt.endPos, 2);
        const textHtml = renderInlineRichLatex(blocks[0], tikzSvgs);
        const figHtml = renderInlineRichLatex(blocks[1], tikzSvgs);
        out += `<div style="display:flex;flex-direction:${
          sideOnLeft ? 'row-reverse' : 'row'
        };align-items:flex-start;justify-content:space-between;gap:14px;margin:4px 0;">
          <div style="flex:1;min-width:0;">${textHtml}</div>
          <div style="flex-shrink:0;">${figHtml}</div>
        </div>`;
        pos = opt.endPos + consumed;
        continue;
      }
      out += renderProseFragment(tok);
      pos = afterCmd;
      continue;
    }

    // 4. Display & inline math delimiters
    if (tok === '$$') {
      const end = raw.indexOf('$$', tokStart + 2);
      if (end !== -1) {
        out += `<div style="margin:4px 0;text-align:center;">${renderKatexSafe(
          raw.slice(tokStart + 2, end),
          true
        )}</div>`;
        pos = end + 2;
        continue;
      }
    } else if (tokLower === '\\[') {
      const end = raw.indexOf('\\]', tokStart + 2);
      if (end !== -1) {
        out += `<div style="margin:4px 0;text-align:center;">${renderKatexSafe(
          raw.slice(tokStart + 2, end),
          true
        )}</div>`;
        pos = end + 2;
        continue;
      }
    } else if (tokLower === '\\(') {
      const end = raw.indexOf('\\)', tokStart + 2);
      if (end !== -1) {
        out += renderKatexSafe(raw.slice(tokStart + 2, end), false);
        pos = end + 2;
        continue;
      }
    } else if (tok === '$') {
      let end = tokStart + 1;
      let found = -1;
      while (end < n) {
        if (raw[end] === '\\' && end + 1 < n) {
          end += 2;
          continue;
        }
        if (raw[end] === '\n' && /^\s*\n/.test(raw.slice(end + 1))) {
          break;
        }
        if (raw[end] === '$') {
          found = end;
          break;
        }
        end++;
      }
      if (found !== -1) {
        out += renderKatexSafe(raw.slice(tokStart + 1, found), false);
        pos = found + 1;
        continue;
      }
    }

    out += escapeHtml(tok);
    pos = tokStart + tok.length;
  }

  return out;
}

function inferChoiceGridColumns(
  choices: ParsedChoiceItem[],
  explicitCols?: 1 | 2 | 4,
  prettyPrint = true
): number {
  if (!prettyPrint) return 2;
  if (explicitCols) return explicitCols;
  const maxLen = choices.reduce((m, c) => Math.max(m, c.text.replace(/\$|\\\w+/g, '').length), 0);
  if (maxLen <= 16) return 4;
  if (maxLen <= 38) return 2;
  return 1;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(101, 15, 18, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Renders full parsed problem card(s) with the chosen frame preset and customization options.
 * Used identically inside LatexEditorModal preview, mini frame cards, and ChalkFlow board overlay!
 */
export function renderProblemCardToHtml(
  rawLatex: string,
  config: LatexProblemConfig,
  options: { isDarkCanvas?: boolean } = {}
): string {
  const questions = parseLatexQuestions(rawLatex);
  if (questions.length === 0) return '';

  const accent = config.accentColor || '#650f12';
  const softTint = hexToRgba(accent, 0.06);
  const borderTint = hexToRgba(accent, 0.42);
  const isCleanExam = config.frameStyle === 'exam-clean';
  const textColor = isCleanExam && options.isDarkCanvas ? '#f8fafc' : '#1e293b';

  return questions
    .map((q, idx) => {
      const cardTitle =
        questions.length > 1
          ? config.title.trim().replace(/\d+$/, '')
            ? `${config.title.trim().replace(/\s*\d+$/, '')} ${idx + 1}`
            : `Câu ${idx + 1}`
          : config.title.trim() || 'Câu 1';

      const stemHtml = renderInlineRichLatex(q.stem, config.tikzSvgs);
      const sideHtml = q.sideFigure
        ? renderInlineRichLatex(q.sideFigure, config.tikzSvgs)
        : '';

      const stemBlock = sideHtml
        ? `<div style="display:flex;flex-direction:${q.sideOnLeft ? 'row-reverse' : 'row'};align-items:flex-start;justify-content:space-between;gap:14px;">
            <div style="flex:1;min-width:0;">${stemHtml}</div>
            <div style="flex-shrink:0;">${sideHtml}</div>
          </div>`
        : `<div>${stemHtml}</div>`;

      let choicesHtml = '';
      if (q.kind === 'tn' && q.choices.length > 0) {
        const cols = inferChoiceGridColumns(q.choices, q.choiceCols, config.prettyPrint);
        choicesHtml = `<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:6px 14px;margin-top:8px;">
          ${q.choices
            .map((ch) => {
              const highlight = config.showAnswer && ch.isCorrect;
              const badgeStyle = highlight
                ? `background:${accent};color:#fff;box-shadow:0 0 0 2px ${hexToRgba(accent, 0.25)};`
                : `background:${accent};color:#fff;`;
              const rowStyle = highlight
                ? `background:${hexToRgba(accent, 0.1)};border-radius:6px;padding:2px 6px;font-weight:600;color:${accent};`
                : `padding:2px 0;`;
              return `<div style="display:flex;align-items:baseline;gap:6px;${rowStyle}">
                <span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.25em;height:1.25em;border-radius:4px;font-size:0.8em;font-weight:700;flex-shrink:0;${badgeStyle}">${ch.label}</span>
                <span>${renderInlineRichLatex(ch.text, config.tikzSvgs)}</span>
              </div>`;
            })
            .join('')}
        </div>`;
      } else if (q.kind === 'ds' && q.choices.length > 0) {
        if (config.prettyPrint) {
          const isDarkClean = isCleanExam && Boolean(options.isDarkCanvas);
          const circleBorder = isDarkClean ? '#cbd5e1' : '#475569';
          const rowEven = isDarkClean ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.035)';
          const rowOdd = isDarkClean ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.07)';
          choicesHtml = `<div style="margin-top:8px;">
            <div style="display:grid;grid-template-columns:22px 1fr 44px 44px;gap:4px;align-items:center;margin-bottom:4px;">
              <div></div>
              <div style="background:${accent};color:#ffffff;border-radius:4px;padding:2px 8px;text-align:center;font-weight:700;font-size:0.82em;">Mệnh đề</div>
              <div style="background:${accent};color:#ffffff;border-radius:4px;padding:2px 4px;text-align:center;font-weight:700;font-size:0.82em;">Đúng</div>
              <div style="background:${accent};color:#ffffff;border-radius:4px;padding:2px 4px;text-align:center;font-weight:700;font-size:0.82em;">Sai</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:3px;">
              ${q.choices
                .map((ch, rIdx) => {
                  const rowBg = rIdx % 2 === 0 ? rowEven : rowOdd;
                  const trueChecked = config.showAnswer && ch.isCorrect;
                  const falseChecked = config.showAnswer && !ch.isCorrect;
                  const circleBase =
                    'display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:9999px;margin:0 auto;';
                  const trueCircleStyle = trueChecked
                    ? `${circleBase}background:${accent};border:1.5px solid ${accent};color:#ffffff;font-size:9px;font-weight:700;`
                    : `${circleBase}border:1.5px solid ${circleBorder};background:transparent;`;
                  const falseCircleStyle = falseChecked
                    ? `${circleBase}background:${accent};border:1.5px solid ${accent};color:#ffffff;font-size:9px;font-weight:700;`
                    : `${circleBase}border:1.5px solid ${circleBorder};background:transparent;`;
                  return `<div style="display:grid;grid-template-columns:22px 1fr 44px 44px;gap:4px;align-items:center;">
                    <div style="display:flex;justify-content:center;">
                      <span style="display:inline-flex;align-items:center;justify-content:center;width:1.3em;height:1.3em;border-radius:9999px;background:${accent};color:#ffffff;font-size:0.78em;font-weight:700;">${ch.label}</span>
                    </div>
                    <div style="background:${rowBg};border-radius:4px;padding:3px 8px;min-width:0;">${renderInlineRichLatex(
                    ch.text,
                    config.tikzSvgs
                  )}</div>
                    <div style="background:${rowBg};border-radius:4px;padding:4px 0;display:flex;align-items:center;justify-content:center;">
                      <span style="${trueCircleStyle}">${trueChecked ? '✓' : ''}</span>
                    </div>
                    <div style="background:${rowBg};border-radius:4px;padding:4px 0;display:flex;align-items:center;justify-content:center;">
                      <span style="${falseCircleStyle}">${falseChecked ? '✓' : ''}</span>
                    </div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`;
        } else {
          choicesHtml = `<div style="display:grid;grid-template-columns:1fr;gap:4px;margin-top:8px;">
            ${q.choices
              .map((ch) => {
                const ansPill = config.showAnswer
                  ? `<span style="margin-left:6px;padding:1px 6px;border-radius:4px;font-size:0.78em;font-weight:700;background:${
                      ch.isCorrect ? '#16a34a' : '#dc2626'
                    };color:#fff;">${ch.isCorrect ? 'Đ' : 'S'}</span>`
                  : '';
                return `<div style="display:flex;align-items:baseline;gap:5px;">
                  <span style="font-weight:700;color:${accent};flex-shrink:0;">${ch.label})</span>
                  <span>${renderInlineRichLatex(ch.text, config.tikzSvgs)}${ansPill}</span>
                </div>`;
              })
              .join('')}
          </div>`;
        }
      } else if (q.kind === 'tln') {
        if (config.prettyPrint) {
          const dotSpan = `<span style="width:3px;height:3px;border-radius:1px;background:${accent};display:block;"></span>`;
          choicesHtml = `<div style="margin-top:8px;display:flex;justify-content:flex-end;">
            <div style="display:inline-flex;flex-direction:column;align-items:stretch;min-width:136px;">
              <div style="margin-left:12px;background:${accent};color:#ffffff;font-weight:700;font-size:0.72em;letter-spacing:0.04em;text-align:center;border-radius:4px;padding:2px 10px;">KẾT QUẢ:</div>
              <div style="margin-top:3px;display:flex;align-items:center;gap:4px;">
                <div style="display:grid;grid-template-columns:repeat(2,3px);gap:2px;flex-shrink:0;">
                  ${dotSpan}${dotSpan}${dotSpan}${dotSpan}${dotSpan}${dotSpan}
                </div>
                <div style="flex:1;min-width:112px;min-height:26px;border:1.5px solid ${accent};border-radius:5px;background:#ffffff;color:${accent};font-weight:700;font-size:0.92em;display:flex;align-items:center;justify-content:center;padding:2px 8px;">
                  ${config.showAnswer && q.shortAnswer ? escapeHtml(q.shortAnswer) : ''}
                </div>
              </div>
            </div>
          </div>`;
        } else if (config.showAnswer && q.shortAnswer) {
          choicesHtml = `<div style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:6px;background:${softTint};border:1px solid ${borderTint};font-size:0.9em;">
            <strong style="color:${accent};">Đáp số:</strong>
            <span>${escapeHtml(q.shortAnswer)}</span>
          </div>`;
        }
      }

      let solutionHtml = '';
      if (config.showSolution && q.solution) {
        solutionHtml = `<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:${softTint};border-left:3px solid ${accent};font-size:0.94em;">
          <div style="font-weight:700;color:${accent};margin-bottom:3px;">Lời giải</div>
          <div>${renderInlineRichLatex(q.solution, config.tikzSvgs)}</div>
        </div>`;
      }

      const inlineTitlePrefix =
        config.frameStyle === 'exam-clean'
          ? `<strong style="color:${accent};font-weight:700;margin-right:6px;">${escapeHtml(
              cardTitle
            )}.</strong>`
          : `<strong style="color:${accent};font-weight:700;margin-right:6px;">${escapeHtml(
              cardTitle
            )}</strong>`;

      const innerBody =
        config.frameStyle === 'header-bar' || config.frameStyle === 'title-on-border'
          ? `${stemBlock}${choicesHtml}${solutionHtml}`
          : `${
              sideHtml
                ? `<div style="display:flex;flex-direction:${q.sideOnLeft ? 'row-reverse' : 'row'};align-items:flex-start;justify-content:space-between;gap:14px;">
                    <div style="flex:1;min-width:0;">${inlineTitlePrefix}${stemHtml}</div>
                    <div style="flex-shrink:0;">${sideHtml}</div>
                  </div>`
                : `<div>${inlineTitlePrefix}${stemHtml}</div>`
            }${choicesHtml}${solutionHtml}`;

      const cardMarginBottom = questions.length > 1 ? 'margin-bottom:12px;' : '';

      switch (config.frameStyle) {
        case 'header-bar':
          return `<div style="${cardMarginBottom}border-radius:10px;border:1.5px solid ${accent};background:#ffffff;color:${textColor};overflow:hidden;box-shadow:0 2px 6px rgba(15,23,42,0.06);">
            <div style="background:${accent};color:#ffffff;padding:5px 12px;font-weight:700;font-size:0.92em;">${escapeHtml(cardTitle)}</div>
            <div style="padding:10px 14px;line-height:1.55;">${innerBody}</div>
          </div>`;

        case 'title-on-border':
          return `<div style="${cardMarginBottom}position:relative;margin-top:10px;border-radius:10px;border:1.5px solid ${accent};background:#ffffff;color:${textColor};padding:14px 14px 11px;line-height:1.55;">
            <span style="position:absolute;top:-11px;left:12px;background:${accent};color:#ffffff;padding:1px 10px;border-radius:6px;font-weight:700;font-size:0.86em;">${escapeHtml(
              cardTitle
            )}</span>
            ${innerBody}
          </div>`;

        case 'left-bar':
          return `<div style="${cardMarginBottom}background:#ffffff;border-left:4px solid ${accent};border-radius:0 8px 8px 0;color:${textColor};overflow:hidden;">
            <div style="background:${softTint};padding:10px 14px;line-height:1.55;">${innerBody}</div>
          </div>`;

        case 'dashed-border':
          return `<div style="${cardMarginBottom}border:1.5px dashed ${borderTint};border-radius:10px;background:#ffffff;color:${textColor};padding:10px 14px;line-height:1.55;">
            ${innerBody}
          </div>`;

        case 'shadow-card':
          return `<div style="${cardMarginBottom}border-top:3px solid ${accent};border-radius:8px;background:#ffffff;color:${textColor};padding:10px 14px;line-height:1.55;box-shadow:0 4px 14px rgba(15,23,42,0.14);border-left:1px solid rgba(15,23,42,0.08);border-right:1px solid rgba(15,23,42,0.08);border-bottom:1px solid rgba(15,23,42,0.08);">
            ${innerBody}
          </div>`;

        case 'exam-clean':
        default:
          return `<div style="${cardMarginBottom}color:${textColor};padding:2px 4px;line-height:1.55;">
            ${innerBody}
          </div>`;
      }
    })
    .join('');
}
