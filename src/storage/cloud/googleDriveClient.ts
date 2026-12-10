import type { BoardRecord, FolderRecord } from '../../types/storage';

export const DRIVE_BACKUP_FOLDER_NAME = 'ChalkFlow Backup';
export const DRIVE_PROJECTS_INDEX_NAME = 'chalkflow-projects.json';
const CLIENT_ID_STORAGE_KEY = 'chalkflow.gdrive.clientId.v1';
const SESSION_STORAGE_KEY = 'chalkflow.gdrive.session.v1';
const FILE_MAP_STORAGE_KEY = 'chalkflow.gdrive.fileMap.v1';

export const GOOGLE_DRIVE_SCOPES =
  'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email';

export interface GoogleDriveSession {
  accessToken: string;
  expiresAt: number;
  email: string;
  folderId?: string;
  folderName?: string;
}

export interface DriveFolderEntry {
  id: string;
  name: string;
}

export interface DriveBackupEntry {
  fileId: string;
  name: string;
  boardId: string;
  title: string;
  updatedAt: number;
  modifiedTime: string;
  size: number;
}

interface GisTokenClient {
  requestAccessToken: (opts?: { prompt?: '' | 'consent' | 'select_account' }) => void;
}

interface GisWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (cfg: {
          client_id: string;
          scope: string;
          callback: (resp: {
            access_token?: string;
            expires_in?: number;
            error?: string;
            error_description?: string;
          }) => void;
          error_callback?: (err: { type?: string; message?: string }) => void;
        }) => GisTokenClient;
        revoke?: (token: string, done?: () => void) => void;
      };
    };
  };
}

export function sanitizeDriveFileSegment(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'So_ChalkFlow').slice(0, 64);
}

export function buildDriveBoardFilename(title: string, boardId: string): string {
  const shortId = boardId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-8) || 'board';
  return `${sanitizeDriveFileSegment(title)} [${shortId}].mathboard`;
}

export function extractBoardTitleFromFilename(name: string): string {
  return name.replace(/\s*\[[a-zA-Z0-9_-]+\]\.mathboard$/i, '').replace(/\.mathboard$/i, '').trim() || name;
}

export function getEnvGoogleClientId(): string {
  const envVal = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_GOOGLE_CLIENT_ID;
  return (envVal ?? '').trim();
}

export function getStoredGoogleClientId(): string {
  const envId = getEnvGoogleClientId();
  if (envId) return envId;
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(CLIENT_ID_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveGoogleClientId(clientId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export function loadDriveSession(): GoogleDriveSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GoogleDriveSession>;
    if (!parsed.accessToken || !parsed.expiresAt) return null;
    return {
      accessToken: parsed.accessToken,
      expiresAt: parsed.expiresAt,
      email: parsed.email ?? '',
      folderId: parsed.folderId,
      folderName: parsed.folderName,
    };
  } catch {
    return null;
  }
}

export function saveDriveSession(session: GoogleDriveSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore
  }
}

export function loadDriveFileMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FILE_MAP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveDriveFileMap(map: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FILE_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

let gisScriptPromise: Promise<void> | null = null;

export function ensureGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Không có môi trường trình duyệt'));
  }
  const win = window as unknown as GisWindow;
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Không tải được Google Identity Services')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Không tải được Google Identity Services (kiểm tra kết nối mạng)'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

async function fetchGoogleAccountEmail(token: string): Promise<string> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return '';
    const data = (await res.json()) as { email?: string };
    return data.email ?? '';
  } catch {
    return '';
  }
}

export async function requestDriveToken(
  clientId: string,
  promptMode: '' | 'consent' | 'select_account' = 'select_account'
): Promise<GoogleDriveSession> {
  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('Vui lòng nhập Google OAuth Client ID trước khi kết nối.');
  }

  await ensureGoogleIdentityScript();
  const win = window as unknown as GisWindow;
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services chưa sẵn sàng');
  }

  const tokenResult = await new Promise<{ accessToken: string; expiresIn: number }>(
    (resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: cleanId,
        scope: GOOGLE_DRIVE_SCOPES,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(
              new Error(
                resp.error_description || resp.error || 'Người dùng đã hủy cấp quyền Google Drive'
              )
            );
            return;
          }
          resolve({
            accessToken: resp.access_token,
            expiresIn: Number(resp.expires_in ?? 3500),
          });
        },
        error_callback: (err) => {
          reject(new Error(err.message || err.type || 'Không mở được cửa sổ đăng nhập Google'));
        },
      });
      client.requestAccessToken({ prompt: promptMode });
    }
  );

  const prev = loadDriveSession();
  const email = (await fetchGoogleAccountEmail(tokenResult.accessToken)) || prev?.email || '';
  const sameAccount = !prev?.email || !email || prev.email.toLowerCase() === email.toLowerCase();
  const session: GoogleDriveSession = {
    accessToken: tokenResult.accessToken,
    expiresAt: Date.now() + Math.max(60, tokenResult.expiresIn - 60) * 1000,
    email,
    folderId: sameAccount ? prev?.folderId : undefined,
    folderName: sameAccount ? prev?.folderName : undefined,
  };
  saveDriveSession(session);
  return session;
}

export async function revokeDriveSession(session: GoogleDriveSession | null): Promise<void> {
  saveDriveSession(null);
  saveDriveFileMap({});
  if (session?.accessToken && typeof window !== 'undefined') {
    const win = window as unknown as GisWindow;
    win.google?.accounts?.oauth2?.revoke?.(session.accessToken);
  }
}

export async function listDriveFolders(
  token: string,
  parentId = 'root'
): Promise<DriveFolderEntry[]> {
  const safeParent = parentId.replace(/'/g, "\\'");
  const q = `'${safeParent}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name)&orderBy=name&pageSize=100`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    throw new Error(`Không tải được danh sách thư mục Drive (${res.status})`);
  }
  const json = (await res.json()) as { files?: { id: string; name: string }[] };
  return (json.files ?? []).map((f) => ({ id: f.id, name: f.name }));
}

export async function createDriveFolder(
  token: string,
  name: string,
  parentId = 'root'
): Promise<DriveFolderEntry> {
  const cleanName = name.trim() || DRIVE_BACKUP_FOLDER_NAME;
  const body: Record<string, unknown> = {
    name: cleanName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId && parentId !== 'root') {
    body.parents = [parentId];
  }
  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Không tạo được thư mục trên Google Drive (${res.status})`);
  }
  return (await res.json()) as DriveFolderEntry;
}

export async function ensureDriveBackupFolder(token: string, cachedFolderId?: string): Promise<string> {
  if (cachedFolderId) {
    const check = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        cachedFolderId
      )}?fields=id,trashed`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (check.ok) {
      const meta = (await check.json()) as { id?: string; trashed?: boolean };
      if (meta.id && !meta.trashed) return meta.id;
    }
  }

  const q = `name='${DRIVE_BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name)&pageSize=5`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!searchRes.ok) {
    throw new Error(`Lỗi truy cập Google Drive (${searchRes.status})`);
  }
  const searchJson = (await searchRes.json()) as { files?: { id: string }[] };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Không tạo được thư mục trên Google Drive (${createRes.status})`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function multipartUploadDriveFile(
  token: string,
  metadata: Record<string, unknown>,
  blob: Blob,
  mimeType: string,
  existingFileId?: string
): Promise<string> {
  const boundary = `chalkflow_drv_${Math.random().toString(36).slice(2)}`;
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`,
  ]);

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingFileId
      )}?uploadType=multipart&fields=id`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (res.status === 404 && existingFileId) {
    // File was deleted externally on Drive; recreate it cleanly
    return multipartUploadDriveFile(token, metadata, blob, mimeType, undefined);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upload Drive thất bại (${res.status}): ${errText.slice(0, 120)}`);
  }
  const json = (await res.json()) as { id: string };
  return json.id;
}

export async function findDriveFileForBoard(
  token: string,
  folderId: string,
  boardId: string
): Promise<string | undefined> {
  const q = `'${folderId}' in parents and trashed=false and appProperties has { key='chalkflowBoardId' and value='${boardId}' }`;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return undefined;
  const json = (await res.json()) as { files?: { id: string }[] };
  return json.files?.[0]?.id;
}

export async function uploadBoardToDrive(
  token: string,
  folderId: string,
  board: BoardRecord,
  zipBlob: Blob,
  cachedFileId?: string
): Promise<string> {
  const existingId = cachedFileId ?? (await findDriveFileForBoard(token, folderId, board.id));
  const fileName = buildDriveBoardFilename(board.title, board.id);
  const metadata: Record<string, unknown> = {
    name: fileName,
    appProperties: {
      chalkflowBoardId: board.id,
      chalkflowTitle: board.title.slice(0, 100),
      chalkflowUpdatedAt: String(board.updatedAt),
    },
  };
  if (!existingId) {
    metadata.parents = [folderId];
  }
  return multipartUploadDriveFile(token, metadata, zipBlob, 'application/zip', existingId);
}

export async function uploadFoldersIndexToDrive(
  token: string,
  folderId: string,
  folders: FolderRecord[]
): Promise<void> {
  const q = `'${folderId}' in parents and name='${DRIVE_PROJECTS_INDEX_NAME}' and trashed=false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  let existingId: string | undefined;
  if (searchRes.ok) {
    const json = (await searchRes.json()) as { files?: { id: string }[] };
    existingId = json.files?.[0]?.id;
  }

  const blob = new Blob([JSON.stringify({ version: 1, updatedAt: Date.now(), folders }, null, 2)], {
    type: 'application/json',
  });
  const metadata: Record<string, unknown> = { name: DRIVE_PROJECTS_INDEX_NAME };
  if (!existingId) metadata.parents = [folderId];
  await multipartUploadDriveFile(token, metadata, blob, 'application/json', existingId);
}

export async function trashDriveFile(token: string, fileId: string): Promise<void> {
  await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ trashed: true }),
  });
}

export async function listDriveBackups(
  token: string,
  folderId: string
): Promise<{ backups: DriveBackupEntry[]; projectsFileId?: string }> {
  const q = `'${folderId}' in parents and trashed=false`;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name,size,modifiedTime,appProperties)&pageSize=200&orderBy=modifiedTime desc`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    throw new Error(`Không tải được danh sách sao lưu (${res.status})`);
  }
  const data = (await res.json()) as {
    files?: {
      id: string;
      name: string;
      size?: string;
      modifiedTime?: string;
      appProperties?: Record<string, string>;
    }[];
  };

  let projectsFileId: string | undefined;
  const backups: DriveBackupEntry[] = [];
  for (const f of data.files ?? []) {
    if (f.name === DRIVE_PROJECTS_INDEX_NAME) {
      projectsFileId = f.id;
      continue;
    }
    if (!f.name.endsWith('.mathboard')) continue;
    backups.push({
      fileId: f.id,
      name: f.name,
      boardId: f.appProperties?.chalkflowBoardId ?? '',
      title: f.appProperties?.chalkflowTitle || extractBoardTitleFromFilename(f.name),
      updatedAt: Number(f.appProperties?.chalkflowUpdatedAt ?? 0) || Date.parse(f.modifiedTime ?? ''),
      modifiedTime: f.modifiedTime ?? '',
      size: Number(f.size ?? 0),
    });
  }

  return { backups, projectsFileId };
}

export async function downloadDriveFileBlob(token: string, fileId: string): Promise<Blob> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    throw new Error(`Không tải được tệp sao lưu (${res.status})`);
  }
  return res.blob();
}
