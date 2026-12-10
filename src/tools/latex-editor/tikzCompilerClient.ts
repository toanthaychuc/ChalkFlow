export interface TikzCompileResult {
  svg: string;
  width: number;
  height: number;
}

export interface TikzTemplateItem {
  id: string;
  label: string;
  code: string;
}

export interface ExtractedDiagramBlock {
  start: number;
  end: number;
  code: string;
}

export const TIKZ_SNIPPET_TEMPLATES: TikzTemplateItem[] = [
  {
    id: 'parabola',
    label: 'Đồ thị hàm số',
    code: `\\begin{tikzpicture}[scale=0.9,>=stealth]
  \\draw[->] (-2.2,0) -- (2.8,0) node[below] {$x$};
  \\draw[->] (0,-1.2) -- (0,3.4) node[left] {$y$};
  \\node[below left] at (0,0) {$O$};
  \\draw[thick,red,samples=100,domain=-1.7:1.7] plot (\\x, {\\x*\\x});
  \\draw[dashed] (-1,0) node[below] {$-1$} -- (-1,1) -- (1,1) -- (1,0) node[below] {$1$};
  \\fill (-1,1) circle (1.8pt) (1,1) circle (1.8pt) (0,0) circle (1.5pt);
\\end{tikzpicture}`,
  },
  {
    id: 'pyramid',
    label: 'Hình chóp S.ABCD',
    code: `\\begin{tikzpicture}[scale=0.9,line join=round,line cap=round]
  \\coordinate (A) at (0,0);
  \\coordinate (B) at (-1.4,-1.2);
  \\coordinate (D) at (3.2,0);
  \\coordinate (C) at ($(B)+(D)-(A)$);
  \\coordinate (S) at ($(A)+(0,3)$);
  \\draw[dashed] (S)--(A)--(D) (A)--(B);
  \\draw (S)--(B)--(C)--(D)--(S) (S)--(C);
  \\foreach \\p/\\pos in {A/above left,B/below left,C/below right,D/right,S/above}
    \\fill (\\p) circle (1.5pt) node[\\pos] {$\\p$};
\\end{tikzpicture}`,
  },
  {
    id: 'tkz-tab',
    label: 'Bảng biến thiên (tkz-tab)',
    code: `\\begin{tikzpicture}
  \\tkzTabInit[nocadre=false,lgt=1.2,espcl=2.2,deltacl=0.6]
  {$x$/0.6,$y'$/0.6,$y$/1.8}
  {$-\\infty$,$-1$,$1$,$+\\infty$}
  \\tkzTabLine{,+,0,-,0,+,}
  \\tkzTabVar{-/$-\\infty$,+/$4$,-/$0$,+/$+\\infty$}
\\end{tikzpicture}`,
  },
  {
    id: 'trig-circle',
    label: 'Đường tròn lượng giác',
    code: `\\begin{tikzpicture}[scale=1.3,>=stealth]
  \\draw[->] (-1.5,0) -- (1.6,0) node[below] {$\\cos$};
  \\draw[->] (0,-1.5) -- (0,1.6) node[left] {$\\sin$};
  \\draw[thick,blue!70!black] (0,0) circle (1);
  \\draw[red,thick] (0,0) -- (60:1) node[above right] {$M$};
  \\fill[red] (60:1) circle (1.4pt);
  \\draw[dashed] (60:1) -- (0.5,0) node[below] {$\\frac{1}{2}$};
\\end{tikzpicture}`,
  },
  {
    id: 'oxyz-3d',
    label: 'Hệ trục 3D (tikz-3dplot)',
    code: `\\tdplotsetmaincoords{70}{110}
\\begin{tikzpicture}[tdplot_main_coords,scale=1,>=stealth]
  \\draw[->] (0,0,0) -- (3,0,0) node[below left]{$x$};
  \\draw[->] (0,0,0) -- (0,3,0) node[right]{$y$};
  \\draw[->] (0,0,0) -- (0,0,2.5) node[above]{$z$};
  \\coordinate (A) at (2,0,0);
  \\coordinate (B) at (0,2,0);
  \\coordinate (C) at (0,0,2);
  \\draw[thick,blue!75!black] (A)--(B)--(C)--cycle;
  \\fill (0,0,0) circle (1.3pt) node[below left]{$O$};
\\end{tikzpicture}`,
  },
  {
    id: 'forest-tree',
    label: 'Sơ đồ cây (forest)',
    code: `\\begin{forest}
  for tree={grow'=0, parent anchor=east, child anchor=west, l sep=1.4cm, s sep=0.45cm}
  [{$\\Omega$}
    [{$A$} [{$B$}] [{$\\overline{B}$}]]
    [{$\\overline{A}$} [{$B$}] [{$\\overline{B}$}]]
  ]
\\end{forest}`,
  },
];

export function getTikzHash(code = ''): string {
  if (!code) return '';
  const str = code
    .replace(/(^|[^\\])%.*$/gm, '$1')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
  let h1 = 0xdeadbeef;
  let h2 = 0x41c64e6d;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'tikz_' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/**
 * Masks unescaped `%` comments with spaces of identical length so character offsets match `raw`.
 */
function maskLatexCommentsPreserveOffsets(text: string): string {
  return text.replace(/((?:^|[^\\])(?:\\\\)*)(%[^\r\n]*)/g, (_m, lead: string, comment: string) => {
    return lead + ' '.repeat(comment.length);
  });
}

function readBalancedBracesEnd(text: string, openBraceIdx: number): number {
  if (text[openBraceIdx] !== '{') return -1;
  let depth = 0;
  let i = openBraceIdx;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
    i++;
  }
  return -1;
}

function consumeLeadingDiagramSetup(text: string, envStart: number): number {
  // Scan backwards for setup declarations immediately preceding \begin{tikzpicture|forest|...}
  let start = envStart;
  const setupCmdRe =
    /\\(?:definecolor|colorlet|tikzset|pgfplotsset|tdplotsetmaincoords|pgfmathsetmacro)\b/g;

  const windowStart = Math.max(0, envStart - 2500);
  const segment = text.slice(windowStart, envStart);
  const candidates: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = setupCmdRe.exec(segment)) !== null) {
    candidates.push(windowStart + m.index);
  }

  // Walk backwards across contiguous setup commands separated only by whitespace
  for (let idx = candidates.length - 1; idx >= 0; idx--) {
    const cmdStart = candidates[idx];
    let cursor = cmdStart;
    // Advance past command name
    while (cursor < start && /[a-zA-Z\\]/.test(text[cursor])) cursor++;
    // Optional macro name token (e.g. \pgfmathsetmacro\a{1})
    while (cursor < start && /\s/.test(text[cursor])) cursor++;
    if (text[cursor] === '\\') {
      cursor++;
      while (cursor < start && /[a-zA-Z@]/.test(text[cursor])) cursor++;
    }
    // Consume up to 3 consecutive {...} argument groups
    let groups = 0;
    while (cursor < start && groups < 3) {
      while (cursor < start && /\s/.test(text[cursor])) cursor++;
      if (text[cursor] !== '{') break;
      const nextPos = readBalancedBracesEnd(text, cursor);
      if (nextPos === -1 || nextPos > start) break;
      cursor = nextPos;
      groups++;
    }
    if (groups > 0 && /^[\s;]*$/.test(text.slice(cursor, start))) {
      start = cmdStart;
    } else {
      break;
    }
  }

  return start;
}

/**
 * Finds all compilable TikZ / pgfplots / forest diagram blocks with exact source offsets,
 * including preceding \definecolor, \colorlet, \tikzset, \pgfplotsset, and \tdplotsetmaincoords.
 */
export function findDiagramBlocks(text = ''): ExtractedDiagramBlock[] {
  if (!text) return [];
  const masked = maskLatexCommentsPreserveOffsets(text);
  const beginRe = /\\begin\{(tikzpicture|pgfpicture|forest|axis)\}/gi;
  const blocks: ExtractedDiagramBlock[] = [];

  let match: RegExpExecArray | null;
  while ((match = beginRe.exec(masked)) !== null) {
    const envName = match[1].toLowerCase();
    const envStart = match.index;
    const endTagRe = new RegExp(`\\\\(?:begin|end)\\{${envName}\\}`, 'gi');
    endTagRe.lastIndex = envStart + match[0].length;

    let depth = 1;
    let endIdx = -1;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = endTagRe.exec(masked)) !== null) {
      if (tagMatch[0].toLowerCase().startsWith('\\begin')) {
        depth++;
      } else {
        depth--;
        if (depth === 0) {
          endIdx = tagMatch.index + tagMatch[0].length;
          break;
        }
      }
    }

    if (endIdx === -1) continue;

    // Include contiguous setup commands (\tikzset, \tdplotsetmaincoords, \definecolor, ...) before the diagram
    const fullStart = consumeLeadingDiagramSetup(masked, envStart);
    const code = masked.slice(fullStart, endIdx).trim();

    blocks.push({
      start: fullStart,
      end: endIdx,
      code,
    });

    // Skip inner environments (such as axis inside tikzpicture)
    beginRe.lastIndex = endIdx;
  }

  return blocks;
}

export function extractTikzBlocks(text = ''): string[] {
  return findDiagramBlocks(text).map((b) => b.code);
}

export async function checkTikzCompilerHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch('/api/tikz-health', { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function compileTikzCode(
  tikzCode: string,
  preamble?: string
): Promise<TikzCompileResult> {
  const res = await fetch('/api/compile-tikz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tikzCode, preamble }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<TikzCompileResult> & {
    error?: string;
  };
  if (!res.ok || !data.svg) {
    throw new Error(
      data.error ||
        `Không thể biên dịch TikZ (HTTP ${res.status}). Hãy chạy ChalkFlow qua Vite server có TeX Live.`
    );
  }

  return {
    svg: data.svg,
    width: data.width ?? 260,
    height: data.height ?? 200,
  };
}

export async function compileAllTikzInLatex(
  content: string,
  existingCache: Record<string, string> = {}
): Promise<{
  cache: Record<string, string>;
  total: number;
  compiledCount: number;
  lastError: string | null;
}> {
  const blocks = extractTikzBlocks(content);
  if (blocks.length === 0) {
    return { cache: existingCache, total: 0, compiledCount: 0, lastError: null };
  }

  const nextCache: Record<string, string> = {};
  let compiledCount = 0;
  let lastError: string | null = null;

  for (const block of blocks) {
    const hash = getTikzHash(block);
    const cached = existingCache[hash];
    if (cached && cached.includes('<svg')) {
      nextCache[hash] = cached;
      compiledCount++;
      continue;
    }
    try {
      const res = await compileTikzCode(block);
      nextCache[hash] = res.svg;
      compiledCount++;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Lỗi biên dịch TikZ';
    }
  }

  return {
    cache: nextCache,
    total: blocks.length,
    compiledCount,
    lastError,
  };
}
