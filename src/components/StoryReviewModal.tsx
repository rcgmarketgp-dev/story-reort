import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  X,
} from 'lucide-react';
import { listStoryReviews, submitStoryReview } from '../lib/firestoreService';
import { formatJalaliDateTime, formatJalaliLong } from '../lib/jalali';
import {
  REVIEW_DECISION_LABELS,
  ReviewDecision,
  STATUS_LABELS,
  STATUS_TEXT_COLORS,
  StoryItem,
  StoryReviewItem,
} from '../types/storyflow';
import { StoryMedia } from './StoryMedia';

interface StoryReviewModalProps {
  story: StoryItem | null;
  currentUserUid: string;
  currentUserName: string;
  onClose: () => void;
  onStoryUpdated: (storyId: string, patch: Partial<StoryItem>) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const StoryReviewModal: React.FC<StoryReviewModalProps> = ({
  story,
  currentUserUid,
  currentUserName,
  onClose,
  onStoryUpdated,
  onNotify,
}) => {
  const [reviews, setReviews] = useState<StoryReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [reviewerName, setReviewerName] = useState(currentUserName);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState<ReviewDecision | null>(null);

  useEffect(() => {
    setReviewerName(currentUserName || 'بازبین تیم');
  }, [currentUserName]);

  useEffect(() => {
    if (!story) return;
    let active = true;
    setLoading(true);
    setComment('');
    void listStoryReviews(story.id, story.ownerId)
      .then((items) => {
        if (active) setReviews(items);
      })
      .catch((err) => {
        if (active) onNotify(err instanceof Error ? err.message : 'خطا در بارگذاری بازخوردها.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [story, onNotify]);

  if (!story) return null;

  const handleSubmit = async (decision: ReviewDecision) => {
    const defaultNotes: Record<ReviewDecision, string> = {
      comment: '',
      needs_revision: 'نیازمند اصلاح و بازبینی مجدد قبل از انتشار.',
      approved: 'بررسی شد و آماده انتشار است.',
    };
    const finalComment = comment.trim() || defaultNotes[decision];
    if (!finalComment) {
      onNotify('لطفاً متن بازخورد را وارد کنید.', 'error');
      return;
    }

    setSubmitting(decision);
    try {
      const saved = await submitStoryReview({
        storyId: story.id,
        storyOwnerId: story.ownerId,
        authorUid: currentUserUid,
        authorName: reviewerName.trim() || 'بازبین تیم',
        decision,
        comment: finalComment,
      });
      setReviews((prev) => [...prev, saved]);
      setComment('');
      const patch: Partial<StoryItem> = {
        lastReviewNote: finalComment.slice(0, 600),
        lastReviewerName: saved.authorName,
      };
      if (decision === 'needs_revision') patch.status = 'needs_revision';
      if (decision === 'approved') patch.status = 'approved';
      onStoryUpdated(story.id, patch);

      onNotify(
        decision === 'approved'
          ? 'استوری به عنوان «تأیید شده برای انتشار» ثبت شد.'
          : decision === 'needs_revision'
            ? 'استوری با وضعیت «نیاز به بازبینی» علامت‌گذاری شد.'
            : 'یادداشت بازبین ثبت شد.',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت نظر.', 'error');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-[#141824] border border-white/10 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#F5F7FF]">گردش کار بازبینی و تأیید استوری</h2>
            <p className="mt-0.5 text-xs text-[#9299AD] tabular-nums">
              {story.title} · {formatJalaliLong(story.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Preview Column */}
          <div className="md:col-span-4 space-y-3">
            <div className="story-aspect w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0B0D14]">
              <StoryMedia
                src={story.mediaUrl}
                alt={story.title}
                mediaType={story.mediaType}
                accentColor={story.accentColor}
              />
            </div>
            <div className="text-xs space-y-1">
              <p className="text-[#9299AD]">
                وضعیت فعلی:{' '}
                <strong className={STATUS_TEXT_COLORS[story.status]}>
                  {STATUS_LABELS[story.status]}
                </strong>
              </p>
              {story.headline && (
                <p className="text-[#F5F7FF] font-medium leading-snug">{story.headline}</p>
              )}
              {story.caption && (
                <p className="text-[#9299AD] leading-relaxed line-clamp-4">{story.caption}</p>
              )}
            </div>
          </div>

          {/* Feedback Thread & Decision Controls */}
          <div className="md:col-span-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[#9299AD]">تاریخچه بازخوردها و تصمیم‌ها</h3>
              <div className="max-h-60 overflow-y-auto space-y-2.5 pl-1">
                {loading ? (
                  <p className="py-6 text-center text-xs text-[#9299AD]">در حال بارگذاری بازخوردها...</p>
                ) : reviews.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#9299AD] rounded-xl border border-dashed border-white/10">
                    هنوز بازخوردی ثبت نشده است. اولین نظر یا تصمیم تأیید را ثبت کنید.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl bg-[#0B0D14] border border-white/[0.06] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F5F7FF]">{rev.authorName}</span>
                        <span className="text-[#9299AD] tabular-nums">
                          {formatJalaliDateTime(rev.createdAt)}
                        </span>
                      </div>
                      <span
                        className={`block text-xs font-medium ${
                          rev.decision === 'approved'
                            ? 'text-[#35D6C5]'
                            : rev.decision === 'needs_revision'
                              ? 'text-[#FF8A4C]'
                              : 'text-[#A8B8FF]'
                        }`}
                      >
                        {REVIEW_DECISION_LABELS[rev.decision]}
                      </span>
                      <p className="text-xs leading-relaxed text-[#E2E6F3]">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* New Review Composer */}
            <div className="space-y-3 border-t border-white/[0.06] pt-4">
              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">نام بازبین / سمت</label>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="مثلاً: مدیر بازاریابی / طراح گرافیک"
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-[#9299AD]">متن بازخورد یا یادداشت اصلاحی</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="نکات اصلاحی تیتر، رنگ، کپشن یا تأیید نهایی برای انتشار..."
                  className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] focus:border-[#536DFF] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleSubmit('approved')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#35D6C5]/20 border border-[#35D6C5]/40 px-4 py-2.5 text-xs font-semibold text-[#35D6C5] hover:bg-[#35D6C5]/30 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting === 'approved' ? 'در حال ثبت...' : 'تأیید برای انتشار'}
                </button>
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleSubmit('needs_revision')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF8A4C]/15 border border-[#FF8A4C]/40 px-4 py-2.5 text-xs font-semibold text-[#FF8A4C] hover:bg-[#FF8A4C]/25 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <AlertCircle className="h-4 w-4" />
                  {submitting === 'needs_revision' ? 'در حال ثبت...' : 'نیاز به بازبینی'}
                </button>
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void handleSubmit('comment')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B2130] border border-white/10 px-4 py-2.5 text-xs font-medium text-[#F5F7FF] hover:bg-white/10 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  ثبت نظر
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
