import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Instagram,
  Link2,
  RefreshCw,
  Send,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { formatJalaliDateTime, toPersianDigits } from '../lib/jalali';
import { PublishJob, StoryItem } from '../types/storyflow';

interface PublishingQueueViewProps {
  mode: 'queue' | 'instagram';
  stories: StoryItem[];
  jobs: PublishJob[];
  igStatus: {
    connected: boolean;
    reason?: string;
    readiness?: { tokenSet: boolean; accountIdSet: boolean };
    account?: { id: string; username: string; followersCount?: number; mediaCount?: number };
    limitations?: string[];
  } | null;
  onRefreshIgStatus: () => void;
  onPublishJobNow: (job: PublishJob) => Promise<void>;
  onUpdateJob: (id: string, patch: Partial<PublishJob>) => Promise<void>;
  onQueueStory: (story: StoryItem) => Promise<void>;
  onBulkQueueStories: (stories: StoryItem[]) => Promise<void>;
}

const CHECKLIST_KEY = 'storyflow_ig_setup_checklist_v1';

const SETUP_STEPS = [
  {
    id: 'pro_account',
    title: 'تبدیل پیج اینستاگرام به Professional',
    desc: 'در تنظیمات اپ اینستاگرام، حساب را به Business یا Creator تبدیل کنید.',
  },
  {
    id: 'fb_page',
    title: 'اتصال پیج به یک Facebook Page',
    desc: 'در Business Suite یا تنظیمات پیج، حساب اینستاگرام را به صفحه فیسبوک متصل کنید.',
  },
  {
    id: 'meta_app',
    title: 'ساخت اپ در Meta Developers و دریافت توکن بلندمدت',
    desc: 'مجوزهای instagram_basic، instagram_content_publish و instagram_manage_insights را فعال کنید.',
  },
  {
    id: 'ig_id',
    title: 'دریافت شناسه عددی INSTAGRAM_BUSINESS_ACCOUNT_ID',
    desc: 'از Graph API Explorer با درخواست me/accounts?fields=instagram_business_account شناسه را بردارید.',
  },
  {
    id: 'secrets',
    title: 'ثبت کلیدها در Secrets سرور (نه در رابط کاربری)',
    desc: 'مقادیر INSTAGRAM_ACCESS_TOKEN و INSTAGRAM_BUSINESS_ACCOUNT_ID را در Settings > Secrets قرار دهید.',
  },
  {
    id: 'https_media',
    title: 'استفاده از لینک عمومی HTTPS برای فایل رسانه',
    desc: 'سرورهای Meta برای انتشار استوری باید مستقیماً به فایل تصویر یا ویدیو دسترسی داشته باشند.',
  },
];

export const PublishingQueueView: React.FC<PublishingQueueViewProps> = ({
  mode,
  stories,
  jobs,
  igStatus,
  onRefreshIgStatus,
  onPublishJobNow,
  onQueueStory,
  onBulkQueueStories,
}) => {
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [bulkPublishing, setBulkPublishing] = useState(false);
  const [selectedApprovedIds, setSelectedApprovedIds] = useState<Set<string>>(new Set());
  const [selectedJobIds, setSelectedJobIds] = useState<Set<string>>(new Set());

  // Setup guide state
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [copiedVar, setCopiedVar] = useState<string | null>(null);
  const [mediaCheckUrl, setMediaCheckUrl] = useState('');
  const [mediaCheckBusy, setMediaCheckBusy] = useState(false);
  const [mediaCheckResult, setMediaCheckResult] = useState<{
    ok: boolean;
    reason: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checkedSteps));
    } catch {
      // ignore
    }
  }, [checkedSteps]);

  const toggleChecklistStep = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedVar(val);
      window.setTimeout(() => setCopiedVar((prev) => (prev === val ? null : prev)), 1800);
    } catch {
      // ignore
    }
  };

  const runMediaPreflight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaCheckUrl.trim()) return;
    setMediaCheckBusy(true);
    setMediaCheckResult(null);
    try {
      const res = await fetch('/api/instagram/check-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: mediaCheckUrl.trim() }),
      });
      const data = (await res.json()) as { ok: boolean; reason: string };
      setMediaCheckResult({ ok: Boolean(data.ok), reason: data.reason || 'بررسی انجام شد.' });
    } catch {
      setMediaCheckResult({ ok: false, reason: 'خطای شبکه در بررسی آدرس رسانه.' });
    } finally {
      setMediaCheckBusy(false);
    }
  };

  const approvedNotPublished = stories.filter(
    (s) => s.status === 'approved' || s.status === 'scheduled'
  );
  const publishableJobs = jobs.filter((j) => j.status !== 'published');

  const toggleApproved = (id: string) => {
    setSelectedApprovedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleJob = (id: string) => {
    setSelectedJobIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runBulkPublishJobs = async () => {
    const targets = publishableJobs.filter((j) => selectedJobIds.has(j.id));
    if (targets.length === 0) return;
    setBulkPublishing(true);
    try {
      for (const job of targets) {
        setBusyJobId(job.id);
        await onPublishJobNow(job);
      }
      setSelectedJobIds(new Set());
    } finally {
      setBusyJobId(null);
      setBulkPublishing(false);
    }
  };

  const runPublish = async (job: PublishJob) => {
    setBusyJobId(job.id);
    try {
      await onPublishJobNow(job);
    } finally {
      setBusyJobId(null);
    }
  };

  if (mode === 'instagram') {
    const progressPct = Math.round((checkedSteps.length / SETUP_STEPS.length) * 100);
    const tokenSet = Boolean(igStatus?.connected || igStatus?.readiness?.tokenSet);
    const accountIdSet = Boolean(igStatus?.connected || igStatus?.readiness?.accountIdSet);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#F5F7FF]">اتصال و راه‌اندازی اینستاگرام</h1>
            <p className="mt-1 text-sm text-[#9299AD]">
              راهنمای گام‌به‌گام انتشار خودکار با Meta Instagram Graph API
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshIgStatus}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141824] px-4 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#536DFF]/50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            بررسی مجدد اتصال
          </button>
        </div>

        {/* Status & Secret Readiness Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                igStatus?.connected
                  ? 'bg-[#35D6C5]/15 text-[#35D6C5]'
                  : 'bg-[#F5B951]/15 text-[#F5B951]'
              }`}
            >
              <Instagram className="h-6 w-6" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h2 className="text-base font-bold text-[#F5F7FF] flex items-center gap-2">
                {igStatus?.connected ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#35D6C5]" />
                    متصل به @{igStatus.account?.username}
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-[#F5B951]" />
                    اتصال رسمی هنوز فعال نشده است
                  </>
                )}
              </h2>
              <p className="text-xs text-[#9299AD] leading-relaxed">
                {igStatus?.connected
                  ? `شناسه حساب: ${igStatus.account?.id} · دنبال‌کنندگان: ${toPersianDigits(
                      igStatus.account?.followersCount ?? 0
                    )} · پست‌ها: ${toPersianDigits(igStatus.account?.mediaCount ?? 0)}`
                  : igStatus?.reason ||
                    'کلیدها صرفاً به‌صورت امن در Secrets سرور نگهداری می‌شوند.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F7FF]">
              <ShieldCheck className="h-4 w-4 text-[#35D6C5]" />
              وضعیت متغیرهای امنیتی سرور
            </div>
            {(['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_BUSINESS_ACCOUNT_ID'] as const).map(
              (envName) => {
                const ok = envName === 'INSTAGRAM_ACCESS_TOKEN' ? tokenSet : accountIdSet;
                return (
                  <div
                    key={envName}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0D14] border border-white/[0.06] px-3 py-2"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          ok ? 'bg-[#53D88B]' : 'bg-[#F5B951]'
                        }`}
                      />
                      <span dir="ltr" className="text-xs font-mono text-[#E2E6F3] truncate">
                        {envName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(envName)}
                      className="shrink-0 rounded-md p-1 text-[#9299AD] hover:text-[#35D6C5]"
                      title="کپی نام متغیر"
                    >
                      {copiedVar === envName ? (
                        <Check className="h-3.5 w-3.5 text-[#53D88B]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                );
              }
            )}
          </div>
        </section>

        {/* Interactive Step-by-Step Setup Checklist */}
        <section className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F5F7FF]">چک‌لیست راه‌اندازی گام‌به‌گام</h3>
              <p className="text-xs text-[#9299AD] mt-0.5 tabular-nums">
                پیشرفت شما: {toPersianDigits(checkedSteps.length)} از {toPersianDigits(SETUP_STEPS.length)} ({toPersianDigits(progressPct)}٪)
              </p>
            </div>
            <div className="w-40 h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#35D6C5] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SETUP_STEPS.map((step, i) => {
              const done = checkedSteps.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleChecklistStep(step.id)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-right transition-colors ${
                    done
                      ? 'bg-[#35D6C5]/10 border-[#35D6C5]/35'
                      : 'bg-[#0B0D14] border-white/[0.07] hover:border-white/20'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      done
                        ? 'bg-[#35D6C5] border-[#35D6C5] text-[#0B0D14]'
                        : 'border-white/25 text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  </span>
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-semibold ${
                        done ? 'text-[#35D6C5] line-through' : 'text-[#F5F7FF]'
                      }`}
                    >
                      {toPersianDigits(i + 1)}. {step.title}
                    </p>
                    <p className="text-xs text-[#9299AD] leading-relaxed">{step.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* HTTPS Media Preflight Checker */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={runMediaPreflight}
            className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#F5F7FF]">
              <Link2 className="h-4 w-4 text-[#536DFF]" />
              تست آماده بودن لینک رسانه (HTTPS Preflight)
            </div>
            <p className="text-xs text-[#9299AD]">
              پیش از ارسال به صف انتشار، بررسی کنید که آیا سرورهای Meta می‌توانند فایل را بخوانند یا نه.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                dir="ltr"
                value={mediaCheckUrl}
                onChange={(e) => setMediaCheckUrl(e.target.value)}
                placeholder="https://cdn.example.com/story.jpg"
                className="flex-1 rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={mediaCheckBusy || !mediaCheckUrl.trim()}
                className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
              >
                {mediaCheckBusy ? 'در حال بررسی...' : 'بررسی لینک'}
              </button>
            </div>
            {mediaCheckResult && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  mediaCheckResult.ok
                    ? 'bg-[#53D88B]/10 border-[#53D88B]/35 text-[#53D88B]'
                    : 'bg-[#FF6B7A]/10 border-[#FF6B7A]/35 text-[#FFD0D6]'
                }`}
              >
                {mediaCheckResult.reason}
              </div>
            )}
          </form>

          <div className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#F5F7FF]">دسترسی‌های مورد نیاز و نکات کلیدی</h3>
            <ul className="space-y-2 text-xs text-[#9299AD] list-disc pr-5 leading-relaxed">
              <li>
                مجوزهای لازم:{' '}
                <span dir="ltr" className="font-mono text-[#F5F7FF]">
                  instagram_basic, instagram_content_publish, instagram_manage_insights
                </span>
              </li>
              <li>درخواست نمونه برای گرفتن شناسه حساب:</li>
            </ul>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0D14] border border-white/[0.06] px-3 py-2">
              <code dir="ltr" className="text-xs font-mono text-[#35D6C5] truncate">
                GET /v21.0/me/accounts?fields=instagram_business_account
              </code>
              <button
                type="button"
                onClick={() =>
                  void copyText('GET /v21.0/me/accounts?fields=instagram_business_account')
                }
                className="shrink-0 rounded-md p-1 text-[#9299AD] hover:text-[#35D6C5]"
                title="کپی دستور"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs text-[#9299AD]">
              انتشار جعلی هرگز شبیه‌سازی نمی‌شود؛ در صورت خطا، پیام دقیق Meta نمایش داده می‌شود.
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F7FF]">صف انتشار</h1>
        <p className="mt-1 text-sm text-[#9299AD]">
          ارسال و پیگیری استوری‌های تأییدشده
        </p>
      </div>

      {/* Approved Stories ready to queue */}
      <section className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#F5F7FF]">
            استوری‌های تأییدشده آماده صف انتشار ({toPersianDigits(approvedNotPublished.length)})
          </h2>
          {approvedNotPublished.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (approvedNotPublished.every((s) => selectedApprovedIds.has(s.id))) {
                    setSelectedApprovedIds(new Set());
                  } else {
                    setSelectedApprovedIds(new Set(approvedNotPublished.map((s) => s.id)));
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#F5F7FF] hover:border-[#35D6C5]/50"
              >
                {approvedNotPublished.every((s) => selectedApprovedIds.has(s.id)) ? (
                  <CheckSquare className="h-3.5 w-3.5 text-[#35D6C5]" />
                ) : (
                  <Square className="h-3.5 w-3.5 text-[#9299AD]" />
                )}
                انتخاب همه
              </button>
              {selectedApprovedIds.size > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const targets = approvedNotPublished.filter((s) =>
                      selectedApprovedIds.has(s.id)
                    );
                    await onBulkQueueStories(targets);
                    setSelectedApprovedIds(new Set());
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#536DFF] hover:bg-[#647BFF] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  افزودن {toPersianDigits(selectedApprovedIds.size)} مورد به صف
                </button>
              )}
            </div>
          )}
        </div>
        {approvedNotPublished.length === 0 ? (
          <p className="text-xs text-[#9299AD] py-3">
            استوری تأییدشده جدیدی در انتظار صف انتشار نیست.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {approvedNotPublished.map((s) => {
              const checked = selectedApprovedIds.has(s.id);
              return (
                <div
                  key={s.id}
                  onClick={() => toggleApproved(s.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#0B0D14] border p-3 transition-colors ${
                    checked ? 'border-[#35D6C5]' : 'border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        checked
                          ? 'bg-[#35D6C5] border-[#35D6C5] text-[#0B0D14]'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F7FF] truncate">{s.title}</p>
                      <p className="text-xs text-[#9299AD] tabular-nums">{s.date}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onQueueStory(s);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#536DFF]/20 px-3 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30"
                  >
                    <Send className="h-3 w-3" />
                    افزودن
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Jobs Table */}
      <section className="rounded-2xl bg-[#141824] border border-white/[0.07] overflow-hidden">
        {publishableJobs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
            <button
              type="button"
              onClick={() => {
                if (publishableJobs.every((j) => selectedJobIds.has(j.id))) {
                  setSelectedJobIds(new Set());
                } else {
                  setSelectedJobIds(new Set(publishableJobs.map((j) => j.id)));
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#F5F7FF] hover:text-[#35D6C5]"
            >
              {publishableJobs.every((j) => selectedJobIds.has(j.id)) ? (
                <CheckSquare className="h-4 w-4 text-[#35D6C5]" />
              ) : (
                <Square className="h-4 w-4 text-[#9299AD]" />
              )}
              انتخاب همه صف
            </button>
            {selectedJobIds.size > 0 && (
              <button
                type="button"
                disabled={bulkPublishing}
                onClick={() => void runBulkPublishJobs()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#536DFF] hover:bg-[#647BFF] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {bulkPublishing
                  ? 'در حال انتشار...'
                  : `انتشار ${toPersianDigits(selectedJobIds.size)} مورد انتخاب‌شده`}
              </button>
            )}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-white/[0.06] text-[#9299AD]">
              <tr>
                <th className="px-4 py-3 w-10 font-medium">انتخاب</th>
                <th className="px-4 py-3 font-medium">استوری</th>
                <th className="px-4 py-3 font-medium">وضعیت</th>
                <th className="px-4 py-3 font-medium">دفعات تلاش</th>
                <th className="px-4 py-3 font-medium">آخرین به‌روزرسانی</th>
                <th className="px-4 py-3 font-medium">پیام / نتیجه</th>
                <th className="px-4 py-3 font-medium">اقدام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#9299AD]">
                    صف انتشار در حال حاضر خالی است.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => {
                  const canSelect = job.status !== 'published';
                  const checked = selectedJobIds.has(job.id);
                  return (
                    <tr key={job.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        {canSelect && (
                          <button
                            type="button"
                            onClick={() => toggleJob(job.id)}
                            className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                              checked
                                ? 'bg-[#35D6C5] border-[#35D6C5] text-[#0B0D14]'
                                : 'border-white/25 text-transparent hover:border-[#35D6C5]'
                            }`}
                            aria-label="انتخاب مورد صف"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#F5F7FF]">{job.storyTitle}</td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            job.status === 'published'
                              ? 'text-[#53D88B]'
                              : job.status === 'failed'
                                ? 'text-[#FF6B7A]'
                                : job.status === 'publishing'
                                  ? 'text-[#536DFF]'
                                  : 'text-[#F5B951]'
                          }
                        >
                          {job.status === 'published'
                            ? 'منتشر شده'
                            : job.status === 'failed'
                              ? 'ناموفق'
                              : job.status === 'publishing'
                                ? 'در حال انتشار'
                                : 'در صف'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#F5F7FF]">
                        {toPersianDigits(job.attempts)}
                      </td>
                      <td className="px-4 py-3 text-[#9299AD] tabular-nums">
                        {formatJalaliDateTime(job.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-[#9299AD] max-w-xs truncate">
                        {job.igMediaId ? `IG ID: ${job.igMediaId}` : job.errorMessage || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {canSelect && (
                          <button
                            type="button"
                            disabled={busyJobId === job.id || bulkPublishing}
                            onClick={() => void runPublish(job)}
                            className="rounded-lg bg-[#536DFF]/20 px-3 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/30 disabled:opacity-50 whitespace-nowrap"
                          >
                            {busyJobId === job.id
                              ? 'در حال ارسال...'
                              : job.status === 'failed'
                                ? 'تلاش مجدد'
                                : 'انتشار اکنون'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
