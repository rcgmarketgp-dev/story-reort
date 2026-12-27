import React, { useMemo, useState } from 'react';
import { GitCompare, Plus, RefreshCw, Trash2, Trophy } from 'lucide-react';
import { formatJalali, formatJalaliDateTime, getTodayIso, toPersianDigits } from '../lib/jalali';
import {
  AbTestItem,
  ContentFolder,
  InstagramInsightsMetrics,
  StoryItem,
} from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface AbTestingViewProps {
  abTests: AbTestItem[];
  stories: StoryItem[];
  folders: ContentFolder[];
  igConnected: boolean;
  onCreateAbTest: (payload: Omit<AbTestItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateAbTest: (id: string, patch: Partial<AbTestItem>) => Promise<void>;
  onDeleteAbTest: (test: AbTestItem) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const METRIC_LABELS: Record<AbTestItem['primaryMetric'], string> = {
  replies: 'تعداد پاسخ (Replies)',
  taps_back: 'ضربه به عقب (Taps Back)',
  reach: 'دسترسی (Reach)',
  taps_forward: 'ضربه به جلو (Taps Forward)',
};

export const AbTestingView: React.FC<AbTestingViewProps> = ({
  abTests,
  stories,
  folders,
  igConnected,
  onCreateAbTest,
  onUpdateAbTest,
  onDeleteAbTest,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [storyAId, setStoryAId] = useState('');
  const [storyBId, setStoryBId] = useState('');
  const [windowStart, setWindowStart] = useState('10:00');
  const [windowEnd, setWindowEnd] = useState('22:00');
  const [primaryMetric, setPrimaryMetric] = useState<AbTestItem['primaryMetric']>('replies');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [liveMetrics, setLiveMetrics] = useState<
    Record<string, { a?: InstagramInsightsMetrics; b?: InstagramInsightsMetrics }>
  >({});

  // Filter stories on the selected date (prefer AI-generated variations first)
  const sameDayStories = useMemo(() => {
    const exact = stories.filter((s) => s.date === date);
    return exact.length > 0 ? exact : stories;
  }, [stories, date]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyAId || !storyBId || storyAId === storyBId) {
      onNotify('لطفاً دو نسخه متفاوت از استوری‌ها را انتخاب کنید.', 'error');
      return;
    }
    const storyA = stories.find((s) => s.id === storyAId);
    await onCreateAbTest({
      title: title.trim() || `آزمون A/B — ${formatJalali(date)}`,
      date,
      folderId: storyA?.folderId || folders[0]?.id || 'default',
      storyAId,
      storyBId,
      windowStart: `${date}T${windowStart}:00`,
      windowEnd: `${date}T${windowEnd}:00`,
      primaryMetric,
      status: 'running',
      winnerStoryId: '',
      lastSyncedAt: '',
      insightsStatus: igConnected
        ? 'آماده همگام‌سازی با Instagram Insights'
        : 'در انتظار اتصال رسمی Meta Instagram Graph API',
    });
    setTitle('');
    setStoryAId('');
    setStoryBId('');
    onNotify('آزمون A/B ثبت شد.', 'success');
  };

  const syncInsights = async (test: AbTestItem) => {
    const storyA = stories.find((s) => s.id === test.storyAId);
    const storyB = stories.find((s) => s.id === test.storyBId);
    setSyncingId(test.id);
    try {
      const fetchOne = async (s?: StoryItem): Promise<InstagramInsightsMetrics> => {
        if (!s?.igMediaId) {
          return {
            available: false,
            reason: 'این استوری هنوز از طریق API رسمی در اینستاگرام منتشر نشده است (فاقد igMediaId).',
          };
        }
        const res = await fetch('/api/instagram/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ igMediaId: s.igMediaId }),
        });
        return (await res.json()) as InstagramInsightsMetrics;
      };

      const [a, b] = await Promise.all([fetchOne(storyA), fetchOne(storyB)]);
      setLiveMetrics((prev) => ({ ...prev, [test.id]: { a, b } }));

      let winnerStoryId = '';
      let insightsStatus = '';
      if (a.available && b.available) {
        const valA = a[test.primaryMetric] ?? 0;
        const valB = b[test.primaryMetric] ?? 0;
        if (valA > valB) winnerStoryId = test.storyAId;
        else if (valB > valA) winnerStoryId = test.storyBId;
        insightsStatus = 'آمار واقعی از Instagram Insights دریافت شد.';
        onNotify('آمار واقعی آزمون A/B به‌روزرسانی شد.', 'success');
      } else {
        insightsStatus = a.reason || b.reason || 'آمار واقعی در دسترس نیست.';
        onNotify(insightsStatus, 'error');
      }

      await onUpdateAbTest(test.id, {
        lastSyncedAt: new Date().toISOString(),
        insightsStatus,
        winnerStoryId,
        status: winnerStoryId ? 'completed' : test.status,
      });
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F7FF]">آزمون A/B استوری‌ها</h1>
        <p className="mt-1 text-sm text-[#9299AD]">
          مقایسه دو نسخه استوری با داده‌های واقعی Insights
        </p>
      </div>

      {/* Create A/B Test Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#F5F7FF] flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-[#536DFF]" />
          تعریف آزمون A/B جدید
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">عنوان آزمون</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: مقایسه تیتر بیل مکانیکی"
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">تاریخ اجرا</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">معیار اصلی برنده شدن</label>
            <select
              value={primaryMetric}
              onChange={(e) => setPrimaryMetric(e.target.value as AbTestItem['primaryMetric'])}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
            >
              {(Object.keys(METRIC_LABELS) as AbTestItem['primaryMetric'][]).map((k) => (
                <option key={k} value={k}>
                  {METRIC_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">نسخه A</label>
            <select
              required
              value={storyAId}
              onChange={(e) => setStoryAId(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
            >
              <option value="">انتخاب استوری...</option>
              {sameDayStories.map((s) => (
                <option key={s.id} value={s.id}>
                  [{s.source === 'ai' ? 'AI' : 'دستی'}] {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">نسخه B</label>
            <select
              required
              value={storyBId}
              onChange={(e) => setStoryBId(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
            >
              <option value="">انتخاب استوری...</option>
              {sameDayStories.map((s) => (
                <option key={s.id} value={s.id}>
                  [{s.source === 'ai' ? 'AI' : 'دستی'}] {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">شروع بازه آزمون</label>
            <input
              type="time"
              value={windowStart}
              onChange={(e) => setWindowStart(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">پایان بازه آزمون</label>
            <input
              type="time"
              value={windowEnd}
              onChange={(e) => setWindowEnd(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#9299AD]">
            مقایسه نهایی فقط با داده واقعی Instagram Insights انجام می‌شود.
          </p>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-sm font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            ایجاد آزمون
          </button>
        </div>
      </form>

      {/* Active & Past A/B Tests */}
      {abTests.length === 0 ? (
        <div className="rounded-2xl bg-[#141824] border border-dashed border-white/10 p-10 text-center text-sm text-[#9299AD]">
          هنوز آزمون A/B ثبت نشده است. دو نسخه استوری را در فرم بالا انتخاب کنید.
        </div>
      ) : (
        <div className="space-y-4">
          {abTests.map((test) => {
            const sA = stories.find((s) => s.id === test.storyAId);
            const sB = stories.find((s) => s.id === test.storyBId);
            const m = liveMetrics[test.id];
            return (
              <div
                key={test.id}
                className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#F5F7FF]">{test.title}</h3>
                    <p className="mt-1 text-xs text-[#9299AD] tabular-nums">
                      {formatJalali(test.date)} · معیار: {METRIC_LABELS[test.primaryMetric]} · بازه:{' '}
                      <span dir="ltr" className="font-mono">
                        {test.windowStart.slice(11, 16)} – {test.windowEnd.slice(11, 16)}
                      </span>
                      {test.lastSyncedAt && ` · آخرین همگام‌سازی: ${formatJalaliDateTime(test.lastSyncedAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={syncingId === test.id}
                      onClick={() => void syncInsights(test)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/35 px-3.5 py-2 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-60 whitespace-nowrap"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncingId === test.id ? 'animate-spin' : ''}`} />
                      دریافت آمار Insights
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAbTest(test)}
                      className="rounded-xl p-2 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: 'نسخه A', story: sA, metrics: m?.a },
                    { label: 'نسخه B', story: sB, metrics: m?.b },
                  ].map(({ label, story, metrics }) => {
                    const isWinner = Boolean(story && test.winnerStoryId === story.id);
                    return (
                      <div
                        key={label}
                        className={`flex gap-4 rounded-xl bg-[#0B0D14] border p-4 ${
                          isWinner ? 'border-[#35D6C5]/60' : 'border-white/[0.06]'
                        }`}
                      >
                        <div className="h-28 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10">
                          <StoryMedia
                            src={story?.mediaUrl}
                            alt={story?.title || label}
                            mediaType={story?.mediaType}
                            accentColor={story?.accentColor}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#A8B8FF]">{label}</span>
                            {isWinner && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#35D6C5]">
                                <Trophy className="h-3.5 w-3.5" />
                                برنده
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-[#F5F7FF] truncate">
                            {story?.title || 'استوری حذف‌شده'}
                          </p>
                          {metrics?.available ? (
                            <div className="grid grid-cols-3 gap-2 pt-1 text-xs tabular-nums">
                              <div>
                                <span className="text-[#9299AD] block">پاسخ</span>
                                <strong className="text-[#F5F7FF]">{toPersianDigits(metrics.replies ?? 0)}</strong>
                              </div>
                              <div>
                                <span className="text-[#9299AD] block">تپ عقب</span>
                                <strong className="text-[#F5F7FF]">{toPersianDigits(metrics.taps_back ?? 0)}</strong>
                              </div>
                              <div>
                                <span className="text-[#9299AD] block">دسترسی</span>
                                <strong className="text-[#F5F7FF]">{toPersianDigits(metrics.reach ?? 0)}</strong>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-[#9299AD] leading-relaxed">
                              {metrics?.reason ||
                                (story?.igMediaId
                                  ? 'برای دریافت آمار واقعی روی دکمه بالا کلیک کنید.'
                                  : 'این نسخه هنوز به اینستاگرام متصل/منتشر نشده است.')}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {test.insightsStatus && (
                  <p className="text-xs text-[#9299AD]">{test.insightsStatus}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
