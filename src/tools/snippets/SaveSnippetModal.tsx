import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BACKGROUND_PRESETS } from '../../types/scene';
import { useAppStore } from '../../store/useAppStore';
import {
  getModalBackdropStyle,
  getModalDialogStyle,
  useSlidePresence,
  useTargetFps,
} from '../../components/AnimatedSlidePopover';
import { PRESET_SNIPPET_TAGS } from './snippetRepository';

interface SaveSnippetModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (title: string, tags: string[]) => void;
}

export const SaveSnippetModal: React.FC<SaveSnippetModalProps> = ({
  open,
  onClose,
  onSave,
}) => {
  const { background } = useAppStore();
  const isDark = BACKGROUND_PRESETS[background.preset]?.isDark ?? true;

  const [title, setTitle] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Hình không gian']);
  const [customTag, setCustomTag] = useState('');
  const targetFps = useTargetFps();
  const { mounted, visible } = useSlidePresence(open, 200);

  if (!mounted) return null;

  const panelClass = isDark
    ? 'bg-neutral-900 border-white/15 text-neutral-100'
    : 'bg-white border-slate-900/15 text-slate-900';

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = () => {
    const extra = customTag
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const allTags = Array.from(new Set([...selectedTags, ...extra]));
    onSave(title.trim() || 'Mẫu công thức', allTags);
    setTitle('');
    setCustomTag('');
    onClose();
  };

  return (
    <div
      data-chalkflow-ui="true"
      style={getModalBackdropStyle(visible, targetFps)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onPointerDown={onClose}
    >
      <div
        style={getModalDialogStyle(visible, targetFps)}
        className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${panelClass}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold">Lưu vào Kho Ghi chú & Công thức</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-current/10"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold opacity-75">Tên mẫu</label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit();
              }}
              placeholder="Ví dụ: Công thức nguyên hàm từng phần"
              className="w-full rounded-xl border border-current/20 bg-current/5 px-3 py-2.5 text-sm outline-none focus:border-[#9f1239]"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-semibold opacity-75">Gắn thẻ (Tags)</label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_SNIPPET_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    selectedTags.includes(tag)
                      ? 'border-[#9f1239] bg-[#881337]/25 text-rose-300'
                      : 'border-current/15 opacity-75'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div>
            <input
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              placeholder="Thẻ khác (phân cách bằng dấu phẩy)..."
              className="w-full rounded-xl border border-current/20 bg-current/5 px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-current/15 px-4 font-semibold hover:bg-current/10"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[40px] rounded-xl bg-[#6b1420] px-5 font-semibold text-white hover:bg-[#821828]"
            >
              Lưu vào Kho
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
