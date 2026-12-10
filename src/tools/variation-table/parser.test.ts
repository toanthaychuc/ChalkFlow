import { describe, expect, it } from 'vitest';
import { A4_PAGE_WIDTH, type VariationTableData } from '../../types/scene';
import {
  buildTkzTabLatex,
  formatVariationToken,
  splitAsymptoteYText,
  trendFromSign,
} from './parser';
import {
  computePaperAlignedVariationLayout,
  isVariationTableAlignedToPaperGrid,
} from './renderer';

describe('VariationTable parser', () => {
  it('converts -vc and +vc tokens to infinity symbols', () => {
    expect(formatVariationToken('-vc')).toBe('−∞');
    expect(formatVariationToken('+vc')).toBe('+∞');
    expect(formatVariationToken('vc')).toBe('+∞');
  });

  it('splits vertical asymptote y-text on ||', () => {
    const res = splitAsymptoteYText('+vc || -vc');
    expect(res.left).toBe('+∞');
    expect(res.right).toBe('−∞');
  });

  it('maps derivative sign to monotonic trend', () => {
    expect(trendFromSign('+')).toBe('up');
    expect(trendFromSign('-')).toBe('down');
    expect(trendFromSign('')).toBe('flat');
  });

  it('aligns variation table position and corners onto paper grid intersections', () => {
    const sampleData: VariationTableData = {
      kind: 'variation',
      xLabel: 'x',
      yPrimeLabel: "y'",
      yLabel: 'y',
      columns: [
        { xText: '-vc', yPrimeAtX: '', yText: '-vc' },
        { xText: '0', yPrimeAtX: '0', yText: '2' },
        { xText: '+vc', yPrimeAtX: '', yText: '-vc' },
      ],
      intervals: [
        { sign: '+', trend: 'up' },
        { sign: '-', trend: 'down' },
      ],
    };

    const layout = computePaperAlignedVariationLayout(sampleData, 32, { x: 407, y: 523 });
    expect(isVariationTableAlignedToPaperGrid(layout, 32)).toBe(true);
    expect(layout.x % 32).toBe(0);
    expect(layout.y % 32).toBe(0);
    expect(layout.width % 32).toBe(0);
    expect(layout.height % 32).toBe(0);

    // Clamps cleanly inside A4 horizontal bounds while staying aligned on grid intersections
    const clamped = computePaperAlignedVariationLayout(sampleData, 32, { x: -200, y: -50 }, undefined, true);
    expect(clamped.x).toBeGreaterThanOrEqual(0);
    expect(clamped.x + clamped.width).toBeLessThanOrEqual(A4_PAGE_WIDTH);
    expect(clamped.y).toBeGreaterThanOrEqual(0);
    expect(isVariationTableAlignedToPaperGrid(clamped, 32)).toBe(true);
  });

  it('generates authentic tkz-tab LaTeX for both f(x) and rational asymptote tables', () => {
    const fxData: VariationTableData = {
      kind: 'variation',
      xLabel: 'x',
      yPrimeLabel: "f'(x)",
      yLabel: 'f(x)',
      columns: [
        { xText: '-vc', yPrimeAtX: '', yText: '-vc' },
        { xText: '1/2', yPrimeAtX: '0', yText: '3' },
        { xText: '+vc', yPrimeAtX: '', yText: '-vc' },
      ],
      intervals: [
        { sign: '+', trend: 'up' },
        { sign: '-', trend: 'down' },
      ],
    };
    const tkzFx = buildTkzTabLatex(fxData);
    expect(tkzFx).toContain("$f'(x)$/0.7,$f(x)$/1.9");
    expect(tkzFx).toContain('$\\frac{1}{2}$');
    expect(tkzFx).toContain('\\tkzTabLine{,+,0,-,}');
    expect(tkzFx).toContain('\\tkzTabVar{-/$-\\infty$,+/$3$,-/$-\\infty$}');

    const rationalData: VariationTableData = {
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
    const tkzRat = buildTkzTabLatex(rationalData);
    expect(tkzRat).toContain('\\tkzTabLine{,+,d,+,}');
    expect(tkzRat).toContain('+D-/$+\\infty$/$-\\infty$');
  });
});
