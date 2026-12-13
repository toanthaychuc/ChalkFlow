import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OPEN_BOARD_TABS_STORAGE_KEY,
  loadSavedOpenBoardIds,
  useAppStore,
} from './useAppStore';
import { BACKGROUND_PRESETS } from '../types/scene';

describe('useAppStore openBoards tab state', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useAppStore.getState().setOpenBoards([]);
  });

  it('tracks, renames, removes, and persists open notebook tabs automatically via setBoardMeta', () => {
    const storeMap = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => storeMap.get(k) ?? null,
        setItem: (k: string, v: string) => storeMap.set(k, v),
      },
    });

    const bg = {
      preset: 'whiteboard' as const,
      color: BACKGROUND_PRESETS.whiteboard.color,
      gridType: 'ruled' as const,
      gridSpacing: 32,
      gridOpacity: 0.22,
      showA4Guides: true,
    };

    const st = useAppStore.getState();
    st.setOpenBoards([]);
    st.setBoardMeta({
      boardId: 'board_1',
      boardTitle: 'Giải tích 12',
      spaceMode: 'a4-vertical',
      background: bg,
    });
    st.setBoardMeta({
      boardId: 'board_2',
      boardTitle: 'Hình học 11',
      spaceMode: 'a4-vertical',
      background: bg,
    });

    expect(useAppStore.getState().openBoards).toEqual([
      { id: 'board_1', title: 'Giải tích 12' },
      { id: 'board_2', title: 'Hình học 11' },
    ]);
    expect(loadSavedOpenBoardIds()).toEqual(['board_1', 'board_2']);

    useAppStore.getState().renameBoardTab('board_1', 'Ôn thi THPT');
    expect(useAppStore.getState().openBoards[0]).toEqual({
      id: 'board_1',
      title: 'Ôn thi THPT',
    });

    useAppStore.getState().removeBoardTabs(['board_1']);
    expect(useAppStore.getState().openBoards).toEqual([
      { id: 'board_2', title: 'Hình học 11' },
    ]);
    expect(JSON.parse(storeMap.get(OPEN_BOARD_TABS_STORAGE_KEY) || '[]')).toEqual(['board_2']);
  });
});
