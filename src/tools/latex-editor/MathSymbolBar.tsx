import React from 'react';

interface SymbolButton {
  label: string;
  insert: string;
  cursorBack?: number;
  title: string;
}

const SYMBOLS: SymbolButton[] = [
  { label: 'a/b', insert: '\\frac{}{}', cursorBack: 3, title: 'Phân số' },
  { label: '√', insert: '\\sqrt{}', cursorBack: 1, title: 'Căn bậc hai' },
  { label: 'xⁿ', insert: '^{}', cursorBack: 1, title: 'Số mũ' },
  { label: 'xₙ', insert: '_{}', cursorBack: 1, title: 'Chỉ số dưới' },
  { label: '∫', insert: '\\int_{}^{} ', cursorBack: 5, title: 'Tích phân' },
  { label: '∑', insert: '\\sum_{}^{} ', cursorBack: 5, title: 'Tổng Sigma' },
  { label: 'lim', insert: '\\lim_{x \\to } ', cursorBack: 2, title: 'Giới hạn' },
  { label: '-∞', insert: '-\\infty', title: 'Âm vô cực' },
  { label: '+∞', insert: '+\\infty', title: 'Dương vô cực' },
  { label: '≤', insert: '\\le ', title: 'Nhỏ hơn hoặc bằng' },
  { label: '≥', insert: '\\ge ', title: 'Lớn hơn hoặc bằng' },
  { label: '≠', insert: '\\ne ', title: 'Khác' },
  { label: '⇒', insert: '\\Rightarrow ', title: 'Suy ra' },
  { label: '⇔', insert: '\\Leftrightarrow ', title: 'Tương đương' },
  { label: '→', insert: '\\vec{}', cursorBack: 1, title: 'Vectơ' },
  { label: '∠', insert: '\\widehat{}', cursorBack: 1, title: 'Góc' },
  { label: '{hệ', insert: '\\begin{cases}  \\\\  \\end{cases}', cursorBack: 15, title: 'Hệ phương trình' },
  { label: '$...$', insert: '$$', cursorBack: 1, title: 'Khối công thức $...$' },
];

interface MathSymbolBarProps {
  onInsert: (snippet: string, cursorBack?: number) => void;
  compact?: boolean;
}

export const MathSymbolBar: React.FC<MathSymbolBarProps> = ({ onInsert, compact = false }) => {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SYMBOLS.map((sym) => (
        <button
          key={sym.label}
          type="button"
          title={sym.title}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(sym.insert, sym.cursorBack)}
          className={`rounded-lg border border-current/15 bg-current/5 font-medium transition hover:border-[#9f1239] hover:bg-[#881337]/20 ${
            compact ? 'min-h-[34px] px-2 text-xs' : 'min-h-[38px] px-2.5 text-xs'
          }`}
        >
          {sym.label}
        </button>
      ))}
    </div>
  );
};
