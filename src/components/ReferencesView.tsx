import React, { useRef, useState } from 'react';
import { Sparkles, Trash2, Upload } from 'lucide-react';
import { extractPaletteFromDataUrl } from '../lib/freeStudio';
import { formatJalaliDateTime } from '../lib/jalali';
import { ReferenceDesign } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface ReferencesViewProps {
  references: ReferenceDesign[];
  onCreateReference: (payload: Omit<ReferenceDesign, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteReference: (ref: ReferenceDesign) => void;
  onUploadFile: (file: File) => Promise<{ url: string; mediaType: 'image' | 'video' }>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const ReferencesView: React.FC<ReferencesViewProps> = ({
  references,
  onCreateReference,
  onDeleteReference,
  onUploadFile,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('پوستر معرفی محصول');
  const [tags, setTags] = useState('تیره, مدرن');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<{
    designStyle: string;
    colorPalette: string[];
    layoutNotes: string;
    typographyNotes: string;
  } | null>(null);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setUploadedFile(file);
    if (!name) setName(file.name.replace(/\.[^/.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => setPreviewDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!previewDataUrl) {
      onNotify('ابتدا یک تصویر ریفرنس انتخاب کنید.', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze-reference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: previewDataUrl, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در تحلیل ریفرنس.');
      setAnalysis(data);
      if (Array.isArray(data.tags) && data.tags.length > 0) {
        setTags(data.tags.join(', '));
      }
      onNotify('پالت رنگی و سبک بصری ریفرنس توسط هوش مصنوعی استخراج شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تحلیل تصویر.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFreeExtract = async () => {
    if (!previewDataUrl) {
      onNotify('ابتدا یک تصویر ریفرنس انتخاب کنید.', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      const result = await extractPaletteFromDataUrl(previewDataUrl);
      setAnalysis(result);
      setTags(result.tags.join(', '));
      onNotify('پالت رنگی واقعی تصویر به صورت رایگان و بدون AI استخراج شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در استخراج رنگ‌ها.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedFile || !name.trim()) {
      onNotify('لطفاً نام و تصویر ریفرنس را تکمیل کنید.', 'error');
      return;
    }
    setSaving(true);
    try {
      const uploaded = await onUploadFile(uploadedFile);
      await onCreateReference({
        name: name.trim(),
        category,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        colorPalette: analysis?.colorPalette || ['#0B0D14', '#536DFF', '#35D6C5'],
        designStyle: analysis?.designStyle || 'الهام‌گیری بصری مدرن',
        layoutNotes: analysis?.layoutNotes || '',
        typographyNotes: analysis?.typographyNotes || '',
        imageUrl: uploaded.url,
      });
      setName('');
      setPreviewDataUrl('');
      setUploadedFile(null);
      setAnalysis(null);
      onNotify('طرح ریفرنس در کتابخانه ذخیره شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره ریفرنس.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F7FF]">کتابخانه ریفرنس‌ها</h1>
        <p className="mt-1 text-sm text-[#9299AD]">
          الهام‌گیری از پالت رنگی و چیدمان نمونه‌ها
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl bg-[#141824] border border-white/[0.07] p-5"
      >
        <div className="lg:col-span-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative flex h-64 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-[#0B0D14] text-center hover:border-[#536DFF]/50 transition-colors"
          >
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="پیش‌نمایش ریفرنس"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="space-y-2 p-4 text-[#9299AD]">
                <Upload className="h-7 w-7 mx-auto opacity-70" />
                <p className="text-xs">انتخاب تصویر اسکرین‌شات استوری یا پوستر</p>
              </div>
            )}
          </button>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">نام ریفرنس *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: کمپین ادیتوریال صنعتی"
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9299AD]">دسته‌بندی</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9299AD]">برچسب‌ها (با ویرگول جدا کنید)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF]"
            />
          </div>

          {analysis && (
            <div className="rounded-xl bg-[#0B0D14] border border-[#35D6C5]/30 p-3.5 space-y-2 text-xs">
              <p className="text-[#F5F7FF]">
                <strong className="text-[#35D6C5]">سبک طراحی:</strong> {analysis.designStyle}
              </p>
              <p className="text-[#9299AD]">
                <strong className="text-[#F5F7FF]">چیدمان:</strong> {analysis.layoutNotes}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[#9299AD]">پالت رنگی:</span>
                {analysis.colorPalette.map((hex) => (
                  <span
                    key={hex}
                    className="inline-flex items-center gap-1 font-mono text-xs text-[#F5F7FF]"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={analyzing || !previewDataUrl}
              onClick={() => void handleFreeExtract()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#35D6C5]/15 border border-[#35D6C5]/40 px-4 py-2 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/25 disabled:opacity-50"
            >
              استخراج رایگان پالت (بدون AI)
            </button>
            <button
              type="button"
              disabled={analyzing || !previewDataUrl}
              onClick={() => void handleAnalyze()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8A5CFF]/20 border border-[#8A5CFF]/40 px-4 py-2 text-xs font-medium text-[#D5C3FF] hover:bg-[#8A5CFF]/30 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzing ? 'در حال تحلیل...' : 'تحلیل با AI'}
            </button>
            <button
              type="submit"
              disabled={saving || !uploadedFile}
              className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'در حال ذخیره...' : 'افزودن به کتابخانه'}
            </button>
          </div>
        </div>
      </form>

      {/* Gallery */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {references.map((r) => (
          <article
            key={r.id}
            className="flex flex-col overflow-hidden rounded-2xl bg-[#141824] border border-white/[0.07]"
          >
            <div className="story-aspect w-full overflow-hidden bg-[#0B0D14]">
              <StoryMedia src={r.imageUrl} alt={r.name} className="h-full w-full object-cover" />
            </div>
            <div className="p-3.5 flex flex-1 flex-col justify-between gap-2.5">
              <div>
                <p className="text-xs text-[#9299AD]">
                  {r.category} · {formatJalaliDateTime(r.createdAt)}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-[#F5F7FF]">{r.name}</h3>
                <p className="mt-1 text-xs text-[#9299AD] line-clamp-2">{r.designStyle}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <div className="flex items-center gap-1.5">
                  {r.colorPalette.slice(0, 5).map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="h-4 w-4 rounded-full border border-white/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteReference(r)}
                  className="rounded-lg p-1.5 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
