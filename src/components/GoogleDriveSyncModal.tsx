import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudOff,
  Copy,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderSync,
  HardDriveDownload,
  Loader2,
  LogOut,
  RefreshCw,
  Settings2,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  browseGmailDriveFolders,
  connectAndBackupLocalDriveFolder,
  createGmailDriveFolder,
  disconnectDriveBackup,
  fetchDriveBackupList,
  restoreDriveBackupEntry,
  restoreFromLocalFolder,
  selectGmailBackupFolder,
  signInWithGmail,
  syncAllBoardsNow,
} from '../storage/cloud/driveAutoSync';
import {
  getEnvGoogleClientId,
  getStoredGoogleClientId,
  loadDriveSession,
  saveGoogleClientId,
  type DriveBackupEntry,
  type DriveFolderEntry,
  type GoogleDriveSession,
} from '../storage/cloud/googleDriveClient';
import { isLocalFolderPickerSupported } from '../storage/cloud/localDriveFolderSync';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from './AnimatedSlidePopover';

interface GoogleDriveSyncModalProps {
  open: boolean;
  onClose: () => void;
  onRestored?: () => void;
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return 'Chưa có';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} · ${d.getDate()}/${
    d.getMonth() + 1
  }`;
}

const GoogleLogoIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.18-2.08H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.3-2.56c-.9.6-2.06.96-3.32.96-2.55 0-4.71-1.72-5.48-4.04l-3.4 2.63C4.76 19.83 8.12 22 12 22z"
    />
    <path
      fill="#FBBC05"
      d="M6.52 13.94A6.01 6.01 0 0 1 6.2 12c0-.67.12-1.32.32-1.94L3.12 7.43A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.12 4.57l3.4-2.63z"
    />
    <path
      fill="#4285F4"
      d="M12 6.02c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 3.03 14.7 2 12 2 8.12 2 4.76 4.17 3.12 7.43l3.4 2.63C7.29 7.74 9.45 6.02 12 6.02z"
    />
  </svg>
);

export const GoogleDriveSyncModal: React.FC<GoogleDriveSyncModalProps> = ({
  open,
  onClose,
  onRestored,
}) => {
  const {
    driveSyncMode,
    driveSyncStatus,
    driveAccountLabel,
    driveLastSyncAt,
    driveLastError,
  } = useAppStore();

  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);
  const envClientId = getEnvGoogleClientId();
  const [clientId, setClientId] = useState(() => getStoredGoogleClientId());
  const [showClientConfig, setShowClientConfig] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [originCopied, setOriginCopied] = useState(false);

  const [session, setSession] = useState<GoogleDriveSession | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [localErr, setLocalErr] = useState<string | null>(null);

  // Step 2: Google Drive Folder Picker state
  const [browsingFolder, setBrowsingFolder] = useState(false);
  const [folderPath, setFolderPath] = useState<DriveFolderEntry[]>([
    { id: 'root', name: 'Google Drive của tôi' },
  ]);
  const [driveFolders, setDriveFolders] = useState<DriveFolderEntry[]>([]);
  const [foldersLoading, setFoldersLoading] = useState(false);
  const [highlightedFolder, setHighlightedFolder] = useState<DriveFolderEntry | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Backups restore list
  const [backups, setBackups] = useState<DriveBackupEntry[]>([]);
  const [projectsFileId, setProjectsFileId] = useState<string | undefined>(undefined);
  const [backupsLoaded, setBackupsLoaded] = useState(false);

  const loadFolderChildren = useCallback(async (parentId: string) => {
    setFoldersLoading(true);
    setLocalErr(null);
    try {
      const list = await browseGmailDriveFolders(parentId);
      setDriveFolders(list);
      setHighlightedFolder(null);
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không tải được thư mục Google Drive');
    } finally {
      setFoldersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setLocalErr(null);
    setLocalMsg(null);
    setShowClientConfig(false);
    setCreatingFolder(false);
    setNewFolderName('');
    if (!envClientId) {
      setClientId(getStoredGoogleClientId());
    }
    const existing = loadDriveSession();
    const isValid = Boolean(existing && Date.now() < existing.expiresAt - 30_000);
    setSession(isValid ? existing : null);

    if (isValid && existing && (!existing.folderId || driveSyncMode !== 'google-api')) {
      setBrowsingFolder(true);
      setFolderPath([{ id: 'root', name: 'Google Drive của tôi' }]);
      void loadFolderChildren('root');
    } else {
      setBrowsingFolder(false);
    }
  }, [open, envClientId, driveSyncMode, loadFolderChildren]);

  if (!mounted) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const folderPickerSupported = isLocalFolderPickerSupported();
  const isConnected = driveSyncMode !== 'none';
  const currentParent = folderPath[folderPath.length - 1] ?? {
    id: 'root',
    name: 'Google Drive của tôi',
  };
  const targetSaveFolder = highlightedFolder ?? currentParent;

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setOriginCopied(true);
      window.setTimeout(() => setOriginCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleSignInGmail = async (overrideClientId?: string) => {
    setLocalErr(null);
    setLocalMsg(null);
    const activeId = (overrideClientId ?? (envClientId || clientId)).trim();
    if (!activeId) {
      setShowClientConfig(true);
      setShowSetupGuide(true);
      setLocalErr(
        'Ứng dụng chưa có Google Client ID trên tên miền này — nhập 1 lần bên dưới rồi bấm Đăng nhập.'
      );
      return;
    }
    if (!envClientId) {
      saveGoogleClientId(activeId);
    }

    setBusyAction('signin');
    try {
      const signed = await signInWithGmail(activeId);
      setSession(signed);
      setShowClientConfig(false);
      setBrowsingFolder(true);
      setFolderPath([{ id: 'root', name: 'Google Drive của tôi' }]);
      setLocalMsg(`Đã đăng nhập ${signed.email || 'Gmail'}. Chọn thư mục bên dưới để lưu sổ.`);
      await loadFolderChildren('root');
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không đăng nhập được Gmail');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenFolder = async (folder: DriveFolderEntry) => {
    setFolderPath((prev) => [...prev, folder]);
    await loadFolderChildren(folder.id);
  };

  const handleBreadcrumbClick = async (idx: number) => {
    const nextPath = folderPath.slice(0, idx + 1);
    setFolderPath(nextPath);
    const target = nextPath[nextPath.length - 1];
    if (target) {
      await loadFolderChildren(target.id);
    }
  };

  const handleCreateDriveSubfolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    setLocalErr(null);
    setBusyAction('create-folder');
    try {
      const created = await createGmailDriveFolder(name, currentParent.id);
      setNewFolderName('');
      setCreatingFolder(false);
      await loadFolderChildren(currentParent.id);
      setHighlightedFolder(created);
      setLocalMsg(`Đã tạo thư mục "${created.name}" — bấm nút xác nhận để bắt đầu lưu.`);
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không tạo được thư mục');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmBackupFolder = async () => {
    setLocalErr(null);
    setLocalMsg(null);
    setBusyAction('save-folder');
    try {
      await selectGmailBackupFolder(targetSaveFolder.id, targetSaveFolder.name);
      setSession(loadDriveSession());
      setBrowsingFolder(false);
      setLocalMsg(
        `Đã bật sao lưu liên tục vào thư mục "${targetSaveFolder.name}" trên Google Drive.`
      );
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không lưu được vào thư mục đã chọn');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConnectLocalFolder = async () => {
    setLocalErr(null);
    setLocalMsg(null);
    setBusyAction('connect-folder');
    try {
      await connectAndBackupLocalDriveFolder();
      setLocalMsg('Đã bật sao lưu liên tục ra thư mục đồng bộ Google Drive trên máy.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setLocalErr(err instanceof Error ? err.message : 'Không kết nối được thư mục');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncAll = async () => {
    setLocalErr(null);
    setLocalMsg(null);
    setBusyAction('sync-all');
    try {
      const n = await syncAllBoardsNow();
      setLocalMsg(`Đã sao lưu đồng bộ toàn bộ ${n} sổ.`);
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không sao lưu được');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setLocalErr(null);
    setLocalMsg(null);
    setBusyAction('disconnect');
    try {
      await disconnectDriveBackup();
      setSession(null);
      setBrowsingFolder(false);
      setBackups([]);
      setBackupsLoaded(false);
      setLocalMsg('Đã đăng xuất và tắt sao lưu tự động.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadBackups = async () => {
    setLocalErr(null);
    setBusyAction('list-backups');
    try {
      if (driveSyncMode === 'google-api') {
        const res = await fetchDriveBackupList();
        setBackups(res.backups);
        setProjectsFileId(res.projectsFileId);
        setBackupsLoaded(true);
      } else if (driveSyncMode === 'local-folder') {
        const count = await restoreFromLocalFolder();
        setLocalMsg(`Đã khôi phục ${count} sổ từ thư mục đồng bộ.`);
        onRestored?.();
      }
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Không tải được bản sao lưu');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreOne = async (entry: DriveBackupEntry) => {
    setLocalErr(null);
    setBusyAction(`restore-${entry.fileId}`);
    try {
      await restoreDriveBackupEntry(entry, projectsFileId);
      setLocalMsg(`Đã khôi phục sổ "${entry.title}" về thư viện.`);
      onRestored?.();
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Lỗi khôi phục sổ');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreAllDrive = async () => {
    setLocalErr(null);
    setBusyAction('restore-all');
    try {
      let count = 0;
      for (const entry of backups) {
        await restoreDriveBackupEntry(entry, projectsFileId);
        count += 1;
      }
      setLocalMsg(`Đã khôi phục toàn bộ ${count} sổ từ Google Drive.`);
      onRestored?.();
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : 'Lỗi khôi phục từ Drive');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onPointerDown={onClose}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        onPointerDown={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#e5e0db] bg-white text-slate-900 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ece7e2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4a1018] text-white">
              <Cloud size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#4a1018]">
                Sao lưu liên tục lên Google Drive
              </h3>
              <p className="text-[11px] text-slate-500">
                Đăng nhập bằng Gmail cá nhân rồi chọn thư mục muốn lưu toàn bộ sổ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4 text-xs">
          {/* Status Banner */}
          {(isConnected || localErr || driveLastError || localMsg) && (
            <div
              className={`rounded-xl border p-3.5 ${
                driveSyncStatus === 'synced'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : driveSyncStatus === 'needs-auth'
                    ? 'border-amber-200 bg-amber-50/70'
                    : driveSyncStatus === 'error'
                      ? 'border-rose-200 bg-rose-50/70'
                      : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              {isConnected && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {driveSyncStatus === 'syncing' ? (
                      <Loader2 size={16} className="animate-spin text-[#4a1018]" />
                    ) : driveSyncStatus === 'synced' ? (
                      <CheckCircle2 size={16} className="text-emerald-600" />
                    ) : driveSyncStatus === 'needs-auth' || driveSyncStatus === 'error' ? (
                      <AlertCircle size={16} className="text-amber-600" />
                    ) : (
                      <CloudOff size={16} className="text-slate-400" />
                    )}
                    <div>
                      <div className="font-bold text-slate-800">
                        {driveSyncStatus === 'syncing'
                          ? 'Đang sao lưu lên Drive...'
                          : driveSyncStatus === 'synced'
                            ? 'Đang tự động sao lưu liên tục'
                            : driveSyncStatus === 'needs-auth'
                              ? 'Cần đăng nhập lại Gmail'
                              : 'Gặp lỗi khi sao lưu'}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {driveAccountLabel && <span className="font-semibold">{driveAccountLabel}</span>}
                        {' · Lần cuối: '}
                        {formatSyncTime(driveLastSyncAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleSyncAll()}
                      className="flex h-8 items-center gap-1 rounded-lg bg-[#4a1018] px-3 font-semibold text-white hover:bg-[#5b121b] disabled:opacity-50"
                    >
                      <RefreshCw
                        size={13}
                        className={busyAction === 'sync-all' ? 'animate-spin' : ''}
                      />
                      <span>Sao lưu ngay</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleDisconnect()}
                      title="Đăng xuất & tắt sao lưu"
                      className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <LogOut size={13} />
                      <span>Tắt</span>
                    </button>
                  </div>
                </div>
              )}

              {(localErr || driveLastError) && (
                <div
                  className={`${isConnected ? 'mt-2' : ''} rounded-lg bg-rose-100/80 px-2.5 py-1.5 text-[11px] font-medium text-rose-700`}
                >
                  {localErr || driveLastError}
                </div>
              )}
              {localMsg && (
                <div
                  className={`${isConnected || localErr || driveLastError ? 'mt-2' : ''} rounded-lg bg-emerald-100/80 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800`}
                >
                  {localMsg}
                </div>
              )}
            </div>
          )}

          {/* STEP 1: Sign in with Gmail */}
          <div className="rounded-xl border border-[#e5dfd9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                    session
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#4a1018] text-white'
                  }`}
                >
                  {session ? <Check size={13} /> : '1'}
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-800">
                    Đăng nhập bằng Gmail cá nhân
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {session
                      ? `Đang dùng tài khoản ${session.email || 'Google của bạn'}`
                      : 'Kết nối tài khoản Google Drive bạn muốn lưu sổ'}
                  </div>
                </div>
              </div>

              {session ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleSignInGmail()}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Đổi Gmail
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleSignInGmail()}
                  className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 font-semibold text-slate-800 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                >
                  {busyAction === 'signin' ? (
                    <Loader2 size={15} className="animate-spin text-blue-600" />
                  ) : (
                    <GoogleLogoIcon />
                  )}
                  <span>Đăng nhập với Gmail</span>
                </button>
              )}
            </div>

            {/* Optional Client ID setup (only shown when missing or explicitly toggled) */}
            {showClientConfig && !envClientId && (
              <div className="mt-3 space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">
                    Cấu hình Google OAuth Client ID (chỉ nhập 1 lần)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSetupGuide((v) => !v)}
                    className="text-[11px] font-semibold text-[#6b1420] hover:underline"
                  >
                    {showSetupGuide ? 'Ẩn hướng dẫn' : 'Hướng dẫn lấy'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] outline-none focus:border-[#4a1018]"
                  />
                  <button
                    type="button"
                    disabled={!clientId.trim() || Boolean(busyAction)}
                    onClick={() => void handleSignInGmail(clientId)}
                    className="h-9 shrink-0 rounded-lg bg-[#4a1018] px-3 font-semibold text-white hover:bg-[#5b121b] disabled:opacity-45"
                  >
                    Lưu & Đăng nhập
                  </button>
                </div>
                {showSetupGuide && (
                  <div className="space-y-1 text-[11px] text-slate-600">
                    <div>1. Google Cloud Console → APIs & Services → bật <strong>Google Drive API</strong>.</div>
                    <div>2. Credentials → Create Credentials → <strong>OAuth client ID (Web application)</strong>.</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>3. Thêm Authorized JavaScript origin:</span>
                      <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {currentOrigin}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyOrigin()}
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        {originCopied ? <Check size={10} /> : <Copy size={10} />}
                        {originCopied ? 'Đã chép' : 'Chép'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 2: Pick Google Drive Folder */}
          <div
            className={`rounded-xl border border-[#e5dfd9] p-4 transition-opacity ${
              session ? 'opacity-100' : 'pointer-events-none opacity-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                    session?.folderId && driveSyncMode === 'google-api'
                      ? 'bg-emerald-600 text-white'
                      : session
                        ? 'bg-[#4a1018] text-white'
                        : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {session?.folderId && driveSyncMode === 'google-api' ? <Check size={13} /> : '2'}
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-800">
                    Chọn thư mục Google Drive muốn lưu vào
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {session?.folderName && driveSyncMode === 'google-api'
                      ? `Đang sao lưu vào thư mục "${session.folderName}"`
                      : 'Chọn một thư mục có sẵn hoặc tạo thư mục mới trên Google Drive'}
                  </div>
                </div>
              </div>

              {session && !browsingFolder && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBrowsingFolder(true);
                      setFolderPath([{ id: 'root', name: 'Google Drive của tôi' }]);
                      void loadFolderChildren('root');
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Đổi thư mục
                  </button>
                  {driveSyncMode === 'google-api' && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleLoadBackups()}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <HardDriveDownload size={12} />
                      <span>Khôi phục sổ</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {session && browsingFolder && (
              <div className="mt-3 space-y-2.5">
                {/* Breadcrumb & New Folder button */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#faf8f6] px-2.5 py-1.5">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-[11px]">
                    {folderPath.map((node, idx) => {
                      const isLast = idx === folderPath.length - 1;
                      return (
                        <React.Fragment key={node.id}>
                          {idx > 0 && <ChevronRight size={12} className="text-slate-400" />}
                          <button
                            type="button"
                            onClick={() => void handleBreadcrumbClick(idx)}
                            className={`max-w-[140px] truncate rounded px-1.5 py-0.5 ${
                              isLast
                                ? 'font-bold text-[#4a1018]'
                                : 'font-medium text-slate-600 hover:bg-white'
                            }`}
                          >
                            {node.name}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCreatingFolder((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <FolderPlus size={12} />
                      <span>Thư mục mới</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadFolderChildren(currentParent.id)}
                      title="Làm mới danh sách thư mục"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                    >
                      <RefreshCw size={11} className={foldersLoading ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {/* Inline Create Folder input */}
                {creatingFolder && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#e2dcd6] bg-[#fdfafb] p-2">
                    <input
                      type="text"
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleCreateDriveSubfolder();
                        if (e.key === 'Escape') setCreatingFolder(false);
                      }}
                      placeholder="Ví dụ: ChalkFlow Backup"
                      className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#4a1018]"
                    />
                    <button
                      type="button"
                      disabled={!newFolderName.trim() || Boolean(busyAction)}
                      onClick={() => void handleCreateDriveSubfolder()}
                      className="h-8 rounded-lg bg-[#4a1018] px-3 text-[11px] font-semibold text-white hover:bg-[#5b121b] disabled:opacity-45"
                    >
                      {busyAction === 'create-folder' ? 'Đang tạo...' : 'Tạo'}
                    </button>
                  </div>
                )}

                {/* Subfolder list */}
                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                  {foldersLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-slate-400">
                      <Loader2 size={15} className="animate-spin" />
                      <span>Đang tải thư mục từ Google Drive...</span>
                    </div>
                  ) : driveFolders.length === 0 ? (
                    <div className="py-7 text-center text-[11px] text-slate-400">
                      Không có thư mục con nào trong "{currentParent.name}". Bạn có thể lưu trực
                      tiếp vào đây hoặc bấm "Thư mục mới".
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {driveFolders.map((folder) => {
                        const isPicked = highlightedFolder?.id === folder.id;
                        return (
                          <div
                            key={folder.id}
                            onClick={() =>
                              setHighlightedFolder((prev) =>
                                prev?.id === folder.id ? null : folder
                              )
                            }
                            onDoubleClick={() => void handleOpenFolder(folder)}
                            className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 transition ${
                              isPicked ? 'bg-[#f6eaec] text-[#5b121b]' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {isPicked ? (
                                <FolderOpen size={15} className="shrink-0 text-[#5b121b]" />
                              ) : (
                                <Folder size={15} className="shrink-0 text-slate-400" />
                              )}
                              <span className="truncate font-medium">{folder.name}</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleOpenFolder(folder);
                              }}
                              className="shrink-0 rounded px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-white hover:text-slate-800"
                            >
                              Mở →
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Confirm Save Folder */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-500">
                    Bấm 1 lần để chọn, nháy đúp (hoặc Mở →) để vào thư mục con
                  </span>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleConfirmBackupFolder()}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#4a1018] px-4 font-semibold text-white transition hover:bg-[#5b121b] disabled:opacity-50"
                  >
                    {busyAction === 'save-folder' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Check size={14} />
                    )}
                    <span>Lưu vào "{targetSaveFolder.name}"</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Restorable Cloud Backups List */}
          {backupsLoaded && driveSyncMode === 'google-api' && (
            <div className="space-y-2 rounded-xl border border-[#e5dfd9] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">
                  Bản sao lưu trong "{session?.folderName || 'Drive'}" ({backups.length} sổ)
                </span>
                {backups.length > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleRestoreAllDrive()}
                    className="rounded-lg bg-[#4a1018] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#5b121b]"
                  >
                    Khôi phục tất cả
                  </button>
                )}
              </div>
              {backups.length === 0 ? (
                <div className="py-3 text-center text-[11px] text-slate-400">
                  Chưa có file .mathboard nào trong thư mục này.
                </div>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {backups.map((b) => (
                    <div
                      key={b.fileId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-[#faf8f6] px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800">{b.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatSyncTime(b.updatedAt)} · {(b.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleRestoreOne(b)}
                        className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {busyAction === `restore-${b.fileId}` ? 'Đang tải...' : 'Khôi phục'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subtle Secondary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
            {folderPickerSupported ? (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => void handleConnectLocalFolder()}
                className="inline-flex items-center gap-1.5 hover:text-slate-800 hover:underline"
              >
                <FolderSync size={13} />
                <span>
                  {driveSyncMode === 'local-folder'
                    ? 'Đổi thư mục Google Drive Desktop trên máy'
                    : 'Hoặc chọn thư mục Google Drive trên máy tính'}
                </span>
              </button>
            ) : (
              <span />
            )}

            {!envClientId && (
              <button
                type="button"
                onClick={() => setShowClientConfig((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-slate-800 hover:underline"
              >
                <Settings2 size={12} />
                <span>{showClientConfig ? 'Ẩn OAuth Client ID' : 'Cài đặt OAuth Client ID'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
