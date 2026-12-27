import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderPlus } from 'lucide-react';
import {
  formatJalaliLong,
  getCurrentJalaliYearMonth,
  getJalaliMonthBounds,
  getPersianDayOfWeekIndex,
  getTodayIso,
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  toJalali,
  toPersianDigits,
} from '../lib/jalali';
import { STATUS_LABELS, STATUS_TEXT_COLORS, StoryItem } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface JalaliCalendarViewProps {
  stories: StoryItem[];
  onViewStories: (stories: StoryItem[], index: number) => void;
  onCreateFolderForDate: () => void;
}

export const JalaliCalendarView: React.FC<JalaliCalendarViewProps> = ({
  stories,
  onViewStories,
  onCreateFolderForDate,
}) => {
  const current = getCurrentJalaliYearMonth();
  const [jy, setJy] = useState(current.jy);
  const [jm, setJm] = useState(current.jm);
  const today = getTodayIso();
  const [selectedIso, setSelectedIso] = useState(today);

  const bounds = useMemo(() => getJalaliMonthBounds(jy, jm), [jy, jm]);
  const leadingEmpty = useMemo(
    () => getPersianDayOfWeekIndex(bounds.startIso),
    [bounds.startIso]
  );

  const selectedStories = useMemo(
    () => stories.filter((s) => s.date === selectedIso),
    [stories, selectedIso]
  );

  const goPrevMonth = () => {
    if (jm === 1) {
      setJm(12);
      setJy((y) => y - 1);
    } else {
      setJm((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (jm === 12) {
      setJm(1);
      setJy((y) => y + 1);
    } else {
      setJm((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">تقویم شمسی</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            برنامه‌ریزی روزانه استوری‌ها
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateFolderForDate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap"
        >
          <FolderPlus className="h-4 w-4" />
          پوشه جدید بر اساس تاریخ
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl bg-[#141824] border border-white/[0.07] p-5">
          {/* Month Header */}
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-[#F5F7FF] tabular-nums">
              {PERSIAN_MONTHS[jm - 1]} {toPersianDigits(jy)}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrevMonth}
                className="rounded-xl border border-white/10 p-2 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setJy(current.jy);
                  setJm(current.jm);
                  setSelectedIso(today);
                }}
                className="rounded-xl border border-white/10 px-3 py-1.5 text-xs text-[#F5F7FF] hover:bg-white/5"
              >
                امروز
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="rounded-xl border border-white/10 p-2 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Row */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs text-[#9299AD]">
            {PERSIAN_WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="py-2 font-medium">
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: leadingEmpty }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 rounded-xl" />
            ))}
            {bounds.days.map((iso) => {
              const { jd } = toJalali(iso);
              const dayStories = stories.filter((s) => s.date === iso);
              const isToday = iso === today;
              const isSelected = iso === selectedIso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedIso(iso)}
                  className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-right transition-colors ${
                    isSelected
                      ? 'border-[#536DFF] bg-[#536DFF]/15'
                      : isToday
                        ? 'border-[#35D6C5]/60 bg-[#35D6C5]/10'
                        : 'border-white/[0.06] bg-[#0B0D14]/60 hover:border-white/20'
                  }`}
                >
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      isToday ? 'text-[#35D6C5]' : 'text-[#F5F7FF]'
                    }`}
                  >
                    {toPersianDigits(jd)}
                  </span>
                  {dayStories.length > 0 && (
                    <div className="space-y-1">
                      <span className="block text-xs text-[#A8B8FF] tabular-nums">
                        {toPersianDigits(dayStories.length)} استوری
                      </span>
                      <div className="flex gap-1">
                        {dayStories.slice(0, 3).map((s) => (
                          <span
                            key={s.id}
                            className="h-1 flex-1 rounded-full"
                            style={{
                              backgroundColor:
                                s.status === 'published'
                                  ? '#53D88B'
                                  : s.status === 'approved'
                                    ? '#35D6C5'
                                    : '#536DFF',
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Drawer */}
        <div className="xl:col-span-4 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4">
          <div className="border-b border-white/[0.06] pb-3">
            <h3 className="text-base font-bold text-[#F5F7FF] tabular-nums">
              {formatJalaliLong(selectedIso)}
            </h3>
            <p className="mt-1 text-xs text-[#9299AD] tabular-nums">
              {toPersianDigits(selectedStories.length)} استوری در این تاریخ
            </p>
          </div>

          {selectedStories.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9299AD]">
              برای این تاریخ هنوز استوری‌ای ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedStories.map((story, idx) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onViewStories(selectedStories, idx)}
                  className="flex w-full items-center gap-3 rounded-xl bg-[#0B0D14] border border-white/[0.06] p-3 text-right hover:border-[#536DFF]/40 transition-colors"
                >
                  <div className="h-14 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10">
                    <StoryMedia
                      src={story.mediaUrl}
                      alt={story.title}
                      mediaType={story.mediaType}
                      accentColor={story.accentColor}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#F5F7FF] truncate">{story.title}</p>
                    <p className="mt-1 text-xs text-[#9299AD]">
                      <span className={STATUS_TEXT_COLORS[story.status]}>
                        {STATUS_LABELS[story.status]}
                      </span>
                      {' · '}
                      {story.source === 'ai' ? 'تولید AI' : 'آپلود دستی'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
