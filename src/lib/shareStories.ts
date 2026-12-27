import { formatJalaliLong, toPersianDigits } from './jalali';
import { StoryItem } from '../types/storyflow';

export function formatStoryShareText(story: StoryItem, index?: number): string {
  const parts: string[] = [];
  const prefix = typeof index === 'number' ? `${toPersianDigits(index + 1)}. ` : '';
  parts.push(`${prefix}${story.title} (${formatJalaliLong(story.date)})`);
  if (story.headline) parts.push(`تیتر: ${story.headline}`);
  if (story.caption) parts.push(story.caption);
  if (story.ctaText) parts.push(`دعوت به اقدام: ${story.ctaText}`);
  if (story.hashtags && story.hashtags.length > 0) {
    parts.push(story.hashtags.join(' '));
  }
  if (story.mediaUrl) {
    const absUrl = story.mediaUrl.startsWith('http')
      ? story.mediaUrl
      : `${window.location.origin}${story.mediaUrl}`;
    parts.push(`لینک رسانه: ${absUrl}`);
  }
  return parts.join('\n');
}

export function formatStoriesBatchText(stories: StoryItem[]): string {
  if (stories.length === 1) return formatStoryShareText(stories[0]);
  const header = `مجموعه ${toPersianDigits(stories.length)} استوری StoryFlow:\n`;
  return header + '\n' + stories.map((s, i) => formatStoryShareText(s, i)).join('\n\n────────\n\n');
}

async function fetchStoryAsFile(story: StoryItem): Promise<File | null> {
  if (!story.mediaUrl) return null;
  try {
    const res = await fetch(story.mediaUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    const ext = blob.type.includes('video')
      ? 'mp4'
      : blob.type.includes('png')
        ? 'png'
        : blob.type.includes('webp')
          ? 'webp'
          : 'jpg';
    const safeName = story.title.replace(/[^\u0600-\u06FFa-zA-Z0-9_\-]/g, '_').slice(0, 40) || 'story';
    return new File([blob], `${safeName}.${ext}`, { type: blob.type || 'image/jpeg' });
  } catch {
    return null;
  }
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Shares one or multiple stories via native Web Share API (including media files when supported),
 * falling back cleanly to copying the formatted Persian share bundle to the clipboard.
 */
export async function shareStories(
  stories: StoryItem[],
  onNotify: (msg: string, tone?: 'success' | 'error') => void
): Promise<void> {
  if (stories.length === 0) {
    onNotify('ابتدا حداقل یک استوری انتخاب کنید.', 'error');
    return;
  }

  const text = formatStoriesBatchText(stories);
  const title =
    stories.length === 1
      ? stories[0].title
      : `${toPersianDigits(stories.length)} استوری StoryFlow`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const canShareFn = typeof navigator.canShare === 'function';
      if (canShareFn && stories.length <= 10) {
        const maybeFiles = await Promise.all(stories.map(fetchStoryAsFile));
        const files = maybeFiles.filter((f): f is File => f !== null);
        if (files.length > 0 && navigator.canShare({ files })) {
          await navigator.share({ title, text, files });
          onNotify(
            stories.length === 1
              ? 'استوری با موفقیت به اشتراک گذاشته شد.'
              : `${toPersianDigits(stories.length)} استوری به اشتراک گذاشته شد.`,
            'success'
          );
          return;
        }
      }
      await navigator.share({ title, text });
      onNotify(
        stories.length === 1
          ? 'استوری به اشتراک گذاشته شد.'
          : `${toPersianDigits(stories.length)} استوری به اشتراک گذاشته شد.`,
        'success'
      );
      return;
    } catch (err) {
      // User canceled share sheet — stay quiet
      if (err instanceof Error && err.name === 'AbortError') return;
    }
  }

  const copied = await copyTextSafe(text);
  if (copied) {
    onNotify(
      stories.length === 1
        ? 'متن و لینک استوری کپی شد — آماده اشتراک‌گذاری.'
        : `متن و لینک ${toPersianDigits(stories.length)} استوری کپی شد — آماده اشتراک‌گذاری.`,
      'success'
    );
  } else {
    onNotify('اشتراک‌گذاری مستقیم در این مرورگر پشتیبانی نمی‌شود.', 'error');
  }
}

/**
 * Triggers direct download of the media files for one or multiple stories.
 */
export function downloadStoryFiles(
  stories: StoryItem[],
  onNotify: (msg: string, tone?: 'success' | 'error') => void
): void {
  const withMedia = stories.filter((s) => Boolean(s.mediaUrl));
  if (withMedia.length === 0) {
    onNotify('فایل رسانه‌ای برای دانلود وجود ندارد.', 'error');
    return;
  }
  withMedia.forEach((story, idx) => {
    window.setTimeout(() => {
      const a = document.createElement('a');
      a.href = story.mediaUrl || '';
      const ext = story.mediaType === 'video' ? 'mp4' : 'jpg';
      a.download = `${story.title.slice(0, 40) || `story-${idx + 1}`}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, idx * 200);
  });
  onNotify(
    withMedia.length === 1
      ? 'دانلود فایل استوری آغاز شد.'
      : `دانلود ${toPersianDigits(withMedia.length)} فایل آغاز شد.`,
    'success'
  );
}
