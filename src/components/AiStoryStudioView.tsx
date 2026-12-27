import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  FolderPlus,
  Globe,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getTodayIso, toPersianDigits } from '../lib/jalali';
import {
  BrandVoiceProfile,
  ContentFolder,
  COPYWRITING_ANGLE_LABELS,
  CopywritingVariation,
  DEMO_IMAGES,
  GeneratedStoryVariation,
  ReferenceDesign,
  ResearchResult,
  StoryItem,
  TONE_PRESET_LABELS,
  TonePreset,
  WATERMARK_POSITION_LABELS,
  WatermarkPosition,
} from '../types/storyflow';
import {
  buildFreeResearchResult,
  FREE_STUDIO_BACKGROUNDS,
  generateFreeStories,
} from '../lib/freeStudio';
import { StoryMedia } from './StoryMedia';

interface AiStoryStudioViewProps {
  folders: ContentFolder[];
  references: ReferenceDesign[];
  brandVoices: BrandVoiceProfile[];
  onCreateStory: (payload: Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCreateBrandVoice: (payload: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateBrandVoice: (id: string, patch: Partial<BrandVoiceProfile>) => Promise<void>;
  onDeleteBrandVoice: (voice: BrandVoiceProfile) => void;
  onLogResearch?: (query: string, detail: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const WATERMARK_POS_STYLE: Record<WatermarkPosition, string> = {
  'top-right': 'top-4 right-4',
  'top-left': 'top-4 left-4',
  'bottom-right': 'bottom-16 right-4',
  'bottom-left': 'bottom-16 left-4',
};

export const AiStoryStudioView: React.FC<AiStoryStudioViewProps> = ({
  folders,
  references,
  brandVoices,
  onCreateStory,
  onCreateBrandVoice,
  onUpdateBrandVoice,
  onDeleteBrandVoice,
  onLogResearch,
  onNotify,
}) => {
  const [studioTab, setStudioTab] = useState<'generator' | 'brand-voice'>('generator');
  const [engineMode, setEngineMode] = useState<'free' | 'ai'>('free');

  // Generator fields — tailored to woodworking & MDF cutting machinery
  const [machineName, setMachineName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState('ماشین‌ابزار برش چوب و MDF');
  const [sellingPoints, setSellingPoints] = useState('');
  const [priceTerms, setPriceTerms] = useState('');
  const [targetAudience, setTargetAudience] = useState('کارگاه‌های کابینت‌سازی، نجاری و تولید MDF');
  const [objective, setObjective] = useState('جذب لید و درخواست مشاوره در دایرکت');
  const [storyCount, setStoryCount] = useState(3);
  const [selectedRefIds, setSelectedRefIds] = useState<string[]>([]);
  const [customWebUrl, setCustomWebUrl] = useState('');
  const [browsingUrl, setBrowsingUrl] = useState<string | null>(null);
  const defaultVoice = useMemo(
    () => brandVoices.find((v) => v.isDefault) || brandVoices[0],
    [brandVoices]
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('');
  const activeVoice = useMemo(
    () => brandVoices.find((v) => v.id === selectedVoiceId) || defaultVoice,
    [brandVoices, selectedVoiceId, defaultVoice]
  );

  const [research, setResearch] = useState<ResearchResult | null>(null);
  const [researching, setResearching] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingImageIdx, setGeneratingImageIdx] = useState<number | null>(null);
  const [variations, setVariations] = useState<GeneratedStoryVariation[]>([]);
  const [variationImages, setVariationImages] = useState<Record<number, string>>({});
  const [modelUsed, setModelUsed] = useState('');
  const [targetFolderId, setTargetFolderId] = useState(folders[0]?.id || '');
  const [targetDate, setTargetDate] = useState(getTodayIso());
  const [activeVarIdx, setActiveVarIdx] = useState(0);
  const [activeAngleBySlide, setActiveAngleBySlide] = useState<Record<number, string>>({});

  const applyCopyVariation = (slideIdx: number, copyVar: CopywritingVariation) => {
    setActiveAngleBySlide((prev) => ({ ...prev, [slideIdx]: copyVar.angle }));
    setVariations((prev) =>
      prev.map((item, i) =>
        i === slideIdx
          ? {
              ...item,
              headline: copyVar.headline,
              caption: copyVar.caption,
              ctaText: copyVar.ctaText,
              bannedViolations: copyVar.bannedViolations || [],
            }
          : item
      )
    );
  };

  // Brand Voice Editor state
  const [bvName, setBvName] = useState('');
  const [bvTone, setBvTone] = useState<TonePreset>('formal_industrial');
  const [bvInstructions, setBvInstructions] = useState('');
  const [bvHashtags, setBvHashtags] = useState('#RCG, #برش_MDF, #ماشین_آلات_چوب, #دورکن');
  const [bvWatermarkText, setBvWatermarkText] = useState('@rcg.wood');
  const [bvWatermarkPos, setBvWatermarkPos] = useState<WatermarkPosition>('top-left');
  const [bvWatermarkOpacity, setBvWatermarkOpacity] = useState(0.75);
  const [bvBannedPhrases, setBvBannedPhrases] = useState('ارزان‌ترین در ایران, صد درصد تضمینی');
  const [bvIsDefault, setBvIsDefault] = useState(true);
  const [editingBvId, setEditingBvId] = useState<string | null>(null);
  const [savingBv, setSavingBv] = useState(false);

  const toggleReference = (id: string) => {
    setSelectedRefIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev
    );
  };

  const handleResearch = async () => {
    if (!machineName.trim()) {
      onNotify('ابتدا نام دستگاه یا ماشین‌ابزار چوب و MDF را وارد کنید.', 'error');
      return;
    }
    setResearching(true);
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ machineName, brand, model, category }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در جستجوی اینترنت.');
      setResearch(data as ResearchResult);
      onLogResearch?.(machineName.trim(), `جستجوی منابع اینترنتی برای ${machineName.trim()} (${data.provider || 'وب'})`);
      onNotify(
        data.fallbackUsed
          ? 'نتایج زنده وب (Wikipedia/DuckDuckGo) دریافت شد.'
          : 'نتایج پژوهش وب با ذکر منابع دریافت شد.',
        'success'
      );
    } catch (err) {
      setResearch(buildFreeResearchResult(machineName, brand, model, category));
      onNotify(
        `${err instanceof Error ? err.message : 'خطا در جستجو.'} لینک‌های جستجوی مستقیم آماده شد.`,
        'error'
      );
    } finally {
      setResearching(false);
    }
  };

  const handleBrowseSource = async (urlToFetch: string) => {
    const clean = urlToFetch.trim();
    if (!clean.startsWith('https://')) {
      onNotify('فقط آدرس‌های عمومی HTTPS قابل مرور هستند.', 'error');
      return;
    }
    setBrowsingUrl(clean);
    try {
      const res = await fetch('/api/web/fetch-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      const data = (await res.json()) as { title?: string; excerpt?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'مرور صفحه ناموفق بود.');
      const snippet = (data.excerpt || '').slice(0, 420);
      setSellingPoints((prev) =>
        prev.trim() ? `${prev.trim()}\n${snippet}` : snippet
      );
      setCustomWebUrl('');
      onLogResearch?.(data.title || clean, `مرور منبع وب و افزودن خلاصه به محتوا: ${clean}`);
      onNotify(`خلاصه صفحه «${data.title || 'منبع وب'}» به مزایا و نکات کلیدی اضافه شد.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'مرور لینک ناموفق بود.', 'error');
    } finally {
      setBrowsingUrl(null);
    }
  };

  const runFreeGeneration = () => {
    const chosenRefs = references.filter((r) => selectedRefIds.includes(r.id));
    const generated = generateFreeStories({
      machineName,
      brand,
      model,
      category,
      sellingPoints,
      priceTerms,
      targetAudience,
      objective,
      storyCount,
      references: chosenRefs,
      brandVoice: activeVoice,
    });
    const nextImgs: Record<number, string> = {};
    generated.forEach((_v, idx) => {
      nextImgs[idx] = FREE_STUDIO_BACKGROUNDS[idx % FREE_STUDIO_BACKGROUNDS.length].url;
    });
    setVariations(generated);
    setVariationImages(nextImgs);
    setModelUsed('free-template-no-ai');
    setActiveVarIdx(0);
    setActiveAngleBySlide({});
    onNotify(`${toPersianDigits(generated.length)} نسخه با قالب‌ساز رایگان (بدون AI) ساخته شد.`, 'success');
  };

  const handleGenerateStories = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineName.trim()) {
      onNotify('نام دستگاه الزامی است.', 'error');
      return;
    }
    if (engineMode === 'free') {
      runFreeGeneration();
      return;
    }
    setGenerating(true);
    setVariations([]);
    try {
      const chosenRefs = references
        .filter((r) => selectedRefIds.includes(r.id))
        .map((r) => ({
          name: r.name,
          designStyle: r.designStyle,
          colorPalette: r.colorPalette,
          layoutNotes: r.layoutNotes,
        }));

      const res = await fetch('/api/ai/generate-stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineName,
          brand,
          model,
          category,
          sellingPoints,
          priceTerms,
          targetAudience,
          objective,
          storyCount,
          mode: 'auto',
          researchSummary: research
            ? `${research.summary}\nمشخصات تأییدشده: ${research.verifiedSpecs.join(' | ')}\nموارد تأییدنشده: ${research.unverifiedNotes.join(' | ')}`
            : undefined,
          references: chosenRefs,
          brandVoice: activeVoice
            ? {
                name: activeVoice.name,
                toneLabel: TONE_PRESET_LABELS[activeVoice.tonePreset],
                customInstructions: activeVoice.customInstructions,
                defaultHashtags: activeVoice.defaultHashtags,
                watermarkText: activeVoice.watermarkText,
                bannedPhrases: activeVoice.bannedPhrases,
              }
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تولید استوری ناموفق بود.');
      const items = data.variations || [];
      const nextImgs: Record<number, string> = {};
      items.forEach((_v: unknown, idx: number) => {
        nextImgs[idx] = FREE_STUDIO_BACKGROUNDS[idx % FREE_STUDIO_BACKGROUNDS.length].url;
      });
      setVariations(items);
      setVariationImages(nextImgs);
      setModelUsed(data.modelUsed || 'gemini-helium');
      setActiveVarIdx(0);
      setActiveAngleBySlide({});
      onNotify(
        data.notice
          ? String(data.notice)
          : `${toPersianDigits(items.length)} نسخه استوری تولید شد.`,
        'success'
      );
    } catch {
      runFreeGeneration();
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateVisual = async (idx: number, direction: string) => {
    setGeneratingImageIdx(idx);
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${brand} ${machineName} ${model}. ${direction}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تولید تصویر ناموفق بود.');
      setVariationImages((prev) => ({ ...prev, [idx]: data.url }));
      onNotify('تصویر عمودی ۹:۱۶ استوری ساخته شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تولید تصویر.', 'error');
    } finally {
      setGeneratingImageIdx(null);
    }
  };

  const handleSaveVariation = async (
    v: GeneratedStoryVariation,
    idx: number,
    status: 'draft' | 'approved'
  ) => {
    const folderId = targetFolderId || folders[0]?.id;
    if (!folderId) {
      onNotify('ابتدا یک پوشه محتوا بسازید تا استوری در آن ذخیره شود.', 'error');
      return;
    }
    await onCreateStory({
      folderId,
      date: targetDate,
      title: v.title,
      headline: v.headline,
      caption: v.caption,
      ctaText: v.ctaText,
      hashtags: v.hashtags,
      mediaUrl: variationImages[idx] || DEMO_IMAGES.cnc,
      mediaType: 'image',
      category,
      tags: [engineMode === 'free' ? 'رایگان' : 'AI', `نسخه ${idx + 1}`],
      status,
      source: engineMode === 'free' ? 'manual' : 'ai',
      order: idx,
      notes: v.visualDirection,
      scheduledAt: '',
      watermarkText: activeVoice?.watermarkText || '',
      watermarkPosition: activeVoice?.watermarkPosition || 'top-left',
      accentColor: v.accentColor,
      brandVoiceId: activeVoice?.id || '',
      aiModel: modelUsed || 'gemini-helium',
      unverifiedNotes: (v.unverifiedClaims || []).join(' · '),
    });
    onNotify(
      status === 'approved'
        ? 'استوری تولیدشده تأیید و در پوشه ذخیره شد.'
        : 'نسخه استوری به عنوان پیش‌نویس در پوشه ذخیره شد.',
      'success'
    );
  };

  const handleExportCard = async (v: GeneratedStoryVariation, idx: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0B0D14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const imgUrl = variationImages[idx];
    if (imgUrl) {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Image load failed'));
          img.src = imgUrl;
        });
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      } catch {
        // Fallback gradient
      }
    }

    const grad = ctx.createLinearGradient(0, 900, 0, 1920);
    grad.addColorStop(0, 'rgba(11,13,20,0)');
    grad.addColorStop(1, 'rgba(11,13,20,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (activeVoice?.watermarkText) {
      ctx.save();
      ctx.globalAlpha = activeVoice.watermarkOpacity ?? 0.75;
      ctx.fillStyle = '#F5F7FF';
      ctx.font = '600 30px monospace';
      ctx.fillText(activeVoice.watermarkText, 64, 96);
      ctx.restore();
    }

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F5F7FF';
    ctx.font = '700 68px Vazirmatn, sans-serif';
    ctx.fillText(v.headline.slice(0, 42), 1000, 1520, 920);

    ctx.fillStyle = '#D5D9E6';
    ctx.font = '400 38px Vazirmatn, sans-serif';
    ctx.fillText(v.caption.slice(0, 75), 1000, 1615, 920);

    if (v.ctaText) {
      ctx.fillStyle = v.accentColor || '#536DFF';
      ctx.fillRect(580, 1700, 420, 86);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 34px Vazirmatn, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.ctaText, 790, 1756, 380);
    }

    const link = document.createElement('a');
    link.download = `storyflow-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('فایل PNG استوری با ابعاد ۱۰۸۰×۱۹۲۰ دانلود شد.', 'success');
  };

  const resetBrandVoiceForm = () => {
    setEditingBvId(null);
    setBvName('');
    setBvTone('formal_industrial');
    setBvInstructions('');
    setBvHashtags('#RCG, #ماشین_آلات_صنعتی');
    setBvWatermarkText('@rcg.machinery');
    setBvWatermarkPos('top-left');
    setBvWatermarkOpacity(0.75);
    setBvBannedPhrases('');
    setBvIsDefault(false);
  };

  const editVoice = (v: BrandVoiceProfile) => {
    setEditingBvId(v.id);
    setBvName(v.name);
    setBvTone(v.tonePreset);
    setBvInstructions(v.customInstructions);
    setBvHashtags(v.defaultHashtags.join(', '));
    setBvWatermarkText(v.watermarkText);
    setBvWatermarkPos(v.watermarkPosition);
    setBvWatermarkOpacity(v.watermarkOpacity);
    setBvBannedPhrases(v.bannedPhrases.join(', '));
    setBvIsDefault(v.isDefault);
  };

  const handleSaveBrandVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bvName.trim()) return;
    setSavingBv(true);
    try {
      const payload = {
        name: bvName.trim(),
        tonePreset: bvTone,
        customInstructions: bvInstructions.trim(),
        defaultHashtags: bvHashtags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 20),
        watermarkText: bvWatermarkText.trim(),
        watermarkPosition: bvWatermarkPos,
        watermarkOpacity: Number(bvWatermarkOpacity),
        bannedPhrases: bvBannedPhrases
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 30),
        isDefault: bvIsDefault,
      };
      if (editingBvId) {
        await onUpdateBrandVoice(editingBvId, payload);
        onNotify('پروفایل صدای برند به‌روزرسانی شد.', 'success');
      } else {
        await onCreateBrandVoice(payload);
        onNotify('پروفایل صدای برند جدید ذخیره شد.', 'success');
      }
      resetBrandVoiceForm();
    } finally {
      setSavingBv(false);
    }
  };

  const currentVar = variations[activeVarIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">استودیو هوش مصنوعی</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            تولید کپی فارسی، تصویر ۹:۱۶ و صدای برند
          </p>
        </div>

        {/* Clean segmented control between Generator & Brand Voice */}
        <div className="inline-flex rounded-xl bg-[#141824] border border-white/10 p-1">
          <button
            type="button"
            onClick={() => setStudioTab('generator')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              studioTab === 'generator'
                ? 'bg-[#536DFF] text-white'
                : 'text-[#9299AD] hover:text-[#F5F7FF]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            تولید استوری
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('brand-voice')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              studioTab === 'brand-voice'
                ? 'bg-[#536DFF] text-white'
                : 'text-[#9299AD] hover:text-[#F5F7FF]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            شخصی‌سازی صدای برند
          </button>
        </div>
      </div>

      {studioTab === 'generator' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Form Column */}
          <form
            onSubmit={handleGenerateStories}
            className="xl:col-span-5 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4 h-fit"
          >
            {/* Compact Engine Selector: Free (No AI) vs AI (Gemini) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B0D14] border border-white/10 p-1">
              <button
                type="button"
                onClick={() => setEngineMode('free')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  engineMode === 'free'
                    ? 'bg-[#35D6C5] text-[#0B0D14]'
                    : 'text-[#9299AD] hover:text-[#F5F7FF]'
                }`}
              >
                رایگان (بدون AI)
              </button>
              <button
                type="button"
                onClick={() => setEngineMode('ai')}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  engineMode === 'ai'
                    ? 'bg-[#536DFF] text-white'
                    : 'text-[#9299AD] hover:text-[#F5F7FF]'
                }`}
              >
                هوش مصنوعی (Gemini)
              </button>
            </div>
            <p className="text-xs text-[#9299AD] -mt-2">
              {engineMode === 'free'
                ? 'فوری، همیشه فعال و بدون نیاز به کلید API یا سهمیه.'
                : 'تولید متن با Gemini (تصویرسازی و جستجوی وب نیازمند سهمیه کلید).'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-[#9299AD]">نام دستگاه / محصول *</label>
                <input
                  type="text"
                  required
                  value={machineName}
                  onChange={(e) => setMachineName(e.target.value)}
                  placeholder="مثلاً: دورکن ۳۸۰ MDF یا لبه‌چسبان ۶ ایستگاه"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">برند / سازنده</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="مثلاً: Altendorf / Nanxing"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">مدل</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="مثلاً: F45 / KDT"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={researching}
              onClick={handleResearch}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#35D6C5]/40 bg-[#35D6C5]/10 py-2.5 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/20 transition-colors disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5" />
              {researching
                ? 'در حال جستجو در منابع اینترنت...'
                : '۱. جستجو و بررسی منابع اینترنتی'}
            </button>

            {/* Quick custom URL browser for pulling real specs into story brief */}
            <div className="flex gap-2">
              <input
                type="url"
                dir="ltr"
                value={customWebUrl}
                onChange={(e) => setCustomWebUrl(e.target.value)}
                placeholder="https://... (لینک صفحه کاتالوگ یا مقاله)"
                className="flex-1 rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#35D6C5] focus:outline-none"
              />
              <button
                type="button"
                disabled={!customWebUrl.trim() || browsingUrl !== null}
                onClick={() => void handleBrowseSource(customWebUrl)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#35D6C5]/50 disabled:opacity-45 whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5 text-[#35D6C5]" />
                {browsingUrl === customWebUrl.trim() && customWebUrl.trim() ? 'در حال مرور...' : 'مرور لینک'}
              </button>
            </div>

            {research && (
              <div className="rounded-xl bg-[#0B0D14] border border-white/10 p-3.5 space-y-2.5 text-xs">
                <p className="text-[#F5F7FF] leading-relaxed">{research.summary}</p>
                {research.verifiedSpecs.length > 0 && (
                  <div>
                    <p className="text-[#35D6C5] font-medium mb-1">یافته‌های اینترنتی:</p>
                    <ul className="space-y-1 text-[#9299AD] list-disc pr-4">
                      {research.verifiedSpecs.slice(0, 5).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {research.unverifiedNotes.length > 0 && (
                  <div className="text-[#F5B951]">
                    <p className="font-medium mb-1 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" />
                      نیازمند تأیید کاربر:
                    </p>
                    <p className="text-[#F5B951]/90 leading-relaxed">
                      {research.unverifiedNotes.join(' · ')}
                    </p>
                  </div>
                )}
                {research.sources.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                    <p className="text-[#9299AD]">منابع وب (برای افزودن محتوا «مرور» را بزنید):</p>
                    <div className="space-y-1.5">
                      {research.sources.slice(0, 5).map((src) => (
                        <div
                          key={src.url}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#141824] border border-white/[0.06] px-2.5 py-1.5"
                        >
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-[#536DFF] hover:underline truncate min-w-0"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{src.title || src.url}</span>
                          </a>
                          {src.url.startsWith('https://') &&
                            !src.url.includes('google.com/search') &&
                            !src.url.includes('youtube.com/results') && (
                              <button
                                type="button"
                                disabled={browsingUrl !== null}
                                onClick={() => void handleBrowseSource(src.url)}
                                className="shrink-0 rounded-md bg-[#35D6C5]/15 px-2 py-0.5 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-45"
                              >
                                {browsingUrl === src.url ? '...' : 'مرور'}
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">پروفایل صدای برند (Brand Voice)</label>
              <select
                value={activeVoice?.id || ''}
                onChange={(e) => setSelectedVoiceId(e.target.value)}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              >
                <option value="">بدون پروفایل اختصاصی</option>
                {brandVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({TONE_PRESET_LABELS[v.tonePreset]})
                  </option>
                ))}
              </select>
              {activeVoice && (
                <p className="text-xs text-[#35D6C5] pt-0.5">
                  واترمارک: {activeVoice.watermarkText || 'ندارد'} ·{' '}
                  {toPersianDigits(activeVoice.bannedPhrases.length)} عبارت ممنوعه فعال
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">مزایای کلیدی و نکات فروش</label>
              <textarea
                rows={2}
                value={sellingPoints}
                onChange={(e) => setSellingPoints(e.target.value)}
                placeholder="تحویل فوری، خدمات پس از فروش، آموزش اپراتور..."
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">شرایط پرداخت / قیمت (اختیاری)</label>
                <input
                  type="text"
                  value={priceTerms}
                  onChange={(e) => setPriceTerms(e.target.value)}
                  placeholder="تنها در صورت قطعی بودن وارد کنید"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">تعداد نسخه استوری</label>
                <select
                  value={storyCount}
                  onChange={(e) => setStoryCount(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                >
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {toPersianDigits(n)} نسخه (مناسب آزمون A/B)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">مخاطب هدف</label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">هدف کمپین</label>
                <input
                  type="text"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
            </div>

            {/* Reference multi-selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9299AD]">انتخاب ریفرنس بصری ({toPersianDigits(selectedRefIds.length)}/۵)</span>
              </div>
              {references.length === 0 ? (
                <p className="text-xs text-[#9299AD]/80">
                  ریفرنسی ثبت نشده است.
                </p>
              ) : (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {references.map((r) => {
                    const active = selectedRefIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => toggleReference(r.id)}
                        className={`relative h-24 w-14 shrink-0 overflow-hidden rounded-xl border transition-all ${
                          active
                            ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/40'
                            : 'border-white/10 opacity-70 hover:opacity-100'
                        }`}
                        title={r.name}
                      >
                        <StoryMedia src={r.imageUrl} alt={r.name} className="h-full w-full object-cover" />
                        {active && (
                          <span className="absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#35D6C5] text-[#0B0D14]">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={generating}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold shadow-lg hover:brightness-110 transition-all disabled:opacity-60 ${
                engineMode === 'free'
                  ? 'bg-gradient-to-l from-[#35D6C5] to-[#536DFF] text-[#0B0D14]'
                  : 'bg-gradient-to-l from-[#536DFF] to-[#8A5CFF] text-white'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              {generating
                ? 'در حال ساخت...'
                : engineMode === 'free'
                  ? '۲. ساخت فوری استوری (رایگان و بدون AI)'
                  : '۲. تولید نسخه‌های استوری با AI'}
            </button>
          </form>

          {/* Right Preview Canvas & Variations Gallery */}
          <div className="xl:col-span-7 space-y-5">
            {variations.length === 0 ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl bg-[#141824] border border-dashed border-white/10 p-10 text-center space-y-3">
                <Sparkles className="h-10 w-10 text-[#536DFF]/70" strokeWidth={1.4} />
                <h2 className="text-base font-semibold text-[#F5F7FF]">
                  پیش‌نمایش زنده ۹:۱۶
                </h2>
                <p className="text-sm text-[#9299AD] max-w-sm">
                  نام دستگاه را وارد کنید تا نسخه‌های استوری ساخته شوند.
                </p>
              </div>
            ) : (
              <>
                {/* Variation Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {variations.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveVarIdx(idx)}
                        className={`rounded-xl px-4 py-1.5 text-xs font-medium transition-colors ${
                          activeVarIdx === idx
                            ? 'bg-[#536DFF] text-white'
                            : 'bg-[#141824] text-[#9299AD] border border-white/10 hover:text-[#F5F7FF]'
                        }`}
                      >
                        نسخه {toPersianDigits(idx + 1)}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-[#9299AD] font-mono">
                    {modelUsed}
                  </span>
                </div>

                {currentVar && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl bg-[#141824] border border-white/[0.07] p-5">
                    {/* Live 9:16 Preview Canvas + Free Background Picker */}
                    <div className="md:col-span-5 flex flex-col items-center gap-3">
                      <div
                        className="relative w-full max-w-[270px] story-aspect overflow-hidden rounded-[22px] border border-white/15 shadow-2xl"
                        style={{
                          background: `radial-gradient(circle at 20% 20%, ${currentVar.accentColor}40, #141824 60%, #0B0D14 100%)`,
                        }}
                      >
                        {variationImages[activeVarIdx] && (
                          <StoryMedia
                            src={variationImages[activeVarIdx]}
                            alt={currentVar.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/35" />

                        {activeVoice?.watermarkText && (
                          <div
                            dir="ltr"
                            style={{ opacity: activeVoice.watermarkOpacity }}
                            className={`absolute text-xs font-mono text-white drop-shadow ${
                              WATERMARK_POS_STYLE[activeVoice.watermarkPosition]
                            }`}
                          >
                            {activeVoice.watermarkText}
                          </div>
                        )}

                        <div className="absolute right-4 left-4 bottom-5 space-y-2 text-right">
                          <h3 className="text-base font-bold leading-snug text-white">
                            {currentVar.headline}
                          </h3>
                          <p className="text-xs leading-relaxed text-[#E5E9F5] line-clamp-4">
                            {currentVar.caption}
                          </p>
                          {currentVar.ctaText && (
                            <div
                              className="inline-block rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                              style={{ backgroundColor: currentVar.accentColor }}
                            >
                              {currentVar.ctaText}
                            </div>
                          )}
                          {currentVar.hashtags.length > 0 && (
                            <p className="text-xs text-[#35D6C5] truncate">
                              {currentVar.hashtags.slice(0, 4).join(' ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="w-full max-w-[270px] space-y-1.5">
                        <span className="block text-xs text-[#9299AD]">پس‌زمینه آماده رایگان:</span>
                        <div className="grid grid-cols-6 gap-1.5">
                          {FREE_STUDIO_BACKGROUNDS.map((bg) => {
                            const selected = variationImages[activeVarIdx] === bg.url;
                            return (
                              <button
                                key={bg.id}
                                type="button"
                                title={bg.label}
                                onClick={() =>
                                  setVariationImages((prev) => ({ ...prev, [activeVarIdx]: bg.url }))
                                }
                                className={`h-11 overflow-hidden rounded-lg border transition-all ${
                                  selected
                                    ? 'border-[#35D6C5] ring-2 ring-[#35D6C5]/40'
                                    : 'border-white/10 opacity-75 hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={bg.url}
                                  alt={bg.label}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Editable Details & Save Actions */}
                    <div className="md:col-span-7 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <h3 className="text-base font-bold text-[#F5F7FF]">{currentVar.title}</h3>

                        {/* 1-Click Copywriting Angle Switcher (Emotional / Direct Response / Technical) */}
                        {currentVar.copyVariations && currentVar.copyVariations.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-[#9299AD]">
                              سبک کپی‌رایتینگ:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {currentVar.copyVariations.map((cv) => {
                                const isSelected =
                                  (activeAngleBySlide[activeVarIdx] ||
                                    currentVar.copyVariations[0]?.angle) === cv.angle;
                                return (
                                  <button
                                    key={cv.angle}
                                    type="button"
                                    onClick={() => applyCopyVariation(activeVarIdx, cv)}
                                    className={`rounded-xl border px-3 py-2 text-right transition-all ${
                                      isSelected
                                        ? 'border-[#35D6C5] bg-[#35D6C5]/15 text-[#F5F7FF]'
                                        : 'border-white/10 bg-[#0B0D14] text-[#9299AD] hover:border-white/25 hover:text-[#F5F7FF]'
                                    }`}
                                  >
                                    <span className="block text-xs font-semibold">
                                      {COPYWRITING_ANGLE_LABELS[cv.angle] || cv.label}
                                    </span>
                                    <span className="mt-0.5 block text-xs opacity-75 truncate">
                                      {cv.headline}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-xs text-[#9299AD]">تیتر (قابل ویرایش)</label>
                          <input
                            type="text"
                            value={currentVar.headline}
                            onChange={(e) =>
                              setVariations((prev) =>
                                prev.map((item, i) =>
                                  i === activeVarIdx ? { ...item, headline: e.target.value } : item
                                )
                              )
                            }
                            className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-[#9299AD]">کپشن فارسی (قابل ویرایش)</label>
                          <textarea
                            rows={3}
                            value={currentVar.caption}
                            onChange={(e) =>
                              setVariations((prev) =>
                                prev.map((item, i) =>
                                  i === activeVarIdx ? { ...item, caption: e.target.value } : item
                                )
                              )
                            }
                            className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs leading-relaxed text-[#F5F7FF]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-[#9299AD]">متن دکمه اقدام (CTA)</label>
                          <input
                            type="text"
                            value={currentVar.ctaText}
                            onChange={(e) =>
                              setVariations((prev) =>
                                prev.map((item, i) =>
                                  i === activeVarIdx ? { ...item, ctaText: e.target.value } : item
                                )
                              )
                            }
                            className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                          />
                        </div>
                        <p className="text-xs text-[#9299AD]">
                          <strong className="text-[#F5F7FF]">کارگردانی بصری:</strong>{' '}
                          {currentVar.visualDirection}
                        </p>

                        {currentVar.bannedViolations.length > 0 && (
                          <div className="rounded-xl bg-[#FF6B7A]/10 border border-[#FF6B7A]/30 p-3 text-xs text-[#FF6B7A]">
                            هشدار صدای برند: عبارت ممنوعه «{currentVar.bannedViolations.join('، ')}» در متن شناسایی شد. لطفاً پیش از ذخیره اصلاح کنید.
                          </div>
                        )}

                        {currentVar.unverifiedClaims.length > 0 && (
                          <div className="rounded-xl bg-[#F5B951]/10 border border-[#F5B951]/30 p-3 text-xs text-[#F5B951]">
                            موارد نیازمند تأیید پیش از انتشار: {currentVar.unverifiedClaims.join(' · ')}
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 border-t border-white/[0.06] pt-4">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={targetFolderId || folders[0]?.id || ''}
                            onChange={(e) => setTargetFolderId(e.target.value)}
                            className="rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                          >
                            {folders.length === 0 && <option value="">ابتدا پوشه بسازید</option>}
                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.title}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={targetDate}
                            onChange={(e) => setTargetDate(e.target.value)}
                            className="rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {engineMode === 'ai' && (
                            <button
                              type="button"
                              disabled={generatingImageIdx === activeVarIdx}
                              onClick={() =>
                                void handleGenerateVisual(activeVarIdx, currentVar.visualDirection)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A5CFF]/20 border border-[#8A5CFF]/40 px-3.5 py-2 text-xs font-medium text-[#D5C3FF] hover:bg-[#8A5CFF]/30 disabled:opacity-60"
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                              {generatingImageIdx === activeVarIdx ? 'در حال ساخت تصویر...' : 'ساخت تصویر با AI'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleSaveVariation(currentVar, activeVarIdx, 'draft')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B2130] border border-white/10 px-3.5 py-2 text-xs font-medium text-[#F5F7FF] hover:bg-white/10"
                          >
                            <FolderPlus className="h-3.5 w-3.5" />
                            ذخیره در پوشه
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveVariation(currentVar, activeVarIdx, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/20 border border-[#35D6C5]/40 px-3.5 py-2 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/30"
                          >
                            <Check className="h-3.5 w-3.5" />
                            تأیید برای انتشار
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExportCard(currentVar, activeVarIdx)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-[#9299AD] hover:text-[#F5F7FF]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            خروجی PNG
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* BRAND VOICE CUSTOMIZATION SCREEN */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveBrandVoice}
            className="xl:col-span-6 rounded-2xl bg-[#141824] border border-white/[0.07] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F5F7FF]">
                {editingBvId ? 'ویرایش پروفایل صدای برند' : 'تعریف پروفایل جدید صدای برند'}
              </h2>
              {editingBvId && (
                <button
                  type="button"
                  onClick={resetBrandVoiceForm}
                  className="text-xs text-[#9299AD] hover:text-[#F5F7FF]"
                >
                  انصراف از ویرایش
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">نام پروفایل *</label>
                <input
                  type="text"
                  required
                  value={bvName}
                  onChange={(e) => setBvName(e.target.value)}
                  placeholder="مثلاً: لحن رسمی RCG"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">لحن پیش‌فرض</label>
                <select
                  value={bvTone}
                  onChange={(e) => setBvTone(e.target.value as TonePreset)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
                >
                  {(Object.keys(TONE_PRESET_LABELS) as TonePreset[]).map((k) => (
                    <option key={k} value={k}>
                      {TONE_PRESET_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">دستورالعمل‌های اختصاصی نگارش فارسی</label>
              <textarea
                rows={3}
                value={bvInstructions}
                onChange={(e) => setBvInstructions(e.target.value)}
                placeholder="مثلاً: از جملات کوتاه، تخصصی و قابل استناد برای مدیران خرید صنعتی استفاده شود..."
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">هشتگ‌های پیش‌فرض برند (با ویرگول جدا کنید)</label>
              <input
                type="text"
                value={bvHashtags}
                onChange={(e) => setBvHashtags(e.target.value)}
                placeholder="#RCG, #گروه_تجاری_رضایی, #ماشین_آلات_صنعتی"
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">عبارات ممنوعه (خودکار در تولید AI مسدود و بررسی می‌شوند)</label>
              <textarea
                rows={2}
                value={bvBannedPhrases}
                onChange={(e) => setBvBannedPhrases(e.target.value)}
                placeholder="ارزان‌ترین در ایران, صد درصد تضمینی, مفت, بهترین در دنیا"
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">متن واترمارک برند</label>
                <input
                  type="text"
                  dir="ltr"
                  value={bvWatermarkText}
                  onChange={(e) => setBvWatermarkText(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">موقعیت واترمارک</label>
                <select
                  value={bvWatermarkPos}
                  onChange={(e) => setBvWatermarkPos(e.target.value as WatermarkPosition)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
                >
                  {(Object.keys(WATERMARK_POSITION_LABELS) as WatermarkPosition[]).map((k) => (
                    <option key={k} value={k}>
                      {WATERMARK_POSITION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD] tabular-nums">
                  شفافیت ({toPersianDigits(Math.round(bvWatermarkOpacity * 100))}٪)
                </label>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={bvWatermarkOpacity}
                  onChange={(e) => setBvWatermarkOpacity(Number(e.target.value))}
                  className="w-full mt-2 accent-[#536DFF]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#F5F7FF] cursor-pointer">
              <input
                type="checkbox"
                checked={bvIsDefault}
                onChange={(e) => setBvIsDefault(e.target.checked)}
                className="rounded accent-[#536DFF]"
              />
              انتخاب به عنوان صدای برند پیش‌فرض در تمام تولیدهای هوش مصنوعی
            </label>

            <button
              type="submit"
              disabled={savingBv}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingBv ? 'در حال ذخیره...' : editingBvId ? 'ذخیره تغییرات پروفایل' : 'ذخیره پروفایل صدای برند'}
            </button>
          </form>

          {/* Right side: Saved profiles + live watermark preview */}
          <div className="xl:col-span-6 space-y-5">
            <div className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F5F7FF]">پروفایل‌های ذخیره‌شده</h3>
              {brandVoices.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#9299AD]">
                  هنوز پروفایل صدای برند ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-3">
                  {brandVoices.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl bg-[#0B0D14] border border-white/[0.07] p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#F5F7FF]">
                            {v.name}{' '}
                            {v.isDefault && (
                              <span className="text-xs font-normal text-[#35D6C5]">· پیش‌فرض</span>
                            )}
                          </p>
                          <p className="text-xs text-[#9299AD]">
                            {TONE_PRESET_LABELS[v.tonePreset]} · واترمارک:{' '}
                            <span dir="ltr" className="font-mono">
                              {v.watermarkText || '—'}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => editVoice(v)}
                            className="rounded-lg px-2.5 py-1 text-xs text-[#A8B8FF] hover:bg-white/5"
                          >
                            ویرایش
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBrandVoice(v)}
                            className="rounded-lg p-1.5 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {v.defaultHashtags.length > 0 && (
                        <p className="text-xs text-[#35D6C5]">
                          {v.defaultHashtags.join(' ')}
                        </p>
                      )}
                      {v.bannedPhrases.length > 0 && (
                        <p className="text-xs text-[#FF6B7A]/90">
                          عبارات ممنوعه: {v.bannedPhrases.join('، ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live watermark 9:16 preview */}
            <div className="rounded-2xl bg-[#141824] border border-white/[0.07] p-5 flex items-center gap-5">
              <div className="relative h-56 w-32 shrink-0 overflow-hidden rounded-2xl border border-white/15">
                <StoryMedia src={DEMO_IMAGES.generator} alt="پیش‌نمایش واترمارک" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                {bvWatermarkText && (
                  <span
                    dir="ltr"
                    style={{ opacity: bvWatermarkOpacity }}
                    className={`absolute text-xs font-mono text-white drop-shadow ${WATERMARK_POS_STYLE[bvWatermarkPos]}`}
                  >
                    {bvWatermarkText}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 text-xs text-[#9299AD]">
                <p className="text-sm font-semibold text-[#F5F7FF]">پیش‌نمایش واترمارک</p>
                <p>
                  روی تمام پیش‌نمایش‌ها و خروجی PNG اعمال می‌شود.
                </p>
                <p className="text-[#35D6C5]">
                  موقعیت فعلی: {WATERMARK_POSITION_LABELS[bvWatermarkPos]}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
