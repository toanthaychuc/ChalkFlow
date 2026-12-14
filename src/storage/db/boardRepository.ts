import {
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BoardElement,
  type BoardSpaceMode,
} from '../../types/scene';
import type {
  AppSettingsRecord,
  AssetRecord,
  BoardAttachmentRecord,
  BoardRecord,
  FolderRecord,
  PersistedExamTexState,
  SheetRecord,
} from '../../types/storage';
import {
  DEFAULT_HIGHLIGHTER_SLOTS,
  DEFAULT_PEN_SLOTS,
  DEFAULT_SHORTCUTS,
} from '../../types/tools';
import { generateId } from '../../core/utils/bbox';
import { db } from './database';

export type BoardStorageEvent =
  | { type: 'upsert'; boardId: string }
  | { type: 'delete'; boardIds: string[] }
  | { type: 'folders' };

const storageListeners = new Set<(event: BoardStorageEvent) => void>();

export function subscribeBoardStorageEvents(
  listener: (event: BoardStorageEvent) => void
): () => void {
  storageListeners.add(listener);
  return () => {
    storageListeners.delete(listener);
  };
}

function emitStorageEvent(event: BoardStorageEvent): void {
  for (const fn of storageListeners) {
    try {
      fn(event);
    } catch {
      // Never allow sync listeners to interrupt local IndexedDB persistence
    }
  }
}

function isAppleTouchPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1)
  );
}

export function createDefaultSettings(): AppSettingsRecord {
  return {
    id: 'default',
    activeTool: 'pen',
    penStyle: 'standard',
    fountainContrast: 1.0,
    penCursorStyle: 'crosshair',
    dashedMode: false,
    eraserMode: 'stroke',
    selectMode: 'rect',
    inkToShapeEnabled: true,
    laserColor: '#f43f5e',
    laserMode: 'keep',
    textFontSize: 22,
    textFontFamily: 'sans',
    textAlign: 'left',
    textColor: null,
    textFrameStyle: 'none',
    textFrameAccent: '#650f12',
    activeBasicShape: 'line-solid',
    regularPolygonSides: 5,
    setSquareVariant: '45',
    palmRejection: true,
    multiPenMode: !isAppleTouchPlatform(),
    stylusBarrelAction: 'eraser',
    scribbleEraseEnabled: true,
    pressureEnabled: true,
    pressureSensitivity: 0.8,
    stabilizerLevel: 15,
    targetFps: 120,
    highlighterStraighten: true,
    highlighterSize: 24,
    highlighterOpacity: 0.55,
    highlighterColor: '#fde047',
    highlighterColors: DEFAULT_HIGHLIGHTER_SLOTS,
    eraserRadius: 16,
    penSlots: DEFAULT_PEN_SLOTS,
    activeSlotId: 1,
    quickPenSizes: [2, 3.5, 6],
    activeQuickSizeIndex: 1,
    shortcuts: DEFAULT_SHORTCUTS,
    toolbarDock: 'top',
    toolbarVersion: 3,
    autoSmartInvertOnDark: true,
    openLibraryOnLaunch: true,
    activeBoardId: null,
  };
}

export function formatDefaultBoardTitle(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `Sổ ${y}-${m}-${d} ${hh}.${mm}`;
}

export function formatVietnameseShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} thg ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

export function createSheetRecord(
  name: string,
  spaceMode: BoardSpaceMode = 'a4-vertical',
  background?: BackgroundConfig
): SheetRecord {
  const preset = BACKGROUND_PRESETS.blackboard;
  return {
    id: generateId('sht'),
    name,
    spaceMode,
    background: background
      ? { ...background }
      : {
          preset: 'blackboard',
          color: preset.color,
          gridType: 'dot',
          gridSpacing: 32,
          gridOpacity: 0.18,
          showA4Guides: true,
        },
    camera: { x: -120, y: -32, zoom: 1 },
    elements: [],
  };
}

export function normalizeBoardSheets(board: BoardRecord): {
  sheets: SheetRecord[];
  activeSheetId: string;
  activeSheet: SheetRecord;
} {
  if (board.sheets && board.sheets.length > 0) {
    const active =
      board.sheets.find((s) => s.id === board.activeSheetId) ?? board.sheets[0];
    return {
      sheets: board.sheets,
      activeSheetId: active.id,
      activeSheet: active,
    };
  }
  const sheet1: SheetRecord = {
    id: generateId('sht'),
    name: 'Sheet 1',
    spaceMode: board.spaceMode,
    background: board.background,
    camera: board.camera,
    elements: board.elements,
  };
  return {
    sheets: [sheet1],
    activeSheetId: sheet1.id,
    activeSheet: sheet1,
  };
}

export function createNewBoardRecord(
  folderId: string,
  title = formatDefaultBoardTitle(),
  options?: {
    spaceMode?: BoardSpaceMode;
    background?: BackgroundConfig;
  }
): BoardRecord {
  const now = Date.now();
  const sheet1 = createSheetRecord(
    'Sheet 1',
    options?.spaceMode ?? 'a4-vertical',
    options?.background
  );
  return {
    id: generateId('brd'),
    folderId,
    title,
    spaceMode: sheet1.spaceMode,
    background: sheet1.background,
    camera: sheet1.camera,
    elements: [],
    sheets: [sheet1],
    activeSheetId: sheet1.id,
    createdAt: now,
    updatedAt: now,
  };
}

export async function ensureInitialData(): Promise<{
  settings: AppSettingsRecord;
  folders: FolderRecord[];
  activeBoard: BoardRecord | null;
}> {
  const existingSettings = await db.settings.get('default');
  const isFirstInstall = !existingSettings;
  let settings = existingSettings;
  if (!settings) {
    settings = createDefaultSettings();
    await db.settings.put(settings);
  } else if ((settings.toolbarVersion ?? 1) < 3) {
    settings = {
      ...settings,
      penSlots: DEFAULT_PEN_SLOTS,
      activeSlotId: Math.min(DEFAULT_PEN_SLOTS.length, Math.max(1, settings.activeSlotId || 1)),
      toolbarDock: 'top',
      toolbarVersion: 3,
    };
    await db.settings.put(settings);
  }

  let folders = await db.folders.orderBy('order').toArray();
  if (folders.length === 0 && isFirstInstall) {
    const now = Date.now();
    folders = [
      { id: 'fld_10', name: 'Toán 10', order: 0, createdAt: now },
      { id: 'fld_11', name: 'Toán 11', order: 1, createdAt: now },
      { id: 'fld_12', name: 'Toán 12', order: 2, createdAt: now },
      { id: 'fld_luyenthi', name: 'Luyện thi', order: 3, createdAt: now },
    ];
    await db.folders.bulkPut(folders);
  }

  let activeBoard: BoardRecord | null = null;
  if (settings.activeBoardId) {
    activeBoard = (await db.boards.get(settings.activeBoardId)) ?? null;
  }
  if (!activeBoard) {
    const existingBoards = await db.boards.orderBy('updatedAt').reverse().toArray();
    if (existingBoards.length > 0) {
      activeBoard = existingBoards[0];
    } else if (isFirstInstall) {
      activeBoard = createNewBoardRecord(folders[2]?.id ?? folders[0]?.id ?? '', 'Bài giảng đầu tiên');
      await db.boards.put(activeBoard);
    }
    const nextActiveId = activeBoard?.id ?? null;
    if (settings.activeBoardId !== nextActiveId) {
      settings = { ...settings, activeBoardId: nextActiveId };
      await db.settings.put(settings);
    }
  }

  return { settings, folders, activeBoard };
}

export async function saveBoardState(board: BoardRecord): Promise<void> {
  await db.boards.put({
    ...board,
    updatedAt: Date.now(),
  });
  emitStorageEvent({ type: 'upsert', boardId: board.id });
}

export async function saveSettings(settings: AppSettingsRecord): Promise<void> {
  await db.settings.put(settings);
}

export async function saveSettingsShortcuts(
  shortcuts: AppSettingsRecord['shortcuts']
): Promise<void> {
  const existing = await db.settings.get('default');
  if (existing) {
    await db.settings.update('default', { shortcuts });
  } else {
    await db.settings.put({ ...createDefaultSettings(), shortcuts });
  }
}

export async function saveAssetBlob(
  blob: Blob,
  width: number,
  height: number
): Promise<AssetRecord> {
  const asset: AssetRecord = {
    id: generateId('ast'),
    blob,
    mimeType: blob.type || 'image/png',
    width,
    height,
    createdAt: Date.now(),
  };
  await db.assets.put(asset);
  return asset;
}

export async function loadAssetBlob(assetId: string): Promise<Blob | null> {
  const record = await db.assets.get(assetId);
  return record?.blob ?? null;
}

export async function updateBoardElements(
  boardId: string,
  elements: BoardElement[]
): Promise<void> {
  await db.boards.update(boardId, {
    elements,
    updatedAt: Date.now(),
  });
  emitStorageEvent({ type: 'upsert', boardId });
}

export async function listFolders(): Promise<FolderRecord[]> {
  return db.folders.orderBy('order').toArray();
}

export async function createFolder(name: string): Promise<FolderRecord> {
  const existing = await listFolders();
  const maxOrder = existing.reduce((m, f) => Math.max(m, f.order), -1);
  const folder: FolderRecord = {
    id: generateId('fld'),
    name: name.trim() || 'Thư mục mới',
    order: maxOrder + 1,
    createdAt: Date.now(),
  };
  await db.folders.put(folder);
  emitStorageEvent({ type: 'folders' });
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed) {
    await db.folders.update(id, { name: trimmed });
    emitStorageEvent({ type: 'folders' });
  }
}

export async function deleteFolder(id: string): Promise<void> {
  const boards = await db.boards.where('folderId').equals(id).toArray();
  for (const b of boards) {
    await db.boards.update(b.id, { folderId: '' });
  }
  await db.folders.delete(id);
  emitStorageEvent({ type: 'folders' });
}

export async function listBoards(folderId?: string): Promise<BoardRecord[]> {
  if (folderId === 'unassigned') {
    const all = await db.boards.orderBy('updatedAt').reverse().toArray();
    return all.filter((b) => !b.folderId);
  }
  if (folderId && folderId !== 'all') {
    const list = await db.boards.where('folderId').equals(folderId).toArray();
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return db.boards.orderBy('updatedAt').reverse().toArray();
}

export async function getBoardById(id: string): Promise<BoardRecord | undefined> {
  return db.boards.get(id);
}

export async function renameBoard(id: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (trimmed) {
    await db.boards.update(id, { title: trimmed, updatedAt: Date.now() });
    emitStorageEvent({ type: 'upsert', boardId: id });
  }
}

export async function moveBoardToFolder(id: string, folderId: string): Promise<void> {
  await db.boards.update(id, { folderId, updatedAt: Date.now() });
  emitStorageEvent({ type: 'upsert', boardId: id });
}

export async function duplicateBoard(id: string): Promise<BoardRecord | null> {
  const orig = await db.boards.get(id);
  if (!orig) return null;
  const now = Date.now();
  const copy: BoardRecord = {
    ...orig,
    id: generateId('brd'),
    title: `${orig.title} (Bản sao)`,
    createdAt: now,
    updatedAt: now,
  };
  await db.boards.put(copy);
  emitStorageEvent({ type: 'upsert', boardId: copy.id });
  return copy;
}

export async function deleteBoardById(id: string): Promise<void> {
  await clearBoardPdfAttachment(id).catch(() => {});
  await db.boardAttachments.delete(id).catch(() => {});
  await db.boards.delete(id);
  emitStorageEvent({ type: 'delete', boardIds: [id] });
}

export async function deleteBoardsBulk(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  for (const id of ids) {
    await clearBoardPdfAttachment(id).catch(() => {});
    await db.boardAttachments.delete(id).catch(() => {});
  }
  await db.boards.bulkDelete(ids);
  emitStorageEvent({ type: 'delete', boardIds: ids });
}

export async function getBoardAttachment(boardId: string): Promise<BoardAttachmentRecord | null> {
  const key = boardId || '__global__';
  return (await db.boardAttachments.get(key)) ?? null;
}

async function deleteUnreferencedPdfAsset(assetId: string | null | undefined): Promise<void> {
  if (!assetId) return;
  const remaining = await db.boardAttachments.toArray();
  if (remaining.some((rec) => rec.pdfAssetId === assetId)) {
    return;
  }
  const boards = await db.boards.toArray();
  const usedInBoard = boards.some((b) => {
    const checkList = (els: BoardElement[]) =>
      els.some((el) => el.type === 'image' && el.pdfSource?.pdfAssetId === assetId);
    if (checkList(b.elements)) return true;
    return (b.sheets ?? []).some((s) => checkList(s.elements));
  });
  if (!usedInBoard) {
    await db.assets.delete(assetId).catch(() => {});
  }
}

export async function saveBoardPdfAttachment(
  boardId: string,
  payload: {
    pdfAssetId: string | null;
    pdfFileName: string;
    pdfPage: number;
    pdfZoom: number;
  }
): Promise<void> {
  const key = boardId || '__global__';
  const existing = await db.boardAttachments.get(key);
  const previousAssetId = existing?.pdfAssetId;
  const next: BoardAttachmentRecord = {
    boardId: key,
    pdfAssetId: payload.pdfAssetId,
    pdfFileName: payload.pdfFileName,
    pdfPage: Math.max(1, Math.round(payload.pdfPage)),
    pdfZoom: Math.max(0.6, Math.min(2.6, payload.pdfZoom)),
    examTex: existing?.examTex ?? null,
    updatedAt: Date.now(),
  };
  if (!next.pdfAssetId && !next.examTex) {
    await db.boardAttachments.delete(key);
  } else {
    await db.boardAttachments.put(next);
  }
  if (previousAssetId && previousAssetId !== payload.pdfAssetId) {
    await deleteUnreferencedPdfAsset(previousAssetId);
  }
}

export async function clearBoardPdfAttachment(boardId: string): Promise<void> {
  const key = boardId || '__global__';
  const existing = await db.boardAttachments.get(key);
  if (!existing) return;
  const oldAssetId = existing.pdfAssetId;
  if (existing.examTex) {
    await db.boardAttachments.put({
      ...existing,
      pdfAssetId: null,
      pdfFileName: '',
      pdfPage: 1,
      pdfZoom: 1,
      updatedAt: Date.now(),
    });
  } else {
    await db.boardAttachments.delete(key);
  }
  await deleteUnreferencedPdfAsset(oldAssetId);
}

export async function saveBoardExamTexAttachment(
  boardId: string,
  examTex: PersistedExamTexState | null
): Promise<void> {
  const key = boardId || '__global__';
  const existing = await db.boardAttachments.get(key);
  const next: BoardAttachmentRecord = {
    boardId: key,
    pdfAssetId: existing?.pdfAssetId ?? null,
    pdfFileName: existing?.pdfFileName ?? '',
    pdfPage: existing?.pdfPage ?? 1,
    pdfZoom: existing?.pdfZoom ?? 1,
    examTex,
    updatedAt: Date.now(),
  };
  if (!next.pdfAssetId && !next.examTex) {
    await db.boardAttachments.delete(key);
  } else {
    await db.boardAttachments.put(next);
  }
}

export async function moveBoardsToFolderBulk(ids: string[], folderId: string): Promise<void> {
  if (ids.length === 0) return;
  const now = Date.now();
  await Promise.all(ids.map((id) => db.boards.update(id, { folderId, updatedAt: now })));
  for (const id of ids) {
    emitStorageEvent({ type: 'upsert', boardId: id });
  }
}
