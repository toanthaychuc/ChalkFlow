import type { BoardElement, ElementId } from '../../types/scene';

export type HistoryDelta =
  | {
      type: 'add';
      elements: BoardElement[];
    }
  | {
      type: 'remove';
      elements: BoardElement[];
    }
  | {
      type: 'update';
      before: BoardElement[];
      after: BoardElement[];
    }
  | {
      type: 'replace';
      removed: BoardElement[];
      added: BoardElement[];
    };

export interface HistoryCommand {
  label: string;
  deltas: HistoryDelta[];
}

export class HistoryManager {
  private undoStack: HistoryCommand[] = [];
  private redoStack: HistoryCommand[] = [];
  private readonly maxSteps: number;

  constructor(maxSteps = 150) {
    this.maxSteps = maxSteps;
  }

  public get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public get undoCount(): number {
    return this.undoStack.length;
  }

  public get redoCount(): number {
    return this.redoStack.length;
  }

  public push(command: HistoryCommand): void {
    if (command.deltas.length === 0) return;
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxSteps) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  public undo(elements: BoardElement[]): BoardElement[] | null {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    let next = [...elements];
    for (let i = cmd.deltas.length - 1; i >= 0; i--) {
      next = applyDelta(next, cmd.deltas[i], 'undo');
    }
    this.redoStack.push(cmd);
    return next;
  }

  public redo(elements: BoardElement[]): BoardElement[] | null {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    let next = [...elements];
    for (let i = 0; i < cmd.deltas.length; i++) {
      next = applyDelta(next, cmd.deltas[i], 'redo');
    }
    this.undoStack.push(cmd);
    return next;
  }

  public clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}

function applyDelta(
  elements: BoardElement[],
  delta: HistoryDelta,
  direction: 'undo' | 'redo'
): BoardElement[] {
  switch (delta.type) {
    case 'add': {
      if (direction === 'redo') {
        return insertSorted([...elements, ...cloneElements(delta.elements)]);
      }
      const removeIds = new Set<ElementId>(delta.elements.map((e) => e.id));
      return elements.filter((e) => !removeIds.has(e.id));
    }
    case 'remove': {
      if (direction === 'redo') {
        const removeIds = new Set<ElementId>(delta.elements.map((e) => e.id));
        return elements.filter((e) => !removeIds.has(e.id));
      }
      return insertSorted([...elements, ...cloneElements(delta.elements)]);
    }
    case 'update': {
      const source = direction === 'redo' ? delta.after : delta.before;
      const map = new Map<ElementId, BoardElement>(
        source.map((e) => [e.id, structuredCloneSafe(e)])
      );
      return insertSorted(elements.map((e) => map.get(e.id) ?? e));
    }
    case 'replace': {
      const toRemove = direction === 'redo' ? delta.removed : delta.added;
      const toAdd = direction === 'redo' ? delta.added : delta.removed;
      const removeIds = new Set<ElementId>(toRemove.map((e) => e.id));
      const remaining = elements.filter((e) => !removeIds.has(e.id));
      return insertSorted([...remaining, ...cloneElements(toAdd)]);
    }
  }
}

function insertSorted(elements: BoardElement[]): BoardElement[] {
  return elements.sort((a, b) => a.zIndex - b.zIndex);
}

function cloneElements(elements: BoardElement[]): BoardElement[] {
  return elements.map(structuredCloneSafe);
}

export function structuredCloneSafe<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}
