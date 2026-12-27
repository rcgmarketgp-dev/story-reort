import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatJalali, toPersianDigits } from '../lib/jalali';
import {
  ROLE_PERMISSIONS,
  TEAM_ROLE_COLORS,
  TEAM_ROLE_DESC,
  TEAM_ROLE_LABELS,
  TeamMember,
  TeamRole,
} from '../lib/teamRbac';
import { StoryItem, StoryStatus } from '../types/storyflow';
import { StoryMedia } from './StoryMedia';
import { StoryReviewModal } from './StoryReviewModal';

interface TeamCollaborationViewProps {
  ownerUid: string;
  currentUserName: string;
  activeRole: TeamRole;
  members: TeamMember[];
  stories: StoryItem[];
  onChangeActiveRole: (role: TeamRole) => void;
  onAddMember: (member: Omit<TeamMember, 'id' | 'addedAt'>) => void;
  onUpdateMemberRole: (memberId: string, role: TeamRole) => void;
  onRemoveMember: (memberId: string) => void;
  onUpdateStory: (storyId: string, patch: Partial<StoryItem>) => Promise<void>;
  onStoryLocalPatch: (storyId: string, patch: Partial<StoryItem>) => void;
  onViewStories: (stories: StoryItem[], index: number) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const WORKFLOW_COLUMNS: Array<{
  id: StoryStatus;
  label: string;
  en: string;
  accent: string;
}> = [
  { id: 'draft', label: 'پیش‌نویس', en: 'Draft', accent: 'border-[#9299AD]/40' },
  { id: 'pending_approval', label: 'در انتظار تأیید', en: 'Pending Review', accent: 'border-[#F5B951]/45' },
  { id: 'approved', label: 'تأیید شده', en: 'Approved', accent: 'border-[#35D6C5]/45' },
  { id: 'published', label: 'منتشر شده', en: 'Published', accent: 'border-[#53D88B]/45' },
];

export const TeamCollaborationView: React.FC<TeamCollaborationViewProps> = ({
  ownerUid,
  currentUserName,
  activeRole,
  members,
  stories,
  onChangeActiveRole,
  onAddMember,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdateStory,
  onStoryLocalPatch,
  onViewStories,
  onNotify,
}) => {
  const perms = ROLE_PERMISSIONS[activeRole];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<TeamRole>('reviewer');
  const [reviewingStory, setReviewingStory] = useState<StoryItem | null>(null);

  const grouped = useMemo(() => {
    const map: Record<string, StoryItem[]> = {
      draft: [],
      pending_approval: [],
      approved: [],
      published: [],
    };
    for (const s of stories) {
      if (s.status === 'needs_revision' || s.status === 'pending_approval') {
        map.pending_approval.push(s);
      } else if (s.status === 'scheduled' || s.status === 'approved') {
        map.approved.push(s);
      } else if (s.status === 'published') {
        map.published.push(s);
      } else {
        map.draft.push(s);
      }
    }
    return map;
  }, [stories]);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageTeam) {
      onNotify('فقط مدیر (Admin) مجاز به افزودن عضو جدید است.', 'error');
      return;
    }
    if (!name.trim() || !email.trim()) return;
    onAddMember({
      name: name.trim(),
      email: email.trim(),
      role,
      title: title.trim() || undefined,
    });
    setName('');
    setEmail('');
    setTitle('');
    onNotify(`عضو «${name.trim()}» به تیم اضافه شد.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">همکاری تیمی و دسترسی‌ها</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            مدیریت نقش‌های RBAC، بازبینی استوری و گردش کار تأیید
          </p>
        </div>

        {/* Active Role Switcher */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#141824] border border-white/[0.08] p-2">
          <span className="inline-flex items-center gap-1.5 px-2 text-xs text-[#9299AD]">
            <Shield className="h-3.5 w-3.5 text-[#35D6C5]" />
            نقش فعال:
          </span>
          {(Object.keys(TEAM_ROLE_LABELS) as TeamRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                onChangeActiveRole(r);
                onNotify(`نقش فعال به «${TEAM_ROLE_LABELS[r]}» تغییر کرد.`, 'success');
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeRole === r
                  ? 'bg-[#536DFF] text-white'
                  : 'text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]'
              }`}
            >
              {TEAM_ROLE_LABELS[r].split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Approval Status Workflow Pipeline */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#F5F7FF] inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#35D6C5]" />
            برد گردش کار تأیید استوری‌ها
          </h2>
          <span className="text-xs text-[#9299AD]">
            {TEAM_ROLE_DESC[activeRole]}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {WORKFLOW_COLUMNS.map((col) => {
            const items = grouped[col.id] || [];
            return (
              <div
                key={col.id}
                className={`flex flex-col rounded-2xl bg-[#141824] border ${col.accent} p-4 space-y-3 min-h-[260px]`}
              >
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                  <div>
                    <p className="text-sm font-bold text-[#F5F7FF]">{col.label}</p>
                    <p dir="ltr" className="text-xs text-[#9299AD] text-right">
                      {col.en}
                    </p>
                  </div>
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-[#F5F7FF] tabular-nums">
                    {toPersianDigits(items.length)}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[380px]">
                  {items.length === 0 ? (
                    <p className="text-xs text-[#9299AD] text-center py-6">
                      موردی در این مرحله نیست
                    </p>
                  ) : (
                    items.map((story, idx) => (
                      <div
                        key={story.id}
                        className="flex flex-col gap-2 rounded-xl bg-[#0B0D14] border border-white/[0.07] p-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onViewStories(items, idx)}
                            className="h-14 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10"
                          >
                            <StoryMedia
                              src={story.mediaUrl}
                              alt={story.title}
                              mediaType={story.mediaType}
                              accentColor={story.accentColor}
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#F5F7FF] truncate">
                              {story.title}
                            </p>
                            <p className="text-xs text-[#9299AD] tabular-nums">
                              {formatJalali(story.date)}
                            </p>
                            {story.lastReviewNote && (
                              <p className="mt-0.5 text-xs text-[#F5B951] line-clamp-1">
                                {story.lastReviewerName}: {story.lastReviewNote}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/[0.05]">
                          {perms.canComment && (
                            <button
                              type="button"
                              onClick={() => setReviewingStory(story)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#536DFF]/15 px-2 py-1 text-xs text-[#A8B8FF] hover:bg-[#536DFF]/25"
                            >
                              <MessageSquare className="h-3 w-3" />
                              نظر
                            </button>
                          )}
                          {col.id === 'draft' && perms.canSubmitForReview && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateStory(story.id, { status: 'pending_approval' })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#F5B951]/15 px-2 py-1 text-xs text-[#F5B951] hover:bg-[#F5B951]/25"
                            >
                              <Clock className="h-3 w-3" />
                              ارسال برای بررسی
                            </button>
                          )}
                          {col.id === 'pending_approval' && perms.canApproveOrReject && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateStory(story.id, { status: 'approved' })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#35D6C5]/15 px-2 py-1 text-xs text-[#35D6C5] hover:bg-[#35D6C5]/25"
                            >
                              <Check className="h-3 w-3" />
                              تأیید نهایی
                            </button>
                          )}
                          {col.id === 'approved' && perms.canPublish && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateStory(story.id, { status: 'published' })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#53D88B]/15 px-2 py-1 text-xs text-[#53D88B] hover:bg-[#53D88B]/25"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              علامت منتشرشده
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewStories(items, idx)}
                            className="mr-auto rounded-lg p-1 text-[#9299AD] hover:text-[#F5F7FF]"
                            title="پیش‌نمایش"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Members Roster + Invite Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4">
          <h2 className="text-base font-bold text-[#F5F7FF] inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-[#536DFF]" />
            اعضای تیم ({toPersianDigits(members.length)})
          </h2>
          <div className="divide-y divide-white/[0.06]">
            {members.map((m) => {
              const isOwner = m.id === ownerUid;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F5F7FF]">
                      {m.name} {isOwner && <span className="text-xs text-[#35D6C5]">(مالک)</span>}
                    </p>
                    <p dir="ltr" className="text-xs text-[#9299AD] truncate text-right">
                      {m.email}
                      {m.title ? ` · ${m.title}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner || !perms.canManageTeam ? (
                      <span
                        className={`rounded-xl border px-3 py-1 text-xs font-medium ${TEAM_ROLE_COLORS[m.role]}`}
                      >
                        {TEAM_ROLE_LABELS[m.role]}
                      </span>
                    ) : (
                      <>
                        <select
                          value={m.role}
                          onChange={(e) => onUpdateMemberRole(m.id, e.target.value as TeamRole)}
                          className="rounded-xl bg-[#0B0D14] border border-white/10 px-2.5 py-1 text-xs text-[#F5F7FF]"
                        >
                          {(Object.keys(TEAM_ROLE_LABELS) as TeamRole[]).map((r) => (
                            <option key={r} value={r}>
                              {TEAM_ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onRemoveMember(m.id)}
                          className="rounded-lg p-1.5 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A]"
                          title="حذف عضو"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-[#141824] border border-white/[0.07] p-5 space-y-4">
          <h2 className="text-base font-bold text-[#F5F7FF] inline-flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#35D6C5]" />
            افزودن عضو جدید
          </h2>
          <form onSubmit={handleInvite} className="space-y-3">
            <input
              type="text"
              required
              disabled={!perms.canManageTeam}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام و نام خانوادگی"
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] disabled:opacity-50"
            />
            <input
              type="email"
              dir="ltr"
              required
              disabled={!perms.canManageTeam}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@company.com"
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-sm text-[#F5F7FF] disabled:opacity-50"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                disabled={!perms.canManageTeam}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="سمت (اختیاری)"
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] disabled:opacity-50"
              />
              <select
                disabled={!perms.canManageTeam}
                value={role}
                onChange={(e) => setRole(e.target.value as TeamRole)}
                className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF] disabled:opacity-50"
              >
                {(Object.keys(TEAM_ROLE_LABELS) as TeamRole[]).map((r) => (
                  <option key={r} value={r}>
                    {TEAM_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={!perms.canManageTeam}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
            >
              <UserPlus className="h-4 w-4" />
              افزودن به تیم
            </button>
          </form>
        </section>
      </div>

      {/* RBAC Matrix */}
      <section className="rounded-2xl bg-[#141824] border border-white/[0.07] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.06]">
          <h3 className="text-sm font-bold text-[#F5F7FF]">ماتریس دسترسی نقش‌ها (RBAC)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-white/[0.06] text-[#9299AD]">
              <tr>
                <th className="px-4 py-3 font-medium">نقش</th>
                <th className="px-4 py-3 font-medium text-center">ویرایش و آپلود</th>
                <th className="px-4 py-3 font-medium text-center">نظر و بازبینی</th>
                <th className="px-4 py-3 font-medium text-center">تأیید نهایی</th>
                <th className="px-4 py-3 font-medium text-center">انتشار</th>
                <th className="px-4 py-3 font-medium text-center">حذف</th>
                <th className="px-4 py-3 font-medium text-center">مدیریت تیم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {(Object.keys(TEAM_ROLE_LABELS) as TeamRole[]).map((r) => {
                const p = ROLE_PERMISSIONS[r];
                const cell = (ok: boolean) =>
                  ok ? (
                    <span className="text-[#35D6C5] font-bold">✓</span>
                  ) : (
                    <span className="text-[#9299AD]/40">—</span>
                  );
                return (
                  <tr key={r} className={activeRole === r ? 'bg-[#536DFF]/10' : ''}>
                    <td className="px-4 py-3 font-semibold text-[#F5F7FF] whitespace-nowrap">
                      {TEAM_ROLE_LABELS[r]}
                    </td>
                    <td className="px-4 py-3 text-center">{cell(p.canCreateOrEdit)}</td>
                    <td className="px-4 py-3 text-center">{cell(p.canComment)}</td>
                    <td className="px-4 py-3 text-center">{cell(p.canApproveOrReject)}</td>
                    <td className="px-4 py-3 text-center">{cell(p.canPublish)}</td>
                    <td className="px-4 py-3 text-center">{cell(p.canDelete)}</td>
                    <td className="px-4 py-3 text-center">{cell(p.canManageTeam)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <StoryReviewModal
        story={reviewingStory}
        currentUserUid={ownerUid}
        currentUserName={currentUserName}
        onClose={() => setReviewingStory(null)}
        onStoryUpdated={(storyId, patch) => {
          onStoryLocalPatch(storyId, patch);
          setReviewingStory((prev) => (prev && prev.id === storyId ? { ...prev, ...patch } : prev));
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
