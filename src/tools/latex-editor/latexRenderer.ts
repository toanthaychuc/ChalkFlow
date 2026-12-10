import katex from 'katex';
import { resolveLatexCssFont, type LatexFontFamily } from '../../types/scene';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Extracts top-level {...} blocks sequentially starting from index 0 of `str`. */
export function extractBracedBlocks(
  str: string,
  maxCount = 20
): {
  blocks: string[];
  rest: string;
} {
  const blocks: string[] = [];
  let i = 0;
  const n = str.length;

  while (i < n && blocks.length < maxCount) {
    while (i < n && /\s/.test(str[i])) i++;
    if (i >= n || str[i] !== '{') break;

    let depth = 0;
    const start = i + 1;
    let end = -1;
    while (i < n) {
      const ch = str[i];
      if (ch === '\\' && i + 1 < n) {
        i += 2;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i;
          i++;
          break;
        }
      }
      i++;
    }
    if (end === -1) break;
    blocks.push(str.slice(start, end));
  }

  return { blocks, rest: str.slice(i).trim() };
}

const KATEX_VIET_MACROS: Record<string, string> = {
  '\\vv': '\\overrightarrow{#1}',
  '\\wideparen': '\\overset{\\frown}{#1}',
  '\\tg': '\\operatorname{tg}',
  '\\cotg': '\\operatorname{cotg}',
  '\\arctg': '\\operatorname{arctg}',
  '\\arccotg': '\\operatorname{arccotg}',
  '\\degree': '^\\circ',
  '\\R': '\\mathbb{R}',
};

function normalizeMathMacros(expr: string): string {
  return expr
    .replace(/\\overrightarrow\b/g, '\\overrightarrow')
    .replace(/\\vec\b/g, '\\overrightarrow')
    .trim();
}

export function expandExTestMathSystems(expr: string): string {
  // Replace \heva{ a \\ b } -> \begin{cases} a \\ b \end{cases}
  // and \hoac{ a \\ b } -> \left[\begin{array}{l} a \\ b \end{array}\right. (or aligned when & is used)
  let out = expr;

  for (const cmd of ['\\heva', '\\hoac'] as const) {
    let searchFrom = 0;
    while (searchFrom < out.length) {
      const idx = out.indexOf(cmd, searchFrom);
      if (idx === -1) break;
      const nextChar = out[idx + cmd.length];
      if (nextChar && /[a-zA-Z]/.test(nextChar)) {
        searchFrom = idx + cmd.length;
        continue;
      }
      const { blocks, rest } = extractBracedBlocks(out.slice(idx + cmd.length), 1);
      if (blocks.length === 0) {
        searchFrom = idx + cmd.length;
        continue;
      }
      const body = blocks[0];
      let replacement: string;
      if (cmd === '\\heva') {
        replacement = `\\begin{cases}${body}\\end{cases}`;
      } else {
        const hasAmp = /(^|[^\\])&/.test(body);
        replacement = hasAmp
          ? `\\left[\\begin{aligned}${body}\\end{aligned}\\right.`
          : `\\left[\\begin{array}{l}${body}\\end{array}\\right.`;
      }
      out = `${out.slice(0, idx)}${replacement}${rest ? ` ${rest}` : ''}`;
      searchFrom = idx + replacement.length;
    }
  }

  return normalizeMathMacros(out);
}

export function renderKatexSafe(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expandExTestMathSystems(expr), {
      displayMode,
      throwOnError: false,
      strict: false,
      output: 'htmlAndMathml',
      macros: KATEX_VIET_MACROS,
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

/**
 * Renders mixed Vietnamese prose + $...$ / $$...$$ / \[...\] / \(...\) LaTeX into safe HTML.
 * If no math delimiters exist but raw LaTeX math commands/exponents are detected, renders as math directly.
 */
export function renderMixedLatexToHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  const hasDelimiters = /(?<!\\)\$|\\\[|\\\(/.test(trimmed);
  if (!hasDelimiters && /\\[a-zA-Z]+|\^\{|\_\{/.test(trimmed)) {
    return renderKatexSafe(trimmed, false);
  }

  const out: string[] = [];
  let pos = 0;
  const n = input.length;

  while (pos < n) {
    // Escaped dollar \$ in prose
    if (input[pos] === '\\' && input[pos + 1] === '$') {
      out.push('$');
      pos += 2;
      continue;
    }
    if (input.startsWith('$$', pos)) {
      const end = input.indexOf('$$', pos + 2);
      if (end !== -1) {
        out.push(`<div class="my-1 text-center">${renderKatexSafe(input.slice(pos + 2, end), true)}</div>`);
        pos = end + 2;
        continue;
      }
    }
    if (input.startsWith('\\[', pos)) {
      const end = input.indexOf('\\]', pos + 2);
      if (end !== -1) {
        out.push(`<div class="my-1 text-center">${renderKatexSafe(input.slice(pos + 2, end), true)}</div>`);
        pos = end + 2;
        continue;
      }
    }
    if (input.startsWith('\\(', pos)) {
      const end = input.indexOf('\\)', pos + 2);
      if (end !== -1) {
        out.push(renderKatexSafe(input.slice(pos + 2, end), false));
        pos = end + 2;
        continue;
      }
    }
    if (input[pos] === '$') {
      let end = pos + 1;
      let found = -1;
      while (end < n) {
        if (input[end] === '\\' && end + 1 < n) {
          end += 2;
          continue;
        }
        if (input[end] === '\n' && /^\s*\n/.test(input.slice(end + 1))) {
          break;
        }
        if (input[end] === '$') {
          found = end;
          break;
        }
        end++;
      }
      if (found !== -1) {
        out.push(renderKatexSafe(input.slice(pos + 1, found), false));
        pos = found + 1;
        continue;
      }
    }

    // Plain character
    let nextSpecial = pos + 1;
    while (
      nextSpecial < n &&
      input[nextSpecial] !== '$' &&
      !(input[nextSpecial] === '\\' && (input[nextSpecial + 1] === '$' || input[nextSpecial + 1] === '[' || input[nextSpecial + 1] === '('))
    ) {
      nextSpecial++;
    }
    out.push(escapeHtml(input.slice(pos, nextSpecial)).replace(/\n/g, '<br/>'));
    pos = nextSpecial;
  }

  return out.join('');
}

/**
 * Measures rendered mixed prose + KaTeX dimensions at 1:1 world CSS pixels so
 * committed `LatexElement` bounding boxes match `LatexOverlayLayer` accurately.
 */
export function measureMixedLatexBox(
  content: string,
  fontSize: number,
  fontFamily: LatexFontFamily,
  targetWidth: number,
  fixedWidth = false,
  options?: { framed?: boolean }
): { width: number; height: number } {
  const isFramed = Boolean(options?.framed);
  if (typeof document === 'undefined') {
    const lines = Math.max(1, content.split('\n').length);
    const padX = isFramed ? 32 : 16;
    const padY = isFramed ? 24 : 8;
    return {
      width: fixedWidth
        ? Math.max(60, targetWidth)
        : Math.min(targetWidth, Math.max(80, content.length * fontSize * 0.55 + padX)),
      height: Math.round(lines * fontSize * 1.625) + padY,
    };
  }

  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.left = '-99999px';
  probe.style.top = '-99999px';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.boxSizing = 'border-box';
  probe.style.padding = isFramed ? '10px 16px' : '4px 8px';
  probe.style.whiteSpace = 'pre-wrap';
  probe.style.overflowWrap = 'break-word';
  probe.style.lineHeight = '1.625';
  probe.style.fontSize = `${fontSize}px`;
  probe.style.fontFamily = resolveLatexCssFont(fontFamily);
  if (isFramed) {
    probe.style.fontWeight = '600';
    probe.style.border = '2px solid transparent';
    probe.style.borderTopWidth = '5px';
  }
  if (fixedWidth) {
    probe.style.width = `${Math.max(60, targetWidth)}px`;
  } else {
    probe.style.maxWidth = `${Math.max(120, targetWidth)}px`;
    probe.style.width = 'max-content';
  }
  probe.innerHTML = renderMixedLatexToHtml(content);

  document.body.appendChild(probe);
  const rect = probe.getBoundingClientRect();
  document.body.removeChild(probe);

  return {
    width: fixedWidth
      ? Math.max(60, Math.round(targetWidth))
      : Math.max(isFramed ? 140 : 60, Math.ceil(rect.width) + 2),
    height: Math.max(Math.ceil(fontSize * 1.625) + (isFramed ? 24 : 8), Math.ceil(rect.height)),
  };
}
