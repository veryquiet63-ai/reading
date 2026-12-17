import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccessRequest,
  AccessStatus,
  CustomAudioItem,
  CustomAudioKind,
  ReadingLesson,
  VocabCategory,
  VocabItem,
} from '../types/reading';

export const ADMIN_EMAIL = 'veryquiet63@gmail.com';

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

function toMillis(val: unknown): number | undefined {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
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

export async function fetchMyAccessRequest(uid: string): Promise<AccessRequest | null> {
  const path = `accessRequests/${uid}`;
  const docRef = doc(db, 'accessRequests', uid);
  try {
    let snap;
    try {
      snap = await getDocFromServer(docRef);
    } catch (serverErr) {
      const msg = serverErr instanceof Error ? serverErr.message : String(serverErr);
      if (msg.includes('offline') || msg.includes('Failed to get document because the client is offline')) {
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
    const rank: Record<AccessStatus, number> = {
      pending: 0,
      rejected: 1,
      approved: 2,
    };
    return items.sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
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
}

export async function ensureAndLoadCloudUser(
  user: User,
  localFallback: CloudUserBundle
): Promise<CloudUserBundle> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const lessonsPath = `users/${uid}/customLessons`;
  const vocabPath = `users/${uid}/customVocab`;
  const audioPath = `users/${uid}/customAudio`;

  let completedRowIds = clampStringList(localFallback.completedRowIds, 500);
  let hiddenVocabIds = clampStringList(localFallback.hiddenVocabIds, 100);
  let totalStars = clampStars(localFallback.totalStars);

  // Run all 4 initial Firestore reads concurrently instead of serially
  const [userSnap, lessonsSnap, vocabSnap, audioSnap] = await Promise.all([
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
  ]);

  const parallelWrites: Promise<unknown>[] = [];

  if (!userSnap.exists()) {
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
  } else {
    const data = userSnap.data();
    const cloudRows = Array.isArray(data.completedRowIds)
      ? (data.completedRowIds as string[])
      : [];
    const cloudHidden = Array.isArray(data.hiddenVocabIds)
      ? (data.hiddenVocabIds as string[])
      : [];
    const cloudStars = typeof data.totalStars === 'number' ? data.totalStars : 0;

    completedRowIds = clampStringList([...cloudRows, ...completedRowIds], 500);
    hiddenVocabIds = clampStringList([...cloudHidden, ...localFallback.hiddenVocabIds], 100);
    totalStars = clampStars(Math.max(cloudStars, totalStars));

    if (hiddenVocabIds.length > cloudHidden.length) {
      parallelWrites.push(
        updateDoc(userRef, {
          hiddenVocabIds,
          updatedAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.UPDATE, userPath))
      );
    }
  }

  const cloudLessons: ReadingLesson[] = lessonsSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      title: String(data.title || ''),
      subtitle: String(data.subtitle || ''),
      isCustom: true,
      rows: Array.isArray(data.rows) ? data.rows : [],
    };
  });

  const hiddenSet = new Set(hiddenVocabIds);
  const cloudVocab: VocabItem[] = vocabSnap.docs
    .map((d) => {
      const data = d.data();
      return {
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
      };
    })
    .filter((v) => !hiddenSet.has(v.id));

  const cloudAudio: CustomAudioItem[] = audioSnap.docs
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

  // Merge any local-only custom lessons/vocab/audio in parallel without extra getDoc checks
  const cloudLessonIds = new Set(cloudLessons.map((l) => l.id));
  localFallback.customLessons.forEach((localLesson) => {
    if (!cloudLessonIds.has(localLesson.id)) {
      cloudLessons.push(localLesson);
      parallelWrites.push(saveCustomLessonDoc(uid, localLesson, { knownNew: true }));
    }
  });

  const cloudVocabIds = new Set(cloudVocab.map((v) => v.id));
  localFallback.customVocab.forEach((localVocab) => {
    if (!hiddenSet.has(localVocab.id) && !cloudVocabIds.has(localVocab.id)) {
      cloudVocab.push(localVocab);
      parallelWrites.push(saveCustomVocabDoc(uid, localVocab, { knownNew: true }));
    }
  });

  const cloudAudioIds = new Set(cloudAudio.map((a) => a.id));
  localFallback.customAudio.forEach((localAudio) => {
    if (!cloudAudioIds.has(localAudio.id)) {
      cloudAudio.push(localAudio);
      parallelWrites.push(saveCustomAudioDoc(uid, localAudio, { knownNew: true }));
    }
  });

  if (parallelWrites.length > 0) {
    await Promise.all(parallelWrites);
  }

  return {
    completedRowIds,
    hiddenVocabIds,
    totalStars,
    customLessons: cloudLessons,
    customVocab: cloudVocab,
    customAudio: cloudAudio,
  };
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

