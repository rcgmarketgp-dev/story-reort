import React, { useRef, useState } from 'react';
import { Download, Move, Palette, RotateCcw, Save, X } from 'lucide-react';
import {
  BRAND_COLOR_SWATCHES,
  BRAND_TEMPLATES,
  BrandTemplateId,
  exportStoryTemplatePng,
  loadStoryTemplateConfig,
  mergeTemplateTags,
  saveStoryTemplateLocal,
  StoryTemplateConfig,
} from '../lib/storyTemplate';
import {
  StoryItem,
  WATERMARK_POSITION_LABELS,
  WatermarkPosition,
} from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface BrandTemplateEditorModalProps {
  story: StoryItem | null;
  onClose: () => void;
  onSave: (storyId: string, patch: Partial<StoryItem>) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const WM_POS_CLASS: Record<WatermarkPosition, string> = {
  'top-right': 'top-4 right-4',
  'top-left': 'top-4 left-4',
  'bottom-right': 'bottom-4 right-4',
  'bottom-left': 'bottom-4 left-4',
};

export const BrandTemplateEditorModal: React.FC<BrandTemplateEditorModalProps> = ({
  story,
  onClose,
  onSave,
  onNotify,
}) => {
  const [config, setConfig] = useState<StoryTemplateConfig>(() =>
    story
      ? loadStoryTemplateConfig(story)
      : {
          ...BRAND_TEMPLATES[0].defaults,
          headlinePos: { ...BRAND_TEMPLATES[0].defaults.headlinePos },
          ctaPos: { ...BRAND_TEMPLATES[0].defaults.ctaPos },
          accentColor: '#536DFF',
        }
  );
  const [headline, setHeadline] = useState(story?.headline || story?.title || '');
  const [caption, setCaption] = useState(story?.caption || '');
  const [ctaText, setCtaText] = useState(story?.ctaText || 'استعلام و مشاوره در دایرکت');
  const [watermarkText, setWatermarkText] = useState(story?.watermarkText || '@rcg.wood');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [draggingEl, setDraggingEl] = useState<'headline' | 'cta' | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!story) return;
    setConfig(loadStoryTemplateConfig(story));
    setHeadline(story.headline || story.title || '');
    setCaption(story.caption || '');
    setCtaText(story.ctaText || '');
    setWatermarkText(story.watermarkText || '@rcg.wood');
  }, [story]);

  if (!story) return null;

  const applyTemplatePreset = (id: BrandTemplateId) => {
    const preset = BRAND_TEMPLATES.find((t) => t.id === id);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      ...preset.defaults,
      headlinePos: { ...preset.defaults.headlinePos },
      ctaPos: { ...preset.defaults.ctaPos },
    }));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingEl || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = Math.min(88, Math.max(12, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(90, Math.max(12, ((e.clientY - rect.top) / rect.height) * 100));
    if (draggingEl === 'headline') {
      setConfig((prev) => ({ ...prev, headlinePos: { xPct, yPct } }));
    } else {
      setConfig((prev) => ({ ...prev, ctaPos: { xPct, yPct } }));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      saveStoryTemplateLocal(story.id, config);
      const nextTags = mergeTemplateTags(story.tags, config);
      await onSave(story.id, {
        headline,
        caption,
        ctaText,
        watermarkText,
        watermarkPosition: config.watermarkPos,
        accentColor: config.accentColor,
        tags: nextTags,
      });
      onNotify('قالب برند و چیدمان استوری ذخیره شد.', 'success');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره قالب.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      await exportStoryTemplatePng({
        mediaUrl: story.mediaUrl,
        mediaType: story.mediaType,
        headline,
        caption,
        ctaText,
        watermarkText,
        title: story.title,
        config,
      });
      onNotify('تصویر نهایی ۹:۱۶ (PNG) با کیفیت بالا دانلود شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ساخت خروجی PNG.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const accentColor = config.accentColor || '#536DFF';
  const isLightAccent = ['#FFFFFF', '#F5B951', '#35D6C5', '#53D88B'].includes(
    accentColor.toUpperCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#141824] border border-white/10 p-5 md:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#536DFF]/20 text-[#A8B8FF]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F5F7FF]">ویرایشگر قالب برند استوری</h3>
              <p className="text-xs text-[#9299AD]">
                تیتر و دکمه را مستقیم روی قاب بکشید و جابه‌جا کنید
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9299AD] hover:text-[#F5F7FF]"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive 9:16 Stage */}
          <div className="lg:col-span-5 flex flex-col items-center gap-3">
            <div
              ref={stageRef}
              onPointerMove={handlePointerMove}
              onPointerUp={() => setDraggingEl(null)}
              onPointerLeave={() => setDraggingEl(null)}
              className="relative w-full max-w-[300px] story-aspect overflow-hidden rounded-3xl border border-white/15 bg-[#0B0D14] shadow-2xl select-none touch-none"
            >
              <StoryMedia
                src={story.mediaUrl}
                alt={story.title}
                mediaType={story.mediaType}
                accentColor={config.accentColor}
                className="h-full w-full object-cover pointer-events-none"
              />

              {/* Dynamic scrim */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(to bottom, rgba(7,9,16,${config.scrimOpacity * 0.65}), rgba(7,9,16,${config.scrimOpacity * 0.35}) 50%, rgba(7,9,16,${Math.min(config.scrimOpacity * 1.15, 0.94)}))`,
                }}
              />

              {/* Template Frame Overlays */}
              {config.templateId === 'spec-sheet' && (
                <div
                  className="pointer-events-none absolute inset-3 rounded-2xl border-2"
                  style={{ borderColor: `${config.accentColor}88` }}
                />
              )}
              {config.templateId === 'bold-split' && (
                <>
                  <div
                    className="pointer-events-none absolute top-0 inset-x-0 h-2"
                    style={{ backgroundColor: config.accentColor }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-0 inset-x-0 h-2"
                    style={{ backgroundColor: config.accentColor }}
                  />
                </>
              )}
              {config.templateId === 'minimal-center' && (
                <div className="pointer-events-none absolute inset-4 rounded-xl border border-white/25" />
              )}

              {/* Watermark */}
              {watermarkText.trim() && (
                <div
                  dir="ltr"
                  className={`pointer-events-none absolute z-10 text-xs font-mono text-white/80 drop-shadow ${WM_POS_CLASS[config.watermarkPos]}`}
                >
                  {watermarkText}
                </div>
              )}

              {/* Draggable Headline + Caption Block */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingEl('headline');
                }}
                style={{
                  top: `${config.headlinePos.yPct}%`,
                  transform: 'translateY(-50%)',
                }}
                className={`absolute inset-x-4 z-20 cursor-grab active:cursor-grabbing rounded-xl p-2 transition-shadow ${
                  draggingEl === 'headline'
                    ? 'ring-2 ring-[#35D6C5] bg-black/40'
                    : 'hover:ring-1 hover:ring-white/40'
                } ${
                  config.templateId === 'spec-sheet'
                    ? 'bg-[#0B0D14]/70 border border-white/15 backdrop-blur-sm'
                    : ''
                } ${config.templateId === 'minimal-center' ? 'text-center' : 'text-right'}`}
              >
                <p
                  className="font-bold leading-snug text-white drop-shadow"
                  style={{ fontSize: `${Math.round(16 * config.headlineScale)}px` }}
                >
                  {headline || 'تیتر اصلی استوری'}
                </p>
                {caption && (
                  <p className="mt-1 text-xs leading-relaxed text-[#E6EBF8]/90 line-clamp-3">
                    {caption}
                  </p>
                )}
              </div>

              {/* Draggable CTA Button */}
              {ctaText.trim() && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDraggingEl('cta');
                  }}
                  style={{
                    top: `${config.ctaPos.yPct}%`,
                    left: `${config.ctaPos.xPct}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: config.accentColor,
                  }}
                  className={`absolute z-20 cursor-grab active:cursor-grabbing whitespace-nowrap rounded-xl px-4 py-1.5 text-xs font-bold shadow-lg ${
                    isLightAccent ? 'text-[#0B0D14]' : 'text-white'
                  } ${draggingEl === 'cta' ? 'ring-2 ring-white' : ''}`}
                >
                  {ctaText}
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs text-[#9299AD]">
              <Move className="h-3.5 w-3.5 text-[#35D6C5]" />
              برای جابه‌جایی عمودی و افقی عناصر، آن‌ها را بکشید
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            {/* Template Preset Picker */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#F5F7FF]">انتخاب قالب آماده برند</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {BRAND_TEMPLATES.map((tpl) => {
                  const active = config.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplatePreset(tpl.id)}
                      className={`rounded-xl border p-2.5 text-right transition-colors ${
                        active
                          ? 'bg-[#536DFF]/20 border-[#536DFF] text-[#F5F7FF]'
                          : 'bg-[#0B0D14] border-white/[0.08] text-[#9299AD] hover:border-white/25 hover:text-[#F5F7FF]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{tpl.name}</p>
                      <p className="mt-0.5 text-xs opacity-75 line-clamp-1">{tpl.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text fields */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">تیتر روی تصویر</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">متن کوتاه زیر تیتر</label>
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#9299AD]">متن دکمه اقدام (CTA)</label>
                  <input
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#9299AD]">لوگو / واترمارک برند</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Position, Color & Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#0B0D14] border border-white/[0.08] p-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#9299AD]">رنگ تاکیدی برند</label>
                <div className="flex flex-wrap items-center gap-2">
                  {BRAND_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, accentColor: hex }))}
                      style={{ backgroundColor: hex }}
                      className={`h-7 w-7 rounded-lg border-2 transition-transform ${
                        accentColor.toUpperCase() === hex
                          ? 'border-white scale-110'
                          : 'border-white/20'
                      }`}
                      aria-label={hex}
                    />
                  ))}
                  <input
                    type="color"
                    value={config.accentColor}
                    onChange={(e) => setConfig((prev) => ({ ...prev, accentColor: e.target.value }))}
                    className="h-7 w-9 cursor-pointer rounded bg-transparent border border-white/20"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#9299AD]">جایگاه لوگو / واترمارک</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(WATERMARK_POSITION_LABELS) as WatermarkPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, watermarkPos: pos }))}
                      className={`rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                        config.watermarkPos === pos
                          ? 'bg-[#35D6C5]/20 border-[#35D6C5] text-[#35D6C5]'
                          : 'border-white/10 text-[#9299AD] hover:text-[#F5F7FF]'
                      }`}
                    >
                      {WATERMARK_POSITION_LABELS[pos]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#9299AD]">
                  <span>تیرگی پس‌زمینه</span>
                  <span>{Math.round(config.scrimOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.9}
                  step={0.05}
                  value={config.scrimOpacity}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, scrimOpacity: Number(e.target.value) }))
                  }
                  className="w-full accent-[#536DFF]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#9299AD]">
                  <span>اندازه تیتر</span>
                  <span>{Math.round(config.headlineScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.35}
                  step={0.05}
                  value={config.headlineScale}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, headlineScale: Number(e.target.value) }))
                  }
                  className="w-full accent-[#35D6C5]"
                />
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() => applyTemplatePreset(config.templateId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs text-[#9299AD] hover:text-[#F5F7FF]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                بازنشانی چیدمان
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleExportPng()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/40 px-4 py-2 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting ? 'در حال ساخت...' : 'خروجی PNG ۹:۱۶'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'در حال ذخیره...' : 'ذخیره قالب'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
