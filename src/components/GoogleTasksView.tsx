import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { refreshGoogleTasksToken } from '../lib/firebase';
import { ConfirmDialog } from './ConfirmDialog';

interface TaskList {
  id: string;
  title: string;
}

interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

interface GoogleTasksViewProps {
  accessToken: string | null;
  onTokenRefreshed: (token: string | null) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const GoogleTasksView: React.FC<GoogleTasksViewProps> = ({
  accessToken,
  onTokenRefreshed,
  onNotify,
}) => {
  const [taskLists, setTaskLists] = useState<TaskList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    action: () => Promise<void>;
  } | null>(null);
  const [busyConfirm, setBusyConfirm] = useState(false);

  const loadLists = useCallback(async (token: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setErrorMsg('دسترسی Google Tasks منقضی شده یا نیاز به تأیید مجدد دارد.');
        return;
      }
      if (!res.ok) {
        throw new Error(`خطا در دریافت لیست‌ها (${res.status})`);
      }
      const data = (await res.json()) as { items?: TaskList[] };
      const items = data.items || [];
      setTaskLists(items);
      if (items.length > 0 && !activeListId) {
        setActiveListId(items[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در اتصال به Google Tasks.');
    } finally {
      setLoading(false);
    }
  }, [activeListId]);

  const loadTasks = useCallback(async (token: string, listId: string) => {
    if (!listId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&maxResults=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error(`خطا در دریافت تسک‌ها (${res.status})`);
      const data = (await res.json()) as { items?: GoogleTask[] };
      setTasks(data.items || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری تسک‌ها.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (accessToken) void loadLists(accessToken);
  }, [accessToken, loadLists]);

  useEffect(() => {
    if (accessToken && activeListId) void loadTasks(accessToken, activeListId);
  }, [accessToken, activeListId, loadTasks]);

  const handleReconnect = async () => {
    try {
      const next = await refreshGoogleTasksToken();
      onTokenRefreshed(next);
      if (next) {
        onNotify('اتصال Google Tasks برقرار شد.', 'success');
      } else {
        onNotify('مجوز دسترسی Google Tasks دریافت نشد.', 'error');
      }
    } catch {
      onNotify('پنجره اتصال گوگل بسته یا مسدود شد.', 'error');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !activeListId || !newTaskTitle.trim()) return;
    try {
      const res = await fetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(activeListId)}/tasks`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: newTaskTitle.trim(),
            notes: newTaskNotes.trim() || undefined,
          }),
        }
      );
      if (!res.ok) throw new Error('ثبت تسک در Google Tasks ناموفق بود.');
      setNewTaskTitle('');
      setNewTaskNotes('');
      await loadTasks(accessToken, activeListId);
      onNotify('تسک جدید در Google Tasks ثبت شد.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ثبت تسک.', 'error');
    }
  };

  // Explicit user confirmation required for any mutating/deleting Workspace API action!
  const requestToggleTask = (task: GoogleTask) => {
    if (!accessToken || !activeListId) return;
    const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
    setConfirmState({
      open: true,
      title: 'تغییر وضعیت تسک در Google Tasks؟',
      description: `آیا مطمئن هستید که می‌خواهید وضعیت تسک «${task.title}» را به «${
        nextStatus === 'completed' ? 'انجام‌شده' : 'در انتظار'
      }» تغییر دهید؟`,
      action: async () => {
        const res = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
            activeListId
          )}/tasks/${encodeURIComponent(task.id)}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: nextStatus }),
          }
        );
        if (!res.ok) throw new Error('به‌روزرسانی تسک ناموفق بود.');
        await loadTasks(accessToken, activeListId);
        onNotify('وضعیت تسک به‌روزرسانی شد.', 'success');
      },
    });
  };

  const requestDeleteTask = (task: GoogleTask) => {
    if (!accessToken || !activeListId) return;
    setConfirmState({
      open: true,
      title: 'حذف تسک از Google Tasks؟',
      description: `تسک «${task.title}» به صورت دائمی از لیست Google Tasks شما حذف می‌شود. این عمل قابل بازگشت نیست.`,
      action: async () => {
        const res = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
            activeListId
          )}/tasks/${encodeURIComponent(task.id)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (!res.ok) throw new Error('حذف تسک ناموفق بود.');
        await loadTasks(accessToken, activeListId);
        onNotify('تسک حذف شد.', 'success');
      },
    });
  };

  const executeConfirmed = async () => {
    if (!confirmState) return;
    setBusyConfirm(true);
    try {
      await confirmState.action();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در اجرای عملیات.', 'error');
    } finally {
      setBusyConfirm(false);
      setConfirmState(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F7FF]">Google Tasks</h1>
          <p className="mt-1 text-sm text-[#9299AD]">
            مدیریت وظایف تولید و بازبینی
          </p>
        </div>
        <button
          type="button"
          onClick={() => (accessToken ? void loadLists(accessToken) : void handleReconnect())}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141824] px-4 py-2 text-xs font-medium text-[#F5F7FF] hover:border-[#536DFF]/50 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {accessToken ? 'به‌روزرسانی' : 'اتصال Google Tasks'}
        </button>
      </div>

      {!accessToken ? (
        <div className="rounded-2xl bg-[#141824] border border-dashed border-[#536DFF]/40 p-10 text-center space-y-4">
          <p className="text-sm text-[#9299AD] max-w-md mx-auto">
            برای نمایش لیست‌های Google Tasks دسترسی را تأیید کنید.
          </p>
          <button
            type="button"
            onClick={() => void handleReconnect()}
            className="rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            اتصال و دریافت مجوز Google Tasks
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Task Lists Sidebar */}
          <div className="lg:col-span-4 rounded-2xl bg-[#141824] border border-white/[0.07] p-4 space-y-2 h-fit">
            <h2 className="px-2 pb-2 text-xs font-semibold text-[#9299AD]">لیست‌های Google Tasks</h2>
            {taskLists.length === 0 ? (
              <p className="px-2 py-4 text-xs text-[#9299AD]">
                {loading ? 'در حال بارگذاری...' : errorMsg || 'لیستی پیدا نشد.'}
              </p>
            ) : (
              taskLists.map((list) => (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => setActiveListId(list.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-sm transition-colors ${
                    activeListId === list.id
                      ? 'bg-[#536DFF]/20 text-[#F5F7FF] font-semibold'
                      : 'text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF]'
                  }`}
                >
                  <span className="truncate">{list.title}</span>
                </button>
              ))
            )}
          </div>

          {/* Tasks Panel */}
          <div className="lg:col-span-8 space-y-4">
            {errorMsg && (
              <div className="rounded-xl bg-[#FF6B7A]/10 border border-[#FF6B7A]/30 p-3.5 text-xs text-[#FF6B7A] flex items-center justify-between gap-3">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => void handleReconnect()}
                  className="shrink-0 underline font-medium"
                >
                  تأیید مجدد
                </button>
              </div>
            )}

            <form
              onSubmit={handleAddTask}
              className="rounded-2xl bg-[#141824] border border-white/[0.07] p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="عنوان وظیفه جدید (مثلاً: تأیید نهایی استوری بیل مکانیکی)..."
                className="flex-1 rounded-xl bg-[#0B0D14] border border-white/10 px-3.5 py-2 text-sm text-[#F5F7FF]"
              />
              <input
                type="text"
                value={newTaskNotes}
                onChange={(e) => setNewTaskNotes(e.target.value)}
                placeholder="یادداشت (اختیاری)"
                className="sm:w-48 rounded-xl bg-[#0B0D14] border border-white/10 px-3 py-2 text-xs text-[#F5F7FF]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#536DFF] hover:bg-[#647BFF] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                افزودن
              </button>
            </form>

            <div className="rounded-2xl bg-[#141824] border border-white/[0.07] divide-y divide-white/[0.06]">
              {tasks.length === 0 ? (
                <p className="p-8 text-center text-xs text-[#9299AD]">
                  {loading ? 'در حال دریافت وظایف...' : 'هیچ تسکی در این لیست ثبت نشده است.'}
                </p>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 p-4 hover:bg-white/[0.02]"
                  >
                    <button
                      type="button"
                      onClick={() => requestToggleTask(task)}
                      className="flex items-start gap-3 text-right min-w-0 flex-1"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="h-5 w-5 text-[#35D6C5] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-[#9299AD] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            task.status === 'completed'
                              ? 'line-through text-[#9299AD]'
                              : 'text-[#F5F7FF]'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.notes && (
                          <p className="mt-0.5 text-xs text-[#9299AD] truncate">{task.notes}</p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteTask(task)}
                      className="rounded-lg p-1.5 text-[#9299AD] hover:bg-[#FF6B7A]/10 hover:text-[#FF6B7A]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState?.open)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel="بله، اعمال شود"
        danger={Boolean(confirmState?.title.includes('حذف'))}
        busy={busyConfirm}
        onConfirm={() => void executeConfirmed()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
