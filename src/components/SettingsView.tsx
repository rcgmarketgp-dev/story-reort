import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import {
  FOLDER_TYPE_LABELS,
  FolderType,
  IntegrationHealth,
  WorkspaceSetting,
} from '../types/storyflow';

interface SettingsViewProps {
  settings: WorkspaceSetting | null;
  health: IntegrationHealth | null;
  userEmail?: string | null;
  onSaveSettings: (setting: Omit<WorkspaceSetting, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  health,
  userEmail,
  onSaveSettings,
  onNotify,
}) => {
  const [brandName, setBrandName] = useState(settings?.brandName || 'گروه تجاری رضایی (RCG)');
  const [instagramHandle, setInstagramHandle] = useState(settings?.instagramHandle || '@rcg.machinery');
  const [dailyStoryTarget, setDailyStoryTarget] = useState(settings?.dailyStoryTarget || 5);
  const [defaultFolderType, setDefaultFolderType] = useState<FolderType>(
    settings?.defaultFolderType || 'weekly'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setBrandName(settings.brandName);
      setInstagramHandle(settings.instagramHandle);
      setDailyStoryTarget(settings.dailyStoryTarget);
      setDefaultFolderType(settings.defaultFolderType);
    }
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        brandName: brandName.trim() || 'StoryFlow',
        instagramHandle: instagramHandle.trim(),
        dailyStoryTarget: Math.max(1, Number(dailyStoryTarget || 5)),
        defaultFolderType,
        demoInitialized: Boolean(settings?.demoInitialized),
      });
      onNotify('تنظیمات فضای کار ذخیره شد.', 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F7FF]">تنظیمات</h1>
        <p className="mt-1 text-sm text-[#9299AD]">
          اطلاعات برند و وضعیت سرویس‌های متصل
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#141824] border border-white/[0.07] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">نام برند / تیم</label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">شناسه اینستاگرام</label>
            <input
              type="text"
              dir="ltr"
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">هدف تعداد استوری روزانه</label>
            <input
              type="number"
              min={1}
              max={50}
              value={dailyStoryTarget}
              onChange={(e) => setDailyStoryTarget(Number(e.target.value))}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF] tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">نوع پوشه پیش‌فرض</label>
            <select
              value={defaultFolderType}
              onChange={(e) => setDefaultFolderType(e.target.value as FolderType)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2.5 text-sm text-[#F5F7FF]"
            >
              {(Object.keys(FOLDER_TYPE_LABELS) as FolderType[]).map((t) => (
                <option key={t} value={t}>
                  {FOLDER_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
        </button>
      </form>

      {/* Server-side integration status (read-only, no API key inputs!) */}
      <section className="rounded-2xl bg-[#141824] border border-white/[0.07] p-6 space-y-3 text-xs">
        <h2 className="text-sm font-semibold text-[#F5F7FF]">وضعیت سرویس‌های سمت سرور</h2>
        <div className="divide-y divide-white/[0.06]">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">حساب کاربری متصل</span>
            <span dir="ltr" className="font-mono text-[#F5F7FF]">{userEmail || '—'}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">مدل پیش‌فرض AI</span>
            <span dir="ltr" className="font-mono text-[#F5F7FF]">{health?.defaultModel || 'gemini-helium'}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">حالت محلی و رایگان (Rule-Based)</span>
            <span className="text-[#53D88B] font-medium">فعال و پشتیبان خودکار</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">ارائه‌دهنده هوش مصنوعی فعال</span>
            <span className="text-[#35D6C5] font-medium">{health?.activeAiProvider || '—'}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">پیکربندی OpenAI-Compatible (سرور)</span>
            <span className={health?.openaiConfigured ? 'text-[#53D88B]' : 'text-[#9299AD]'}>
              {health?.openaiConfigured ? 'فعال' : 'اختیاری (مثلاً Groq / OpenRouter)'}
            </span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="text-[#9299AD]">اتصال رسمی Meta Instagram Graph API</span>
            <span className={health?.instagramConfigured ? 'text-[#53D88B]' : 'text-[#F5B951]'}>
              {health?.instagramConfigured ? 'پیکربندی‌شده' : 'نیاز به تنظیم متغیرهای سرور'}
            </span>
          </div>
        </div>
        <p className="pt-2 text-[#9299AD]">
          حالت رایگان هیچ کلید API نمی‌خواهد. کلیدهای اختیاری AI در Secrets سرور نگهداری می‌شوند.
        </p>
      </section>
    </div>
  );
};
