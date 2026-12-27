import { StoryItem, WatermarkPosition } from '../types/storyflow';

export type BrandTemplateId = 'editorial' | 'bold-split' | 'spec-sheet' | 'minimal-center';

export interface ElementPosition {
  xPct: number; // 0..100 (horizontal center percentage)
  yPct: number; // 0..100 (vertical percentage)
}

export interface StoryTemplateConfig {
  templateId: BrandTemplateId;
  headlinePos: ElementPosition;
  ctaPos: ElementPosition;
  watermarkPos: WatermarkPosition;
  scrimOpacity: number; // 0.15..0.9
  headlineScale: number; // 0.8..1.4
  accentColor: string;
}

export const BRAND_TEMPLATES: Array<{
  id: BrandTemplateId;
  name: string;
  desc: string;
  defaults: Omit<StoryTemplateConfig, 'accentColor'>;
}> = [
  {
    id: 'editorial',
    name: 'ادیتوریال صنعتی',
    desc: 'کلاسیک و تمیز با تمرکز پایین',
    defaults: {
      templateId: 'editorial',
      headlinePos: { xPct: 50, yPct: 68 },
      ctaPos: { xPct: 50, yPct: 86 },
      watermarkPos: 'top-left',
      scrimOpacity: 0.65,
      headlineScale: 1.0,
    },
  },
  {
    id: 'bold-split',
    name: 'تبلیغاتی کوبنده',
    desc: 'تیتر بزرگ بالا + CTA پایین',
    defaults: {
      templateId: 'bold-split',
      headlinePos: { xPct: 50, yPct: 24 },
      ctaPos: { xPct: 50, yPct: 84 },
      watermarkPos: 'top-right',
      scrimOpacity: 0.6,
      headlineScale: 1.18,
    },
  },
  {
    id: 'spec-sheet',
    name: 'برگه مشخصات RCG',
    desc: 'کادر فنی و برندینگ رسمی',
    defaults: {
      templateId: 'spec-sheet',
      headlinePos: { xPct: 50, yPct: 62 },
      ctaPos: { xPct: 50, yPct: 85 },
      watermarkPos: 'top-left',
      scrimOpacity: 0.72,
      headlineScale: 0.96,
    },
  },
  {
    id: 'minimal-center',
    name: 'مینیمال مرکزی',
    desc: 'متوازن و لوکس در مرکز قاب',
    defaults: {
      templateId: 'minimal-center',
      headlinePos: { xPct: 50, yPct: 48 },
      ctaPos: { xPct: 50, yPct: 66 },
      watermarkPos: 'bottom-left',
      scrimOpacity: 0.52,
      headlineScale: 1.1,
    },
  },
];

export const BRAND_COLOR_SWATCHES = [
  '#D4A373',
  '#536DFF',
  '#35D6C5',
  '#F5B951',
  '#8A5CFF',
  '#FF6B7A',
  '#53D88B',
  '#FFFFFF',
];

const STORAGE_PREFIX = 'storyflow_tpl_';
const INTERNAL_TAG_PREFIXES = ['tpl:', 'hpos:', 'cpos:'];

export function getVisibleTags(tags?: string[]): string[] {
  return (tags || []).filter((t) => !INTERNAL_TAG_PREFIXES.some((p) => t.startsWith(p)));
}

export function mergeTemplateTags(
  existingTags: string[] | undefined,
  cfg: StoryTemplateConfig
): string[] {
  const clean = getVisibleTags(existingTags);
  const hBucket = cfg.headlinePos.yPct < 38 ? 'top' : cfg.headlinePos.yPct < 60 ? 'mid' : 'bot';
  const cBucket = cfg.ctaPos.yPct < 45 ? 'top' : cfg.ctaPos.yPct < 74 ? 'mid' : 'bot';
  const markers = [`tpl:${cfg.templateId}`, `hpos:${hBucket}`, `cpos:${cBucket}`];
  // Firestore rule max list size for tags is 12
  return [...clean.slice(0, 9), ...markers];
}

export function loadStoryTemplateConfig(story: StoryItem): StoryTemplateConfig {
  const tags = story.tags || [];
  const tplMarker = tags.find((t) => t.startsWith('tpl:'))?.slice(4) as BrandTemplateId | undefined;
  const hMarker = tags.find((t) => t.startsWith('hpos:'))?.slice(5);
  const cMarker = tags.find((t) => t.startsWith('cpos:'))?.slice(5);

  const baseTpl =
    BRAND_TEMPLATES.find((t) => t.id === tplMarker) || BRAND_TEMPLATES[0];

  let config: StoryTemplateConfig = {
    ...baseTpl.defaults,
    headlinePos: { ...baseTpl.defaults.headlinePos },
    ctaPos: { ...baseTpl.defaults.ctaPos },
    watermarkPos: story.watermarkPosition || baseTpl.defaults.watermarkPos,
    accentColor: story.accentColor || '#536DFF',
  };

  if (hMarker === 'top') config.headlinePos.yPct = 24;
  else if (hMarker === 'mid') config.headlinePos.yPct = 48;
  else if (hMarker === 'bot') config.headlinePos.yPct = 68;

  if (cMarker === 'top') config.ctaPos.yPct = 36;
  else if (cMarker === 'mid') config.ctaPos.yPct = 64;
  else if (cMarker === 'bot') config.ctaPos.yPct = 85;

  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${story.id}`);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<StoryTemplateConfig>;
      config = {
        ...config,
        ...saved,
        headlinePos: saved.headlinePos || config.headlinePos,
        ctaPos: saved.ctaPos || config.ctaPos,
        accentColor: story.accentColor || saved.accentColor || config.accentColor,
        watermarkPos: story.watermarkPosition || saved.watermarkPos || config.watermarkPos,
      };
    }
  } catch {
    // ignore storage errors
  }

  return config;
}

export function saveStoryTemplateLocal(storyId: string, config: StoryTemplateConfig): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${storyId}`, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function exportStoryTemplatePng(params: {
  mediaUrl?: string;
  mediaType: 'image' | 'video';
  headline: string;
  caption: string;
  ctaText: string;
  watermarkText: string;
  title: string;
  config: StoryTemplateConfig;
}): Promise<void> {
  const { mediaUrl, mediaType, headline, caption, ctaText, watermarkText, title, config } = params;
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('مرورگر از خروجی تصویر پشتیبانی نمی‌کند.');

  // Background base
  ctx.fillStyle = '#0B0D14';
  ctx.fillRect(0, 0, W, H);

  // Accent radial glow
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.35, 80, W * 0.5, H * 0.35, H * 0.7);
  grad.addColorStop(0, `${config.accentColor}55`);
  grad.addColorStop(1, '#0B0D1400');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Draw image media (cover)
  if (mediaUrl && mediaType === 'image') {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = mediaUrl;
    });
  }

  // Scrim overlay for crisp legibility
  const scrim = ctx.createLinearGradient(0, 0, 0, H);
  scrim.addColorStop(0, `rgba(7, 9, 16, ${Math.min(config.scrimOpacity * 0.7, 0.85)})`);
  scrim.addColorStop(0.5, `rgba(7, 9, 16, ${config.scrimOpacity * 0.45})`);
  scrim.addColorStop(1, `rgba(7, 9, 16, ${Math.min(config.scrimOpacity * 1.15, 0.94)})`);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // Template frame accents
  if (config.templateId === 'spec-sheet') {
    ctx.strokeStyle = `${config.accentColor}B0`;
    ctx.lineWidth = 4;
    roundRect(ctx, 48, 48, W - 96, H - 96, 40);
    ctx.stroke();
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(96, 120, 140, 8);
  } else if (config.templateId === 'bold-split') {
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(0, 0, W, 18);
    ctx.fillRect(0, H - 18, W, 18);
  } else if (config.templateId === 'minimal-center') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    roundRect(ctx, 72, 72, W - 144, H - 144, 32);
    ctx.stroke();
  }

  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  // Watermark
  if (watermarkText.trim()) {
    ctx.save();
    ctx.direction = 'ltr';
    ctx.font = '600 34px "Vazirmatn", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    const isRight = config.watermarkPos.includes('right');
    const isTop = config.watermarkPos.includes('top');
    ctx.textAlign = isRight ? 'right' : 'left';
    ctx.fillText(watermarkText.trim(), isRight ? W - 84 : 84, isTop ? 120 : H - 110);
    ctx.restore();
  }

  // Headline + Caption block
  const hx = (config.headlinePos.xPct / 100) * W;
  const hy = (config.headlinePos.yPct / 100) * H;
  const maxTextW = W - 170;
  const headlinePx = Math.round(72 * config.headlineScale);
  ctx.textAlign = config.templateId === 'minimal-center' ? 'center' : 'right';
  const anchorX = config.templateId === 'minimal-center' ? hx : W - 85;

  let cursorY = hy;
  if (headline.trim()) {
    ctx.font = `800 ${headlinePx}px "Vazirmatn", system-ui, sans-serif`;
    const hLines = wrapCanvasText(ctx, headline, maxTextW).slice(0, 3);
    const lh = headlinePx * 1.3;
    const totalH = hLines.length * lh;
    cursorY = hy - totalH / 2 + lh / 2;
    if (config.templateId === 'spec-sheet') {
      ctx.fillStyle = 'rgba(11, 13, 20, 0.72)';
      roundRect(ctx, 64, cursorY - lh * 0.75, W - 128, totalH + (caption.trim() ? 160 : 50), 32);
      ctx.fill();
      ctx.strokeStyle = `${config.accentColor}66`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    for (const line of hLines) {
      ctx.fillText(line, anchorX, cursorY);
      cursorY += lh;
    }
  }

  if (caption.trim()) {
    ctx.font = '400 38px "Vazirmatn", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(235, 240, 255, 0.92)';
    const cLines = wrapCanvasText(ctx, caption, maxTextW).slice(0, 3);
    cursorY += 20;
    for (const line of cLines) {
      ctx.fillText(line, anchorX, cursorY);
      cursorY += 54;
    }
  }

  // CTA button
  if (ctaText.trim()) {
    const cx = (config.ctaPos.xPct / 100) * W;
    const cy = (config.ctaPos.yPct / 100) * H;
    ctx.font = '700 38px "Vazirmatn", system-ui, sans-serif';
    const textW = ctx.measureText(ctaText.trim()).width;
    const btnW = Math.min(Math.max(textW + 100, 320), W - 160);
    const btnH = 104;
    ctx.fillStyle = config.accentColor;
    roundRect(ctx, cx - btnW / 2, cy - btnH / 2, btnW, btnH, 28);
    ctx.fill();

    // High-contrast button text
    const isLightBg = ['#FFFFFF', '#F5B951', '#35D6C5', '#53D88B'].includes(
      config.accentColor.toUpperCase()
    );
    ctx.fillStyle = isLightBg ? '#0B0D14' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(ctaText.trim(), cx, cy + 2);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1)
  );
  if (!blob) throw new Error('ساخت فایل PNG ناموفق بود.');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (title || 'story').replace(/[^\u0600-\u06FFa-zA-Z0-9_\-]/g, '_').slice(0, 40);
  a.href = url;
  a.download = `${safeName}_9x16.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
