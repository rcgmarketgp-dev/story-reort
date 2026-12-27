import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { User } from 'firebase/auth';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  GitCompare,
  History,
  Image as ImageIcon,
  Instagram,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Palette,
  Send,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  createAbTest,
  createBrandVoice,
  createFolder,
  createPublishJob,
  createReference,
  createStory,
  deleteAbTest,
  deleteBrandVoice,
  deleteFolder,
  deleteReference,
  deleteStory,
  loadAllWorkspaceData,
  loadRcgStarterPack,
  saveWorkspaceSettings,
  updateAbTest,
  updateBrandVoice,
  updateFolder,
  updatePublishJob,
  updateStory,
} from './lib/firestoreService';
import { googleSignIn, initAuth, logout } from './lib/firebase';
import { formatJalaliLong, getTodayIso } from './lib/jalali';
import { exportFolderAsZip } from './lib/exportFolderZip';
import {
  ActivityAction,
  ActivityEntry,
  createActivityEntry,
  loadActivityHistory,
  saveActivityHistory,
} from './lib/activityHistory';
import { shareStories } from './lib/shareStories';
import {
  loadActiveRole,
  loadTeamMembers,
  saveActiveRole,
  saveTeamMembers,
  TEAM_ROLE_LABELS,
  TeamMember,
  TeamRole,
} from './lib/teamRbac';
import {
  AbTestItem,
  BrandVoiceProfile,
  ContentFolder,
  FolderType,
  IntegrationHealth,
  NavModule,
  PublishJob,
  ReferenceDesign,
  StoryItem,
  WorkspaceSetting,
} from './types/storyflow';
import { AbTestingView } from './components/AbTestingView';
import { AiStoryStudioView } from './components/AiStoryStudioView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DailyWorkspaceView } from './components/DailyWorkspaceView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FoldersView } from './components/FoldersView';
import { GalleryAndMediaViews } from './components/GalleryAndMediaViews';
import { GoogleTasksView } from './components/GoogleTasksView';
import { HistoryView } from './components/HistoryView';
import { JalaliCalendarView } from './components/JalaliCalendarView';
import { PublishingQueueView } from './components/PublishingQueueView';
import { ReferencesView } from './components/ReferencesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { SignedOutScreen } from './components/SignedOutScreen';
import { BrandTemplateEditorModal } from './components/BrandTemplateEditorModal';
import { StoryViewer } from './components/StoryViewer';
import { TeamCollaborationView } from './components/TeamCollaborationView';

const PRIMARY_NAV_ITEMS: Array<{
  id: NavModule;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { id: 'folders', label: 'پوشه‌های محتوا', icon: FolderKanban },
  { id: 'ai-studio', label: 'استودیو محتوا و وب', icon: Sparkles },
  { id: 'calendar', label: 'تقویم شمسی', icon: Calendar },
  { id: 'team', label: 'همکاری تیمی', icon: Users },
  { id: 'history', label: 'تاریخچه تغییرات', icon: History },
];

const MORE_NAV_ITEMS: Array<{
  id: NavModule;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'gallery', label: 'گالری', icon: Layers },
  { id: 'media', label: 'رسانه‌ها', icon: ImageIcon },
  { id: 'references', label: 'ریفرنس‌ها', icon: Palette },
  { id: 'ab-testing', label: 'آزمون A/B', icon: GitCompare },
  { id: 'queue', label: 'صف انتشار', icon: Send },
  { id: 'instagram', label: 'اتصال اینستاگرام', icon: Instagram },
  { id: 'tasks', label: 'تسک‌ها', icon: CheckSquare },
  { id: 'reports', label: 'گزارش‌ها', icon: BarChart3 },
  { id: 'settings', label: 'تنظیمات', icon: Settings },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
    reader.readAsDataURL(file);
  });
}

function StoryFlowApp() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavModule>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);

  // Domain state loaded from Firestore
  const [loadingData, setLoadingData] = useState(false);
  const [loadingStarter, setLoadingStarter] = useState(false);
  const [folders, setFolders] = useState<ContentFolder[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [references, setReferences] = useState<ReferenceDesign[]>([]);
  const [brandVoices, setBrandVoices] = useState<BrandVoiceProfile[]>([]);
  const [abTests, setAbTests] = useState<AbTestItem[]>([]);
  const [publishJobs, setPublishJobs] = useState<PublishJob[]>([]);
  const [settings, setSettings] = useState<WorkspaceSetting | null>(null);

  // Integration health & Instagram status
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [igStatus, setIgStatus] = useState<{
    connected: boolean;
    reason?: string;
    readiness?: { tokenSet: boolean; accountIdSet: boolean };
    account?: { id: string; username: string; followersCount?: number; mediaCount?: number };
    limitations?: string[];
  } | null>(null);

  // Team collaboration RBAC & Activity History state
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [activeRole, setActiveRole] = useState<TeamRole>('admin');
  const [activityHistory, setActivityHistory] = useState<ActivityEntry[]>([]);
  const [showMoreNav, setShowMoreNav] = useState(false);
  const [viewerTemplateStory, setViewerTemplateStory] = useState<StoryItem | null>(null);

  // Viewer, Toast, Rename & Confirm dialog state
  const [viewer, setViewer] = useState<{ open: boolean; stories: StoryItem[]; index: number }>({
    open: false,
    stories: [],
    index: 0,
  });
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ folder: ContentFolder; value: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const notify = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  }, []);

  const refreshIntegrations = useCallback(async () => {
    try {
      const [hRes, igRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/instagram/status'),
      ]);
      if (hRes.ok) setHealth((await hRes.json()) as IntegrationHealth);
      if (igRes.ok) setIgStatus(await igRes.json());
    } catch {
      // Quietly handle transient network errors
    }
  }, []);

  const refreshWorkspace = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const data = await loadAllWorkspaceData(uid);
      setFolders(data.folders);
      setStories(data.stories);
      setReferences(data.references);
      setBrandVoices(data.brandVoices);
      setAbTests(data.abTests);
      setPublishJobs(data.publishJobs);
      setSettings(data.settings);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    const unsub = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (user?.uid) {
      void refreshWorkspace(user.uid);
      void refreshIntegrations();
      setTeamMembers(
        loadTeamMembers({
          uid: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'مدیر تیم',
          email: user.email || '',
        })
      );
      setActiveRole(loadActiveRole(user.uid));
      setActivityHistory(loadActivityHistory(user.uid));
    }
  }, [user?.uid, user?.displayName, user?.email, refreshWorkspace, refreshIntegrations]);

  const recordActivity = useCallback(
    (
      action: ActivityAction,
      targetType: ActivityEntry['targetType'],
      targetTitle: string,
      detail: string,
      extra?: { targetId?: string; previousSnapshot?: Partial<StoryItem> }
    ) => {
      if (!user?.uid) return;
      const entry = createActivityEntry({
        actorName: user.displayName || user.email?.split('@')[0] || 'کاربر تیم',
        actorRole: TEAM_ROLE_LABELS[activeRole].split(' ')[0],
        action,
        targetType,
        targetTitle,
        detail,
        targetId: extra?.targetId,
        previousSnapshot: extra?.previousSnapshot,
      });
      setActivityHistory((prev) => {
        const next = [entry, ...prev].slice(0, 200);
        saveActivityHistory(user.uid, next);
        return next;
      });
    },
    [user?.uid, user?.displayName, user?.email, activeRole]
  );

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setAccessToken(res.accessToken);
    } catch {
      setAuthNotice('ورود با حساب گوگل لغو شد یا پنجره بازشو مسدود شده است. لطفاً مجدداً تلاش کنید.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setFolders([]);
    setStories([]);
    setReferences([]);
    setBrandVoices([]);
    setAbTests([]);
    setPublishJobs([]);
    setSettings(null);
    setActiveFolderId(null);
  };

  const handleUploadFile = async (file: File): Promise<{ url: string; mediaType: 'image' | 'video' }> => {
    const dataUrl = await fileToDataUrl(file);
    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, filename: file.name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'آپلود فایل ناموفق بود.');
    return { url: data.url, mediaType: data.mediaType };
  };

  const handleLoadStarter = async () => {
    if (!user) return;
    setLoadingStarter(true);
    try {
      await loadRcgStarterPack(user.uid);
      await refreshWorkspace(user.uid);
      notify('نمونه کمپین گروه تجاری رضایی (RCG) با موفقیت بارگذاری شد.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'خطا در بارگذاری نمونه.', 'error');
    } finally {
      setLoadingStarter(false);
    }
  };

  // Folder mutations
  const handleCreateFolder = async (payload: {
    title: string;
    type: FolderType;
    startDate: string;
    endDate: string;
    description: string;
  }) => {
    if (!user) return;
    const created = await createFolder(user.uid, {
      ...payload,
      archived: false,
      order: folders.length,
      coverThumbnails: [],
    });
    setFolders((prev) => [...prev, created]);
    notify('پوشه جدید ایجاد شد.', 'success');
  };

  const handleDuplicateFolder = async (folder: ContentFolder) => {
    if (!user) return;
    const copy = await createFolder(user.uid, {
      title: `${folder.title} (کپی)`,
      type: folder.type,
      startDate: folder.startDate,
      endDate: folder.endDate,
      archived: false,
      order: folders.length,
      description: folder.description,
      coverThumbnails: folder.coverThumbnails,
    });
    setFolders((prev) => [...prev, copy]);
    notify('پوشه تکثیر شد.', 'success');
  };

  const handleArchiveFolder = async (folder: ContentFolder) => {
    await updateFolder(folder.id, { archived: !folder.archived });
    setFolders((prev) =>
      prev.map((f) => (f.id === folder.id ? { ...f, archived: !folder.archived } : f))
    );
    notify(folder.archived ? 'پوشه از بایگانی خارج شد.' : 'پوشه بایگانی شد.', 'success');
  };

  const handleDeleteFolderConfirm = (folder: ContentFolder) => {
    setConfirmDialog({
      open: true,
      title: 'حذف پوشه محتوا؟',
      description: `آیا مطمئن هستید که می‌خواهید پوشه «${folder.title}» را حذف کنید؟`,
      action: async () => {
        await deleteFolder(folder.id);
        setFolders((prev) => prev.filter((f) => f.id !== folder.id));
        if (activeFolderId === folder.id) setActiveFolderId(null);
        notify('پوشه حذف شد.', 'success');
      },
    });
  };

  const handleReorderFolders = async (sourceId: string, targetId: string) => {
    const idxA = folders.findIndex((f) => f.id === sourceId);
    const idxB = folders.findIndex((f) => f.id === targetId);
    if (idxA === -1 || idxB === -1) return;
    const next = [...folders];
    const [moved] = next.splice(idxA, 1);
    next.splice(idxB, 0, moved);
    const reordered = next.map((f, i) => ({ ...f, order: i }));
    setFolders(reordered);
    await Promise.all([
      updateFolder(reordered[idxA].id, { order: reordered[idxA].order }),
      updateFolder(reordered[idxB].id, { order: reordered[idxB].order }),
    ]);
  };

  // Story mutations
  const handleCreateStory = async (
    payload: Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const created = await createStory(user.uid, payload);
    setStories((prev) => [...prev, created]);
    recordActivity('create', 'story', created.title, `افزوده شد به تاریخ ${created.date}`, {
      targetId: created.id,
    });
  };

  const handleUpdateStory = async (storyId: string, patch: Partial<StoryItem>) => {
    const prevStory = stories.find((s) => s.id === storyId);
    await updateStory(storyId, patch);
    setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, ...patch } : s)));
    if (prevStory) {
      const action: ActivityAction =
        patch.status === 'approved' && prevStory.status !== 'approved'
          ? 'approve'
          : (patch.date && patch.date !== prevStory.date) || (patch.folderId && patch.folderId !== prevStory.folderId)
            ? 'move'
            : patch.accentColor || patch.watermarkPosition
              ? 'template'
              : 'edit';
      const changedFields = Object.keys(patch).filter((k) => k !== 'order').join('، ');
      recordActivity(
        action,
        'story',
        patch.title || prevStory.title,
        changedFields ? `بخش‌های ویرایش‌شده: ${changedFields}` : 'تغییر ترتیب استوری',
        {
          targetId: storyId,
          previousSnapshot: {
            title: prevStory.title,
            headline: prevStory.headline || '',
            caption: prevStory.caption || '',
            ctaText: prevStory.ctaText || '',
            date: prevStory.date,
            folderId: prevStory.folderId,
            status: prevStory.status,
            scheduledAt: prevStory.scheduledAt || '',
            watermarkText: prevStory.watermarkText || '',
            watermarkPosition: prevStory.watermarkPosition || 'top-left',
            accentColor: prevStory.accentColor || '#536DFF',
            mediaUrl: prevStory.mediaUrl || '',
            mediaType: prevStory.mediaType,
            notes: prevStory.notes || '',
          },
        }
      );
    }
  };

  const handleDuplicateStory = async (story: StoryItem) => {
    if (!user) return;
    const copy = await createStory(user.uid, {
      ...story,
      title: `${story.title} (کپی)`,
      status: 'draft',
      igMediaId: '',
      igError: '',
      order: story.order + 1,
    });
    setStories((prev) => [...prev, copy]);
    recordActivity('duplicate', 'story', copy.title, `کپی از «${story.title}»`, {
      targetId: copy.id,
    });
    notify('استوری تکثیر شد.', 'success');
  };

  const handleDeleteStoryConfirm = (story: StoryItem) => {
    setConfirmDialog({
      open: true,
      title: 'حذف استوری؟',
      description: `استوری «${story.title}» حذف خواهد شد.`,
      action: async () => {
        await deleteStory(story.id);
        setStories((prev) => prev.filter((s) => s.id !== story.id));
        recordActivity('delete', 'story', story.title, 'استوری حذف شد.', {
          targetId: story.id,
        });
        notify('استوری حذف شد.', 'success');
      },
    });
  };

  const handleBulkDeleteStoriesConfirm = (selected: StoryItem[], onDone?: () => void) => {
    if (selected.length === 0) return;
    setConfirmDialog({
      open: true,
      title: `حذف ${selected.length} فایل انتخاب‌شده؟`,
      description: 'فایل‌ها و استوری‌های انتخاب‌شده حذف خواهند شد.',
      action: async () => {
        await Promise.all(selected.map((s) => deleteStory(s.id)));
        const idSet = new Set(selected.map((s) => s.id));
        setStories((prev) => prev.filter((s) => !idSet.has(s.id)));
        recordActivity(
          'delete',
          'story',
          `${selected.length} استوری`,
          'حذف گروهی فایل‌ها و استوری‌های انتخاب‌شده.'
        );
        onDone?.();
        notify(`${selected.length} فایل انتخاب‌شده حذف شد.`, 'success');
      },
    });
  };

  // Queue & Official Instagram Publishing
  const handleQueueStory = async (story: StoryItem) => {
    if (!user) return;
    const job = await createPublishJob(user.uid, {
      storyId: story.id,
      storyTitle: story.title,
      scheduledAt: story.scheduledAt || new Date().toISOString(),
      status: 'queued',
      attempts: 0,
      igMediaId: '',
      errorMessage: '',
    });
    setPublishJobs((prev) => [job, ...prev]);
    await handleUpdateStory(story.id, { status: 'scheduled' });
    recordActivity('queue', 'story', story.title, 'به صف انتشار افزوده شد.', {
      targetId: story.id,
    });
    notify('استوری به صف انتشار اضافه شد.', 'success');
  };

  const handleBulkApproveStories = async (selected: StoryItem[]) => {
    const targets = selected.filter((s) => s.status !== 'approved' && s.status !== 'published');
    if (targets.length === 0) {
      notify('مورد جدیدی برای تأیید انتخاب نشده است.', 'error');
      return;
    }
    await Promise.all(targets.map((s) => updateStory(s.id, { status: 'approved' })));
    const idSet = new Set(targets.map((t) => t.id));
    setStories((prev) =>
      prev.map((s) => (idSet.has(s.id) ? { ...s, status: 'approved' } : s))
    );
    recordActivity(
      'approve',
      'story',
      `${targets.length} استوری`,
      'تأیید گروهی استوری‌های انتخاب‌شده.'
    );
    notify(`${targets.length} استوری انتخاب‌شده تأیید شد.`, 'success');
  };

  const handleBulkQueueStories = async (selected: StoryItem[]) => {
    if (!user || selected.length === 0) return;
    const activeJobStoryIds = new Set(
      publishJobs
        .filter((j) => j.status === 'queued' || j.status === 'publishing' || j.status === 'published')
        .map((j) => j.storyId)
    );
    const targets = selected.filter((s) => !activeJobStoryIds.has(s.id));
    if (targets.length === 0) {
      notify('استوری‌های انتخاب‌شده قبلاً در صف انتشار هستند.', 'error');
      return;
    }
    const createdJobs: PublishJob[] = [];
    for (const story of targets) {
      const job = await createPublishJob(user.uid, {
        storyId: story.id,
        storyTitle: story.title,
        scheduledAt: story.scheduledAt || new Date().toISOString(),
        status: 'queued',
        attempts: 0,
        igMediaId: '',
        errorMessage: '',
      });
      createdJobs.push(job);
      await updateStory(story.id, { status: 'scheduled' });
    }
    const idSet = new Set(targets.map((t) => t.id));
    setPublishJobs((prev) => [...createdJobs, ...prev]);
    setStories((prev) =>
      prev.map((s) => (idSet.has(s.id) ? { ...s, status: 'scheduled' } : s))
    );
    notify(`${targets.length} استوری انتخاب‌شده به صف انتشار افزوده شد.`, 'success');
  };

  const handlePublishJobNow = async (job: PublishJob) => {
    const story = stories.find((s) => s.id === job.storyId);
    if (!story) {
      await updatePublishJob(job.id, { status: 'failed', errorMessage: 'استوری یافت نشد.' });
      setPublishJobs((prev) =>
        prev.map((j) =>
          j.id === job.id ? { ...j, status: 'failed', errorMessage: 'استوری یافت نشد.' } : j
        )
      );
      return;
    }

    const attempts = (job.attempts || 0) + 1;
    await updatePublishJob(job.id, { status: 'publishing', attempts });
    setPublishJobs((prev) =>
      prev.map((j) => (j.id === job.id ? { ...j, status: 'publishing', attempts } : j))
    );

    try {
      const res = await fetch('/api/instagram/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaUrl: story.mediaUrl || '', mediaType: story.mediaType }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'انتشار در اینستاگرام ناموفق بود.';
        await updatePublishJob(job.id, { status: 'failed', errorMessage: msg });
        await handleUpdateStory(story.id, { status: 'failed', igError: msg });
        setPublishJobs((prev) =>
          prev.map((j) =>
            j.id === job.id ? { ...j, status: 'failed', errorMessage: msg } : j
          )
        );
        notify(msg, 'error');
        return;
      }
      await updatePublishJob(job.id, {
        status: 'published',
        igMediaId: data.igMediaId,
        errorMessage: '',
      });
      await handleUpdateStory(story.id, {
        status: 'published',
        igMediaId: data.igMediaId,
        igError: '',
      });
      setPublishJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? { ...j, status: 'published', igMediaId: data.igMediaId, errorMessage: '' }
            : j
        )
      );
      notify('استوری با موفقیت از طریق API رسمی در اینستاگرام منتشر شد.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطای شبکه در انتشار.';
      await updatePublishJob(job.id, { status: 'failed', errorMessage: msg });
      setPublishJobs((prev) =>
        prev.map((j) =>
          j.id === job.id ? { ...j, status: 'failed', errorMessage: msg } : j
        )
      );
      notify(msg, 'error');
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#0B0D14] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full border-2 border-[#536DFF]/30 border-t-[#536DFF] animate-spin" />
          <p className="text-sm text-[#9299AD]">در حال بارگذاری StoryFlow...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignedOutScreen
        onSignIn={() => void handleLogin()}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const activeFolder = folders.find((f) => f.id === activeFolderId) || null;
  const folderFilterForNav: FolderType | 'all' =
    activeNav === 'weekly'
      ? 'weekly'
      : activeNav === 'biweekly'
        ? 'biweekly'
        : activeNav === 'monthly'
          ? 'monthly'
          : 'all';

  const navigate = (mod: NavModule) => {
    setActiveNav(mod);
    setActiveFolderId(null);
    setMobileMenuOpen(false);
  };

  const renderContent = () => {
    if (loadingData && folders.length === 0 && stories.length === 0) {
      return (
        <div className="space-y-4 py-8">
          <div className="h-32 rounded-3xl bg-[#141824] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-2xl bg-[#141824] animate-pulse" />
            ))}
          </div>
        </div>
      );
    }

    if (activeFolder) {
      return (
        <DailyWorkspaceView
          folder={activeFolder}
          allFolders={folders}
          stories={stories}
          dailyTarget={settings?.dailyStoryTarget || 5}
          currentUserUid={user.uid}
          currentUserName={user.displayName || user.email?.split('@')[0] || 'بازبین تیم'}
          activeRole={activeRole}
          onBack={() => setActiveFolderId(null)}
          onCreateStory={handleCreateStory}
          onUpdateStory={handleUpdateStory}
          onStoryLocalPatch={(storyId, patch) =>
            setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, ...patch } : s)))
          }
          onDeleteStory={handleDeleteStoryConfirm}
          onDuplicateStory={handleDuplicateStory}
          onQueuePublish={handleQueueStory}
          onBulkQueuePublish={handleBulkQueueStories}
          onBulkApprove={handleBulkApproveStories}
          onBulkDelete={handleBulkDeleteStoriesConfirm}
          onViewStories={(list, idx) => setViewer({ open: true, stories: list, index: idx })}
          onUploadFile={handleUploadFile}
          onNotify={notify}
        />
      );
    }

    switch (activeNav) {
      case 'dashboard':
        return (
          <DashboardView
            folders={folders}
            stories={stories}
            dailyTarget={settings?.dailyStoryTarget || 5}
            health={health}
            igConnected={Boolean(igStatus?.connected)}
            onNavigate={navigate}
            onOpenFolder={(f) => setActiveFolderId(f.id)}
            onCreateFolder={() => {
              setActiveNav('folders');
              setShowCreateFolderModal(true);
            }}
            onViewStory={(list, idx) => setViewer({ open: true, stories: list, index: idx })}
            onLoadStarterPack={() => void handleLoadStarter()}
            loadingStarter={loadingStarter}
            onRenameFolder={(f) => setRenameTarget({ folder: f, value: f.title })}
            onDuplicateFolder={(f) => void handleDuplicateFolder(f)}
            onArchiveFolder={(f) => void handleArchiveFolder(f)}
            onDeleteFolder={handleDeleteFolderConfirm}
          />
        );
      case 'folders':
      case 'weekly':
      case 'biweekly':
      case 'monthly':
        return (
          <FoldersView
            key={folderFilterForNav}
            folders={folders}
            stories={stories}
            initialTypeFilter={folderFilterForNav}
            showCreateModal={showCreateFolderModal}
            onSetShowCreateModal={setShowCreateFolderModal}
            onCreateFolder={handleCreateFolder}
            onOpenFolder={(f) => setActiveFolderId(f.id)}
            onRenameFolder={(f) => setRenameTarget({ folder: f, value: f.title })}
            onDuplicateFolder={(f) => void handleDuplicateFolder(f)}
            onArchiveFolder={(f) => void handleArchiveFolder(f)}
            onDeleteFolder={handleDeleteFolderConfirm}
            onExportFolderZip={async (folder) => {
              notify(`در حال آماده‌سازی فایل ZIP برای «${folder.title}»...`, 'success');
              try {
                const res = await exportFolderAsZip(folder, stories);
                recordActivity(
                  'export',
                  'folder',
                  folder.title,
                  `خروجی ZIP با ${res.dayCount} پوشه روزانه و ${res.fileCount} فایل.`,
                  { targetId: folder.id }
                );
                notify(
                  `آرشیو ZIP با ${res.dayCount} پوشه روزانه و ${res.fileCount} فایل دانلود شد.`,
                  'success'
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'خطا در خروجی ZIP.', 'error');
              }
            }}
            onReorderFolders={(a, b) => void handleReorderFolders(a, b)}
          />
        );
      case 'calendar':
        return (
          <JalaliCalendarView
            stories={stories}
            onViewStories={(list, idx) => setViewer({ open: true, stories: list, index: idx })}
            onCreateFolderForDate={() => {
              setActiveNav('folders');
              setShowCreateFolderModal(true);
            }}
          />
        );
      case 'gallery':
      case 'media':
        return (
          <GalleryAndMediaViews
            mode={activeNav}
            stories={stories}
            folders={folders}
            onViewStories={(list, idx) => setViewer({ open: true, stories: list, index: idx })}
            onCreateStory={handleCreateStory}
            onUpdateStory={handleUpdateStory}
            onDeleteStory={handleDeleteStoryConfirm}
            onUploadFile={handleUploadFile}
            onNotify={notify}
          />
        );
      case 'ai-studio':
        return (
          <AiStoryStudioView
            folders={folders}
            references={references}
            brandVoices={brandVoices}
            onCreateStory={handleCreateStory}
            onCreateBrandVoice={async (payload) => {
              const created = await createBrandVoice(user.uid, payload);
              setBrandVoices((prev) =>
                payload.isDefault
                  ? [...prev.map((v) => ({ ...v, isDefault: false })), created]
                  : [...prev, created]
              );
            }}
            onUpdateBrandVoice={async (id, patch) => {
              await updateBrandVoice(id, patch);
              setBrandVoices((prev) =>
                prev.map((v) =>
                  v.id === id
                    ? { ...v, ...patch }
                    : patch.isDefault
                      ? { ...v, isDefault: false }
                      : v
                )
              );
            }}
            onDeleteBrandVoice={(voice) =>
              setConfirmDialog({
                open: true,
                title: 'حذف پروفایل صدای برند؟',
                description: `پروفایل «${voice.name}» حذف خواهد شد.`,
                action: async () => {
                  await deleteBrandVoice(voice.id);
                  setBrandVoices((prev) => prev.filter((v) => v.id !== voice.id));
                  notify('پروفایل صدای برند حذف شد.', 'success');
                },
              })
            }
            onLogResearch={(q, detail) => recordActivity('research', 'web', q, detail)}
            onNotify={notify}
          />
        );
      case 'ab-testing':
        return (
          <AbTestingView
            abTests={abTests}
            stories={stories}
            folders={folders}
            igConnected={Boolean(igStatus?.connected)}
            onCreateAbTest={async (payload) => {
              const created = await createAbTest(user.uid, payload);
              setAbTests((prev) => [created, ...prev]);
            }}
            onUpdateAbTest={async (id, patch) => {
              await updateAbTest(id, patch);
              setAbTests((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
            }}
            onDeleteAbTest={(test) =>
              setConfirmDialog({
                open: true,
                title: 'حذف آزمون A/B؟',
                description: `آزمون «${test.title}» حذف خواهد شد.`,
                action: async () => {
                  await deleteAbTest(test.id);
                  setAbTests((prev) => prev.filter((t) => t.id !== test.id));
                  notify('آزمون حذف شد.', 'success');
                },
              })
            }
            onNotify={notify}
          />
        );
      case 'references':
        return (
          <ReferencesView
            references={references}
            onCreateReference={async (payload) => {
              const created = await createReference(user.uid, payload);
              setReferences((prev) => [created, ...prev]);
            }}
            onDeleteReference={(ref) =>
              setConfirmDialog({
                open: true,
                title: 'حذف طرح ریفرنس؟',
                description: `طرح «${ref.name}» از کتابخانه حذف می‌شود.`,
                action: async () => {
                  await deleteReference(ref.id);
                  setReferences((prev) => prev.filter((r) => r.id !== ref.id));
                  notify('طرح ریفرنس حذف شد.', 'success');
                },
              })
            }
            onUploadFile={handleUploadFile}
            onNotify={notify}
          />
        );
      case 'queue':
      case 'instagram':
        return (
          <PublishingQueueView
            mode={activeNav}
            stories={stories}
            jobs={publishJobs}
            igStatus={igStatus}
            onRefreshIgStatus={() => void refreshIntegrations()}
            onPublishJobNow={handlePublishJobNow}
            onUpdateJob={async (id, patch) => {
              await updatePublishJob(id, patch);
              setPublishJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
            }}
            onQueueStory={handleQueueStory}
            onBulkQueueStories={handleBulkQueueStories}
          />
        );
      case 'tasks':
        return (
          <GoogleTasksView
            accessToken={accessToken}
            onTokenRefreshed={setAccessToken}
            onNotify={notify}
          />
        );
      case 'reports':
        return (
          <ReportsView
            stories={stories}
            folders={folders}
            igConnected={Boolean(igStatus?.connected)}
          />
        );
      case 'team':
        return (
          <TeamCollaborationView
            ownerUid={user.uid}
            currentUserName={user.displayName || user.email?.split('@')[0] || 'بازبین تیم'}
            activeRole={activeRole}
            members={teamMembers}
            stories={stories}
            onChangeActiveRole={(r) => {
              setActiveRole(r);
              saveActiveRole(user.uid, r);
            }}
            onAddMember={(m) => {
              const next: TeamMember[] = [
                ...teamMembers,
                {
                  ...m,
                  id: `member_${Date.now()}`,
                  addedAt: new Date().toISOString(),
                },
              ];
              setTeamMembers(next);
              saveTeamMembers(user.uid, next);
            }}
            onUpdateMemberRole={(memberId, nextRole) => {
              const next = teamMembers.map((m) =>
                m.id === memberId ? { ...m, role: nextRole } : m
              );
              setTeamMembers(next);
              saveTeamMembers(user.uid, next);
            }}
            onRemoveMember={(memberId) => {
              const next = teamMembers.filter((m) => m.id !== memberId);
              setTeamMembers(next);
              saveTeamMembers(user.uid, next);
            }}
            onUpdateStory={handleUpdateStory}
            onStoryLocalPatch={(storyId, patch) =>
              setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, ...patch } : s)))
            }
            onViewStories={(list, idx) => setViewer({ open: true, stories: list, index: idx })}
            onNotify={notify}
          />
        );
      case 'history':
        return (
          <HistoryView
            entries={activityHistory}
            existingStoryIds={new Set(stories.map((s) => s.id))}
            onRestoreSnapshot={async (entry) => {
              if (!entry.targetId || !entry.previousSnapshot) return;
              await updateStory(entry.targetId, entry.previousSnapshot);
              setStories((prev) =>
                prev.map((s) =>
                  s.id === entry.targetId ? { ...s, ...entry.previousSnapshot } : s
                )
              );
              recordActivity('restore', 'story', entry.targetTitle, 'نسخه قبلی استوری بازگردانی شد.', {
                targetId: entry.targetId,
              });
              notify('نسخه قبلی استوری با موفقیت بازگردانی شد.', 'success');
            }}
            onClearHistory={() => {
              setActivityHistory([]);
              if (user?.uid) saveActivityHistory(user.uid, []);
              notify('تاریخچه پاکسازی شد.', 'success');
            }}
          />
        );
      case 'settings':
        return (
          <SettingsView
            settings={settings}
            health={health}
            userEmail={user.email}
            onSaveSettings={async (setting) => {
              await saveWorkspaceSettings(user.uid, setting);
              setSettings({ ownerId: user.uid, ...setting });
            }}
            onNotify={notify}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="min-h-screen bg-[#0B0D14] text-[#F5F7FF] flex"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 65% 45% at 85% 0%, rgba(212,163,115,0.09), transparent 65%), radial-gradient(ellipse 55% 40% at 15% 100%, rgba(53,214,197,0.06), transparent 65%)',
      }}
    >
      {/* Calm Decluttered Right-side Studio Dock */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-[#0F121B]/90 backdrop-blur-xl border-l border-white/[0.06] no-print sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-right block"
          >
            <span className="text-xl font-bold tracking-tight text-[#F5F7FF] block">
              StoryFlow
            </span>
            <span className="text-xs text-[#D4A373]">
              استودیو ماشین‌ابزار چوب و MDF
            </span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = !activeFolder && activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-right text-sm transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-l from-[#536DFF]/22 to-[#35D6C5]/10 text-[#F5F7FF] font-semibold shadow-sm'
                    : 'text-[#9299AD] hover:bg-white/[0.04] hover:text-[#F5F7FF]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#35D6C5]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => setShowMoreNav((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium text-[#9299AD] hover:text-[#F5F7FF] hover:bg-white/[0.03] transition-colors"
            >
              <span>ابزارهای بیشتر</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  showMoreNav ? 'rotate-180' : ''
                }`}
              />
            </button>
            <AnimatePresence initial={false}>
              {(showMoreNav || MORE_NAV_ITEMS.some((m) => m.id === activeNav)) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden space-y-0.5 pt-1"
                >
                  {MORE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = !activeFolder && activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-right text-xs transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#536DFF]/18 text-[#F5F7FF] font-semibold'
                            : 'text-[#9299AD] hover:bg-white/[0.04] hover:text-[#F5F7FF]'
                        }`}
                      >
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#536DFF]' : ''}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F5F7FF] truncate">
              {user.displayName || 'کاربر'}
            </p>
            <p dir="ltr" className="text-xs text-[#9299AD] truncate">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="خروج"
            className="rounded-lg p-2 text-[#9299AD] hover:bg-white/5 hover:text-[#FF6B7A] transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-72 max-w-[85vw] bg-[#0F121B] h-full border-l border-white/10 flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                <span className="text-lg font-bold">StoryFlow</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-[#9299AD]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                {[...PRIMARY_NAV_ITEMS, ...MORE_NAV_ITEMS].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right text-sm ${
                        activeNav === item.id
                          ? 'bg-[#536DFF]/15 text-[#F5F7FF] font-semibold'
                          : 'text-[#9299AD]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean single-line Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 bg-[#0B0D14]/85 backdrop-blur-md border-b border-white/[0.06] px-4 md:px-6 py-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="منو"
              className="lg:hidden rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#9299AD] truncate tabular-nums">
              {settings?.brandName || 'StoryFlow'} · {formatJalaliLong(getTodayIso())}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('ai-studio')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            استودیو AI
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 py-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeFolder ? `folder-${activeFolder.id}` : activeNav}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Rename Folder Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const nextTitle = renameTarget.value.trim();
              if (!nextTitle) return;
              await updateFolder(renameTarget.folder.id, { title: nextTitle });
              setFolders((prev) =>
                prev.map((f) =>
                  f.id === renameTarget.folder.id ? { ...f, title: nextTitle } : f
                )
              );
              setRenameTarget(null);
              notify('نام پوشه به‌روزرسانی شد.', 'success');
            }}
            className="w-full max-w-sm rounded-2xl bg-[#141824] border border-white/10 p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#F5F7FF]">تغییر نام پوشه</h3>
            <input
              type="text"
              required
              autoFocus
              value={renameTarget.value}
              onChange={(e) => setRenameTarget({ ...renameTarget, value: e.target.value })}
              className="w-full rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-xl px-4 py-2 text-xs text-[#9299AD]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#536DFF] px-4 py-2 text-xs font-semibold text-white"
              >
                ذخیره
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Vertical 9:16 Story Viewer */}
      <StoryViewer
        stories={viewer.stories}
        initialIndex={viewer.index}
        open={viewer.open}
        onClose={() => setViewer((prev) => ({ ...prev, open: false }))}
        onApprove={(s) => void handleUpdateStory(s.id, { status: 'approved' })}
        onDuplicate={(s) => void handleDuplicateStory(s)}
        onQueuePublish={(s) => void handleQueueStory(s)}
        onShare={(s) => void shareStories([s], notify)}
        onEditTemplate={(s) => setViewerTemplateStory(s)}
      />

      {/* Brand Template Editor opened from StoryViewer */}
      <BrandTemplateEditorModal
        story={viewerTemplateStory}
        onClose={() => setViewerTemplateStory(null)}
        onSave={handleUpdateStory}
        onNotify={notify}
      />

      {/* Global Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(confirmDialog?.open)}
        title={confirmDialog?.title || ''}
        description={confirmDialog?.description || ''}
        busy={confirmBusy}
        onConfirm={async () => {
          if (!confirmDialog) return;
          setConfirmBusy(true);
          try {
            await confirmDialog.action();
          } finally {
            setConfirmBusy(false);
            setConfirmDialog(null);
          }
        }}
        onCancel={() => setConfirmDialog(null)}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className={`fixed bottom-5 left-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl no-print ${
              toast.tone === 'error'
                ? 'bg-[#2A1419] border-[#FF6B7A]/40 text-[#FFD0D6]'
                : 'bg-[#112426] border-[#35D6C5]/40 text-[#C9FFF8]'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoryFlowApp />
    </ErrorBoundary>
  );
}
