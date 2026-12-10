import type { BoardRecord, FolderRecord } from '../../types/storage';
import { buildDriveBoardFilename, DRIVE_PROJECTS_INDEX_NAME } from './googleDriveClient';

const HANDLE_DB_NAME = 'ChalkFlowCloudHandles';
const HANDLE_STORE_NAME = 'handles';
const DIR_HANDLE_KEY = 'local-drive-folder';
const LOCAL_FILE_MAP_KEY = 'chalkflow.localfolder.fileMap.v1';

interface FsWritable {
  write: (data: Blob | string) => Promise<void>;
  close: () => Promise<void>;
}

interface FsFileHandleLike {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<FsWritable>;
}

export interface DirectoryHandleLike {
  kind: 'directory';
  name: string;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<FsFileHandleLike>;
  removeEntry: (name: string) => Promise<void>;
  values?: () => AsyncIterable<FsFileHandleLike | DirectoryHandleLike>;
  queryPermission?: (desc: { mode: 'readwrite' | 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc: { mode: 'readwrite' | 'read' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

export function isLocalFolderPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(HANDLE_STORE_NAME)) {
        req.result.createObjectStore(HANDLE_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalFolderHandle(handle: DirectoryHandleLike | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openHandleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(HANDLE_STORE_NAME);
    if (handle) {
      store.put(handle, DIR_HANDLE_KEY);
    } else {
      store.delete(DIR_HANDLE_KEY);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadLocalFolderHandle(): Promise<DirectoryHandleLike | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openHandleDb();
  const res = await new Promise<DirectoryHandleLike | null>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
    const req = tx.objectStore(HANDLE_STORE_NAME).get(DIR_HANDLE_KEY);
    req.onsuccess = () => resolve((req.result as DirectoryHandleLike | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return res;
}

export async function pickLocalDriveFolder(): Promise<DirectoryHandleLike> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'readwrite' }) => Promise<DirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  if (!picker) {
    throw new Error('Trình duyệt này chưa hỗ trợ chọn thư mục đồng bộ tự động');
  }
  const handle = await picker({ mode: 'readwrite' });
  await saveLocalFolderHandle(handle);
  return handle;
}

export async function ensureLocalFolderPermission(
  handle: DirectoryHandleLike,
  interactive: boolean
): Promise<boolean> {
  const current = handle.queryPermission
    ? await handle.queryPermission({ mode: 'readwrite' })
    : 'granted';
  if (current === 'granted') return true;
  if (!interactive || !handle.requestPermission) return false;
  const requested = await handle.requestPermission({ mode: 'readwrite' });
  return requested === 'granted';
}

function loadLocalFileMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_FILE_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveLocalFileMap(map: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_FILE_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export async function writeBoardToLocalFolder(
  handle: DirectoryHandleLike,
  board: BoardRecord,
  zipBlob: Blob
): Promise<void> {
  const fileName = buildDriveBoardFilename(board.title, board.id);
  const map = loadLocalFileMap();
  const prevName = map[board.id];
  if (prevName && prevName !== fileName) {
    try {
      await handle.removeEntry(prevName);
    } catch {
      // Ignore if old file already removed
    }
  }
  const fileHandle = await handle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(zipBlob);
  await writable.close();
  map[board.id] = fileName;
  saveLocalFileMap(map);
}

export async function removeBoardFromLocalFolder(
  handle: DirectoryHandleLike,
  boardId: string
): Promise<void> {
  const map = loadLocalFileMap();
  const fileName = map[boardId];
  if (fileName) {
    try {
      await handle.removeEntry(fileName);
    } catch {
      // Ignore missing entry
    }
    delete map[boardId];
    saveLocalFileMap(map);
  }
}

export async function writeFoldersIndexToLocalFolder(
  handle: DirectoryHandleLike,
  folders: FolderRecord[]
): Promise<void> {
  const fileHandle = await handle.getFileHandle(DRIVE_PROJECTS_INDEX_NAME, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify({ version: 1, updatedAt: Date.now(), folders }, null, 2));
  await writable.close();
}

export async function clearLocalFolderSync(): Promise<void> {
  await saveLocalFolderHandle(null);
  saveLocalFileMap({});
}

export async function listLocalFolderBackups(
  handle: DirectoryHandleLike
): Promise<{ name: string; file: File }[]> {
  if (!handle.values) return [];
  const results: { name: string; file: File }[] = [];
  for await (const entry of handle.values()) {
    if (entry.kind === 'file' && entry.name.endsWith('.mathboard')) {
      results.push({ name: entry.name, file: await entry.getFile() });
    }
  }
  return results;
}
