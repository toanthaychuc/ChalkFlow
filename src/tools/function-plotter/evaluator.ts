import { compile, type EvalFunction } from 'mathjs';
import type { Point } from '../../types/scene';

export interface EvaluatedCurve {
  segments: Point[][];
  verticalAsymptotes: number[];
  horizontalAsymptotes: number[];
  error?: string;
}

function findMatchingParen(str: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === '(') depth++;
    else if (str[i] === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function rewriteLogBaseExpressions(input: string): string {
  let s = input;
  // Match log_{base}(...), log_base(...), or logN(...) (where N != 10)
  const logPattern = /\blog(?:_\{([^}]+)\}|_([0-9]+(?:\.[0-9]+)?|e)|([2-9]|[1-9][0-9]+))\s*\(/i;
  let guard = 0;
  while (guard++ < 32) {
    const match = logPattern.exec(s);
    if (!match) break;
    const baseRaw = match[1] ?? match[2] ?? match[3];
    if (!baseRaw || baseRaw === '10') {
      // Preserve log10(...) natively handled by mathjs
      if (match[3] === '10') {
        s =
          s.slice(0, match.index) +
          '__LOG10__' +
          s.slice(match.index + 'log10'.length);
        continue;
      }
      break;
    }
    const openIdx = match.index + match[0].length - 1;
    const closeIdx = findMatchingParen(s, openIdx);
    if (closeIdx === -1) break;
    const inner = s.slice(openIdx + 1, closeIdx);
    const replacement = `(log(${inner}) / log(${baseRaw}))`;
    s = s.slice(0, match.index) + replacement + s.slice(closeIdx + 1);
  }
  return s.replace(/__LOG10__/g, 'log10');
}

export function normalizeMathExpression(raw: string): string {
  const prepared = raw
    .trim()
    .replace(/^y\s*=\s*/i, '')
    .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\|([^|]+)\|/g, 'abs($1)');

  return rewriteLogBaseExpressions(prepared)
    .replace(/\bln\s*\(/gi, 'log(')
    .replace(/\blg\s*\(/gi, 'log10(')
    .replace(/\bpi\b/gi, 'pi');
}

export function compileFunctionExpression(raw: string): {
  fn: EvalFunction | null;
  error?: string;
} {
  const cleaned = normalizeMathExpression(raw);
  if (!cleaned) return { fn: null, error: 'Chưa nhập biểu thức' };
  try {
    const compiled = compile(cleaned);
    // Dry test at x = 1.2345 to catch undefined symbols early
    compiled.evaluate({ x: 1.2345, e: Math.E, pi: Math.PI });
    return { fn: compiled };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Biểu thức không hợp lệ',
    };
  }
}

export function evaluateFunctionCurve(
  rawExpr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  samples = 400,
  detectAsymptotes = true
): EvaluatedCurve {
  const { fn, error } = compileFunctionExpression(rawExpr);
  if (!fn) {
    return {
      segments: [],
      verticalAsymptotes: [],
      horizontalAsymptotes: [],
      error,
    };
  }

  const evalAt = (x: number): number => {
    try {
      const val = fn.evaluate({ x, e: Math.E, pi: Math.PI });
      if (typeof val !== 'number' || !Number.isFinite(val)) return NaN;
      return val;
    } catch {
      return NaN;
    }
  };

  const ySpan = Math.max(1e-3, yMax - yMin);
  const clipPad = ySpan * 4;
  const segments: Point[][] = [];
  let current: Point[] = [];
  const verticalAsymptotes: number[] = [];

  let prevX = xMin;
  let prevY = evalAt(prevX);

  if (Number.isFinite(prevY) && Math.abs(prevY) <= Math.max(Math.abs(yMin), Math.abs(yMax)) + clipPad) {
    current.push({ x: prevX, y: prevY });
  }

  const dx = (xMax - xMin) / samples;
  for (let i = 1; i <= samples; i++) {
    const x = xMin + i * dx;
    const y = evalAt(x);

    const prevOk = Number.isFinite(prevY);
    const currOk = Number.isFinite(y);

    if (!prevOk || !currOk) {
      // Sample just inside a domain boundary (e.g., x -> 0+ for log_3(x)) so curve extends near yMin/yMax
      if (!prevOk && currOk) {
        const microPts: Point[] = [];
        let bLo = prevX;
        let bHi = x;
        for (let k = 0; k < 10; k++) {
          const mid = (bLo + bHi) / 2;
          if (Number.isFinite(evalAt(mid))) bHi = mid;
          else bLo = mid;
        }
        const span = Math.max(1e-7, x - bHi);
        for (const frac of [0.002, 0.015, 0.08, 0.25, 0.55]) {
          const sx = bHi + span * frac;
          const sy = evalAt(sx);
          if (Number.isFinite(sy) && Math.abs(sy) <= Math.max(Math.abs(yMin), Math.abs(yMax)) + clipPad) {
            microPts.push({ x: sx, y: sy });
          }
        }
        if (current.length >= 2) segments.push(current);
        current = [...microPts];
      } else if (prevOk && !currOk) {
        let bLo = prevX;
        let bHi = x;
        for (let k = 0; k < 10; k++) {
          const mid = (bLo + bHi) / 2;
          if (Number.isFinite(evalAt(mid))) bLo = mid;
          else bHi = mid;
        }
        const span = Math.max(1e-7, bLo - prevX);
        for (const frac of [0.45, 0.75, 0.92, 0.985, 0.998]) {
          const sx = prevX + span * frac;
          const sy = evalAt(sx);
          if (Number.isFinite(sy) && Math.abs(sy) <= Math.max(Math.abs(yMin), Math.abs(yMax)) + clipPad) {
            current.push({ x: sx, y: sy });
          }
        }
        if (current.length >= 2) segments.push(current);
        current = [];
      } else {
        if (current.length >= 2) segments.push(current);
        current = [];
      }
      if (detectAsymptotes && prevOk !== currOk) {
        const va = refineAsymptote(evalAt, prevX, x, ySpan);
        if (va !== null) pushUniqueApprox(verticalAsymptotes, va, (xMax - xMin) * 0.015);
      }
      if (currOk && Math.abs(y) <= Math.max(Math.abs(yMin), Math.abs(yMax)) + clipPad) {
        current.push({ x, y });
      }
      prevX = x;
      prevY = y;
      continue;
    }

    const jump = Math.abs(y - prevY);
    const signFlipped = (prevY > 0 && y < 0) || (prevY < 0 && y > 0);
    const isAsymptoticJump =
      (signFlipped && jump > ySpan * 1.35) ||
      jump > ySpan * 8;

    if (isAsymptoticJump) {
      if (current.length >= 2) segments.push(current);
      current = [];
      if (detectAsymptotes) {
        const va = refineAsymptote(evalAt, prevX, x, ySpan);
        if (va !== null) pushUniqueApprox(verticalAsymptotes, va, (xMax - xMin) * 0.015);
      }
    }

    if (Math.abs(y) <= Math.max(Math.abs(yMin), Math.abs(yMax)) + clipPad) {
      current.push({ x, y });
    } else if (current.length >= 2) {
      segments.push(current);
      current = [];
    } else {
      current = [];
    }

    prevX = x;
    prevY = y;
  }

  if (current.length >= 2) {
    segments.push(current);
  }

  // Horizontal asymptotes check at ±4000, ±8000
  const horizontalAsymptotes: number[] = [];
  if (detectAsymptotes) {
    for (const sign of [-1, 1]) {
      const yA = evalAt(sign * 4000);
      const yB = evalAt(sign * 8000);
      if (
        Number.isFinite(yA) &&
        Number.isFinite(yB) &&
        Math.abs(yA - yB) < 1e-2 &&
        yB >= yMin - 1 &&
        yB <= yMax + 1
      ) {
        const rounded = Math.round(yB * 1000) / 1000;
        pushUniqueApprox(horizontalAsymptotes, rounded, 0.02);
      }
    }
  }

  return {
    segments,
    verticalAsymptotes,
    horizontalAsymptotes,
  };
}

function refineAsymptote(
  evalAt: (x: number) => number,
  a: number,
  b: number,
  ySpan: number
): number | null {
  const aOk = Number.isFinite(evalAt(a));
  const bOk = Number.isFinite(evalAt(b));
  let lo = a;
  let hi = b;

  // Domain boundary transition (e.g., log_a(x) or sqrt(x) at x = 0)
  if (aOk !== bOk) {
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2;
      const midOk = Number.isFinite(evalAt(mid));
      if (midOk === aOk) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const boundary = (lo + hi) / 2;
    const edgeSpan = Math.max(1e-7, Math.abs(b - a) * 1e-4);
    const probeX = aOk ? lo - edgeSpan : hi + edgeSpan;
    const nearEdgeX = aOk ? lo - edgeSpan * 0.05 : hi + edgeSpan * 0.05;
    const v1 = Math.abs(evalAt(probeX));
    const v2 = Math.abs(evalAt(nearEdgeX));
    // Only report vertical asymptote if magnitude keeps growing rapidly near the boundary (e.g. log, not sqrt)
    if (Number.isFinite(v2) && Number.isFinite(v1) && v2 > v1 + 0.5 && v2 > Math.min(4, ySpan * 0.5)) {
      return Math.round(boundary * 1000) / 1000;
    }
    return null;
  }

  for (let k = 0; k < 14; k++) {
    const mid = (lo + hi) / 2;
    const yLo = Math.abs(evalAt(lo));
    const yMid = Math.abs(evalAt(mid));
    const yHi = Math.abs(evalAt(hi));
    if (!Number.isFinite(yMid)) return Math.round(mid * 1000) / 1000;
    if (yLo > yHi || !Number.isFinite(yLo)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const cand = (lo + hi) / 2;
  const val = Math.abs(evalAt(cand));
  if (!Number.isFinite(val) || val > ySpan * 4) {
    return Math.round(cand * 1000) / 1000;
  }
  return null;
}

function pushUniqueApprox(list: number[], val: number, eps: number): void {
  if (!list.some((existing) => Math.abs(existing - val) < eps)) {
    list.push(val);
  }
}
