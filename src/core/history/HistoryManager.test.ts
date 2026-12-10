import { describe, expect, it } from 'vitest';
import type { StrokeElement } from '../../types/scene';
import { HistoryManager } from './HistoryManager';

function makeDummyStroke(id: string): StrokeElement {
  return {
    id,
    type: 'stroke',
    tool: 'pen',
    zIndex: 1,
    points: [{ x: 0, y: 0, pressure: 0.5 }],
    color: '#fff',
    size: 3,
    opacity: 1,
    dashed: false,
    pressureEnabled: true,
    bbox: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

describe('HistoryManager', () => {
  it('supports undo and redo up to 150 steps', () => {
    const history = new HistoryManager(150);
    let elements: StrokeElement[] = [];

    for (let i = 0; i < 160; i++) {
      const s = makeDummyStroke(`s_${i}`);
      elements = [...elements, s];
      history.push({ label: 'add', deltas: [{ type: 'add', elements: [s] }] });
    }

    expect(history.undoCount).toBe(150);
    let current = elements as ReturnType<HistoryManager['undo']>;
    let undone = 0;
    while (history.canUndo) {
      current = history.undo(current!)!;
      undone++;
    }
    expect(undone).toBe(150);
    expect(current!.length).toBe(10); // first 10 rolled off capacity 150

    while (history.canRedo) {
      current = history.redo(current!)!;
    }
    expect(current!.length).toBe(160);
  });
});
