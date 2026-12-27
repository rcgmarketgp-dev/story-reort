import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  CalendarPlus,
  Check,
  CheckSquare,
  Clock,
  Copy,
  CopyPlus,
  Cpu,
  Download,
  Edit3,
  Eye,
  FolderOutput,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Send,
  Share2,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportFolderAsZip } from '../lib/exportFolderZip';
import { submitStoryReview } from '../lib/firestoreService';
import { downloadStoryFiles, shareStories } from '../lib/shareStories';
import { getVisibleTags } from '../lib/storyTemplate';
import { ROLE_PERMISSIONS, TeamRole } from '../lib/teamRbac';
import {
  addDays,
  formatJalaliLong,
  formatJalaliRange,
  getDatesBetween,
  getPersianWeekday,
  toPersianDigits,
} from '../lib/jalali';
import {
  ContentFolder,
  DEMO_IMAGES,
  ReviewDecision,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
  StoryItem,
  StoryStatus,
} from '../types/storyflow';
import { BrandTemplateEditorModal } from './BrandTemplateEditorModal';
import { DayAnalyzerModal, SuggestedMachineItem } from './DayAnalyzerModal';
import { StoryMedia } from './StoryMedia';
import { StoryReviewModal } from './StoryReviewModal';

interface DailyWorkspaceViewProps {
  folder: ContentFolder;
  allFolders: ContentFolder[];
  stories: StoryItem[];
  dailyTarget: number;
  currentUserUid: string;
  currentUserName: string;
  activeRole: TeamRole;
  onBack: () => void;
  onCreateStory: (payload: Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateStory: (storyId: string, patch: Partial<StoryItem>) => Promise<void>;
  onStoryLocalPatch: (storyId: string, patch: Partial<StoryItem>) => void;
  onDeleteStory: (story: StoryItem) => void;
  onDuplicateStory: (story: StoryItem) => Promise<void>;
  onQueuePublish: (story: StoryItem) => Promise<void>;
  onBulkQueuePublish: (stories: StoryItem[]) => Promise<void>;
  onBulkApprove: (stories: StoryItem[]) => Promise<void>;
  onBulkDelete: (stories: StoryItem[], onDone?: () => void) => void;
  onViewStories: (stories: StoryItem[], index: number) => void;
  onUploadFile: (file: File) => Promise<{ url: string; mediaType: 'image' | 'video' }>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const DailyWorkspaceView: React.FC<DailyWorkspaceViewProps> = ({
  folder,
  allFolders,
  stories,
  dailyTarget,
  currentUserUid,
  currentUserName,
  activeRole,
  onBack,
  onCreateStory,
  onUpdateStory,
  onStoryLocalPatch,
  onDeleteStory,
  onDuplicateStory,
  onQueuePublish,
  onBulkQueuePublish,
  onBulkApprove,
  onBulkDelete,
  onViewStories,
  onUploadFile,
  onNotify,
}) => {
  const perms = ROLE_PERMISSIONS[activeRole];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StoryStatus | 'all'>('all');
  const [uploadingDate, setUploadingDate] = useState<string | null>(null);
  const [editingStory, setEditingStory] = useState<StoryItem | null>(null);
  const [templateStory, setTemplateStory] = useState<StoryItem | null>(null);
  const [replacingMedia, setReplacingMedia] = useState(false);
  const [reviewingStory, setReviewingStory] = useState<StoryItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [extraDates, setExtraDates] = useState<string[]>([]);
  const [newDateValue, setNewDateValue] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  // Drag & drop state for story reordering and moving between days
  const [draggedStoryId, setDraggedStoryId] = useState<string | null>(null);
  const [dropTargetDate, setDropTargetDate] = useState<string | null>(null);
  const [dropTargetStoryId, setDropTargetStoryId] = useState<string | null>(null);

  // Clone entire day modal
  const [cloneDayModal, setCloneDayModal] = useState<{
    sourceDate: string;
    targetDate: string;
    targetFolderId: string;
  } | null>(null);
  const [cloneBusy, setCloneBusy] = useState(false);

  // Bulk move modal
  const [bulkMoveModal, setBulkMoveModal] = useState<{
    targetDate: string;
    targetFolderId: string;
  } | null>(null);

  // Inline thumbnail comment popover
  const [inlineCommentStoryId, setInlineCommentStoryId] = useState<string | null>(null);
  const [inlineCommentText, setInlineCommentText] = useState('');
  const [inlineCommentDecision, setInlineCommentDecision] = useState<ReviewDecision>('comment');
  const [inlineCommentBusy, setInlineCommentBusy] = useState(false);

  // Daily Content Analyzer modal
  const [analyzerDate, setAnalyzerDate] = useState<string | null>(null);

  // Folder batch ZIP export state
  const [zipExporting, setZipExporting] = useState(false);
  const [zipLabel, setZipLabel] = useState('');

  // Per-card overflow actions menu
  const [openMenuStoryId, setOpenMenuStoryId] = useState<string | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);

  const dates = useMemo(() => {
    const base = getDatesBetween(folder.startDate, folder.endDate);
    const storyDates = stories.filter((s) => s.folderId === folder.id).map((s) => s.date);
    return Array.from(new Set([...base, ...storyDates, ...extraDates])).sort();
  }, [folder.startDate, folder.endDate, folder.id, stories, extraDates]);

  const allFolderStories = useMemo(
    () => stories.filter((s) => s.folderId === folder.id),
    [stories, folder.id]
  );

  const folderStories = useMemo(() => {
    return allFolderStories
      .filter((s) => statusFilter === 'all' || s.status === statusFilter)
      .filter((s) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          (s.headline || '').toLowerCase().includes(q) ||
          (s.caption || '').toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q)
        );
      });
  }, [allFolderStories, statusFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectDay = (dayStories: StoryItem[]) => {
    const allSelected =
      dayStories.length > 0 && dayStories.every((s) => selectedIds.has(s.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      dayStories.forEach((s) => {
        if (allSelected) next.delete(s.id);
        else next.add(s.id);
      });
      return next;
    });
  };

  const toggleSelectAllFolder = () => {
    const allSelected =
      folderStories.length > 0 && folderStories.every((s) => selectedIds.has(s.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(folderStories.map((s) => s.id)));
    }
  };

  const selectedStories = useMemo(
    () => folderStories.filter((s) => selectedIds.has(s.id)),
    [folderStories, selectedIds]
  );

  const handleExportFolderZip = async () => {
    if (allFolderStories.length === 0) {
      onNotify('این پوشه هنوز استوری برای خروجی ZIP ندارد.', 'error');
      return;
    }
    setZipExporting(true);
    setZipLabel('آماده‌سازی...');
    try {
      const res = await exportFolderAsZip(folder, stories, (p) => {
        setZipLabel(`${toPersianDigits(p.done)}/${toPersianDigits(p.total)}`);
      });
      onNotify(
        `آرشیو ZIP با ${toPersianDigits(res.dayCount)} پوشه روزانه و ${toPersianDigits(res.fileCount)} فایل دانلود شد.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ساخت فایل ZIP.', 'error');
    } finally {
      setZipExporting(false);
      setZipLabel('');
    }
  };

  const handleAddExtraDate = () => {
    if (!newDateValue) return;
    setExtraDates((prev) => (prev.includes(newDateValue) ? prev : [...prev, newDateValue]));
    setNewDateValue('');
    onNotify('روز جدید به این پوشه اضافه شد.', 'success');
  };

  const handleFilesForDate = async (date: string, fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (!perms.canCreateOrEdit) {
      onNotify('نقش فعال شما اجازه آپلود یا ویرایش ندارد.', 'error');
      return;
    }
    setUploadingDate(date);
    const existingCount = allFolderStories.filter((s) => s.date === date).length;
    try {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const uploaded = await onUploadFile(file);
        const cleanTitle =
          file.name.replace(/\.[^/.]+$/, '') || `استوری ${toPersianDigits(existingCount + i + 1)}`;
        await onCreateStory({
          folderId: folder.id,
          date,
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
          order: existingCount + i,
          notes: '',
          scheduledAt: '',
          accentColor: '#536DFF',
        });
      }
      onNotify(`${toPersianDigits(fileList.length)} فایل با موفقیت آپلود و اضافه شد.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در آپلود فایل.', 'error');
    } finally {
      setUploadingDate(null);
    }
  };

  // Drag & drop reorder within day OR move across days
  const handleDropOnStory = async (targetStory: StoryItem, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggedStoryId || e.dataTransfer.getData('text/story-id');
    setDraggedStoryId(null);
    setDropTargetStoryId(null);
    setDropTargetDate(null);
    if (!sourceId || sourceId === targetStory.id) return;
    if (!perms.canCreateOrEdit) {
      onNotify('نقش فعال شما اجازه جابه‌جایی ندارد.', 'error');
      return;
    }

    const source = allFolderStories.find((s) => s.id === sourceId);
    if (!source) return;

    const targetDayStories = allFolderStories
      .filter((s) => s.date === targetStory.date && s.id !== sourceId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const insertIdx = targetDayStories.findIndex((s) => s.id === targetStory.id);
    const updatedList = [...targetDayStories];
    updatedList.splice(insertIdx < 0 ? updatedList.length : insertIdx, 0, {
      ...source,
      date: targetStory.date,
    });

    await Promise.all(
      updatedList.map((item, idx) =>
        onUpdateStory(item.id, {
          date: targetStory.date,
          order: idx,
        })
      )
    );
    if (source.date !== targetStory.date) {
      onNotify(`استوری به ${formatJalaliLong(targetStory.date)} منتقل شد.`, 'success');
    }
  };

  const handleDropOnDay = async (targetDate: string, e: React.DragEvent) => {
    e.preventDefault();
    setDropTargetDate(null);
    setDropTargetStoryId(null);

    // Priority 1: dragging an existing Story card across days
    const sourceId = draggedStoryId || e.dataTransfer.getData('text/story-id');
    if (sourceId) {
      setDraggedStoryId(null);
      if (!perms.canCreateOrEdit) {
        onNotify('نقش فعال شما اجازه جابه‌جایی ندارد.', 'error');
        return;
      }
      const source = allFolderStories.find((s) => s.id === sourceId);
      if (!source || source.date === targetDate) return;
      const targetCount = allFolderStories.filter((s) => s.date === targetDate).length;
      await onUpdateStory(source.id, { date: targetDate, order: targetCount });
      onNotify(`«${source.title}» به ${formatJalaliLong(targetDate)} منتقل شد.`, 'success');
      return;
    }

    // Priority 2: dropping files from desktop
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFilesForDate(targetDate, e.dataTransfer.files);
    }
  };

  const sortDayByTime = async (dayStories: StoryItem[]) => {
    const sorted = [...dayStories].sort((a, b) =>
      (a.scheduledAt || '99:99').localeCompare(b.scheduledAt || '99:99')
    );
    await Promise.all(sorted.map((s, idx) => onUpdateStory(s.id, { order: idx })));
    onNotify('استوری‌های این روز بر اساس ساعت مرتب شدند.', 'success');
  };

  const moveStory = async (dayStories: StoryItem[], idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= dayStories.length) return;
    const a = dayStories[idx];
    const b = dayStories[swapIdx];
    await Promise.all([
      onUpdateStory(a.id, { order: swapIdx }),
      onUpdateStory(b.id, { order: idx }),
    ]);
  };

  const handleConfirmCloneDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneDayModal) return;
    const sourceStories = allFolderStories
      .filter((s) => s.date === cloneDayModal.sourceDate)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (sourceStories.length === 0) return;

    setCloneBusy(true);
    try {
      const existingTargetCount = stories.filter(
        (s) => s.folderId === cloneDayModal.targetFolderId && s.date === cloneDayModal.targetDate
      ).length;
      for (let i = 0; i < sourceStories.length; i++) {
        const s = sourceStories[i];
        await onCreateStory({
          folderId: cloneDayModal.targetFolderId,
          date: cloneDayModal.targetDate,
          title: s.title,
          headline: s.headline || '',
          caption: s.caption || '',
          ctaText: s.ctaText || '',
          hashtags: s.hashtags || [],
          mediaUrl: s.mediaUrl || '',
          mediaType: s.mediaType,
          category: s.category || 'عمومی',
          tags: s.tags || [],
          status: 'draft',
          source: s.source,
          order: existingTargetCount + i,
          notes: s.notes || '',
          scheduledAt: s.scheduledAt || '',
          watermarkText: s.watermarkText || '',
          watermarkPosition: s.watermarkPosition || 'top-left',
          accentColor: s.accentColor || '#536DFF',
        });
      }
      if (
        cloneDayModal.targetFolderId === folder.id &&
        !dates.includes(cloneDayModal.targetDate)
      ) {
        setExtraDates((prev) => [...prev, cloneDayModal.targetDate]);
      }
      onNotify(
        `${toPersianDigits(sourceStories.length)} استوری به ${formatJalaliLong(cloneDayModal.targetDate)} کپی شد.`,
        'success'
      );
      setCloneDayModal(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در کپی کل روز.', 'error');
    } finally {
      setCloneBusy(false);
    }
  };

  const handleConfirmBulkMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkMoveModal || selectedStories.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedStories.map((s) =>
          onUpdateStory(s.id, {
            ...(bulkMoveModal.targetDate ? { date: bulkMoveModal.targetDate } : {}),
            folderId: bulkMoveModal.targetFolderId,
          })
        )
      );
      if (
        bulkMoveModal.targetFolderId === folder.id &&
        bulkMoveModal.targetDate &&
        !dates.includes(bulkMoveModal.targetDate)
      ) {
        setExtraDates((prev) => [...prev, bulkMoveModal.targetDate]);
      }
      onNotify(`${toPersianDigits(selectedStories.length)} استوری منتقل شد.`, 'success');
      setSelectedIds(new Set());
      setBulkMoveModal(null);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleInlineCommentSubmit = async (story: StoryItem, e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineCommentText.trim()) return;
    if (inlineCommentDecision === 'approved' && !perms.canApproveOrReject) {
      onNotify('نقش فعال شما اجازه تأیید استوری ندارد.', 'error');
      return;
    }
    setInlineCommentBusy(true);
    try {
      await submitStoryReview({
        storyId: story.id,
        storyOwnerId: story.ownerId,
        authorUid: currentUserUid,
        authorName: currentUserName,
        decision: inlineCommentDecision,
        comment: inlineCommentText.trim(),
      });
      const patch: Partial<StoryItem> = {
        lastReviewNote: inlineCommentText.trim(),
        lastReviewerName: currentUserName,
        ...(inlineCommentDecision === 'approved'
          ? { status: 'approved' }
          : inlineCommentDecision === 'needs_revision'
            ? { status: 'needs_revision' }
            : {}),
      };
      onStoryLocalPatch(story.id, patch);
      setInlineCommentText('');
      setInlineCommentStoryId(null);
      onNotify('نظر شما روی استوری ثبت شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت نظر.', 'error');
    } finally {
      setInlineCommentBusy(false);
    }
  };

  const handleAddSuggestedMachine = async (item: SuggestedMachineItem) => {
    if (!analyzerDate) return;
    const count = allFolderStories.filter((s) => s.date === analyzerDate).length;
    await onCreateStory({
      folderId: folder.id,
      date: analyzerDate,
      title: `معرفی ${item.machineName}`,
      headline: item.headline,
      caption: item.caption,
      ctaText: item.ctaText,
      hashtags: [`#${item.machineName.replace(/\s+/g, '_')}`, '#RCG', '#برش_MDF', '#ماشین_آلات_چوب'],
      mediaUrl: item.imageKey ? DEMO_IMAGES[item.imageKey] : '',
      mediaType: 'image',
      category: item.category,
      tags: [item.angle],
      status: 'draft',
      source: 'ai',
      order: count,
      notes: item.reason,
      scheduledAt: '',
      watermarkText: '@rcg.wood',
      watermarkPosition: 'top-left',
      accentColor: item.accentColor || '#D4A373',
    });
  };

  const handleReplaceMediaInModal = async (file: File | undefined) => {
    if (!file || !editingStory) return;
    setReplacingMedia(true);
    try {
      const uploaded = await onUploadFile(file);
      setEditingStory({
        ...editingStory,
        mediaUrl: uploaded.url,
        mediaType: uploaded.mediaType,
      });
      onNotify('فایل جدید جایگزین شد. برای نهایی‌سازی ذخیره کنید.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در جایگزینی فایل.', 'error');
    } finally {
      setReplacingMedia(false);
    }
  };

  const saveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory) return;
    await onUpdateStory(editingStory.id, {
      title: editingStory.title,
      folderId: editingStory.folderId,
      date: editingStory.date,
      mediaUrl: editingStory.mediaUrl || '',
      mediaType: editingStory.mediaType,
      headline: editingStory.headline,
      caption: editingStory.caption,
      ctaText: editingStory.ctaText,
      category: editingStory.category,
      notes: editingStory.notes,
      status: editingStory.status,
      scheduledAt: editingStory.scheduledAt,
      watermarkText: editingStory.watermarkText,
      tags: editingStory.tags,
      hashtags: editingStory.hashtags,
    });
    setEditingStory(null);
    onNotify('تغییرات فایل و استوری ذخیره شد.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-[#9299AD] hover:text-[#35D6C5] transition-colors mb-1"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            بازگشت به پوشه‌ها
          </button>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">{folder.title}</h1>
          <p className="text-xs text-[#9299AD] tabular-nums">
            {formatJalaliRange(folder.startDate, folder.endDate)} ·{' '}
            {toPersianDigits(folderStories.length)} استوری در{' '}
            {toPersianDigits(dates.length)} روز
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9299AD]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در استوری‌های این پوشه..."
              className="rounded-xl bg-[#141824] border border-white/10 pr-9 pl-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none w-52"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StoryStatus | 'all')}
            className="rounded-xl bg-[#141824] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.keys(STATUS_LABELS) as StoryStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#141824] border border-white/10 p-1">
            <input
              type="date"
              value={newDateValue}
              onChange={(e) => setNewDateValue(e.target.value)}
              className="bg-transparent px-2 py-1 text-xs text-[#F5F7FF] focus:outline-none"
            />
            <button
              type="button"
              disabled={!newDateValue}
              onClick={handleAddExtraDate}
              className="inline-flex items-center gap-1 rounded-lg bg-[#536DFF]/20 px-2.5 py-1 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 disabled:opacity-40 whitespace-nowrap"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              افزودن روز
            </button>
          </div>
          <button
            type="button"
            disabled={zipExporting || allFolderStories.length === 0}
            onClick={() => void handleExportFolderZip()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/40 px-3.5 py-2 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {zipExporting ? `در حال فشرده‌سازی (${zipLabel})` : 'دانلود ZIP پوشه'}
          </button>
          {folderStories.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAllFolder}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141824] px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 whitespace-nowrap"
            >
              {folderStories.every((s) => selectedIds.has(s.id)) ? (
                <CheckSquare className="h-3.5 w-3.5 text-[#35D6C5]" />
              ) : (
                <Square className="h-3.5 w-3.5 text-[#9299AD]" />
              )}
              انتخاب همه
            </button>
          )}
        </div>
      </div>

      {/* Daily Sections */}
      <div className="space-y-6">
        {dates.map((date) => {
          const dayStories = folderStories
            .filter((s) => s.date === date)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          const publishedToday = dayStories.filter((s) => s.status === 'published').length;
          const isDayDropActive = dropTargetDate === date;

          return (
            <section
              key={date}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropTargetDate !== date) setDropTargetDate(date);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDropTargetDate(null);
                }
              }}
              onDrop={(e) => void handleDropOnDay(date, e)}
              className={`rounded-2xl bg-[#141824] border p-5 space-y-4 transition-colors ${
                isDayDropActive
                  ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/25'
                  : 'border-white/[0.07]'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/[0.06] pb-3.5">
                <div>
                  <h2 className="text-base font-semibold text-[#F5F7FF] tabular-nums flex items-center gap-2">
                    {formatJalaliLong(date)}
                    {isDayDropActive && (
                      <span className="text-xs font-medium text-[#35D6C5]">
                        رها کنید تا به این روز منتقل شود
                      </span>
                    )}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#9299AD] tabular-nums">
                    {getPersianWeekday(date)} · {toPersianDigits(dayStories.length)} استوری ·{' '}
                    {toPersianDigits(publishedToday)} منتشرشده
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAnalyzerDate(date)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A5CFF]/15 border border-[#8A5CFF]/35 px-3 py-2 text-xs font-medium text-[#D5C3FF] hover:bg-[#8A5CFF]/25 transition-colors whitespace-nowrap"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    تحلیل و پیشنهاد دستگاه
                  </button>
                  {dayStories.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => void sortDayByTime(dayStories)}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-2.5 py-2 text-xs text-[#9299AD] hover:text-[#F5F7FF] hover:border-white/25 whitespace-nowrap"
                        title="مرتب‌سازی بر اساس ساعت"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        مرتب‌سازی ساعت
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCloneDayModal({
                            sourceDate: date,
                            targetDate: addDays(date, 1),
                            targetFolderId: folder.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 whitespace-nowrap"
                      >
                        <CopyPlus className="h-3.5 w-3.5 text-[#35D6C5]" />
                        کپی کل روز
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSelectDay(dayStories)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 transition-colors whitespace-nowrap"
                      >
                        {dayStories.every((s) => selectedIds.has(s.id)) ? (
                          <CheckSquare className="h-3.5 w-3.5 text-[#35D6C5]" />
                        ) : (
                          <Square className="h-3.5 w-3.5 text-[#9299AD]" />
                        )}
                        انتخاب روز
                      </button>
                    </>
                  )}
                  <input
                    ref={(el) => {
                      fileInputRefs.current[date] = el;
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleFilesForDate(date, e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingDate === date || !perms.canCreateOrEdit}
                    onClick={() => fileInputRefs.current[date]?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF]/15 px-3.5 py-2 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/25 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDate === date ? 'در حال آپلود...' : 'آپلود چندتایی'}
                  </button>
                  <button
                    type="button"
                    disabled={!perms.canCreateOrEdit}
                    onClick={() =>
                      void onCreateStory({
                        folderId: folder.id,
                        date,
                        title: `استوری جدید ${toPersianDigits(dayStories.length + 1)}`,
                        headline: '',
                        caption: '',
                        ctaText: '',
                        hashtags: [],
                        mediaUrl: '',
                        mediaType: 'image',
                        category: 'عمومی',
                        tags: [],
                        status: 'draft',
                        source: 'manual',
                        order: dayStories.length,
                        notes: '',
                        scheduledAt: '',
                        accentColor: '#D4A373',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-white/5 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    کارت متنی
                  </button>
                </div>
              </div>

              {dayStories.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInputRefs.current[date]?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0E111B]/60 py-8 text-center text-xs text-[#9299AD] hover:border-[#536DFF]/40 hover:text-[#F5F7FF] transition-colors"
                >
                  <Upload className="h-5 w-5 mb-2 opacity-70" />
                  فایل یا استوری دیگری را اینجا رها کنید
                </button>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {dayStories.map((story, idx) => {
                    const isSelected = selectedIds.has(story.id);
                    const isCardDrop = dropTargetStoryId === story.id;
                    const inlineOpen = inlineCommentStoryId === story.id;

                    return (
                      <div
                        key={story.id}
                        draggable={perms.canCreateOrEdit}
                        onDragStart={(e) => {
                          setDraggedStoryId(story.id);
                          e.dataTransfer.setData('text/story-id', story.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggedStoryId(null);
                          setDropTargetStoryId(null);
                          setDropTargetDate(null);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (draggedStoryId && draggedStoryId !== story.id) {
                            setDropTargetStoryId(story.id);
                          }
                        }}
                        onDrop={(e) => void handleDropOnStory(story, e)}
                        className={`relative group flex flex-col rounded-2xl bg-[#0B0D14] border transition-all duration-200 ${
                          draggedStoryId === story.id
                            ? 'opacity-45 scale-95 border-[#D4A373]'
                            : isCardDrop
                              ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/40'
                              : isSelected
                                ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/30'
                                : 'border-white/[0.08] hover:border-[#D4A373]/45 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/35'
                        }`}
                      >
                        <div className="relative story-aspect w-full overflow-hidden rounded-t-2xl bg-[#141824]">
                          <button
                            type="button"
                            onClick={() => onViewStories(dayStories, idx)}
                            className="h-full w-full text-right"
                          >
                            <StoryMedia
                              src={story.mediaUrl}
                              alt={story.title}
                              mediaType={story.mediaType}
                              accentColor={story.accentColor}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40" />
                          </button>

                          {/* Top right: Select + Drag Handle */}
                          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(story.id);
                              }}
                              aria-label={isSelected ? 'لغو انتخاب استوری' : 'انتخاب استوری'}
                              className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
                                isSelected
                                  ? 'bg-[#35D6C5] border-[#35D6C5] text-[#0B0D14]'
                                  : 'bg-black/55 border-white/30 text-white hover:border-[#35D6C5]'
                              }`}
                            >
                              {isSelected && <Check className="h-4 w-4 stroke-[2.5]" />}
                            </button>
                            {perms.canCreateOrEdit && (
                              <span
                                title="بکشید تا جابه‌جا شود"
                                className="flex h-6 w-6 cursor-grab items-center justify-center rounded-lg bg-black/50 text-white/75 hover:text-white"
                              >
                                <GripVertical className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>

                          {/* Top left: Status + Inline Comment Bubble */}
                          <div className="absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1">
                            <span
                              className={`text-xs font-medium drop-shadow ${STATUS_TEXT_COLORS[story.status]}`}
                            >
                              {STATUS_LABELS[story.status]}
                            </span>
                            {story.scheduledAt && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-xs text-white/90 tabular-nums">
                                <Clock className="h-3 w-3 text-[#35D6C5]" />
                                {story.scheduledAt.slice(0, 5)}
                              </span>
                            )}
                          </div>

                          {/* Bottom thumbnail caption + inline comment trigger */}
                          <div className="absolute right-2.5 left-2.5 bottom-2.5 flex items-end justify-between gap-2">
                            <p className="pointer-events-none text-xs font-semibold text-white line-clamp-2 leading-snug">
                              {story.title}
                            </p>
                            {perms.canComment && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInlineCommentStoryId(inlineOpen ? null : story.id);
                                  setInlineCommentText('');
                                  setInlineCommentDecision('comment');
                                }}
                                title="ثبت نظر سریع روی تصویر"
                                className={`shrink-0 flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur-sm transition-colors ${
                                  story.lastReviewNote
                                    ? 'bg-[#F5B951]/25 border-[#F5B951]/60 text-[#F5B951]'
                                    : 'bg-black/55 border-white/25 text-white hover:border-[#35D6C5]'
                                }`}
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Inline comment popover right over thumbnail */}
                          {inlineOpen && (
                            <form
                              onClick={(e) => e.stopPropagation()}
                              onSubmit={(e) => void handleInlineCommentSubmit(story, e)}
                              className="absolute inset-x-2 bottom-2 z-30 rounded-xl bg-[#141824]/95 border border-[#35D6C5]/40 p-2.5 space-y-2 shadow-2xl backdrop-blur-md"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-[#F5F7FF]">
                                  نظر سریع
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setInlineCommentStoryId(null)}
                                  className="text-[#9299AD] hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                autoFocus
                                value={inlineCommentText}
                                onChange={(e) => setInlineCommentText(e.target.value)}
                                placeholder="یادداشت برای طراح یا بازبین..."
                                className="w-full rounded-lg bg-[#0B0D14] border border-white/10 px-2 py-1.5 text-xs text-[#F5F7FF] focus:border-[#35D6C5] focus:outline-none"
                              />
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={inlineCommentDecision}
                                  onChange={(e) =>
                                    setInlineCommentDecision(e.target.value as ReviewDecision)
                                  }
                                  className="flex-1 rounded-lg bg-[#0B0D14] border border-white/10 px-2 py-1 text-xs text-[#F5F7FF]"
                                >
                                  <option value="comment">یادداشت</option>
                                  <option value="needs_revision">نیاز به بازبینی</option>
                                  {perms.canApproveOrReject && (
                                    <option value="approved">تأیید</option>
                                  )}
                                </select>
                                <button
                                  type="submit"
                                  disabled={inlineCommentBusy || !inlineCommentText.trim()}
                                  className="rounded-lg bg-[#35D6C5] px-2.5 py-1 text-xs font-semibold text-[#0B0D14] disabled:opacity-50"
                                >
                                  ثبت
                                </button>
                              </div>
                            </form>
                          )}
                        </div>

                        {/* Clean action bar: 4 primary icons + overflow menu */}
                        <div className="relative flex items-center justify-between px-2 py-1.5 border-t border-white/[0.06]">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onViewStories(dayStories, idx)}
                              title="پیش‌نمایش"
                              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!perms.canCreateOrEdit}
                              onClick={() => setTemplateStory(story)}
                              title="قالب برند و خروجی PNG"
                              className="rounded-lg p-1.5 text-[#E8C8A0] hover:bg-[#D4A373]/15 disabled:opacity-25 transition-colors"
                            >
                              <Palette className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewingStory(story)}
                              title="بازبینی و تاریخچه نظرات"
                              className={`rounded-lg p-1.5 transition-colors ${
                                story.status === 'needs_revision'
                                  ? 'text-[#FF8A4C] hover:bg-[#FF8A4C]/10'
                                  : 'text-[#A8B8FF] hover:bg-[#536DFF]/10'
                              }`}
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!perms.canCreateOrEdit}
                              onClick={() => setEditingStory(story)}
                              title="ویرایش"
                              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] disabled:opacity-25 transition-colors"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuStoryId(openMenuStoryId === story.id ? null : story.id);
                            }}
                            title="سایر اقدامات"
                            aria-label="سایر اقدامات"
                            className={`rounded-lg p-1.5 transition-colors ${
                              openMenuStoryId === story.id
                                ? 'bg-white/10 text-[#F5F7FF]'
                                : 'text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]'
                            }`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {openMenuStoryId === story.id && (
                            <>
                              <div
                                className="fixed inset-0 z-30"
                                onClick={() => setOpenMenuStoryId(null)}
                              />
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute left-2 bottom-10 z-40 w-44 rounded-xl border border-white/10 bg-[#141824]/98 p-1.5 shadow-2xl backdrop-blur-xl space-y-0.5"
                              >
                                {perms.canApproveOrReject &&
                                  story.status !== 'approved' &&
                                  story.status !== 'published' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuStoryId(null);
                                        void onUpdateStory(story.id, { status: 'approved' });
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#35D6C5] hover:bg-[#35D6C5]/10"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      تأیید استوری
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  disabled={!perms.canCreateOrEdit}
                                  onClick={() => {
                                    setOpenMenuStoryId(null);
                                    void onDuplicateStory(story);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#F5F7FF] hover:bg-white/5 disabled:opacity-40"
                                >
                                  <Copy className="h-3.5 w-3.5 text-[#9299AD]" />
                                  تکثیر
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuStoryId(null);
                                    void shareStories([story], onNotify);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#F5F7FF] hover:bg-white/5"
                                >
                                  <Share2 className="h-3.5 w-3.5 text-[#35D6C5]" />
                                  اشتراک‌گذاری
                                </button>
                                {perms.canPublish && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuStoryId(null);
                                      void onQueuePublish(story);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#A8B8FF] hover:bg-[#536DFF]/10"
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    صف انتشار
                                  </button>
                                )}
                                {perms.canCreateOrEdit && dayStories.length > 1 && (
                                  <div className="my-1 border-t border-white/[0.06] pt-1 flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => {
                                        setOpenMenuStoryId(null);
                                        void moveStory(dayStories, idx, -1);
                                      }}
                                      className="flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] disabled:opacity-30"
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                      قبل
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === dayStories.length - 1}
                                      onClick={() => {
                                        setOpenMenuStoryId(null);
                                        void moveStory(dayStories, idx, 1);
                                      }}
                                      className="flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] disabled:opacity-30"
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                      بعد
                                    </button>
                                  </div>
                                )}
                                {perms.canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuStoryId(null);
                                      onDeleteStory(story);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#FF6B7A] hover:bg-[#FF6B7A]/10 border-t border-white/[0.06] mt-1 pt-2"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    حذف استوری
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>

                        {story.lastReviewNote && (
                          <button
                            type="button"
                            onClick={() => setReviewingStory(story)}
                            className="w-full border-t border-white/[0.06] bg-[#141824]/70 px-2.5 py-1.5 text-right text-xs leading-relaxed text-[#9299AD] hover:text-[#F5F7FF] transition-colors"
                          >
                            <span className="font-semibold text-[#F5F7FF]">
                              {story.lastReviewerName || 'بازبین'}:{' '}
                            </span>
                            <span className="line-clamp-2">{story.lastReviewNote}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Sticky Bulk Action Bar */}
      {selectedStories.length > 0 && (
        <div className="fixed bottom-5 right-1/2 translate-x-1/2 z-40 flex flex-wrap items-center gap-2.5 rounded-2xl bg-[#141824]/95 backdrop-blur-md border border-[#35D6C5]/40 px-4 py-3 shadow-2xl">
          <span className="text-sm font-semibold text-[#F5F7FF] tabular-nums whitespace-nowrap">
            {toPersianDigits(selectedStories.length)} استوری انتخاب‌شده
          </span>
          {perms.canCreateOrEdit && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() =>
                setBulkMoveModal({
                  targetDate: selectedStories[0].date,
                  targetFolderId: folder.id,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 whitespace-nowrap"
            >
              <FolderOutput className="h-3.5 w-3.5 text-[#35D6C5]" />
              انتقال
            </button>
          )}
          {perms.canApproveOrReject && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={async () => {
                setBulkBusy(true);
                try {
                  await onBulkApprove(selectedStories);
                  setSelectedIds(new Set());
                } finally {
                  setBulkBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/40 px-3.5 py-2 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-50 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              تأیید
            </button>
          )}
          {perms.canPublish && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={async () => {
                setBulkBusy(true);
                try {
                  await onBulkQueuePublish(selectedStories);
                  setSelectedIds(new Set());
                } finally {
                  setBulkBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {bulkBusy ? 'در حال ارسال...' : 'صف انتشار'}
            </button>
          )}
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void shareStories(selectedStories, onNotify)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A5CFF]/20 border border-[#8A5CFF]/40 px-3.5 py-2 text-xs font-semibold text-[#D5C3FF] hover:bg-[#8A5CFF]/30 disabled:opacity-50 whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" />
            اشتراک
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => downloadStoryFiles(selectedStories, onNotify)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-white/5 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            دانلود
          </button>
          {perms.canDelete && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => onBulkDelete(selectedStories, () => setSelectedIds(new Set()))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B7A]/15 border border-[#FF6B7A]/35 px-3 py-2 text-xs font-semibold text-[#FF6B7A] hover:bg-[#FF6B7A]/25 disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              حذف
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="rounded-xl p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
            aria-label="لغو انتخاب"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Clone Entire Day Modal */}
      {cloneDayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleConfirmCloneDay(e)}
            className="w-full max-w-md rounded-2xl bg-[#141824] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F5F7FF]">کپی کل استوری‌های روز</h3>
              <button
                type="button"
                onClick={() => setCloneDayModal(null)}
                className="text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#9299AD]">
              تمام استوری‌های{' '}
              <span className="text-[#F5F7FF] font-medium">
                {formatJalaliLong(cloneDayModal.sourceDate)}
              </span>{' '}
              به عنوان پیش‌نویس در تاریخ و پوشه مقصد کپی می‌شوند.
            </p>
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">پوشه مقصد</label>
              <select
                value={cloneDayModal.targetFolderId}
                onChange={(e) =>
                  setCloneDayModal({ ...cloneDayModal, targetFolderId: e.target.value })
                }
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
              >
                {allFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">تاریخ مقصد</label>
              <input
                type="date"
                required
                value={cloneDayModal.targetDate}
                onChange={(e) =>
                  setCloneDayModal({ ...cloneDayModal, targetDate: e.target.value })
                }
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCloneDayModal(null)}
                className="rounded-xl px-4 py-2 text-xs text-[#9299AD]"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={cloneBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5] px-4 py-2 text-xs font-semibold text-[#0B0D14] disabled:opacity-50"
              >
                <CopyPlus className="h-3.5 w-3.5" />
                {cloneBusy ? 'در حال کپی...' : 'کپی به تاریخ مقصد'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Move Modal */}
      {bulkMoveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleConfirmBulkMove(e)}
            className="w-full max-w-md rounded-2xl bg-[#141824] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#F5F7FF]">
                انتقال {toPersianDigits(selectedStories.length)} استوری
              </h3>
              <button
                type="button"
                onClick={() => setBulkMoveModal(null)}
                className="text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">پوشه مقصد</label>
              <select
                value={bulkMoveModal.targetFolderId}
                onChange={(e) =>
                  setBulkMoveModal({ ...bulkMoveModal, targetFolderId: e.target.value })
                }
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
              >
                {allFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">تاریخ مقصد</label>
              <input
                type="date"
                value={bulkMoveModal.targetDate}
                onChange={(e) =>
                  setBulkMoveModal({ ...bulkMoveModal, targetDate: e.target.value })
                }
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBulkMoveModal(null)}
                className="rounded-xl px-4 py-2 text-xs text-[#9299AD]"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={bulkBusy}
                className="rounded-xl bg-[#536DFF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                انتقال موارد انتخاب‌شده
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Brand Template Visual Editor Modal */}
      <BrandTemplateEditorModal
        story={templateStory}
        onClose={() => setTemplateStory(null)}
        onSave={onUpdateStory}
        onNotify={onNotify}
      />

      {/* Daily Content Analyzer & RCG Machinery Suggester Modal */}
      <DayAnalyzerModal
        open={Boolean(analyzerDate)}
        date={analyzerDate || ''}
        dayStories={analyzerDate ? allFolderStories.filter((s) => s.date === analyzerDate) : []}
        folderStories={allFolderStories}
        dailyTarget={dailyTarget}
        onClose={() => setAnalyzerDate(null)}
        onAddSuggestedStory={handleAddSuggestedMachine}
        onNotify={onNotify}
      />

      {/* Multi-User Approval & Feedback Modal */}
      <StoryReviewModal
        story={reviewingStory}
        currentUserUid={currentUserUid}
        currentUserName={currentUserName}
        onClose={() => setReviewingStory(null)}
        onStoryUpdated={(storyId, patch) => {
          onStoryLocalPatch(storyId, patch);
          setReviewingStory((prev) => (prev && prev.id === storyId ? { ...prev, ...patch } : prev));
        }}
        onNotify={onNotify}
      />

      {/* Story Edit Modal */}
      {editingStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={saveEditModal}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#141824] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F5F7FF]">ویرایش استوری</h3>
              <button
                type="button"
                onClick={() => setEditingStory(null)}
                className="rounded-lg p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Media file replace / remove / template */}
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-[#0B0D14] border border-white/[0.08] p-3.5">
              <div className="h-28 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#141824]">
                <StoryMedia
                  src={editingStory.mediaUrl}
                  alt={editingStory.title}
                  mediaType={editingStory.mediaType}
                  accentColor={editingStory.accentColor}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex-1 space-y-2 text-center sm:text-right">
                <p className="text-xs font-medium text-[#F5F7FF]">
                  فایل رسانه ({editingStory.mediaType === 'video' ? 'ویدیو' : 'تصویر'})
                </p>
                <input
                  ref={replaceFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    void handleReplaceMediaInModal(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    disabled={replacingMedia}
                    onClick={() => replaceFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#536DFF]/20 border border-[#536DFF]/40 px-3 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {replacingMedia
                      ? 'در حال آپلود...'
                      : editingStory.mediaUrl
                        ? 'تغییر فایل'
                        : 'افزودن فایل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingStory;
                      setEditingStory(null);
                      setTemplateStory(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#8A5CFF]/20 border border-[#8A5CFF]/40 px-3 py-1.5 text-xs font-medium text-[#D5C3FF] hover:bg-[#8A5CFF]/30"
                  >
                    <Palette className="h-3.5 w-3.5" />
                    ویرایش قالب برند
                  </button>
                  {editingStory.mediaUrl && (
                    <button
                      type="button"
                      onClick={() => setEditingStory({ ...editingStory, mediaUrl: '' })}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B7A]/15 border border-[#FF6B7A]/35 px-3 py-1.5 text-xs font-medium text-[#FF6B7A] hover:bg-[#FF6B7A]/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف فایل
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">عنوان داخلی</label>
                <input
                  type="text"
                  required
                  value={editingStory.title}
                  onChange={(e) => setEditingStory({ ...editingStory, title: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">پوشه</label>
                <select
                  value={editingStory.folderId}
                  onChange={(e) => setEditingStory({ ...editingStory, folderId: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                >
                  {allFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">تاریخ انتشار</label>
                <input
                  type="date"
                  value={editingStory.date}
                  onChange={(e) => setEditingStory({ ...editingStory, date: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">ساعت پیشنهادی</label>
                <input
                  type="time"
                  value={(editingStory.scheduledAt || '').slice(0, 5)}
                  onChange={(e) =>
                    setEditingStory({ ...editingStory, scheduledAt: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">وضعیت انتشار</label>
                <select
                  value={editingStory.status}
                  onChange={(e) =>
                    setEditingStory({ ...editingStory, status: e.target.value as StoryStatus })
                  }
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                >
                  {(Object.keys(STATUS_LABELS) as StoryStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">تیتر روی استوری</label>
              <input
                type="text"
                value={editingStory.headline || ''}
                onChange={(e) => setEditingStory({ ...editingStory, headline: e.target.value })}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">متن و کپشن تبلیغاتی</label>
              <textarea
                rows={3}
                value={editingStory.caption || ''}
                onChange={(e) => setEditingStory({ ...editingStory, caption: e.target.value })}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">متن دکمه اقدام (CTA)</label>
                <input
                  type="text"
                  value={editingStory.ctaText || ''}
                  onChange={(e) => setEditingStory({ ...editingStory, ctaText: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">واترمارک برند</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingStory.watermarkText || ''}
                  onChange={(e) =>
                    setEditingStory({ ...editingStory, watermarkText: e.target.value })
                  }
                  placeholder="@rcg.wood"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">دسته‌بندی</label>
                <input
                  type="text"
                  value={editingStory.category || ''}
                  onChange={(e) => setEditingStory({ ...editingStory, category: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">برچسب‌ها (با ویرگول جدا کنید)</label>
                <input
                  type="text"
                  value={getVisibleTags(editingStory.tags).join(', ')}
                  onChange={(e) => {
                    const internal = (editingStory.tags || []).filter((t) =>
                      ['tpl:', 'hpos:', 'cpos:'].some((p) => t.startsWith(p))
                    );
                    const visible = e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean);
                    setEditingStory({
                      ...editingStory,
                      tags: [...visible.slice(0, 9), ...internal],
                    });
                  }}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">یادداشت داخلی</label>
              <textarea
                rows={2}
                value={editingStory.notes || ''}
                onChange={(e) => setEditingStory({ ...editingStory, notes: e.target.value })}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingStory(null)}
                className="rounded-xl px-4 py-2 text-sm text-[#9299AD] hover:text-[#F5F7FF]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-sm font-semibold text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                ذخیره تغییرات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
