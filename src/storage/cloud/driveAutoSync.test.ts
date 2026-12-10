import { describe, expect, it } from 'vitest';
import {
  buildDriveBoardFilename,
  extractBoardTitleFromFilename,
  sanitizeDriveFileSegment,
} from './googleDriveClient';

describe('googleDriveClient helpers', () => {
  it('builds safe readable .mathboard filenames and parses titles cleanly', () => {
    expect(sanitizeDriveFileSegment('  Hình học: Chương 1 / Bài 2?  ')).toBe(
      'Hình học Chương 1 Bài 2'
    );
    const fn = buildDriveBoardFilename('Ôn tập Toán 12', 'brd_1234567890abcdef');
    expect(fn).toBe('Ôn tập Toán 12 [90abcdef].mathboard');
    expect(extractBoardTitleFromFilename(fn)).toBe('Ôn tập Toán 12');
  });
});
