import React, { useEffect, useState } from 'react';
import { Bookmark, Search, Trash2, X } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../../types/scene';
import type { SnippetRecord } from '../../storage/db/database';
import { useAppStore } from '../../store/useAppStore';
import {
  getSlideMotionStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import {
  deleteSnippet,
  listSnippets,
  PRESET_SNIPPET_TAGS,
} from './snippetRepository';

interface SnippetsDrawerProps {
  open: boolean;
  refreshTick: number;
  onClose: () => void;
  onInsertSnippet: (snippet: SnippetRecord) => void;
}

export const SnippetsDrawer: React.FC<SnippetsDrawerProps> = ({
  open,
  refreshTick,
  onClose,
  onInsertSnippet,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [snippets, setSnippets] = useState<SnippetRecord[]>([]);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('Tất cả');

  useEffect(() => {
    if (!open) return;
    void listSnippets().then(setSnippets);
  }, [open, refreshTick]);

  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const allTags = Array.from(
    new Set([
      ...PRESET_SNIPPET_TAGS,
      ...snippets.flatMap((s) => s.tags),
    ])
  );

  const filtered = snippets.filter((s) => {
    const matchTag = activeTag === 'Tất cả' || s.tags.includes(activeTag);
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q));
    return matchTag && matchText;
  });

  const handleDelete = async (id: string) => {
    await deleteSnippet(id);
    setSnippets((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <aside
      data-chalkflow-ui="true"
      style={getSlideMotionStyle('left', visible, targetFps)}
      className={`fixed left-0 top-0 z-40 flex h-full w-80 max-w-[88vw] flex-col border-r shadow-2xl ${panelClass}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-current/15 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bookmark size={18} className="text-rose-400" />
          <h2 className="text-sm font-bold">Kho Công thức & Hình mẫu</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-current/10"
        >
          <X size={18} />
        </button>
      </div>

      <div className="space-y-2.5 border-b border-current/15 p-3">
        <div className="flex items-center gap-2 rounded-xl border border-current/15 bg-current/5 px-3 py-1.5">
          <Search size={15} className="opacity-55" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc thẻ..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['Tất cả', ...allTags].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeTag === tag
                  ? 'bg-[#6b1420] text-white'
                  : 'bg-current/10 opacity-75 hover:opacity-100'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-current/20 p-5 text-center text-xs opacity-70">
            Chưa có mẫu nào. Hãy dùng <strong>Lasso</strong> khoanh chọn công thức hoặc hình vẽ trên bảng rồi bấm <strong>Lưu vào Kho</strong>!
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-chalkflow-snippet', item.id);
              }}
              className="group overflow-hidden rounded-xl border border-current/15 bg-current/5 transition hover:border-[#9f1239]"
            >
              {item.thumbnailDataUrl && (
                <button
                  type="button"
                  onClick={() => onInsertSnippet(item)}
                  className="block w-full bg-neutral-900"
                  title="Bấm hoặc kéo thả vào bảng"
                >
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.title}
                    className="h-24 w-full object-contain"
                  />
                </button>
              )}
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => onInsertSnippet(item)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold">{item.title}</div>
                  {item.tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded bg-[#881337]/20 px-1.5 py-0.5 text-[10px] text-rose-300"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  title="Xóa mẫu"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-400 opacity-70 hover:bg-rose-500/15 hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
