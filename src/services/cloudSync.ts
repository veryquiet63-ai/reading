import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ALL_CONSONANTS } from '../data/khmerLessons';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccessRequest,
  AccessStatus,
  AudioMode,
  CloudAppPreferences,
  CustomAudioItem,
  CustomAudioKind,
  ReadingLesson,
  TapBlendMode,
  VocabCategory,
  VocabItem,
} from '../types/reading';
import { DEFAULT_POINTER_CONFIG, normalizePointerConfig } from '../utils/pointerConfig';

export const ADMIN_EMAIL = 'veryquiet63@gmail.com';
export const DEFAULT_TABLE_FOUR_CHARS = ['ក', 'ខ', 'ច', 'ឆ'];
const PREFS_DOC_ID = 'preferences';
const VALID_CONSONANT_SET = new Set(ALL_CONSONANTS.map((c) => c.char));

export function isAdminUser(user: User | null): boolean {
  if (!user?.email) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL && user.emailVerified !== false;
}

function clampStringList(list: string[], maxItems: number): string[] {
  return Array.from(new Set(list))
    .filter((item) => typeof item === 'string' && item.length > 0 && item.length <= 128)
    .slice(0, maxItems);
}

function clampStars(stars: number): number {
  if (!Number.isFinite(stars)) return 0;
  return Math.min(1000000, Math.max(0, Math.floor(stars)));
}

export function normalizeAudioMode(raw: unknown): AudioMode {
  return raw === 'both' || raw === 'voice' || raw === 'chime' || raw === 'mute'
    ? raw
    : 'both';
}

export function normalizeTapBlendMode(raw: unknown): TapBlendMode {
  return raw === 'manual' || raw === 'auto-from-c' || raw === 'auto-on-v'
    ? raw
    : 'manual';
}

export function normalizeTableFourChars(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const clean = raw.filter(
      (ch): ch is string => typeof ch === 'string' && VALID_CONSONANT_SET.has(ch)
    );
    if (clean.length === 4) {
      return clean;
    }
  }
  return [...DEFAULT_TABLE_FOUR_CHARS];
}

export function normalizeAppPreferences(raw: unknown): CloudAppPreferences {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    audioMode: normalizeAudioMode(data.audioMode),
    tableConsonantChars: normalizeTableFourChars(data.tableConsonantChars),
    tapBlendMode: normalizeTapBlendMode(data.tapBlendMode),
    pointerConfig: normalizePointerConfig(data.pointerConfig ?? DEFAULT_POINTER_CONFIG),
  };
}

function toMillis(val: unknown): number | undefined {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

function mapAccessRequest(id: string, data: Record<string, unknown>): AccessRequest {
  const rawStatus = data.status;
  const status: AccessStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
  return {
    uid: typeof data.uid === 'string' ? data.uid : id,
    email: typeof data.email === 'string' ? data.email : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
    note: typeof data.note === 'string' ? data.note : '',
    status,
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function sortAccessRequests(items: AccessRequest[]): AccessRequest[] {
  const rank: Record<AccessStatus, number> = {
    pending: 0,
    rejected: 1,
    approved: 2,
  };
  return [...items].sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) {
      return rank[a.status] - rank[b.status];
    }
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });
}

function mapCustomLessons(docs: QueryDocumentSnapshot[]): ReadingLesson[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        lesson: {
          id: d.id,
          title: String(data.title || ''),
          subtitle: String(data.subtitle || ''),
          isCustom: true,
          rows: Array.isArray(data.rows) ? data.rows : [],
        } as ReadingLesson,
        createdAtMs: toMillis(data.createdAt) ?? 0,
      };
    })
    .sort((a, b) => {
      if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
      return a.lesson.id.localeCompare(b.lesson.id);
    })
    .map((entry) => entry.lesson);
}

function mapCustomVocab(docs: QueryDocumentSnapshot[]): VocabItem[] {
  return docs
    .map((d) => {
      const data = d.data();
      return {
        item: {
          id: d.id,
          word: String(data.word || ''),
          readingHint: String(data.readingHint || ''),
          category: (data.category as VocabCategory) || 'ផ្សេងៗ',
          imageDataUrl:
            typeof data.imageDataUrl === 'string' && data.imageDataUrl.length > 0
              ? data.imageDataUrl
              : undefined,
          audioDataUrl:
            typeof data.audioDataUrl === 'string' && data.audioDataUrl.length > 0
              ? data.audioDataUrl
              : undefined,
        } as VocabItem,
        createdAtMs: toMillis(data.createdAt) ?? 0,
      };
    })
    .sort((a, b) => {
      if (a.createdAtMs !== b.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return a.item.id.localeCompare(b.item.id);
    })
    .map((entry) => entry.item);
}

function mapCustomAudio(docs: QueryDocumentSnapshot[]): CustomAudioItem[] {
  return docs
    .map((d) => {
      const data = d.data();
      const kind: CustomAudioKind =
        data.kind === 'consonant' || data.kind === 'vowel' ? data.kind : 'syllable';
      return {
        id: d.id,
        kind,
        text: String(data.text || ''),
        audioDataUrl: String(data.audioDataUrl || ''),
      };
    })
    .filter((item) => item.text.length > 0 && item.audioDataUrl.length > 0);
}

function mapUserProgress(data: Record<string, unknown>): {
  completedRowIds: string[];
  hiddenVocabIds: string[];
  totalStars: number;
} {
  const cloudRows = Array.isArray(data.completedRowIds)
    ? (data.completedRowIds as string[])
    : [];
  const cloudHidden = Array.isArray(data.hiddenVocabIds)
    ? (data.hiddenVocabIds as string[])
    : [];
  const cloudStars = typeof data.totalStars === 'number' ? data.totalStars : 0;
  return {
    completedRowIds: clampStringList(cloudRows, 500),
    hiddenVocabIds: clampStringList(cloudHidden, 100),
    totalStars: clampStars(cloudStars),
  };
}

function reportListenerError(
  error: unknown,
  operationType: OperationType,
  path: string,
  onError?: (err: unknown) => void
): void {
  try {
    handleFirestoreError(error, operationType, path);
  } catch (wrapped) {
    onError?.(wrapped);
  }
}

export async function fetchMyAccessRequest(uid: string): Promise<AccessRequest | null> {
  const path = `accessRequests/${uid}`;
  const docRef = doc(db, 'accessRequests', uid);
  try {
    let snap;
    try {
      snap = await getDocFromServer(docRef);
    } catch (serverErr) {
      const msg = serverErr instanceof Error ? serverErr.message : String(serverErr);
      if (
        msg.includes('offline') ||
        msg.includes('Failed to get document because the client is offline')
      ) {
        snap = await getDoc(docRef);
      } else {
        throw serverErr;
      }
    }
    if (!snap.exists()) return null;
    return mapAccessRequest(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeMyAccessRequest(
  uid: string,
  onUpdate: (req: AccessRequest | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `accessRequests/${uid}`;
  return onSnapshot(
    doc(db, 'accessRequests', uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        onUpdate(mapAccessRequest(snap.id, snap.data() as Record<string, unknown>));
      }
    },
    (error) => reportListenerError(error, OperationType.GET, path, onError)
  );
}

export async function submitOrUpdateAccessRequest(
  user: User,
  note: string,
  knownExisting?: AccessRequest | null
): Promise<AccessRequest> {
  const path = `accessRequests/${user.uid}`;
  const docRef = doc(db, 'accessRequests', user.uid);
  const cleanNote = note.trim().slice(0, 200);
  const cleanName = (user.displayName || '').slice(0, 100);
  const cleanPhoto = (user.photoURL || '').slice(0, 500);
  const cleanEmail = (user.email || '').slice(0, 200);

  try {
    let current: AccessRequest | null = knownExisting === undefined ? null : knownExisting;
    if (knownExisting === undefined) {
      const existing = await getDoc(docRef);
      current = existing.exists()
        ? mapAccessRequest(existing.id, existing.data() as Record<string, unknown>)
        : null;
    }

    if (current) {
      if (current.status === 'approved') {
        return current;
      }
      await updateDoc(docRef, {
        displayName: cleanName,
        photoURL: cleanPhoto,
        note: cleanNote,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
      return {
        ...current,
        displayName: cleanName,
        photoURL: cleanPhoto,
        note: cleanNote,
        status: 'pending',
        updatedAtMs: Date.now(),
      };
    }

    await setDoc(docRef, {
      uid: user.uid,
      email: cleanEmail,
      displayName: cleanName,
      photoURL: cleanPhoto,
      note: cleanNote,
      status: 'pending',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      email: cleanEmail,
      displayName: cleanName,
      photoURL: cleanPhoto,
      note: cleanNote,
      status: 'pending',
      reviewedBy: '',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllAccessRequests(): Promise<AccessRequest[]> {
  const path = 'accessRequests';
  try {
    const snap = await getDocs(query(collection(db, 'accessRequests'), limit(100)));
    const items = snap.docs.map((d) =>
      mapAccessRequest(d.id, d.data() as Record<string, unknown>)
    );
    return sortAccessRequests(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllAccessRequests(
  onUpdate: (items: AccessRequest[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'accessRequests';
  return onSnapshot(
    query(collection(db, 'accessRequests'), limit(100)),
    (snap) => {
      const items = snap.docs.map((d) =>
        mapAccessRequest(d.id, d.data() as Record<string, unknown>)
      );
      onUpdate(sortAccessRequests(items));
    },
    (error) => reportListenerError(error, OperationType.LIST, path, onError)
  );
}

export async function reviewAccessRequest(
  targetUid: string,
  status: AccessStatus,
  adminEmail: string
): Promise<void> {
  const path = `accessRequests/${targetUid}`;
  try {
    await updateDoc(doc(db, 'accessRequests', targetUid), {
      status,
      reviewedBy: adminEmail.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccessRequestDoc(targetUid: string): Promise<void> {
  const path = `accessRequests/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'accessRequests', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CloudUserBundle {
  completedRowIds: string[];
  hiddenVocabIds: string[];
  totalStars: number;
  customLessons: ReadingLesson[];
  customVocab: VocabItem[];
  customAudio: CustomAudioItem[];
  preferences?: CloudAppPreferences;
}

export async function ensureAndLoadCloudUser(
  user: User,
  localFallback: CloudUserBundle,
  options?: { canSeedFromLocal?: boolean }
): Promise<CloudUserBundle> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const lessonsPath = `users/${uid}/customLessons`;
  const vocabPath = `users/${uid}/customVocab`;
  const audioPath = `users/${uid}/customAudio`;
  const prefsPath = `users/${uid}/appSettings/${PREFS_DOC_ID}`;
  const prefsRef = doc(db, 'users', uid, 'appSettings', PREFS_DOC_ID);

  // Run all 5 initial Firestore reads concurrently
  const [userSnap, lessonsSnap, vocabSnap, audioSnap, prefsSnap] = await Promise.all([
    getDoc(userRef).catch((error) => handleFirestoreError(error, OperationType.GET, userPath)),
    getDocs(
      query(collection(db, 'users', uid, 'customLessons'), where('ownerId', '==', uid), limit(50))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, lessonsPath)),
    getDocs(
      query(collection(db, 'users', uid, 'customVocab'), where('ownerId', '==', uid), limit(100))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, vocabPath)),
    getDocs(
      query(collection(db, 'users', uid, 'customAudio'), where('ownerId', '==', uid), limit(1000))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, audioPath)),
    getDoc(prefsRef).catch((error) => handleFirestoreError(error, OperationType.GET, prefsPath)),
  ]);

  const canSeedFromLocal = options?.canSeedFromLocal !== false;

  if (!userSnap.exists()) {
    const completedRowIds = canSeedFromLocal
      ? clampStringList(localFallback.completedRowIds, 500)
      : [];
    const hiddenVocabIds = canSeedFromLocal
      ? clampStringList(localFallback.hiddenVocabIds, 100)
      : [];
    const totalStars = canSeedFromLocal ? clampStars(localFallback.totalStars) : 0;

    try {
      await setDoc(userRef, {
        uid,
        displayName: (user.displayName || '').slice(0, 100),
        email: (user.email || '').slice(0, 200),
        photoURL: (user.photoURL || '').slice(0, 500),
        completedRowIds,
        hiddenVocabIds,
        totalStars,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    const seedPrefs = normalizeAppPreferences(localFallback.preferences);
    const seedWrites: Promise<unknown>[] = [];

    if (!prefsSnap.exists()) {
      seedWrites.push(saveUserPreferencesDoc(uid, seedPrefs, { knownNew: true }));
    }

    const cloudLessons = mapCustomLessons(lessonsSnap.docs);
    const cloudVocab = mapCustomVocab(vocabSnap.docs);
    const cloudAudio = mapCustomAudio(audioSnap.docs);

    if (canSeedFromLocal) {
      const cloudLessonIds = new Set(cloudLessons.map((l) => l.id));
      localFallback.customLessons.forEach((localLesson) => {
        if (!cloudLessonIds.has(localLesson.id)) {
          cloudLessons.push(localLesson);
          seedWrites.push(saveCustomLessonDoc(uid, localLesson, { knownNew: true }));
        }
      });

      const hiddenSet = new Set(hiddenVocabIds);
      const cloudVocabIds = new Set(cloudVocab.map((v) => v.id));
      localFallback.customVocab.forEach((localVocab) => {
        if (!hiddenSet.has(localVocab.id) && !cloudVocabIds.has(localVocab.id)) {
          cloudVocab.push(localVocab);
          seedWrites.push(saveCustomVocabDoc(uid, localVocab, { knownNew: true }));
        }
      });

      const cloudAudioIds = new Set(cloudAudio.map((a) => a.id));
      localFallback.customAudio.forEach((localAudio) => {
        if (!cloudAudioIds.has(localAudio.id)) {
          cloudAudio.push(localAudio);
          seedWrites.push(saveCustomAudioDoc(uid, localAudio, { knownNew: true }));
        }
      });
    }

    if (seedWrites.length > 0) {
      await Promise.all(seedWrites);
    }

    return {
      completedRowIds,
      hiddenVocabIds,
      totalStars,
      customLessons: cloudLessons,
      customVocab: cloudVocab.filter((v) => !hiddenVocabIds.includes(v.id)),
      customAudio: cloudAudio,
      preferences: prefsSnap.exists()
        ? normalizeAppPreferences(prefsSnap.data())
        : seedPrefs,
    };
  }

  // Existing cloud account (including Admin across multiple devices):
  // Cloud is strictly authoritative so deletions and resets on one device
  // are never overwritten or resurrected by another device's localStorage cache.
  const progress = mapUserProgress(userSnap.data() as Record<string, unknown>);
  const hiddenSet = new Set(progress.hiddenVocabIds);
  const cloudLessons = mapCustomLessons(lessonsSnap.docs);
  const cloudVocab = mapCustomVocab(vocabSnap.docs).filter((v) => !hiddenSet.has(v.id));
  const cloudAudio = mapCustomAudio(audioSnap.docs);

  let preferences: CloudAppPreferences;
  if (prefsSnap.exists()) {
    preferences = normalizeAppPreferences(prefsSnap.data());
  } else {
    preferences = normalizeAppPreferences(localFallback.preferences);
    await saveUserPreferencesDoc(uid, preferences, { knownNew: true });
  }

  return {
    ...progress,
    customLessons: cloudLessons,
    customVocab: cloudVocab,
    customAudio: cloudAudio,
    preferences,
  };
}

export interface CloudUserSyncCallbacks {
  onProgress: (progress: {
    completedRowIds: string[];
    hiddenVocabIds: string[];
    totalStars: number;
  }) => void;
  onLessons: (lessons: ReadingLesson[]) => void;
  onVocab: (vocab: VocabItem[]) => void;
  onAudio: (audio: CustomAudioItem[]) => void;
  onPreferences: (prefs: CloudAppPreferences) => void;
  onError?: (err: unknown) => void;
}

export function subscribeCloudUserSync(
  uid: string,
  callbacks: CloudUserSyncCallbacks
): Unsubscribe {
  const userPath = `users/${uid}`;
  const lessonsPath = `users/${uid}/customLessons`;
  const vocabPath = `users/${uid}/customVocab`;
  const audioPath = `users/${uid}/customAudio`;
  const prefsPath = `users/${uid}/appSettings/${PREFS_DOC_ID}`;

  const unsubUser = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      callbacks.onProgress(mapUserProgress(snap.data() as Record<string, unknown>));
    },
    (error) => reportListenerError(error, OperationType.GET, userPath, callbacks.onError)
  );

  const unsubLessons = onSnapshot(
    query(collection(db, 'users', uid, 'customLessons'), where('ownerId', '==', uid), limit(50)),
    (snap) => {
      callbacks.onLessons(mapCustomLessons(snap.docs));
    },
    (error) => reportListenerError(error, OperationType.LIST, lessonsPath, callbacks.onError)
  );

  const unsubVocab = onSnapshot(
    query(collection(db, 'users', uid, 'customVocab'), where('ownerId', '==', uid), limit(100)),
    (snap) => {
      callbacks.onVocab(mapCustomVocab(snap.docs));
    },
    (error) => reportListenerError(error, OperationType.LIST, vocabPath, callbacks.onError)
  );

  const unsubAudio = onSnapshot(
    query(collection(db, 'users', uid, 'customAudio'), where('ownerId', '==', uid), limit(1000)),
    (snap) => {
      callbacks.onAudio(mapCustomAudio(snap.docs));
    },
    (error) => reportListenerError(error, OperationType.LIST, audioPath, callbacks.onError)
  );

  const unsubPrefs = onSnapshot(
    doc(db, 'users', uid, 'appSettings', PREFS_DOC_ID),
    (snap) => {
      if (!snap.exists()) return;
      callbacks.onPreferences(normalizeAppPreferences(snap.data()));
    },
    (error) => reportListenerError(error, OperationType.GET, prefsPath, callbacks.onError)
  );

  return () => {
    unsubUser();
    unsubLessons();
    unsubVocab();
    unsubAudio();
    unsubPrefs();
  };
}

function buildSanitizedPreferencesPayload(prefs: CloudAppPreferences) {
  const normalized = normalizeAppPreferences(prefs);
  const { customImageDataUrl, ...pointerWithoutImage } = normalized.pointerConfig;
  const sanitizedPointer = {
    ...pointerWithoutImage,
    ...(customImageDataUrl ? { customImageDataUrl: customImageDataUrl.slice(0, 250000) } : {}),
  };

  return {
    audioMode: normalized.audioMode,
    tableConsonantChars: normalized.tableConsonantChars,
    tapBlendMode: normalized.tapBlendMode,
    pointerConfig: sanitizedPointer,
  };
}

export async function saveUserPreferencesDoc(
  uid: string,
  prefs: CloudAppPreferences,
  options?: { knownNew?: boolean; knownExists?: boolean }
): Promise<void> {
  const path = `users/${uid}/appSettings/${PREFS_DOC_ID}`;
  const docRef = doc(db, 'users', uid, 'appSettings', PREFS_DOC_ID);
  const payload = buildSanitizedPreferencesPayload(prefs);

  try {
    if (options?.knownExists) {
      try {
        await updateDoc(docRef, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code !== 'not-found') throw err;
      }
    }

    if (options?.knownNew) {
      await setDoc(docRef, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProgressDoc(
  user: User,
  completedRowIds: string[],
  hiddenVocabIds: string[],
  totalStars: number
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      displayName: (user.displayName || '').slice(0, 100),
      email: (user.email || '').slice(0, 200),
      photoURL: (user.photoURL || '').slice(0, 500),
      completedRowIds: clampStringList(completedRowIds, 500),
      hiddenVocabIds: clampStringList(hiddenVocabIds, 100),
      totalStars: clampStars(totalStars),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCustomLessonDoc(
  uid: string,
  lesson: ReadingLesson,
  options?: { knownNew?: boolean }
): Promise<void> {
  const path = `users/${uid}/customLessons/${lesson.id}`;
  const docRef = doc(db, 'users', uid, 'customLessons', lesson.id);
  const sanitizedRows = lesson.rows.slice(0, 12).map((row) => ({
    id: row.id.slice(0, 128),
    syllables: row.syllables.slice(0, 8),
    pictureId: row.pictureId.slice(0, 128),
  }));

  try {
    const existing = options?.knownNew ? null : await getDoc(docRef);
    if (existing?.exists()) {
      await updateDoc(docRef, {
        title: lesson.title.slice(0, 80),
        subtitle: lesson.subtitle.slice(0, 160),
        rows: sanitizedRows,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        title: lesson.title.slice(0, 80),
        subtitle: lesson.subtitle.slice(0, 160),
        rows: sanitizedRows,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomLessonDoc(
  uid: string,
  lessonId: string
): Promise<void> {
  const path = `users/${uid}/customLessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customLessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomVocabDoc(
  uid: string,
  item: VocabItem,
  options?: { knownNew?: boolean }
): Promise<void> {
  const path = `users/${uid}/customVocab/${item.id}`;
  const docRef = doc(db, 'users', uid, 'customVocab', item.id);
  const payload = {
    word: item.word.slice(0, 80),
    readingHint: (item.readingHint || '').slice(0, 120),
    category: item.category.slice(0, 40),
    imageDataUrl: (item.imageDataUrl || '').slice(0, 250000),
    audioDataUrl: (item.audioDataUrl || '').slice(0, 350000),
  };

  try {
    const existing = options?.knownNew ? null : await getDoc(docRef);
    if (existing?.exists()) {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomVocabDoc(
  uid: string,
  vocabId: string
): Promise<void> {
  const path = `users/${uid}/customVocab/${vocabId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customVocab', vocabId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomAudioDoc(
  uid: string,
  item: CustomAudioItem,
  options?: { knownNew?: boolean }
): Promise<void> {
  const path = `users/${uid}/customAudio/${item.id}`;
  const docRef = doc(db, 'users', uid, 'customAudio', item.id);
  const payload = {
    kind: item.kind,
    text: item.text.slice(0, 60),
    audioDataUrl: item.audioDataUrl.slice(0, 350000),
  };

  try {
    const existing = options?.knownNew ? null : await getDoc(docRef);
    if (existing?.exists()) {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomAudioDoc(
  uid: string,
  audioId: string
): Promise<void> {
  const path = `users/${uid}/customAudio/${audioId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customAudio', audioId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
