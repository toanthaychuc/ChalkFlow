import { describe, expect, it } from 'vitest';
import {
  getTextBoxFrameCss,
  resolveFramedTextColor,
  TEXT_FRAME_STYLE_OPTIONS,
} from './textFrameStyles';

describe('textFrameStyles', () => {
  it('provides 6 unified 1x1 frame concepts including none and the 5 question-card styles', () => {
    expect(TEXT_FRAME_STYLE_OPTIONS.map((o) => o.id)).toEqual([
      'none',
      'header-bar',
      'title-on-border',
      'left-bar',
      'dashed-border',
      'shadow-card',
    ]);
  });

  it('builds consistent 1x1 frame CSS and keeps text readable on white-backed cards', () => {
    const headerBar = getTextBoxFrameCss('header-bar', '#650f12');
    expect(headerBar.borderTopWidth).toBe('5px');
    expect(headerBar.background).toBe('#ffffff');

    const leftBar = getTextBoxFrameCss('left-bar', '#1d4ed8');
    expect(leftBar.borderLeft).toContain('4px solid #1d4ed8');

    expect(resolveFramedTextColor('#f8fafc', 'header-bar')).toBe('#1e293b');
    expect(resolveFramedTextColor('#f8fafc', 'none')).toBe('#f8fafc');
    expect(resolveFramedTextColor('#6b1420', 'shadow-card')).toBe('#6b1420');
  });
});
