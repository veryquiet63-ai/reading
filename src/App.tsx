import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BookOpen,
  Cloud,
  Gamepad2,
  Layers,
  LogIn,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  BUILT_IN_VOCABULARY,
  DEFAULT_LESSONS,
  VOCAB_LIST,
} from './data/khmerLessons';
import {
  AccessRequest,
  AccessStatus,
  AppMode,
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  CustomAudioItem,
  CustomAudioKind,
  PointerConfig,
  ReadingLesson,
  TapBlendMode,
  VocabCategory,
  VocabItem,
} from './types/reading';
import { ReadingStage } from './components/ReadingStage';
import { SyllableBlender } from './components/SyllableBlender';
import { QuizGame } from './components/QuizGame';
import { LessonBuilder } from './components/LessonBuilder';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AccessGate, DEFAULT_REQUEST_MESSAGE } from './components/AccessGate';
import { AdminApprovalsModal } from './components/AdminApprovalsModal';
import { AudioInspectorModal } from './components/AudioInspectorModal';
import { PointerCustomizerModal } from './components/PointerCustomizerModal';
import {
  startBackgroundMusic,
  stopBackgroundMusic,
  toCustomAudioId,
} from './utils/audio';
import {
  clampPointerSizePx,
  loadPointerConfig,
  savePointerConfig,
} from './utils/pointerConfig';
import { encodePicToken, isEncodedPicToken } from './utils/rowTokens';
import {
  auth,
  checkGoogleRedirectResult,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  testConnection,
} from './firebase';
import {
  ADMIN_EMAIL,
  deleteAccessRequestDoc,
  deleteCustomAudioDoc,
  deleteCustomLessonDoc,
  deleteCustomVocabDoc,
  ensureAndLoadCloudUser,
  fetchMyAccessRequest,
  isAdminUser,
  listAllAccessRequests,
  normalizeTableFourChars,
  normalizeTapBlendMode,
  reviewAccessRequest,
  saveCustomAudioDoc,
  saveCustomLessonDoc,
  saveCustomVocabDoc,
  saveUserPreferencesDoc,
  saveUserProgressDoc,
  submitOrUpdateAccessRequest,
  subscribeAllAccessRequests,
  subscribeCloudUserSync,
  subscribeMyAccessRequest,
} from './services/cloudSync';

const STORAGE_KEYS = {
  completedRows: 'aan_sabay_completed_rows_v1',
  customLessons: 'aan_sabay_custom_lessons_v1',
  totalStars: 'aan_sabay_total_stars_v1',
  customVocab: 'aan_sabay_custom_vocab_v1',
  customAudio: 'aan_sabay_custom_audio_v1',
  hiddenVocabIds: 'aan_sabay_hidden_vocab_v1',
  pendingNote: 'aan_sabay_pending_request_note_v1',
  pendingAuto: 'aan_sabay_pending_request_auto_v1',
  audioMode: 'aan_sabay_audio_mode_v1',
  tableFourChars: 'khmer_blender_table_4_chars',
  tapBlendMode: 'khmer_blender_tap_mode_v1',
  syncedUid: 'aan_sabay_synced_uid_v1',
};

const NAV_ITEMS: {
  id: AppMode;
  label: string;
  mobileLabel: string;
  icon: typeof BookOpen;
}[] = [
  { id: 'read', label: 'អានរូបភាព', mobileLabel: 'អានរូប', icon: BookOpen },
  { id: 'blend', label: 'ផ្គុំអក្សរ', mobileLabel: 'ផ្គុំអក្សរ', icon: Layers },
  { id: 'quiz', label: 'ល្បែងរករូប', mobileLabel: 'ល្បែង', icon: Gamepad2 },
  { id: 'create', label: 'បង្កើតមេរៀន', mobileLabel: 'បង្កើត', icon: PlusCircle },
];

const BUILT_IN_ID_SET = new Set<string>(Object.keys(BUILT_IN_VOCABULARY));

export default function App() {
  const [mode, setMode] = useState<AppMode>('read');
  const [audioMode, setAudioMode] = useState<AudioMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.audioMode);
      if (saved === 'both' || saved === 'voice' || saved === 'chime' || saved === 'mute') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'both';
  });
  const [bgMusicEnabled, setBgMusicEnabled] = useState(false);
  const [autoPlaySignal] = useState(0);

  // Firebase Auth & Sync State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [isCloudLoaded, setIsCloudLoaded] = useState(false);

  // Admin Approval Gate State
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [accessRequest, setAccessRequest] = useState<AccessRequest | null>(null);
  const [accessBusy, setAccessBusy] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminRequests, setAdminRequests] = useState<AccessRequest[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminBusyUid, setAdminBusyUid] = useState<string | null>(null);
  const [adminError, setAdminError] = useState('');
  const [audioInspectorOpen, setAudioInspectorOpen] = useState(false);
  const [audioInspectorScope, setAudioInspectorScope] =
    useState<AudioInspectorScope>('all');
  const [audioInspectorFocusKey, setAudioInspectorFocusKey] = useState<string | undefined>(
    undefined
  );
  const [audioInspectorVowelFilter, setAudioInspectorVowelFilter] = useState<
    string | undefined
  >(undefined);
  const [audioInspectorSeedSyllables, setAudioInspectorSeedSyllables] = useState<
    string[] | undefined
  >(undefined);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [pointerConfig, setPointerConfig] = useState<PointerConfig>(loadPointerConfig);
  const [pointerModalOpen, setPointerModalOpen] = useState(false);
  const [tableConsonantChars, setTableConsonantChars] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.tableFourChars);
      return saved ? normalizeTableFourChars(JSON.parse(saved)) : normalizeTableFourChars(null);
    } catch {
      return normalizeTableFourChars(null);
    }
  });
  const [tapBlendMode, setTapBlendMode] = useState<TapBlendMode>(() => {
    try {
      return normalizeTapBlendMode(localStorage.getItem(STORAGE_KEYS.tapBlendMode));
    } catch {
      return 'manual';
    }
  });

  const [customLessons, setCustomLessons] = useState<ReadingLesson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.customLessons);
      return saved ? (JSON.parse(saved) as ReadingLesson[]) : [];
    } catch {
      return [];
    }
  });

  const [customVocab, setCustomVocab] = useState<VocabItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.customVocab);
      return saved ? (JSON.parse(saved) as VocabItem[]) : [];
    } catch {
      return [];
    }
  });

  const [customAudio, setCustomAudio] = useState<CustomAudioItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.customAudio);
      return saved ? (JSON.parse(saved) as CustomAudioItem[]) : [];
    } catch {
      return [];
    }
  });

  const [hiddenVocabIds, setHiddenVocabIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.hiddenVocabIds);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [completedRowIds, setCompletedRowIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.completedRows);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [totalStars, setTotalStars] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.totalStars);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const latestLocalRef = useRef({
    completedRowIds,
    hiddenVocabIds,
    totalStars,
    customLessons,
    customVocab,
    customAudio,
    preferences: {
      audioMode,
      tableConsonantChars,
      tapBlendMode,
      pointerConfig,
    },
  });
  latestLocalRef.current = {
    completedRowIds,
    hiddenVocabIds,
    totalStars,
    customLessons,
    customVocab,
    customAudio,
    preferences: {
      audioMode,
      tableConsonantChars,
      tapBlendMode,
      pointerConfig,
    },
  };

  const lastSavedProgressSignature = useRef<string>('');
  const lastSavedPrefsSignature = useRef<string>('');
  const prefsExistRef = useRef<boolean>(false);
  const authEpochRef = useRef<number>(0);
  const preferAccountSelectRef = useRef<boolean>(false);
  const pendingNoteRef = useRef<string>(
    (() => {
      try {
        return localStorage.getItem(STORAGE_KEYS.pendingNote) || DEFAULT_REQUEST_MESSAGE;
      } catch {
        return DEFAULT_REQUEST_MESSAGE;
      }
    })()
  );
  const autoSubmitOnSignInRef = useRef<boolean>(
    (() => {
      try {
        return localStorage.getItem(STORAGE_KEYS.pendingAuto) === '1';
      } catch {
        return false;
      }
    })()
  );

  const clearPendingRequestStorage = () => {
    autoSubmitOnSignInRef.current = false;
    try {
      localStorage.removeItem(STORAGE_KEYS.pendingAuto);
    } catch {
      // ignore storage errors
    }
  };

  const formatGoogleAuthError = (error: unknown): string => {
    const code = (error as { code?: string })?.code || '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (code === 'auth/unauthorized-domain') {
      return `ដែនវេបសាយ (${host}) មិនទាន់ត្រូវបានអនុញ្ញាតក្នុង Firebase Auth (Authorized Domains) ទេ។ សូមបន្ថែមដែននេះ ឬបើកពីតំណផ្លូវការ។`;
    }
    if (code === 'auth/popup-blocked') {
      return 'កម្មវិធីរុករកបានបិទ Popup។ សូមអនុញ្ញាត Popup ឬបើកក្នុង Chrome / Safari ពេញ ដើម្បីចូលគណនី Google។';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'បង្អួចចូលគណនី Google ត្រូវបានបិទមុនពេលបញ្ចប់។ ប្រសិនបើអ្នកកំពុងបើកក្នុង App / WebAPK សូមចុច «បើកក្នុង Chrome / Safari ពេញ» ឬចូលតាម Redirect។';
    }
    if (code === 'auth/operation-not-supported-in-this-environment') {
      return 'កម្មវិធីរុករកនេះមិនគាំទ្រ Popup ទេ។ សូមបើកក្នុង Chrome / Safari ពេញ ឬចូលតាម Redirect។';
    }
    if (code === 'auth/network-request-failed') {
      return 'មានបញ្ហាការតភ្ជាប់អ៊ីនធឺណិត។ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកល្បងម្ដងទៀត។';
    }
    if (code === 'auth/cancelled-popup-request') {
      return '';
    }
    return `ការចូលគណនី Google មិនបានសម្រេចទេ (${code || 'unknown'})។ សូមសាកល្បងបើកក្នុង Chrome / Safari ពេញ។`;
  };

  const loadCloudBundleForUser = async (targetUser: User, epoch?: number) => {
    let prevSyncedUid: string | null = null;
    try {
      prevSyncedUid = localStorage.getItem(STORAGE_KEYS.syncedUid);
    } catch {
      // ignore storage errors
    }
    const canSeedFromLocal = !prevSyncedUid || prevSyncedUid === targetUser.uid;
    const bundle = await ensureAndLoadCloudUser(targetUser, latestLocalRef.current, {
      canSeedFromLocal,
    });
    if (epoch !== undefined && authEpochRef.current !== epoch) return;

    try {
      localStorage.setItem(STORAGE_KEYS.syncedUid, targetUser.uid);
    } catch {
      // ignore storage errors
    }

    lastSavedProgressSignature.current = JSON.stringify({
      completedRowIds: bundle.completedRowIds,
      hiddenVocabIds: bundle.hiddenVocabIds,
      totalStars: bundle.totalStars,
    });
    setCompletedRowIds(bundle.completedRowIds);
    setHiddenVocabIds(bundle.hiddenVocabIds);
    setTotalStars(bundle.totalStars);
    setCustomLessons(bundle.customLessons);
    setCustomVocab(bundle.customVocab);
    setCustomAudio(bundle.customAudio);

    if (bundle.preferences) {
      lastSavedPrefsSignature.current = JSON.stringify(bundle.preferences);
      prefsExistRef.current = true;
      setAudioMode(bundle.preferences.audioMode);
      setTableConsonantChars(bundle.preferences.tableConsonantChars);
      setTapBlendMode(bundle.preferences.tapBlendMode);
      setPointerConfig(bundle.preferences.pointerConfig);
    }

    setIsCloudLoaded(true);
    setAuthMessage('');
  };

  useEffect(() => {
    testConnection();
    checkGoogleRedirectResult().catch((error) => {
      clearPendingRequestStorage();
      const msg = formatGoogleAuthError(error);
      if (msg) setAuthMessage(msg);
    });

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const epoch = ++authEpochRef.current;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsCloudLoaded(false);
        setAccessRequest(null);
        setCheckingAccess(false);
        setAdminRequests([]);
        setAdminModalOpen(false);
        lastSavedProgressSignature.current = '';
        lastSavedPrefsSignature.current = '';
        prefsExistRef.current = false;
        return;
      }

      if (isAdminUser(nextUser)) {
        clearPendingRequestStorage();
        setCheckingAccess(false);
        setAccessRequest(null);
        void loadCloudBundleForUser(nextUser, epoch).catch((err) => {
          if (authEpochRef.current !== epoch) return;
          console.error('Cloud load error:', err);
          setAuthMessage('មិនអាចទាញទិន្នន័យពីគណនី Google បានទេ។');
        });
        return;
      }

      setCheckingAccess(true);
      setIsCloudLoaded(false);
      try {
        const myReq = await fetchMyAccessRequest(nextUser.uid);
        if (authEpochRef.current !== epoch) return;

        if (myReq?.status === 'approved') {
          clearPendingRequestStorage();
          setAccessRequest(myReq);
          // Unblock app entry immediately; sync cloud lessons/vocab/audio in background
          setCheckingAccess(false);
          void loadCloudBundleForUser(nextUser, epoch).catch((err) => {
            if (authEpochRef.current !== epoch) return;
            console.error('Cloud load error:', err);
            setAuthMessage('មិនអាចទាញទិន្នន័យពីគណនី Google បានទេ។');
          });
          return;
        }

        if (!myReq || autoSubmitOnSignInRef.current) {
          const noteToSend =
            (autoSubmitOnSignInRef.current ? pendingNoteRef.current : '') ||
            myReq?.note ||
            pendingNoteRef.current ||
            DEFAULT_REQUEST_MESSAGE;
          const submitted = await submitOrUpdateAccessRequest(nextUser, noteToSend, myReq);
          if (authEpochRef.current !== epoch) return;
          clearPendingRequestStorage();
          setAccessRequest(submitted);
          setAuthMessage('');
        } else {
          setAccessRequest(myReq);
          setAuthMessage('');
        }
      } catch (err) {
        if (authEpochRef.current !== epoch) return;
        clearPendingRequestStorage();
        console.error('Access check error:', err);
        setAuthMessage('មិនអាចផ្ញើ ឬពិនិត្យសិទ្ធិស្នើសុំបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត រួចសាកល្បងម្ដងទៀត។');
      } finally {
        if (authEpochRef.current === epoch) {
          setCheckingAccess(false);
        }
      }
    });
    return unsubscribe;
  }, []);

  const userIsAdmin = isAdminUser(user);
  const hasAppAccess = Boolean(
    authReady && user && (userIsAdmin || accessRequest?.status === 'approved')
  );

  // Real-time multi-device Firestore listeners for user data, lessons, vocab, audio, and settings
  useEffect(() => {
    if (!hasAppAccess || !user || !isCloudLoaded) return;
    const unsubscribe = subscribeCloudUserSync(user.uid, {
      onProgress: (progress) => {
        const sig = JSON.stringify(progress);
        if (sig === lastSavedProgressSignature.current) return;
        lastSavedProgressSignature.current = sig;
        setCompletedRowIds(progress.completedRowIds);
        setHiddenVocabIds(progress.hiddenVocabIds);
        setTotalStars(progress.totalStars);
      },
      onLessons: (lessons) => {
        setCustomLessons(lessons);
      },
      onVocab: (vocab) => {
        setCustomVocab(vocab);
      },
      onAudio: (audio) => {
        setCustomAudio(audio);
      },
      onPreferences: (prefs) => {
        const sig = JSON.stringify(prefs);
        prefsExistRef.current = true;
        if (sig === lastSavedPrefsSignature.current) return;
        lastSavedPrefsSignature.current = sig;
        setAudioMode(prefs.audioMode);
        setTableConsonantChars(prefs.tableConsonantChars);
        setTapBlendMode(prefs.tapBlendMode);
        setPointerConfig(prefs.pointerConfig);
      },
      onError: (err) => {
        console.error('Live sync error:', err);
      },
    });
    return unsubscribe;
  }, [hasAppAccess, user, isCloudLoaded]);

  // Real-time admin approval queue across all Admin devices
  useEffect(() => {
    if (!authReady || !user || !userIsAdmin) return;
    const unsubscribe = subscribeAllAccessRequests(
      (items) => {
        setAdminRequests(items);
      },
      (err) => {
        console.error('Admin live sync error:', err);
      }
    );
    return unsubscribe;
  }, [authReady, user, userIsAdmin]);

  // Real-time access approval status listener while waiting on AccessGate
  useEffect(() => {
    if (!authReady || !user || userIsAdmin || accessRequest?.status === 'approved') return;
    const currentEpoch = authEpochRef.current;
    const unsubscribe = subscribeMyAccessRequest(
      user.uid,
      (latest) => {
        if (authEpochRef.current !== currentEpoch) return;
        if (!latest) return;
        setAccessRequest(latest);
        if (latest.status === 'approved') {
          clearPendingRequestStorage();
          setCheckingAccess(false);
          void loadCloudBundleForUser(user, currentEpoch).catch((err) => {
            console.error('Cloud load error:', err);
          });
        }
      },
      (err) => {
        console.error('Access request live sync error:', err);
      }
    );
    return unsubscribe;
  }, [authReady, user, userIsAdmin, accessRequest?.status]);

  useEffect(() => {
    if (!authReady || !user || !isCloudLoaded) return;
    const signature = JSON.stringify({
      completedRowIds,
      hiddenVocabIds,
      totalStars,
    });
    if (signature === lastSavedProgressSignature.current) return;

    const timer = window.setTimeout(() => {
      saveUserProgressDoc(user, completedRowIds, hiddenVocabIds, totalStars)
        .then(() => {
          lastSavedProgressSignature.current = signature;
        })
        .catch((err) => {
          console.error('Cloud save progress error:', err);
        });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [authReady, user, isCloudLoaded, completedRowIds, hiddenVocabIds, totalStars]);

  useEffect(() => {
    if (!authReady || !user || !isCloudLoaded) return;
    const prefs = {
      audioMode,
      tableConsonantChars,
      tapBlendMode,
      pointerConfig,
    };
    const signature = JSON.stringify(prefs);
    if (signature === lastSavedPrefsSignature.current) return;

    const timer = window.setTimeout(() => {
      saveUserPreferencesDoc(user.uid, prefs, { knownExists: prefsExistRef.current })
        .then(() => {
          prefsExistRef.current = true;
          lastSavedPrefsSignature.current = signature;
        })
        .catch((err) => {
          console.error('Cloud save preferences error:', err);
        });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [authReady, user, isCloudLoaded, audioMode, tableConsonantChars, tapBlendMode, pointerConfig]);

  const { vocabMap, vocabList } = useMemo(() => {
    const map: Record<string, VocabItem> = { ...BUILT_IN_VOCABULARY };
    const extra: VocabItem[] = [];
    const hiddenSet = new Set(hiddenVocabIds);

    customVocab.forEach((item) => {
      if (BUILT_IN_ID_SET.has(item.id)) {
        map[item.id] = { ...map[item.id], ...item };
      } else {
        map[item.id] = item;
        if (!hiddenSet.has(item.id)) {
          extra.push(item);
        }
      }
    });

    const visibleBuiltIns = VOCAB_LIST.filter((base) => !hiddenSet.has(base.id)).map(
      (base) => map[base.id]
    );
    hiddenSet.forEach((hiddenId) => {
      delete map[hiddenId];
    });
    return {
      vocabMap: map,
      vocabList: [...extra, ...visibleBuiltIns],
    };
  }, [customVocab, hiddenVocabIds]);

  const customAudioMap = useMemo(() => {
    const map: Record<string, CustomAudioItem> = {};
    customAudio.forEach((item) => {
      map[item.id] = item;
    });
    return map;
  }, [customAudio]);

  const allLessons = [...DEFAULT_LESSONS, ...customLessons];
  const [activeLessonId, setActiveLessonId] = useState<string>(DEFAULT_LESSONS[0].id);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customLessons, JSON.stringify(customLessons));
    } catch {
      // ignore storage quota errors
    }
  }, [customLessons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customVocab, JSON.stringify(customVocab));
    } catch {
      // ignore storage quota errors
    }
  }, [customVocab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customAudio, JSON.stringify(customAudio));
    } catch {
      // ignore storage quota errors
    }
  }, [customAudio]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.hiddenVocabIds, JSON.stringify(hiddenVocabIds));
    } catch {
      // ignore storage quota errors
    }
  }, [hiddenVocabIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.completedRows, JSON.stringify(completedRowIds));
    } catch {
      // ignore storage quota errors
    }
  }, [completedRowIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.totalStars, String(totalStars));
    } catch {
      // ignore storage quota errors
    }
  }, [totalStars]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.audioMode, audioMode);
    } catch {
      // ignore storage quota errors
    }
    if (audioMode === 'mute' && bgMusicEnabled) {
      setBgMusicEnabled(false);
    }
  }, [audioMode, bgMusicEnabled]);

  useEffect(() => {
    if (bgMusicEnabled && audioMode !== 'mute') {
      startBackgroundMusic();
    } else {
      stopBackgroundMusic();
    }
    return () => {
      stopBackgroundMusic();
    };
  }, [bgMusicEnabled, audioMode]);

  const handleToggleBgMusic = () => {
    setBgMusicEnabled((prev) => {
      const next = !prev;
      if (next && audioMode === 'mute') {
        setAudioMode('chime');
      }
      return next;
    });
  };

  useEffect(() => {
    savePointerConfig(pointerConfig);
  }, [pointerConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tableFourChars, JSON.stringify(tableConsonantChars));
    } catch {
      // ignore storage quota errors
    }
  }, [tableConsonantChars]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tapBlendMode, tapBlendMode);
    } catch {
      // ignore storage quota errors
    }
  }, [tapBlendMode]);

  const handleTogglePointerEnabled = () => {
    setPointerConfig((prev) => ({ ...prev, enabled: !prev.enabled }));
  };

  const handleChangePointerSize = (nextPx: number) => {
    const clamped = clampPointerSizePx(nextPx);
    setPointerConfig((prev) => ({
      ...prev,
      sizePx: clamped,
      size: clamped <= 32 ? 'sm' : clamped <= 50 ? 'md' : 'lg',
    }));
  };

  const handleGoogleSignIn = async (useRedirect = false) => {
    setAuthBusy(true);
    setAuthMessage('');
    const forceSelectAccount = preferAccountSelectRef.current;
    preferAccountSelectRef.current = false;
    try {
      if (useRedirect) {
        await signInWithGoogleRedirect({ forceSelectAccount });
      } else {
        await signInWithGoogle({ forceSelectAccount });
      }
    } catch (error) {
      clearPendingRequestStorage();
      const msg = formatGoogleAuthError(error);
      if (msg) setAuthMessage(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignInAndRequest = (note: string, useRedirect = false) => {
    const cleanNote = note.trim().slice(0, 200) || DEFAULT_REQUEST_MESSAGE;
    pendingNoteRef.current = cleanNote;
    autoSubmitOnSignInRef.current = true;
    try {
      localStorage.setItem(STORAGE_KEYS.pendingNote, cleanNote);
      localStorage.setItem(STORAGE_KEYS.pendingAuto, '1');
    } catch {
      // ignore storage errors
    }
    void handleGoogleSignIn(useRedirect);
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    preferAccountSelectRef.current = true;
    try {
      await signOutUser();
      try {
        localStorage.removeItem(STORAGE_KEYS.syncedUid);
        localStorage.removeItem(STORAGE_KEYS.customLessons);
        localStorage.removeItem(STORAGE_KEYS.customVocab);
        localStorage.removeItem(STORAGE_KEYS.customAudio);
        localStorage.removeItem(STORAGE_KEYS.hiddenVocabIds);
        localStorage.removeItem(STORAGE_KEYS.completedRows);
        localStorage.removeItem(STORAGE_KEYS.totalStars);
      } catch {
        // ignore storage errors
      }
      setCustomLessons([]);
      setCustomVocab([]);
      setCustomAudio([]);
      setHiddenVocabIds([]);
      setCompletedRowIds([]);
      setTotalStars(0);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmitAccessRequest = async (note: string) => {
    if (!user) return;
    setAccessBusy(true);
    setAuthMessage('');
    try {
      const updated = await submitOrUpdateAccessRequest(user, note, accessRequest);
      setAccessRequest(updated);
      if (updated.status === 'approved') {
        void loadCloudBundleForUser(user).catch((err) => {
          console.error('Cloud load error:', err);
        });
      }
    } catch (err) {
      console.error('Submit access request error:', err);
      setAuthMessage('មិនអាចផ្ញើសំណើសុំការអនុម័តបានទេ។ សូមសាកល្បងម្ដងទៀត។');
    } finally {
      setAccessBusy(false);
    }
  };

  const handleRefreshAccess = async () => {
    if (!user) return;
    setAccessBusy(true);
    setAuthMessage('');
    try {
      const latest = await fetchMyAccessRequest(user.uid);
      setAccessRequest(latest);
      if (latest?.status === 'approved') {
        void loadCloudBundleForUser(user).catch((err) => {
          console.error('Cloud load error:', err);
        });
      }
    } catch (err) {
      console.error('Refresh access error:', err);
      setAuthMessage('មិនអាចពិនិត្យស្ថានភាពឡើងវិញបានទេ។');
    } finally {
      setAccessBusy(false);
    }
  };

  const handleRefreshAdminRequests = async () => {
    if (!isAdminUser(user)) return;
    setAdminLoading(true);
    setAdminError('');
    try {
      const items = await listAllAccessRequests();
      setAdminRequests(items);
    } catch (err) {
      console.error('List access requests error:', err);
      setAdminError('មិនអាចទាញយកបញ្ជីសំណើបានទេ។');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleOpenAdminModal = async () => {
    setAdminModalOpen(true);
    await handleRefreshAdminRequests();
  };

  const handleReviewAccessRequest = async (targetUid: string, status: AccessStatus) => {
    if (!user || !isAdminUser(user)) return;
    setAdminBusyUid(targetUid);
    setAdminError('');
    try {
      const reviewer = user.email || ADMIN_EMAIL;
      await reviewAccessRequest(targetUid, status, reviewer);
      setAdminRequests((prev) =>
        prev.map((item) =>
          item.uid === targetUid
            ? { ...item, status, reviewedBy: reviewer, updatedAtMs: Date.now() }
            : item
        )
      );
    } catch (err) {
      console.error('Review access request error:', err);
      setAdminError('មិនអាចធ្វើបច្ចុប្បន្នភាពស្ថានភាពបានទេ។');
    } finally {
      setAdminBusyUid(null);
    }
  };

  const handleDeleteAccessRequest = async (targetUid: string) => {
    if (!isAdminUser(user)) return;
    setAdminBusyUid(targetUid);
    setAdminError('');
    try {
      await deleteAccessRequestDoc(targetUid);
      setAdminRequests((prev) => prev.filter((item) => item.uid !== targetUid));
    } catch (err) {
      console.error('Delete access request error:', err);
      setAdminError('មិនអាចលុបសំណើបានទេ។');
    } finally {
      setAdminBusyUid(null);
    }
  };

  const handleMarkRowCompleted = (rowId: string) => {
    if (completedRowIds.includes(rowId)) return;
    setCompletedRowIds((prev) => (prev.includes(rowId) ? prev : [...prev, rowId]));
    setTotalStars((s) => s + 1);
  };

  const handleResetLessonProgress = (lessonId: string) => {
    const targetLesson = allLessons.find((l) => l.id === lessonId);
    if (!targetLesson) return;
    const targetIds = new Set(targetLesson.rows.map((r) => r.id));
    setCompletedRowIds((prev) => prev.filter((id) => !targetIds.has(id)));
  };

  const handleImportVocabItems = (
    items: {
      word: string;
      category: VocabCategory;
      imageDataUrl: string;
      audioDataUrl?: string;
      replaceExistingId?: string;
    }[]
  ) => {
    const unhideIds: string[] = [];
    const itemsToSync: VocabItem[] = [];

    setCustomVocab((prev) => {
      const next = [...prev];
      items.forEach((item, idx) => {
        const cleanWord = item.word.trim();
        if (item.replaceExistingId) {
          unhideIds.push(item.replaceExistingId);
          const existingIdx = next.findIndex((v) => v.id === item.replaceExistingId);
          const base = vocabMap[item.replaceExistingId];
          const updated: VocabItem = {
            id: item.replaceExistingId,
            word: cleanWord || base?.word || item.replaceExistingId,
            readingHint: base?.readingHint || cleanWord,
            category: base?.category || item.category,
            imageDataUrl: item.imageDataUrl,
            audioDataUrl: item.audioDataUrl ?? base?.audioDataUrl,
          };
          itemsToSync.push(updated);
          if (existingIdx >= 0) {
            next[existingIdx] = updated;
          } else {
            next.push(updated);
          }
        } else {
          const newId = `imported-${Date.now()}-${idx}`;
          const created: VocabItem = {
            id: newId,
            word: cleanWord,
            readingHint: cleanWord,
            category: item.category,
            imageDataUrl: item.imageDataUrl,
            audioDataUrl: item.audioDataUrl,
          };
          itemsToSync.push(created);
          next.unshift(created);
        }
      });
      return next;
    });

    if (unhideIds.length > 0) {
      setHiddenVocabIds((prev) => prev.filter((id) => !unhideIds.includes(id)));
    }

    if (user) {
      itemsToSync.forEach((item) => {
        saveCustomVocabDoc(user.uid, item).catch((err) =>
          console.error('Sync imported vocab error:', err)
        );
      });
    }
  };

  const handleUpdateVocabItem = (updatedItem: VocabItem) => {
    setCustomVocab((prev) => {
      const idx = prev.findIndex((v) => v.id === updatedItem.id);
      if (idx >= 0) {
        return prev.map((v) => (v.id === updatedItem.id ? updatedItem : v));
      }
      return [updatedItem, ...prev];
    });
    if (user) {
      saveCustomVocabDoc(user.uid, updatedItem).catch((err) =>
        console.error('Sync updated vocab error:', err)
      );
    }
  };

  const handleUpdateVocabAudio = (
    vocabId: string,
    audioDataUrl: string | undefined
  ) => {
    const base = vocabMap[vocabId];
    if (!base) return;
    handleUpdateVocabItem({
      ...base,
      audioDataUrl,
    });
  };

  const handleSaveCustomAudio = (
    kind: CustomAudioKind,
    text: string,
    audioDataUrl: string | undefined
  ) => {
    const cleanText = text.trim();
    if (!cleanText) return;
    const audioId = toCustomAudioId(kind, cleanText);

    if (!audioDataUrl) {
      setCustomAudio((prev) => prev.filter((item) => item.id !== audioId));
      if (user) {
        deleteCustomAudioDoc(user.uid, audioId).catch((err) =>
          console.error('Delete custom audio error:', err)
        );
      }
      return;
    }

    const nextItem: CustomAudioItem = {
      id: audioId,
      kind,
      text: cleanText,
      audioDataUrl,
    };
    setCustomAudio((prev) => {
      const idx = prev.findIndex((item) => item.id === audioId);
      if (idx >= 0) {
        return prev.map((item) => (item.id === audioId ? nextItem : item));
      }
      return [nextItem, ...prev];
    });
    if (user) {
      saveCustomAudioDoc(user.uid, nextItem).catch((err) =>
        console.error('Save custom audio error:', err)
      );
    }
  };

  const openAudioInspector = (
    target: AudioInspectorScope | AudioInspectorLaunch = 'all'
  ) => {
    if (typeof target === 'string') {
      setAudioInspectorScope(target);
      setAudioInspectorFocusKey(undefined);
      setAudioInspectorVowelFilter(undefined);
      setAudioInspectorSeedSyllables(undefined);
    } else {
      setAudioInspectorScope(target.scope || 'all');
      setAudioInspectorFocusKey(target.focusKey);
      setAudioInspectorVowelFilter(target.syllableVowelFilter);
      setAudioInspectorSeedSyllables(target.seedSyllables);
    }
    setAudioInspectorOpen(true);
  };

  const handleDeleteVocabItem = (id: string) => {
    const nextHidden = hiddenVocabIds.includes(id)
      ? hiddenVocabIds
      : [...hiddenVocabIds, id];
    setHiddenVocabIds(nextHidden);
    setCustomVocab((prev) => prev.filter((item) => item.id !== id));

    const picToken = encodePicToken(id);
    const updatedLessonsToSync: ReadingLesson[] = [];
    const deletedLessonIds: string[] = [];
    setCustomLessons((prev) =>
      prev
        .map((lesson) => {
          let changed = false;
          const nextRows = lesson.rows
            .map((row) => {
              const hasEncoded = row.syllables.some((s) => isEncodedPicToken(s));
              if (hasEncoded) {
                const filtered = row.syllables.filter((s) => s !== picToken);
                if (filtered.length !== row.syllables.length) {
                  changed = true;
                  const firstRemainingPic = filtered.find((s) => isEncodedPicToken(s));
                  return {
                    ...row,
                    syllables: filtered,
                    pictureId: firstRemainingPic ? firstRemainingPic.slice(5) : '',
                  };
                }
                return row;
              }
              if (row.pictureId === id) {
                changed = true;
                return { ...row, pictureId: '' };
              }
              return row;
            })
            .filter((row) => row.syllables.length > 0 || row.pictureId.length > 0);

          if (!changed) return lesson;
          const updated = { ...lesson, rows: nextRows };
          if (nextRows.length === 0) {
            deletedLessonIds.push(lesson.id);
          } else {
            updatedLessonsToSync.push(updated);
          }
          return updated;
        })
        .filter((lesson) => lesson.rows.length > 0)
    );

    if (user) {
      deleteCustomVocabDoc(user.uid, id).catch((err) =>
        console.error('Delete vocab doc error:', err)
      );
      saveUserProgressDoc(user, completedRowIds, nextHidden, totalStars)
        .then(() => {
          lastSavedProgressSignature.current = JSON.stringify({
            completedRowIds,
            hiddenVocabIds: nextHidden,
            totalStars,
          });
        })
        .catch((err) => console.error('Immediate hidden vocab sync error:', err));
      updatedLessonsToSync.forEach((lesson) => {
        saveCustomLessonDoc(user.uid, lesson).catch((err) =>
          console.error('Sync cleaned custom lesson error:', err)
        );
      });
      deletedLessonIds.forEach((lessonId) => {
        deleteCustomLessonDoc(user.uid, lessonId).catch((err) =>
          console.error('Delete emptied custom lesson error:', err)
        );
      });
    }
  };

  const handleResetBuiltInVocabItem = (id: string) => {
    setCustomVocab((prev) => prev.filter((item) => item.id !== id));
    if (user) {
      deleteCustomVocabDoc(user.uid, id).catch((err) =>
        console.error('Reset vocab doc error:', err)
      );
    }
  };

  const handleCreateLesson = (newLesson: ReadingLesson) => {
    setCustomLessons((prev) => [...prev, newLesson]);
    setActiveLessonId(newLesson.id);
    setEditingLessonId(null);
    setMode('read');
    if (user) {
      saveCustomLessonDoc(user.uid, newLesson).catch((err) =>
        console.error('Sync custom lesson error:', err)
      );
    }
  };

  const handleEditCustomLesson = (lesson: ReadingLesson) => {
    setEditingLessonId(lesson.id);
    setMode('create');
  };

  const handleUpdateLesson = (updatedLesson: ReadingLesson) => {
    setCustomLessons((prev) =>
      prev.map((l) => (l.id === updatedLesson.id ? updatedLesson : l))
    );
    setActiveLessonId(updatedLesson.id);
    setEditingLessonId(null);
    setMode('read');
    if (user) {
      saveCustomLessonDoc(user.uid, updatedLesson).catch((err) =>
        console.error('Update custom lesson error:', err)
      );
    }
  };

  const handleDeleteCustomLesson = (lessonId: string) => {
    setCustomLessons((prev) => prev.filter((l) => l.id !== lessonId));
    if (editingLessonId === lessonId) {
      setEditingLessonId(null);
    }
    if (activeLessonId === lessonId) {
      setActiveLessonId(DEFAULT_LESSONS[0].id);
    }
    if (user) {
      deleteCustomLessonDoc(user.uid, lessonId).catch((err) =>
        console.error('Delete custom lesson error:', err)
      );
    }
  };

  const pendingApprovalCount = adminRequests.filter((r) => r.status === 'pending').length;

  if (!hasAppAccess) {
    return (
      <>
        <AccessGate
          authReady={authReady}
          user={user}
          checkingAccess={checkingAccess}
          accessRequest={accessRequest}
          busy={authBusy || accessBusy}
          errorMessage={authMessage}
          onSignInAndRequest={handleSignInAndRequest}
          onSignOut={handleSignOut}
          onSubmitRequest={handleSubmitAccessRequest}
          onRefreshAccess={handleRefreshAccess}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF7] text-stone-900 overflow-x-hidden">
      {/* Top Bar: Compact 2-slot on Mobile (nav moved to thumb bottom bar), 3-zone on Tablet/Desktop */}
      <header className="bg-white/95 backdrop-blur-md border-b border-stone-200 md:sticky md:top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 md:py-3.5 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Logo + Brand Wordmark */}
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  setEditingLessonId(null);
                  setMode('read');
                }}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
              >
                <img
                  src={`${import.meta.env.BASE_URL}icon.svg`}
                  alt=""
                  className="w-8 h-8 rounded-lg shadow-xs shrink-0"
                />
                <span className="font-khmer-textbook text-xl sm:text-2xl font-bold text-[#E11D74] tracking-tight">
                  អានសប្បាយ
                </span>
              </a>

              {/* Zone 2: Tablet & Desktop Single-line Nav Links */}
              <nav
                aria-label="ម៉ឺនុយចម្បង"
                className="hidden md:flex items-center gap-6 lg:gap-8"
              >
                {NAV_ITEMS.map((item) => {
                  const isActive = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id !== 'create') {
                          setEditingLessonId(null);
                        }
                        setMode(item.id);
                      }}
                  className={`text-sm font-semibold py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-pink-600 ${
                    isActive
                      ? 'border-pink-600 text-stone-950'
                      : 'border-transparent text-stone-600 hover:text-stone-950 hover:border-stone-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Account Action */}
          <div className="flex items-center shrink-0">
            {!authReady ? (
              <span className="text-xs text-stone-400 whitespace-nowrap">កំពុងផ្ទៀងផ្ទាត់...</span>
            ) : user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                title={`គណនី៖ ${user.email || user.displayName || 'Google'} — ចុចដើម្បីចាកចេញ`}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-800 text-xs font-semibold hover:bg-stone-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <Cloud className="w-4 h-4 text-emerald-600" />
                )}
                <span className="max-w-[90px] sm:max-w-[120px] truncate">
                  {user.displayName || user.email || 'គណនី'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-stone-400" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => handleGoogleSignIn(false)}
                className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="sm:hidden">{authBusy ? 'កំពុងចូល...' : 'ចូល Google'}</span>
                <span className="hidden sm:inline">
                  {authBusy ? 'កំពុងចូល...' : 'ចូលគណនី Google'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Learning Canvas */}
      <main
        id="top"
        className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 md:py-8 space-y-5"
      >
        {userIsAdmin && (
          <div className="bg-white border border-stone-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-stone-700">
              <ShieldCheck className="w-4 h-4 text-[#E11D74] shrink-0" />
              <span className="font-semibold text-stone-900">Admin: {ADMIN_EMAIL}</span>
              <span aria-hidden="true" className="text-stone-300">·</span>
              <span className={pendingApprovalCount > 0 ? 'font-semibold text-amber-700' : 'text-stone-500'}>
                សំណើរង់ចាំអនុម័ត៖ {pendingApprovalCount}
              </span>
            </div>
            <button
              type="button"
              onClick={handleOpenAdminModal}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>គ្រប់គ្រងការអនុម័ត</span>
            </button>
          </div>
        )}

        {authMessage && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3">
            <span>{authMessage}</span>
            <button
              type="button"
              onClick={() => setAuthMessage('')}
              className="text-amber-700 hover:text-amber-950 underline"
            >
              បិទ
            </button>
          </div>
        )}

        {mode === 'read' && (
          <ReadingStage
            lessons={allLessons}
            vocabMap={vocabMap}
            customAudioMap={customAudioMap}
            activeLessonId={activeLessonId}
            onSelectLesson={setActiveLessonId}
            audioMode={audioMode}
            onChangeAudioMode={setAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={handleToggleBgMusic}
            completedRowIds={completedRowIds}
            onMarkRowCompleted={handleMarkRowCompleted}
            onResetLessonProgress={handleResetLessonProgress}
            autoPlaySignal={autoPlaySignal}
            onEditCustomLesson={handleEditCustomLesson}
            onDeleteCustomLesson={handleDeleteCustomLesson}
            onOpenAudioInspector={openAudioInspector}
            pointerConfig={pointerConfig}
            onTogglePointerEnabled={handleTogglePointerEnabled}
            onOpenPointerCustomizer={() => setPointerModalOpen(true)}
            onChangePointerSize={handleChangePointerSize}
          />
        )}

        {mode === 'blend' && (
          <SyllableBlender
            audioMode={audioMode}
            onChangeAudioMode={setAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={handleToggleBgMusic}
            vocabList={vocabList}
            customAudioMap={customAudioMap}
            onOpenAudioInspector={openAudioInspector}
            pointerConfig={pointerConfig}
            onTogglePointerEnabled={handleTogglePointerEnabled}
            onOpenPointerCustomizer={() => setPointerModalOpen(true)}
            onChangePointerSize={handleChangePointerSize}
            tableConsonantChars={tableConsonantChars}
            onChangeTableConsonantChars={setTableConsonantChars}
            tapBlendMode={tapBlendMode}
            onChangeTapBlendMode={setTapBlendMode}
          />
        )}

        {mode === 'quiz' && (
          <QuizGame
            lessons={allLessons}
            vocabList={vocabList}
            vocabMap={vocabMap}
            customAudioMap={customAudioMap}
            audioMode={audioMode}
            onChangeAudioMode={setAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={handleToggleBgMusic}
            totalStars={totalStars}
            onEarnStar={() => setTotalStars((s) => s + 1)}
            onOpenAudioInspector={openAudioInspector}
            pointerConfig={pointerConfig}
            onTogglePointerEnabled={handleTogglePointerEnabled}
            onOpenPointerCustomizer={() => setPointerModalOpen(true)}
            onChangePointerSize={handleChangePointerSize}
          />
        )}

        {mode === 'create' && (
          <LessonBuilder
            audioMode={audioMode}
            onChangeAudioMode={setAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={handleToggleBgMusic}
            vocabList={vocabList}
            vocabMap={vocabMap}
            customAudioMap={customAudioMap}
            builtInIds={BUILT_IN_ID_SET}
            onImportVocabItems={handleImportVocabItems}
            onUpdateVocabItem={handleUpdateVocabItem}
            onDeleteVocabItem={handleDeleteVocabItem}
            onResetBuiltInVocabItem={handleResetBuiltInVocabItem}
            customLessons={customLessons}
            editingLesson={customLessons.find((l) => l.id === editingLessonId) || null}
            onSelectEditingLesson={(lesson) => setEditingLessonId(lesson ? lesson.id : null)}
            onCreateLesson={handleCreateLesson}
            onUpdateLesson={handleUpdateLesson}
            onDeleteLesson={handleDeleteCustomLesson}
            onOpenAudioInspector={openAudioInspector}
            pointerConfig={pointerConfig}
            onTogglePointerEnabled={handleTogglePointerEnabled}
            onOpenPointerCustomizer={() => setPointerModalOpen(true)}
            onChangePointerSize={handleChangePointerSize}
          />
        )}
      </main>

      {/* Footer with App Install Shortcut Button */}
      <footer className="border-t border-stone-200 bg-white mt-auto pb-20 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex flex-wrap items-center gap-2">
            <span>អានសប្បាយ · កម្មវិធីរៀនអានភាសាខ្មែរតាមរូបភាពតំណាង</span>
            <span aria-hidden="true">·</span>
            {user ? (
              <span className="text-emerald-700 font-medium">
                បានភ្ជាប់គណនី Google ({user.email})
              </span>
            ) : (
              <span>ចូលគណនី Google ដើម្បីរក្សាទុកទិន្នន័យឆ្លងឧបករណ៍</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton />
            <div className="flex items-center gap-1.5 font-semibold text-stone-700 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              <span>ផ្កាយ៖ {totalStars}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation Bar */}
      <nav
        aria-label="ម៉ឺនុយទូរស័ព្ទ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-1 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = mode === item.id;
            return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'create') {
                      setEditingLessonId(null);
                    }
                    setMode(item.id);
                  }}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-pink-600 ${
                  isActive ? 'text-pink-600' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {userIsAdmin && (
        <AdminApprovalsModal
          isOpen={adminModalOpen}
          requests={adminRequests}
          loading={adminLoading}
          busyUid={adminBusyUid}
          errorMessage={adminError}
          onClose={() => setAdminModalOpen(false)}
          onRefresh={handleRefreshAdminRequests}
          onReview={handleReviewAccessRequest}
          onDelete={handleDeleteAccessRequest}
        />
      )}

      <AudioInspectorModal
        isOpen={audioInspectorOpen}
        initialScope={audioInspectorScope}
        initialFocusKey={audioInspectorFocusKey}
        initialSyllableVowelFilter={audioInspectorVowelFilter}
        initialSeedSyllables={audioInspectorSeedSyllables}
        lessons={allLessons}
        vocabList={vocabList}
        customAudioMap={customAudioMap}
        onUpdateVocabAudio={handleUpdateVocabAudio}
        onSaveCustomAudio={handleSaveCustomAudio}
        onClose={() => setAudioInspectorOpen(false)}
      />

      <PointerCustomizerModal
        isOpen={pointerModalOpen}
        config={pointerConfig}
        onChange={setPointerConfig}
        onClose={() => setPointerModalOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
