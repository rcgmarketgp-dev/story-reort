import { StoryItem } from '../types/storyflow';

export type ActivityAction =
  | 'create'
  | 'edit'
  | 'template'
  | 'move'
  | 'duplicate'
  | 'approve'
  | 'comment'
  | 'queue'
  | 'delete'
  | 'export'
  | 'research'
  | 'restore';

export interface ActivityEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: ActivityAction;
  targetType: 'story' | 'folder' | 'web' | 'archive';
  targetId?: string;
  targetTitle: string;
  detail: string;
  timestamp: string;
  previousSnapshot?: Partial<StoryItem>;
}

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
  create: 'ایجاد',
  edit: 'ویرایش',
  template: 'قالب برند',
  move: 'جابه‌جایی',
  duplicate: 'تکثیر',
  approve: 'تأیید',
  comment: 'بازبینی/نظر',
  queue: 'صف انتشار',
  delete: 'حذف',
  export: 'خروجی',
  research: 'جستجو و وب',
  restore: 'بازگردانی',
};

export const ACTIVITY_ACTION_COLORS: Record<ActivityAction, string> = {
  create: 'text-[#53D88B] bg-[#53D88B]/12 border-[#53D88B]/30',
  edit: 'text-[#A8B8FF] bg-[#536DFF]/12 border-[#536DFF]/30',
  template: 'text-[#D5C3FF] bg-[#8A5CFF]/12 border-[#8A5CFF]/30',
  move: 'text-[#38BDF8] bg-[#38BDF8]/12 border-[#38BDF8]/30',
  duplicate: 'text-[#9299AD] bg-white/5 border-white/15',
  approve: 'text-[#35D6C5] bg-[#35D6C5]/12 border-[#35D6C5]/30',
  comment: 'text-[#F5B951] bg-[#F5B951]/12 border-[#F5B951]/30',
  queue: 'text-[#A8B8FF] bg-[#536DFF]/12 border-[#536DFF]/30',
  delete: 'text-[#FF6B7A] bg-[#FF6B7A]/12 border-[#FF6B7A]/30',
  export: 'text-[#35D6C5] bg-[#35D6C5]/12 border-[#35D6C5]/30',
  research: 'text-[#F5B951] bg-[#F5B951]/12 border-[#F5B951]/30',
  restore: 'text-[#53D88B] bg-[#53D88B]/12 border-[#53D88B]/30',
};

const STORAGE_PREFIX = 'storyflow_activity_history_v1_';
const MAX_ENTRIES = 200;

export function loadActivityHistory(ownerUid: string): ActivityEntry[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${ownerUid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ActivityEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveActivityHistory(ownerUid: string, entries: ActivityEntry[]): void {
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${ownerUid}`,
      JSON.stringify(entries.slice(0, MAX_ENTRIES))
    );
  } catch {
    // ignore storage quota errors
  }
}

export function createActivityEntry(
  params: Omit<ActivityEntry, 'id' | 'timestamp'>
): ActivityEntry {
  return {
    ...params,
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
}
