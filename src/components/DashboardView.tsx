import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  FolderPlus,
  Instagram,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  addDays,
  formatJalaliLong,
  formatJalaliShort,
  getCurrentJalaliYearMonth,
  getJalaliMonthBounds,
  getTodayIso,
  toPersianDigits,
} from '../lib/jalali';
import {
  ContentFolder,
  DEMO_IMAGES,
  IntegrationHealth,
  NavModule,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
  StoryItem,
} from '../types/storyflow';
import { FolderCard } from './FolderCard';
import { StoryMedia } from './StoryMedia';

interface DashboardViewProps {
  folders: ContentFolder[];
  stories: StoryItem[];
  dailyTarget: number;
  health: IntegrationHealth | null;
  igConnected: boolean;
  onNavigate: (module: NavModule) => void;
  onOpenFolder: (folder: ContentFolder) => void;
  onCreateFolder: () => void;
  onViewStory: (stories: StoryItem[], index: number) => void;
  onLoadStarterPack: () => void;
  loadingStarter: boolean;
  onRenameFolder: (f: ContentFolder) => void;
  onDuplicateFolder: (f: ContentFolder) => void;
  onArchiveFolder: (f: ContentFolder) => void;
  onDeleteFolder: (f: ContentFolder) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  folders,
  stories,
  dailyTarget,
  health,
  igConnected,
  onNavigate,
  onOpenFolder,
  onCreateFolder,
  onViewStory,
  onLoadStarterPack,
  loadingStarter,
  onRenameFolder,
  onDuplicateFolder,
  onArchiveFolder,
  onDeleteFolder,
}) => {
  const today = getTodayIso();
  const todayStories = stories.filter((s) => s.date === today);
  const publishedCount = stories.filter((s) => s.status === 'published').length;
  const pendingApprovalCount = stories.filter((s) => s.status === 'pending_approval').length;
  const upcomingScheduled = stories
    .filter((s) => s.status === 'scheduled' || (s.date > today && s.status !== 'published'))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  // Weekly progress (last 7 days starting 3 days ago or today..today+6)
  const weekEnd = addDays(today, 6);
  const weekStories = stories.filter((s) => s.date >= today && s.date <= weekEnd);
  const weekTarget = Math.max(dailyTarget * 7, 1);
  const weekProgress = Math.min(100, Math.round((weekStories.length / weekTarget) * 100));

  // Monthly Jalali progress
  const { jy, jm } = getCurrentJalaliYearMonth();
  const monthBounds = getJalaliMonthBounds(jy, jm);
  const monthStories = stories.filter(
    (s) => s.date >= monthBounds.startIso && s.date <= monthBounds.endIso
  );
  const monthPublished = monthStories.filter((s) => s.status === 'published').length;
  const monthProgress =
    monthStories.length > 0 ? Math.round((monthPublished / monthStories.length) * 100) : 0;

  const activeFolders = folders.filter((f) => !f.archived).slice(0, 4);
  const heroPreviewStories =
    stories.filter((s) => s.mediaUrl).slice(0, 4);

  const folderGridClass =
    activeFolders.length === 1
      ? 'grid-cols-1 md:grid-cols-2'
      : activeFolders.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : activeFolders.length === 3
          ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';

  const heroFallbackThumbs = [
    DEMO_IMAGES.excavator,
    DEMO_IMAGES.cnc,
    DEMO_IMAGES.forklift,
    DEMO_IMAGES.generator,
  ];

  return (
    <div className="space-y-5">
      {/* Graphic Visual Studio Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#141824] border border-white/[0.07] p-5 md:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-56 w-56 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #536DFF 0%, transparent 70%)' }}
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 space-y-3">
            <p className="text-xs text-[#35D6C5] font-medium tabular-nums">
              {formatJalaliLong(today)}
            </p>
            <h1 className="text-2xl font-bold text-[#F5F7FF]">
              استودیو محتوای StoryFlow
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#9299AD] tabular-nums">
              <span>
                امروز: <strong className="text-[#F5F7FF] font-semibold">{toPersianDigits(todayStories.length)}/{toPersianDigits(dailyTarget)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                اینستاگرام: <strong className={igConnected ? 'text-[#35D6C5] font-medium' : 'text-[#F5B951] font-medium'}>{igConnected ? 'متصل' : 'غیرفعال'}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                AI: <strong className="text-[#F5F7FF] font-medium">{health?.activeAiProvider || '—'}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('ai-studio')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#536DFF] to-[#8A5CFF] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                ساخت با AI
              </button>
              <button
                type="button"
                onClick={onCreateFolder}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B2130] border border-white/10 px-4 py-2 text-sm font-medium text-[#F5F7FF] hover:border-[#536DFF]/50 transition-colors whitespace-nowrap"
              >
                <FolderPlus className="h-4 w-4 text-[#35D6C5]" />
                پوشه جدید
              </button>
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B2130] border border-white/10 px-4 py-2 text-sm font-medium text-[#F5F7FF] hover:border-white/25 transition-colors whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-[#9299AD]" />
                آپلود
              </button>
            </div>
          </div>

          {/* Live 9:16 Visual Story Strip */}
          <div className="lg:col-span-6 grid grid-cols-4 gap-3">
            {(heroPreviewStories.length > 0 ? heroPreviewStories : heroFallbackThumbs.map((url, idx) => ({
              id: `demo-${idx}`,
              mediaUrl: url,
              title: `نمونه ${toPersianDigits(idx + 1)}`,
              mediaType: 'image' as const,
              accentColor: '#536DFF',
              isDemo: true,
            }))).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if ('isDemo' in item) {
                    onNavigate('ai-studio');
                  } else {
                    onViewStory(heroPreviewStories, idx);
                  }
                }}
                className="group relative story-aspect overflow-hidden rounded-xl border border-white/12 bg-[#0B0D14] transition-transform hover:-translate-y-1"
              >
                <StoryMedia
                  src={item.mediaUrl}
                  alt={item.title}
                  mediaType={item.mediaType}
                  accentColor={item.accentColor}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <span className="pointer-events-none absolute bottom-2 right-2 left-2 text-right text-xs font-medium text-white truncate">
                  {item.title}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Compact Empty Workspace CTA */}
      {folders.length === 0 && stories.length === 0 && (
        <section className="rounded-2xl bg-[#141824] border border-dashed border-[#536DFF]/40 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#F5F7FF]">
            برای شروع سریع، نمونه کمپین RCG را بارگذاری کنید یا پوشه بسازید.
          </p>
          <button
            type="button"
            disabled={loadingStarter}
            onClick={onLoadStarterPack}
            className="shrink-0 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {loadingStarter ? 'در حال بارگذاری...' : 'بارگذاری نمونه RCG'}
          </button>
        </section>
      )}

      {/* Uniform Metric Strip + Progress Row */}
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'امروز', value: todayStories.length, accent: '#536DFF' },
          { label: 'منتشر شده', value: publishedCount, accent: '#53D88B' },
          { label: 'در انتظار تأیید', value: pendingApprovalCount, accent: '#F5B951' },
          { label: 'زمان‌بندی‌شده', value: upcomingScheduled.length, accent: '#35D6C5' },
        ].map((stat, idx) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.03, duration: 0.2 }}
            className="rounded-2xl bg-[#141824] border border-white/[0.07] px-4 py-3.5"
          >
            <p className="text-xs text-[#9299AD]">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: stat.accent }}>
              {toPersianDigits(stat.value)}
            </p>
          </motion.div>
        ))}

        <div className="col-span-2 lg:col-span-2 rounded-2xl bg-[#141824] border border-white/[0.07] px-4 py-3.5 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9299AD]">پیشرفت هفته</span>
              <span className="font-mono tabular-nums text-[#536DFF]">{toPersianDigits(weekProgress)}٪</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${weekProgress}%`, background: 'linear-gradient(90deg, #536DFF, #8A5CFF)' }}
              />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9299AD]">انتشار ماه جاری</span>
              <span className="font-mono tabular-nums text-[#35D6C5]">{toPersianDigits(monthProgress)}٪</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${monthProgress}%`, background: 'linear-gradient(90deg, #35D6C5, #536DFF)' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Today's Stories Wall + Upcoming Timeline */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F5F7FF]">استوری‌های امروز</h2>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="text-xs text-[#536DFF] hover:text-[#35D6C5] transition-colors"
            >
              گالری کامل
            </button>
          </div>

          {todayStories.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-[#141824] border border-dashed border-white/10 py-10 px-4 text-center space-y-3">
              <Calendar className="h-7 w-7 text-[#9299AD]/60" strokeWidth={1.5} />
              <p className="text-sm text-[#9299AD]">امروز استوری ثبت نشده</p>
              <button
                type="button"
                onClick={() => onNavigate('ai-studio')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF]/20 px-4 py-2 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                ساخت استوری
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {todayStories.slice(0, 4).map((story, idx) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onViewStory(todayStories, idx)}
                  className="group relative story-aspect overflow-hidden rounded-2xl border border-white/10 bg-[#141824] text-right transition-transform hover:-translate-y-1"
                >
                  <StoryMedia
                    src={story.mediaUrl}
                    alt={story.title}
                    mediaType={story.mediaType}
                    accentColor={story.accentColor}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                  <div className="absolute right-3 left-3 bottom-3 space-y-1">
                    <span className={`block text-xs font-medium ${STATUS_TEXT_COLORS[story.status]}`}>
                      {STATUS_LABELS[story.status]}
                    </span>
                    <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                      {story.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F5F7FF]">برنامه آتی</h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs text-[#536DFF] hover:text-[#35D6C5] transition-colors"
            >
              تقویم
            </button>
          </div>
          <div className="flex-1 rounded-2xl bg-[#141824] border border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden">
            {upcomingScheduled.length === 0 ? (
              <div className="h-full flex items-center justify-center p-6 text-center text-xs text-[#9299AD]">
                مورد زمان‌بندی‌شده‌ای نیست
              </div>
            ) : (
              upcomingScheduled.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onViewStory([s], 0)}
                  className="flex w-full items-center gap-3 p-3 text-right hover:bg-white/[0.03] transition-colors"
                >
                  <div className="h-14 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10">
                    <StoryMedia
                      src={s.mediaUrl}
                      alt={s.title}
                      mediaType={s.mediaType}
                      accentColor={s.accentColor}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F5F7FF] truncate">{s.title}</p>
                    <p className="mt-0.5 text-xs text-[#9299AD] tabular-nums">
                      {formatJalaliShort(s.date)} ·{' '}
                      <span className={STATUS_TEXT_COLORS[s.status]}>
                        {STATUS_LABELS[s.status]}
                      </span>
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#141824] border border-white/[0.07] px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-2 text-[#9299AD]">
              <Instagram className={`h-4 w-4 ${igConnected ? 'text-[#35D6C5]' : 'text-[#9299AD]'}`} />
              {igConnected ? 'Meta متصل' : 'Meta غیرفعال'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('instagram')}
              className="inline-flex items-center gap-1 text-[#536DFF] hover:text-[#35D6C5] transition-colors"
            >
              تنظیم
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent Content Folders — balanced dynamic grid with zero empty slots */}
      {activeFolders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F5F7FF]">پوشه‌های اخیر</h2>
            <button
              type="button"
              onClick={() => onNavigate('folders')}
              className="text-xs text-[#536DFF] hover:text-[#35D6C5] transition-colors"
            >
              همه پوشه‌ها
            </button>
          </div>

          <div className={`grid gap-4 ${folderGridClass}`}>
            {activeFolders.map((folder) => (
              <FolderCard
                key={folder.id}
                folder={folder}
                stories={stories}
                onOpen={onOpenFolder}
                onRename={onRenameFolder}
                onDuplicate={onDuplicateFolder}
                onArchive={onArchiveFolder}
                onDelete={onDeleteFolder}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
