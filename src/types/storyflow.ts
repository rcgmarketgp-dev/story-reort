export type FolderType = 'weekly' | 'biweekly' | 'monthly' | 'custom';

export type StoryStatus =
  | 'draft'
  | 'pending_approval'
  | 'needs_revision'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'failed';

export type ReviewDecision = 'comment' | 'needs_revision' | 'approved';

export interface StoryReviewItem {
  id: string;
  storyId: string;
  storyOwnerId: string;
  authorUid: string;
  authorName: string;
  decision: ReviewDecision;
  comment: string;
  createdAt?: string;
}

export type StorySource = 'manual' | 'ai';

export type WatermarkPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export type TonePreset =
  | 'formal_industrial'
  | 'bold_promotional'
  | 'consultative_expert'
  | 'minimal_luxury'
  | 'friendly_modern'
  | 'custom';

export type NavModule =
  | 'dashboard'
  | 'folders'
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'calendar'
  | 'gallery'
  | 'ai-studio'
  | 'ab-testing'
  | 'references'
  | 'queue'
  | 'instagram'
  | 'tasks'
  | 'reports'
  | 'team'
  | 'history'
  | 'media'
  | 'settings';

export interface ContentFolder {
  id: string;
  ownerId: string;
  title: string;
  type: FolderType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  archived: boolean;
  order: number;
  description?: string;
  coverThumbnails: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface StoryItem {
  id: string;
  ownerId: string;
  folderId: string;
  date: string; // YYYY-MM-DD
  title: string;
  headline?: string;
  caption?: string;
  ctaText?: string;
  hashtags?: string[];
  mediaUrl?: string;
  mediaType: 'image' | 'video';
  category?: string;
  tags?: string[];
  status: StoryStatus;
  source: StorySource;
  order: number;
  notes?: string;
  scheduledAt?: string;
  watermarkText?: string;
  watermarkPosition?: WatermarkPosition;
  accentColor?: string;
  brandVoiceId?: string;
  aiModel?: string;
  unverifiedNotes?: string;
  lastReviewNote?: string;
  lastReviewerName?: string;
  igMediaId?: string;
  igError?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReferenceDesign {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  tags: string[];
  colorPalette: string[];
  designStyle: string;
  layoutNotes?: string;
  typographyNotes?: string;
  imageUrl: string;
  createdAt?: string;
}

export interface BrandVoiceProfile {
  id: string;
  ownerId: string;
  name: string;
  tonePreset: TonePreset;
  customInstructions: string;
  defaultHashtags: string[];
  watermarkText: string;
  watermarkPosition: WatermarkPosition;
  watermarkOpacity: number;
  bannedPhrases: string[];
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface InstagramInsightsMetrics {
  impressions?: number | null;
  reach?: number | null;
  replies?: number | null;
  taps_forward?: number | null;
  taps_back?: number | null;
  exits?: number | null;
  available: boolean;
  reason?: string;
}

export interface AbTestItem {
  id: string;
  ownerId: string;
  title: string;
  date: string;
  folderId: string;
  storyAId: string;
  storyBId: string;
  windowStart: string;
  windowEnd: string;
  primaryMetric: 'replies' | 'taps_back' | 'reach' | 'taps_forward';
  status: 'draft' | 'running' | 'completed';
  winnerStoryId?: string;
  lastSyncedAt?: string;
  insightsStatus?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublishJob {
  id: string;
  ownerId: string;
  storyId: string;
  storyTitle: string;
  scheduledAt?: string;
  status: 'queued' | 'publishing' | 'published' | 'failed';
  attempts: number;
  igMediaId?: string;
  errorMessage?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkspaceSetting {
  ownerId: string;
  brandName: string;
  instagramHandle: string;
  dailyStoryTarget: number;
  defaultFolderType: FolderType;
  demoInitialized: boolean;
  updatedAt?: string;
}

export interface IntegrationHealth {
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  instagramConfigured: boolean;
  activeAiProvider: string;
  freeModeAvailable?: boolean;
  localFallbackEnabled?: boolean;
  defaultModel?: string;
}

export interface ResearchResult {
  summary: string;
  verifiedSpecs: string[];
  sellingPoints: string[];
  unverifiedNotes: string[];
  sources: Array<{ url: string; title?: string }>;
  provider: string;
}

export type CopywritingAngle = 'emotional' | 'direct_response' | 'technical';

export interface CopywritingVariation {
  angle: CopywritingAngle;
  label: string;
  headline: string;
  caption: string;
  ctaText: string;
  bannedViolations?: string[];
}

export interface GeneratedStoryVariation {
  title: string;
  headline: string;
  caption: string;
  ctaText: string;
  hashtags: string[];
  visualDirection: string;
  accentColor: string;
  layoutStyle: 'editorial' | 'bold-split' | 'spec-sheet' | 'minimal-center';
  bannedViolations: string[];
  unverifiedClaims: string[];
  copyVariations: CopywritingVariation[];
}

export const COPYWRITING_ANGLE_LABELS: Record<CopywritingAngle, string> = {
  emotional: 'احساسی و الهام‌بخش',
  direct_response: 'اقدام‌محور (پاسخ مستقیم)',
  technical: 'فنی و تخصصی',
};

export const STATUS_LABELS: Record<StoryStatus, string> = {
  draft: 'پیش‌نویس',
  pending_approval: 'در انتظار تأیید',
  needs_revision: 'نیاز به بازبینی',
  approved: 'تأیید شده برای انتشار',
  scheduled: 'زمان‌بندی شده',
  published: 'منتشر شده',
  failed: 'ناموفق',
};

export const STATUS_TEXT_COLORS: Record<StoryStatus, string> = {
  draft: 'text-[#9299AD]',
  pending_approval: 'text-[#F5B951]',
  needs_revision: 'text-[#FF8A4C]',
  approved: 'text-[#35D6C5]',
  scheduled: 'text-[#8A5CFF]',
  published: 'text-[#53D88B]',
  failed: 'text-[#FF6B7A]',
};

export const REVIEW_DECISION_LABELS: Record<ReviewDecision, string> = {
  comment: 'یادداشت بازبین',
  needs_revision: 'نیاز به بازبینی',
  approved: 'تأیید شده برای انتشار',
};

export const FOLDER_TYPE_LABELS: Record<FolderType, string> = {
  weekly: 'هفتگی (۷ روز)',
  biweekly: 'دوهفته‌ای (۱۴ روز)',
  monthly: 'ماهانه (تقویم شمسی)',
  custom: 'بازه دلخواه',
};

export const TONE_PRESET_LABELS: Record<TonePreset, string> = {
  formal_industrial: 'رسمی و صنعتی',
  bold_promotional: 'تبلیغاتی و کوبنده',
  consultative_expert: 'مشاوره‌ای و تخصصی',
  minimal_luxury: 'مینیمال و لوکس',
  friendly_modern: 'صمیمی و مدرن',
  custom: 'سفارشی',
};

export const WATERMARK_POSITION_LABELS: Record<WatermarkPosition, string> = {
  'top-right': 'بالا راست',
  'top-left': 'بالا چپ',
  'bottom-right': 'پایین راست',
  'bottom-left': 'پایین چپ',
};

export const DEMO_IMAGES = {
  excavator: '/src/assets/images/story_excavator_promo_1798340799191.jpg',
  cnc: '/src/assets/images/story_cnc_machinery_1798340799402.jpg',
  forklift: '/src/assets/images/story_forklift_logistics_1798340799809.jpg',
  generator: '/src/assets/images/story_generator_unit_1798340801398.jpg',
  referencePoster: '/src/assets/images/ref_luxury_dark_poster_1798340801707.jpg',
  compressor: '/src/assets/images/story_compressor_studio_1798340804322.jpg',
} as const;
