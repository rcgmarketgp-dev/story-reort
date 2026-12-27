export type TeamRole = 'admin' | 'reviewer' | 'creator' | 'viewer';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  title?: string;
  addedAt: string;
}

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  admin: 'مدیر (Admin)',
  reviewer: 'بازبین (Reviewer)',
  creator: 'تولیدکننده (Creator)',
  viewer: 'مشاهده‌گر (Viewer)',
};

export const TEAM_ROLE_DESC: Record<TeamRole, string> = {
  admin: 'دسترسی کامل به ویرایش، تأیید، انتشار و مدیریت نقش‌ها',
  reviewer: 'بازبینی استوری، ثبت نظر روی تصویر و تأیید یا رد محتوا',
  creator: 'آپلود، ویرایش، تکثیر و ارسال استوری برای بررسی',
  viewer: 'مشاهده پیش‌نمایش و نظرات بدون امکان تغییر یا انتشار',
};

export const TEAM_ROLE_COLORS: Record<TeamRole, string> = {
  admin: 'text-[#35D6C5] bg-[#35D6C5]/15 border-[#35D6C5]/35',
  reviewer: 'text-[#F5B951] bg-[#F5B951]/15 border-[#F5B951]/35',
  creator: 'text-[#A8B8FF] bg-[#536DFF]/15 border-[#536DFF]/35',
  viewer: 'text-[#9299AD] bg-white/5 border-white/15',
};

export interface RolePermissions {
  canCreateOrEdit: boolean;
  canDelete: boolean;
  canSubmitForReview: boolean;
  canApproveOrReject: boolean;
  canComment: boolean;
  canPublish: boolean;
  canManageTeam: boolean;
  canExport: boolean;
}

export const ROLE_PERMISSIONS: Record<TeamRole, RolePermissions> = {
  admin: {
    canCreateOrEdit: true,
    canDelete: true,
    canSubmitForReview: true,
    canApproveOrReject: true,
    canComment: true,
    canPublish: true,
    canManageTeam: true,
    canExport: true,
  },
  reviewer: {
    canCreateOrEdit: false,
    canDelete: false,
    canSubmitForReview: false,
    canApproveOrReject: true,
    canComment: true,
    canPublish: false,
    canManageTeam: false,
    canExport: true,
  },
  creator: {
    canCreateOrEdit: true,
    canDelete: true,
    canSubmitForReview: true,
    canApproveOrReject: false,
    canComment: true,
    canPublish: false,
    canManageTeam: false,
    canExport: true,
  },
  viewer: {
    canCreateOrEdit: false,
    canDelete: false,
    canSubmitForReview: false,
    canApproveOrReject: false,
    canComment: false,
    canPublish: false,
    canManageTeam: false,
    canExport: true,
  },
};

const MEMBERS_STORAGE_KEY = 'storyflow_team_members_v1';
const ACTIVE_ROLE_STORAGE_KEY = 'storyflow_active_role_v1';

export function loadTeamMembers(owner: { uid: string; name: string; email: string }): TeamMember[] {
  const ownerEntry: TeamMember = {
    id: owner.uid,
    name: owner.name || owner.email.split('@')[0] || 'مدیر تیم',
    email: owner.email,
    role: 'admin',
    title: 'مالک فضای کار',
    addedAt: new Date().toISOString(),
  };

  try {
    const raw = window.localStorage.getItem(`${MEMBERS_STORAGE_KEY}_${owner.uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as TeamMember[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasOwner = parsed.some((m) => m.id === owner.uid);
        return hasOwner ? parsed : [ownerEntry, ...parsed];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [ownerEntry];
}

export function saveTeamMembers(ownerUid: string, members: TeamMember[]): void {
  try {
    window.localStorage.setItem(`${MEMBERS_STORAGE_KEY}_${ownerUid}`, JSON.stringify(members));
  } catch {
    // ignore storage errors
  }
}

export function loadActiveRole(ownerUid: string): TeamRole {
  try {
    const val = window.localStorage.getItem(`${ACTIVE_ROLE_STORAGE_KEY}_${ownerUid}`);
    if (val === 'admin' || val === 'reviewer' || val === 'creator' || val === 'viewer') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'admin';
}

export function saveActiveRole(ownerUid: string, role: TeamRole): void {
  try {
    window.localStorage.setItem(`${ACTIVE_ROLE_STORAGE_KEY}_${ownerUid}`, role);
  } catch {
    // ignore
  }
}
