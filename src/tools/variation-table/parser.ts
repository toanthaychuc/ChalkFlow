import type { VariationTableData } from '../../types/scene';

/**
 * Normalizes shorthand math notation (-vc -> −∞, +vc -> +∞, vc -> ∞) for Variation Tables.
 */
export function formatVariationToken(raw: string): string {
  return raw
    .trim()
    .replace(/-vc\b/gi, '−∞')
    .replace(/\+vc\b/gi, '+∞')
    .replace(/\bvc\b/gi, '+∞')
    .replace(/-oo\b/gi, '−∞')
    .replace(/\+oo\b/gi, '+∞')
    .replace(/\\infty/g, '∞');
}

export function createDefaultVariationData(kind: 'variation' | 'sign' = 'variation'): VariationTableData {
  if (kind === 'sign') {
    return {
      kind: 'sign',
      xLabel: 'x',
      yPrimeLabel: "f'(x)",
      yLabel: 'y',
      columns: [
        { xText: '-vc', yPrimeAtX: '', yText: '' },
        { xText: '-1', yPrimeAtX: '0', yText: '' },
        { xText: '1', yPrimeAtX: '0', yText: '' },
        { xText: '+vc', yPrimeAtX: '', yText: '' },
      ],
      intervals: [
        { sign: '+', trend: 'up' },
        { sign: '-', trend: 'down' },
        { sign: '+', trend: 'up' },
      ],
    };
  }

  return {
    kind: 'variation',
    xLabel: 'x',
    yPrimeLabel: "y'",
    yLabel: 'y',
    columns: [
      { xText: '-vc', yPrimeAtX: '', yText: '-vc' },
      { xText: '-1', yPrimeAtX: '0', yText: '3' },
      { xText: '1', yPrimeAtX: '0', yText: '-1' },
      { xText: '+vc', yPrimeAtX: '', yText: '+vc' },
    ],
    intervals: [
      { sign: '+', trend: 'up' },
      { sign: '-', trend: 'down' },
      { sign: '+', trend: 'up' },
    ],
  };
}

export function createRationalVariationPreset(): VariationTableData {
  return {
    kind: 'variation',
    xLabel: 'x',
    yPrimeLabel: "y'",
    yLabel: 'y',
    columns: [
      { xText: '-vc', yPrimeAtX: '', yText: '2' },
      { xText: '-1', yPrimeAtX: '||', yText: '+vc || -vc' },
      { xText: '+vc', yPrimeAtX: '', yText: '2' },
    ],
    intervals: [
      { sign: '+', trend: 'up' },
      { sign: '+', trend: 'up' },
    ],
  };
}

export function trendFromSign(sign: '+' | '-' | ''): 'up' | 'down' | 'flat' {
  if (sign === '+') return 'up';
  if (sign === '-') return 'down';
  return 'flat';
}

export function splitAsymptoteYText(raw: string): { left: string; right: string } {
  const parts = raw.split('||');
  if (parts.length >= 2) {
    return {
      left: formatVariationToken(parts[0]),
      right: formatVariationToken(parts[1]),
    };
  }
  const formatted = formatVariationToken(raw);
  return { left: formatted, right: formatted };
}

/**
 * Converts a BBT cell token (-vc, +vc, 1/2, sqrt(2), −∞) into inner LaTeX math syntax.
 */
export function formatVariationLatexMath(raw: string): string {
  const clean = raw.trim().replace(/^\$+|\$+$/g, '').trim();
  if (!clean) return '\\;';
  return clean
    .replace(/-vc\b|−vc\b|-oo\b|−∞|-\s*∞/gi, '-\\infty')
    .replace(/\+vc\b|\+oo\b|\+∞/gi, '+\\infty')
    .replace(/\bvc\b|\boo\b|∞/gi, '\\infty')
    .replace(/sqrt\(([^()]+)\)/gi, '\\sqrt{$1}')
    .replace(/^(-?)(\d+)\s*\/\s*(\d+)$/, '$1\\frac{$2}{$3}')
    .replace(/−/g, '-');
}

/**
 * Generates authentic LaTeX `tkz-tab` source code from VariationTableData
 * for razor-sharp SVG compilation via local TeX Live.
 */
export function buildTkzTabLatex(data: VariationTableData): string {
  const cols = data.columns;
  const intervals = data.intervals;
  if (cols.length < 2) return '';

  const xLbl = formatVariationLatexMath(data.xLabel || 'x');
  const ypLbl = formatVariationLatexMath(
    data.yPrimeLabel || (data.kind === 'sign' ? "f'(x)" : "y'")
  );
  const yLbl = formatVariationLatexMath(data.yLabel || 'y');
  const maxHeaderLen = Math.max(
    (data.yPrimeLabel || '').length,
    (data.yLabel || '').length
  );
  const lgt = maxHeaderLen >= 4 ? 1.45 : 1.15;
  const espcl = cols.length <= 3 ? 2.5 : cols.length === 4 ? 2.15 : 1.75;

  const xItems = cols.map((c) => `$${formatVariationLatexMath(c.xText)}$`).join(',');

  // Build \tkzTabLine tokens alternating column & interval marks
  const lineTokens: string[] = [];
  lineTokens.push(cols[0].yPrimeAtX === '||' ? 'd' : '');
  for (let i = 0; i < intervals.length; i++) {
    lineTokens.push(intervals[i]?.sign || '');
    const col = cols[i + 1];
    if (col?.yPrimeAtX === '0') lineTokens.push('0');
    else if (col?.yPrimeAtX === '||') lineTokens.push('d');
    else lineTokens.push('');
  }
  const tabLine = `\\tkzTabLine{${lineTokens.join(',')}}`;

  if (data.kind === 'sign') {
    return `\\begin{tikzpicture}[>=stealth]
  \\tkzTabInit[nocadre=false,lgt=${lgt},espcl=${espcl},deltacl=0.55]
  {$${xLbl}$/0.7,$${ypLbl}$/0.75}
  {${xItems}}
  ${tabLine}
\\end{tikzpicture}`;
  }

  // Build \tkzTabVar nodes for 3-row variation table
  const varTokens: string[] = [];
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i];
    const prevTrend = i > 0 ? intervals[i - 1]?.trend : undefined;
    const nextTrend = i < intervals.length ? intervals[i]?.trend : undefined;

    if (col.yPrimeAtX === '||') {
      const parts = col.yText.split('||');
      const leftRaw = parts[0] ?? '';
      const rightRaw = parts[1] ?? leftRaw;
      const leftSide = prevTrend === 'up' ? '+' : '-';
      const rightSide = nextTrend === 'up' ? '-' : '+';
      varTokens.push(
        `${leftSide}D${rightSide}/$${formatVariationLatexMath(leftRaw)}$/$${formatVariationLatexMath(
          rightRaw
        )}$`
      );
    } else {
      let signPos: '+' | '-' = '+';
      if (prevTrend === 'up' && nextTrend === 'down') signPos = '+';
      else if (prevTrend === 'down' && nextTrend === 'up') signPos = '-';
      else if (!prevTrend && nextTrend === 'up') signPos = '-';
      else if (!prevTrend && nextTrend === 'down') signPos = '+';
      else if (prevTrend === 'up' && !nextTrend) signPos = '+';
      else if (prevTrend === 'down' && !nextTrend) signPos = '-';
      varTokens.push(`${signPos}/$${formatVariationLatexMath(col.yText)}$`);
    }
  }

  return `\\begin{tikzpicture}[>=stealth]
  \\tikzset{node style/.append style={fill=none}, on double/.style={fill=none}, fondT/.style={fill=none}, fondL/.style={fill=none}, fondV/.style={fill=none}}
  \\tkzTabInit[nocadre=false,lgt=${lgt},espcl=${espcl},deltacl=0.6]
  {$${xLbl}$/0.7,$${ypLbl}$/0.7,$${yLbl}$/1.9}
  {${xItems}}
  ${tabLine}
  \\tkzTabVar{${varTokens.join(',')}}
\\end{tikzpicture}`;
}
