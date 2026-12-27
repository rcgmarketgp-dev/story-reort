import React, { useMemo, useState } from 'react';
import { History, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  ACTIVITY_ACTION_COLORS,
  ACTIVITY_ACTION_LABELS,
  ActivityAction,
  ActivityEntry,
} from '../lib/activityHistory';
import { formatJalaliDateTime, toPersianDigits } from '../lib/jalali';
import { StoryItem } from '../types/storyflow';

interface HistoryViewProps {
  entries: ActivityEntry[];
  onRestoreSnapshot: (entry: ActivityEntry) => Promise<void>;
  onClearHistory: () => void;
  existingStoryIds: Set<string>;
}

const FILTER_GROUPS: Array<{ id: 'all' | 'edit' | 'workflow' | 'web' | 'export'; label: string }> = [
  { id: 'all', label: 'همه فعالیت‌ها' },
  { id: 'edit', label: 'ویرایش و قالب' },
  { id: 'workflow', label: 'تأیید و صف انتشار' },
  { id: 'web', label: 'جستجو و تولید محتوا' },
  { id: 'export', label: 'خروجی و حذف' },
];

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  onRestoreSnapshot,
  onClearHistory,
  existingStoryIds,
}) => {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<'all' | 'edit' | 'workflow' | 'web' | 'export'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const matchGroup = (action: ActivityAction) => {
      if (group === 'all') return true;
      if (group === 'edit') return ['create', 'edit', 'template', 'move', 'duplicate', 'restore'].includes(action);
      if (group === 'workflow') return ['approve', 'comment', 'queue'].includes(action);
      if (group === 'web') return action === 'research';
      if (group === 'export') return action === 'export' || action === 'delete';
      return true;
    };

    return entries
      .filter((e) => matchGroup(e.action))
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          e.targetTitle.toLowerCase().includes(q) ||
          e.detail.toLowerCase().includes(q) ||
          e.actorName.toLowerCase().includes(q)
        );
      });
  }, [entries, group, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF] inline-flex items-center gap-2.5">
            <History className="h-6 w-6 text-[#35D6C5]" />
            تاریخچه استفاده و ویرایش
          </h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            ثبت خودکار تغییرات استوری‌ها با امکان بازگردانی نسخه قبلی
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141824] px-3.5 py-2 text-xs text-[#9299AD] hover:border-[#FF6B7A]/40 hover:text-[#FF6B7A] transition-colors whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            پاکسازی تاریخچه
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl bg-[#141824]/80 border border-white/[0.06] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                group === g.id
                  ? 'bg-[#536DFF] text-white'
                  : 'text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="relative md:w-64">
          <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9299AD]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در عنوان یا نام کاربر..."
            className="w-full rounded-xl bg-[#0B0D14] border border-white/10 pr-9 pl-3 py-1.5 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
          />
        </div>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141824]/60 border border-dashed border-white/10 py-14 text-center space-y-2">
          <History className="mx-auto h-7 w-7 text-[#9299AD]/60" />
          <p className="text-sm text-[#9299AD]">
            هنوز رویدادی در این بخش ثبت نشده است.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#141824] border border-white/[0.07] divide-y divide-white/[0.05]">
          {filtered.map((entry) => {
            const canRestore = Boolean(
              entry.previousSnapshot &&
                entry.targetId &&
                existingStoryIds.has(entry.targetId)
            );
            return (
              <div
                key={entry.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-xs font-medium ${ACTIVITY_ACTION_COLORS[entry.action]}`}
                    >
                      {ACTIVITY_ACTION_LABELS[entry.action]}
                    </span>
                    <span className="text-sm font-semibold text-[#F5F7FF] truncate">
                      {entry.targetTitle}
                    </span>
                  </div>
                  <p className="text-xs text-[#9299AD] leading-relaxed">
                    {entry.detail}
                  </p>
                  <p className="text-xs text-[#9299AD]/75 tabular-nums">
                    {entry.actorName} ({entry.actorRole}) · {formatJalaliDateTime(entry.timestamp)}
                  </p>
                </div>

                {canRestore && (
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={async () => {
                      setBusyId(entry.id);
                      try {
                        await onRestoreSnapshot(entry);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#53D88B]/12 border border-[#53D88B]/30 px-3 py-1.5 text-xs font-medium text-[#53D88B] hover:bg-[#53D88B]/20 disabled:opacity-50 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {busyId === entry.id ? 'در حال بازگردانی...' : 'برگرداندن نسخه قبل'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {entries.length > 0 && (
        <p className="text-xs text-[#9299AD]/70 text-center tabular-nums">
          نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(entries.length)} رویداد ثبت‌شده
        </p>
      )}
    </div>
  );
};

export type { StoryItem };
