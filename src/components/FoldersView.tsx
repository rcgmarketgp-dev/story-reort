import React, { useMemo, useState } from 'react';
import {
  Archive,
  Download,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  X,
} from 'lucide-react';
import {
  addDays,
  formatJalaliRange,
  getCurrentJalaliYearMonth,
  getJalaliMonthBounds,
  getTodayIso,
  PERSIAN_MONTHS,
  toPersianDigits,
} from '../lib/jalali';
import {
  ContentFolder,
  FOLDER_TYPE_LABELS,
  FolderType,
  StoryItem,
} from '../types/storyflow';
import { FolderCard } from './FolderCard';

interface FoldersViewProps {
  folders: ContentFolder[];
  stories: StoryItem[];
  initialTypeFilter?: FolderType | 'all';
  showCreateModal: boolean;
  onSetShowCreateModal: (open: boolean) => void;
  onCreateFolder: (payload: {
    title: string;
    type: FolderType;
    startDate: string;
    endDate: string;
    description: string;
  }) => Promise<void>;
  onOpenFolder: (folder: ContentFolder) => void;
  onRenameFolder: (folder: ContentFolder) => void;
  onDuplicateFolder: (folder: ContentFolder) => void;
  onArchiveFolder: (folder: ContentFolder) => void;
  onDeleteFolder: (folder: ContentFolder) => void;
  onExportFolderZip?: (folder: ContentFolder) => void;
  onReorderFolders: (sourceId: string, targetId: string) => void;
}

export const FoldersView: React.FC<FoldersViewProps> = ({
  folders,
  stories,
  initialTypeFilter = 'all',
  showCreateModal,
  onSetShowCreateModal,
  onCreateFolder,
  onOpenFolder,
  onRenameFolder,
  onDuplicateFolder,
  onArchiveFolder,
  onDeleteFolder,
  onExportFolderZip,
  onReorderFolders,
}) => {
  const [typeFilter, setTypeFilter] = useState<FolderType | 'all'>(initialTypeFilter);
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, setViewMode] = useState<'gallery' | 'timeline'>('gallery');
  const [search, setSearch] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Create form state
  const today = getTodayIso();
  const currentJ = getCurrentJalaliYearMonth();
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<FolderType>('weekly');
  const [newStart, setNewStart] = useState(today);
  const [newEnd, setNewEnd] = useState(addDays(today, 6));
  const [selectedJMonth, setSelectedJMonth] = useState(currentJ.jm);
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const handleTypeSelect = (t: FolderType) => {
    setNewType(t);
    if (t === 'weekly') {
      setNewEnd(addDays(newStart, 6));
    } else if (t === 'biweekly') {
      setNewEnd(addDays(newStart, 13));
    } else if (t === 'monthly') {
      const bounds = getJalaliMonthBounds(currentJ.jy, selectedJMonth);
      setNewStart(bounds.startIso);
      setNewEnd(bounds.endIso);
    }
  };

  const handleMonthChange = (jm: number) => {
    setSelectedJMonth(jm);
    const bounds = getJalaliMonthBounds(currentJ.jy, jm);
    setNewStart(bounds.startIso);
    setNewEnd(bounds.endIso);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await onCreateFolder({
        title: newTitle.trim(),
        type: newType,
        startDate: newStart,
        endDate: newEnd < newStart ? newStart : newEnd,
        description: newDescription.trim(),
      });
      setNewTitle('');
      setNewDescription('');
      onSetShowCreateModal(false);
    } finally {
      setCreating(false);
    }
  };

  const filteredFolders = useMemo(() => {
    return folders
      .filter((f) => (showArchived ? f.archived : !f.archived))
      .filter((f) => typeFilter === 'all' || f.type === typeFilter)
      .filter((f) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          f.title.toLowerCase().includes(q) ||
          (f.description || '').toLowerCase().includes(q)
        );
      });
  }, [folders, showArchived, typeFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">پوشه‌های محتوا</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            مجموعه‌های هفتگی، دوهفته‌ای و ماهانه
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSetShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap"
        >
          <FolderPlus className="h-4 w-4" />
          ایجاد پوشه جدید
        </button>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl bg-[#141824] border border-white/[0.07] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'weekly', 'biweekly', 'monthly', 'custom'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-[#536DFF] text-white'
                  : 'text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]'
              }`}
            >
              {t === 'all' ? 'همه مجموعه‌ها' : FOLDER_TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9299AD]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در پوشه‌ها..."
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 pr-9 pl-3 py-1.5 text-xs text-[#F5F7FF] placeholder-[#9299AD]/70 focus:border-[#536DFF] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap ${
              showArchived
                ? 'bg-[#8A5CFF]/20 border-[#8A5CFF]/40 text-[#C4ADFF]'
                : 'border-white/10 text-[#9299AD] hover:text-[#F5F7FF]'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            بایگانی
          </button>

          <div className="flex items-center rounded-xl bg-[#0B0D14] p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              title="نمای گالری"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'gallery' ? 'bg-[#1B2130] text-[#F5F7FF]' : 'text-[#9299AD]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              title="نمای خط زمانی"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'timeline' ? 'bg-[#1B2130] text-[#F5F7FF]' : 'text-[#9299AD]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Folder Cards or Timeline */}
      {filteredFolders.length === 0 ? (
        <div className="rounded-2xl bg-[#141824] border border-dashed border-white/10 py-14 px-6 text-center space-y-3">
          <p className="text-sm text-[#9299AD]">
            {showArchived
              ? 'هیچ پوشه بایگانی‌شده‌ای وجود ندارد.'
              : 'پوشه‌ای مطابق فیلتر انتخابی پیدا نشد.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={() => onSetShowCreateModal(true)}
              className="rounded-xl bg-[#536DFF]/20 px-4 py-2 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 transition-colors"
            >
              ساخت اولین پوشه
            </button>
          )}
        </div>
      ) : viewMode === 'gallery' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredFolders.map((folder) => (
            <FolderCard
              key={folder.id}
              folder={folder}
              stories={stories}
              draggable
              onDragStart={(_e, id) => setDraggingId(id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(_e, targetId) => {
                if (draggingId && draggingId !== targetId) {
                  onReorderFolders(draggingId, targetId);
                }
                setDraggingId(null);
              }}
              onOpen={onOpenFolder}
              onRename={onRenameFolder}
              onDuplicate={onDuplicateFolder}
              onArchive={onArchiveFolder}
              onDelete={onDeleteFolder}
              onExportZip={onExportFolderZip}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#141824] border border-white/[0.07] divide-y divide-white/[0.06]">
          {filteredFolders.map((f) => {
            const count = stories.filter((s) => s.folderId === f.id).length;
            const pub = stories.filter((s) => s.folderId === f.id && s.status === 'published').length;
            const pct = count > 0 ? Math.round((pub / count) * 100) : 0;
            return (
              <div
                key={f.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenFolder(f)}
                    className="text-sm font-semibold text-[#F5F7FF] hover:text-[#35D6C5] transition-colors"
                  >
                    {f.title}
                  </button>
                  <p className="mt-1 text-xs text-[#9299AD] tabular-nums">
                    {FOLDER_TYPE_LABELS[f.type]} · {formatJalaliRange(f.startDate, f.endDate)} ·{' '}
                    {toPersianDigits(count)} استوری
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-32">
                    <div className="flex justify-between text-xs text-[#9299AD] mb-1 tabular-nums">
                      <span>پیشرفت</span>
                      <span>{toPersianDigits(pct)}٪</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#35D6C5]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {onExportFolderZip && (
                    <button
                      type="button"
                      onClick={() => onExportFolderZip(f)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#35D6C5]/15 px-3 py-1.5 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/25 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ZIP
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenFolder(f)}
                    className="rounded-lg bg-[#536DFF]/15 px-3 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/25 transition-colors"
                  >
                    باز کردن
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Folder Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg rounded-2xl bg-[#141824] border border-white/10 p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F5F7FF]">ایجاد پوشه محتوای جدید</h2>
              <button
                type="button"
                onClick={() => onSetShowCreateModal(false)}
                className="rounded-lg p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9299AD]">عنوان پوشه</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثلاً: کمپین هفتگی معرفی دستگاه‌های برش لیزر"
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#9299AD]">نوع بازه زمانی</label>
              <div className="grid grid-cols-2 gap-2">
                {(['weekly', 'biweekly', 'monthly', 'custom'] as FolderType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeSelect(t)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                      newType === t
                        ? 'border-[#536DFF] bg-[#536DFF]/15 text-[#F5F7FF]'
                        : 'border-white/10 bg-[#0B0D14] text-[#9299AD] hover:text-[#F5F7FF]'
                    }`}
                  >
                    {FOLDER_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            {newType === 'monthly' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9299AD]">
                  انتخاب ماه شمسی ({toPersianDigits(currentJ.jy)})
                </label>
                <select
                  value={selectedJMonth}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                >
                  {PERSIAN_MONTHS.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m} {toPersianDigits(currentJ.jy)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9299AD]">تاریخ شروع (میلادی)</label>
                  <input
                    type="date"
                    value={newStart}
                    onChange={(e) => {
                      setNewStart(e.target.value);
                      if (newType === 'weekly') setNewEnd(addDays(e.target.value, 6));
                      if (newType === 'biweekly') setNewEnd(addDays(e.target.value, 13));
                    }}
                    className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9299AD]">تاریخ پایان (میلادی)</label>
                  <input
                    type="date"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    disabled={newType !== 'custom'}
                    className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] disabled:opacity-60 focus:border-[#536DFF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <p className="text-xs text-[#35D6C5] tabular-nums">
              بازه شمسی: {formatJalaliRange(newStart, newEnd)}
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9299AD]">توضیحات اختیاری</label>
              <textarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="هدف کمپین یا یادداشت تیم بازاریابی..."
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => onSetShowCreateModal(false)}
                className="rounded-xl px-4 py-2 text-sm text-[#9299AD] hover:text-[#F5F7FF]"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60"
              >
                {creating ? 'در حال ایجاد...' : 'ایجاد پوشه'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
