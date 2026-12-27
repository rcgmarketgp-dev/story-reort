import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Palette,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { formatJalaliLong, toPersianDigits } from '../lib/jalali';
import { loadStoryTemplateConfig } from '../lib/storyTemplate';
import { STATUS_LABELS, STATUS_TEXT_COLORS, StoryItem } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface StoryViewerProps {
  stories: StoryItem[];
  initialIndex: number;
  open: boolean;
  onClose: () => void;
  onApprove?: (story: StoryItem) => void;
  onDuplicate?: (story: StoryItem) => void;
  onQueuePublish?: (story: StoryItem) => void;
  onShare?: (story: StoryItem) => void;
  onEditTemplate?: (story: StoryItem) => void;
}

const WATERMARK_POS_CLASSES: Record<string, string> = {
  'top-right': 'top-14 right-4',
  'top-left': 'top-14 left-4',
  'bottom-right': 'bottom-28 right-4',
  'bottom-left': 'bottom-28 left-4',
};

export const StoryViewer: React.FC<StoryViewerProps> = ({
  stories,
  initialIndex,
  open,
  onClose,
  onApprove,
  onDuplicate,
  onQueuePublish,
  onShare,
  onEditTemplate,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setIndex(Math.min(Math.max(initialIndex, 0), Math.max(stories.length - 1, 0)));
    setProgress(0);
  }, [initialIndex, stories.length, open]);

  const current = stories[index];

  const goNext = () => {
    if (index < stories.length - 1) {
      setIndex((i) => i + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (index > 0) {
      setIndex((i) => i - 1);
      setProgress(0);
    }
  };

  useEffect(() => {
    if (!open || paused || !current) return;
    const timer = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          if (index < stories.length - 1) {
            setIndex((i) => i + 1);
            return 0;
          }
          onClose();
          return 100;
        }
        return p + 2;
      });
    }, 120);
    return () => window.clearInterval(timer);
  }, [open, paused, index, stories.length, current, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goNext();
      if (e.key === 'ArrowRight') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open || !current) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080D]/95 backdrop-blur-md p-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن نمایشگر"
          className="absolute top-5 left-5 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-[#F5F7FF] hover:bg-white/20 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Desktop navigation buttons (RTL: right = previous, left = next) */}
        <button
          type="button"
          onClick={goPrev}
          disabled={index === 0}
          aria-label="استوری قبلی"
          className="hidden md:flex ml-6 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-[#F5F7FF] hover:bg-white/20 disabled:opacity-25 transition-colors"
        >
          <ChevronRight className="h-6 w-6" />
        </button>

        <motion.div
          key={current.id}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onMouseDown={() => setPaused(true)}
          onMouseUp={() => setPaused(false)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
            setPaused(true);
          }}
          onTouchEnd={(e) => {
            setPaused(false);
            if (touchStartX.current === null) return;
            const delta = e.changedTouches[0].clientX - touchStartX.current;
            if (delta > 50) goNext();
            if (delta < -50) goPrev();
            touchStartX.current = null;
          }}
          className="relative w-full max-w-[380px] max-h-[86vh] story-aspect overflow-hidden rounded-[26px] border border-white/15 bg-[#141824] shadow-2xl select-none"
        >
          {/* Media layer */}
          <StoryMedia
            src={current.mediaUrl}
            alt={current.title}
            mediaType={current.mediaType}
            accentColor={current.accentColor}
            className="h-full w-full object-cover"
          />

          {/* Contrast scrim */}
          {(() => {
            const tpl = loadStoryTemplateConfig(current);
            const isLightAccent = ['#FFFFFF', '#F5B951', '#35D6C5', '#53D88B'].includes(
              (tpl.accentColor || '#536DFF').toUpperCase()
            );
            return (
              <>
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `linear-gradient(to bottom, rgba(7,9,16,${tpl.scrimOpacity * 0.7}), rgba(7,9,16,${tpl.scrimOpacity * 0.35}) 50%, rgba(7,9,16,${Math.min(tpl.scrimOpacity * 1.15, 0.94)}))`,
                  }}
                />
                {tpl.templateId === 'spec-sheet' && (
                  <div
                    className="pointer-events-none absolute inset-3 rounded-2xl border-2"
                    style={{ borderColor: `${tpl.accentColor}80` }}
                  />
                )}
                {tpl.templateId === 'bold-split' && (
                  <>
                    <div
                      className="pointer-events-none absolute top-0 inset-x-0 h-2"
                      style={{ backgroundColor: tpl.accentColor }}
                    />
                    <div
                      className="pointer-events-none absolute bottom-0 inset-x-0 h-2"
                      style={{ backgroundColor: tpl.accentColor }}
                    />
                  </>
                )}
                {tpl.templateId === 'minimal-center' && (
                  <div className="pointer-events-none absolute inset-4 rounded-xl border border-white/25" />
                )}

                {/* Progress bars */}
                <div className="absolute top-3 right-3 left-3 z-10 flex gap-1.5" dir="ltr">
                  {stories.map((s, idx) => (
                    <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full rounded-full bg-[#F5F7FF] transition-all duration-100"
                        style={{
                          width: idx < index ? '100%' : idx === index ? `${progress}%` : '0%',
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* Header metadata */}
                <div className="absolute top-6 right-4 left-4 z-10 flex items-center justify-between text-xs text-[#F5F7FF]">
                  <div className="flex flex-col">
                    <span className="font-semibold truncate max-w-[200px]">{current.title}</span>
                    <span className="text-xs text-[#E2E6F3]/80 tabular-nums">
                      {formatJalaliLong(current.date)} · {toPersianDigits(index + 1)}/{toPersianDigits(stories.length)}
                    </span>
                  </div>
                  <span className={`text-xs font-medium ${STATUS_TEXT_COLORS[current.status]}`}>
                    {STATUS_LABELS[current.status]}
                  </span>
                </div>

                {/* Brand Watermark overlay */}
                {current.watermarkText && (
                  <div
                    className={`pointer-events-none absolute z-10 text-xs font-mono tracking-wide text-white/75 drop-shadow ${
                      WATERMARK_POS_CLASSES[tpl.watermarkPos || current.watermarkPosition || 'top-left']
                    }`}
                    dir="ltr"
                  >
                    {current.watermarkText}
                  </div>
                )}

                {/* Template-positioned Headline + Caption overlay */}
                {(current.headline || current.caption) && (
                  <div
                    style={{
                      top: `${Math.min(Math.max(tpl.headlinePos.yPct, 20), 74)}%`,
                      transform: 'translateY(-50%)',
                    }}
                    className={`pointer-events-none absolute right-5 left-5 z-10 space-y-2 ${
                      tpl.templateId === 'minimal-center' ? 'text-center' : 'text-right'
                    } ${
                      tpl.templateId === 'spec-sheet'
                        ? 'rounded-2xl bg-[#0B0D14]/70 border border-white/15 backdrop-blur-sm p-3.5'
                        : ''
                    }`}
                  >
                    {current.headline && (
                      <h2
                        className="font-bold leading-snug text-white drop-shadow"
                        style={{ fontSize: `${Math.round(20 * tpl.headlineScale)}px` }}
                      >
                        {current.headline}
                      </h2>
                    )}
                    {current.caption && (
                      <p className="text-xs leading-relaxed text-[#E9ECF7] line-clamp-4">
                        {current.caption}
                      </p>
                    )}
                    {current.hashtags && current.hashtags.length > 0 && (
                      <p className="text-xs text-[#35D6C5]/90 truncate">
                        {current.hashtags.slice(0, 5).join(' ')}
                      </p>
                    )}
                  </div>
                )}

                {/* Template-positioned CTA */}
                {current.ctaText && (
                  <div
                    style={{
                      top: `${Math.min(Math.max(tpl.ctaPos.yPct, 28), 80)}%`,
                      left: `${tpl.ctaPos.xPct}%`,
                      transform: 'translate(-50%, -50%)',
                      backgroundColor: tpl.accentColor || '#536DFF',
                    }}
                    className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-xl px-4 py-1.5 text-xs font-semibold shadow-lg ${
                      isLightAccent ? 'text-[#0B0D14]' : 'text-white'
                    }`}
                  >
                    {current.ctaText}
                  </div>
                )}
              </>
            );
          })()}

          {/* Quick studio actions bar */}
          <div className="absolute right-3 left-3 bottom-3 z-20 flex items-center justify-between gap-1.5 rounded-2xl studio-glass px-2.5 py-2">
            {onApprove && current.status !== 'approved' && current.status !== 'published' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onApprove(current);
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#35D6C5]/20 py-1.5 text-xs font-medium text-[#35D6C5] hover:bg-[#35D6C5]/30 transition-colors"
              >
                <Check className="h-3.5 w-3.5" />
                تأیید
              </button>
            )}
            {onEditTemplate && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                  onEditTemplate(current);
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[#F5F7FF] hover:bg-white/20 transition-colors"
                title="ویرایش قالب برند"
              >
                <Palette className="h-3.5 w-3.5" />
                قالب
              </button>
            )}
            {onQueuePublish && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQueuePublish(current);
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#536DFF]/25 py-1.5 text-xs font-medium text-[#A8B8FF] hover:bg-[#536DFF]/40 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                صف
              </button>
            )}
            {onShare && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onShare(current);
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[#F5F7FF] hover:bg-white/20 transition-colors"
                title="اشتراک"
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>
            )}
            {onDuplicate && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(current);
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[#F5F7FF] hover:bg-white/20 transition-colors"
                title="کپی"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>

        <button
          type="button"
          onClick={goNext}
          disabled={index === stories.length - 1}
          aria-label="استوری بعدی"
          className="hidden md:flex mr-6 h-12 w-12 items-center justify-center rounded-full bg-white/10 text-[#F5F7FF] hover:bg-white/20 disabled:opacity-25 transition-colors"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      </div>
    </AnimatePresence>
  );
};
