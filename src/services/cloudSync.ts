import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ReadingLesson, VocabCategory, VocabItem } from '../types/reading';

function clampStringList(list: string[], maxItems: number): string[] {
  return Array.from(new Set(list))
    .filter((item) => typeof item === 'string' && item.length > 0 && item.length <= 128)
    .slice(0, maxItems);
}

function clampStars(stars: number): number {
  if (!Number.isFinite(stars)) return 0;
  return Math.min(1000000, Math.max(0, Math.floor(stars)));
}

export interface CloudUserBundle {
  completedRowIds: string[];
  hiddenVocabIds: string[];
  totalStars: number;
  customLessons: ReadingLesson[];
  customVocab: VocabItem[];
}

export async function ensureAndLoadCloudUser(
  user: User,
  localFallback: CloudUserBundle
): Promise<CloudUserBundle> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let completedRowIds = clampStringList(localFallback.completedRowIds, 500);
  let hiddenVocabIds = clampStringList(localFallback.hiddenVocabIds, 100);
  let totalStars = clampStars(localFallback.totalStars);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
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
    } else {
      const data = snap.data();
      const cloudRows = Array.isArray(data.completedRowIds)
        ? (data.completedRowIds as string[])
        : [];
      const cloudHidden = Array.isArray(data.hiddenVocabIds)
        ? (data.hiddenVocabIds as string[])
        : [];
      const cloudStars = typeof data.totalStars === 'number' ? data.totalStars : 0;

      completedRowIds = clampStringList([...cloudRows, ...completedRowIds], 500);
      hiddenVocabIds = clampStringList([...cloudHidden], 100);
      totalStars = clampStars(Math.max(cloudStars, totalStars));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  // Load customLessons subcollection (bounded query with ownerId filter)
  const lessonsPath = `users/${uid}/customLessons`;
  let cloudLessons: ReadingLesson[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'customLessons'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    cloudLessons = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        subtitle: String(data.subtitle || ''),
        isCustom: true,
        rows: Array.isArray(data.rows) ? data.rows : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, lessonsPath);
  }

  // Load customVocab subcollection (bounded query with ownerId filter)
  const vocabPath = `users/${uid}/customVocab`;
  let cloudVocab: VocabItem[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'customVocab'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    cloudVocab = snap.docs.map((d) => {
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
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, vocabPath);
  }

  // Merge any local-only custom lessons/vocab created before signing in
  const cloudLessonIds = new Set(cloudLessons.map((l) => l.id));
  for (const localLesson of localFallback.customLessons) {
    if (!cloudLessonIds.has(localLesson.id)) {
      await saveCustomLessonDoc(uid, localLesson);
      cloudLessons.push(localLesson);
    }
  }

  const cloudVocabIds = new Set(cloudVocab.map((v) => v.id));
  for (const localVocab of localFallback.customVocab) {
    if (!cloudVocabIds.has(localVocab.id)) {
      await saveCustomVocabDoc(uid, localVocab);
      cloudVocab.push(localVocab);
    }
  }

  return {
    completedRowIds,
    hiddenVocabIds,
    totalStars,
    customLessons: cloudLessons,
    customVocab: cloudVocab,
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
  lesson: ReadingLesson
): Promise<void> {
  const path = `users/${uid}/customLessons/${lesson.id}`;
  const docRef = doc(db, 'users', uid, 'customLessons', lesson.id);
  const sanitizedRows = lesson.rows.slice(0, 12).map((row) => ({
    id: row.id.slice(0, 128),
    syllables: row.syllables.slice(0, 8),
    pictureId: row.pictureId.slice(0, 128),
  }));

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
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
  item: VocabItem
): Promise<void> {
  const path = `users/${uid}/customVocab/${item.id}`;
  const docRef = doc(db, 'users', uid, 'customVocab', item.id);
  const payload = {
    word: item.word.slice(0, 80),
    readingHint: (item.readingHint || '').slice(0, 120),
    category: item.category.slice(0, 40),
    imageDataUrl: (item.imageDataUrl || '').slice(0, 250000),
  };

  try {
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
