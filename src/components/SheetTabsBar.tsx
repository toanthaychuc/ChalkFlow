import React, { useState } from 'react';
import { FolderOpen, Plus, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

interface SheetTabsBarProps {
  onSelectSheet: (sheetId: string) => void;
  onAddSheet: () => void;
  onRenameSheet: (sheetId: string, newName: string) => void;
  onDeleteSheet: (sheetId: string) => void;
  onOpenLibrary: () => void;
}

export const SheetTabsBar: React.FC<SheetTabsBarProps> = ({
  onSelectSheet,
  onAddSheet,
  onRenameSheet,
  onDeleteSheet,
  onOpenLibrary,
}) => {
  const { sheetsMeta, activeSheetId, boardTitle, spaceMode, dashedMode } = useAppStore();
  const [editingSheetId, setEditingSheetId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const commitRename = (sheetId: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameSheet(sheetId, trimmed);
    }
    setEditingSheetId(null);
  };

  return (
    <footer
      data-chalkflow-ui="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="relative z-40 flex h-9 w-full shrink-0 items-end justify-between gap-2 border-t border-[#e5dfd9] bg-[#f5f2ee] px-2 pt-1 text-xs text-slate-700 select-none"
    >
      {/* Left: Sheet tabs + Add sheet button */}
      <div className="flex min-w-0 flex-1 items-end gap-0.5 overflow-x-auto">
        {sheetsMeta.map((sheet) => {
          const isActive = sheet.id === activeSheetId;
          const isEditing = editingSheetId === sheet.id;

          return (
            <div
              key={sheet.id}
              onClick={() => {
                if (!isEditing) onSelectSheet(sheet.id);
              }}
              onDoubleClick={() => {
                setEditingSheetId(sheet.id);
                setEditingName(sheet.name);
              }}
              title="Bấm để chuyển Sheet • Nháy đúp để đổi tên"
              className={`group relative flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-t-lg border px-3 transition ${
                isActive
                  ? 'border-[#dfd8d1] border-b-white bg-white font-semibold text-[#4a1018] shadow-xs'
                  : 'border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900'
              }`}
            >
              {isEditing ? (
                <input
                  type="text"
                  autoFocus
                  value={editingName}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={() => commitRename(sheet.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(sheet.id);
                    if (e.key === 'Escape') setEditingSheetId(null);
                  }}
                  className="w-24 rounded border border-[#5b121b] bg-white px-1 py-0.5 text-xs font-medium text-slate-900 focus:outline-none"
                />
              ) : (
                <span className="max-w-[140px] truncate">{sheet.name}</span>
              )}

              {sheetsMeta.length > 1 && !isEditing && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSheet(sheet.id);
                  }}
                  title="Xóa sheet này"
                  className="hidden h-4 w-4 items-center justify-center rounded text-slate-400 hover:bg-rose-100 hover:text-rose-600 group-hover:inline-flex"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddSheet}
          title="Thêm sheet mới"
          className="mb-0.5 ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-white hover:text-[#4a1018] hover:shadow-xs"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Right: Board title shortcut to Library + Mode indicator */}
      <div className="mb-1 flex shrink-0 items-center gap-2 text-[11px] text-slate-500">
        {dashedMode && (
          <span className="rounded bg-[#f6eaec] px-1.5 py-0.5 text-[10px] font-bold text-[#5b121b]">
            NÉT ĐỨT
          </span>
        )}
        <button
          type="button"
          onClick={onOpenLibrary}
          title="Mở Thư viện sổ & Project"
          className="flex items-center gap-1.5 rounded-md px-2 py-0.5 font-medium text-slate-600 transition hover:bg-white hover:text-[#4a1018]"
        >
          <FolderOpen size={12} />
          <span className="max-w-[150px] truncate">{boardTitle}</span>
          <span className="opacity-45">·</span>
          <span>{spaceMode === 'a4-vertical' ? 'A4' : 'Vô cực'}</span>
        </button>
      </div>
    </footer>
  );
};
