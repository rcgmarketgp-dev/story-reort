import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '16mb' }));

// Security headers for iframe preview compatibility
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Safe static serving of user-uploaded media files (confined strictly inside UPLOADS_DIR)
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp|mp4|webm)$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.sendFile(resolved);
});

// Helpers for URL validation (SSRF guard)
function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getInstagramConfig() {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim() || '';
  const accountId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID?.trim() || '';
  return {
    token,
    accountId,
    configured: Boolean(token && accountId),
  };
}

function hasOpenAIConfig(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim() && process.env.OPENAI_BASE_URL?.trim());
}

function hasGeminiConfig(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function parseGeminiError(err: unknown): {
  status: number;
  message: string;
  code?: string;
  isQuota: boolean;
  isAuth: boolean;
  isNotFound: boolean;
} {
  const e = err as {
    statusCode?: number;
    status?: number;
    message?: string;
    data$?: {
      httpMeta?: { response?: { status?: number } };
      error?: { code?: number; status?: string; message?: string };
    };
  };
  const nestedError = e?.data$?.error;
  const rawStatus =
    e?.statusCode ||
    e?.status ||
    nestedError?.code ||
    e?.data$?.httpMeta?.response?.status ||
    502;
  const message = String(nestedError?.message || e?.message || 'Unknown upstream error').replace(
    /\s+/g,
    ' '
  );
  const code = nestedError?.status || (rawStatus === 429 ? 'RESOURCE_EXHAUSTED' : undefined);
  const isQuota =
    rawStatus === 429 ||
    code === 'RESOURCE_EXHAUSTED' ||
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.toLowerCase().includes('quota');
  const isAuth =
    rawStatus === 401 ||
    rawStatus === 403 ||
    code === 'PERMISSION_DENIED' ||
    message.includes('API_KEY_INVALID');
  const isNotFound = rawStatus === 404 || code === 'NOT_FOUND';

  return {
    status: isQuota
      ? 429
      : isAuth
      ? rawStatus === 401
        ? 401
        : 403
      : isNotFound
      ? 404
      : rawStatus >= 400 && rawStatus < 600
      ? rawStatus
      : 502,
    message,
    code,
    isQuota,
    isAuth,
    isNotFound,
  };
}

function respondWithGeminiError(
  res: Response,
  label: string,
  err: unknown,
  fallbackPersian: string,
  quotaPersian?: string
) {
  const info = parseGeminiError(err);
  // Log concise single-line summary without dumping raw SDK response objects (data$)
  console.warn(
    `${label} [${info.status}${info.code ? ` ${info.code}` : ''}]: ${info.message.slice(0, 300)}`
  );

  if (info.isQuota) {
    res.status(429).json({
      error:
        quotaPersian ||
        'محدودیت نرخ یا سهمیه کلید هوش مصنوعی فعال شده است. لطفاً کمی بعد دوباره تلاش کنید یا کلید دارای صورتحساب را در Settings > Secrets بررسی کنید.',
    });
    return;
  }
  if (info.isAuth) {
    res.status(info.status).json({
      error:
        'کلید هوش مصنوعی معتبر نیست یا دسترسی لازم را ندارد. لطفاً آن را در Settings > Secrets بررسی کنید.',
    });
    return;
  }
  if (info.isNotFound) {
    res.status(404).json({
      error: 'مدل هوش مصنوعی درخواست‌شده در دسترس نیست. لطفاً تنظیمات مدل سرور را بررسی کنید.',
    });
    return;
  }
  res.status(502).json({
    error: `${fallbackPersian}: ${info.message.slice(0, 200)}`,
  });
}

// 1. Integration health (no secrets returned)
app.get('/api/health', (_req: Request, res: Response) => {
  const geminiConfigured = hasGeminiConfig();
  const openaiConfigured = hasOpenAIConfig();
  const instagramConfigured = getInstagramConfig().configured;
  res.json({
    geminiConfigured,
    openaiConfigured,
    instagramConfigured,
    freeModeAvailable: true,
    localFallbackEnabled: true,
    defaultModel: 'gemini-helium',
    activeAiProvider: openaiConfigured
      ? 'OpenAI-Compatible'
      : geminiConfigured
      ? 'Gemini (with local fallback)'
      : 'Local Rule-Based (No API Key)',
  });
});

// Safe live internet search (Wikipedia FA/EN + DuckDuckGo Instant Answer) — no API key required
async function fetchLiveWebSources(query: string): Promise<{
  sources: Array<{ url: string; title: string; snippet?: string }>;
  snippets: string[];
}> {
  const sources: Array<{ url: string; title: string; snippet?: string }> = [];
  const snippets: string[] = [];
  const q = encodeURIComponent(query.trim());

  const safeFetchJson = async (url: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'StoryFlowWoodStudio/1.0 (Educational/Research)' },
      });
      if (!resp.ok) return null;
      return (await resp.json()) as Record<string, unknown>;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const [wikiFa, wikiEn, ddg] = await Promise.all([
    safeFetchJson(
      `https://fa.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=3&format=json&utf8=1`
    ),
    safeFetchJson(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&srlimit=3&format=json`
    ),
    safeFetchJson(
      `https://api.duckduckgo.com/?q=${q}&format=json&no_html=1&skip_disambig=1`
    ),
  ]);

  const stripTags = (s: string) =>
    s
      .replace(/<[^>]+>/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();

  // Persian Wikipedia hits
  const faHits = ((wikiFa?.query as { search?: Array<{ title: string; snippet?: string }> })?.search) || [];
  for (const h of faHits) {
    const snippet = stripTags(h.snippet || '');
    sources.push({
      title: `ویکی‌پدیا فارسی: ${h.title}`,
      url: `https://fa.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/\s+/g, '_'))}`,
      snippet,
    });
    if (snippet) snippets.push(`${h.title}: ${snippet}`);
  }

  // English Wikipedia hits
  const enHits = ((wikiEn?.query as { search?: Array<{ title: string; snippet?: string }> })?.search) || [];
  for (const h of enHits) {
    const snippet = stripTags(h.snippet || '');
    sources.push({
      title: `Wikipedia: ${h.title}`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/\s+/g, '_'))}`,
      snippet,
    });
    if (snippet) snippets.push(`${h.title}: ${snippet}`);
  }

  // DuckDuckGo Abstract & RelatedTopics
  if (ddg && typeof ddg.AbstractText === 'string' && ddg.AbstractText.trim()) {
    const absUrl = typeof ddg.AbstractURL === 'string' && ddg.AbstractURL.startsWith('https://')
      ? ddg.AbstractURL
      : `https://duckduckgo.com/?q=${q}`;
    sources.unshift({
      title: String(ddg.Heading || query),
      url: absUrl,
      snippet: ddg.AbstractText.trim().slice(0, 260),
    });
    snippets.unshift(ddg.AbstractText.trim().slice(0, 280));
  }

  return { sources: sources.slice(0, 8), snippets: snippets.slice(0, 6) };
}

// Shared server-side free web + rule-based generator (woodworking & MDF cutting machinery focus)
function buildRuleBasedResearch(
  query: string,
  category?: string,
  liveWeb?: { sources: Array<{ url: string; title: string; snippet?: string }>; snippets: string[] }
) {
  const cleanQuery = query.trim();
  const encoded = encodeURIComponent(cleanQuery);
  const directLinks = [
    { title: 'جستجوی کاتالوگ و مشخصات فنی در گوگل', url: `https://www.google.com/search?q=${encodeURIComponent(`${cleanQuery} woodworking specifications datasheet`)}` },
    { title: 'جستجوی فارسی برش چوب و MDF', url: `https://www.google.com/search?q=${encodeURIComponent(`${cleanQuery} مشخصات فنی برش چوب MDF`)}` },
    { title: 'ویدیوهای عملکرد و برش واقعی', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${cleanQuery} MDF wood cutting`)}` },
    { title: 'جستجوی عمومی وب', url: `https://www.google.com/search?q=${encoded}` },
  ];
  const mergedSources = [...(liveWeb?.sources || []), ...directLinks].slice(0, 8);
  const hasLive = (liveWeb?.snippets?.length || 0) > 0;

  return {
    summary: hasLive
      ? `نتایج زنده اینترنت برای «${cleanQuery}» دریافت شد. می‌توانید هر منبع را با دکمه «مرور این منبع» مطالعه کرده و نکات واقعی آن را مستقیم در ساخت استوری استفاده کنید.`
      : `برای بررسی مشخصات دقیق «${cleanQuery}» در حوزه ماشین‌آلات برش چوب و MDF از لینک‌های مستقیم زیر استفاده کنید یا لینک سایت مرجع را مرور نمایید.`,
    verifiedSpecs: hasLive
      ? liveWeb!.snippets.slice(0, 4)
      : [
          `دسته‌بندی: ${category || 'ماشین‌ابزار برش چوب و MDF'}`,
          'ابعاد کارگیر، توان الکتروموتور و سرعت برش را از دیتاشیت رسمی وارد کنید.',
        ],
    sellingPoints: [
      'دقت و لب‌پر نشدن ورق MDF و نئوپان در برش‌های سری',
      'مناسب برای کارگاه‌های کابینت‌سازی، دکوراسیون و تولید مبلمان',
    ],
    unverifiedNotes: ['قیمت روز، موجودی، نوع تیغ‌اره/ابزار و شرایط گارانتی حتماً پیش از انتشار تأیید شود.'],
    sources: mergedSources,
    provider: hasLive
      ? 'جستجوی زنده وب (Wikipedia + DuckDuckGo)'
      : 'موتور محلی + لینک‌های جستجوی مستقیم',
    fallbackUsed: true,
  };
}

function buildRuleBasedStories(input: {
  machineName: string;
  brand?: string;
  model?: string;
  category?: string;
  sellingPoints?: string;
  priceTerms?: string;
  targetAudience?: string;
  objective?: string;
  storyCount: number;
  references?: Array<{ colorPalette?: string[] }>;
  bannedPhrases: string[];
  defaultHashtags: string[];
}) {
  const fullName = [input.machineName, input.brand, input.model].filter(Boolean).join(' ').trim();
  const category = input.category?.trim() || 'ماشین‌ابزار برش چوب و MDF';
  const audience = input.targetAudience?.trim() || 'کارگاه‌های کابینت‌سازی، نجاری و تولید MDF';
  const objective = input.objective?.trim() || 'جذب لید و پیام دایرکت';
  const points = input.sellingPoints?.trim() || 'برش دقیق، بدون لب‌پریدگی و راندمان بالا در تولید سری';
  const priceLine = input.priceTerms?.trim() ? `شرایط فروش: ${input.priceTerms.trim()}.` : '';
  const refColors = (input.references || [])
    .flatMap((r) => r.colorPalette || [])
    .filter((hex) => /^#[0-9a-fA-F]{6}$/.test(hex));
  const accents = refColors.length > 0 ? refColors : ['#D4A373', '#35D6C5', '#536DFF', '#F5B951', '#8A5CFF'];
  const layouts = ['editorial', 'bold-split', 'spec-sheet', 'minimal-center'] as const;
  const tagify = (s: string) => {
    const clean = s.trim().replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
    return clean ? `#${clean}` : '';
  };
  const hashtags = Array.from(
    new Set([tagify(input.machineName), input.brand ? tagify(input.brand) : '', tagify(category), ...input.defaultHashtags].filter(Boolean))
  ).slice(0, 15);
  const findBanned = (text: string) =>
    input.bannedPhrases.filter((p) => p && text.toLowerCase().includes(p.toLowerCase()));
  const unverifiedClaims = priceLine
    ? ['تأیید نهایی شرایط فروش و موجودی پیش از انتشار']
    : ['قیمت روز، موجودی و گارانتی باید پیش از انتشار تأیید شود'];

  const templates = [
    {
      title: `معرفی سریع ${fullName}`,
      visualDirection: 'نمای عمودی ۹:۱۶ با پس‌زمینه تیره استودیویی و فضای خالی پایین برای تیتر فارسی.',
      emotional: { headline: `انتخاب مطمئن با ${input.machineName}`, caption: `پشت هر پروژه موفق، تجهیزی است که خیال ${audience} را راحت می‌کند. ${points}.`, ctaText: 'همراه ما در دایرکت باشید' },
      direct_response: { headline: `${fullName} آماده استعلام`, caption: `${priceLine || points} برای دریافت اطلاعات دقیق همین الان پیام دهید.`, ctaText: 'ارسال پیام در دایرکت' },
      technical: { headline: `مشخصات کاربردی ${fullName}`, caption: `حوزه کاربرد: ${category}. ${points}. برای دریافت کاتالوگ فنی استعلام بگیرید.`, ctaText: 'دریافت برگه فنی' },
    },
    {
      title: `ارزش کلیدی ${input.machineName}`,
      visualDirection: 'کادربندی نزدیک از جزئیات دستگاه با نورپردازی صنعتی و کنتراست بالا.',
      emotional: { headline: 'تفاوت در جزئیات دیده می‌شود', caption: `${fullName} برای تیم‌هایی ساخته شده که کیفیت و آرامش کاری را در اولویت می‌گذارند.`, ctaText: 'مشاهده جزئیات' },
      direct_response: { headline: `هدف: ${objective}`, caption: `اگر قصد ارتقای تجهیزات ${category} را دارید، مشاوره سریع دریافت کنید. ${priceLine}`.trim(), ctaText: 'درخواست مشاوره رایگان' },
      technical: { headline: `تحلیل فنی ${input.model || input.machineName}`, caption: `بررسی تناسب ${fullName} برای نیاز ${audience}. ${points}.`, ctaText: 'استعلام مشخصات فنی' },
    },
    {
      title: `دعوت به اقدام ${fullName}`,
      visualDirection: 'چیدمان مینیمال عمودی با رنگ تاکیدی شاخص روی دکمه اقدام.',
      emotional: { headline: 'یک تصمیم ماندگار برای کسب‌وکار', caption: `استمرار تولید با انتخاب درست تجهیزات شروع می‌شود؛ همراه مطمئن پروژه‌های شما.`, ctaText: 'گفتگو با کارشناس' },
      direct_response: { headline: `استعلام فوری ${input.machineName}`, caption: `${priceLine || 'برای بررسی موجودی و زمان تحویل،'} هم‌اکنون در دایرکت پیام بگذارید.`, ctaText: 'ثبت درخواست استعلام' },
      technical: { headline: `جمع‌بندی فنی ${fullName}`, caption: `دسته‌بندی: ${category}. مناسب برای ${audience}.`, ctaText: 'تطبیق فنی با پروژه' },
    },
  ];

  return Array.from({ length: Math.min(Math.max(input.storyCount || 3, 1), 6) }).map((_, idx) => {
    const t = templates[idx % templates.length];
    const copyVariations = [
      { angle: 'emotional', label: 'احساسی و الهام‌بخش', ...t.emotional, bannedViolations: findBanned(`${t.emotional.headline} ${t.emotional.caption} ${t.emotional.ctaText}`) },
      { angle: 'direct_response', label: 'اقدام‌محور', ...t.direct_response, bannedViolations: findBanned(`${t.direct_response.headline} ${t.direct_response.caption} ${t.direct_response.ctaText}`) },
      { angle: 'technical', label: 'فنی و تخصصی', ...t.technical, bannedViolations: findBanned(`${t.technical.headline} ${t.technical.caption} ${t.technical.ctaText}`) },
    ];
    return {
      title: t.title,
      headline: copyVariations[0].headline,
      caption: copyVariations[0].caption,
      ctaText: copyVariations[0].ctaText,
      hashtags,
      visualDirection: t.visualDirection,
      accentColor: accents[idx % accents.length],
      layoutStyle: layouts[idx % layouts.length],
      bannedViolations: copyVariations[0].bannedViolations,
      unverifiedClaims,
      copyVariations,
    };
  });
}

// 2. Safe media upload endpoint (supports images and videos)
const UploadSchema = z.object({
  dataUrl: z.string().min(20).max(15_000_000),
  filename: z.string().max(120).optional(),
});

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

app.post('/api/uploads', (req: Request, res: Response) => {
  const parsed = UploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'فایل ارسالی نامعتبر است یا حجم آن بیش از حد مجاز است.' });
    return;
  }
  const match = parsed.data.dataUrl.match(/^data:([a-zA-Z0-9\/+.\-]+);base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: 'فرمت فایل ارسالی پشتیبانی نمی‌شود.' });
    return;
  }
  const mimeType = match[1].toLowerCase();
  const ext = MIME_EXT_MAP[mimeType];
  if (!ext) {
    res.status(400).json({ error: 'فقط فرمت‌های JPG، PNG، WEBP، MP4 و WEBM مجاز هستند.' });
    return;
  }
  try {
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'حداکثر حجم مجاز برای هر فایل ۱۰ مگابایت است.' });
      return;
    }
    const id = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, id);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'مسیر ذخیره‌سازی نامعتبر است.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.json({
      url: `/uploads/${id}`,
      mediaType: mimeType.startsWith('video/') ? 'video' : 'image',
      size: buffer.length,
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'خطا در ذخیره‌سازی فایل.' });
  }
});

// 3. AI Internet Research with Gemini Google Search Grounding
const ResearchSchema = z.object({
  machineName: z.string().min(2).max(160),
  brand: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  category: z.string().max(100).optional(),
});

app.post('/api/ai/research', async (req: Request, res: Response) => {
  const parsed = ResearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'لطفاً نام دستگاه را وارد کنید.' });
    return;
  }
  const { machineName, brand, model, category } = parsed.data;
  const query = [brand, machineName, model, category].filter(Boolean).join(' ');
  if (!hasGeminiConfig()) {
    const liveWeb = await fetchLiveWebSources(`${query} wood MDF`);
    res.json(buildRuleBasedResearch(query, category, liveWeb));
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `درباره این دستگاه صنعتی/تجاری جستجو کن و فقط اطلاعات واقعی و مستند وب را به زبان فارسی گزارش بده:
نام دستگاه: ${query}

لطفاً پاسخ را دقیقاً با ساختار زیر (JSON معتبر بدون متن اضافه) برگردان:
{
  "summary": "خلاصه کوتاه و دقیق معرفی دستگاه (۲ تا ۳ جمله)",
  "verifiedSpecs": ["مشخصه فنی تأییدشده ۱", "مشخصه ۲"],
  "sellingPoints": ["مزیت کلیدی برای بازار ایران و مشتریان B2B"],
  "unverifiedNotes": ["مواردی مانند قیمت، شرایط گارانتی یا جزئیاتی که در منابع عمومی پیدا نشد و نیاز به تأیید کاربر دارد"]
}

قانون اکید: هیچ مشخصات فنی، قیمت یا گارانتی‌ای را جعل نکن. اگر اطلاعات دقیقی پیدا نشد، در unverifiedNotes ذکر کن.`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sources: Array<{ url: string; title?: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                if (!sources.some((s) => s.url === ann.url)) {
                  sources.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }
    }

    const raw = (interaction.output_text || '').trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    let parsedJson: Record<string, unknown> = {};
    if (jsonMatch) {
      try {
        parsedJson = JSON.parse(jsonMatch[0]);
      } catch {
        parsedJson = { summary: raw };
      }
    } else {
      parsedJson = { summary: raw };
    }

    res.json({
      summary: typeof parsedJson.summary === 'string' ? parsedJson.summary : 'خلاصه پژوهش دریافت شد.',
      verifiedSpecs: Array.isArray(parsedJson.verifiedSpecs) ? parsedJson.verifiedSpecs.map(String).slice(0, 10) : [],
      sellingPoints: Array.isArray(parsedJson.sellingPoints) ? parsedJson.sellingPoints.map(String).slice(0, 8) : [],
      unverifiedNotes: Array.isArray(parsedJson.unverifiedNotes)
        ? parsedJson.unverifiedNotes.map(String).slice(0, 8)
        : ['قیمت روز، موجودی و شرایط گارانتی باید پیش از انتشار توسط تیم فروش تأیید شود.'],
      sources: sources.slice(0, 8),
      provider: 'Gemini + Google Search Grounding',
    });
  } catch (err) {
    const info = parseGeminiError(err);
    console.warn(`AI research live-web fallback [${info.status}]: ${info.message.slice(0, 200)}`);
    const liveWeb = await fetchLiveWebSources(`${query} wood MDF`);
    res.json(buildRuleBasedResearch(query, category, liveWeb));
  }
});

// 3b. Safe Web Source Browser (fetches a public HTTPS page, strips HTML safely, returns plain text excerpt)
const FetchPageSchema = z.object({
  url: z.string().url().max(1000),
});

app.post('/api/web/fetch-page', async (req: Request, res: Response) => {
  const parsed = FetchPageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'آدرس لینک نامعتبر است.' });
    return;
  }
  const targetUrl = parsed.data.url.trim();
  if (!targetUrl.startsWith('https://') || !isSafeExternalHttpsUrl(targetUrl)) {
    res.status(400).json({ error: 'فقط آدرس‌های عمومی HTTPS مجاز هستند.' });
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const webRes = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'StoryFlowWoodStudio/1.0',
        Accept: 'text/html,text/plain;q=0.9',
      },
    });
    if (!webRes.ok) {
      res.status(502).json({ error: `سایت مرجع کد وضعیت ${webRes.status} برگرداند.` });
      return;
    }
    const contentType = (webRes.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      res.status(400).json({ error: 'این لینک صفحه متنی نیست.' });
      return;
    }
    const rawHtml = (await webRes.text()).slice(0, 350_000);
    const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const cleanTitle = (titleMatch ? titleMatch[1] : targetUrl)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);

    // Extract plain text safely (strip scripts/styles/tags — never return raw HTML)
    const plainText = rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1800);

    res.json({
      url: targetUrl,
      title: cleanTitle,
      excerpt: plainText || 'متن قابل استخراج در این صفحه پیدا نشد.',
    });
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'زمان انتظار برای دریافت صفحه به پایان رسید.'
          : 'دریافت محتوای صفحه ناموفق بود.',
    });
  } finally {
    clearTimeout(timer);
  }
});

// 4. AI Multimodal Reference Design Analyzer
const AnalyzeRefSchema = z.object({
  imageDataUrl: z.string().min(20).max(12_000_000),
  name: z.string().max(120).optional(),
});

app.post('/api/ai/analyze-reference', async (req: Request, res: Response) => {
  const parsed = AnalyzeRefSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'تصویر ریفرنس نامعتبر است.' });
    return;
  }
  if (!hasGeminiConfig()) {
    res.status(503).json({ error: 'سرویس هوش مصنوعی پیکربندی نشده است.' });
    return;
  }
  const match = parsed.data.imageDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) {
    res.status(400).json({ error: 'فرمت تصویر باید JPG، PNG یا WEBP باشد.' });
    return;
  }
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
          data: match[2],
        },
        {
          type: 'text',
          text: 'این طرح ریفرنس استوری/پوستر تبلیغاتی را از نظر سبک بصری، پالت رنگی (کدهای hex)، ساختار چیدمان و سلسله‌مراتب تایپوگرافی به زبان فارسی تحلیل کن تا برای الهام‌گیری اصیل (بدون کپی‌برداری) در طراحی استوری‌های بعدی استفاده شود.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            designStyle: { type: 'string' },
            colorPalette: { type: 'array', items: { type: 'string' } },
            layoutNotes: { type: 'string' },
            typographyNotes: { type: 'string' },
            tags: { type: 'array', items: { type: 'string' } },
          },
          required: ['designStyle', 'colorPalette', 'layoutNotes', 'typographyNotes', 'tags'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text || '{}');
    res.json({
      designStyle: data.designStyle || 'مدرن و صنعتی',
      colorPalette: Array.isArray(data.colorPalette) ? data.colorPalette.slice(0, 5) : ['#0B0D14', '#536DFF', '#35D6C5'],
      layoutNotes: data.layoutNotes || '',
      typographyNotes: data.typographyNotes || '',
      tags: Array.isArray(data.tags) ? data.tags.slice(0, 6) : [],
    });
  } catch (err) {
    respondWithGeminiError(res, 'Reference analysis error', err, 'خطا در تحلیل تصویر ریفرنس');
  }
});

// 5. AI Story Copy & Concept Generator (supports Brand Voice + optional OpenAI-compatible provider)
const GenerateStoriesSchema = z.object({
  machineName: z.string().min(2).max(160),
  brand: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  category: z.string().max(100).optional(),
  sellingPoints: z.string().max(1500).optional(),
  priceTerms: z.string().max(400).optional(),
  targetAudience: z.string().max(300).optional(),
  objective: z.string().max(300).optional(),
  storyCount: z.number().int().min(1).max(6).default(3),
  mode: z.enum(['auto', 'gemini', 'local']).optional().default('auto'),
  researchSummary: z.string().max(2500).optional(),
  references: z
    .array(
      z.object({
        name: z.string().max(120),
        designStyle: z.string().max(200),
        colorPalette: z.array(z.string().max(20)).max(6).optional(),
        layoutNotes: z.string().max(500).optional(),
      })
    )
    .max(5)
    .optional(),
  brandVoice: z
    .object({
      name: z.string().max(100).optional(),
      toneLabel: z.string().max(100).optional(),
      customInstructions: z.string().max(1000).optional(),
      defaultHashtags: z.array(z.string().max(50)).max(20).optional(),
      watermarkText: z.string().max(80).optional(),
      bannedPhrases: z.array(z.string().max(80)).max(30).optional(),
    })
    .optional(),
});

app.post('/api/ai/generate-stories', async (req: Request, res: Response) => {
  const parsed = GenerateStoriesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'لطفاً اطلاعات محصول را به صورت کامل وارد کنید.' });
    return;
  }

  const input = parsed.data;
  const bannedPhrases = (input.brandVoice?.bannedPhrases ?? []).map((p) => p.trim()).filter(Boolean);
  const defaultHashtags = (input.brandVoice?.defaultHashtags ?? []).map((h) => h.trim()).filter(Boolean);

  const systemInstruction = `شما مدیر خلاقیت و کپی‌رایتر ارشد استوری‌های اینستاگرام فارسی برای شرکت RCG (تخصصی در ماشین‌آلات و ماشین‌ابزار صنعت برش چوب و MDF: دورکن، لبه‌چسبان، CNC چوب، پرس وکیوم/ممبران، سوراخ‌زن چندسر، سایزبُر و ابزار برش) هستید.
قوانین حیاتی:
1. خروجی باید فارسی روان، طبیعی، حرفه‌ای و مناسب فرمت عمودی 9:16 استوری باشد.
2. هیچ مشخصات فنی، قیمت، تخفیف یا گارانتی‌ای را که کاربر یا منابع اینترنتی تأیید نکرده‌اند جعل نکنید. هر ادعایی که تأیید نشده را در unverifiedClaims ثبت کنید.
3. از کپی‌برداری مستقیم از ریفرنس‌ها خودداری کنید؛ فقط از ریتم، پالت و حس بصری آن‌ها الهام بگیرید.
${input.brandVoice?.toneLabel ? `4. لحن برند (اجباری): ${input.brandVoice.toneLabel}.` : ''}
${input.brandVoice?.customInstructions ? `5. دستورالعمل‌های اختصاصی صدای برند: ${input.brandVoice.customInstructions}` : ''}
${bannedPhrases.length > 0 ? `6. عبارات ممنوعه (تحت هیچ شرایطی در تیتر، کپشن یا CTA استفاده نکنید): ${bannedPhrases.join('، ')}` : ''}
${defaultHashtags.length > 0 ? `7. هشتگ‌های پیش‌فرض برند را در آرایه hashtags بگنجانید: ${defaultHashtags.join(' ')}` : ''}`;

  const userPrompt = `لطفاً ${input.storyCount} ایده و سناریوی متفاوت استوری اینستاگرام برای محصول زیر طراحی کن:
- نام دستگاه: ${input.machineName}
- برند / سازنده: ${input.brand || 'ذکر نشده'}
- مدل: ${input.model || 'ذکر نشده'}
- دسته‌بندی: ${input.category || 'ماشین‌آلات صنعتی'}
- مزایای کلیدی کاربر: ${input.sellingPoints || 'ذکر نشده'}
- قیمت یا شرایط پرداخت (فقط در صورت ذکر استفاده شود): ${input.priceTerms || 'ذکر نشده — قیمت را جعل نکن'}
- مخاطب هدف: ${input.targetAudience || 'مدیران خرید، کارگاه‌ها و شرکت‌های صنعتی'}
- هدف کمپین: ${input.objective || 'جذب لید، پیام دایرکت و افزایش آگاهی از برند'}
${input.researchSummary ? `- نتایج پژوهش وب:\n${input.researchSummary}` : ''}
${input.references?.length ? `- ریفرنس‌های بصری انتخاب‌شده:\n${input.references.map((r) => `  • ${r.name}: سبک ${r.designStyle}، رنگ‌ها ${(r.colorPalette || []).join(', ')}، چیدمان: ${r.layoutNotes || ''}`).join('\n')}` : ''}

برای هر استوری یک رنگ تاکیدی hex مناسب، چیدمان (editorial | bold-split | spec-sheet | minimal-center)، هشتگ‌ها، کارگردانی بصری و **دقیقاً ۳ نسخه کپی‌رایتینگ متفاوت** در فیلد copyVariations تولید کن:
1. angle: "emotional" (label: "احساسی و الهام‌بخش") — تمرکز بر اعتماد، اطمینان خاطر و ارزش انسانی برند
2. angle: "direct_response" (label: "اقدام‌محور") — تمرکز بر دعوت شفاف به پیام دایرکت یا استعلام سریع
3. angle: "technical" (label: "فنی و تخصصی") — تمرکز بر دقت مهندسی و مشخصات مستند دستگاه`;

  try {
    let variations: Array<Record<string, unknown>> = [];
    let modelUsed = 'gemini-helium';

    // Explicit local/free rule-based mode (no API key or external quota needed)
    if (input.mode === 'local' || (!hasOpenAIConfig() && !hasGeminiConfig())) {
      const localVariations = buildRuleBasedStories({
        machineName: input.machineName,
        brand: input.brand,
        model: input.model,
        category: input.category,
        sellingPoints: input.sellingPoints,
        priceTerms: input.priceTerms,
        targetAudience: input.targetAudience,
        objective: input.objective,
        storyCount: input.storyCount,
        references: input.references,
        bannedPhrases,
        defaultHashtags,
      });
      res.json({
        variations: localVariations,
        modelUsed: 'rule-based-local',
        fallbackUsed: input.mode !== 'local',
        notice:
          input.mode === 'local'
            ? undefined
            : 'کلید API تنظیم نشده است؛ خروجی با موتور محلی رایگان تولید شد.',
      });
      return;
    }

    // Optional OpenAI-compatible server-side provider
    if (hasOpenAIConfig()) {
      const baseUrl = (process.env.OPENAI_BASE_URL || '').replace(/\/+$/, '');
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const openaiRes = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemInstruction },
            {
              role: 'user',
              content:
                userPrompt +
                '\nفقط یک آرایه JSON در کلید variations برگردان: {"variations":[{title,headline,caption,ctaText,hashtags,visualDirection,accentColor,layoutStyle,unverifiedClaims,copyVariations:[{angle,label,headline,caption,ctaText}]}]}',
            },
          ],
          response_format: { type: 'json_object' },
        }),
      });
      if (!openaiRes.ok) {
        const text = await openaiRes.text();
        throw new Error(`OpenAI-compatible API error (${openaiRes.status}): ${text.slice(0, 200)}`);
      }
      const payload = (await openaiRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content || '{}';
      const jsonObj = JSON.parse(content) as { variations?: Array<Record<string, unknown>> };
      variations = Array.isArray(jsonObj.variations) ? jsonObj.variations : [];
      modelUsed = model;
    } else if (hasGeminiConfig()) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: userPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              variations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    headline: { type: 'string' },
                    caption: { type: 'string' },
                    ctaText: { type: 'string' },
                    hashtags: { type: 'array', items: { type: 'string' } },
                    visualDirection: { type: 'string' },
                    accentColor: { type: 'string' },
                    layoutStyle: {
                      type: 'string',
                      enum: ['editorial', 'bold-split', 'spec-sheet', 'minimal-center'],
                    },
                    unverifiedClaims: { type: 'array', items: { type: 'string' } },
                    copyVariations: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          angle: {
                            type: 'string',
                            enum: ['emotional', 'direct_response', 'technical'],
                          },
                          label: { type: 'string' },
                          headline: { type: 'string' },
                          caption: { type: 'string' },
                          ctaText: { type: 'string' },
                        },
                        required: ['angle', 'label', 'headline', 'caption', 'ctaText'],
                      },
                    },
                  },
                  required: [
                    'title',
                    'headline',
                    'caption',
                    'ctaText',
                    'hashtags',
                    'visualDirection',
                    'accentColor',
                    'layoutStyle',
                    'unverifiedClaims',
                    'copyVariations',
                  ],
                },
              },
            },
            required: ['variations'],
          },
        },
        store: false,
      });

      const parsedOut = JSON.parse(interaction.output_text || '{}') as {
        variations?: Array<Record<string, unknown>>;
      };
      variations = Array.isArray(parsedOut.variations) ? parsedOut.variations : [];
    } else {
      const localVariations = buildRuleBasedStories({
        machineName: input.machineName,
        brand: input.brand,
        model: input.model,
        category: input.category,
        sellingPoints: input.sellingPoints,
        priceTerms: input.priceTerms,
        targetAudience: input.targetAudience,
        objective: input.objective,
        storyCount: input.storyCount,
        references: input.references,
        bannedPhrases,
        defaultHashtags,
      });
      res.json({ variations: localVariations, modelUsed: 'rule-based-local', fallbackUsed: true });
      return;
    }

    const findBanned = (text: string) =>
      bannedPhrases.filter((phrase) => text.toLowerCase().includes(phrase.toLowerCase()));

    // Enforce default hashtags and audit banned phrases server-side across all 3 angles
    const sanitized = variations.map((v) => {
      const headline = String(v.headline || '');
      const caption = String(v.caption || '');
      const ctaText = String(v.ctaText || '');
      const rawTags = Array.isArray(v.hashtags) ? v.hashtags.map((t) => String(t).trim()).filter(Boolean) : [];
      const mergedTags = Array.from(new Set([...rawTags, ...defaultHashtags])).slice(0, 20);

      const rawCopyVars = Array.isArray(v.copyVariations) ? v.copyVariations : [];
      const defaultCopyVars = [
        {
          angle: 'emotional',
          label: 'احساسی و الهام‌بخش',
          headline,
          caption,
          ctaText,
        },
        {
          angle: 'direct_response',
          label: 'اقدام‌محور',
          headline,
          caption,
          ctaText: ctaText || 'همین حالا در دایرکت پیام دهید',
        },
        {
          angle: 'technical',
          label: 'فنی و تخصصی',
          headline,
          caption,
          ctaText: ctaText || 'دریافت برگه مشخصات فنی',
        },
      ];
      const normalizedCopyVars = (rawCopyVars.length >= 3 ? rawCopyVars.slice(0, 3) : defaultCopyVars).map(
        (cv: Record<string, unknown>, idx: number) => {
          const ch = String(cv.headline || headline);
          const cc = String(cv.caption || caption);
          const ccta = String(cv.ctaText || ctaText);
          const fallbackAngles = ['emotional', 'direct_response', 'technical'] as const;
          const fallbackLabels = ['احساسی و الهام‌بخش', 'اقدام‌محور', 'فنی و تخصصی'] as const;
          const angle = ['emotional', 'direct_response', 'technical'].includes(String(cv.angle))
            ? String(cv.angle)
            : fallbackAngles[idx];
          return {
            angle,
            label: String(cv.label || fallbackLabels[idx]),
            headline: ch,
            caption: cc,
            ctaText: ccta,
            bannedViolations: findBanned(`${ch} ${cc} ${ccta}`),
          };
        }
      );

      const initialCopy = normalizedCopyVars[0];
      return {
        title: String(v.title || input.machineName),
        headline: initialCopy.headline,
        caption: initialCopy.caption,
        ctaText: initialCopy.ctaText,
        hashtags: mergedTags,
        visualDirection: String(v.visualDirection || ''),
        accentColor: typeof v.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.accentColor) ? v.accentColor : '#536DFF',
        layoutStyle: ['editorial', 'bold-split', 'spec-sheet', 'minimal-center'].includes(String(v.layoutStyle))
          ? String(v.layoutStyle)
          : 'editorial',
        bannedViolations: initialCopy.bannedViolations,
        unverifiedClaims: Array.isArray(v.unverifiedClaims) ? v.unverifiedClaims.map(String).slice(0, 8) : [],
        copyVariations: normalizedCopyVars,
      };
    });

    res.json({ variations: sanitized, modelUsed, fallbackUsed: false });
  } catch (err) {
    const info = parseGeminiError(err);
    console.warn(`Story generation fallback [${info.status}]: ${info.message.slice(0, 200)}`);
    const fallbackVariations = buildRuleBasedStories({
      machineName: input.machineName,
      brand: input.brand,
      model: input.model,
      category: input.category,
      sellingPoints: input.sellingPoints,
      priceTerms: input.priceTerms,
      targetAudience: input.targetAudience,
      objective: input.objective,
      storyCount: input.storyCount,
      references: input.references,
      bannedPhrases,
      defaultHashtags,
    });
    res.json({
      variations: fallbackVariations,
      modelUsed: 'rule-based-local',
      fallbackUsed: true,
      notice: info.isQuota
        ? 'سهمیه مدل پیش‌فرض Gemini تکمیل شده؛ خروجی با موتور محلی رایگان تولید شد.'
        : 'اتصال به مدل پیش‌فرض Gemini برقرار نشد؛ خروجی با موتور محلی رایگان تولید شد.',
    });
  }
});

// 6. AI 9:16 Visual Story Generator (uses gemini-3.1-flash-lite-image via Interactions API)
const GenerateImageSchema = z.object({
  prompt: z.string().min(5).max(1200),
});

app.post('/api/ai/generate-image', async (req: Request, res: Response) => {
  const parsed = GenerateImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'توضیح تصویر نامعتبر است.' });
    return;
  }
  if (!hasGeminiConfig()) {
    res.status(503).json({ error: 'سرویس هوش مصنوعی پیکربندی نشده است.' });
    return;
  }
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.1-flash-lite-image',
      input: `${parsed.data.prompt}. Vertical 9:16 commercial editorial photograph, dark moody studio atmosphere, clean negative space for Persian typography overlay, no text, no letters, no logos, no watermarks.`,
      response_format: {
        type: 'image',
        aspect_ratio: '9:16',
      },
      store: false,
    });
    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({ error: 'مدل تصویری خروجی برنگرداند. لطفاً دوباره تلاش کنید.' });
      return;
    }
    const ext = (img.mime_type || 'image/png').includes('jpeg') ? 'jpg' : 'png';
    const filename = `ai-${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const fullPath = path.resolve(UPLOADS_DIR, filename);
    fs.writeFileSync(fullPath, Buffer.from(img.data, 'base64'));
    res.json({ url: `/uploads/${filename}`, model: 'gemini-3.1-flash-lite-image' });
  } catch (err) {
    respondWithGeminiError(
      res,
      'Image generation error',
      err,
      'خطا در تولید تصویر هوش مصنوعی',
      'سهمیه یا سطح دسترسی کلید هوش مصنوعی برای تولید تصویر کافی نیست. لطفاً کلید دارای صورتحساب را در Settings > Secrets بررسی کنید.'
    );
  }
});

// 7. Official Meta Instagram Graph API Status
app.get('/api/instagram/status', async (_req: Request, res: Response) => {
  const cfg = getInstagramConfig();
  const readiness = {
    tokenSet: Boolean(cfg.token),
    accountIdSet: Boolean(cfg.accountId),
  };
  if (!cfg.configured) {
    res.json({
      connected: false,
      readiness,
      reason: 'متغیرهای محیطی رسمی Meta Instagram Graph API روی سرور تنظیم نشده‌اند.',
      requiredEnvVars: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_BUSINESS_ACCOUNT_ID'],
      limitations: [
        'انتشار خودکار استوری تنها برای حساب‌های Professional (Business/Creator) متصل به Facebook Page پشتیبانی می‌شود.',
        'فایل رسانه باید با آدرس عمومی HTTPS در دسترس سرورهای Meta باشد.',
        'آمار Insights استوری تا ۲۴ ساعت پس از انتشار و با دسترسی instagram_manage_insights در دسترس است.',
      ],
    });
    return;
  }
  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.accountId)}?fields=id,username,followers_count,media_count&access_token=${encodeURIComponent(cfg.token)}`;
    const igRes = await fetch(url);
    const data = (await igRes.json()) as Record<string, unknown>;
    if (!igRes.ok) {
      res.json({
        connected: false,
        reason: `پاسخ خطای Meta Graph API: ${JSON.stringify((data.error as Record<string, unknown>)?.message || data)}`,
      });
      return;
    }
    res.json({
      connected: true,
      account: {
        id: data.id,
        username: data.username,
        followersCount: data.followers_count,
        mediaCount: data.media_count,
      },
    });
  } catch (err) {
    res.status(502).json({
      connected: false,
      reason: err instanceof Error ? err.message : 'خطا در ارتباط با Meta Graph API.',
    });
  }
});

// 8. Official Meta Instagram Graph API Publish Story (no simulation!)
const PublishStorySchema = z.object({
  mediaUrl: z.string().min(4).max(1000),
  mediaType: z.enum(['image', 'video']),
});

app.post('/api/instagram/publish', async (req: Request, res: Response) => {
  const parsed = PublishStorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'اطلاعات رسانه برای انتشار نامعتبر است.' });
    return;
  }
  const cfg = getInstagramConfig();
  if (!cfg.configured) {
    res.status(400).json({
      error:
        'اتصال رسمی Meta Instagram Graph API پیکربندی نشده است. متغیرهای INSTAGRAM_ACCESS_TOKEN و INSTAGRAM_BUSINESS_ACCOUNT_ID باید در تنظیمات سرور ثبت شوند.',
    });
    return;
  }
  const { mediaUrl, mediaType } = parsed.data;
  if (!isSafeExternalHttpsUrl(mediaUrl) || !mediaUrl.startsWith('https://')) {
    res.status(400).json({
      error:
        'برای انتشار از طریق API رسمی Meta، فایل استوری باید روی یک آدرس عمومی HTTPS قابل دسترسی از اینترنت قرار داشته باشد (آدرس‌های محلی و پیش‌نمایش پذیرفته نمی‌شوند).',
    });
    return;
  }

  try {
    const createParams = new URLSearchParams({
      media_type: 'STORIES',
      access_token: cfg.token,
    });
    if (mediaType === 'video') {
      createParams.set('video_url', mediaUrl);
    } else {
      createParams.set('image_url', mediaUrl);
    }

    const containerRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.accountId)}/media`,
      { method: 'POST', body: createParams }
    );
    const containerJson = (await containerRes.json()) as { id?: string; error?: { message?: string } };
    if (!containerRes.ok || !containerJson.id) {
      res.status(502).json({
        error: containerJson.error?.message || 'ایجاد کانتینر استوری در Meta Graph API ناموفق بود.',
      });
      return;
    }

    const publishParams = new URLSearchParams({
      creation_id: containerJson.id,
      access_token: cfg.token,
    });
    const publishRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.accountId)}/media_publish`,
      { method: 'POST', body: publishParams }
    );
    const publishJson = (await publishRes.json()) as { id?: string; error?: { message?: string } };
    if (!publishRes.ok || !publishJson.id) {
      res.status(502).json({
        error: publishJson.error?.message || 'انتشار نهایی استوری در اینستاگرام ناموفق بود.',
      });
      return;
    }

    res.json({ igMediaId: publishJson.id, publishedAt: new Date().toISOString() });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'خطای شبکه در ارتباط با اینستاگرام.',
    });
  }
});

// 9. Official Instagram Insights (for real A/B test tracking & reports — zero fabricated data!)
const InsightsSchema = z.object({
  igMediaId: z.string().min(1).max(128),
});

app.post('/api/instagram/insights', async (req: Request, res: Response) => {
  const parsed = InsightsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ available: false, reason: 'شناسه رسانه اینستاگرام نامعتبر است.' });
    return;
  }
  const cfg = getInstagramConfig();
  if (!cfg.configured) {
    res.json({
      available: false,
      reason: 'اتصال رسمی Meta Instagram Graph API پیکربندی نشده است؛ امکان دریافت آمار واقعی وجود ندارد.',
    });
    return;
  }
  try {
    const metrics = 'impressions,reach,replies,taps_forward,taps_back,exits';
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(parsed.data.igMediaId)}/insights?metric=${metrics}&access_token=${encodeURIComponent(cfg.token)}`;
    const igRes = await fetch(url);
    const data = (await igRes.json()) as {
      data?: Array<{ name: string; values?: Array<{ value: number }> }>;
      error?: { message?: string };
    };
    if (!igRes.ok) {
      res.json({
        available: false,
        reason: data.error?.message || 'دریافت آمار Insights ناموفق بود.',
      });
      return;
    }
    const map: Record<string, number | null> = {};
    for (const item of data.data || []) {
      map[item.name] = item.values?.[0]?.value ?? null;
    }
    res.json({
      available: true,
      impressions: map.impressions ?? null,
      reach: map.reach ?? null,
      replies: map.replies ?? null,
      taps_forward: map.taps_forward ?? null,
      taps_back: map.taps_back ?? null,
      exits: map.exits ?? null,
    });
  } catch (err) {
    res.json({
      available: false,
      reason: err instanceof Error ? err.message : 'خطا در ارتباط با Meta Graph API.',
    });
  }
});

// 10. Google Tasks optional server proxy (passes user Bearer token; never stored)
app.get('/api/tasks/lists', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'توکن دسترسی Google Tasks ارسال نشده است.' });
    return;
  }
  try {
    const gRes = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
      headers: { Authorization: authHeader },
    });
    const body = await gRes.json();
    res.status(gRes.status).json(body);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'خطا در ارتباط با Google Tasks.' });
  }
});

// 10b. Daily Content Analyzer & Woodworking / MDF Machinery Suggester
const RCG_MACHINE_CATALOG = [
  {
    machineName: 'دورکن MDF و پنل‌بُر',
    category: 'برش ورق چوب و MDF',
    angle: 'برش بدون لب‌پر',
    keywords: ['دورکن', 'پنل‌بُر', 'پنل بر', 'sliding', 'panel saw'],
    reason: 'قلب اصلی هر کارگاه کابینت‌سازی؛ مناسب جذب فوری پیام دایرکت از تولیدکنندگان MDF.',
    headline: 'برش صاف MDF بدون کوچک‌ترین لب‌پر',
    caption: 'اگر دقت گونیا و سرعت در برش ورق‌های ملامینه و MDF برای کارگاه شما مهم است، دورکن صنعتی را بررسی کنید.',
    ctaText: 'استعلام طول ریل و مدل‌ها',
    accentColor: '#D4A373',
    imageKey: 'cnc',
  },
  {
    machineName: 'لبه چسبان اتوماتیک (PVC)',
    category: 'تکمیل لبه MDF',
    angle: 'سرعت و ظرافت کار',
    keywords: ['لبه‌چسبان', 'لبه چسبان', 'edge bander', 'pvc', 'نوار'],
    reason: 'مکمل مستقیم دستگاه دورکن؛ تنوع عالی برای نمایش کیفیت نهایی کار کابینت‌سازی.',
    headline: 'نوارکاری یکدست و تمیز در تیراژ بالا',
    caption: 'از پیش‌فرز تا سر‌وته‌زن و پرداخت؛ افزایش سرعت مونتاژ و ظرافت لبه‌های MDF با لبه‌چسبان اتوماتیک.',
    ctaText: 'مشاوره انتخاب ایستگاه‌ها',
    accentColor: '#35D6C5',
    imageKey: 'compressor',
  },
  {
    machineName: 'دستگاه CNC چوب و MDF',
    category: 'حکاکی و برش هوشمند',
    angle: 'دقت مهندسی',
    keywords: ['cnc', 'سی‌ان‌سی', 'روتر', 'منبت', 'حکاکی'],
    reason: 'یکی از پربازدیدترین دستگاه‌ها برای ساخت درب، کابینت ممبران و دکوراسیون مدرن.',
    headline: 'طرح‌های خاص با دقت میکرونی روی MDF',
    caption: 'برش و حکاکی انواع طرح‌های دکوراتیو، کابینت و درب چوبی با سرعت و تکرارپذیری بالا.',
    ctaText: 'دریافت مشخصات اسپیندل',
    accentColor: '#536DFF',
    imageKey: 'cnc',
  },
  {
    machineName: 'پرس وکیوم و ممبران',
    category: 'روکش‌کاری MDF',
    angle: 'کیفیت تولید درب',
    keywords: ['وکیوم', 'ممبران', 'پرس', 'vacuum', 'membrane'],
    reason: 'مناسب کارگاه‌های تولید درب کابینت و کمد؛ مکمل محتوای CNC در همان روز.',
    headline: 'چسبندگی یکنواخت روکش PVC روی طرح‌های برجسته',
    caption: 'ارتقای کیفیت تولید درب‌های کلاسیک و مدرن با سیستم مکش پایدار و گرمایش همگن.',
    ctaText: 'بررسی ابعاد میز پرس',
    accentColor: '#8A5CFF',
    imageKey: 'generator',
  },
  {
    machineName: 'سوراخ‌زن و چندسر زن MDF',
    category: 'مونتاژ و اتصالات',
    angle: 'افزایش سرعت مونتاژ',
    keywords: ['سوراخ‌زن', 'سوراخ زن', 'چندسر', 'الیت', 'boring', 'drill'],
    reason: 'نیاز واقعی کارگاه‌های پرمشغله برای کاهش خطای دستی در سوراخ‌کاری لولا و الیت.',
    headline: 'سوراخ‌کاری دقیق اتصالات در چند ثانیه',
    caption: 'حذف خطای اندازه‌گیری دستی و یکسان‌سازی قطعات کابینت و مبلمان با دستگاه سوراخ‌زن چندسر.',
    ctaText: 'درخواست کاتالوگ فنی',
    accentColor: '#F5B951',
    imageKey: 'forklift',
  },
  {
    machineName: 'سایزبُر و اره کات اتوماتیک',
    category: 'برش تیراژ بالا',
    angle: 'بهره‌وری خط تولید',
    keywords: ['سایزبُر', 'سایزبر', 'اره کات', 'beam saw', 'کات'],
    reason: 'مخاطب کارخانه‌ها و خطوط تولید انبوه مبلمان و پارتیشن را هدف می‌گیرد.',
    headline: 'مدیریت برش دسته‌ای ورق‌های MDF',
    caption: 'افزایش ظرفیت برش روزانه و کاهش ضایعات ورق با دستگاه‌های سایزبُر صنعتی.',
    ctaText: 'مشاوره خط تولید',
    accentColor: '#38BDF8',
    imageKey: 'excavator',
  },
  {
    machineName: 'مکنده و گردگیر صنعتی کارگاه چوب',
    category: 'تجهیزات ایمنی و نظافت',
    angle: 'نکته تخصصی و نگهداری',
    keywords: ['مکنده', 'گردگیر', 'غبار', 'خاک اره', 'dust'],
    reason: 'محتوای آموزشی و مکمل عالی که اعتماد فنی مخاطبان کارگاهی را بالا می‌برد.',
    headline: 'حفاظت از دستگاه‌ها و سلامت کارگاه',
    caption: 'انتخاب درست مکنده صنعتی برای جلوگیری از رسوب خاک اره روی ریل دورکن و اسپیندل CNC.',
    ctaText: 'استعلام توان و مخزن',
    accentColor: '#53D88B',
    imageKey: 'compressor',
  },
  {
    machineName: 'تیغ اره و الماسه برش MDF',
    category: 'ابزار مصرفی برش',
    angle: 'فروش تکرارشونده',
    keywords: ['تیغ اره', 'الماسه', 'ابزار', 'فرز', 'خط زن', 'blade'],
    reason: 'مناسب جذب سریع مشتریانی که همین امروز نیاز به تعویض تیغ خط‌زن یا تیغ اصلی دارند.',
    headline: 'راز برش تمیز در انتخاب تیغ‌اره مناسب است',
    caption: 'تیغ اصلی و خط‌زن مخصوص ورق‌های ملامینه، هایگلاس و نئوپان با طول عمر بالا.',
    ctaText: 'ارسال پیام برای سایز',
    accentColor: '#FF8A4C',
    imageKey: 'cnc',
  },
] as const;

const AnalyzeDaySchema = z.object({
  date: z.string().min(8).max(20),
  dailyTarget: z.number().int().min(1).max(30).optional().default(5),
  mode: z.enum(['auto', 'local']).optional().default('auto'),
  dayStories: z.array(
    z.object({
      title: z.string(),
      headline: z.string().optional(),
      caption: z.string().optional(),
      ctaText: z.string().optional(),
      category: z.string().optional(),
      status: z.string().optional(),
      scheduledAt: z.string().optional(),
      hasMedia: z.boolean().optional(),
    })
  ),
  otherFolderTitles: z.array(z.string()).optional().default([]),
});

function buildRuleBasedDayAnalysis(input: z.infer<typeof AnalyzeDaySchema>) {
  const count = input.dayStories.length;
  const target = input.dailyTarget || 5;
  const withCta = input.dayStories.filter((s) => (s.ctaText || '').trim().length > 0).length;
  const withCaption = input.dayStories.filter((s) => (s.caption || '').trim().length > 0).length;
  const withMedia = input.dayStories.filter((s) => s.hasMedia).length;
  const withTime = input.dayStories.filter((s) => (s.scheduledAt || '').trim().length > 0).length;
  const approvedCount = input.dayStories.filter(
    (s) => s.status === 'approved' || s.status === 'scheduled' || s.status === 'published'
  ).length;

  let score = 30;
  if (count >= target) score += 25;
  else score += Math.round((count / Math.max(target, 1)) * 25);
  if (count > 0) {
    score += Math.round((withMedia / count) * 15);
    score += Math.round((withCta / count) * 15);
    score += Math.round((withCaption / count) * 10);
    score += Math.round((approvedCount / count) * 5);
  }
  score = Math.min(100, Math.max(15, score));

  const strengths: string[] = [];
  const issues: string[] = [];

  if (count === 0) {
    issues.push('برای این روز هنوز هیچ استوری ثبت نشده است.');
  } else {
    if (count >= target) strengths.push(`تعداد استوری‌ها (${count}) به هدف روزانه رسیده است.`);
    else issues.push(`تعداد استوری‌ها (${count}) کمتر از هدف روزانه (${target}) است.`);

    if (withMedia === count) strengths.push('تمام استوری‌های امروز دارای تصویر یا ویدیو هستند.');
    else issues.push(`${count - withMedia} استوری هنوز فایل تصویر یا ویدیو ندارد.`);

    if (withCta === count) strengths.push('همه استوری‌ها دکمه اقدام (CTA) مشخص دارند.');
    else issues.push(`${count - withCta} استوری بدون CTA است؛ افزودن دعوت به دایرکت تعامل را بالا می‌برد.`);

    if (withCaption < count) issues.push(`${count - withCaption} استوری نیاز به تکمیل کپشن یا توضیح کوتاه دارد.`);
    if (withTime === 0) issues.push('برای استوری‌های امروز ساعت پیشنهادی انتشار مشخص نشده است.');
    if (approvedCount > 0) strengths.push(`${approvedCount} استوری تأیید شده یا آماده انتشار است.`);
  }

  const todayCorpus = input.dayStories
    .map((s) => `${s.title} ${s.headline || ''} ${s.caption || ''} ${s.category || ''}`)
    .join(' ')
    .toLowerCase();
  const folderCorpus = (input.otherFolderTitles || []).join(' ').toLowerCase();

  // Prioritize machines not mentioned today, and ideally not overused in the folder either
  const ranked = RCG_MACHINE_CATALOG.filter(
    (m) => !m.keywords.some((kw) => todayCorpus.includes(kw.toLowerCase()))
  ).sort((a, b) => {
    const aInFolder = a.keywords.some((kw) => folderCorpus.includes(kw.toLowerCase())) ? 1 : 0;
    const bInFolder = b.keywords.some((kw) => folderCorpus.includes(kw.toLowerCase())) ? 1 : 0;
    return aInFolder - bInFolder;
  });

  const suggestedMachines = (ranked.length >= 4 ? ranked : RCG_MACHINE_CATALOG)
    .slice(0, 4)
    .map((m) => ({
      machineName: m.machineName,
      category: m.category,
      angle: m.angle,
      reason: m.reason,
      headline: m.headline,
      caption: m.caption,
      ctaText: m.ctaText,
      accentColor: m.accentColor,
      imageKey: m.imageKey,
    }));

  const summary =
    count === 0
      ? 'این روز هنوز خالی است. با افزودن دستگاه‌های پیشنهادی زیر می‌توانید سریع‌تر یک سناریوی متوازن بسازید.'
      : score >= 80
        ? 'چیدمان و تنوع استوری‌های امروز وضعیت بسیار خوبی دارد؛ برای تکمیل پوشش سبد محصولات می‌توانید از پیشنهادهای زیر استفاده کنید.'
        : 'محتوای امروز پایه خوبی دارد اما تکمیل CTA، تنوع دستگاه‌ها و زمان‌بندی می‌تواند نرخ پیام دایرکت را افزایش دهد.';

  return {
    score,
    summary,
    strengths,
    issues,
    suggestedMachines,
    provider: 'تحلیلگر هوشمند محلی (RCG Rule-Based)',
    fallbackUsed: true,
  };
}

app.post('/api/ai/analyze-day', async (req: Request, res: Response) => {
  const parsed = AnalyzeDaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'اطلاعات روز برای تحلیل نامعتبر است.' });
    return;
  }
  const input = parsed.data;
  if (input.mode === 'local' || !hasGeminiConfig()) {
    res.json(buildRuleBasedDayAnalysis(input));
    return;
  }

  try {
    const daySummary = input.dayStories.length
      ? input.dayStories
          .map(
            (s, i) =>
              `${i + 1}. عنوان: ${s.title} | تیتر: ${s.headline || 'ندارد'} | CTA: ${s.ctaText || 'ندارد'} | دسته: ${s.category || 'عمومی'} | زمان: ${s.scheduledAt || 'تعیین نشده'} | رسانه: ${s.hasMedia ? 'دارد' : 'ندارد'} | وضعیت: ${s.status || 'draft'}`
          )
          .join('\n')
      : 'هیچ استوری برای این روز ثبت نشده است.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `تو مدیر محتوای صنعتی RCG متخصص در ماشین‌آلات و ماشین‌ابزار صنعت برش چوب و MDF (دورکن، لبه‌چسبان، CNC چوب، پرس وکیوم، سوراخ‌زن چندسر، سایزبُر، مکنده و تیغ‌اره) هستی.
محتوای روز ${input.date} (هدف روزانه: ${input.dailyTarget} استوری) را بررسی کن:
${daySummary}

سایر عنوان‌های موجود در این پوشه: ${(input.otherFolderTitles || []).slice(0, 20).join('، ') || 'ندارد'}

وظیفه تو:
1. امتیاز آمادگی این روز (score بین 0 تا 100)
2. خلاصه کوتاه و دقیق وضعیت محتوا (summary حداکثر ۲ جمله فارسی)
3. نقاط قوت (strengths)
4. ایرادات یا کمبودها (issues)
5. پیشنهاد دقیقاً ۴ دستگاه یا ماشین‌ابزار مرتبط با صنعت برش چوب و MDF (suggestedMachines) که امروز معرفی نشده‌اند تا تنوع محتوایی و جذب لید B2B بالا برود (هیچ قیمت یا گارانتی جعلی ننویس). برای imageKey یکی از مقادیر excavator, cnc, forklift, generator, compressor را انتخاب کن.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score: { type: 'number' },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            issues: { type: 'array', items: { type: 'string' } },
            suggestedMachines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  machineName: { type: 'string' },
                  category: { type: 'string' },
                  angle: { type: 'string' },
                  reason: { type: 'string' },
                  headline: { type: 'string' },
                  caption: { type: 'string' },
                  ctaText: { type: 'string' },
                  accentColor: { type: 'string' },
                  imageKey: {
                    type: 'string',
                    enum: ['excavator', 'cnc', 'forklift', 'generator', 'compressor'],
                  },
                },
                required: [
                  'machineName',
                  'category',
                  'angle',
                  'reason',
                  'headline',
                  'caption',
                  'ctaText',
                  'accentColor',
                ],
              },
            },
          },
          required: ['score', 'summary', 'strengths', 'issues', 'suggestedMachines'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text || '{}');
    res.json({
      score: Math.min(100, Math.max(0, Math.round(Number(data.score) || 65))),
      summary: String(data.summary || 'تحلیل محتوای روز آماده شد.'),
      strengths: Array.isArray(data.strengths) ? data.strengths.map(String).slice(0, 6) : [],
      issues: Array.isArray(data.issues) ? data.issues.map(String).slice(0, 6) : [],
      suggestedMachines: Array.isArray(data.suggestedMachines)
        ? data.suggestedMachines.slice(0, 4).map((m: Record<string, unknown>) => ({
            machineName: String(m.machineName || 'دستگاه صنعتی'),
            category: String(m.category || 'ماشین‌آلات صنعتی'),
            angle: String(m.angle || 'معرفی تخصصی'),
            reason: String(m.reason || ''),
            headline: String(m.headline || ''),
            caption: String(m.caption || ''),
            ctaText: String(m.ctaText || 'استعلام در دایرکت'),
            accentColor:
              typeof m.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(m.accentColor)
                ? m.accentColor
                : '#536DFF',
            imageKey: ['excavator', 'cnc', 'forklift', 'generator', 'compressor'].includes(
              String(m.imageKey)
            )
              ? String(m.imageKey)
              : 'cnc',
          }))
        : buildRuleBasedDayAnalysis(input).suggestedMachines,
      provider: 'Gemini (gemini-helium)',
      fallbackUsed: false,
    });
  } catch (err) {
    const info = parseGeminiError(err);
    console.warn(`Day analyzer fallback [${info.status}]: ${info.message.slice(0, 200)}`);
    res.json(buildRuleBasedDayAnalysis(input));
  }
});

// 10c. Instagram Media URL Preflight Check (verifies public HTTPS reachability for Meta Graph API)
const CheckMediaSchema = z.object({
  url: z.string().min(1).max(1000),
});

app.post('/api/instagram/check-media', async (req: Request, res: Response) => {
  const parsed = CheckMediaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, reason: 'آدرس واردشده نامعتبر است.' });
    return;
  }
  const rawUrl = parsed.data.url.trim();
  if (!rawUrl.startsWith('https://')) {
    res.json({
      ok: false,
      reason: 'Meta Graph API فقط آدرس‌های عمومی با پروتکل HTTPS را می‌پذیرد (مسیر محلی /uploads قابل قبول نیست).',
    });
    return;
  }
  if (!isSafeExternalHttpsUrl(rawUrl)) {
    res.json({
      ok: false,
      reason: 'این آدرس مربوط به شبکه محلی یا خصوصی است و سرورهای Meta به آن دسترسی ندارند.',
    });
    return;
  }
  try {
    const headRes = await fetch(rawUrl, { method: 'HEAD' });
    const contentType = headRes.headers.get('content-type') || '';
    const isMedia = contentType.startsWith('image/') || contentType.startsWith('video/');
    if (!headRes.ok) {
      res.json({
        ok: false,
        status: headRes.status,
        reason: `سرور میزبان کد وضعیت ${headRes.status} برگرداند.`,
      });
      return;
    }
    res.json({
      ok: isMedia,
      status: headRes.status,
      contentType,
      reason: isMedia
        ? `آماده انتشار است (${contentType}).`
        : `آدرس در دسترس است اما نوع محتوا (${contentType || 'نامشخص'}) تصویر یا ویدیو نیست.`,
    });
  } catch (err) {
    res.json({
      ok: false,
      reason: err instanceof Error ? err.message : 'بررسی دسترسی به آدرس ناموفق بود.',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StoryFlow server listening on http://localhost:${PORT}`);
  });
}

void startServer();
