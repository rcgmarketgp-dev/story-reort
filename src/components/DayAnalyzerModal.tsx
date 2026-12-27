import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { formatJalaliLong, toPersianDigits } from '../lib/jalali';
import { DEMO_IMAGES, StoryItem } from '../types/storyflow';

export interface SuggestedMachineItem {
  machineName: string;
  category: string;
  angle: string;
  reason: string;
  headline: string;
  caption: string;
  ctaText: string;
  accentColor: string;
  imageKey?: keyof typeof DEMO_IMAGES;
}

export interface DayAnalysisResult {
  score: number;
  summary: string;
  strengths: string[];
  issues: string[];
  suggestedMachines: SuggestedMachineItem[];
  provider: string;
  fallbackUsed?: boolean;
}

interface DayAnalyzerModalProps {
  open: boolean;
  date: string;
  dayStories: StoryItem[];
  folderStories: StoryItem[];
  dailyTarget: number;
  onClose: () => void;
  onAddSuggestedStory: (item: SuggestedMachineItem) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const DayAnalyzerModal: React.FC<DayAnalyzerModalProps> = ({
  open,
  date,
  dayStories,
  folderStories,
  dailyTarget,
  onClose,
  onAddSuggestedStory,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [addingIdx, setAddingIdx] = useState<number | null>(null);
  const [addedNames, setAddedNames] = useState<Set<string>>(new Set());
  const [analysis, setAnalysis] = useState<DayAnalysisResult | null>(null);

  const runAnalysis = async (mode: 'auto' | 'local' = 'auto') => {
    setLoading(true);
    try {
      const res = await fetch('/api/ai/analyze-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          dailyTarget,
          mode,
          dayStories: dayStories.map((s) => ({
            title: s.title,
            headline: s.headline || '',
            caption: s.caption || '',
            ctaText: s.ctaText || '',
            category: s.category || '',
            status: s.status,
            scheduledAt: s.scheduledAt || '',
            hasMedia: Boolean(s.mediaUrl),
          })),
          otherFolderTitles: folderStories
            .filter((s) => s.date !== date)
            .map((s) => s.title)
            .slice(0, 30),
        }),
      });
      const data = (await res.json()) as DayAnalysisResult & { error?: string };
      if (!res.ok) throw new Error(data.error || 'خطا در تحلیل محتوای روز.');
      setAnalysis(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تحلیل محتوا.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && date) {
      setAddedNames(new Set());
      void runAnalysis('auto');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date]);

  if (!open) return null;

  const scoreColor =
    (analysis?.score ?? 0) >= 80
      ? 'text-[#53D88B] border-[#53D88B]/40 bg-[#53D88B]/10'
      : (analysis?.score ?? 0) >= 55
        ? 'text-[#F5B951] border-[#F5B951]/40 bg-[#F5B951]/10'
        : 'text-[#FF6B7A] border-[#FF6B7A]/40 bg-[#FF6B7A]/10';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#141824] border border-white/10 p-5 md:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#35D6C5]/15 text-[#35D6C5]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F5F7FF]">
                تحلیل محتوا و پیشنهاد دستگاه‌های روز
              </h3>
              <p className="text-xs text-[#9299AD] tabular-nums">
                {formatJalaliLong(date)} · {toPersianDigits(dayStories.length)} استوری ثبت‌شده
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAnalysis('auto')}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-1.5 text-xs text-[#F5F7FF] hover:border-[#35D6C5]/50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              تحلیل مجدد
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
              aria-label="بستن"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loading && !analysis ? (
          <div className="space-y-3 py-8 text-center">
            <div className="mx-auto h-9 w-9 rounded-full border-2 border-[#35D6C5]/30 border-t-[#35D6C5] animate-spin" />
            <p className="text-xs text-[#9299AD]">در حال بررسی استوری‌های امروز و پیدا کردن دستگاه‌های پیشنهادی...</p>
          </div>
        ) : analysis ? (
          <div className="space-y-5">
            {/* Score + Summary */}
            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-[#0B0D14] border border-white/[0.08] p-4">
              <div
                className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border ${scoreColor}`}
              >
                <span className="text-2xl font-bold tabular-nums">
                  {toPersianDigits(analysis.score)}
                </span>
                <span className="text-xs opacity-80">از ۱۰۰</span>
              </div>
              <div className="flex-1 space-y-1.5 text-center sm:text-right">
                <p className="text-sm font-semibold text-[#F5F7FF] leading-relaxed">
                  {analysis.summary}
                </p>
                <p className="text-xs text-[#9299AD]">
                  موتور تحلیل: <span className="text-[#35D6C5]">{analysis.provider}</span>
                </p>
              </div>
            </div>

            {/* Strengths & Issues */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#0B0D14] border border-white/[0.07] p-4 space-y-2.5">
                <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#53D88B]">
                  <CheckCircle2 className="h-4 w-4" />
                  نقاط قوت امروز
                </h4>
                {analysis.strengths.length === 0 ? (
                  <p className="text-xs text-[#9299AD]">هنوز محتوای کافی ثبت نشده است.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#E2E6F3] list-disc pr-4">
                    {analysis.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-[#0B0D14] border border-white/[0.07] p-4 space-y-2.5">
                <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B951]">
                  <AlertTriangle className="h-4 w-4" />
                  موارد قابل بهبود
                </h4>
                {analysis.issues.length === 0 ? (
                  <p className="text-xs text-[#53D88B]">محتوای این روز بدون ایراد کلیدی است.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#E2E6F3] list-disc pr-4">
                    {analysis.issues.map((issue, i) => (
                      <li key={i}>{issue}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Suggested Machines for this Day */}
            <div className="space-y-3">
              <h4 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F5F7FF]">
                <Sparkles className="h-4 w-4 text-[#536DFF]" />
                پیشنهاد معرفی دستگاه‌های دیگر برای امروز
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {analysis.suggestedMachines.map((item, idx) => {
                  const alreadyAdded = addedNames.has(item.machineName);
                  return (
                    <div
                      key={`${item.machineName}-${idx}`}
                      className="flex flex-col justify-between gap-3 rounded-2xl bg-[#0B0D14] border border-white/[0.08] hover:border-[#536DFF]/45 p-4 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#F5F7FF]">{item.machineName}</p>
                            <p className="text-xs text-[#9299AD]">
                              {item.category} · {item.angle}
                            </p>
                          </div>
                          <span
                            className="h-3 w-3 shrink-0 rounded-full mt-1"
                            style={{ backgroundColor: item.accentColor }}
                          />
                        </div>
                        <p className="text-xs text-[#C7CEE0] leading-relaxed">{item.reason}</p>
                        <div className="rounded-xl bg-[#141824] border border-white/[0.06] p-2.5 space-y-1">
                          <p className="text-xs font-semibold text-white">{item.headline}</p>
                          <p className="text-xs text-[#9299AD] line-clamp-2">{item.caption}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={addingIdx === idx || alreadyAdded}
                        onClick={async () => {
                          setAddingIdx(idx);
                          try {
                            await onAddSuggestedStory(item);
                            setAddedNames((prev) => new Set(prev).add(item.machineName));
                            onNotify(`استوری پیشنهادی «${item.machineName}» به امروز اضافه شد.`, 'success');
                          } catch (err) {
                            onNotify(
                              err instanceof Error ? err.message : 'خطا در افزودن استوری.',
                              'error'
                            );
                          } finally {
                            setAddingIdx(null);
                          }
                        }}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                          alreadyAdded
                            ? 'bg-[#53D88B]/15 text-[#53D88B] border border-[#53D88B]/30'
                            : 'bg-[#536DFF]/20 text-[#A8B8FF] hover:bg-[#536DFF]/35 border border-[#536DFF]/35'
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            به امروز اضافه شد
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            {addingIdx === idx ? 'در حال افزودن...' : 'افزودن به استوری‌های امروز'}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
