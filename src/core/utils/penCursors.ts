export type PenCursorId =
  | 'crosshair'
  | 'arrow-black'
  | 'arrow-white'
  | 'precision-dot'
  | 'nib-dot'
  | 'hand-green-pen'
  | 'hand-ballpoint'
  | 'hand-pencil'
  | 'hand-fountain'
  | 'arrow-nib'
  | 'magic-pen'
  | 'emerald-pen'
  | 'minimal-pen'
  | 'chalk-stick'
  | 'wood-pencil'
  | 'crystal-cyan'
  | 'crystal-red'
  | 'crystal-gold'
  | 'crystal-green'
  | 'crystal-purple'
  | 'cyber-cyan'
  | 'cyber-prism'
  | 'chrome-3d'
  | 'cyber-lime'
  | 'heart-ornate'
  | 'ice-crystal'
  | 'star-wand';

export type PenCursorCategory = 'basic' | 'pens' | 'crystal' | 'special';

export interface PenCursorPreset {
  id: PenCursorId;
  label: string;
  category: PenCursorCategory;
  hotspotX: number;
  hotspotY: number;
  svg: string;
}

export const PEN_CURSOR_CATEGORIES: { id: PenCursorCategory; label: string }[] = [
  { id: 'basic', label: 'Cơ bản & Cổ điển' },
  { id: 'pens', label: 'Bút viết & Bàn tay' },
  { id: 'crystal', label: 'Mũi tên Pha lê 3D' },
  { id: 'special', label: 'Công nghệ & Nghệ thuật' },
];

function wrapSvg(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">${body}</svg>`;
}

function makeCrystalArrowSvg(
  id: string,
  lightHex: string,
  midHex: string,
  darkHex: string
): string {
  return wrapSvg(`
    <defs>
      <linearGradient id="c1_${id}" x1="5" y1="3" x2="23" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${lightHex}"/>
        <stop offset="100%" stop-color="${midHex}"/>
      </linearGradient>
      <linearGradient id="c2_${id}" x1="7" y1="12" x2="24" y2="25" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${midHex}"/>
        <stop offset="100%" stop-color="${darkHex}"/>
      </linearGradient>
    </defs>
    <path d="M5 3L25 18.5L14.5 19.8L6.2 28.2L5 3Z" fill="url(#c1_${id})" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M5 3L14.5 19.8L6.2 28.2Z" fill="${lightHex}" fill-opacity="0.45"/>
    <path d="M14.5 19.8L25 18.5L13.5 16.5Z" fill="url(#c2_${id})" fill-opacity="0.85"/>
    <path d="M5.5 3.6L14 19L6.7 27" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.9" stroke-linecap="round"/>
  `);
}

function makeHandWithPenSvg(options: {
  id: string;
  barrelColor: string;
  barrelDark: string;
  trimColor: string;
  nibColor: string;
  hasCuff: boolean;
  isBrushNib?: boolean;
}): string {
  const { id, barrelColor, barrelDark, trimColor, nibColor, hasCuff, isBrushNib } = options;
  return wrapSvg(`
    <defs>
      <linearGradient id="skin_${id}" x1="12" y1="10" x2="27" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffd5b8"/>
        <stop offset="100%" stop-color="#e59b6d"/>
      </linearGradient>
      <linearGradient id="pen_${id}" x1="4" y1="4" x2="25" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${barrelColor}"/>
        <stop offset="100%" stop-color="${barrelDark}"/>
      </linearGradient>
    </defs>
    <!-- Pen body angled cleanly from top-left nib (3,3) -->
    <path d="M3 3L7.4 5.2L24.5 19.4C25.4 20.1 25.4 21.4 24.6 22.1C23.8 22.8 22.6 22.8 21.9 22L5.2 7.4L3 3Z" fill="url(#pen_${id})" stroke="#1e293b" stroke-width="0.9" stroke-linejoin="round"/>
    <!-- Nib / Tip -->
    <path d="M3 3L7.5 5.1L5.2 7.5Z" fill="${nibColor}" stroke="#1e293b" stroke-width="0.7" stroke-linejoin="round"/>
    ${
      isBrushNib
        ? `<circle cx="3.3" cy="3.3" r="1.1" fill="#111827"/>`
        : `<circle cx="3.2" cy="3.2" r="0.8" fill="#111827"/>`
    }
    <!-- Gold/metal ring collar -->
    <path d="M6.8 5.4L8.3 6.7M19.5 15.8L21.1 17.2" stroke="${trimColor}" stroke-width="1.4" stroke-linecap="round"/>
    <!-- Hand fingers holding the pen -->
    <path d="M12.5 11.4C14 9.7 16.7 9.9 18.2 11.4L23.5 16.5C25.3 18.3 25.6 21.4 24 23.6L21.5 26.8C19.8 28.4 16.8 28.4 14.9 26.5L11.2 22.8C9.8 21.4 9.7 19.1 11 17.6L12.5 11.4Z" fill="url(#skin_${id})" stroke="#9a5b3c" stroke-width="0.95" stroke-linejoin="round"/>
    <!-- Thumb & index finger wrapping barrel -->
    <path d="M10.4 12.1C11.3 10.6 13.4 10.5 14.6 11.8L16.3 13.6C17.1 14.5 16.8 15.9 15.7 16.5L13.1 17.9C11.9 18.5 10.5 17.7 10.2 16.4L9.8 14.1C9.7 13.3 9.9 12.6 10.4 12.1Z" fill="#ffd9be" stroke="#9a5b3c" stroke-width="0.9"/>
    <path d="M14.3 16.2C15.5 15.6 17 16.3 17.5 17.6C18 18.9 17.1 20.4 15.8 20.8L13.4 21.3" stroke="#b96d49" stroke-width="0.9" stroke-linecap="round"/>
    ${
      hasCuff
        ? `<path d="M19.5 25.2L24.5 21.2L28.8 26.3L23.4 30.2Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1" stroke-linejoin="round"/>`
        : ''
    }
  `);
}

export const PEN_CURSOR_PRESETS: PenCursorPreset[] = [
  // 1. Basic & Classic
  {
    id: 'crosshair',
    label: 'Dấu cộng mảnh',
    category: 'basic',
    hotspotX: 16,
    hotspotY: 16,
    svg: wrapSvg(`
      <path d="M16 5V27M5 16H27" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M16 5V27M5 16H27" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="16" cy="16" r="1.5" fill="#e11d48"/>
    `),
  },
  {
    id: 'arrow-black',
    label: 'Mũi tên đen',
    category: 'basic',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <path d="M5 3L23 16.2L14.5 17.7L18.4 26.4L15.1 27.9L11.2 19.2L5 24.4V3Z" fill="#09090b" stroke="#ffffff" stroke-width="1.35" stroke-linejoin="round"/>
    `),
  },
  {
    id: 'arrow-white',
    label: 'Mũi tên viền đen',
    category: 'basic',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <path d="M5 3L23 16.2L14.5 17.7L18.4 26.4L15.1 27.9L11.2 19.2L5 24.4V3Z" fill="#ffffff" stroke="#09090b" stroke-width="2.1" stroke-linejoin="round"/>
    `),
  },
  {
    id: 'precision-dot',
    label: 'Tâm tròn chính xác',
    category: 'basic',
    hotspotX: 16,
    hotspotY: 16,
    svg: wrapSvg(`
      <circle cx="16" cy="16" r="6.5" stroke="#ffffff" stroke-width="2.6" stroke-opacity="0.85"/>
      <circle cx="16" cy="16" r="6.5" stroke="#0f172a" stroke-width="1.3"/>
      <circle cx="16" cy="16" r="2.2" fill="#be123c" stroke="#ffffff" stroke-width="0.9"/>
    `),
  },
  {
    id: 'nib-dot',
    label: 'Chấm mực gọn',
    category: 'basic',
    hotspotX: 16,
    hotspotY: 16,
    svg: wrapSvg(`
      <circle cx="16" cy="16" r="4.2" fill="#0f172a" stroke="#ffffff" stroke-width="1.8"/>
      <circle cx="14.9" cy="14.9" r="1" fill="#ffffff" fill-opacity="0.7"/>
    `),
  },

  // 2. Writing Pens & Hands
  {
    id: 'hand-green-pen',
    label: 'Bàn tay cầm bút',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: makeHandWithPenSvg({
      id: 'hg',
      barrelColor: '#10b981',
      barrelDark: '#065f46',
      trimColor: '#d1fae5',
      nibColor: '#fde68a',
      hasCuff: false,
    }),
  },
  {
    id: 'hand-ballpoint',
    label: 'Tay cầm bút bi',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: makeHandWithPenSvg({
      id: 'hb',
      barrelColor: '#059669',
      barrelDark: '#064e3b',
      trimColor: '#f59e0b',
      nibColor: '#fbbf24',
      hasCuff: true,
    }),
  },
  {
    id: 'hand-pencil',
    label: 'Tay cầm bút chì kim',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: makeHandWithPenSvg({
      id: 'hp',
      barrelColor: '#0d9488',
      barrelDark: '#134e4a',
      trimColor: '#fbbf24',
      nibColor: '#fef3c7',
      hasCuff: true,
    }),
  },
  {
    id: 'hand-fountain',
    label: 'Tay cầm bút lông',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: makeHandWithPenSvg({
      id: 'hf',
      barrelColor: '#9f1239',
      barrelDark: '#4c0519',
      trimColor: '#fbbf24',
      nibColor: '#fde047',
      hasCuff: true,
      isBrushNib: true,
    }),
  },
  {
    id: 'arrow-nib',
    label: 'Mũi tên ngòi bút',
    category: 'pens',
    hotspotX: 4,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="an_gold" x1="12" y1="14" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <path d="M4 3L20.5 13.5L14.2 15.8L11.5 21.8L4 3Z" fill="#f8fafc" stroke="#064e3b" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="13.5" y="14.5" width="6.5" height="3.8" rx="1" transform="rotate(42 13.5 14.5)" fill="#047857" stroke="#fbbf24" stroke-width="1"/>
      <path d="M17.8 18.8L25.5 21.2L27.5 27.8L20.9 25.8Z" fill="url(#an_gold)" stroke="#78350f" stroke-width="1.1" stroke-linejoin="round"/>
      <line x1="22.8" y1="23.4" x2="27.2" y2="27.5" stroke="#78350f" stroke-width="1"/>
    `),
  },
  {
    id: 'magic-pen',
    label: 'Bút phép thuật',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="mp_aura" x1="2" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fde047"/>
          <stop offset="50%" stop-color="#ec4899"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <path d="M5 18C12 10 21 15 26 24C18 27 10 24 5 18Z" stroke="url(#mp_aura)" stroke-width="2" stroke-linecap="round" fill="none"/>
      <path d="M3 3L9.2 5.4L25.4 20.5C26.5 21.5 26.5 23.2 25.4 24.3L24.5 25.2C23.4 26.3 21.7 26.3 20.6 25.2L5.5 9L3 3Z" fill="#047857" stroke="#fef08a" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M3 3L8.8 5.2L5.2 8.8Z" fill="#fde047"/>
      <path d="M11 4L11.7 6L13.7 6.7L11.7 7.4L11 9.4L10.3 7.4L8.3 6.7L10.3 6Z" fill="#fde047"/>
      <circle cx="24" cy="11" r="1.4" fill="#38bdf8"/>
    `),
  },
  {
    id: 'emerald-pen',
    label: 'Bút ngọc lục bảo',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="ep_g" x1="6" y1="6" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399"/>
          <stop offset="50%" stop-color="#059669"/>
          <stop offset="100%" stop-color="#064e3b"/>
        </linearGradient>
      </defs>
      <path d="M3 3L9.5 5.4L26.2 21.2C27.5 22.5 27.5 24.6 26.2 25.9L25.9 26.2C24.6 27.5 22.5 27.5 21.2 26.2L5.4 9.5L3 3Z" fill="url(#ep_g)" stroke="#022c22" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="M3 3L9 5.3L5.3 9Z" fill="#fbbf24" stroke="#78350f" stroke-width="0.8"/>
      <circle cx="3.3" cy="3.3" r="0.9" fill="#0f172a"/>
      <path d="M14.2 11.8L11.8 14.2M20 17.5L17.5 20" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M19.5 14.8L25 20" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round"/>
    `),
  },
  {
    id: 'minimal-pen',
    label: 'Bút viết tối giản',
    category: 'pens',
    hotspotX: 4,
    hotspotY: 4,
    svg: wrapSvg(`
      <path d="M4 4L10.5 5.6L26.4 21.5C27.2 22.3 27.2 23.6 26.4 24.4L24.4 26.4C23.6 27.2 22.3 27.2 21.5 26.4L5.6 10.5L4 4Z" fill="#ffffff" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
      <path d="M6.4 9.8L9.8 6.4M19.5 23L23 19.5" stroke="#0f172a" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="4.3" cy="4.3" r="1.2" fill="#0f172a"/>
    `),
  },
  {
    id: 'chalk-stick',
    label: 'Viên phấn bảng',
    category: 'pens',
    hotspotX: 4,
    hotspotY: 4,
    svg: wrapSvg(`
      <path d="M4 5.5L8.2 3.8L27.2 22.8C27.9 23.5 27.9 24.7 27.2 25.4L25.4 27.2C24.7 27.9 23.5 27.9 22.8 27.2L3.8 8.2L4 5.5Z" fill="#f8fafc" stroke="#334155" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M4.2 7.8L7.8 4.2" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M16 12L12 16" stroke="#94a3b8" stroke-width="1.1"/>
      <circle cx="4" cy="4.2" r="1.1" fill="#f8fafc" stroke="#334155" stroke-width="0.9"/>
    `),
  },
  {
    id: 'wood-pencil',
    label: 'Bút chì gỗ',
    category: 'pens',
    hotspotX: 3,
    hotspotY: 3,
    svg: wrapSvg(`
      <path d="M3 3L9.5 5.2L5.2 9.5Z" fill="#fde68a" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M3 3L5.6 4L4 5.6Z" fill="#1e293b"/>
      <path d="M9.5 5.2L24.2 19.9L19.9 24.2L5.2 9.5Z" fill="#facc15" stroke="#854d0e" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M7.3 7.3L22 22" stroke="#eab308" stroke-width="1.2"/>
      <path d="M24.2 19.9L26.8 22.5C27.5 23.2 27.5 24.3 26.8 25L25 26.8C24.3 27.5 23.2 27.5 22.5 26.8L19.9 24.2Z" fill="#fb7185" stroke="#881337" stroke-width="1.1"/>
      <path d="M19.9 24.2L24.2 19.9" stroke="#cbd5e1" stroke-width="2.2"/>
    `),
  },

  // 3. Glossy 3D Crystal Arrows
  {
    id: 'crystal-cyan',
    label: 'Pha lê Xanh Cyan',
    category: 'crystal',
    hotspotX: 5,
    hotspotY: 3,
    svg: makeCrystalArrowSvg('cy', '#67e8f9', '#0ea5e9', '#0369a1'),
  },
  {
    id: 'crystal-red',
    label: 'Pha lê Đỏ Ruby',
    category: 'crystal',
    hotspotX: 5,
    hotspotY: 3,
    svg: makeCrystalArrowSvg('rd', '#fca5a5', '#ef4444', '#991b1b'),
  },
  {
    id: 'crystal-gold',
    label: 'Pha lê Vàng Gold',
    category: 'crystal',
    hotspotX: 5,
    hotspotY: 3,
    svg: makeCrystalArrowSvg('gd', '#fef08a', '#f59e0b', '#b45309'),
  },
  {
    id: 'crystal-green',
    label: 'Pha lê Xanh Lá',
    category: 'crystal',
    hotspotX: 5,
    hotspotY: 3,
    svg: makeCrystalArrowSvg('gn', '#86efac', '#22c55e', '#15803d'),
  },
  {
    id: 'crystal-purple',
    label: 'Pha lê Tím Neon',
    category: 'crystal',
    hotspotX: 5,
    hotspotY: 3,
    svg: makeCrystalArrowSvg('pr', '#f0abfc', '#c026d3', '#6b21a8'),
  },

  // 4. Futuristic / Sci-Fi / Decorative
  {
    id: 'cyber-cyan',
    label: 'Cyber Neon Xanh',
    category: 'special',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <path d="M5 3L26 17.5L16.5 20.5L10.5 27.5L5 3Z" fill="#0f172a" stroke="#22d3ee" stroke-width="2" stroke-linejoin="round"/>
      <path d="M9.5 8.5L19.5 16L14.5 17.5L11.5 21.5Z" fill="#06b6d4"/>
      <circle cx="6.2" cy="4.4" r="1.3" fill="#ffffff"/>
    `),
  },
  {
    id: 'cyber-prism',
    label: 'Kính công nghệ Prism',
    category: 'special',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="pr_g" x1="5" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#f8fafc"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <path d="M5 3L25.5 17L17.5 19.5L19.5 24.5L14 26L11.5 21L6.5 24.5L5 3Z" fill="url(#pr_g)" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="10,10 17,15.5 13,17" fill="#0284c7" fill-opacity="0.75"/>
      <circle cx="15.5" cy="22.5" r="1.4" fill="#0284c7"/>
    `),
  },
  {
    id: 'chrome-3d',
    label: 'Kim loại Chrome 3D',
    category: 'special',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="ch_g" x1="5" y1="3" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="45%" stop-color="#cbd5e1"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <path d="M5 3L25 18L15.8 19.6L11 27L5 3Z" fill="url(#ch_g)" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M8.5 8.5L19 16.5L14 17.5L11.2 21.8Z" fill="#ffffff" fill-opacity="0.6" stroke="#64748b" stroke-width="0.8"/>
    `),
  },
  {
    id: 'cyber-lime',
    label: 'Tia chớp Gamer',
    category: 'special',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <path d="M5 3L25 16L19 20.5L13 27L5 3Z" fill="#1d4ed8" stroke="#a3e635" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M10 9.5L17.5 15L14 18.5L11.5 16.5Z" fill="#0f172a"/>
      <path d="M5 3L11.5 7.2" stroke="#bef264" stroke-width="2.2" stroke-linecap="round"/>
    `),
  },
  {
    id: 'heart-ornate',
    label: 'Trái tim Hoàng gia',
    category: 'special',
    hotspotX: 5,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="hr_g" x1="5" y1="3" x2="25" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fbbf24"/>
          <stop offset="50%" stop-color="#e11d48"/>
          <stop offset="100%" stop-color="#9f1239"/>
        </linearGradient>
      </defs>
      <path d="M5 3L25.5 18.5L15.5 20L19 27.5L14.5 29L11 21.5L5 25V3Z" fill="url(#hr_g)" stroke="#fef08a" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M13 13.8C12 12.6 10 13 10 14.7C10 16.4 13 18.4 13 18.4C13 18.4 16 16.4 16 14.7C16 13 14 12.6 13 13.8Z" fill="#fda4af" stroke="#ffffff" stroke-width="0.8"/>
      <circle cx="8" cy="9" r="1.2" fill="#fef08a"/>
      <circle cx="19" cy="18" r="1.1" fill="#fde047"/>
    `),
  },
  {
    id: 'ice-crystal',
    label: 'Đũa Băng tinh',
    category: 'special',
    hotspotX: 3,
    hotspotY: 3,
    svg: wrapSvg(`
      <defs>
        <linearGradient id="ic_g" x1="3" y1="3" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#e0f2fe"/>
          <stop offset="45%" stop-color="#7dd3fc"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <path d="M3 3L11.5 7.8L10.2 9.4L16.2 12.6L15 14.2L22 17.8L20.8 19.6L27.5 23.6L24.2 27.5L19.8 21L18.2 22.3L14.3 15.4L12.6 16.5L9.3 10.6L7.7 11.8L3 3Z" fill="url(#ic_g)" stroke="#0369a1" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M5 5L24.5 24.5" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M22 7L22.5 8.5L24 9L22.5 9.5L22 11L21.5 9.5L20 9L21.5 8.5Z" fill="#bae6fd"/>
    `),
  },
  {
    id: 'star-wand',
    label: 'Đũa phép Sao vàng',
    category: 'special',
    hotspotX: 5,
    hotspotY: 5,
    svg: wrapSvg(`
      <path d="M9.5 9.5L27 27" stroke="#5b21b6" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M9.5 9.5L27 27" stroke="#c4b5fd" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M7.5 2L9.2 5.7L13.3 6.2L10.3 9L11.1 13L7.5 11.1L3.9 13L4.7 9L1.7 6.2L5.8 5.7Z" fill="#fde047" stroke="#b45309" stroke-width="1.1" stroke-linejoin="round"/>
      <circle cx="17" cy="6" r="1.2" fill="#f472b6"/>
      <circle cx="6" cy="18" r="1.1" fill="#38bdf8"/>
    `),
  },
];

const PRESET_MAP = new Map<PenCursorId, PenCursorPreset>(
  PEN_CURSOR_PRESETS.map((p) => [p.id, p])
);

export function getPenCursorPreset(id?: PenCursorId | string | null): PenCursorPreset {
  if (id && PRESET_MAP.has(id as PenCursorId)) {
    return PRESET_MAP.get(id as PenCursorId)!;
  }
  return PEN_CURSOR_PRESETS[0];
}

export function getPenCursorPreviewUri(id?: PenCursorId | string | null): string {
  const preset = getPenCursorPreset(id);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preset.svg)}`;
}

export function resolvePenCursorCss(id?: PenCursorId | string | null): string {
  const preset = getPenCursorPreset(id);
  if (preset.id === 'crosshair') {
    return 'crosshair';
  }
  const uri = getPenCursorPreviewUri(preset.id);
  return `url("${uri}") ${preset.hotspotX} ${preset.hotspotY}, crosshair`;
}
