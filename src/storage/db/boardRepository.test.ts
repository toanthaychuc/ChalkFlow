import { describe, expect, it, vi } from 'vitest';
import {
  createDefaultSettings,
  createNewBoardRecord,
  createSheetRecord,
  normalizeBoardSheets,
} from './boardRepository';
import { useAppStore } from '../../store/useAppStore';
import type { BoardRecord } from '../../types/storage';

describe('boardRepository sheets helpers', () => {
  it('initializes new boards with Sheet 1 and activeSheetId', () => {
    const board = createNewBoardRecord('', 'Sổ kiểm tra');
    expect(board.sheets).toHaveLength(1);
    expect(board.sheets?.[0].name).toBe('Sheet 1');
    expect(board.activeSheetId).toBe(board.sheets?.[0].id);
  });

  it('normalizes legacy boards without sheets into Sheet 1 preserving content', () => {
    const legacy: BoardRecord = {
      id: 'brd_legacy',
      folderId: '',
      title: 'Legacy',
      spaceMode: 'infinite',
      background: {
        preset: 'whiteboard',
        color: '#ffffff',
        gridType: 'ruled',
        gridSpacing: 32,
        gridOpacity: 0.2,
        showA4Guides: false,
      },
      camera: { x: 12, y: 34, zoom: 1.5 },
      elements: [],
      createdAt: 1000,
      updatedAt: 2000,
    };
    const res = normalizeBoardSheets(legacy);
    expect(res.sheets).toHaveLength(1);
    expect(res.activeSheet.name).toBe('Sheet 1');
    expect(res.activeSheet.spaceMode).toBe('infinite');
    expect(res.activeSheet.background.preset).toBe('whiteboard');
    expect(res.activeSheet.camera).toEqual({ x: 12, y: 34, zoom: 1.5 });
  });

  it('creates additional sheets preserving requested mode and background', () => {
    const s2 = createSheetRecord('Sheet 2', 'a4-vertical');
    expect(s2.name).toBe('Sheet 2');
    expect(s2.spaceMode).toBe('a4-vertical');
    expect(s2.elements).toEqual([]);
  });

  it('creates new boards with custom paper grid, color and space mode', () => {
    const customBoard = createNewBoardRecord('fld_12', 'Sổ kẻ ngang trắng', {
      spaceMode: 'infinite',
      background: {
        preset: 'whiteboard',
        color: '#fdfbf7',
        gridType: 'ruled',
        gridSpacing: 40,
        gridOpacity: 0.25,
        showA4Guides: false,
      },
    });
    expect(customBoard.spaceMode).toBe('infinite');
    expect(customBoard.background.gridType).toBe('ruled');
    expect(customBoard.background.color).toBe('#fdfbf7');
    expect(customBoard.sheets?.[0].background.gridSpacing).toBe(40);
  });

  it('persists custom quick pen size presets and updates active pen slot', () => {
    const defaults = createDefaultSettings();
    expect(defaults.quickPenSizes).toEqual([2, 3.5, 6]);
    expect(defaults.activeQuickSizeIndex).toBe(1);

    const store = useAppStore.getState();
    store.updateQuickPenSize(0, 1.5);
    expect(useAppStore.getState().quickPenSizes[0]).toBe(1.5);
    const activeAfterUpdate = useAppStore
      .getState()
      .penSlots.find((s) => s.id === useAppStore.getState().activeSlotId);
    expect(activeAfterUpdate?.size).toBe(1.5);

    store.selectQuickPenSize(2);
    expect(useAppStore.getState().activeQuickSizeIndex).toBe(2);
    const activeAfterSelect = useAppStore
      .getState()
      .penSlots.find((s) => s.id === useAppStore.getState().activeSlotId);
    expect(activeAfterSelect?.size).toBe(6);
  });

  it('keeps pen and highlighter color palettes completely independent', () => {
    const defaults = createDefaultSettings();
    expect(defaults.penSlots.length).toBe(5);
    expect(defaults.highlighterColors?.length).toBe(5);
    expect(defaults.toolbarVersion).toBe(3);

    const store = useAppStore.getState();
    const initialPenCount = store.penSlots.length;
    const initialHlCount = store.highlighterSlots.length;

    store.setActiveTool('highlighter');
    const addedHl = store.addHighlighterColor('#ff5500', 'Cam highlight');
    expect(addedHl.color).toBe('#ff5500');
    expect(useAppStore.getState().highlighterColor).toBe('#ff5500');
    expect(useAppStore.getState().highlighterSlots.length).toBe(initialHlCount + 1);
    expect(useAppStore.getState().penSlots.length).toBe(initialPenCount);
    expect(useAppStore.getState().activeTool).toBe('highlighter');

    store.setActiveTool('pen');
    const addedPen = store.addPenColor('#7c3aed', 'Tím bút');
    expect(addedPen.color).toBe('#7c3aed');
    expect(useAppStore.getState().penSlots.length).toBe(initialPenCount + 1);
    expect(useAppStore.getState().highlighterSlots.length).toBe(initialHlCount + 1);

    store.removeHighlighterColor(addedHl.id);
    store.removePenColor(addedPen.id);
    expect(useAppStore.getState().highlighterSlots.length).toBe(initialHlCount);
    expect(useAppStore.getState().penSlots.length).toBe(initialPenCount);
    store.setActiveTool('pen');
  });

  it('hydrates all saved user customizations (including fountain pen and custom slot sizes) without altering them', () => {
    const defaults = createDefaultSettings();
    const customSettings = {
      ...defaults,
      activeTool: 'pen' as const,
      penStyle: 'fountain' as const,
      fountainContrast: 0.9,
      penCursorStyle: 'minimal-pen' as const,
      dashedMode: true,
      eraserMode: 'precision' as const,
      selectMode: 'lasso' as const,
      inkToShapeEnabled: false,
      pressureEnabled: false,
      pressureSensitivity: 0.95,
      stabilizerLevel: 45,
      targetFps: 90 as const,
      laserColor: '#22d3ee',
      laserMode: 'fade' as const,
      textFontSize: 28,
      textFontFamily: 'patrick' as const,
      textFrameStyle: 'shadow-card' as const,
      textFrameAccent: '#1d4ed8',
      penSlots: [
        { id: 1, color: '#0f172a', size: 5.5, label: 'Đen đậm' },
        { id: 2, color: '#dc2626', size: 2.0, label: 'Đỏ mảnh' },
      ],
      activeSlotId: 1,
      quickPenSizes: [1.5, 3.5, 6] as [number, number, number],
      activeQuickSizeIndex: 1,
    };

    const store = useAppStore.getState();
    store.hydrateSavedSettings(customSettings);
    const next = useAppStore.getState();

    expect(next.penStyle).toBe('fountain');
    expect(next.fountainContrast).toBe(0.9);
    expect(next.penCursorStyle).toBe('minimal-pen');
    expect(next.dashedMode).toBe(true);
    expect(next.eraserMode).toBe('precision');
    expect(next.selectMode).toBe('lasso');
    expect(next.inkToShapeEnabled).toBe(false);
    expect(next.pressureEnabled).toBe(false);
    expect(next.pressureSensitivity).toBe(0.95);
    expect(next.stabilizerLevel).toBe(45);
    expect(next.targetFps).toBe(90);
    expect(next.laserColor).toBe('#22d3ee');
    expect(next.laserMode).toBe('fade');
    expect(next.textFontSize).toBe(28);
    expect(next.textFontFamily).toBe('patrick');
    expect(next.textFrameStyle).toBe('shadow-card');
    expect(next.textFrameAccent).toBe('#1d4ed8');
    // Custom pen slot #1 size (5.5px) must NOT be overwritten by quickPenSizes[1] (3.5px)
    expect(next.penSlots[0].size).toBe(5.5);
    expect(next.penSlots[0].color).toBe('#0f172a');
    expect(next.penSlots[1].size).toBe(2.0);
  });

  it('persists custom keyboard shortcuts immediately and restores them via localStorage & KeyboardManager', async () => {
    const { SHORTCUTS_STORAGE_KEY, loadSavedShortcuts } = await import('../../store/useAppStore');
    const { KeyboardManager, normalizeKeyCombo } = await import(
      '../../core/input-handler/KeyboardManager'
    );
    const { DEFAULT_SHORTCUTS } = await import('../../types/tools');

    const storage = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storage.set(k, v);
        },
      },
    });

    // Modifier-only key presses must not prematurely overwrite shortcuts
    expect(
      normalizeKeyCombo({ key: 'Control', code: 'ControlLeft', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })
    ).toBe('');
    // UniKey/IME Process fallback uses physical Key code cleanly
    expect(
      normalizeKeyCombo({ key: 'Process', code: 'KeyI', ctrlKey: false, metaKey: false, shiftKey: false, altKey: false })
    ).toBe('i');

    const store = useAppStore.getState();
    store.setShortcuts({ ...DEFAULT_SHORTCUTS, toolPen: 't', undo: 'ctrl+u' });
    expect(storage.has(SHORTCUTS_STORAGE_KEY)).toBe(true);
    expect(loadSavedShortcuts().toolPen).toBe('t');
    expect(loadSavedShortcuts().undo).toBe('ctrl+u');

    // User-bound 't' takes priority over built-in LaTeX shortcut
    const actions: string[] = [];
    let latexCount = 0;
    const km = new KeyboardManager(
      () => useAppStore.getState().shortcuts,
      {
        onAction: (a) => actions.push(a),
        onOpenLatex: () => {
          latexCount += 1;
        },
        onSpaceChange: () => {},
        onAltChange: () => {},
        onDeleteSelection: () => {},
        onCopySelection: () => {},
        onDuplicateSelection: () => {},
        onPaste: () => {},
      }
    );
    // Simulate keydown check logic using KeyboardManager's normalized lookup
    const listeners: Record<string, (e: unknown) => void> = {};
    vi.stubGlobal('window', {
      addEventListener: (t: string, fn: (e: unknown) => void) => {
        listeners[t] = fn;
      },
      removeEventListener: () => {},
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
      },
    });
    vi.stubGlobal('HTMLElement', class {});
    const detach = km.attach();
    listeners.keydown({
      target: null,
      key: 't',
      code: 'KeyT',
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      preventDefault: () => {},
    });
    expect(actions).toEqual(['toolPen']);
    expect(latexCount).toBe(0);
    detach();
    vi.unstubAllGlobals();
  });

  it('persists attached PDF and Exam .tex per board and removes each only on explicit delete', async () => {
    const { db } = await import('./database');
    const {
      clearBoardPdfAttachment,
      getBoardAttachment,
      saveBoardExamTexAttachment,
      saveBoardPdfAttachment,
    } = await import('./boardRepository');

    const attMap = new Map<string, Record<string, unknown>>();
    const assetMap = new Map<string, unknown>([['ast_pdf_1', { id: 'ast_pdf_1' }]]);

    vi.spyOn(db.boardAttachments, 'get').mockImplementation(
      ((key: string) => Promise.resolve(attMap.get(key))) as never
    );
    vi.spyOn(db.boardAttachments, 'put').mockImplementation(((val: { boardId: string }) => {
      attMap.set(val.boardId, val as unknown as Record<string, unknown>);
      return Promise.resolve(val.boardId);
    }) as never);
    vi.spyOn(db.boardAttachments, 'delete').mockImplementation(((key: string) => {
      attMap.delete(key);
      return Promise.resolve();
    }) as never);
    vi.spyOn(db.boardAttachments, 'toArray').mockImplementation((() =>
      Promise.resolve(Array.from(attMap.values()))) as never
    );
    const boardsList: unknown[] = [];
    vi.spyOn(db.boards, 'toArray').mockImplementation((() =>
      Promise.resolve(boardsList)) as never
    );
    vi.spyOn(db.assets, 'delete').mockImplementation(((id: string) => {
      assetMap.delete(id);
      return Promise.resolve();
    }) as never);

    await saveBoardPdfAttachment('brd_1', {
      pdfAssetId: 'ast_pdf_1',
      pdfFileName: 'De_thi_HK1.pdf',
      pdfPage: 3,
      pdfZoom: 1.3,
    });
    await saveBoardExamTexAttachment('brd_1', {
      rawTex: '\\begin{ex}Cho ham so $y=x^2$.\\end{ex}',
      fileName: 'de_toan.tex',
      showSourceInput: false,
      frameStyle: 'header-bar',
      accentColor: '#650f12',
      showAnswer: false,
      showSolution: false,
      fullWidth: false,
      prettyPrint: true,
      fontSize: 17,
      fontFamily: 'sans',
      activeSectionFilter: 'all',
      insertedIds: { q1: true },
      tikzCacheByQuestion: {},
    });

    // Both PDF and .tex exam coexist for brd_1 and survive reloads
    const loaded = await getBoardAttachment('brd_1');
    expect(loaded?.pdfAssetId).toBe('ast_pdf_1');
    expect(loaded?.pdfFileName).toBe('De_thi_HK1.pdf');
    expect(loaded?.pdfPage).toBe(3);
    expect(loaded?.examTex?.rawTex).toContain('\\begin{ex}');

    // Deleting PDF preserves Exam .tex, and deletes the unused PDF asset blob
    await clearBoardPdfAttachment('brd_1');
    const afterPdfDelete = await getBoardAttachment('brd_1');
    expect(afterPdfDelete?.pdfAssetId).toBeNull();
    expect(afterPdfDelete?.examTex?.fileName).toBe('de_toan.tex');
    expect(assetMap.has('ast_pdf_1')).toBe(false);

    // Deleting Exam .tex removes the empty attachment record cleanly
    await saveBoardExamTexAttachment('brd_1', null);
    expect(await getBoardAttachment('brd_1')).toBeNull();

    vi.restoreAllMocks();
  });
});
