import React from 'react';
import { motion } from 'framer-motion';
import { Archive, Copy, Download, Edit3, FolderOpen, GripVertical, Trash2 } from 'lucide-react';
import { formatJalaliRange, toPersianDigits } from '../lib/jalali';
import { ContentFolder, FOLDER_TYPE_LABELS, StoryItem } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface FolderCardProps {
  folder: ContentFolder;
  stories: StoryItem[];
  onOpen: (folder: ContentFolder) => void;
  onRename: (folder: ContentFolder) => void;
  onDuplicate: (folder: ContentFolder) => void;
  onArchive: (folder: ContentFolder) => void;
  onDelete: (folder: ContentFolder) => void;
  onExportZip?: (folder: ContentFolder) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent, folderId: string) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent, targetId: string) => void;
}

export const FolderCard: React.FC<FolderCardProps> = ({
  folder,
  stories,
  onOpen,
  onRename,
  onDuplicate,
  onArchive,
  onDelete,
  onExportZip,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const folderStories = stories.filter((s) => s.folderId === folder.id);
  const totalStories = folderStories.length;
  const activeDays = new Set(folderStories.map((s) => s.date)).size;
  const publishedCount = folderStories.filter((s) => s.status === 'published').length;
  const pendingCount = folderStories.filter(
    (s) => s.status === 'pending_approval' || s.status === 'draft' || s.status === 'scheduled'
  ).length;
  const completionPct = totalStories > 0 ? Math.round((publishedCount / totalStories) * 100) : 0;

  // Latest story thumbnails visible directly on the outside of the folder card
  const latestThumbnails = folderStories
    .filter((s) => s.mediaUrl)
    .slice(0, 4)
    .map((s) => ({ url: s.mediaUrl!, title: s.title, mediaType: s.mediaType, accent: s.accentColor }));

  const fallbackUrls = (folder.coverThumbnails || []).slice(0, 4).map((url, idx) => ({
    url,
    title: `${folder.title} ${idx + 1}`,
    mediaType: 'image' as const,
    accent: '#536DFF',
  }));

  const coverItems = latestThumbnails.length > 0 ? latestThumbnails : fallbackUrls;

  return (
    <motion.article
      layout
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      draggable={draggable}
      onDragStart={(e) => onDragStart?.(e as unknown as React.DragEvent, folder.id)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver?.(e as unknown as React.DragEvent);
      }}
      onDrop={(e) => onDrop?.(e as unknown as React.DragEvent, folder.id)}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-[#141824] border border-white/[0.07] hover:border-[#536DFF]/45 transition-colors"
    >
      {/* Dynamic Layered / Mosaic 9:16 Thumbnail Preview */}
      <button
        type="button"
        onClick={() => onOpen(folder)}
        className="relative h-60 w-full overflow-hidden bg-[#0E111B] p-2.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536DFF]"
      >
        {coverItems.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/10 text-[#9299AD]">
            <FolderOpen className="h-8 w-8 mb-2 opacity-60" strokeWidth={1.5} />
            <span className="text-xs">بدون تصویر</span>
          </div>
        ) : (
          <div className="grid h-full w-full grid-cols-4 gap-2">
            {coverItems.slice(0, 4).map((item, idx) => (
              <div
                key={`${item.url}-${idx}`}
                className={`relative h-full overflow-hidden rounded-xl border border-white/10 transition-transform duration-300 ${
                  idx === 0
                    ? 'col-span-2 group-hover:scale-[1.03]'
                    : coverItems.length === 2
                      ? 'col-span-2 group-hover:scale-[1.02]'
                      : 'col-span-1 group-hover:scale-[1.04]'
                }`}
              >
                <StoryMedia
                  src={item.url}
                  alt={item.title}
                  mediaType={item.mediaType}
                  accentColor={item.accent}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              </div>
            ))}
          </div>
        )}

        {draggable && (
          <span
            aria-hidden="true"
            className="absolute top-4 right-4 flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-white/70 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-[#9299AD] truncate">
              {FOLDER_TYPE_LABELS[folder.type]} ·{' '}
              <span className="tabular-nums">{formatJalaliRange(folder.startDate, folder.endDate)}</span>
            </p>
            <button
              type="button"
              onClick={() => onOpen(folder)}
              className="mt-1 block text-right text-base font-semibold text-[#F5F7FF] hover:text-[#35D6C5] transition-colors line-clamp-1"
            >
              {folder.title}
            </button>
          </div>
          {folder.archived && (
            <span className="shrink-0 text-xs text-[#9299AD]">بایگانی</span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9299AD] tabular-nums">
          <span>
            <strong className="font-semibold text-[#F5F7FF]">{toPersianDigits(totalStories)}</strong> استوری
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[#F5F7FF]">{toPersianDigits(activeDays)}</strong> روز
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#53D88B]">{toPersianDigits(publishedCount)} منتشر</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#F5B951]">{toPersianDigits(pendingCount)} انتظار</span>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-[#9299AD] mb-1">
            <span>تکمیل</span>
            <span className="font-mono tabular-nums text-[#F5F7FF]">{toPersianDigits(completionPct)}٪</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${completionPct}%`,
                background: 'linear-gradient(90deg, #536DFF 0%, #8A5CFF 60%, #35D6C5 100%)',
              }}
            />
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
          <button
            type="button"
            onClick={() => onOpen(folder)}
            className="text-sm font-medium text-[#536DFF] hover:text-[#35D6C5] transition-colors whitespace-nowrap"
          >
            باز کردن
          </button>
          <div className="flex items-center gap-1">
            {onExportZip && (
              <button
                type="button"
                onClick={() => onExportZip(folder)}
                title="دانلود ZIP پوشه (تفکیک روزهای شمسی)"
                className="rounded-lg p-1.5 text-[#35D6C5] hover:bg-[#35D6C5]/10 transition-colors"
              >
                <Download className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onRename(folder)}
              title="تغییر نام"
              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(folder)}
              title="تکثیر"
              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onArchive(folder)}
              title={folder.archived ? 'بازیابی' : 'بایگانی'}
              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors"
            >
              <Archive className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(folder)}
              title="حذف"
              className="rounded-lg p-1.5 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A] transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};
