import type { ShortcutAction, ShortcutMap } from '../../types/tools';

export interface KeyboardCallbacks {
  onAction: (action: ShortcutAction) => void;
  onOpenLatex: () => void;
  onSpaceChange: (pressed: boolean) => void;
  onAltChange: (pressed: boolean) => void;
  onDeleteSelection: () => void;
  onCopySelection: () => void;
  onDuplicateSelection: () => void;
  onSelectAll?: () => void;
  onPaste: (e: ClipboardEvent) => void;
  onEscape?: () => void;
  onPanDelta?: (dx: number, dy: number) => void;
}

export function normalizeKeyCombo(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string {
  const rawKey = (e.key || '').toLowerCase();
  if (
    !rawKey ||
    rawKey === 'control' ||
    rawKey === 'meta' ||
    rawKey === 'shift' ||
    rawKey === 'alt' ||
    rawKey === 'capslock'
  ) {
    return '';
  }

  let normalizedKey = rawKey;
  const code = e.code || '';
  const keyMatch = /^Key([A-Z])$/.exec(code);
  const digitMatch = /^(?:Digit|Numpad)([0-9])$/.exec(code);
  if (
    keyMatch &&
    (rawKey === 'process' ||
      rawKey === 'unidentified' ||
      rawKey === 'dead' ||
      rawKey.length !== 1 ||
      /[^a-z]/.test(rawKey))
  ) {
    normalizedKey = keyMatch[1].toLowerCase();
  } else if (
    digitMatch &&
    (rawKey === 'process' || rawKey === 'unidentified' || !/^[0-9]$/.test(rawKey))
  ) {
    normalizedKey = digitMatch[1];
  } else if (normalizedKey === ' ') {
    normalizedKey = 'space';
  }

  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('ctrl');
  if (e.shiftKey) parts.push('shift');
  if (e.altKey) parts.push('alt');
  parts.push(normalizedKey);
  return parts.join('+');
}

export class KeyboardManager {
  private getShortcuts: () => ShortcutMap;
  private callbacks: KeyboardCallbacks;
  public spacePressed = false;
  public altPressed = false;

  constructor(getShortcuts: () => ShortcutMap, callbacks: KeyboardCallbacks) {
    this.getShortcuts = getShortcuts;
    this.callbacks = callbacks;
  }

  public attach(): () => void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (e.code === 'Space') {
        if (!this.spacePressed) {
          this.spacePressed = true;
          this.callbacks.onSpaceChange(true);
        }
        e.preventDefault();
        return;
      }

      if (e.key === 'Alt') {
        if (!this.altPressed) {
          this.altPressed = true;
          this.callbacks.onAltChange(true);
        }
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        this.callbacks.onEscape?.();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        this.callbacks.onDeleteSelection();
        return;
      }

      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        const step = e.shiftKey ? 240 : 80;
        const dx = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
        const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
        e.preventDefault();
        this.callbacks.onPanDelta?.(dx, dy);
        return;
      }

      const combo = normalizeKeyCombo(e);
      if (!combo) return;

      const shortcuts = this.getShortcuts();
      for (const [action, binding] of Object.entries(shortcuts) as [ShortcutAction, string][]) {
        if (binding.toLowerCase() === combo) {
          e.preventDefault();
          this.callbacks.onAction(action);
          return;
        }
      }

      if (combo === 't') {
        e.preventDefault();
        this.callbacks.onOpenLatex();
        return;
      }
      if (combo === 'ctrl+shift+z') {
        e.preventDefault();
        this.callbacks.onAction('redo');
        return;
      }
      if (combo === 'ctrl+d') {
        e.preventDefault();
        this.callbacks.onDuplicateSelection();
        return;
      }
      if (combo === 'ctrl+c') {
        e.preventDefault();
        this.callbacks.onCopySelection();
        return;
      }
      if (combo === 'ctrl+a') {
        e.preventDefault();
        this.callbacks.onSelectAll?.();
        return;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        this.spacePressed = false;
        this.callbacks.onSpaceChange(false);
      }
      if (e.key === 'Alt') {
        this.altPressed = false;
        this.callbacks.onAltChange(false);
      }
    };

    const onBlur = () => {
      if (this.spacePressed) {
        this.spacePressed = false;
        this.callbacks.onSpaceChange(false);
      }
      if (this.altPressed) {
        this.altPressed = false;
        this.callbacks.onAltChange(false);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target)) return;
      this.callbacks.onPaste(e);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('paste', onPaste);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('paste', onPaste);
    };
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}
