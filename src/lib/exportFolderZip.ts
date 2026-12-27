import JSZip from 'jszip';
import { formatJalali, formatJalaliLong, getPersianWeekday, toPersianDigits } from './jalali';
import { ContentFolder, STATUS_LABELS, StoryItem } from '../types/storyflow';

function sanitizeSegment(input: string, fallback: string): string {
  const cleaned = input
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return cleaned || fallback;
}

function guessExtension(url: string, contentType: string | null, mediaType: 'image' | 'video'): string {
  if (contentType) {
    if (contentType.includes('png')) return 'png';
    if (contentType.includes('webp')) return 'webp';
    if (contentType.includes('jpeg') || contentType.includes('jpg')) return 'jpg';
    if (contentType.includes('mp4')) return 'mp4';
    if (contentType.includes('webm')) return 'webm';
  }
  const cleanUrl = url.split('?')[0].split('#')[0];
  const extMatch = cleanUrl.match(/\.([a-zA-Z0-9]{2,5})$/);
  if (extMatch) return extMatch[1].toLowerCase();
  return mediaType === 'video' ? 'mp4' : 'jpg';
}

export interface FolderZipProgress {
  done: number;
  total: number;
  currentLabel: string;
}

export async function exportFolderAsZip(
  folder: ContentFolder,
  stories: StoryItem[],
  onProgress?: (progress: FolderZipProgress) => void
): Promise<{ fileCount: number; dayCount: number; zipFilename: string }> {
  const zip = new JSZip();
  const folderStories = stories
    .filter((s) => s.folderId === folder.id)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.order ?? 0) - (b.order ?? 0));

  const rootName = sanitizeSegment(folder.title, 'StoryFlow_Folder');
  const root = zip.folder(rootName);
  if (!root) {
    throw new Error('ایجاد ساختار ZIP ناموفق بود.');
  }

  // Group stories by ISO date, then map each date to a structured Jalali subfolder
  const byDate = new Map<string, StoryItem[]>();
  for (const s of folderStories) {
    const list = byDate.get(s.date) || [];
    list.push(s);
    byDate.set(s.date, list);
  }

  const sortedDates = Array.from(byDate.keys()).sort();
  let downloadedFiles = 0;
  let processed = 0;
  const total = Math.max(folderStories.length, 1);

  const summaryLines: string[] = [
    `پوشه: ${folder.title}`,
    `تعداد روزها: ${sortedDates.length}`,
    `تعداد کل استوری‌ها: ${folderStories.length}`,
    `تاریخ ایجاد آرشیو: ${new Date().toISOString()}`,
    '',
    'فهرست روزهای شمسی:',
  ];

  for (const date of sortedDates) {
    const dayStories = byDate.get(date) || [];
    const jalaliShort = formatJalali(date).replace(/\//g, '-');
    const weekday = sanitizeSegment(getPersianWeekday(date), 'day');
    const subName = `${jalaliShort}_${weekday}`;
    const subFolder = root.folder(subName);
    if (!subFolder) continue;

    summaryLines.push(`- ${subName} (${dayStories.length} استوری) — ${formatJalaliLong(date)}`);

    const captionsBlocks: string[] = [
      `روز: ${formatJalaliLong(date)} (${getPersianWeekday(date)})`,
      `تاریخ میلادی: ${date}`,
      `تعداد استوری: ${dayStories.length}`,
      '='.repeat(40),
      '',
    ];

    const manifestItems: Array<Record<string, unknown>> = [];

    for (let i = 0; i < dayStories.length; i++) {
      const story = dayStories[i];
      const seq = String(i + 1).padStart(2, '0');
      const baseTitle = sanitizeSegment(story.title, `story_${seq}`);

      onProgress?.({
        done: processed,
        total,
        currentLabel: `${formatJalali(date)} · ${story.title}`,
      });

      let savedFilename: string | null = null;
      if (story.mediaUrl) {
        try {
          const resp = await fetch(story.mediaUrl);
          if (resp.ok) {
            const blob = await resp.blob();
            const ext = guessExtension(story.mediaUrl, resp.headers.get('content-type'), story.mediaType);
            savedFilename = `${seq}_${baseTitle}.${ext}`;
            subFolder.file(savedFilename, blob);
            downloadedFiles += 1;
          }
        } catch {
          // Record missing external media cleanly without aborting the batch archive
          savedFilename = null;
        }
      }

      captionsBlocks.push(
        `[${seq}] ${story.title}`,
        `وضعیت: ${STATUS_LABELS[story.status]}`,
        story.scheduledAt ? `ساعت پیشنهادی: ${story.scheduledAt}` : '',
        story.headline ? `تیتر: ${story.headline}` : '',
        story.caption ? `کپشن: ${story.caption}` : '',
        story.ctaText ? `دکمه اقدام (CTA): ${story.ctaText}` : '',
        story.hashtags && story.hashtags.length > 0 ? `هشتگ‌ها: ${story.hashtags.join(' ')}` : '',
        story.watermarkText ? `واترمارک: ${story.watermarkText}` : '',
        savedFilename ? `فایل رسانه: ${savedFilename}` : 'فایل رسانه: (بدون فایل یا غیرقابل دانلود)',
        story.notes ? `یادداشت داخلی: ${story.notes}` : '',
        story.lastReviewNote ? `آخرین نظر بازبین (${story.lastReviewerName || 'بازبین'}): ${story.lastReviewNote}` : '',
        '-'.repeat(30),
        ''
      );

      manifestItems.push({
        order: i + 1,
        id: story.id,
        title: story.title,
        status: story.status,
        statusLabel: STATUS_LABELS[story.status],
        date,
        jalaliDate: formatJalali(date),
        scheduledAt: story.scheduledAt || '',
        headline: story.headline || '',
        caption: story.caption || '',
        ctaText: story.ctaText || '',
        hashtags: story.hashtags || [],
        watermarkText: story.watermarkText || '',
        accentColor: story.accentColor || '#536DFF',
        mediaType: story.mediaType,
        mediaFile: savedFilename,
      });

      processed += 1;
    }

    subFolder.file(
      'captions.txt',
      captionsBlocks.filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '').join('\n')
    );
    subFolder.file('day-manifest.json', JSON.stringify(manifestItems, null, 2));
  }

  if (sortedDates.length === 0) {
    root.file('README.txt', `پوشه «${folder.title}» هنوز استوری ندارد.\n`);
  } else {
    root.file('SUMMARY.txt', summaryLines.join('\n'));
  }

  onProgress?.({
    done: total,
    total,
    currentLabel: `در حال فشرده‌سازی ${toPersianDigits(folderStories.length)} استوری...`,
  });

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const zipFilename = `${rootName}_${formatJalali(folder.startDate).replace(/\//g, '-')}.zip`;
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);

  return {
    fileCount: downloadedFiles,
    dayCount: sortedDates.length,
    zipFilename,
  };
}
