import type React from 'react';
import type { TextBoxFrameStyle } from '../../types/scene';

export const DEFAULT_TEXT_FRAME_ACCENT = '#650f12';

export const TEXT_FRAME_ACCENT_SWATCHES = [
  '#650f12',
  '#1d4ed8',
  '#15803d',
  '#ea580c',
  '#6d28d9',
  '#334155',
];

export const TEXT_FRAME_STYLE_OPTIONS: {
  id: TextBoxFrameStyle;
  label: string;
}[] = [
  { id: 'none', label: 'Không khung' },
  { id: 'header-bar', label: 'Dải nhấn trên' },
  { id: 'title-on-border', label: 'Viền nổi 1 ô' },
  { id: 'left-bar', label: 'Vạch bên trái' },
  { id: 'dashed-border', label: 'Viền nét đứt' },
  { id: 'shadow-card', label: 'Thẻ đổ bóng' },
];

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return `rgba(101, 15, 18, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) {
    return `rgba(101, 15, 18, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Ensures text inside white-backed 1x1 lesson-title frames stays high-contrast
 * even when the canvas background is dark chalkboard (where default pen ink is white).
 */
export function resolveFramedTextColor(
  rawColor: string,
  frameStyle?: TextBoxFrameStyle
): string {
  if (!frameStyle || frameStyle === 'none') return rawColor;
  const normalized = rawColor.trim().toLowerCase();
  if (
    normalized === '#f8fafc' ||
    normalized === '#ffffff' ||
    normalized === '#fff' ||
    normalized === '#f1f5f9' ||
    normalized === '#e2e8f0'
  ) {
    return '#1e293b';
  }
  return rawColor;
}

/**
 * Returns unified 1x1 card styling matching the question-card frame concepts.
 */
export function getTextBoxFrameCss(
  frameStyle: TextBoxFrameStyle | undefined,
  accentColor = DEFAULT_TEXT_FRAME_ACCENT
): React.CSSProperties {
  const accent = accentColor || DEFAULT_TEXT_FRAME_ACCENT;
  const softTint = hexToRgba(accent, 0.07);
  const borderTint = hexToRgba(accent, 0.45);

  switch (frameStyle) {
    case 'header-bar':
      return {
        borderRadius: '10px',
        border: `1.5px solid ${accent}`,
        borderTopWidth: '5px',
        background: '#ffffff',
        boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
        padding: '10px 16px',
      };
    case 'title-on-border':
      return {
        borderRadius: '10px',
        border: `1.5px solid ${accent}`,
        background: `linear-gradient(180deg, ${softTint} 0%, #ffffff 100%)`,
        boxShadow: `0 2px 8px ${hexToRgba(accent, 0.08)}`,
        padding: '10px 16px',
      };
    case 'left-bar':
      return {
        borderLeft: `4px solid ${accent}`,
        borderRadius: '0 8px 8px 0',
        background: `linear-gradient(0deg, ${softTint}, ${softTint}), #ffffff`,
        padding: '10px 16px',
      };
    case 'dashed-border':
      return {
        border: `1.5px dashed ${borderTint}`,
        borderRadius: '10px',
        background: '#ffffff',
        padding: '10px 16px',
      };
    case 'shadow-card':
      return {
        borderTop: `3px solid ${accent}`,
        borderLeft: '1px solid rgba(15, 23, 42, 0.08)',
        borderRight: '1px solid rgba(15, 23, 42, 0.08)',
        borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
        borderRadius: '8px',
        background: '#ffffff',
        boxShadow: '0 4px 14px rgba(15, 23, 42, 0.14)',
        padding: '10px 16px',
      };
    case 'none':
    default:
      return {
        padding: '4px 8px',
      };
  }
}
