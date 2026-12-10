import type { FolderRecord } from '../../types/storage';
import { useAppStore } from '../../store/useAppStore';
import {
  exportBoardAsMathboardFile,
  importMathboardBlob,
} from '../../tools/exporter/MathboardPackager';
import {
  getBoardById,
  listBoards,
  listFolders,
  subscribeBoardStorageEvents,
} from '../db/boardRepository';
import { db } from '../db/database';
import {
  createDriveFolder,
  downloadDriveFileBlob,
  ensureDriveBackupFolder,
  getStoredGoogleClientId,
  listDriveBackups,
  listDriveFolders,
  loadDriveFileMap,
  loadDriveSession,
  requestDriveToken,
  revokeDriveSession,
  saveDriveFileMap,
  saveDriveSession,
  trashDriveFile,
  uploadBoardToDrive,
  uploadFoldersIndexToDrive,
  type DriveBackupEntry,
  type DriveFolderEntry,
  type GoogleDriveSession,
} from './googleDriveClient';
import {
  clearLocalFolderSync,
  ensureLocalFolderPermission,
  listLocalFolderBackups,
  loadLocalFolderHandle,
  pickLocalDriveFolder,
  removeBoardFromLocalFolder,
  writeBoardToLocalFolder,
  writeFoldersIndexToLocalFolder,
} from './localDriveFolderSync';

const SYNC_MODE_KEY = 'chalkflow.gdrive.mode.v1';
const LAST_SYNC_AT_KEY = 'chalkflow.gdrive.lastSyncAt.v1';
const SYNCED_BOARD_VERSIONS_KEY = 'chalkflow.gdrive.syncedVersions.v1';

export type SyncBackendMode = 'none' | 'google-api' | 'local-folder';

const pendingUpserts = new Set<string>();
const pendingDeletes = new Set<string>();
let foldersDirty = false;
let debounceTimer: number | null = null;
let flushing = false;
let initialized = false;
let unsubscribeRepo: (() => void) | null = null;

function getSavedSyncMode(): SyncBackendMode {
  if (typeof window === 'undefined') return 'none';
  try {
    const raw = window.localStorage.getItem(SYNC_MODE_KEY);
    if (raw === 'google-api' || raw === 'local-folder') return raw;
  } catch {
    // Ignore
  }
  return 'none';
}

function setSavedSyncMode(mode: SyncBackendMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYNC_MODE_KEY, mode);
  } catch {
    // Ignore
  }
}

export function loadSyncedBoardVersions(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SYNCED_BOARD_VERSIONS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveSyncedBoardVersions(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYNCED_BOARD_VERSIONS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

function getLastSyncAt(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = Number(window.localStorage.getItem(LAST_SYNC_AT_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  } catch {
    return null;
  }
}

function setLastSyncAt(ts: number | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (ts) window.localStorage.setItem(LAST_SYNC_AT_KEY, String(ts));
    else window.localStorage.removeItem(LAST_SYNC_AT_KEY);
  } catch {
    // Ignore
  }
}

function updateStoreSyncState(
  patch: Partial<{
    driveSyncMode: SyncBackendMode;
    driveSyncStatus: 'disconnected' | 'syncing' | 'synced' | 'error' | 'needs-auth';
    driveAccountLabel: string | null;
    driveLastSyncAt: number | null;
    drivePendingCount: number;
    driveLastError: string | null;
  }>
): void {
  useAppStore.getState().setDriveSyncState(patch);
}

function formatGoogleAccountLabel(session: GoogleDriveSession | null): string {
  if (!session) return 'Google Drive';
  if (session.email && session.folderName) return `${session.email} · ${session.folderName}`;
  return session.email || session.folderName || 'Google Drive';
}

async function resolveActiveGoogleSession(
  allowSilentRefresh = true,
  ensureFolder = true
): Promise<GoogleDriveSession | null> {
  let session = loadDriveSession();
  if (!session) return null;

  if (Date.now() < session.expiresAt - 30_000) {
    if (ensureFolder && !session.folderId) {
      const folderId = await ensureDriveBackupFolder(session.accessToken);
      session = { ...session, folderId, folderName: session.folderName || 'ChalkFlow Backup' };
      saveDriveSession(session);
    }
    return session;
  }

  if (!allowSilentRefresh) return null;
  const clientId = getStoredGoogleClientId();
  if (!clientId) return null;

  try {
    const refreshed = await requestDriveToken(clientId, '');
    if (ensureFolder) {
      const folderId = await ensureDriveBackupFolder(refreshed.accessToken, refreshed.folderId);
      const updated = {
        ...refreshed,
        folderId,
        folderName: refreshed.folderName || 'ChalkFlow Backup',
      };
      saveDriveSession(updated);
      return updated;
    }
    return refreshed;
  } catch {
    return null;
  }
}

function scheduleFlush(delayMs = 2000): void {
  const mode = getSavedSyncMode();
  if (mode === 'none') return;

  updateStoreSyncState({
    drivePendingCount: pendingUpserts.size + pendingDeletes.size + (foldersDirty ? 1 : 0),
  });

  if (typeof window === 'undefined') return;
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void flushDriveSyncQueue();
  }, delayMs);
}

export function initDriveAutoSync(): () => void {
  if (initialized) {
    return () => {};
  }
  initialized = true;

  const mode = getSavedSyncMode();
  if (mode === 'google-api') {
    const session = loadDriveSession();
    const expired = !session || Date.now() >= session.expiresAt - 30_000;
    updateStoreSyncState({
      driveSyncMode: 'google-api',
      driveSyncStatus: expired ? 'needs-auth' : 'synced',
      driveAccountLabel: formatGoogleAccountLabel(session),
      driveLastSyncAt: getLastSyncAt(),
      driveLastError: null,
    });
  } else if (mode === 'local-folder') {
    void loadLocalFolderHandle().then(async (handle) => {
      if (!handle) {
        setSavedSyncMode('none');
        updateStoreSyncState({ driveSyncMode: 'none', driveSyncStatus: 'disconnected' });
        return;
      }
      const ok = await ensureLocalFolderPermission(handle, false);
      updateStoreSyncState({
        driveSyncMode: 'local-folder',
        driveSyncStatus: ok ? 'synced' : 'needs-auth',
        driveAccountLabel: handle.name,
        driveLastSyncAt: getLastSyncAt(),
        driveLastError: null,
      });
      if (ok) {
        void syncUnsyncedBoardsQuietly();
      }
    });
  }

  unsubscribeRepo = subscribeBoardStorageEvents((event) => {
    const activeMode = getSavedSyncMode();
    if (activeMode === 'none') return;

    if (event.type === 'upsert') {
      pendingDeletes.delete(event.boardId);
      pendingUpserts.add(event.boardId);
      scheduleFlush(2200);
    } else if (event.type === 'delete') {
      for (const id of event.boardIds) {
        pendingUpserts.delete(id);
        pendingDeletes.add(id);
      }
      scheduleFlush(1000);
    } else if (event.type === 'folders') {
      foldersDirty = true;
      scheduleFlush(1200);
    }
  });

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden' && (pendingUpserts.size > 0 || pendingDeletes.size > 0)) {
      void flushDriveSyncQueue();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  // Sweep any locally modified boards from previous offline session
  if (mode === 'google-api') {
    void syncUnsyncedBoardsQuietly();
  }

  return () => {
    initialized = false;
    unsubscribeRepo?.();
    unsubscribeRepo = null;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

async function syncUnsyncedBoardsQuietly(): Promise<void> {
  if (getSavedSyncMode() === 'none') return;
  const boards = await listBoards();
  const synced = loadSyncedBoardVersions();
  let queuedAny = false;
  for (const b of boards) {
    if ((synced[b.id] ?? 0) < b.updatedAt) {
      pendingUpserts.add(b.id);
      queuedAny = true;
    }
  }
  if (queuedAny) {
    scheduleFlush(800);
  }
}

export async function flushDriveSyncQueue(): Promise<void> {
  if (flushing) return;
  const mode = getSavedSyncMode();
  if (mode === 'none') return;
  if (pendingUpserts.size === 0 && pendingDeletes.size === 0 && !foldersDirty) return;

  flushing = true;
  updateStoreSyncState({ driveSyncStatus: 'syncing', driveLastError: null });

  try {
    if (mode === 'google-api') {
      const session = await resolveActiveGoogleSession(true);
      if (!session || !session.folderId) {
        updateStoreSyncState({
          driveSyncStatus: 'needs-auth',
          driveLastError: 'Phiên Google Drive đã hết hạn — bấm để kết nối lại.',
        });
        return;
      }

      const fileMap = loadDriveFileMap();
      const syncedVersions = loadSyncedBoardVersions();

      while (pendingUpserts.size > 0 || pendingDeletes.size > 0 || foldersDirty) {
        const upserts = Array.from(pendingUpserts);
        pendingUpserts.clear();
        const deletes = Array.from(pendingDeletes);
        pendingDeletes.clear();
        const doFolders = foldersDirty;
        foldersDirty = false;

        for (const boardId of upserts) {
          const board = await getBoardById(boardId);
          if (!board) continue;
          const zipBlob = await exportBoardAsMathboardFile(board);
          const driveFileId = await uploadBoardToDrive(
            session.accessToken,
            session.folderId,
            board,
            zipBlob,
            fileMap[boardId]
          );
          fileMap[boardId] = driveFileId;
          syncedVersions[boardId] = board.updatedAt;
          saveDriveFileMap(fileMap);
          saveSyncedBoardVersions(syncedVersions);
        }

        for (const delId of deletes) {
          const driveFileId = fileMap[delId];
          if (driveFileId) {
            await trashDriveFile(session.accessToken, driveFileId);
            delete fileMap[delId];
            delete syncedVersions[delId];
            saveDriveFileMap(fileMap);
            saveSyncedBoardVersions(syncedVersions);
          }
        }

        if (doFolders) {
          const folders = await listFolders();
          await uploadFoldersIndexToDrive(session.accessToken, session.folderId, folders);
        }
      }
    } else if (mode === 'local-folder') {
      const handle = await loadLocalFolderHandle();
      if (!handle) {
        setSavedSyncMode('none');
        updateStoreSyncState({ driveSyncMode: 'none', driveSyncStatus: 'disconnected' });
        return;
      }
      const permitted = await ensureLocalFolderPermission(handle, false);
      if (!permitted) {
        updateStoreSyncState({
          driveSyncStatus: 'needs-auth',
          driveLastError: 'Cần bấm cho phép lại quyền ghi vào thư mục đồng bộ.',
        });
        return;
      }

      const syncedVersions = loadSyncedBoardVersions();
      while (pendingUpserts.size > 0 || pendingDeletes.size > 0 || foldersDirty) {
        const upserts = Array.from(pendingUpserts);
        pendingUpserts.clear();
        const deletes = Array.from(pendingDeletes);
        pendingDeletes.clear();
        const doFolders = foldersDirty;
        foldersDirty = false;

        for (const boardId of upserts) {
          const board = await getBoardById(boardId);
          if (!board) continue;
          const zipBlob = await exportBoardAsMathboardFile(board);
          await writeBoardToLocalFolder(handle, board, zipBlob);
          syncedVersions[boardId] = board.updatedAt;
          saveSyncedBoardVersions(syncedVersions);
        }

        for (const delId of deletes) {
          await removeBoardFromLocalFolder(handle, delId);
          delete syncedVersions[delId];
          saveSyncedBoardVersions(syncedVersions);
        }

        if (doFolders) {
          const folders = await listFolders();
          await writeFoldersIndexToLocalFolder(handle, folders);
        }
      }
    }

    const now = Date.now();
    setLastSyncAt(now);
    updateStoreSyncState({
      driveSyncStatus: 'synced',
      driveLastSyncAt: now,
      drivePendingCount: 0,
      driveLastError: null,
    });
  } catch (err) {
    updateStoreSyncState({
      driveSyncStatus: 'error',
      driveLastError: err instanceof Error ? err.message : 'Lỗi đồng bộ Google Drive',
    });
  } finally {
    flushing = false;
  }
}

export async function signInWithGmail(clientId?: string): Promise<GoogleDriveSession> {
  const prev = loadDriveSession();
  const activeClientId = (clientId || getStoredGoogleClientId()).trim();
  const session = await requestDriveToken(activeClientId, 'select_account');
  const switchedAccount =
    prev?.email && session.email && prev.email.toLowerCase() !== session.email.toLowerCase();
  if (switchedAccount) {
    saveDriveFileMap({});
    saveSyncedBoardVersions({});
    setSavedSyncMode('none');
    updateStoreSyncState({
      driveSyncMode: 'none',
      driveSyncStatus: 'disconnected',
      driveAccountLabel: session.email || null,
      driveLastSyncAt: null,
      driveLastError: null,
    });
  } else if (session.folderId && getSavedSyncMode() === 'google-api') {
    updateStoreSyncState({
      driveSyncMode: 'google-api',
      driveAccountLabel: formatGoogleAccountLabel(session),
      driveLastError: null,
    });
    void syncAllBoardsNow();
  }
  return session;
}

export async function browseGmailDriveFolders(parentId = 'root'): Promise<DriveFolderEntry[]> {
  const session = await resolveActiveGoogleSession(true, false);
  if (!session) {
    throw new Error('Phiên Gmail đã hết hạn — vui lòng đăng nhập lại');
  }
  return listDriveFolders(session.accessToken, parentId);
}

export async function createGmailDriveFolder(
  name: string,
  parentId = 'root'
): Promise<DriveFolderEntry> {
  const session = await resolveActiveGoogleSession(true, false);
  if (!session) {
    throw new Error('Phiên Gmail đã hết hạn — vui lòng đăng nhập lại');
  }
  return createDriveFolder(session.accessToken, name, parentId);
}

export async function selectGmailBackupFolder(
  folderId: string,
  folderName: string
): Promise<void> {
  const session = await resolveActiveGoogleSession(true, false);
  if (!session) {
    throw new Error('Vui lòng đăng nhập Gmail trước khi chọn thư mục');
  }
  updateStoreSyncState({ driveSyncStatus: 'syncing', driveLastError: null });
  try {
    if (session.folderId !== folderId) {
      saveDriveFileMap({});
      saveSyncedBoardVersions({});
    }
    const fullSession: GoogleDriveSession = {
      ...session,
      folderId,
      folderName,
    };
    saveDriveSession(fullSession);
    setSavedSyncMode('google-api');
    updateStoreSyncState({
      driveSyncMode: 'google-api',
      driveAccountLabel: formatGoogleAccountLabel(fullSession),
      driveLastError: null,
    });
    await syncAllBoardsNow();
  } catch (err) {
    updateStoreSyncState({
      driveSyncStatus: getSavedSyncMode() === 'google-api' ? 'needs-auth' : 'disconnected',
      driveLastError: err instanceof Error ? err.message : 'Không kết nối được thư mục Drive',
    });
    throw err;
  }
}

export async function connectAndBackupGoogleDrive(clientId: string): Promise<void> {
  updateStoreSyncState({ driveSyncStatus: 'syncing', driveLastError: null });
  try {
    const session = await requestDriveToken(clientId, 'select_account');
    const folderId = await ensureDriveBackupFolder(session.accessToken, session.folderId);
    const fullSession = {
      ...session,
      folderId,
      folderName: session.folderName || 'ChalkFlow Backup',
    };
    saveDriveSession(fullSession);
    setSavedSyncMode('google-api');
    updateStoreSyncState({
      driveSyncMode: 'google-api',
      driveAccountLabel: formatGoogleAccountLabel(fullSession),
      driveLastError: null,
    });
    await syncAllBoardsNow();
  } catch (err) {
    updateStoreSyncState({
      driveSyncStatus: getSavedSyncMode() === 'google-api' ? 'needs-auth' : 'disconnected',
      driveLastError: err instanceof Error ? err.message : 'Không kết nối được Google Drive',
    });
    throw err;
  }
}

export async function connectAndBackupLocalDriveFolder(): Promise<void> {
  updateStoreSyncState({ driveSyncStatus: 'syncing', driveLastError: null });
  try {
    const existing = await loadLocalFolderHandle();
    const handle =
      existing && (await ensureLocalFolderPermission(existing, true))
        ? existing
        : await pickLocalDriveFolder();
    const granted = await ensureLocalFolderPermission(handle, true);
    if (!granted) {
      throw new Error('Chưa được cấp quyền ghi vào thư mục đã chọn');
    }
    setSavedSyncMode('local-folder');
    updateStoreSyncState({
      driveSyncMode: 'local-folder',
      driveAccountLabel: handle.name,
      driveLastError: null,
    });
    await syncAllBoardsNow();
  } catch (err) {
    updateStoreSyncState({
      driveSyncStatus: getSavedSyncMode() === 'local-folder' ? 'needs-auth' : 'disconnected',
      driveLastError: err instanceof Error ? err.message : 'Không kết nối được thư mục',
    });
    throw err;
  }
}

export async function disconnectDriveBackup(): Promise<void> {
  if (debounceTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  pendingUpserts.clear();
  pendingDeletes.clear();
  foldersDirty = false;

  const mode = getSavedSyncMode();
  if (mode === 'google-api') {
    await revokeDriveSession(loadDriveSession());
  } else if (mode === 'local-folder') {
    await clearLocalFolderSync();
  }
  setSavedSyncMode('none');
  setLastSyncAt(null);
  saveSyncedBoardVersions({});
  updateStoreSyncState({
    driveSyncMode: 'none',
    driveSyncStatus: 'disconnected',
    driveAccountLabel: null,
    driveLastSyncAt: null,
    drivePendingCount: 0,
    driveLastError: null,
  });
}

export async function syncAllBoardsNow(): Promise<number> {
  const boards = await listBoards();
  for (const b of boards) {
    pendingUpserts.add(b.id);
  }
  foldersDirty = true;
  await flushDriveSyncQueue();
  return boards.length;
}

export async function fetchDriveBackupList(): Promise<{
  backups: DriveBackupEntry[];
  projectsFileId?: string;
}> {
  const session = await resolveActiveGoogleSession(true);
  if (!session || !session.folderId) {
    throw new Error('Vui lòng kết nối lại Google Drive để xem danh sách sao lưu');
  }
  return listDriveBackups(session.accessToken, session.folderId);
}

export async function restoreDriveBackupEntry(
  entry: DriveBackupEntry,
  projectsFileId?: string
): Promise<void> {
  const session = await resolveActiveGoogleSession(true);
  if (!session) throw new Error('Phiên Google Drive đã hết hạn');

  if (projectsFileId) {
    try {
      const idxBlob = await downloadDriveFileBlob(session.accessToken, projectsFileId);
      const parsed = JSON.parse(await idxBlob.text()) as { folders?: FolderRecord[] };
      if (parsed.folders && parsed.folders.length > 0) {
        await db.folders.bulkPut(parsed.folders);
      }
    } catch {
      // Ignore folder index restore failure
    }
  }

  const zipBlob = await downloadDriveFileBlob(session.accessToken, entry.fileId);
  const restored = await importMathboardBlob(zipBlob, '', { preserveId: true });
  const fileMap = loadDriveFileMap();
  fileMap[restored.id] = entry.fileId;
  saveDriveFileMap(fileMap);
  const synced = loadSyncedBoardVersions();
  synced[restored.id] = restored.updatedAt;
  saveSyncedBoardVersions(synced);
}

export async function restoreFromLocalFolder(): Promise<number> {
  const handle = await loadLocalFolderHandle();
  if (!handle) throw new Error('Chưa chọn thư mục đồng bộ');
  const ok = await ensureLocalFolderPermission(handle, true);
  if (!ok) throw new Error('Chưa có quyền đọc thư mục');
  const files = await listLocalFolderBackups(handle);
  let count = 0;
  for (const f of files) {
    await importMathboardBlob(f.file, '', { preserveId: true });
    count += 1;
  }
  return count;
}
