import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyboardManager } from './KeyboardManager';
import { DEFAULT_SHORTCUTS } from '../../types/tools';

describe('KeyboardManager arrow key panning', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pans canvas smoothly on ArrowUp/ArrowDown/ArrowLeft/ArrowRight and faster with Shift', () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    vi.stubGlobal('window', {
      addEventListener: (type: string, fn: (e: unknown) => void) => {
        listeners[type] = fn;
      },
      removeEventListener: (type: string) => {
        delete listeners[type];
      },
    });
    vi.stubGlobal('HTMLElement', class MockHTMLElement {});

    const panDeltas: Array<{ dx: number; dy: number }> = [];
    const km = new KeyboardManager(() => DEFAULT_SHORTCUTS, {
      onAction: () => {},
      onOpenLatex: () => {},
      onSpaceChange: () => {},
      onAltChange: () => {},
      onDeleteSelection: () => {},
      onCopySelection: () => {},
      onDuplicateSelection: () => {},
      onPaste: () => {},
      onPanDelta: (dx, dy) => panDeltas.push({ dx, dy }),
    });

    const detach = km.attach();

    const press = (key: string, shiftKey = false) => {
      let prevented = false;
      listeners['keydown']?.({
        key,
        code: key,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey,
        target: null,
        preventDefault: () => {
          prevented = true;
        },
      });
      return prevented;
    };

    expect(press('ArrowDown')).toBe(true);
    expect(press('ArrowUp')).toBe(true);
    expect(press('ArrowLeft')).toBe(true);
    expect(press('ArrowRight')).toBe(true);
    expect(press('ArrowRight', true)).toBe(true);

    expect(panDeltas).toEqual([
      { dx: 0, dy: -80 },
      { dx: 0, dy: 80 },
      { dx: 80, dy: 0 },
      { dx: -80, dy: 0 },
      { dx: -240, dy: 0 },
    ]);

    detach();
  });
});
