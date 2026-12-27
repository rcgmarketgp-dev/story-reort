import {
  BrandVoiceProfile,
  CopywritingVariation,
  DEMO_IMAGES,
  GeneratedStoryVariation,
  ReferenceDesign,
  ResearchResult,
} from '../types/storyflow';

export interface FreeStoryInput {
  machineName: string;
  brand?: string;
  model?: string;
  category?: string;
  sellingPoints?: string;
  priceTerms?: string;
  targetAudience?: string;
  objective?: string;
  storyCount: number;
  references?: ReferenceDesign[];
  brandVoice?: BrandVoiceProfile;
}

export const FREE_STUDIO_BACKGROUNDS: Array<{
  id: string;
  label: string;
  url: string;
  accent: string;
}> = [
  { id: 'cnc', label: 'CNC چوب و MDF', url: DEMO_IMAGES.cnc, accent: '#D4A373' },
  { id: 'compressor', label: 'لبه‌چسبان / مکنده', url: DEMO_IMAGES.compressor, accent: '#35D6C5' },
  { id: 'generator', label: 'پرس وکیوم و ممبران', url: DEMO_IMAGES.generator, accent: '#8A5CFF' },
  { id: 'forklift', label: 'سوراخ‌زن و خط تولید', url: DEMO_IMAGES.forklift, accent: '#F5B951' },
  { id: 'excavator', label: 'سایزبُر و دورکن', url: DEMO_IMAGES.excavator, accent: '#536DFF' },
  { id: 'referencePoster', label: 'پوستر تیره لوکس', url: DEMO_IMAGES.referencePoster, accent: '#D4A373' },
];

const DEFAULT_ACCENTS = ['#D4A373', '#35D6C5', '#536DFF', '#F5B951', '#8A5CFF'];
const LAYOUTS: Array<GeneratedStoryVariation['layoutStyle']> = [
  'editorial',
  'bold-split',
  'spec-sheet',
  'minimal-center',
];

function findBanned(text: string, bannedPhrases: string[]): string[] {
  const lower = text.toLowerCase();
  return bannedPhrases.filter((p) => p.trim() && lower.includes(p.trim().toLowerCase()));
}

function buildTag(text: string): string {
  const cleaned = text
    .trim()
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, '_');
  return cleaned ? `#${cleaned}` : '';
}

/**
 * Built-in free, zero-API-key, non-AI Persian story template engine.
 * Honestly labeled in UI as «قالب‌ساز رایگان (بدون AI)».
 */
export function generateFreeStories(input: FreeStoryInput): GeneratedStoryVariation[] {
  const name = input.machineName.trim() || 'دستگاه برش چوب و MDF';
  const brand = input.brand?.trim() || '';
  const model = input.model?.trim() || '';
  const fullName = [name, brand, model].filter(Boolean).join(' ');
  const category = input.category?.trim() || 'ماشین‌ابزار برش چوب و MDF';
  const points = input.sellingPoints?.trim();
  const price = input.priceTerms?.trim();
  const audience = input.targetAudience?.trim() || 'کارگاه‌های کابینت‌سازی، نجاری و تولید MDF';
  const objective = input.objective?.trim() || 'دریافت استعلام و پیام در دایرکت';
  const count = Math.min(Math.max(input.storyCount || 3, 1), 6);

  const bannedPhrases = (input.brandVoice?.bannedPhrases ?? []).map((p) => p.trim()).filter(Boolean);
  const defaultTags = (input.brandVoice?.defaultHashtags ?? []).map((h) => h.trim()).filter(Boolean);

  const refColors = (input.references ?? [])
    .flatMap((r) => r.colorPalette || [])
    .filter((hex) => /^#[0-9a-fA-F]{6}$/.test(hex) && hex.toLowerCase() !== '#0b0d14');
  const accentPool = refColors.length > 0 ? refColors : DEFAULT_ACCENTS;

  const autoTags = [
    buildTag(name),
    brand ? buildTag(brand) : '',
    buildTag(category),
    '#برش_MDF',
    '#ماشین_آلات_چوب',
    ...defaultTags,
  ].filter(Boolean);
  const hashtags = Array.from(new Set(autoTags)).slice(0, 12);

  const pointLine = points ? `مزایای کلیدی: ${points}.` : 'برش دقیق، بدون لب‌پریدگی و مناسب تولید سری در کارگاه‌های چوب و MDF.';
  const priceLine = price ? `شرایط: ${price}.` : '';
  const unverifiedClaims = price
    ? ['تأیید نهایی شرایط فروش و موجودی پیش از انتشار']
    : ['قیمت روز، موجودی و شرایط گارانتی قبل از انتشار تأیید شود'];

  const templates: Array<{
    title: string;
    visualDirection: string;
    emotional: { headline: string; caption: string; ctaText: string };
    direct_response: { headline: string; caption: string; ctaText: string };
    technical: { headline: string; caption: string; ctaText: string };
  }> = [
    {
      title: `معرفی سریع ${fullName}`,
      visualDirection: 'نمای عمودی ۹:۱۶ با پس‌زمینه تیره، نورپردازی لبه روی بدنه دستگاه و فضای خالی پایین برای تیتر.',
      emotional: {
        headline: `آرامش خاطر در کار با ${name}`,
        caption: `انتخاب ${fullName} برای ${audience} یعنی تکیه بر تجهیزی که همراه پروژه‌های بزرگ شماست. ${pointLine}`.trim(),
        ctaText: 'در دایرکت همراه ما باشید',
      },
      direct_response: {
        headline: `${fullName} آماده بررسی`,
        caption: `برای ${audience}: اگر قصد ارتقای تجهیزات دارید، همین الان جزئیات ${fullName} را دریافت کنید. ${priceLine || pointLine}`.trim(),
        ctaText: 'ارسال پیام برای استعلام',
      },
      technical: {
        headline: `نمای تخصصی ${fullName}`,
        caption: `دسته‌بندی: ${category}${brand ? ` · برند: ${brand}` : ''}${model ? ` · مدل: ${model}` : ''}. ${pointLine}`.trim(),
        ctaText: 'دریافت کاتالوگ فنی',
      },
    },
    {
      title: `مزایای کاربردی ${name}`,
      visualDirection: 'کادربندی نزدیک (Close-up) از جزئیات فنی دستگاه با کنتراست بالا و رنگ تاکیدی در پایین تصویر.',
      emotional: {
        headline: `تفاوت در جزئیات دیده می‌شود`,
        caption: `پروژه‌های موفق با انتخاب‌های دقیق ساخته می‌شوند. ${fullName} طراحی شده تا تمرکز ${audience} روی رشد کار باشد.`,
        ctaText: 'مشاهده جزئیات بیشتر',
      },
      direct_response: {
        headline: `هدف: ${objective}`,
        caption: `${pointLine} ${priceLine} برای دریافت مشاوره متناسب با نیاز کارگاه خود پیام دهید.`.trim(),
        ctaText: 'درخواست مشاوره رایگان',
      },
      technical: {
        headline: `مشخصات کاربردی ${model || name}`,
        caption: `تحلیل عملکرد ${fullName} در حوزه ${category}. ${points ? `ویژگی‌های ثبت‌شده: ${points}.` : 'برای دریافت دیتاشیت دقیق پیام دهید.'}`,
        ctaText: 'استعلام مشخصات فنی',
      },
    },
    {
      title: `دعوت به اقدام ${fullName}`,
      visualDirection: 'چیدمان مینیمال ۹:۱۶ با پس‌زمینه استودیویی تیره و دکمه CTA شاخص در بخش پایین کادر.',
      emotional: {
        headline: `یک تصمیم مطمئن برای آینده کاری`,
        caption: `وقتی پای کیفیت و تداوم تولید در میان است، انتخاب ${fullName} خیالتان را از مسیر راحت می‌کند.`,
        ctaText: 'گفتگو با کارشناس',
      },
      direct_response: {
        headline: `استعلام فوری ${name}`,
        caption: `${priceLine || 'برای اطلاع از شرایط همکاری و زمان تحویل،'} هم‌اکنون در دایرکت پیام بگذارید.`,
        ctaText: 'ثبت درخواست در دایرکت',
      },
      technical: {
        headline: `جمع‌بندی فنی ${fullName}`,
        caption: `مناسب ${audience} در بخش ${category}. لطفاً برای تطبیق دقیق ظرفیت دستگاه با نیازتان استعلام بگیرید.`,
        ctaText: 'تطبیق فنی با پروژه',
      },
    },
    {
      title: `پاسخ به نیاز ${audience}`,
      visualDirection: 'پوستر عمودی دو‌بخش با تصویر محصول در بالا و متن کوتاه خوانا روی گرادیان تیره پایین.',
      emotional: {
        headline: `همراه واقعی ${audience}`,
        caption: `می‌دانیم زمان در کار صنعتی چقدر ارزشمند است؛ ${fullName} برای تجربه‌ای مطمئن‌تر کنار شماست.`,
        ctaText: 'با ما در تماس باشید',
      },
      direct_response: {
        headline: `زمان انتخاب ${name} است`,
        caption: `${pointLine} ${priceLine} برای بررسی موجودی و دریافت پیشنهاد قیمت پاسخ دهید.`.trim(),
        ctaText: 'دریافت پیشنهاد قیمت',
      },
      technical: {
        headline: `کاربرد ${fullName} در ${category}`,
        caption: `بررسی تخصصی تناسب ${brand || 'دستگاه'} ${model || ''} برای خطوط کاری شما. ${points || ''}`.trim(),
        ctaText: 'مشاهده چک‌لیست فنی',
      },
    },
    {
      title: `مرور سریع ${fullName}`,
      visualDirection: 'نمای باز محیط کار یا انبار با نورپردازی صنعتی و واترمارک برند در گوشه بالا.',
      emotional: {
        headline: `قدرت، نظم و اطمینان در یک قاب`,
        caption: `تجربه کاری روان با ${fullName}؛ انتخابی سنجیده برای تیم‌هایی که به استاندارد بالا اهمیت می‌دهند.`,
        ctaText: 'شروع گفتگو',
      },
      direct_response: {
        headline: `اطلاعات کامل ${fullName}`,
        caption: `تنها با یک پیام در دایرکت، جزئیات کامل ${priceLine ? 'و شرایط پرداخت ' : ''}را دریافت کنید.`,
        ctaText: 'ارسال عدد ۱ در دایرکت',
      },
      technical: {
        headline: `برگه معرفی ${model || name}`,
        caption: `نام محصول: ${fullName}. حوزه کاربرد: ${category}. مخاطب: ${audience}.`,
        ctaText: 'دریافت مشخصات کامل',
      },
    },
    {
      title: `نسخه مقایسه A/B — ${name}`,
      visualDirection: 'ترکیب‌بندی متمرکز مینیمال با تایپوگرافی پرکنتراست و حاشیه امن استوری.',
      emotional: {
        headline: `کیفیتی که در کار حس می‌شود`,
        caption: `${fullName} انتخاب تیم‌هایی است که برای دوام و آرامش کاری ارزش قائلند.`,
        ctaText: 'ارتباط مستقیم',
      },
      direct_response: {
        headline: `آماده پاسخ‌گویی به شما هستیم`,
        caption: `سؤال درباره ${fullName} دارید؟ هم‌اکنون در دایرکت پیام دهید تا سریع راهنمایی شوید.`,
        ctaText: 'پرسش در دایرکت',
      },
      technical: {
        headline: `استاندارد فنی ${category}`,
        caption: `مقایسه و انتخاب ${fullName} بر اساس نیاز واقعی کارگاه و مشخصات قابل استعلام.`,
        ctaText: 'دریافت جدول مقایسه',
      },
    },
  ];

  return Array.from({ length: count }).map((_, idx) => {
    const tpl = templates[idx % templates.length];
    const copyVariations: CopywritingVariation[] = [
      {
        angle: 'emotional',
        label: 'احساسی و الهام‌بخش',
        ...tpl.emotional,
        bannedViolations: findBanned(
          `${tpl.emotional.headline} ${tpl.emotional.caption} ${tpl.emotional.ctaText}`,
          bannedPhrases
        ),
      },
      {
        angle: 'direct_response',
        label: 'اقدام‌محور',
        ...tpl.direct_response,
        bannedViolations: findBanned(
          `${tpl.direct_response.headline} ${tpl.direct_response.caption} ${tpl.direct_response.ctaText}`,
          bannedPhrases
        ),
      },
      {
        angle: 'technical',
        label: 'فنی و تخصصی',
        ...tpl.technical,
        bannedViolations: findBanned(
          `${tpl.technical.headline} ${tpl.technical.caption} ${tpl.technical.ctaText}`,
          bannedPhrases
        ),
      },
    ];

    const initial = copyVariations[0];
    return {
      title: tpl.title,
      headline: initial.headline,
      caption: initial.caption,
      ctaText: initial.ctaText,
      hashtags,
      visualDirection: tpl.visualDirection,
      accentColor: accentPool[idx % accentPool.length],
      layoutStyle: LAYOUTS[idx % LAYOUTS.length],
      bannedViolations: initial.bannedViolations || [],
      unverifiedClaims,
      copyVariations,
    };
  });
}

/**
 * Generates direct, free web-search links (no paid Google Search Grounding quota needed).
 */
export function buildFreeResearchResult(
  machineName: string,
  brand?: string,
  model?: string,
  category?: string
): ResearchResult {
  const query = [brand, machineName, model].filter(Boolean).join(' ').trim();
  const encoded = encodeURIComponent(query);
  const specQuery = encodeURIComponent(`${query} woodworking MDF saw specifications pdf`);
  const faQuery = encodeURIComponent(`${query} مشخصات فنی برش چوب MDF`);
  const ytQuery = encodeURIComponent(`${query} wood MDF cutting demo`);

  return {
    summary: `لینک‌های جستجوی مستقیم و رایگان در حوزه برش چوب و MDF برای «${query}» آماده است.`,
    verifiedSpecs: [
      `دسته: ${category || 'ماشین‌ابزار برش چوب و MDF'}`,
      'ابعاد کارگیر، توان موتور و دقت برش را پس از بررسی منابع وب وارد کنید.',
    ],
    sellingPoints: [
      'امکان استعلام سریع از دیتاشیت رسمی سازنده و مقایسه با بازار',
    ],
    unverifiedNotes: [
      'قیمت روز، موجودی و گارانتی حتماً قبل از انتشار توسط تیم فروش تأیید شود.',
    ],
    sources: [
      { title: 'جستجوی مشخصات فنی (انگلیسی)', url: `https://www.google.com/search?q=${specQuery}` },
      { title: 'جستجوی فارسی و بازار', url: `https://www.google.com/search?q=${faQuery}` },
      { title: 'ویدیوهای معرفی (YouTube)', url: `https://www.youtube.com/results?search_query=${ytQuery}` },
      { title: 'جستجوی عمومی گوگل', url: `https://www.google.com/search?q=${encoded}` },
    ],
    provider: 'جستجوی مستقیم رایگان (بدون AI)',
  };
}

/**
 * Real client-side Canvas dominant color extractor (no AI, no API key, 100% free).
 */
export async function extractPaletteFromDataUrl(dataUrl: string): Promise<{
  designStyle: string;
  colorPalette: string[];
  layoutNotes: string;
  typographyNotes: string;
  tags: string[];
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('مرورگر امکان تحلیل تصویر را ندارد.'));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const buckets = new Map<string, number>();
        let lumSum = 0;
        let pixelCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          pixelCount++;

          // Quantize to 32-step buckets so dominant hues group cleanly
          const qr = Math.min(240, Math.round(r / 32) * 32);
          const qg = Math.min(240, Math.round(g / 32) * 32);
          const qb = Math.min(240, Math.round(b / 32) * 32);
          const hex = `#${qr.toString(16).padStart(2, '0')}${qg
            .toString(16)
            .padStart(2, '0')}${qb.toString(16).padStart(2, '0')}`.toUpperCase();
          buckets.set(hex, (buckets.get(hex) || 0) + 1);
        }

        const sorted = Array.from(buckets.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([hex]) => hex)
          .slice(0, 5);

        const avgLum = pixelCount > 0 ? lumSum / pixelCount : 60;
        const isDark = avgLum < 120;
        const aspect = img.height > img.width ? 'عمودی ۹:۱۶' : img.width > img.height ? 'افقی' : 'مربعی';

        resolve({
          designStyle: isDark ? 'تیره و پرکنتراست (استخراج محلی)' : 'روشن و مینیمال (استخراج محلی)',
          colorPalette: sorted.length > 0 ? sorted : ['#0B0D14', '#536DFF', '#35D6C5'],
          layoutNotes: `نسبت تصویر: ${aspect} · کنتراست ${isDark ? 'مناسب متن روشن' : 'مناسب متن تیره'}.`,
          typographyNotes: isDark
            ? 'تیتر سفید ضخیم با رنگ تاکیدی از پالت استخراج‌شده.'
            : 'تیتر تیره با خوانایی بالا روی زمینه روشن.',
          tags: [isDark ? 'تیره' : 'روشن', 'پالت واقعی', 'استخراج رایگان'],
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('خطا در استخراج رنگ‌ها.'));
      }
    };
    img.onerror = () => reject(new Error('بارگذاری تصویر برای استخراج رنگ ناموفق بود.'));
    img.src = dataUrl;
  });
}
