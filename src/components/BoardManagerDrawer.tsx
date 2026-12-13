import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BookOpen,
  Check,
  CheckSquare,
  ChevronLeft,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Edit3,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createFolder,
  createNewBoardRecord,
  deleteBoardById,
  deleteBoardsBulk,
  deleteFolder,
  duplicateBoard,
  formatDefaultBoardTitle,
  formatVietnameseShortDate,
  listBoards,
  listFolders,
  moveBoardToFolder,
  moveBoardsToFolderBulk,
  renameBoard,
  renameFolder,
  saveBoardState,
} from '../storage/db/boardRepository';
import { useAppStore } from '../store/useAppStore';
import { getFpsTimingFunction } from '../core/utils/fpsMotion';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
} from './AnimatedSlidePopover';
import {
  exportBoardAsMathboardFile,
  importMathboardFile,
} from '../tools/exporter/MathboardPackager';
import {
  BACKGROUND_PRESETS,
  type BackgroundConfig,
  type BackgroundPresetId,
  type BoardSpaceMode,
  type GridType,
} from '../types/scene';
import type { BoardRecord, FolderRecord } from '../types/storage';

const PAPER_GRID_OPTIONS: { id: GridType; label: string }[] = [
  { id: 'none', label: 'Trống' },
  { id: 'ruled', label: 'Kẻ ngang' },
  { id: 'square', label: 'Ô ly vuông' },
  { id: 'dot', label: 'Chấm bi' },
];

const QUICK_PAPER_COLORS: {
  label: string;
  preset: BackgroundPresetId;
  color: string;
}[] = [
  { label: 'Trắng tinh', preset: 'whiteboard', color: '#ffffff' },
  { label: 'Vàng kem dịu', preset: 'cream', color: '#fdfbf7' },
  { label: 'Xanh giấy nhạt', preset: 'whiteboard', color: '#f0f9ff' },
  { label: 'Xanh lá nhạt', preset: 'whiteboard', color: '#f0fdf4' },
  { label: 'Bảng xanh', preset: 'greenboard', color: '#16382c' },
  { label: 'Bảng đen', preset: 'blackboard', color: '#121212' },
];

function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.52;
}

function getPaperPreviewStyle(bg: BackgroundConfig): React.CSSProperties {
  const isDark = BACKGROUND_PRESETS[bg.preset]?.isDark ?? !isLightHexColor(bg.color);
  const lineColor = isDark
    ? `rgba(255, 255, 255, ${Math.max(0.1, bg.gridOpacity * 0.85)})`
    : `rgba(51, 65, 85, ${Math.max(0.12, bg.gridOpacity * 0.9)})`;
  const step = Math.max(10, Math.round(bg.gridSpacing * 0.55));

  if (bg.gridType === 'ruled') {
    return {
      backgroundColor: bg.color,
      backgroundImage: `linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
      backgroundSize: `100% ${step}px`,
    };
  }
  if (bg.gridType === 'square') {
    return {
      backgroundColor: bg.color,
      backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
      backgroundSize: `${step}px ${step}px`,
    };
  }
  if (bg.gridType === 'dot') {
    return {
      backgroundColor: bg.color,
      backgroundImage: `radial-gradient(${lineColor} 1.1px, transparent 1.1px)`,
      backgroundSize: `${step}px ${step}px`,
    };
  }
  return { backgroundColor: bg.color };
}

interface BoardManagerDrawerProps {
  open: boolean;
  activeBoardId: string;
  refreshTick?: number;
  onClose: () => void;
  onSelectBoard: (board: BoardRecord | null, options?: { skipFlush?: boolean }) => void;
  onExportActiveBoard?: () => Promise<BoardRecord | null>;
  onBoardRenamed?: (boardId: string, newTitle: string) => void;
}

type LibraryFilter = 'all' | 'unassigned' | string;

export const BoardManagerDrawer: React.FC<BoardManagerDrawerProps> = ({
  open,
  activeBoardId,
  refreshTick = 0,
  onClose,
  onSelectBoard,
  onExportActiveBoard,
  onBoardRenamed,
}) => {
  const {
    openLibraryOnLaunch,
    setOpenLibraryOnLaunch,
    driveSyncMode,
    driveSyncStatus,
    driveAccountLabel,
    setDriveModalOpen,
    targetFps,
  } = useAppStore();
  const { mounted: drawerMounted, visible: drawerVisible } = useSlidePresence(open, 240);

  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [allBoards, setAllBoards] = useState<BoardRecord[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline create/rename project
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renamingFolderName, setRenamingFolderName] = useState('');

  // Inline rename board
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Context menu & delete confirmation
  const [menuBoardId, setMenuBoardId] = useState<string | null>(null);
  const [moveMenuBoardId, setMoveMenuBoardId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'board' | 'bulk' | 'folder';
    ids: string[];
    label: string;
  } | null>(null);

  // Multi-select mode
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedBoardIds, setSelectedBoardIds] = useState<Set<string>>(new Set());

  // New Notebook Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { mounted: createModalMounted, visible: createModalVisible } = useSlidePresence(
    createModalOpen,
    200
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [draftFolderId, setDraftFolderId] = useState('');
  const [draftSpaceMode, setDraftSpaceMode] = useState<BoardSpaceMode>('a4-vertical');
  const [draftBg, setDraftBg] = useState<BackgroundConfig>({
    preset: 'whiteboard',
    color: '#ffffff',
    gridType: 'ruled',
    gridSpacing: 32,
    gridOpacity: 0.22,
    showA4Guides: true,
  });

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const sidebarTabsRef = useRef<HTMLDivElement | null>(null);
  const tabItemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const setTabItemRef = useCallback((key: string) => {
    return (el: HTMLElement | null) => {
      if (el) tabItemRefs.current.set(key, el);
      else tabItemRefs.current.delete(key);
    };
  }, []);

  const [pillRect, setPillRect] = useState<{
    top: number;
    height: number;
    visible: boolean;
    animate: boolean;
  }>({ top: 0, height: 0, visible: false, animate: false });
  const pillHasMeasuredRef = useRef(false);

  const [tabSwitchAnim, setTabSwitchAnim] = useState<{
    direction: 'up' | 'down';
    nonce: number;
  }>({ direction: 'down', nonce: 0 });

  const handleSelectFilter = useCallback(
    (nextFilter: LibraryFilter) => {
      if (nextFilter === selectedFilter) return;
      const orderedKeys: LibraryFilter[] = ['all', 'unassigned', ...folders.map((f) => f.id)];
      const prevIdx = orderedKeys.indexOf(selectedFilter);
      const nextIdx = orderedKeys.indexOf(nextFilter);
      const direction: 'up' | 'down' =
        prevIdx !== -1 && nextIdx !== -1 && nextIdx < prevIdx ? 'up' : 'down';
      setTabSwitchAnim((prev) => ({ direction, nonce: prev.nonce + 1 }));
      setSelectedFilter(nextFilter);
    },
    [folders, selectedFilter]
  );

  useLayoutEffect(() => {
    if (!drawerMounted) {
      pillHasMeasuredRef.current = false;
      setPillRect({ top: 0, height: 0, visible: false, animate: false });
      setTabSwitchAnim({ direction: 'down', nonce: 0 });
      return;
    }
    const container = sidebarTabsRef.current;
    const activeEl = tabItemRefs.current.get(selectedFilter);
    if (!container || !activeEl || !container.contains(activeEl)) {
      setPillRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    let top = 0;
    let cur: HTMLElement | null = activeEl;
    while (cur && cur !== container && container.contains(cur)) {
      top += cur.offsetTop;
      cur = cur.offsetParent as HTMLElement | null;
    }
    const height = activeEl.offsetHeight;
    const shouldAnimate = pillHasMeasuredRef.current;
    pillHasMeasuredRef.current = true;
    setPillRect({ top, height, visible: height > 0, animate: shouldAnimate });
  }, [drawerMounted, selectedFilter, folders, creatingProject, renamingFolderId]);

  const reload = useCallback(async () => {
    const [flds, boards] = await Promise.all([listFolders(), listBoards()]);
    setFolders(flds);
    setAllBoards(boards);
  }, []);

  useEffect(() => {
    if (!open) {
      setMenuBoardId(null);
      setMoveMenuBoardId(null);
      setCreatingProject(false);
      setEditingBoardId(null);
      setMultiSelectMode(false);
      setSelectedBoardIds(new Set());
      setConfirmDelete(null);
      setCreateModalOpen(false);
      return;
    }

    let cancelled = false;
    let exportTimer: number | null = null;
    const init = async () => {
      await reload();
      if (!cancelled && onExportActiveBoard) {
        exportTimer = window.setTimeout(() => {
          if (cancelled) return;
          void onExportActiveBoard().then(() => {
            if (!cancelled) void reload();
          });
        }, 320);
      }
    };
    void init();
    return () => {
      cancelled = true;
      if (exportTimer !== null) {
        window.clearTimeout(exportTimer);
      }
    };
  }, [open, onExportActiveBoard, reload]);

  useEffect(() => {
    if (!open || !refreshTick) return;
    void reload();
  }, [open, refreshTick, reload]);

  const folderIdSet = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);

  const unassignedCount = useMemo(
    () => allBoards.filter((b) => !b.folderId || !folderIdSet.has(b.folderId)).length,
    [allBoards, folderIdSet]
  );

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of folders) counts[f.id] = 0;
    for (const b of allBoards) {
      if (b.folderId && counts[b.folderId] !== undefined) {
        counts[b.folderId] += 1;
      }
    }
    return counts;
  }, [allBoards, folders]);

  const visibleBoards = useMemo(() => {
    let filtered = allBoards;
    if (selectedFilter === 'unassigned') {
      filtered = allBoards.filter((b) => !b.folderId || !folderIdSet.has(b.folderId));
    } else if (selectedFilter !== 'all') {
      filtered = allBoards.filter((b) => b.folderId === selectedFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((b) => b.title.toLowerCase().includes(q));
    }
    return filtered;
  }, [allBoards, folderIdSet, searchQuery, selectedFilter]);

  const activeSectionTitle = useMemo(() => {
    if (selectedFilter === 'all') return 'Tất cả sổ';
    if (selectedFilter === 'unassigned') return 'Không thuộc project';
    return folders.find((f) => f.id === selectedFilter)?.name ?? 'Tất cả sổ';
  }, [folders, selectedFilter]);

  if (!drawerMounted) return null;

  const targetFolderForCreate =
    selectedFilter === 'all' || selectedFilter === 'unassigned' ? '' : selectedFilter;

  const handleCreateProject = async () => {
    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setCreatingProject(false);
      return;
    }
    const created = await createFolder(trimmed);
    setNewProjectName('');
    setCreatingProject(false);
    setTabSwitchAnim((prev) => ({ direction: 'down', nonce: prev.nonce + 1 }));
    setSelectedFilter(created.id);
    await reload();
  };

  const handleCommitRenameFolder = async (folderId: string) => {
    const trimmed = renamingFolderName.trim();
    if (trimmed) {
      await renameFolder(folderId, trimmed);
      await reload();
    }
    setRenamingFolderId(null);
  };

  const openCreateBoardModal = () => {
    setDraftTitle(formatDefaultBoardTitle());
    setDraftFolderId(targetFolderForCreate);
    setDraftSpaceMode('a4-vertical');
    setDraftBg({
      preset: 'whiteboard',
      color: '#ffffff',
      gridType: 'ruled',
      gridSpacing: 32,
      gridOpacity: 0.22,
      showA4Guides: true,
    });
    setCreateModalOpen(true);
  };

  const handleConfirmCreateBoard = async () => {
    const cleanTitle = draftTitle.trim() || formatDefaultBoardTitle();
    const newBoard = createNewBoardRecord(draftFolderId, cleanTitle, {
      spaceMode: draftSpaceMode,
      background: draftBg,
    });
    await saveBoardState(newBoard);
    setCreateModalOpen(false);
    onSelectBoard(newBoard);
    onClose();
  };

  const handleOpenBoard = (board: BoardRecord) => {
    if (multiSelectMode) {
      setSelectedBoardIds((prev) => {
        const next = new Set(prev);
        if (next.has(board.id)) next.delete(board.id);
        else next.add(board.id);
        return next;
      });
      return;
    }
    onClose();
    window.requestAnimationFrame(() => {
      onSelectBoard(board);
    });
  };

  const handleExportMathboard = async (board: BoardRecord) => {
    const latest =
      board.id === activeBoardId && onExportActiveBoard
        ? (await onExportActiveBoard()) ?? board
        : board;
    const blob = await exportBoardAsMathboardFile(latest);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${latest.title.replace(/[\\/:*?"<>|]/g, '_')}.mathboard`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportMathboard = async (file: File | undefined) => {
    if (!file) return;
    const imported = await importMathboardFile(file, targetFolderForCreate);
    await reload();
    onSelectBoard(imported);
    onClose();
  };

  const ensureActiveBoardAfterDeletion = async (deletedIds: Set<string>) => {
    if (!deletedIds.has(activeBoardId)) return;
    const remaining = (await listBoards()).filter((b) => !deletedIds.has(b.id));
    onSelectBoard(remaining.length > 0 ? remaining[0] : null, { skipFlush: true });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'folder') {
      const folderId = confirmDelete.ids[0];
      if (folderId) {
        await deleteFolder(folderId);
        if (selectedFilter === folderId) {
          handleSelectFilter('all');
        }
      }
    } else if (confirmDelete.type === 'board') {
      const boardId = confirmDelete.ids[0];
      if (boardId) {
        await deleteBoardById(boardId);
        await ensureActiveBoardAfterDeletion(new Set([boardId]));
      }
    } else if (confirmDelete.type === 'bulk') {
      await deleteBoardsBulk(confirmDelete.ids);
      await ensureActiveBoardAfterDeletion(new Set(confirmDelete.ids));
      setSelectedBoardIds(new Set());
      setMultiSelectMode(false);
    }
    setConfirmDelete(null);
    await reload();
  };

  const handleBulkMove = async (destFolderId: string) => {
    const ids = Array.from(selectedBoardIds);
    if (ids.length === 0) return;
    await moveBoardsToFolderBulk(ids, destFolderId);
    setSelectedBoardIds(new Set());
    setMultiSelectMode(false);
    await reload();
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={{
        transform: drawerVisible
          ? 'translate3d(0, 0, 0) scale(1)'
          : open
            ? 'translate3d(-24px, 0, 0) scale(0.975)'
            : 'translate3d(0, 0, 0) scale(1.03)',
        opacity: drawerVisible ? 1 : 0,
        transitionProperty: 'transform, opacity',
        transitionDuration: drawerVisible ? '300ms' : '220ms',
        transitionTimingFunction: getFpsTimingFunction(
          drawerVisible ? 300 : 220,
          drawerVisible ? 'enter' : 'standard',
          targetFps
        ),
        willChange: 'transform, opacity',
        pointerEvents: drawerVisible ? 'auto' : 'none',
      }}
      className="fixed inset-0 z-50 flex flex-col bg-white text-slate-900 select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (menuBoardId) {
          setMenuBoardId(null);
          setMoveMenuBoardId(null);
        }
      }}
    >
      {/* Top Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#ece7e2] bg-white px-5">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            disabled={allBoards.length === 0 || !activeBoardId}
            onClick={onClose}
            title={
              allBoards.length === 0 || !activeBoardId
                ? 'Hãy chọn hoặc tạo một sổ tay để viết'
                : 'Quay lại sổ đang mở'
            }
            className="flex items-center gap-1.5 rounded-full border border-[#e2dcd6] bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-[#f7f4f1] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            <span>Về sổ</span>
          </button>
          <h1 className="text-xl font-bold tracking-tight text-[#4a1018]">Thư viện</h1>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".mathboard,.zip"
            className="hidden"
            onChange={(e) => {
              void handleImportMathboard(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => setDriveModalOpen(true)}
            title="Cài đặt sao lưu liên tục lên Google Drive"
            className={`hidden sm:flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              driveSyncStatus === 'synced'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : driveSyncStatus === 'needs-auth' || driveSyncStatus === 'error'
                  ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  : 'border-[#e2dcd6] bg-white text-slate-600 hover:bg-[#f7f4f1]'
            }`}
          >
            {driveSyncStatus === 'syncing' ? (
              <Loader2 size={14} className="animate-spin" />
            ) : driveSyncMode === 'none' ? (
              <CloudOff size={14} />
            ) : (
              <Cloud size={14} />
            )}
            <span>
              {driveSyncStatus === 'syncing'
                ? 'Đang sao lưu...'
                : driveSyncStatus === 'synced'
                  ? 'Drive đã bật'
                  : driveSyncStatus === 'needs-auth'
                    ? 'Cấp lại quyền Drive'
                    : 'Sao lưu Drive'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="hidden sm:flex items-center gap-1.5 rounded-full border border-[#e2dcd6] bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-[#f7f4f1]"
            title="Nhập tệp .mathboard"
          >
            <Upload size={14} />
            <span>Nhập .mathboard</span>
          </button>

          <div className="relative flex items-center">
            <Search size={15} className="pointer-events-none absolute left-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm sổ"
              className="h-9 w-48 sm:w-64 rounded-full border border-[#e2dcd6] bg-[#faf8f6] pl-9 pr-8 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#5b121b] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Left Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b md:border-b-0 md:border-r border-[#ece7e2] bg-[#fcfbfa] p-4 md:w-64 md:overflow-y-auto">
          <div ref={sidebarTabsRef} className="relative">
            {/* Sliding active tab highlight pill */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-0 z-0 rounded-xl bg-[#f6eaec] shadow-[inset_0_0_0_1px_rgba(91,18,27,0.06)]"
              style={{
                height: `${pillRect.height}px`,
                opacity: pillRect.visible ? 1 : 0,
                transform: `translate3d(0, ${pillRect.top}px, 0)`,
                transition: pillRect.animate
                  ? `transform 260ms ${getFpsTimingFunction(
                      260,
                      'enter',
                      targetFps
                    )}, height 220ms ${getFpsTimingFunction(
                      220,
                      'enter',
                      targetFps
                    )}, opacity 160ms ${getFpsTimingFunction(160, 'enter', targetFps)}`
                  : 'none',
                willChange: 'transform, height',
              }}
            />

            {/* Core Filters */}
            <nav className="relative z-10 space-y-1">
              <button
                ref={setTabItemRef('all')}
                type="button"
                onClick={() => handleSelectFilter('all')}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200 active:scale-[0.985] ${
                  selectedFilter === 'all'
                    ? pillRect.visible
                      ? 'text-[#5b121b]'
                      : 'bg-[#f6eaec] text-[#5b121b]'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen size={16} />
                  <span>Tất cả sổ</span>
                </span>
                <span
                  className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-xs font-semibold transition-colors duration-200 ${
                    selectedFilter === 'all'
                      ? 'bg-[#ebd1d6] text-[#5b121b]'
                      : 'bg-[#f1ede9] text-slate-500'
                  }`}
                >
                  {allBoards.length}
                </span>
              </button>

              <button
                ref={setTabItemRef('unassigned')}
                type="button"
                onClick={() => handleSelectFilter('unassigned')}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200 active:scale-[0.985] ${
                  selectedFilter === 'unassigned'
                    ? pillRect.visible
                      ? 'text-[#5b121b]'
                      : 'bg-[#f6eaec] text-[#5b121b]'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileText size={16} />
                  <span>Không thuộc project</span>
                </span>
                <span
                  className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-xs font-semibold transition-colors duration-200 ${
                    selectedFilter === 'unassigned'
                      ? 'bg-[#ebd1d6] text-[#5b121b]'
                      : 'bg-[#f1ede9] text-slate-500'
                  }`}
                >
                  {unassignedCount}
                </span>
              </button>
            </nav>

            {/* PROJECT section */}
            <div className="relative z-10 mt-5">
              <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                PROJECT
              </div>

              {creatingProject ? (
                <div className="mb-2 rounded-xl border border-[#e2dcd6] bg-white p-2 shadow-sm">
                  <input
                    type="text"
                    autoFocus
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleCreateProject();
                      if (e.key === 'Escape') {
                        setCreatingProject(false);
                        setNewProjectName('');
                      }
                    }}
                    placeholder="Tên project mới..."
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#5b121b] focus:outline-none"
                  />
                  <div className="mt-1.5 flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingProject(false);
                        setNewProjectName('');
                      }}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreateProject()}
                      className="rounded-lg bg-[#5b121b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#460d14]"
                    >
                      Tạo
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreatingProject(true)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-900"
                >
                  <FolderPlus size={16} />
                  <span>Project mới</span>
                </button>
              )}

              <div className="mt-1 space-y-0.5">
                {folders.map((folder) => {
                  const isActive = selectedFilter === folder.id;
                  const count = folderCounts[folder.id] ?? 0;

                  if (renamingFolderId === folder.id) {
                    return (
                      <div key={folder.id} className="px-2 py-1">
                        <input
                          type="text"
                          autoFocus
                          value={renamingFolderName}
                          onChange={(e) => setRenamingFolderName(e.target.value)}
                          onBlur={() => void handleCommitRenameFolder(folder.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleCommitRenameFolder(folder.id);
                            if (e.key === 'Escape') setRenamingFolderId(null);
                          }}
                          className="w-full rounded-lg border border-[#5b121b] bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none"
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={folder.id}
                      ref={setTabItemRef(folder.id)}
                      className={`group flex items-center justify-between rounded-xl px-3 py-1.5 text-sm transition-colors duration-200 ${
                        isActive
                          ? pillRect.visible
                            ? 'font-medium text-[#5b121b]'
                            : 'bg-[#f6eaec] font-medium text-[#5b121b]'
                          : 'text-slate-700 hover:bg-slate-100/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectFilter(folder.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5 text-left active:scale-[0.985]"
                      >
                        <Folder size={15} className="shrink-0 opacity-75" />
                        <span className="truncate">{folder.name}</span>
                      </button>

                      <div className="ml-1 flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingFolderId(folder.id);
                            setRenamingFolderName(folder.name);
                          }}
                          title="Đổi tên project"
                          className="hidden rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 group-hover:inline-flex"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDelete({
                              type: 'folder',
                              ids: [folder.id],
                              label: `Xóa project "${folder.name}"? Các sổ bên trong sẽ chuyển sang "Không thuộc project".`,
                            });
                          }}
                          title="Xóa project"
                          className="hidden rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600 group-hover:inline-flex"
                        >
                          <Trash2 size={12} />
                        </button>
                        <span
                          className={`min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-xs font-semibold group-hover:hidden ${
                            isActive
                              ? 'bg-[#ebd1d6] text-[#5b121b]'
                              : 'bg-[#f1ede9] text-slate-500'
                          }`}
                        >
                          {count}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Divider & Launch Toggle */}
            <div className="my-4 border-t border-dashed border-[#e5dfd9]" />

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100/70">
              <input
                type="checkbox"
                checked={openLibraryOnLaunch}
                onChange={(e) => setOpenLibraryOnLaunch(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#5b121b]"
              />
              <span>Mở Thư viện khi mở app</span>
            </label>
          </div>
        </aside>

        {/* Main Content Grid */}
        <main className="flex-1 overflow-y-auto bg-white px-6 py-6 md:px-9 md:py-7">
          <div
            key={`tab-pane-${tabSwitchAnim.nonce}`}
            style={
              tabSwitchAnim.nonce > 0
                ? {
                    animation: `${
                      tabSwitchAnim.direction === 'down'
                        ? 'libraryTabEnterDown'
                        : 'libraryTabEnterUp'
                    } 240ms var(--cf-tab-ease) both`,
                    willChange: 'transform, opacity',
                  }
                : undefined
            }
          >
          {/* Section Header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">{activeSectionTitle}</h2>
              <span className="text-sm font-medium text-slate-400">
                {visibleBoards.length} sổ
              </span>
            </div>

            {!multiSelectMode ? (
              <button
                type="button"
                onClick={() => {
                  setMultiSelectMode(true);
                  setSelectedBoardIds(new Set());
                  setMenuBoardId(null);
                }}
                className="flex items-center gap-1.5 rounded-full border border-[#e2dcd6] bg-white px-4 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-[#f7f4f1]"
              >
                <CheckSquare size={15} />
                <span>Chọn nhiều</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Đã chọn {selectedBoardIds.size}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedBoardIds.size === visibleBoards.length) {
                      setSelectedBoardIds(new Set());
                    } else {
                      setSelectedBoardIds(new Set(visibleBoards.map((b) => b.id)));
                    }
                  }}
                  className="rounded-full border border-[#e2dcd6] px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {selectedBoardIds.size === visibleBoards.length && visibleBoards.length > 0
                    ? 'Bỏ chọn tất cả'
                    : 'Chọn tất cả'}
                </button>
                <select
                  value=""
                  disabled={selectedBoardIds.size === 0}
                  onChange={(e) => {
                    if (e.target.value === '__none__') {
                      void handleBulkMove('');
                    } else if (e.target.value) {
                      void handleBulkMove(e.target.value);
                    }
                  }}
                  className="rounded-full border border-[#e2dcd6] bg-white px-3 py-1 text-xs font-medium text-slate-700 disabled:opacity-45"
                >
                  <option value="" disabled>
                    Chuyển vào project...
                  </option>
                  <option value="__none__">Không thuộc project</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={selectedBoardIds.size === 0}
                  onClick={() =>
                    setConfirmDelete({
                      type: 'bulk',
                      ids: Array.from(selectedBoardIds),
                      label: `Xóa ${selectedBoardIds.size} sổ đã chọn? Thao tác này không thể hoàn tác.`,
                    })
                  }
                  className="flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-45"
                >
                  <Trash2 size={13} />
                  <span>Xóa ({selectedBoardIds.size})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMultiSelectMode(false);
                    setSelectedBoardIds(new Set());
                  }}
                  className="rounded-full bg-[#4a1018] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#5b121b]"
                >
                  Xong
                </button>
              </div>
            )}
          </div>

          {/* Grid */}
          <div className="flex flex-wrap items-start gap-6">
            {/* Compact + Sổ mới tile */}
            {!searchQuery.trim() && (
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={openCreateBoardModal}
                  title="Tạo sổ mới (chọn kiểu giấy, màu nền...)"
                  className="flex h-[96px] w-[72px] items-center justify-center rounded-xl border border-dashed border-[#c8aeb2] bg-[#fdfafb] text-[#5b121b] transition hover:border-[#5b121b] hover:bg-[#f6eaec]/70"
                >
                  <Plus size={26} strokeWidth={1.6} />
                </button>
                <span className="mt-2 text-xs font-medium text-slate-600">Sổ mới</span>
              </div>
            )}

            {/* Notebook Cards */}
            {visibleBoards.map((board) => {
              const isActive = board.id === activeBoardId;
              const isSelected = selectedBoardIds.has(board.id);
              const isDarkPaper = BACKGROUND_PRESETS[board.background.preset]?.isDark ?? true;
              const paperBg = board.background.color || (isDarkPaper ? '#0f2419' : '#ffffff');

              return (
                <div key={board.id} className="group relative w-[178px]">
                  {/* Portrait Card Preview */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenBoard(board)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenBoard(board);
                      }
                    }}
                    className={`relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                      multiSelectMode && isSelected
                        ? 'border-[#5b121b] ring-2 ring-[#5b121b]/20'
                        : !multiSelectMode && isActive
                          ? 'border-[#4a1018] shadow-md'
                          : 'border-[#e5e0db] hover:border-[#b79a9e] hover:shadow-sm'
                    }`}
                    style={{ backgroundColor: paperBg }}
                  >
                    {board.thumbnailDataUrl ? (
                      <img
                        src={board.thumbnailDataUrl}
                        alt={board.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full" style={getPaperPreviewStyle(board.background)} />
                    )}

                    {/* Top-left quick action: multi-select checkbox or delete trash */}
                    {multiSelectMode ? (
                      <div
                        className={`absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm transition ${
                          isSelected
                            ? 'border-[#5b121b] bg-[#5b121b] text-white'
                            : 'border-slate-300 bg-white/95 text-transparent'
                        }`}
                      >
                        <Check size={13} strokeWidth={2.5} />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDelete({
                            type: 'board',
                            ids: [board.id],
                            label: `Xóa sổ "${board.title}"?`,
                          });
                        }}
                        title="Xóa sổ"
                        className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-500 opacity-75 shadow-sm transition hover:border-rose-200 hover:bg-white hover:text-rose-600 group-hover:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}

                    {/* Active badge */}
                    {isActive && !multiSelectMode && (
                      <span className="absolute right-2 top-2 rounded-full bg-[#4a1018] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                        Đang mở
                      </span>
                    )}
                  </div>

                  {/* Metadata & Context Menu Trigger */}
                  <div className="mt-2 flex items-start justify-between gap-1.5 px-0.5">
                    <div className="min-w-0 flex-1">
                      {editingBoardId === board.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={async () => {
                            const trimmed = editingTitle.trim();
                            if (trimmed && trimmed !== board.title) {
                              await renameBoard(board.id, trimmed);
                              onBoardRenamed?.(board.id, trimmed);
                              await reload();
                            }
                            setEditingBoardId(null);
                          }}
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              const trimmed = editingTitle.trim();
                              if (trimmed && trimmed !== board.title) {
                                await renameBoard(board.id, trimmed);
                                onBoardRenamed?.(board.id, trimmed);
                                await reload();
                              }
                              setEditingBoardId(null);
                            } else if (e.key === 'Escape') {
                              setEditingBoardId(null);
                            }
                          }}
                          className="w-full rounded border border-[#5b121b] bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-900 focus:outline-none"
                        />
                      ) : (
                        <div
                          className="truncate text-[13px] font-semibold text-slate-900"
                          title={board.title}
                        >
                          {board.title}
                        </div>
                      )}
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {formatVietnameseShortDate(board.updatedAt)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMoveMenuBoardId(null);
                        setMenuBoardId((prev) => (prev === board.id ? null : board.id));
                      }}
                      title="Tùy chọn sổ"
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  </div>

                  {/* Card ... Popover Menu */}
                  {menuBoardId === board.id && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="absolute right-0 top-full z-30 mt-1 w-48 rounded-xl border border-[#e5e0db] bg-white p-1.5 text-xs text-slate-700 shadow-xl"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMenuBoardId(null);
                          handleOpenBoard(board);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium hover:bg-slate-100"
                      >
                        <BookOpen size={14} className="text-[#5b121b]" />
                        <span>Mở sổ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuBoardId(null);
                          setEditingBoardId(board.id);
                          setEditingTitle(board.title);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium hover:bg-slate-100"
                      >
                        <Edit3 size={14} />
                        <span>Đổi tên</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setMenuBoardId(null);
                          const copy = await duplicateBoard(board.id);
                          await reload();
                          if (copy) {
                            onSelectBoard(copy);
                            onClose();
                          }
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium hover:bg-slate-100"
                      >
                        <Copy size={14} />
                        <span>Nhân bản</span>
                      </button>

                      {/* Move to Project */}
                      <button
                        type="button"
                        onClick={() =>
                          setMoveMenuBoardId((prev) => (prev === board.id ? null : board.id))
                        }
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium hover:bg-slate-100"
                      >
                        <span className="flex items-center gap-2">
                          <FolderInput size={14} />
                          <span>Di chuyển vào Project</span>
                        </span>
                      </button>
                      {moveMenuBoardId === board.id && (
                        <div className="my-1 max-h-36 overflow-y-auto rounded-lg border border-slate-100 bg-[#faf8f6] p-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await moveBoardToFolder(board.id, '');
                              setMenuBoardId(null);
                              setMoveMenuBoardId(null);
                              await reload();
                            }}
                            className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11px] hover:bg-white ${
                              !board.folderId ? 'font-semibold text-[#5b121b]' : ''
                            }`}
                          >
                            <span>Không thuộc project</span>
                            {!board.folderId && <Check size={12} />}
                          </button>
                          {folders.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={async () => {
                                await moveBoardToFolder(board.id, f.id);
                                setMenuBoardId(null);
                                setMoveMenuBoardId(null);
                                await reload();
                              }}
                              className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11px] hover:bg-white ${
                                board.folderId === f.id ? 'font-semibold text-[#5b121b]' : ''
                              }`}
                            >
                              <span className="truncate">{f.name}</span>
                              {board.folderId === f.id && <Check size={12} />}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMenuBoardId(null);
                          void handleExportMathboard(board);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium hover:bg-slate-100"
                      >
                        <Download size={14} />
                        <span>Xuất .mathboard</span>
                      </button>

                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={() => {
                          setMenuBoardId(null);
                          setConfirmDelete({
                            type: 'board',
                            ids: [board.id],
                            label: `Xóa sổ "${board.title}"?`,
                          });
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 size={14} />
                        <span>Xóa sổ</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {visibleBoards.length === 0 && (
            <div className="mt-8 rounded-2xl border border-dashed border-[#e5dfd9] bg-[#fcfbfa] px-6 py-8 text-center text-sm text-slate-500">
              {searchQuery.trim()
                ? `Không tìm thấy sổ nào khớp với "${searchQuery}".`
                : 'Chưa có sổ nào trong mục này. Bấm "+ Sổ mới" để tạo sổ và bắt đầu viết.'}
            </div>
          )}

          <p className="mt-10 text-xs text-slate-400">
            Dữ liệu sổ và project được lưu trực tiếp trong trình duyệt (IndexedDB)
            {driveSyncMode !== 'none' && driveSyncStatus === 'synced'
              ? ` · Đang sao lưu liên tục lên ${
                  driveSyncMode === 'google-api' ? 'Google Drive' : `Thư mục "${driveAccountLabel}"`
                }.`
              : '.'}
          </p>
          </div>
        </main>
      </div>

      {/* Create New Notebook Modal */}
      {createModalMounted && (
        <div
          style={getModalBackdropStyle(createModalVisible, targetFps)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onPointerDown={() => setCreateModalOpen(false)}
        >
          <form
            onPointerDown={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void handleConfirmCreateBoard();
            }}
            style={getModalDialogStyle(createModalVisible, targetFps)}
            className="w-full max-w-2xl rounded-2xl border border-[#e5e0db] bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#ece7e2] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#4a1018]">Tạo sổ mới</h3>
                <p className="text-xs text-slate-500">
                  Chọn tên sổ, kiểu giấy, màu nền và không gian bảng trước khi viết
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid gap-6 md:grid-cols-[1fr_170px]">
              {/* Controls */}
              <div className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-600">Tên sổ</span>
                    <input
                      type="text"
                      autoFocus
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="Nhập tên sổ..."
                      className="w-full rounded-xl border border-[#e2dcd6] bg-[#faf8f6] px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#5b121b] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block font-semibold text-slate-600">Project</span>
                    <select
                      value={draftFolderId}
                      onChange={(e) => setDraftFolderId(e.target.value)}
                      className="w-full rounded-xl border border-[#e2dcd6] bg-[#faf8f6] px-3 py-2 text-sm text-slate-800 focus:border-[#5b121b] focus:bg-white focus:outline-none"
                    >
                      <option value="">Không thuộc project</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Space mode */}
                <div>
                  <span className="mb-1.5 block font-semibold text-slate-600">Không gian trang</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftSpaceMode('a4-vertical');
                        setDraftBg((prev) => ({ ...prev, showA4Guides: true }));
                      }}
                      className={`rounded-xl border px-3 py-2 font-semibold transition ${
                        draftSpaceMode === 'a4-vertical'
                          ? 'border-[#5b121b] bg-[#f6eaec] text-[#5b121b]'
                          : 'border-[#e2dcd6] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Trang A4 cuộn dọc
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftSpaceMode('infinite');
                        setDraftBg((prev) => ({ ...prev, showA4Guides: false }));
                      }}
                      className={`rounded-xl border px-3 py-2 font-semibold transition ${
                        draftSpaceMode === 'infinite'
                          ? 'border-[#5b121b] bg-[#f6eaec] text-[#5b121b]'
                          : 'border-[#e2dcd6] text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Bảng vô cực
                    </button>
                  </div>
                </div>

                {/* Paper / Grid Style */}
                <div>
                  <span className="mb-1.5 block font-semibold text-slate-600">Kiểu giấy</span>
                  <div className="grid grid-cols-4 gap-2">
                    {PAPER_GRID_OPTIONS.map((opt) => {
                      const active = draftBg.gridType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraftBg((prev) => ({ ...prev, gridType: opt.id }))}
                          className={`rounded-xl border px-2 py-2 font-semibold transition ${
                            active
                              ? 'border-[#5b121b] bg-[#f6eaec] text-[#5b121b]'
                              : 'border-[#e2dcd6] text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Paper Color */}
                <div>
                  <span className="mb-1.5 block font-semibold text-slate-600">
                    Màu giấy / Nền bảng
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_PAPER_COLORS.map((item) => {
                      const active =
                        draftBg.color.toLowerCase() === item.color.toLowerCase() &&
                        draftBg.preset === item.preset;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() =>
                            setDraftBg((prev) => ({
                              ...prev,
                              preset: item.preset,
                              color: item.color,
                            }))
                          }
                          title={item.label}
                          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-medium transition ${
                            active
                              ? 'border-[#5b121b] bg-[#f6eaec] text-[#5b121b]'
                              : 'border-[#e2dcd6] text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full border border-black/15"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}

                    <label
                      title="Chọn màu giấy tùy ý"
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[#c8aeb2] px-2.5 py-1.5 font-medium text-slate-700 hover:bg-[#f6eaec]/60"
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: draftBg.color }}
                      />
                      <span>Màu khác</span>
                      <input
                        type="color"
                        value={draftBg.color}
                        onChange={(e) => {
                          const c = e.target.value;
                          const light = isLightHexColor(c);
                          setDraftBg((prev) => ({
                            ...prev,
                            color: c,
                            preset: light ? 'whiteboard' : 'blackboard',
                          }));
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {/* Grid spacing & opacity */}
                {draftBg.gridType !== 'none' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-600">
                        <span>Cỡ dòng / ô lưới</span>
                        <span>{draftBg.gridSpacing}px</span>
                      </div>
                      <input
                        type="range"
                        min={16}
                        max={64}
                        step={4}
                        value={draftBg.gridSpacing}
                        onChange={(e) =>
                          setDraftBg((prev) => ({
                            ...prev,
                            gridSpacing: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#5b121b]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-medium text-slate-600">
                        <span>Độ đậm đường kẻ</span>
                        <span>{Math.round(draftBg.gridOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.6}
                        step={0.05}
                        value={draftBg.gridOpacity}
                        onChange={(e) =>
                          setDraftBg((prev) => ({
                            ...prev,
                            gridOpacity: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#5b121b]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Live Paper Preview */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#ece7e2] bg-[#faf8f6] p-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Xem trước giấy
                </div>
                <div
                  className="aspect-[3/4] w-32 overflow-hidden rounded-xl border border-[#d6cfc7] shadow-sm"
                  style={getPaperPreviewStyle(draftBg)}
                >
                  {draftBg.showA4Guides && (
                    <div className="mx-3 mt-3 h-full border-l border-rose-400/35" />
                  )}
                </div>
                <div className="mt-2 text-center text-[11px] font-medium text-slate-600">
                  {PAPER_GRID_OPTIONS.find((g) => g.id === draftBg.gridType)?.label} ·{' '}
                  {draftSpaceMode === 'a4-vertical' ? 'Khổ A4' : 'Vô cực'}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[#ece7e2] pt-4">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#4a1018] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5b121b]"
              >
                Tạo sổ & Bắt đầu viết
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onPointerDown={() => setConfirmDelete(null)}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#e5e0db] bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900">Xác nhận xóa</h3>
            <p className="mt-1.5 text-sm text-slate-600">{confirmDelete.label}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
