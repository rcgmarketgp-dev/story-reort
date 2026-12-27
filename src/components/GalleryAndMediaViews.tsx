import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  Edit3,
  Eye,
  Search,
  Share2,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatJalaliShort, getTodayIso, toPersianDigits } from '../lib/jalali';
import { downloadStoryFiles, shareStories } from '../lib/shareStories';
import {
  ContentFolder,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
  StoryItem,
  StoryStatus,
} from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface GalleryAndMediaViewsProps {
  mode: 'gallery' | 'media';
  stories: StoryItem[];
  folders: ContentFolder[];
  onViewStories: (stories: StoryItem[], index: number) => void;
  onCreateStory: (payload: Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateStory: (storyId: string, patch: Partial<StoryItem>) => Promise<void>;
  onDeleteStory: (story: StoryItem) => void;
  onUploadFile: (file: File) => Promise<{ url: string; mediaType: 'image' | 'video' }>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const GalleryAndMediaViews: React.FC<GalleryAndMediaViewsProps> = ({
  mode,
  stories,
  folders,
  onViewStories,
  onCreateStory,
  onUpdateStory,
  onDeleteStory,
  onUploadFile,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StoryStatus | 'all'>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video'>('all');
  const [uploadingNew, setUploadingNew] = useState(false);
  const [editing, setEditing] = useState<StoryItem | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    return stories
      .filter((s) => (mode === 'media' ? Boolean(s.mediaUrl) : true))
      .filter((s) => statusFilter === 'all' || s.status === statusFilter)
      .filter((s) => mediaFilter === 'all' || s.mediaType === mediaFilter)
      .filter((s) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q) ||
          (s.headline || '').toLowerCase().includes(q)
        );
      });
  }, [stories, mode, statusFilter, mediaFilter, search]);

  const selectedStories = useMemo(
    () => filtered.filter((s) => selectedIds.has(s.id)),
    [filtered, selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const defaultFolderId = folders[0]?.id;
    if (!defaultFolderId) {
      onNotify('ابتدا یک پوشه بسازید تا فایل‌ها در آن ذخیره شوند.', 'error');
      return;
    }
    setUploadingNew(true);
    try {
      const today = getTodayIso();
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const uploaded = await onUploadFile(file);
        const cleanTitle =
          file.name.replace(/\.[^/.]+$/, '') || `فایل جدید ${toPersianDigits(i + 1)}`;
        await onCreateStory({
          folderId: defaultFolderId,
          date: today,
          title: cleanTitle,
          headline: '',
          caption: '',
          ctaText: '',
          hashtags: [],
          mediaUrl: uploaded.url,
          mediaType: uploaded.mediaType,
          category: 'عمومی',
          tags: [],
          status: 'draft',
          source: 'manual',
          order: stories.length + i,
          notes: '',
          scheduledAt: '',
          accentColor: '#536DFF',
        });
      }
      onNotify(`${toPersianDigits(fileList.length)} فایل اضافه شد.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در افزودن فایل.', 'error');
    } finally {
      setUploadingNew(false);
    }
  };

  const handleReplaceMedia = async (file: File | undefined) => {
    if (!file || !editing) return;
    setReplacing(true);
    try {
      const uploaded = await onUploadFile(file);
      setEditing({
        ...editing,
        mediaUrl: uploaded.url,
        mediaType: uploaded.mediaType,
      });
      onNotify('فایل جدید جایگزین شد. برای ثبت تغییر ذخیره کنید.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر فایل.', 'error');
    } finally {
      setReplacing(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await onUpdateStory(editing.id, {
      title: editing.title,
      date: editing.date,
      folderId: editing.folderId,
      status: editing.status,
      mediaUrl: editing.mediaUrl || '',
      mediaType: editing.mediaType,
      category: editing.category || 'عمومی',
    });
    setEditing(null);
    onNotify('تغییرات فایل ذخیره شد.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">
            {mode === 'gallery' ? 'گالری استوری‌ها' : 'کتابخانه رسانه‌ها'}
          </h1>
          <p className="mt-1 text-sm text-[#9299AD] tabular-nums">
            {toPersianDigits(filtered.length)} فایل ۹:۱۶
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141824] px-3.5 py-2.5 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 whitespace-nowrap"
            >
              {filtered.every((s) => selectedIds.has(s.id)) ? (
                <CheckSquare className="h-4 w-4 text-[#35D6C5]" />
              ) : (
                <Square className="h-4 w-4 text-[#9299AD]" />
              )}
              انتخاب همه
            </button>
          )}
          <input
            ref={addInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleAddFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploadingNew}
            onClick={() => addInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            {uploadingNew ? 'در حال آپلود...' : 'افزودن فایل'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#141824] border border-white/[0.07] p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9299AD]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو..."
            className="w-full rounded-xl bg-[#0B0D14] border border-white/10 pr-9 pl-3 py-2 text-xs text-[#F5F7FF]"
          />
        </div>
        {mode === 'gallery' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StoryStatus | 'all')}
            className="rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.keys(STATUS_LABELS) as StoryStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        )}
        <select
          value={mediaFilter}
          onChange={(e) => setMediaFilter(e.target.value as 'all' | 'image' | 'video')}
          className="rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
        >
          <option value="all">همه رسانه‌ها</option>
          <option value="image">فقط تصاویر</option>
          <option value="video">فقط ویدیوها</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141824] border border-dashed border-white/10 py-14 text-center space-y-3">
          <p className="text-sm text-[#9299AD]">فایلی برای نمایش یافت نشد.</p>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF]/20 px-4 py-2 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30"
          >
            <Upload className="h-3.5 w-3.5" />
            آپلود اولین فایل
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
          {filtered.map((story, idx) => {
            const isSelected = selectedIds.has(story.id);
            return (
              <div
                key={story.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#141824] transition-colors ${
                  isSelected
                    ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/30'
                    : 'border-white/10'
                }`}
              >
                <div className="relative story-aspect w-full overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onViewStories(filtered, idx)}
                    className="h-full w-full text-right"
                  >
                    <StoryMedia
                      src={story.mediaUrl}
                      alt={story.title}
                      mediaType={story.mediaType}
                      accentColor={story.accentColor}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/35" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(story.id);
                    }}
                    aria-label={isSelected ? 'لغو انتخاب' : 'انتخاب فایل'}
                    className={`absolute top-2.5 right-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#35D6C5] border-[#35D6C5] text-[#0B0D14]'
                        : 'bg-black/55 border-white/30 text-white hover:border-[#35D6C5]'
                    }`}
                  >
                    {isSelected && <Check className="h-4 w-4 stroke-[2.5]" />}
                  </button>
                  <span className="pointer-events-none absolute top-2.5 left-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Eye className="h-3.5 w-3.5" />
                  </span>
                  <div className="pointer-events-none absolute right-3 left-3 bottom-3 space-y-1">
                    <span className={`block text-xs font-medium ${STATUS_TEXT_COLORS[story.status]}`}>
                      {STATUS_LABELS[story.status]} · {formatJalaliShort(story.date)}
                    </span>
                    <p className="text-xs font-semibold text-white line-clamp-2">{story.title}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/[0.06] px-2 py-2">
                  <button
                    type="button"
                    onClick={() => void shareStories([story], onNotify)}
                    title="اشتراک‌گذاری"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#35D6C5] hover:bg-[#35D6C5]/10"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    اشتراک
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(story)}
                      title="تغییر فایل"
                      className="rounded-lg p-1.5 text-[#A8B8FF] hover:bg-white/5"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStory(story)}
                      title="حذف فایل"
                      className="rounded-lg p-1.5 text-[#FF6B7A] hover:bg-[#FF6B7A]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Bulk Share Bar */}
      {selectedStories.length > 0 && (
        <div className="fixed bottom-5 right-1/2 translate-x-1/2 z-40 flex flex-wrap items-center gap-3 rounded-2xl bg-[#141824]/95 backdrop-blur-md border border-[#35D6C5]/40 px-4 py-3 shadow-2xl">
          <span className="text-sm font-semibold text-[#F5F7FF] tabular-nums whitespace-nowrap">
            {toPersianDigits(selectedStories.length)} استوری انتخاب‌شده
          </span>
          <button
            type="button"
            onClick={() => void shareStories(selectedStories, onNotify)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5] px-4 py-2 text-xs font-semibold text-[#0B0D14] hover:brightness-110 whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" />
            اشتراک‌گذاری چندتایی
          </button>
          <button
            type="button"
            onClick={() => downloadStoryFiles(selectedStories, onNotify)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-white/5 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            دانلود فایل‌ها
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            aria-label="لغو انتخاب"
            className="rounded-xl p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Edit / Replace File Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl bg-[#141824] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F5F7FF]">تغییر و ویرایش فایل</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-4 rounded-xl bg-[#0B0D14] border border-white/[0.08] p-3">
              <div className="h-28 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10">
                <StoryMedia
                  src={editing.mediaUrl}
                  alt={editing.title}
                  mediaType={editing.mediaType}
                  accentColor={editing.accentColor}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    void handleReplaceMedia(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={replacing}
                  onClick={() => replaceInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#536DFF]/20 border border-[#536DFF]/40 px-3 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {replacing ? 'در حال آپلود...' : editing.mediaUrl ? 'جایگزینی فایل' : 'افزودن فایل'}
                </button>
                {editing.mediaUrl && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, mediaUrl: '' })}
                    className="flex items-center gap-1 text-xs text-[#FF6B7A] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف رسانه
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">نام فایل / عنوان</label>
              <input
                type="text"
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">پوشه</label>
                <select
                  value={editing.folderId}
                  onChange={(e) => setEditing({ ...editing, folderId: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                >
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">تاریخ</label>
                <input
                  type="date"
                  value={editing.date}
                  onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">وضعیت</label>
              <select
                value={editing.status}
                onChange={(e) => setEditing({ ...editing, status: e.target.value as StoryStatus })}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
              >
                {(Object.keys(STATUS_LABELS) as StoryStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl px-4 py-2 text-xs text-[#9299AD] hover:text-[#F5F7FF]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-xs font-semibold text-white"
              >
                ذخیره تغییرات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
