import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as XLSX from 'xlsx';
import { Download, Printer } from 'lucide-react';
import {
  addDays,
  formatJalali,
  formatJalaliShort,
  getPersianWeekday,
  getTodayIso,
  toPersianDigits,
} from '../lib/jalali';
import { ContentFolder, STATUS_LABELS, StoryItem } from '../types/storyflow';

interface ReportsViewProps {
  stories: StoryItem[];
  folders: ContentFolder[];
  igConnected: boolean;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  stories,
  folders,
  igConnected,
}) => {
  const [range, setRange] = useState<'7d' | '14d' | '30d' | 'all'>('30d');
  const [folderFilter, setFolderFilter] = useState<string>('all');

  const today = getTodayIso();
  const filteredStories = useMemo(() => {
    const startCut =
      range === '7d'
        ? addDays(today, -6)
        : range === '14d'
          ? addDays(today, -13)
          : range === '30d'
            ? addDays(today, -29)
            : '';

    return stories
      .filter((s) => folderFilter === 'all' || s.folderId === folderFilter)
      .filter((s) => (!startCut ? true : s.date >= startCut));
  }, [stories, range, folderFilter, today]);

  const stats = useMemo(() => {
    const total = filteredStories.length;
    const published = filteredStories.filter((s) => s.status === 'published').length;
    const drafts = filteredStories.filter((s) => s.status === 'draft').length;
    const failed = filteredStories.filter((s) => s.status === 'failed').length;
    const aiCount = filteredStories.filter((s) => s.source === 'ai').length;
    const manualCount = filteredStories.filter((s) => s.source === 'manual').length;
    const completionPct = total > 0 ? Math.round((published / total) * 100) : 0;
    const activeDays = new Set(filteredStories.map((s) => s.date)).size;
    return { total, published, drafts, failed, aiCount, manualCount, completionPct, activeDays };
  }, [filteredStories]);

  const dailySeries = useMemo(() => {
    const byDate = new Map<string, number>();
    filteredStories.forEach((s) => byDate.set(s.date, (byDate.get(s.date) || 0) + 1));
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({
        date: formatJalaliShort(date),
        count,
      }));
  }, [filteredStories]);

  const sourceSeries = [
    { name: 'تولید با AI', value: stats.aiCount, color: '#8A5CFF' },
    { name: 'آپلود دستی', value: stats.manualCount, color: '#35D6C5' },
  ];

  const mostActiveDay = useMemo(() => {
    const counts = new Map<string, number>();
    filteredStories.forEach((s) => {
      const wd = getPersianWeekday(s.date);
      counts.set(wd, (counts.get(wd) || 0) + 1);
    });
    let best = '—';
    let max = 0;
    counts.forEach((val, key) => {
      if (val > max) {
        max = val;
        best = key;
      }
    });
    return { day: best, count: max };
  }, [filteredStories]);

  const exportExcel = () => {
    const rows = filteredStories.map((s) => ({
      عنوان: s.title,
      'تاریخ شمسی': formatJalali(s.date),
      وضعیت: STATUS_LABELS[s.status],
      منبع: s.source === 'ai' ? 'هوش مصنوعی' : 'دستی',
      دسته‌بندی: s.category || 'عمومی',
      تیتر: s.headline || '',
      کپشن: s.caption || '',
      'شناسه اینستاگرام': s.igMediaId || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'StoryFlow Report');
    XLSX.writeFile(wb, `storyflow-report-${today}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">گزارش‌ها و تحلیل</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            آمار واقعی تولید محتوا و عملکرد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/35 px-4 py-2 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/25"
          >
            <Download className="h-3.5 w-3.5" />
            خروجی Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF]/15 border border-[#536DFF]/35 px-4 py-2 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/25"
          >
            <Printer className="h-3.5 w-3.5" />
            چاپ / PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#141824] border border-white/[0.07] p-3 no-print">
        <div className="flex items-center gap-1">
          {[
            { id: '7d', label: '۷ روز اخیر' },
            { id: '14d', label: '۱۴ روز اخیر' },
            { id: '30d', label: '۳۰ روز اخیر' },
            { id: 'all', label: 'کل دوره' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id as '7d' | '14d' | '30d' | 'all')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                range === opt.id ? 'bg-[#536DFF] text-white' : 'text-[#9299AD] hover:text-[#F5F7FF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-1.5 text-xs text-[#F5F7FF]"
        >
          <option value="all">همه پوشه‌ها</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
      </div>

      {/* Internal Content KPIs */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-[#9299AD]">
          آمار داخلی پایگاه داده
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'کل استوری‌ها', value: toPersianDigits(stats.total), color: '#F5F7FF' },
            { label: 'منتشر شده', value: toPersianDigits(stats.published), color: '#53D88B' },
            { label: 'پیش‌نویس‌ها', value: toPersianDigits(stats.drafts), color: '#F5B951' },
            { label: 'انتشار ناموفق', value: toPersianDigits(stats.failed), color: '#FF6B7A' },
            { label: 'تولیدشده با AI', value: toPersianDigits(stats.aiCount), color: '#8A5CFF' },
            { label: 'ایجاد دستی', value: toPersianDigits(stats.manualCount), color: '#35D6C5' },
            { label: 'درصد تکمیل', value: `${toPersianDigits(stats.completionPct)}٪`, color: '#536DFF' },
            {
              label: 'فعال‌ترین روز هفته',
              value: mostActiveDay.day,
              color: '#F5F7FF',
            },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl bg-[#141824] border border-white/[0.07] p-4 print-surface"
            >
              <p className="text-xs text-[#9299AD]">{k.label}</p>
              <p
                className="mt-1.5 text-2xl font-bold tabular-nums print-text-dark"
                style={{ color: k.color }}
              >
                {k.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 print-surface">
          <h3 className="text-sm font-semibold text-[#F5F7FF] mb-4 print-text-dark">
            فعالیت روزانه استوری‌ها (تقویم شمسی)
          </h3>
          {dailySeries.length === 0 ? (
            <p className="py-16 text-center text-xs text-[#9299AD]">داده‌ای در این بازه ثبت نشده است.</p>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#9299AD" fontSize={11} />
                  <YAxis stroke="#9299AD" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141824',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F5F7FF',
                    }}
                  />
                  <Bar dataKey="count" name="تعداد استوری" fill="#536DFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 print-surface">
          <h3 className="text-sm font-semibold text-[#F5F7FF] mb-4 print-text-dark">
            نسبت تولید AI در برابر دستی
          </h3>
          {stats.total === 0 ? (
            <p className="py-16 text-center text-xs text-[#9299AD]">داده‌ای موجود نیست.</p>
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sourceSeries}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={4}
                  >
                    {sourceSeries.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141824',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F5F7FF',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex justify-center gap-6 text-xs text-[#9299AD] mt-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8A5CFF]" />
              AI ({toPersianDigits(stats.aiCount)})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#35D6C5]" />
              دستی ({toPersianDigits(stats.manualCount)})
            </span>
          </div>
        </div>
      </section>

      {/* Honest Instagram Insights Section */}
      <section className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 print-surface">
        <h3 className="text-sm font-semibold text-[#F5F7FF] print-text-dark">
          آمار واقعی عملکرد اینستاگرام (Instagram Insights)
        </h3>
        <p className="mt-1.5 text-xs text-[#9299AD]">
          {igConnected
            ? 'برای مشاهده Reach و Replies از بخش آزمون A/B استفاده کنید.'
            : 'Meta Graph API پیکربندی نشده؛ هیچ آمار جعلی نمایش داده نمی‌شود.'}
        </p>
      </section>
    </div>
  );
};
