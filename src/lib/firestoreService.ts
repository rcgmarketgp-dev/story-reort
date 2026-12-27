import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDays, formatJalali, getTodayIso } from './jalali';
import {
  AbTestItem,
  BrandVoiceProfile,
  ContentFolder,
  DEMO_IMAGES,
  PublishJob,
  ReferenceDesign,
  ReviewDecision,
  StoryItem,
  StoryReviewItem,
  WorkspaceSetting,
} from '../types/storyflow';

function toIso(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function mapDoc<T>(id: string, data: Record<string, unknown>): T {
  return {
    ...data,
    id,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  } as T;
}

export async function loadAllWorkspaceData(uid: string) {
  const [folders, stories, references, brandVoices, abTests, publishJobs, settings] =
    await Promise.all([
      listFolders(uid),
      listStories(uid),
      listReferences(uid),
      listBrandVoices(uid),
      listAbTests(uid),
      listPublishJobs(uid),
      getWorkspaceSettings(uid),
    ]);
  return { folders, stories, references, brandVoices, abTests, publishJobs, settings };
}

export async function listFolders(uid: string): Promise<ContentFolder[]> {
  try {
    const q = query(collection(db, 'folders'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDoc<ContentFolder>(d.id, d.data()))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'folders');
  }
}

export async function createFolder(
  uid: string,
  payload: Omit<ContentFolder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<ContentFolder> {
  try {
    const ref = await addDoc(collection(db, 'folders'), {
      ownerId: uid,
      title: payload.title.slice(0, 120),
      type: payload.type,
      startDate: payload.startDate,
      endDate: payload.endDate,
      archived: Boolean(payload.archived),
      order: Number(payload.order || 0),
      description: (payload.description || '').slice(0, 500),
      coverThumbnails: (payload.coverThumbnails || []).slice(0, 4),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'folders');
  }
}

export async function updateFolder(
  folderId: string,
  patch: Partial<Pick<ContentFolder, 'title' | 'type' | 'startDate' | 'endDate' | 'archived' | 'order' | 'description' | 'coverThumbnails'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'folders', folderId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `folders/${folderId}`);
  }
}

export async function deleteFolder(folderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'folders', folderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `folders/${folderId}`);
  }
}

export async function listStories(uid: string): Promise<StoryItem[]> {
  try {
    const q = query(collection(db, 'stories'), where('ownerId', '==', uid), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDoc<StoryItem>(d.id, d.data()))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.order ?? 0) - (b.order ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'stories');
  }
}

export async function createStory(
  uid: string,
  payload: Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<StoryItem> {
  try {
    const cleanData: Record<string, unknown> = {
      ownerId: uid,
      folderId: payload.folderId,
      date: payload.date,
      title: payload.title.slice(0, 160),
      headline: (payload.headline || '').slice(0, 180),
      caption: (payload.caption || '').slice(0, 2200),
      ctaText: (payload.ctaText || '').slice(0, 80),
      hashtags: (payload.hashtags || []).slice(0, 20),
      mediaUrl: (payload.mediaUrl || '').slice(0, 1000),
      mediaType: payload.mediaType,
      category: (payload.category || 'عمومی').slice(0, 80),
      tags: (payload.tags || []).slice(0, 12),
      status: payload.status,
      source: payload.source,
      order: Number(payload.order || 0),
      notes: (payload.notes || '').slice(0, 1000),
      scheduledAt: (payload.scheduledAt || '').slice(0, 40),
      watermarkText: (payload.watermarkText || '').slice(0, 80),
      watermarkPosition: payload.watermarkPosition || 'top-left',
      accentColor: (payload.accentColor || '#536DFF').slice(0, 20),
      brandVoiceId: (payload.brandVoiceId || '').slice(0, 128),
      aiModel: (payload.aiModel || '').slice(0, 80),
      unverifiedNotes: (payload.unverifiedNotes || '').slice(0, 1000),
      igMediaId: (payload.igMediaId || '').slice(0, 128),
      igError: (payload.igError || '').slice(0, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'stories'), cleanData);
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'stories');
  }
}

export async function updateStory(
  storyId: string,
  patch: Partial<Omit<StoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `stories/${storyId}`);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stories/${storyId}`);
  }
}

export async function listStoryReviews(
  storyId: string,
  storyOwnerId: string
): Promise<StoryReviewItem[]> {
  try {
    const q = query(
      collection(db, 'stories', storyId, 'reviews'),
      where('storyOwnerId', '==', storyOwnerId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...mapDoc<StoryReviewItem>(d.id, d.data()),
        storyId,
      }))
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `stories/${storyId}/reviews`);
  }
}

export async function submitStoryReview(params: {
  storyId: string;
  storyOwnerId: string;
  authorUid: string;
  authorName: string;
  decision: ReviewDecision;
  comment: string;
}): Promise<StoryReviewItem> {
  const { storyId, storyOwnerId, authorUid, authorName, decision, comment } = params;
  const cleanName = authorName.trim().slice(0, 100) || 'بازبین تیم';
  const cleanComment = comment.trim().slice(0, 1000);
  const reviewRef = doc(collection(db, 'stories', storyId, 'reviews'));
  const storyRef = doc(db, 'stories', storyId);

  const batch = writeBatch(db);
  batch.set(reviewRef, {
    storyOwnerId,
    authorUid,
    authorName: cleanName,
    decision,
    comment: cleanComment,
    createdAt: serverTimestamp(),
  });

  const storyPatch: Record<string, unknown> = {
    lastReviewNote: cleanComment.slice(0, 600),
    lastReviewerName: cleanName,
    updatedAt: serverTimestamp(),
  };
  if (decision === 'needs_revision') {
    storyPatch.status = 'needs_revision';
  } else if (decision === 'approved') {
    storyPatch.status = 'approved';
  }
  batch.update(storyRef, storyPatch);

  try {
    await batch.commit();
    return {
      id: reviewRef.id,
      storyId,
      storyOwnerId,
      authorUid,
      authorName: cleanName,
      decision,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stories/${storyId}/reviews`);
  }
}

export async function listReferences(uid: string): Promise<ReferenceDesign[]> {
  try {
    const q = query(collection(db, 'references'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc<ReferenceDesign>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'references');
  }
}

export async function createReference(
  uid: string,
  payload: Omit<ReferenceDesign, 'id' | 'ownerId' | 'createdAt'>
): Promise<ReferenceDesign> {
  try {
    const ref = await addDoc(collection(db, 'references'), {
      ownerId: uid,
      name: payload.name.slice(0, 140),
      category: payload.category.slice(0, 80),
      tags: (payload.tags || []).slice(0, 12),
      colorPalette: (payload.colorPalette || []).slice(0, 6),
      designStyle: (payload.designStyle || '').slice(0, 200),
      layoutNotes: (payload.layoutNotes || '').slice(0, 600),
      typographyNotes: (payload.typographyNotes || '').slice(0, 400),
      imageUrl: payload.imageUrl.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'references');
  }
}

export async function deleteReference(refId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'references', refId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `references/${refId}`);
  }
}

export async function listBrandVoices(uid: string): Promise<BrandVoiceProfile[]> {
  try {
    const q = query(collection(db, 'brandVoices'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc<BrandVoiceProfile>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'brandVoices');
  }
}

export async function createBrandVoice(
  uid: string,
  payload: Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<BrandVoiceProfile> {
  try {
    const ref = await addDoc(collection(db, 'brandVoices'), {
      ownerId: uid,
      name: payload.name.slice(0, 100),
      tonePreset: payload.tonePreset,
      customInstructions: (payload.customInstructions || '').slice(0, 1000),
      defaultHashtags: (payload.defaultHashtags || []).slice(0, 20),
      watermarkText: (payload.watermarkText || '').slice(0, 80),
      watermarkPosition: payload.watermarkPosition,
      watermarkOpacity: Number(payload.watermarkOpacity ?? 0.75),
      bannedPhrases: (payload.bannedPhrases || []).slice(0, 30),
      isDefault: Boolean(payload.isDefault),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'brandVoices');
  }
}

export async function updateBrandVoice(
  voiceId: string,
  patch: Partial<Omit<BrandVoiceProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'brandVoices', voiceId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `brandVoices/${voiceId}`);
  }
}

export async function deleteBrandVoice(voiceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'brandVoices', voiceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `brandVoices/${voiceId}`);
  }
}

export async function listAbTests(uid: string): Promise<AbTestItem[]> {
  try {
    const q = query(collection(db, 'abTests'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc<AbTestItem>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'abTests');
  }
}

export async function createAbTest(
  uid: string,
  payload: Omit<AbTestItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<AbTestItem> {
  try {
    const ref = await addDoc(collection(db, 'abTests'), {
      ownerId: uid,
      title: payload.title.slice(0, 160),
      date: payload.date,
      folderId: payload.folderId,
      storyAId: payload.storyAId,
      storyBId: payload.storyBId,
      windowStart: payload.windowStart,
      windowEnd: payload.windowEnd,
      primaryMetric: payload.primaryMetric,
      status: payload.status,
      winnerStoryId: payload.winnerStoryId || '',
      lastSyncedAt: payload.lastSyncedAt || '',
      insightsStatus: payload.insightsStatus || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'abTests');
  }
}

export async function updateAbTest(
  testId: string,
  patch: Partial<Omit<AbTestItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'abTests', testId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `abTests/${testId}`);
  }
}

export async function deleteAbTest(testId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'abTests', testId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `abTests/${testId}`);
  }
}

export async function listPublishJobs(uid: string): Promise<PublishJob[]> {
  try {
    const q = query(collection(db, 'publishJobs'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc<PublishJob>(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publishJobs');
  }
}

export async function createPublishJob(
  uid: string,
  payload: Omit<PublishJob, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<PublishJob> {
  try {
    const ref = await addDoc(collection(db, 'publishJobs'), {
      ownerId: uid,
      storyId: payload.storyId,
      storyTitle: payload.storyTitle.slice(0, 160),
      scheduledAt: payload.scheduledAt || '',
      status: payload.status,
      attempts: Number(payload.attempts || 0),
      igMediaId: payload.igMediaId || '',
      errorMessage: (payload.errorMessage || '').slice(0, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      id: ref.id,
      ownerId: uid,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'publishJobs');
  }
}

export async function updatePublishJob(
  jobId: string,
  patch: Partial<Omit<PublishJob, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'publishJobs', jobId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `publishJobs/${jobId}`);
  }
}

export async function getWorkspaceSettings(uid: string): Promise<WorkspaceSetting | null> {
  try {
    const q = query(collection(db, 'workspaceSettings'), where('ownerId', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return {
      ...(d.data() as WorkspaceSetting),
      updatedAt: toIso(d.data().updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workspaceSettings');
  }
}

export async function saveWorkspaceSettings(
  uid: string,
  setting: Omit<WorkspaceSetting, 'ownerId' | 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'workspaceSettings', uid),
      {
        ownerId: uid,
        brandName: setting.brandName.slice(0, 100),
        instagramHandle: (setting.instagramHandle || '').slice(0, 60),
        dailyStoryTarget: Number(setting.dailyStoryTarget || 5),
        defaultFolderType: setting.defaultFolderType,
        demoInitialized: Boolean(setting.demoInitialized),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaceSettings/${uid}`);
  }
}

/**
 * Explicit user-initiated starter pack loader (never runs automatically on mount).
 * Creates <= 10 Firestore docs using the 6 generated industrial 9:16 images for RCG.
 */
export async function loadRcgStarterPack(uid: string): Promise<void> {
  const today = getTodayIso();
  const batch = writeBatch(db);

  const weeklyFolderRef = doc(collection(db, 'folders'));
  batch.set(weeklyFolderRef, {
    ownerId: uid,
    title: `کمپین هفتگی ماشین‌آلات سنگین — ${formatJalali(today)}`,
    type: 'weekly',
    startDate: today,
    endDate: addDays(today, 6),
    archived: false,
    order: 0,
    description: 'معرفی بیل مکانیکی، برش لیزر CNC و کمپرسورهای صنعتی گروه تجاری رضایی (RCG)',
    coverThumbnails: [
      DEMO_IMAGES.excavator,
      DEMO_IMAGES.cnc,
      DEMO_IMAGES.forklift,
      DEMO_IMAGES.generator,
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const biweeklyFolderRef = doc(collection(db, 'folders'));
  batch.set(biweeklyFolderRef, {
    ownerId: uid,
    title: 'پوشه دوهفته‌ای تجهیزات انبار و نیرو',
    type: 'biweekly',
    startDate: addDays(today, -3),
    endDate: addDays(today, 10),
    archived: false,
    order: 1,
    description: 'لیفتراک‌های برقی، دیزل‌ژنراتورها و راهنمای خرید سازمانی',
    coverThumbnails: [DEMO_IMAGES.forklift, DEMO_IMAGES.generator, DEMO_IMAGES.compressor],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const sampleStories = [
    {
      folderId: weeklyFolderRef.id,
      date: today,
      title: 'بیل مکانیکی هیدرولیک — معرفی قدرت عملیاتی',
      headline: 'قدرت بی‌وقفه در پروژه‌های سنگین معدنی',
      caption: 'مجهز به سیستم هیدرولیک پیشرفته برای بهره‌وری حداکثری در شرایط سخت معدن. برای دریافت کاتالوگ فنی با تیم RCG در دایرکت در تماس باشید.',
      ctaText: 'دریافت کاتالوگ در دایرکت',
      hashtags: ['#RCG', '#ماشین_آلات_سنگین', '#بیل_مکانیکی', '#معدن'],
      mediaUrl: DEMO_IMAGES.excavator,
      mediaType: 'image',
      category: 'ماشین‌آلات راه‌سازی',
      tags: ['فروش', 'معرفی'],
      status: 'approved',
      source: 'ai',
      order: 0,
      watermarkText: '@rcg.machinery',
      watermarkPosition: 'top-left',
      accentColor: '#F5B951',
      aiModel: 'gemini-helium',
    },
    {
      folderId: weeklyFolderRef.id,
      date: today,
      title: 'دستگاه برش لیزر CNC — دقت صنعتی',
      headline: 'دقت میکرونی برای خطوط تولید مدرن',
      caption: 'نسل جدید برش لیزر فایبر با سرعت بالا و مصرف بهینه انرژی. مشاوره تخصصی انتخاب توان متناسب با خط تولید شما.',
      ctaText: 'درخواست مشاوره فنی',
      hashtags: ['#CNC', '#برش_لیزر', '#صنعت', '#RCG'],
      mediaUrl: DEMO_IMAGES.cnc,
      mediaType: 'image',
      category: 'ماشین‌آلات صنعتی',
      tags: ['CNC', 'نسخه A'],
      status: 'pending_approval',
      source: 'ai',
      order: 1,
      watermarkText: '@rcg.machinery',
      watermarkPosition: 'top-left',
      accentColor: '#536DFF',
      aiModel: 'gemini-helium',
    },
    {
      folderId: weeklyFolderRef.id,
      date: addDays(today, 1),
      title: 'کمپرسور اسکرو روتاری — فشار پایدار',
      headline: 'هوای فشرده پیوسته برای کارخانه‌های پرتوان',
      caption: 'کمپرسور اسکرو کم‌صدا با راندمان مداوم در شیفت‌های ۲۴ ساعته صنعتی.',
      ctaText: 'بررسی مشخصات فنی',
      hashtags: ['#کمپرسور_اسکرو', '#تجهیزات_کارخانه', '#RCG'],
      mediaUrl: DEMO_IMAGES.compressor,
      mediaType: 'image',
      category: 'تجهیزات هوای فشرده',
      tags: ['کارخانه'],
      status: 'draft',
      source: 'manual',
      order: 0,
      watermarkText: '@rcg.machinery',
      watermarkPosition: 'top-left',
      accentColor: '#35D6C5',
    },
    {
      folderId: biweeklyFolderRef.id,
      date: today,
      title: 'لیفتراک برقی انبار — جابه‌جایی پاک',
      headline: 'مدیریت بی‌صدا و سریع انبارهای مدرن',
      caption: 'گزینه ایده‌آل برای سوله‌های بسته و خطوط توزیع با هزینه نگهداری پایین‌تر.',
      ctaText: 'مشاهده جزئیات',
      hashtags: ['#لیفتراک_برقی', '#لجستیک', '#انبارداری'],
      mediaUrl: DEMO_IMAGES.forklift,
      mediaType: 'image',
      category: 'لجستیک و انبار',
      tags: ['انبار'],
      status: 'approved',
      source: 'manual',
      order: 0,
      watermarkText: '@rcg.machinery',
      watermarkPosition: 'top-left',
      accentColor: '#35D6C5',
    },
    {
      folderId: biweeklyFolderRef.id,
      date: addDays(today, 2),
      title: 'دیزل ژنراتور صنعتی — برق اضطراری مطمئن',
      headline: 'تداوم تولید بدون حتی یک لحظه قطعی برق',
      caption: 'کابین سایلنت صنعتی و کنترل پنل هوشمند جهت حفاظت از تجهیزات حساس.',
      ctaText: 'استعلام موجودی',
      hashtags: ['#دیزل_ژنراتور', '#نیروگاه_صنعتی', '#RCG'],
      mediaUrl: DEMO_IMAGES.generator,
      mediaType: 'image',
      category: 'تجهیزات نیرو',
      tags: ['استعلام'],
      status: 'pending_approval',
      source: 'ai',
      order: 0,
      watermarkText: '@rcg.machinery',
      watermarkPosition: 'top-left',
      accentColor: '#8A5CFF',
      aiModel: 'gemini-helium',
    },
  ];

  for (const s of sampleStories) {
    const sRef = doc(collection(db, 'stories'));
    batch.set(sRef, {
      ownerId: uid,
      ...s,
      notes: '',
      scheduledAt: '',
      brandVoiceId: '',
      unverifiedNotes: '',
      igMediaId: '',
      igError: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const refDesignDoc = doc(collection(db, 'references'));
  batch.set(refDesignDoc, {
    ownerId: uid,
    name: 'سبک ادیتوریال صنعتی تیره',
    category: 'پوستر معرفی محصول',
    tags: ['تیره', 'مهندسی', 'مدرن'],
    colorPalette: ['#0B0D14', '#536DFF', '#35D6C5', '#F5F7FF'],
    designStyle: 'مینیمال تیره با کنتراست متالیک و فضای منفی عمیق برای تایپوگرافی فارسی',
    layoutNotes: 'تصویر اصلی در مرکز با زاویه مورب، تیتر دوخطی در یک‌سوم پایینی روی گرادینت ملایم',
    typographyNotes: 'تیتر ضخیم سفید با عددهای یکدست و دکمه اقدام شفاف در پایین کادر',
    imageUrl: DEMO_IMAGES.referencePoster,
    createdAt: serverTimestamp(),
  });

  const voiceDoc = doc(collection(db, 'brandVoices'));
  batch.set(voiceDoc, {
    ownerId: uid,
    name: 'صدای رسمی گروه تجاری رضایی (RCG)',
    tonePreset: 'formal_industrial',
    customInstructions: 'از واژگان تخصصی مهندسی دقیق استفاده کن. لحن مطمئن، بی‌اغراق و مناسب مدیران خرید B2B باشد.',
    defaultHashtags: ['#RCG', '#گروه_تجاری_رضایی', '#ماشین_آلات_صنعتی'],
    watermarkText: '@rcg.machinery',
    watermarkPosition: 'top-left',
    watermarkOpacity: 0.75,
    bannedPhrases: ['ارزان‌ترین در ایران', 'صد درصد تضمینی', 'مفت', 'عالی‌ترین'],
    isDefault: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const settingsDoc = doc(db, 'workspaceSettings', uid);
  batch.set(
    settingsDoc,
    {
      ownerId: uid,
      brandName: 'گروه تجاری رضایی (RCG)',
      instagramHandle: '@rcg.machinery',
      dailyStoryTarget: 5,
      defaultFolderType: 'weekly',
      demoInitialized: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'starter_pack_batch');
  }
}
