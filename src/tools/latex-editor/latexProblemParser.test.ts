import { describe, expect, it } from 'vitest';
import {
  extractBracedBlocks,
  parseExamTexQuestions,
  parseLatexQuestions,
  QUESTION_TEMPLATES,
  renderProblemCardToHtml,
} from './latexProblemParser';
import { isCursorInsideMathDelimiter } from './InlineTextLatexEditor';
import { renderMixedLatexToHtml } from './latexRenderer';
import { extractTikzBlocks, getTikzHash } from './tikzCompilerClient';

describe('latexProblemParser', () => {
  it('extracts balanced brace blocks even with nested braces', () => {
    const { blocks } = extractBracedBlocks('{\\frac{1}{2}} {\\True $x=3$} rest', 4);
    expect(blocks).toEqual(['\\frac{1}{2}', '\\True $x=3$']);
  });

  it('parses ex_test multiple choice, true/false, short answer, and solutions cleanly', () => {
    const tn = parseLatexQuestions(QUESTION_TEMPLATES[0].snippet)[0];
    expect(tn.kind).toBe('tn');
    expect(tn.choices).toHaveLength(4);
    expect(tn.choices[1].isCorrect).toBe(true);
    expect(tn.choices[1].label).toBe('B');
    expect(tn.solution).toContain('2^3');

    const ds = parseLatexQuestions(QUESTION_TEMPLATES[1].snippet)[0];
    expect(ds.kind).toBe('ds');
    expect(ds.choices).toHaveLength(4);
    expect(ds.choices[0].label).toBe('a');
    expect(ds.choices[0].isCorrect).toBe(true);
    expect(ds.choices[1].isCorrect).toBe(false);

    const tln = parseLatexQuestions(QUESTION_TEMPLATES[2].snippet)[0];
    expect(tln.kind).toBe('tln');
    expect(tln.shortAnswer).toBe('29');

    const tnHtml = renderProblemCardToHtml(QUESTION_TEMPLATES[0].snippet, {
      title: 'Câu 1',
      accentColor: '#650f12',
      frameStyle: 'header-bar',
      showAnswer: false,
      showSolution: false,
      fullWidth: true,
      prettyPrint: true,
    });
    expect(tnHtml).toContain('phương trình <span class="katex">');
    expect(tnHtml).toContain('</span> là');

    const wrappedStemHtml = renderProblemCardToHtml('Nghiệm của phương trình\n$2^x=8$\nlà gì?', {
      title: 'Câu 1',
      accentColor: '#650f12',
      frameStyle: 'header-bar',
      showAnswer: false,
      showSolution: false,
      fullWidth: true,
      prettyPrint: true,
    });
    expect(wrappedStemHtml).toContain('phương trình <span class="katex">');
    expect(wrappedStemHtml).toContain('</span> là gì?');
  });

  it('parses multiple questions pasted together and renders with chosen frame style', () => {
    const multi = `${QUESTION_TEMPLATES[1].snippet}\n\n${QUESTION_TEMPLATES[2].snippet}`;
    const parsed = parseLatexQuestions(multi);
    expect(parsed).toHaveLength(2);

    const htmlHidden = renderProblemCardToHtml(multi, {
      title: 'Câu 1',
      accentColor: '#650f12',
      frameStyle: 'header-bar',
      showAnswer: false,
      showSolution: false,
      fullWidth: false,
      prettyPrint: true,
    });
    expect(htmlHidden).toContain('Câu 1');
    expect(htmlHidden).toContain('Câu 2');
    expect(htmlHidden).toContain('Mệnh đề');
    expect(htmlHidden).toContain('KẾT QUẢ:');
    expect(htmlHidden).not.toContain('Lời giải');
    expect(htmlHidden).not.toContain('>29<');

    const htmlShown = renderProblemCardToHtml(multi, {
      title: 'Câu 1',
      accentColor: '#1d4ed8',
      frameStyle: 'title-on-border',
      showAnswer: true,
      showSolution: true,
      fullWidth: true,
      prettyPrint: true,
    });
    expect(htmlShown).toContain('Lời giải');
    expect(htmlShown).toContain('KẾT QUẢ:');
    expect(htmlShown).toContain('29');
    expect(htmlShown).toContain('✓');
  });

  it('extracts and hashes TikZ blocks deterministically and renders inline SVGs at non-zero width', () => {
    const tex = `\\begin{bt}%[2D4V3-2]\nMột bức tường (đơn~vị triệu đồng).\n\\begin{center}\n\\begin{tikzpicture}\n  \\draw (0,0)--(2,0);\n\\end{tikzpicture}\n\\end{center}\n\\shortans{1,15}\n\\end{bt}`;
    const blocks = extractTikzBlocks(tex);
    expect(blocks).toHaveLength(1);
    const hash = getTikzHash(blocks[0]);
    expect(hash).toBe(
      getTikzHash('\\begin{tikzpicture}\n\\draw (0,0)--(2,0);\n\\end{tikzpicture}')
    );

    const html = renderProblemCardToHtml(tex, {
      title: 'Câu 1',
      accentColor: '#650f12',
      frameStyle: 'header-bar',
      showAnswer: true,
      showSolution: false,
      fullWidth: false,
      prettyPrint: true,
      tikzSvgs: {
        [hash]: '<svg width="196.541pt" height="144.664pt" viewBox="0 0 196.541 144.664"><path d="M0 0L10 10"/></svg>',
      },
    });
    expect(html).not.toContain('\\begin{center}');
    expect(html).not.toContain('\\end{center}');
    expect(html).toContain('đơn&nbsp;vị');
    expect(html).toContain('width="328"');
    expect(html).toContain('1,15');
  });

  it('supports ex_test, khaibao-DecuaChuc, casio580x, tabular, align*, forest, and tdplotsetmaincoords', () => {
    const tex = `\\begin{bt}%[2H1V3-1]
\\textbf{\\textcolor{red}{Chú ý}} giá \\$100 và tính $\\vv{AB}$, $\\wideparen{CD}$, $\\hoac{x=1\\\\x=2}$, $\\heva{x+y=1\\\\x-y=3}$.
\\begin{align*}
A &= x^2 + 1 \\\\
B &= 2x - 3
\\end{align*}
Bấm \\shiftk \\menuk \\onek và xét bảng:
\\begin{tabular}[t]{|m{2cm}|c|}
\\hline
$x$ & \\makecell{0\\\\1} \\\\ \\hline
\\multicolumn{2}{|c|}{Tổng} \\\\ \\hline
\\end{tabular}
\\begin{enumerate}[a)]
\\item Ý một
\\item Ý hai
\\end{enumerate}
\\dapso{42}
\\loigiai{
\\immini{Hình 3D bên cạnh:}{\\tdplotsetmaincoords{70}{110}
\\begin{tikzpicture}[tdplot_main_coords]
  \\draw (0,0,0)--(1,1,1);
\\end{tikzpicture}}
}
\\end{bt}`;

    const parsed = parseLatexQuestions(tex);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].kind).toBe('tln');
    expect(parsed[0].shortAnswer).toBe('42');

    const blocks = extractTikzBlocks(tex);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('\\tdplotsetmaincoords{70}{110}');
    const hash = getTikzHash(blocks[0]);

    const html = renderProblemCardToHtml(
      tex,
      {
        title: 'Câu 1',
        accentColor: '#650f12',
        frameStyle: 'header-bar',
        showAnswer: true,
        showSolution: true,
        fullWidth: true,
        prettyPrint: true,
        tikzSvgs: {
          [hash]: '<svg width="100pt" height="80pt" viewBox="0 0 100 80"><path d="M0 0L10 10"/></svg>',
        },
      }
    );

    expect(html).toContain('<strong><span style="color:#dc2626">Chú ý</span></strong> giá $100');
    expect(html).toContain('class="katex-display"');
    expect(html).toContain('<kbd');
    expect(html).toContain('SHIFT');
    expect(html).toContain('MENU');
    expect(html).toContain('<table');
    expect(html).toContain('colspan="2"');
    expect(html).toContain('a)');
    expect(html).toContain('b)');
    expect(html).toContain('42');
    expect(html).toContain('width="167"');
    expect(html).not.toContain('Hình TikZ đang biên dịch');
  });

  it('extracts forest diagrams and preserves spacing after formatting commands', () => {
    const tex = `\\begin{ex}
\\textbf{Bài toán} xác suất \\SA{0,25}
\\begin{forest}[{$\\Omega$}[{$A$}][{$B$}]]\\end{forest}
\\end{ex}`;
    const blocks = extractTikzBlocks(tex);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toContain('\\begin{forest}');
    const hash = getTikzHash(blocks[0]);

    const html = renderProblemCardToHtml(tex, {
      title: 'Câu 1',
      accentColor: '#650f12',
      frameStyle: 'shadow-card',
      showAnswer: true,
      showSolution: false,
      fullWidth: true,
      prettyPrint: true,
      tikzSvgs: {
        [hash]: '<svg width="120pt" height="90pt" viewBox="0 0 120 90"><path d="M0 0L5 5"/></svg>',
      },
    });
    expect(html).toContain('<strong>Bài toán</strong> xác suất');
    expect(html).toContain('0,25');
    expect(html).toContain('width="200"');
  });

  it('detects math delimiter context and renders mixed prose + LaTeX for inline text boxes', () => {
    const sample = 'Tìm nghiệm $x = \\frac{1}{2}$ và $$\\int_0^1 x\\,dx$$';
    expect(isCursorInsideMathDelimiter(sample, 4)).toBe(false);
    expect(isCursorInsideMathDelimiter(sample, 16)).toBe(true);
    expect(isCursorInsideMathDelimiter(sample, 30)).toBe(false);
    expect(isCursorInsideMathDelimiter(sample, 38)).toBe(true);
    expect(isCursorInsideMathDelimiter('Giá \\$100 là $x=1$', 10)).toBe(false);

    const html = renderMixedLatexToHtml(sample);
    expect(html).toContain('Tìm nghiệm <span class="katex">');
    expect(html).toContain('katex-display');
  });

  it('extracts ex and bt blocks and resets numbering across TN, DS, TLN, and TL sections', () => {
    const tex = `\\documentclass{article}
\\begin{document}
\\section*{PHẦN I}
\\begin{ex} Câu TN 1 \\choice{A}{\\True B}{C}{D} \\end{ex}
\\begin{ex} Câu TN 2 \\choice{A}{B}{\\True C}{D} \\end{ex}
\\section*{PHẦN II}
\\begin{ex} Câu DS 1 \\choiceTF{\\True M1}{M2}{M3}{\\True M4} \\end{ex}
\\begin{ex} Câu DS 2 \\choiceTF{M1}{\\True M2}{M3}{M4} \\end{ex}
\\section*{PHẦN III}
\\begin{ex} Câu TLN 1 \\shortans{12} \\end{ex}
\\section*{PHẦN IV}
\\begin{bt} Câu TL 1: Giải phương trình $x^2-1=0$. \\end{bt}
\\begin{bt} Câu TL 2: Chứng minh bất đẳng thức. \\end{bt}
\\end{document}`;

    const items = parseExamTexQuestions(tex);
    expect(items).toHaveLength(7);
    expect(items.map((q) => [q.kind, q.numberInSection, q.defaultTitle])).toEqual([
      ['tn', 1, 'Câu 1'],
      ['tn', 2, 'Câu 2'],
      ['ds', 1, 'Câu 1'],
      ['ds', 2, 'Câu 2'],
      ['tln', 1, 'Câu 1'],
      ['tl', 1, 'Câu 1'],
      ['tl', 2, 'Câu 2'],
    ]);
    expect(items[5].env).toBe('bt');
  });
});
