import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  GripVertical,
  ImagePlus,
  Layers,
  Mic,
  Pencil,
  Play,
  Plus,
  PlusCircle,
  RotateCcw,
  Square,
  Trash2,
  Type,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  CustomAudioItem,
  PictureId,
  PointerConfig,
  ReadingLesson,
  ReadingRow,
  VocabCategory,
  VocabItem,
} from '../types/reading';
import {
  AudioQueueItem,
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playAudioTokenQueue,
  playRevealChime,
  playSuccessFanfare,
  playSyllableChime,
  resolveRecordedAudioUrl,
  speakKhmerSmart,
  stopSpeaking,
  toCustomAudioId,
} from '../utils/audio';
import { compressImageToDataUrl } from '../utils/imageImport';
import { parseRowTokens, serializeTokensToRow } from '../utils/rowTokens';
import { AudioModeControl } from './AudioModeControl';
import { PictureIllustration } from './PictureIllustration';
import { PointerControlBar } from './PointerControlBar';
import { PointerMarker } from './PointerMarker';
import { PromptImageStudio } from './PromptImageStudio';
import { VoiceRecorderControl } from './VoiceRecorderControl';

interface LessonBuilderProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  vocabList: VocabItem[];
  vocabMap: Record<string, VocabItem>;
  customAudioMap: Record<string, CustomAudioItem>;
  builtInIds: Set<string>;
  onImportVocabItems: (
    items: {
      word: string;
      category: VocabCategory;
      imageDataUrl: string;
      audioDataUrl?: string;
      replaceExistingId?: string;
    }[]
  ) => void;
  onUpdateVocabItem: (item: VocabItem) => void;
  onDeleteVocabItem: (id: string) => void;
  onResetBuiltInVocabItem: (id: string) => void;
  customLessons: ReadingLesson[];
  editingLesson: ReadingLesson | null;
  onSelectEditingLesson: (lesson: ReadingLesson | null) => void;
  onCreateLesson: (lesson: ReadingLesson) => void;
  onUpdateLesson: (lesson: ReadingLesson) => void;
  onDeleteLesson?: (lessonId: string) => void;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
  pointerConfig: PointerConfig;
  onTogglePointerEnabled: () => void;
  onOpenPointerCustomizer: () => void;
  onChangePointerSize?: (sizePx: number) => void;
}

type BuilderMode = 'sentence' | 'quick';

interface DraftToken {
  uid: string;
  type: 'syllable' | 'picture';
  text?: string;
  pictureId?: PictureId;
}

interface DraftSentenceRow {
  id: string;
  tokens: DraftToken[];
}

const PRESET_TITLES = ['ចា ចា', 'ខា ខា', 'កិ កិ', 'កា កា', 'មី ឆា', 'បាយ ឆា'];
const PRESET_SUBJECTS = ['ខា', 'កិ', 'ចា', 'កា', 'តា', 'បា', 'មី'];
const PRESET_VERBS = ['ឆា', 'ទិញ', 'រក', 'ញ៉ាំ', 'មើល'];
const SENTENCE_WORD_CHIPS = ['ចា', 'ខា', 'កិ', 'ឆា', 'ទិញ', 'រក', 'ញ៉ាំ', 'និង', 'ជាមួយ'];
const CATEGORIES: VocabCategory[] = [
  'បន្លែ',
  'ម្ហូប',
  'ផ្លែឈើ',
  'អាហារ',
  'សត្វ',
  'វត្ថុ',
  'ផ្សេងៗ',
];

const MAX_ROWS = 12;
const MAX_TOKENS_PER_ROW = 8;

let uidCounter = 1;
function nextTokenUid(): string {
  uidCounter += 1;
  return `tok-${Date.now()}-${uidCounter}`;
}

export const LessonBuilder: React.FC<LessonBuilderProps> = ({
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  vocabList,
  vocabMap,
  customAudioMap,
  builtInIds,
  onImportVocabItems,
  onUpdateVocabItem,
  onDeleteVocabItem,
  onResetBuiltInVocabItem,
  customLessons,
  editingLesson,
  onSelectEditingLesson,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onOpenAudioInspector,
  pointerConfig,
  onTogglePointerEnabled,
  onOpenPointerCustomizer,
  onChangePointerSize,
}) => {
  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);

  const [builderMode, setBuilderMode] = useState<BuilderMode>('sentence');
  const [lessonTitle, setLessonTitle] = useState('ចា ចា');
  const [titleManuallyEdited, setTitleManuallyEdited] = useState(false);

  // Quick template mode state
  const [subject, setSubject] = useState('ចា');
  const [verb, setVerb] = useState('ឆា');
  const [selectedPictures, setSelectedPictures] = useState<PictureId[]>(() =>
    ['bok_choy', 'shrimp', 'noodles', 'rice'].filter((id) => Boolean(vocabMap[id]))
  );

  // Custom flexible sentence builder state
  const [sentenceRows, setSentenceRows] = useState<DraftSentenceRow[]>(() => {
    const firstPic = vocabList[0]?.id;
    const secondPic = vocabList[1]?.id || firstPic;
    const row1Tokens: DraftToken[] = [
      { uid: nextTokenUid(), type: 'syllable', text: 'ចា' },
      { uid: nextTokenUid(), type: 'syllable', text: 'ឆា' },
    ];
    if (firstPic) {
      row1Tokens.push({ uid: nextTokenUid(), type: 'picture', pictureId: firstPic });
    }
    const row2Tokens: DraftToken[] = [];
    if (secondPic) {
      row2Tokens.push({ uid: nextTokenUid(), type: 'picture', pictureId: secondPic });
    }
    row2Tokens.push({ uid: nextTokenUid(), type: 'syllable', text: 'ឆ្ងាញ់' });
    return [
      { id: 'draft-row-1', tokens: row1Tokens },
      { id: 'draft-row-2', tokens: row2Tokens },
    ];
  });
  const [activeRowIdx, setActiveRowIdx] = useState(0);
  const [selectedTokenRef, setSelectedTokenRef] = useState<{
    rowIdx: number;
    tokIdx: number;
  } | null>(null);
  const [wordDraft, setWordDraft] = useState('');
  const [draggedToken, setDraggedToken] = useState<{
    rowIdx: number;
    tokIdx: number;
  } | null>(null);

  const [studioMode, setStudioMode] = useState<'closed' | 'export' | 'import'>('closed');
  const [manageMode, setManageMode] = useState(false);
  const [editingItem, setEditingItem] = useState<VocabItem | null>(null);
  const [editError, setEditError] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  const [editAudioMode, setEditAudioMode] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [activePreviewToken, setActivePreviewToken] = useState<
    { rowIndex: number; tokenIndex: number } | 'title' | null
  >(null);

  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const previewRunIdRef = useRef(0);
  const previewTokenRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const cleanSubject = subject.trim() || 'ខា';
  const cleanVerb = verb.trim() || 'ឆា';
  const cleanTitle = lessonTitle.trim() || `${cleanSubject} ${cleanSubject}`;

  // Load selected created lesson into the flexible sentence builder for editing
  useEffect(() => {
    if (!editingLesson) return;
    previewRunIdRef.current += 1;
    setActivePreviewToken(null);
    setIsPreviewPlaying(false);
    stopSpeaking();

    setBuilderMode('sentence');
    setLessonTitle(editingLesson.title);
    setTitleManuallyEdited(true);

    const convertedRows: DraftSentenceRow[] = editingLesson.rows.map((row, idx) => ({
      id: row.id || `edit-row-${idx}-${Date.now()}`,
      tokens: parseRowTokens(row)
        .filter((t) => t.type === 'syllable' || Boolean(vocabMap[t.pictureId]))
        .map((t) =>
          t.type === 'picture'
            ? { uid: nextTokenUid(), type: 'picture' as const, pictureId: t.pictureId }
            : { uid: nextTokenUid(), type: 'syllable' as const, text: t.text }
        ),
    }));

    setSentenceRows(
      convertedRows.length > 0
        ? convertedRows
        : [{ id: `edit-row-${Date.now()}`, tokens: [{ uid: nextTokenUid(), type: 'syllable', text: 'ចា' }] }]
    );
    setActiveRowIdx(0);
    setSelectedTokenRef(null);
    setErrorMsg('');
    setNoticeMsg(`កំពុងកែសម្រួលមេរៀន «${editingLesson.title}»`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingLesson?.id]);

  // Auto-scroll and keep the active reading token centered during preview playback
  useEffect(() => {
    if (!isPreviewPlaying || !activePreviewToken) return;
    const key =
      activePreviewToken === 'title'
        ? '__title__'
        : `${activePreviewToken.rowIndex}:${activePreviewToken.tokenIndex}`;
    const el = previewTokenRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  }, [isPreviewPlaying, activePreviewToken]);

  // Strip permanently deleted pictures from draft states whenever vocabMap updates
  useEffect(() => {
    setSelectedPictures((prev) => prev.filter((id) => Boolean(vocabMap[id])));
    setSentenceRows((prev) =>
      prev.map((row) => ({
        ...row,
        tokens: row.tokens.filter(
          (tok) => tok.type === 'syllable' || (tok.pictureId && Boolean(vocabMap[tok.pictureId]))
        ),
      }))
    );
  }, [vocabMap]);

  const clearPreviewPlayback = () => {
    previewRunIdRef.current += 1;
    setActivePreviewToken(null);
    setIsPreviewPlaying(false);
    stopSpeaking();
  };

  useEffect(() => {
    return () => {
      previewRunIdRef.current += 1;
      stopSpeaking();
    };
  }, []);

  // Build ReadingRows representing the current builder configuration for Live Preview & Save
  const previewRows: ReadingRow[] = useMemo(() => {
    if (builderMode === 'sentence') {
      return sentenceRows
        .map((row, idx) => {
          const validTokens = row.tokens.filter(
            (t): t is { uid: string; type: 'syllable'; text: string } | { uid: string; type: 'picture'; pictureId: PictureId } =>
              t.type === 'syllable'
                ? Boolean(t.text && t.text.trim())
                : Boolean(t.pictureId && vocabMap[t.pictureId])
          );
          if (validTokens.length === 0) return null;
          return serializeTokensToRow(
            `preview-${idx}`,
            validTokens.map((t) =>
              t.type === 'picture'
                ? { type: 'picture' as const, pictureId: t.pictureId }
                : { type: 'syllable' as const, text: t.text.trim() }
            )
          );
        })
        .filter((r): r is ReadingRow => Boolean(r));
    }

    return selectedPictures
      .filter((picId) => Boolean(vocabMap[picId]))
      .map((picId, idx) => ({
        id: `preview-quick-${idx}`,
        syllables: [cleanSubject, cleanSubject, cleanVerb],
        pictureId: picId,
      }));
  }, [builderMode, sentenceRows, selectedPictures, vocabMap, cleanSubject, cleanVerb]);

  const draftSeedSyllables = useMemo(() => {
    const set = new Set<string>([cleanTitle, cleanSubject, cleanVerb]);
    previewRows.forEach((row) => {
      parseRowTokens(row).forEach((tok) => {
        if (tok.type === 'syllable') set.add(tok.text);
      });
    });
    return Array.from(set).filter(Boolean);
  }, [cleanTitle, cleanSubject, cleanVerb, previewRows]);

  useEffect(() => {
    clearPreviewPlayback();
  }, [builderMode, cleanTitle, previewRows]);

  const previewSingleSyllable = (
    syl: string,
    stepIdx = 0,
    highlight?: { rowIndex: number; tokenIndex: number } | 'title'
  ) => {
    clearPreviewPlayback();
    const runId = ++previewRunIdRef.current;
    if (highlight) {
      setActivePreviewToken(highlight);
    }

    speakKhmerSmart({
      text: syl,
      kind: 'syllable',
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabMap,
      fallbackWaitMs: 540,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playSyllableChime(stepIdx, true, voiceEnabled);
        }
      },
      onDone: () => {
        if (previewRunIdRef.current !== runId) return;
        if (highlight) {
          setActivePreviewToken(null);
        }
      },
    });
  };

  const handleTapPreviewTitle = () => {
    if (editAudioMode) {
      clearPreviewPlayback();
      onOpenAudioInspector({
        scope: 'syllable',
        focusKey: `syllable:${toCustomAudioId('syllable', cleanTitle)}`,
        seedSyllables: draftSeedSyllables,
      });
      return;
    }
    previewSingleSyllable(cleanTitle, 0, 'title');
  };

  const handleTapPreviewSyllable = (
    rowIndex: number,
    tokenIndex: number,
    syl: string
  ) => {
    if (editAudioMode) {
      clearPreviewPlayback();
      onOpenAudioInspector({
        scope: 'syllable',
        focusKey: `syllable:${toCustomAudioId('syllable', syl)}`,
        seedSyllables: draftSeedSyllables,
      });
      return;
    }
    previewSingleSyllable(syl, tokenIndex, { rowIndex, tokenIndex });
  };

  const handleTapPreviewPicture = (
    rowIndex: number,
    tokenIndex: number,
    vocab: VocabItem
  ) => {
    clearPreviewPlayback();
    if (editAudioMode) {
      onOpenAudioInspector({
        scope: 'word',
        focusKey: `word:${vocab.id}`,
      });
      return;
    }
    const runId = ++previewRunIdRef.current;
    setActivePreviewToken({ rowIndex, tokenIndex });

    speakKhmerSmart({
      text: vocab.word,
      kind: 'word',
      preferredVocab: vocab,
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabMap,
      fallbackWaitMs: 650,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playRevealChime(true, voiceEnabled);
        }
      },
      onDone: () => {
        if (previewRunIdRef.current !== runId) return;
        setActivePreviewToken((prev) =>
          prev &&
          prev !== 'title' &&
          prev.rowIndex === rowIndex &&
          prev.tokenIndex === tokenIndex
            ? null
            : prev
        );
      },
    });
  };

  const buildPreviewRowQueueItems = (
    rowIndex: number,
    row: ReadingRow
  ): AudioQueueItem[] => {
    const tokens = parseRowTokens(row);
    return tokens.map((tok, idx): AudioQueueItem => {
      if (tok.type === 'syllable') {
        return {
          text: tok.text,
          kind: 'syllable',
          rate: 0.88,
          fallbackWaitMs: 560,
          onActivate: () => {
            setActivePreviewToken({ rowIndex, tokenIndex: idx });
          },
          onChime: (hasRecorded) => {
            if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
              playSyllableChime(idx, true, voiceEnabled);
            }
          },
        };
      }
      const vocab = vocabMap[tok.pictureId];
      return {
        text: vocab?.word || '',
        kind: 'word',
        preferredVocab: vocab,
        rate: 0.88,
        fallbackWaitMs: 650,
        onActivate: () => {
          setActivePreviewToken({ rowIndex, tokenIndex: idx });
        },
        onChime: (hasRecorded) => {
          if (vocab && chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playRevealChime(true, voiceEnabled);
          }
        },
      };
    });
  };

  const handlePlayPreviewRow = (rowIndex: number, row: ReadingRow) => {
    clearPreviewPlayback();
    const items = buildPreviewRowQueueItems(rowIndex, row);
    if (items.length === 0) return;

    const runId = ++previewRunIdRef.current;
    setIsPreviewPlaying(true);

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabMap,
      defaultRate: 0.88,
      defaultFallbackWaitMs: 560,
      gapMs: 110,
      onDone: () => {
        if (previewRunIdRef.current !== runId) return;
        setActivePreviewToken(null);
        setIsPreviewPlaying(false);
        playSuccessFanfare(chimeEnabled);
      },
    });
  };

  const handlePlayAllPreview = () => {
    if (!cleanTitle && previewRows.length === 0) return;
    clearPreviewPlayback();
    const runId = ++previewRunIdRef.current;
    setIsPreviewPlaying(true);

    const items: AudioQueueItem[] = [
      ...(cleanTitle
        ? [
            {
              text: cleanTitle,
              kind: 'syllable' as const,
              rate: 0.88,
              fallbackWaitMs: 820,
              onActivate: () => {
                setActivePreviewToken('title');
              },
              onChime: (hasRecorded: boolean) => {
                if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                  playSyllableChime(0, true, voiceEnabled);
                }
              },
            },
          ]
        : []),
      ...previewRows.flatMap((row, idx) => buildPreviewRowQueueItems(idx, row)),
    ];

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabMap,
      defaultRate: 0.88,
      defaultFallbackWaitMs: 560,
      gapMs: 140,
      onDone: () => {
        if (previewRunIdRef.current !== runId) return;
        setActivePreviewToken(null);
        setIsPreviewPlaying(false);
        if (previewRows.length > 0) {
          playSuccessFanfare(chimeEnabled);
        }
      },
    });
  };

  // Sentence Builder Manipulation Handlers
  const addSyllableTokensToRow = (rowIdx: number, rawInput: string) => {
    const parts = rawInput
      .trim()
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setErrorMsg('');
    setSentenceRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIdx) return row;
        const remaining = MAX_TOKENS_PER_ROW - row.tokens.length;
        if (remaining <= 0) return row;
        const additions: DraftToken[] = parts.slice(0, remaining).map((text) => ({
          uid: nextTokenUid(),
          type: 'syllable',
          text,
        }));
        return { ...row, tokens: [...row.tokens, ...additions] };
      })
    );
    previewSingleSyllable(parts[0], 0);
  };

  const addPictureTokenToRow = (rowIdx: number, pictureId: PictureId) => {
    const vocab = vocabMap[pictureId];
    if (!vocab) return;
    setErrorMsg('');

    let added = false;
    let newTokIdx = 0;
    setSentenceRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIdx) return row;
        if (row.tokens.length >= MAX_TOKENS_PER_ROW) {
          setErrorMsg(`ល្បះទី ${idx + 1} អាចដាក់បានច្រើនបំផុត ${MAX_TOKENS_PER_ROW} តួ។`);
          return row;
        }
        added = true;
        newTokIdx = row.tokens.length;
        return {
          ...row,
          tokens: [
            ...row.tokens,
            { uid: nextTokenUid(), type: 'picture', pictureId },
          ],
        };
      })
    );

    if (added) {
      setSelectedTokenRef({ rowIdx, tokIdx: newTokIdx });
    }
    speakKhmerSmart({
      text: vocab.word,
      kind: 'word',
      preferredVocab: vocab,
      voiceEnabled,
      rate: 0.88,
      customAudioMap,
      vocabItems: vocabMap,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playRevealChime(true, voiceEnabled);
        }
      },
    });
  };

  const moveTokenWithinRow = (rowIdx: number, tokIdx: number, direction: -1 | 1) => {
    const targetIdx = tokIdx + direction;
    setSentenceRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIdx) return row;
        if (targetIdx < 0 || targetIdx >= row.tokens.length) return row;
        const nextTokens = [...row.tokens];
        const [moved] = nextTokens.splice(tokIdx, 1);
        nextTokens.splice(targetIdx, 0, moved);
        return { ...row, tokens: nextTokens };
      })
    );
    setSelectedTokenRef({ rowIdx, tokIdx: targetIdx });
  };

  const moveTokenAcrossRows = (
    fromRowIdx: number,
    fromTokIdx: number,
    toRowIdx: number,
    toTokIdx?: number
  ) => {
    if (fromRowIdx === toRowIdx && toTokIdx === undefined) return;
    if (toRowIdx < 0 || toRowIdx >= sentenceRows.length) return;

    if (fromRowIdx !== toRowIdx && sentenceRows[toRowIdx].tokens.length >= MAX_TOKENS_PER_ROW) {
      setErrorMsg(`ល្បះទី ${toRowIdx + 1} ពេញហើយ (អតិបរមា ${MAX_TOKENS_PER_ROW} តួ)។`);
      return;
    }

    setErrorMsg('');
    let landedIdx = 0;

    setSentenceRows((prev) => {
      const sourceRow = prev[fromRowIdx];
      const targetRow = prev[toRowIdx];
      if (!sourceRow || !targetRow || !sourceRow.tokens[fromTokIdx]) return prev;
      if (fromRowIdx !== toRowIdx && targetRow.tokens.length >= MAX_TOKENS_PER_ROW) {
        return prev;
      }

      const movedToken = sourceRow.tokens[fromTokIdx];

      if (fromRowIdx === toRowIdx) {
        const nextTokens = [...sourceRow.tokens];
        nextTokens.splice(fromTokIdx, 1);
        const rawInsert = toTokIdx !== undefined ? toTokIdx : nextTokens.length;
        const insertIdx = Math.max(0, Math.min(nextTokens.length, rawInsert));
        nextTokens.splice(insertIdx, 0, movedToken);
        landedIdx = insertIdx;
        return prev.map((r, i) => (i === fromRowIdx ? { ...r, tokens: nextTokens } : r));
      }

      const nextSourceTokens = sourceRow.tokens.filter((_, i) => i !== fromTokIdx);
      const nextTargetTokens = [...targetRow.tokens];
      const insertIdx =
        toTokIdx !== undefined
          ? Math.max(0, Math.min(nextTargetTokens.length, toTokIdx))
          : nextTargetTokens.length;
      nextTargetTokens.splice(insertIdx, 0, movedToken);
      landedIdx = insertIdx;

      return prev.map((r, i) => {
        if (i === fromRowIdx) return { ...r, tokens: nextSourceTokens };
        if (i === toRowIdx) return { ...r, tokens: nextTargetTokens };
        return r;
      });
    });

    setActiveRowIdx(toRowIdx);
    setSelectedTokenRef({ rowIdx: toRowIdx, tokIdx: landedIdx });
  };

  const removeTokenFromRow = (rowIdx: number, tokIdx: number) => {
    setSentenceRows((prev) =>
      prev.map((row, idx) =>
        idx === rowIdx
          ? { ...row, tokens: row.tokens.filter((_, i) => i !== tokIdx) }
          : row
      )
    );
    setSelectedTokenRef(null);
  };

  const addSentenceRow = () => {
    if (sentenceRows.length >= MAX_ROWS) {
      setErrorMsg(`មេរៀនមួយអាចមានល្បះច្រើនបំផុត ${MAX_ROWS} ជួរ។`);
      return;
    }
    const newRowIdx = sentenceRows.length;
    setSentenceRows((prev) => [
      ...prev,
      {
        id: `draft-row-${Date.now()}`,
        tokens: [{ uid: nextTokenUid(), type: 'syllable', text: cleanSubject }],
      },
    ]);
    setActiveRowIdx(newRowIdx);
    setSelectedTokenRef(null);
  };

  const moveSentenceRow = (rowIdx: number, direction: -1 | 1) => {
    const targetIdx = rowIdx + direction;
    if (targetIdx < 0 || targetIdx >= sentenceRows.length) return;
    setSentenceRows((prev) => {
      const next = [...prev];
      const [moved] = next.splice(rowIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setActiveRowIdx(targetIdx);
    setSelectedTokenRef(null);
  };

  const removeSentenceRow = (rowIdx: number) => {
    if (sentenceRows.length <= 1) return;
    setSentenceRows((prev) => prev.filter((_, idx) => idx !== rowIdx));
    setActiveRowIdx((prev) => Math.max(0, Math.min(prev, sentenceRows.length - 2)));
    setSelectedTokenRef(null);
  };

  const togglePicture = (id: PictureId) => {
    setErrorMsg('');
    if (builderMode === 'sentence') {
      addPictureTokenToRow(activeRowIdx, id);
      return;
    }

    const willAdd = !selectedPictures.includes(id);
    if (willAdd && vocabMap[id]) {
      const vocab = vocabMap[id];
      speakKhmerSmart({
        text: vocab.word,
        kind: 'word',
        preferredVocab: vocab,
        voiceEnabled,
        rate: 0.88,
        customAudioMap,
        vocabItems: vocabMap,
        onChime: (hasRecorded) => {
          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playRevealChime(true, voiceEnabled);
          }
        },
      });
    }
    setSelectedPictures((prev) => {
      if (prev.includes(id)) {
        return prev.filter((p) => p !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleStartEdit = (item: VocabItem) => {
    setEditError('');
    setEditingItem({ ...item });
  };

  const handleEditImageUpload = async (file: File) => {
    if (!editingItem) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320);
      setEditingItem((prev) => (prev ? { ...prev, imageDataUrl: dataUrl } : null));
      setEditError('');
    } catch {
      setEditError('មិនអាចបើកឯកសាររូបភាពនេះបានទេ។');
    }
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    if (!editingItem.word.trim()) {
      setEditError('សូមបញ្ចូលពាក្យខ្មែរសម្រាប់រូបភាពនេះ។');
      return;
    }
    onUpdateVocabItem({
      ...editingItem,
      word: editingItem.word.trim(),
    });
    setNoticeMsg(`បានកែសម្រួល «${editingItem.word.trim()}» រួចរាល់!`);
    setEditingItem(null);
  };

  const handleDeleteCard = (item: VocabItem) => {
    setSelectedPictures((prev) => prev.filter((id) => id !== item.id));
    setSentenceRows((prev) =>
      prev.map((row) => ({
        ...row,
        tokens: row.tokens.filter(
          (tok) => !(tok.type === 'picture' && tok.pictureId === item.id)
        ),
      }))
    );
    setSelectedTokenRef(null);
    if (editingItem?.id === item.id) {
      setEditingItem(null);
    }
    onDeleteVocabItem(item.id);
    setNoticeMsg(`បានលុបរូប «${item.word}» ចេញជាស្ថាពរ។`);
  };

  const buildLessonPayload = (targetId: string): ReadingLesson | null => {
    if (!lessonTitle.trim()) {
      setErrorMsg('សូមបញ្ចូលចំណងជើងមេរៀន។');
      return null;
    }
    if (previewRows.length === 0) {
      setErrorMsg(
        builderMode === 'sentence'
          ? 'សូមបន្ថែមពាក្យ ឬ រូបភាពយ៉ាងតិច ១ ក្នុងល្បះ។'
          : 'សូមជ្រើសរើសរូបភាពយ៉ាងតិច ១ សម្រាប់មេរៀន។'
      );
      return null;
    }

    const finalRows: ReadingRow[] = previewRows.map((row, idx) => ({
      ...row,
      id: `${targetId}-row-${idx}`,
    }));

    return {
      id: targetId,
      title: cleanTitle,
      subtitle:
        builderMode === 'sentence'
          ? `ល្បះបង្កើតខ្លួនឯង · ${finalRows.length} ជួរ`
          : `មេរៀនបង្កើតថ្មី · ${finalRows.length} ជួរ`,
      isCustom: true,
      rows: finalRows,
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = editingLesson ? editingLesson.id : `custom-${Date.now()}`;
    const lessonPayload = buildLessonPayload(targetId);
    if (!lessonPayload) return;

    clearPreviewPlayback();
    playSuccessFanfare(chimeEnabled);
    if (editingLesson) {
      onUpdateLesson(lessonPayload);
    } else {
      onCreateLesson(lessonPayload);
    }
  };

  const handleSaveAsNewLesson = () => {
    const lessonPayload = buildLessonPayload(`custom-${Date.now()}`);
    if (!lessonPayload) return;
    clearPreviewPlayback();
    playSuccessFanfare(chimeEnabled);
    onCreateLesson(lessonPayload);
  };

  const handleStartNewLessonDraft = () => {
    onSelectEditingLesson(null);
    setNoticeMsg('');
    setErrorMsg('');
    setTitleManuallyEdited(false);
    setLessonTitle('ចា ចា');
    const firstPic = vocabList[0]?.id;
    const secondPic = vocabList[1]?.id || firstPic;
    const row1Tokens: DraftToken[] = [
      { uid: nextTokenUid(), type: 'syllable', text: 'ចា' },
      { uid: nextTokenUid(), type: 'syllable', text: 'ឆា' },
    ];
    if (firstPic) {
      row1Tokens.push({ uid: nextTokenUid(), type: 'picture', pictureId: firstPic });
    }
    const row2Tokens: DraftToken[] = [];
    if (secondPic) {
      row2Tokens.push({ uid: nextTokenUid(), type: 'picture', pictureId: secondPic });
    }
    row2Tokens.push({ uid: nextTokenUid(), type: 'syllable', text: 'ឆ្ងាញ់' });
    setSentenceRows([
      { id: `draft-row-1-${Date.now()}`, tokens: row1Tokens },
      { id: `draft-row-2-${Date.now()}`, tokens: row2Tokens },
    ]);
    setActiveRowIdx(0);
    setSelectedTokenRef(null);
    setConfirmDeleteLessonId(null);
  };

  const handleConfirmDeleteLesson = (lesson: ReadingLesson) => {
    if (!onDeleteLesson) return;
    clearPreviewPlayback();
    onDeleteLesson(lesson.id);
    setConfirmDeleteLessonId(null);
    if (editingLesson?.id === lesson.id) {
      handleStartNewLessonDraft();
    }
    setNoticeMsg(`បានលុបមេរៀន «${lesson.title}» រួចរាល់!`);
  };

  return (
    <form
      onSubmit={handleSave}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start"
    >
      {/* Left Configuration Form */}
      <section className="min-w-0 lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 space-y-7 shadow-sm">
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                {editingLesson ? `កែសម្រួលមេរៀន៖ ${editingLesson.title}` : 'បង្កើតមេរៀន និង ល្បះអានខ្លួនឯង'}
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                កំណត់ចំណងជើងតាមចិត្ត បង្កើតល្បះមួយ ឬ ច្រើន និងចល័តរូបភាពគ្រប់ទីតាំងក្នុងល្បះ
              </p>
            </div>
            {editingLesson && (
              <button
                type="button"
                onClick={handleStartNewLessonDraft}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 text-pink-600" />
                <span>បង្កើតមេរៀនថ្មី</span>
              </button>
            )}
          </div>

          {/* Saved Custom Lessons Bar for Re-editing */}
          {customLessons.length > 0 && (
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-700 inline-flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5 text-pink-600" />
                  <span>កែសម្រួលមេរៀនដែលបានបង្កើត ({customLessons.length})៖</span>
                </span>
                {editingLesson && (
                  <button
                    type="button"
                    onClick={handleStartNewLessonDraft}
                    className="text-xs font-semibold text-stone-500 hover:text-stone-900 underline whitespace-nowrap"
                  >
                    បោះបង់ការកែ
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
                <button
                  type="button"
                  onClick={handleStartNewLessonDraft}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
                    !editingLesson
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>បង្កើតថ្មី</span>
                </button>
                {customLessons.map((item) => {
                  const isEditingThisLesson = editingLesson?.id === item.id;
                  const isConfirmingThis = confirmDeleteLessonId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`inline-flex items-center rounded-lg border shrink-0 overflow-hidden transition-colors ${
                        isConfirmingThis
                          ? 'border-rose-400 bg-rose-50'
                          : isEditingThisLesson
                          ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                          : 'bg-white text-stone-800 border-stone-200 hover:border-pink-400'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteLessonId(null);
                          onSelectEditingLesson(item);
                        }}
                        className={`min-h-[38px] pl-3 pr-2 py-1.5 font-khmer-textbook text-sm font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                          isConfirmingThis
                            ? 'text-rose-900'
                            : isEditingThisLesson
                            ? 'text-white'
                            : 'text-stone-800 hover:text-pink-700'
                        }`}
                      >
                        <Pencil className="w-3 h-3 shrink-0" />
                        <span>{item.title}</span>
                      </button>
                      {onDeleteLesson && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteLessonId((curr) =>
                              curr === item.id ? null : item.id
                            );
                          }}
                          title={`លុបមេរៀន ${item.title}`}
                          aria-label={`លុបមេរៀន ${item.title}`}
                          className={`min-w-[34px] min-h-[38px] px-2 flex items-center justify-center border-l transition-colors ${
                            isConfirmingThis
                              ? 'border-rose-300 bg-rose-600 text-white'
                              : isEditingThisLesson
                              ? 'border-pink-500 text-pink-100 hover:bg-pink-700 hover:text-white'
                              : 'border-stone-200 text-stone-400 hover:bg-rose-50 hover:text-rose-600'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {confirmDeleteLessonId &&
                (() => {
                  const targetLesson = customLessons.find(
                    (l) => l.id === confirmDeleteLessonId
                  );
                  if (!targetLesson) return null;
                  return (
                    <div className="mt-2 pt-2.5 border-t border-rose-200 flex flex-wrap items-center justify-between gap-2 bg-rose-50/90 rounded-lg px-3 py-2">
                      <span className="text-xs font-semibold text-rose-900">
                        តើអ្នកពិតជាចង់លុបមេរៀន «{targetLesson.title}» ជាស្ថាពរមែនទេ?
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteLesson(targetLesson)}
                          className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>បញ្ជាក់លុប</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLessonId(null)}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-stone-300 bg-white text-stone-700 text-xs font-semibold hover:bg-stone-100"
                        >
                          បោះបង់
                        </button>
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}
        </div>

        {/* 1. Custom Lesson Title (Readable + Editable) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="lesson-title-input"
              className="text-sm font-bold text-stone-800 inline-flex items-center gap-1.5"
            >
              <Type className="w-4 h-4 text-pink-600" />
              <span>១. ចំណងជើងមេរៀន (កំណត់តាមចិត្ត &amp; អានបាន)</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              id="lesson-title-input"
              type="text"
              maxLength={80}
              value={lessonTitle}
              onChange={(e) => {
                setTitleManuallyEdited(true);
                setLessonTitle(e.target.value);
              }}
              placeholder="សរសេរចំណងជើងមេរៀន..."
              className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-stone-300 font-khmer-textbook text-xl font-bold text-[#E11D74] focus:outline-none focus:border-pink-500"
            />
            <button
              type="button"
              onClick={() => previewSingleSyllable(cleanTitle, 0, 'title')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-800 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4 text-pink-600" />
              <span>ស្ដាប់ចំណងជើង</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenAudioInspector({
                  scope: 'syllable',
                  focusKey: `syllable:${toCustomAudioId('syllable', cleanTitle)}`,
                  seedSyllables: draftSeedSyllables,
                })
              }
              className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="ថតសំឡេងចំណងជើង"
            >
              <Mic className="w-3.5 h-3.5 text-pink-600" />
              <span>ថតសំឡេង</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_TITLES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTitleManuallyEdited(true);
                  setLessonTitle(t);
                  previewSingleSyllable(t, 0, 'title');
                }}
                className={`min-h-[36px] px-3 py-1 rounded-lg font-khmer-textbook text-base font-bold border transition-colors ${
                  lessonTitle === t
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-pink-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Builder Mode Switch: Custom Flexible Sentences vs Quick Template */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-stone-800 inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-pink-600" />
              <span>២. រៀបចំល្បះអាន</span>
            </span>

            <div
              className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-xl w-full sm:w-auto"
              role="tablist"
              aria-label="របៀបបង្កើតល្បះ"
            >
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'sentence'}
                onClick={() => setBuilderMode('sentence')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  builderMode === 'sentence'
                    ? 'bg-white text-pink-700 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                បង្កើតល្បះខ្លួនឯង
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'quick'}
                onClick={() => setBuilderMode('quick')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  builderMode === 'quick'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                គំរូរហ័ស (៤ ជួរ)
              </button>
            </div>
          </div>

          {builderMode === 'sentence' ? (
            <div className="space-y-3.5">
              <p className="text-xs text-stone-500">
                ចុចលើល្បះណាមួយដើម្បីបន្ថែមពាក្យ ឬ រូបភាព · អូស ឬ ចុចលើតួអក្សរ/រូបភាព ដើម្បីចល័តទៅទីតាំងណាក៏បាន (ក្នុងល្បះ ឬ ឆ្លងល្បះ)
              </p>

              <div className="space-y-3">
                {sentenceRows.map((row, rowIdx) => {
                  const isActiveRow = activeRowIdx === rowIdx;
                  const selectedInThisRow =
                    selectedTokenRef?.rowIdx === rowIdx
                      ? row.tokens[selectedTokenRef.tokIdx]
                      : null;

                  return (
                    <div
                      key={row.id}
                      onClick={() => setActiveRowIdx(rowIdx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedToken) {
                          moveTokenAcrossRows(
                            draggedToken.rowIdx,
                            draggedToken.tokIdx,
                            rowIdx
                          );
                          setDraggedToken(null);
                        }
                      }}
                      className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors ${
                        isActiveRow
                          ? 'bg-pink-50/40 border-pink-400'
                          : 'bg-stone-50/70 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {/* Row Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span className={isActiveRow ? 'text-pink-700' : 'text-stone-700'}>
                            ល្បះទី {rowIdx + 1}
                          </span>
                          <span aria-hidden="true" className="text-stone-300">
                            ·
                          </span>
                          <span className="text-stone-500 font-medium tabular-nums">
                            {row.tokens.length} / {MAX_TOKENS_PER_ROW} តួ
                          </span>
                          {isActiveRow && (
                            <>
                              <span aria-hidden="true" className="text-stone-300">
                                ·
                              </span>
                              <span className="text-pink-600">កំពុងជ្រើសបញ្ចូល</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={rowIdx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSentenceRow(rowIdx, -1);
                            }}
                            title="រំកិលល្បះឡើងលើ"
                            aria-label="រំកិលល្បះឡើងលើ"
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-200 bg-white text-stone-600 hover:text-stone-900 disabled:opacity-35 inline-flex items-center justify-center"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={rowIdx === sentenceRows.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSentenceRow(rowIdx, 1);
                            }}
                            title="រំកិលល្បះចុះក្រោម"
                            aria-label="រំកិលល្បះចុះក្រោម"
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-200 bg-white text-stone-600 hover:text-stone-900 disabled:opacity-35 inline-flex items-center justify-center"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={row.tokens.length === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              const serialized = serializeTokensToRow(
                                row.id,
                                row.tokens
                                  .filter(
                                    (t): t is { uid: string; type: 'syllable'; text: string } | { uid: string; type: 'picture'; pictureId: PictureId } =>
                                      t.type === 'syllable'
                                        ? Boolean(t.text?.trim())
                                        : Boolean(t.pictureId && vocabMap[t.pictureId])
                                  )
                                  .map((t) =>
                                    t.type === 'picture'
                                      ? { type: 'picture' as const, pictureId: t.pictureId }
                                      : { type: 'syllable' as const, text: t.text.trim() }
                                  )
                              );
                              handlePlayPreviewRow(rowIdx, serialized);
                            }}
                            title="ស្ដាប់ល្បះនេះ"
                            aria-label="ស្ដាប់ល្បះនេះ"
                            className="min-h-[36px] px-2.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-35"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>ស្ដាប់</span>
                          </button>
                          {sentenceRows.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSentenceRow(rowIdx);
                              }}
                              title="លុបល្បះនេះ"
                              aria-label="លុបល្បះនេះ"
                              className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-200 bg-white text-stone-500 hover:text-rose-600 hover:border-rose-300 inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Ordered Mixed Tokens (Syllables & Pictures) */}
                      {row.tokens.length === 0 ? (
                        <p className="text-xs text-stone-400 py-3 text-center border border-dashed border-stone-300 rounded-xl bg-white">
                          ល្បះទទេ — ចុចបន្ថែមពាក្យខាងក្រោម ឬ ចុចរូបភាពពីផ្នែកទី ៣
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {row.tokens.map((tok, tokIdx) => {
                            const isSelected =
                              selectedTokenRef?.rowIdx === rowIdx &&
                              selectedTokenRef?.tokIdx === tokIdx;
                            const vocab =
                              tok.type === 'picture' && tok.pictureId
                                ? vocabMap[tok.pictureId]
                                : undefined;

                            return (
                              <button
                                key={tok.uid}
                                type="button"
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDraggedToken({ rowIdx, tokIdx });
                                }}
                                onDragEnd={() => setDraggedToken(null)}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (draggedToken) {
                                    moveTokenAcrossRows(
                                      draggedToken.rowIdx,
                                      draggedToken.tokIdx,
                                      rowIdx,
                                      tokIdx
                                    );
                                    setDraggedToken(null);
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveRowIdx(rowIdx);
                                  setSelectedTokenRef({ rowIdx, tokIdx });
                                  if (tok.type === 'syllable' && tok.text) {
                                    previewSingleSyllable(tok.text, tokIdx);
                                  } else if (vocab) {
                                    speakKhmerSmart({
                                      text: vocab.word,
                                      kind: 'word',
                                      preferredVocab: vocab,
                                      voiceEnabled,
                                      rate: 0.85,
                                      customAudioMap,
                                      vocabItems: vocabMap,
                                      onChime: (hasRecorded) => {
                                        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                                          playRevealChime(true, voiceEnabled);
                                        }
                                      },
                                    });
                                  }
                                }}
                                className={`min-h-[48px] px-2.5 py-1.5 rounded-xl border-2 inline-flex items-center gap-1.5 transition-all cursor-grab active:cursor-grabbing ${
                                  isSelected
                                    ? 'bg-amber-50 border-amber-500 shadow-xs'
                                    : 'bg-white border-stone-200 hover:border-pink-300'
                                }`}
                              >
                                <GripVertical
                                  className="w-3.5 h-3.5 text-stone-300 shrink-0"
                                  aria-hidden="true"
                                />
                                {tok.type === 'picture' && vocab ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <PictureIllustration
                                      id={vocab.id}
                                      imageUrl={vocab.imageDataUrl}
                                      alt={vocab.word}
                                      className="w-9 h-9"
                                    />
                                    <span className="text-xs font-semibold text-stone-700">
                                      {vocab.word}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="font-khmer-textbook text-xl font-bold text-stone-900 px-1">
                                    {tok.text}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Selected Token Move / Reorder Controls (Touch-friendly) */}
                      {selectedTokenRef?.rowIdx === rowIdx && selectedInThisRow && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200/80"
                        >
                          <span className="text-xs font-semibold text-stone-600 mr-1">
                            ចល័តទីតាំង៖
                          </span>
                          <button
                            type="button"
                            disabled={selectedTokenRef.tokIdx === 0}
                            onClick={() =>
                              moveTokenWithinRow(rowIdx, selectedTokenRef.tokIdx, -1)
                            }
                            className="min-h-[38px] px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-800 hover:border-pink-400 disabled:opacity-35 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>ឆ្វេង</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedTokenRef.tokIdx >= row.tokens.length - 1}
                            onClick={() =>
                              moveTokenWithinRow(rowIdx, selectedTokenRef.tokIdx, 1)
                            }
                            className="min-h-[38px] px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-800 hover:border-pink-400 disabled:opacity-35 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>ស្ដាំ</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>

                          {sentenceRows.length > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={rowIdx === 0}
                                onClick={() =>
                                  moveTokenAcrossRows(
                                    rowIdx,
                                    selectedTokenRef.tokIdx,
                                    rowIdx - 1
                                  )
                                }
                                className="min-h-[38px] px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-800 hover:border-pink-400 disabled:opacity-35 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                                <span>ទៅល្បះលើ</span>
                              </button>
                              <button
                                type="button"
                                disabled={rowIdx >= sentenceRows.length - 1}
                                onClick={() =>
                                  moveTokenAcrossRows(
                                    rowIdx,
                                    selectedTokenRef.tokIdx,
                                    rowIdx + 1
                                  )
                                }
                                className="min-h-[38px] px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-800 hover:border-pink-400 disabled:opacity-35 inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                                <span>ទៅល្បះក្រោម</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              removeTokenFromRow(rowIdx, selectedTokenRef.tokIdx)
                            }
                            className="min-h-[38px] px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 whitespace-nowrap ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ដកចេញ</span>
                          </button>
                        </div>
                      )}

                      {/* Active Row Word/Syllable Inserter */}
                      {isActiveRow && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-2 border-t border-pink-200/70 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={wordDraft}
                              onChange={(e) => setWordDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (wordDraft.trim()) {
                                    addSyllableTokensToRow(rowIdx, wordDraft);
                                    setWordDraft('');
                                  }
                                }
                              }}
                              placeholder={`វាយព្យាង្គ ឬ ពាក្យចូលល្បះទី ${rowIdx + 1}...`}
                              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-stone-300 bg-white font-khmer-textbook text-base font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                            />
                            <button
                              type="button"
                              disabled={!wordDraft.trim()}
                              onClick={() => {
                                addSyllableTokensToRow(rowIdx, wordDraft);
                                setWordDraft('');
                              }}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>បន្ថែមពាក្យ</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {SENTENCE_WORD_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => addSyllableTokensToRow(rowIdx, chip)}
                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-khmer-textbook text-base font-bold text-stone-800 hover:border-pink-400 hover:text-pink-700"
                              >
                                + {chip}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={sentenceRows.length >= MAX_ROWS}
                onClick={addSentenceRow}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-pink-400 bg-pink-50/40 text-pink-700 text-xs sm:text-sm font-semibold hover:bg-pink-50 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <PlusCircle className="w-4 h-4" />
                <span>បន្ថែមល្បះថ្មី ({sentenceRows.length} / {MAX_ROWS})</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Subject Syllable */}
              <div className="space-y-2.5">
                <label
                  htmlFor="subject-input"
                  className="block text-xs sm:text-sm font-bold text-stone-700"
                >
                  ព្យាង្គគោល (ឧទាហរណ៍៖ ខា, កិ, ចា)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_SUBJECTS.map((s, idx) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSubject(s);
                        if (!titleManuallyEdited) {
                          setLessonTitle(`${s} ${s}`);
                        }
                        previewSingleSyllable(s, idx);
                      }}
                      className={`px-3.5 py-2 rounded-xl font-khmer-textbook text-xl font-bold border transition-colors ${
                        subject === s
                          ? 'bg-pink-600 text-white border-pink-600'
                          : 'bg-white text-stone-800 border-stone-200 hover:border-pink-300'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                  <input
                    id="subject-input"
                    type="text"
                    maxLength={8}
                    value={subject}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSubject(val);
                      if (!titleManuallyEdited && val.trim()) {
                        setLessonTitle(`${val.trim()} ${val.trim()}`);
                      }
                    }}
                    placeholder="វាយព្យាង្គ..."
                    className="w-28 px-3 py-2 rounded-xl border border-stone-300 font-khmer-textbook text-lg font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              {/* Action Verb */}
              <div className="space-y-2.5">
                <label
                  htmlFor="verb-input"
                  className="block text-xs sm:text-sm font-bold text-stone-700"
                >
                  ពាក្យកិរិយាសព្ទ (ឧទាហរណ៍៖ ឆា, ទិញ, រក)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_VERBS.map((v, idx) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setVerb(v);
                        previewSingleSyllable(v, idx);
                      }}
                      className={`px-3.5 py-2 rounded-xl font-khmer-textbook text-lg font-bold border transition-colors ${
                        verb === v
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                  <input
                    id="verb-input"
                    type="text"
                    maxLength={10}
                    value={verb}
                    onChange={(e) => setVerb(e.target.value)}
                    placeholder="វាយពាក្យ..."
                    className="w-32 px-3 py-2 rounded-xl border border-stone-300 font-khmer-textbook text-lg font-bold text-stone-900 focus:outline-none focus:border-stone-700"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Picture Gallery Picker + AI Prompt Export / Batch Import / Manage */}
        <div className="space-y-4 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-stone-800">
              {builderMode === 'sentence'
                ? `៣. ជ្រើសរើសរូបភាពដាក់ចូលល្បះទី ${activeRowIdx + 1}`
                : '៣. ជ្រើសរើសរូបភាពតំណាងពាក្យ (រហូតដល់ ៤ រូប)'}
            </span>
            {builderMode === 'quick' && (
              <span className="text-xs font-semibold text-pink-700 tabular-nums">
                បានជ្រើស {selectedPictures.length} / 4
              </span>
            )}
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setStudioMode((prev) => (prev === 'export' ? 'closed' : 'export'))
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                studioMode === 'export'
                  ? 'bg-pink-600 text-white border-pink-600'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>គំរូនាំចេញ Prompt ឱ្យ AI</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setStudioMode((prev) => (prev === 'import' ? 'closed' : 'import'))
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                studioMode === 'import'
                  ? 'bg-pink-600 text-white border-pink-600'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>នាំចូលរូបភាពពី AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setManageMode((prev) => !prev);
                if (manageMode) setEditingItem(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                manageMode
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{manageMode ? 'បិទការកែសម្រួល' : 'កែរូប / ថតសំឡេង / លុប'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAudioInspector('all')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-200 bg-white text-stone-700 hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-600" />
              <span>ពិនិត្យសំឡេងទាំងអស់</span>
            </button>
          </div>

          {noticeMsg && (
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
              <span>{noticeMsg}</span>
              <button
                type="button"
                onClick={() => setNoticeMsg('')}
                className="text-emerald-700 hover:text-emerald-900"
                aria-label="បិទសារ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {studioMode !== 'closed' && (
            <PromptImageStudio
              initialTab={studioMode}
              existingVocab={vocabList}
              onImportComplete={(items) => {
                onImportVocabItems(items);
                playSuccessFanfare(chimeEnabled);
                setNoticeMsg(`បាននាំចូលរូបភាពចំនួន ${items.length} រូបដោយជោគជ័យ!`);
                setStudioMode('closed');
              }}
              onClose={() => setStudioMode('closed')}
            />
          )}

          {/* Inline Single Picture Card Editor */}
          {editingItem && (
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <h3 className="text-sm font-bold text-stone-900">
                  កែសម្រួលរូបតំណាងពាក្យ
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="p-1 text-stone-500 hover:text-stone-900"
                  aria-label="បិទ"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="p-3 rounded-2xl bg-white border border-stone-200 shrink-0">
                  <PictureIllustration
                    id={editingItem.id}
                    imageUrl={editingItem.imageDataUrl}
                    alt={editingItem.word}
                    className="w-20 h-20"
                  />
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="edit-word-input"
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        ពាក្យខ្មែរ
                      </label>
                      <input
                        id="edit-word-input"
                        type="text"
                        value={editingItem.word}
                        onChange={(e) =>
                          setEditingItem((prev) =>
                            prev ? { ...prev, word: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-khmer-textbook text-base font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-cat-select"
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        ប្រភេទ
                      </label>
                      <select
                        id="edit-cat-select"
                        value={editingItem.category}
                        onChange={(e) =>
                          setEditingItem((prev) =>
                            prev
                              ? { ...prev, category: e.target.value as VocabCategory }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm font-semibold text-stone-800 focus:outline-none focus:border-pink-500"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={editFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleEditImageUpload(file);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>ប្ដូររូបភាពថ្មី</span>
                    </button>

                    {builtInIds.has(editingItem.id) &&
                      (editingItem.imageDataUrl || editingItem.audioDataUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetBuiltInVocabItem(editingItem.id);
                            setEditingItem(null);
                            setNoticeMsg('បានស្ដាររូប និងសំឡេងដើមឡើងវិញ!');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>ប្រើរូប និងសំឡេងដើមវិញ</span>
                        </button>
                      )}
                  </div>

                  {/* Voice Recording & Editing Section */}
                  <div className="pt-2.5 border-t border-stone-200 space-y-1.5">
                    <span className="block text-xs font-bold text-stone-700">
                      សំឡេងអានពាក្យ និង រូបភាព ({editingItem.word || '...'})
                    </span>
                    <VoiceRecorderControl
                      wordLabel={editingItem.word}
                      audioDataUrl={editingItem.audioDataUrl}
                      onChange={(nextAudio) =>
                        setEditingItem((prev) =>
                          prev ? { ...prev, audioDataUrl: nextAudio } : null
                        )
                      }
                    />
                  </div>
                </div>
              </div>

              {editError && (
                <p className="text-xs font-semibold text-rose-600">{editError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  បោះបង់
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>រក្សាទុកការកែសម្រួល</span>
                </button>
              </div>
            </div>
          )}

          {vocabList.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-stone-300 text-center space-y-3">
              <p className="text-sm text-stone-500">
                មិនមានរូបតំណាងនៅក្នុងបញ្ជីទេ (រូបភាពដែលបានលុបត្រូវបានដកចេញជាស្ថាពរ)។
              </p>
              <button
                type="button"
                onClick={() => setStudioMode('import')}
                className="px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-semibold hover:bg-pink-700 inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>នាំចូលរូបភាពថ្មី</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {vocabList.map((item) => {
                const isSelectedInQuick =
                  builderMode === 'quick' && selectedPictures.includes(item.id);
                const isInActiveSentence =
                  builderMode === 'sentence' &&
                  sentenceRows[activeRowIdx]?.tokens.some(
                    (t) => t.type === 'picture' && t.pictureId === item.id
                  );
                const isEditingThis = editingItem?.id === item.id;

                return (
                  <div key={item.id} className="relative group">
                    <button
                      type="button"
                      onClick={() =>
                        manageMode ? handleStartEdit(item) : togglePicture(item.id)
                      }
                      className={`w-full p-2.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all ${
                        isEditingThis
                          ? 'bg-amber-50 border-amber-500 shadow-xs'
                          : (isSelectedInQuick || isInActiveSentence) && !manageMode
                          ? 'bg-pink-50/70 border-pink-500 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {isSelectedInQuick && !manageMode && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-pink-600 text-white flex items-center justify-center z-10">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <PictureIllustration
                        id={item.id}
                        imageUrl={item.imageDataUrl}
                        alt={item.word}
                        className="w-14 h-14"
                      />
                      <span className="font-khmer-textbook text-sm font-bold text-stone-800 truncate max-w-full inline-flex items-center gap-1">
                        <span className="truncate">{item.word}</span>
                        {item.audioDataUrl && (
                          <Volume2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-label="មានសំឡេងថតផ្ទាល់"
                          />
                        )}
                      </span>
                    </button>

                    {/* Edit & Delete Controls */}
                    <div
                      className={`absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none transition-opacity z-10 ${
                        manageMode
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEdit(item);
                        }}
                        title={`កែសម្រួល ${item.word}`}
                        aria-label={`កែសម្រួល ${item.word}`}
                        className="pointer-events-auto w-6 h-6 rounded-full bg-white border border-stone-200 text-stone-600 hover:text-amber-700 hover:border-amber-400 flex items-center justify-center shadow-xs"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCard(item);
                        }}
                        title={`លុប ${item.word} ជាស្ថាពរ`}
                        aria-label={`លុប ${item.word} ជាស្ថាពរ`}
                        className="pointer-events-auto w-6 h-6 rounded-full bg-white border border-stone-200 text-stone-500 hover:text-rose-600 hover:border-rose-400 flex items-center justify-center shadow-xs"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {errorMsg && (
          <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
        )}

        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-xl bg-pink-600 text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center justify-center gap-2"
          >
            {editingLesson ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
            <span>{editingLesson ? 'រក្សាទុកការកែសម្រួល' : 'រក្សាទុក និង អានមេរៀននេះ'}</span>
          </button>

          {editingLesson && (
            <button
              type="button"
              onClick={handleSaveAsNewLesson}
              className="w-full sm:w-auto min-h-[46px] px-5 py-3 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>រក្សាទុកជាមេរៀនថ្មី</span>
            </button>
          )}

          {editingLesson && onDeleteLesson && (
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteLessonId === editingLesson.id) {
                  handleConfirmDeleteLesson(editingLesson);
                } else {
                  setConfirmDeleteLessonId(editingLesson.id);
                }
              }}
              className={`w-full sm:w-auto min-h-[46px] px-5 py-3 rounded-xl border text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                confirmDeleteLessonId === editingLesson.id
                  ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {confirmDeleteLessonId === editingLesson.id
                  ? 'ចុចម្ដងទៀតដើម្បីបញ្ជាក់លុប'
                  : 'លុបមេរៀននេះ'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Right Live Sheet Preview */}
      <aside className="min-w-0 lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-stone-500">
              ទិដ្ឋភាពមេរៀនសាកល្បង
            </span>
            <span className="block text-xs text-stone-400 mt-0.5">
              ចុចលើចំណងជើង ព្យាង្គ រូបភាព ឬ ប៊ូតុងស្តាប់ ដើម្បីសាកល្បងសំឡេង
            </span>
          </div>
          <button
            ref={(el) => {
              previewTokenRefs.current['__title__'] = el;
            }}
            type="button"
            onClick={handleTapPreviewTitle}
            title="ចុចដើម្បីស្ដាប់សំឡេងចំណងជើង"
            className={`relative min-h-[44px] px-3 py-1 rounded-xl font-khmer-textbook text-2xl font-bold text-[#E11D74] inline-flex items-center gap-2 transition-all duration-150 max-w-full ${
              activePreviewToken === 'title'
                ? 'bg-pink-100 ring-2 ring-pink-400 -translate-y-1.5 scale-105 shadow-md animate-gentle-pop'
                : 'hover:bg-pink-50/70 active:scale-95'
            }`}
          >
            <span className="truncate">{cleanTitle}</span>
            <Volume2 className="w-4 h-4 text-pink-500 shrink-0" />
            {activePreviewToken === 'title' && (
              <PointerMarker
                config={pointerConfig}
                scaleMultiplier={0.85}
                className="absolute -bottom-3 -right-2"
              />
            )}
          </button>
        </div>

        {/* Sound Preview & Edit Toolbar */}
        <div className="space-y-3 pb-3 border-b border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            {isPreviewPlaying ? (
              <button
                type="button"
                onClick={clearPreviewPlayback}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>ឈប់អាន</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={previewRows.length === 0 && !cleanTitle}
                onClick={handlePlayAllPreview}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>ស្ដាប់សាកល្បងទាំងអស់</span>
              </button>
            )}

            <button
              type="button"
              aria-pressed={editAudioMode}
              onClick={() => setEditAudioMode((prev) => !prev)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                editAudioMode
                  ? 'bg-pink-600 border-pink-600 text-white'
                  : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>{editAudioMode ? 'កំពុងកែសំឡេង (ចុចតួ)' : 'ចុចតួដើម្បីកែសំឡេង'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenAudioInspector({
                  scope: 'syllable',
                  focusKey: `syllable:${toCustomAudioId('syllable', cleanTitle)}`,
                  seedSyllables: draftSeedSyllables,
                })
              }
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-600 shrink-0" />
              <span>កែសំឡេងព្យាង្គ</span>
            </button>
          </div>

          <AudioModeControl
            compact
            audioMode={audioMode}
            onChangeAudioMode={onChangeAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={onToggleBgMusic}
          />

          <PointerControlBar
            compact
            pointerConfig={pointerConfig}
            onToggleEnabled={onTogglePointerEnabled}
            onOpenCustomizer={onOpenPointerCustomizer}
            onChangeSizePx={onChangePointerSize}
          />

          {editAudioMode && (
            <p className="text-xs font-semibold text-pink-700">
              ចុចលើចំណងជើង ព្យាង្គ ឬ រូបភាពណាមួយខាងក្រោម ដើម្បីថត ឬ កែសំឡេងផ្ទាល់។
            </p>
          )}
        </div>

        {previewRows.length === 0 ? (
          <p className="text-sm text-stone-400 py-12 text-center">
            {builderMode === 'sentence'
              ? 'សូមបន្ថែមពាក្យ ឬ រូបភាពចូលក្នុងល្បះខាងឆ្វេង'
              : 'សូមជ្រើសរើសរូបភាពពីបញ្ជីខាងឆ្វេង'}
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {previewRows.map((row, rowIdx) => {
              const tokens = parseRowTokens(row);
              return (
                <div
                  key={row.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                    {tokens.map((tok, tokIdx) => {
                      const isHighlighted =
                        activePreviewToken !== 'title' &&
                        activePreviewToken?.rowIndex === rowIdx &&
                        activePreviewToken?.tokenIndex === tokIdx;

                      if (tok.type === 'syllable') {
                        const hasCustomSyl = Boolean(
                          resolveRecordedAudioUrl({
                            text: tok.text,
                            kind: 'syllable',
                            customAudioMap,
                            vocabItems: vocabMap,
                          })
                        );
                        return (
                          <button
                            key={tok.id}
                            ref={(el) => {
                              previewTokenRefs.current[`${rowIdx}:${tokIdx}`] = el;
                            }}
                            type="button"
                            onClick={() =>
                              handleTapPreviewSyllable(rowIdx, tokIdx, tok.text)
                            }
                            title={
                              editAudioMode
                                ? `កែសំឡេងព្យាង្គ ${tok.text}`
                                : `ស្ដាប់ព្យាង្គ ${tok.text}`
                            }
                            aria-label={`ស្ដាប់ព្យាង្គ ${tok.text}`}
                            className={`relative min-h-[44px] px-2 py-1 rounded-xl font-khmer-textbook text-2xl sm:text-3xl font-bold transition-all duration-150 inline-flex items-center gap-1 select-none ${
                              isHighlighted
                                ? 'bg-amber-300 text-stone-950 ring-2 ring-amber-500 -translate-y-1.5 scale-110 shadow-md animate-gentle-pop'
                                : editAudioMode
                                ? 'text-pink-700 bg-pink-50/70 hover:bg-pink-100'
                                : 'text-stone-900 hover:bg-amber-50 active:scale-95'
                            }`}
                          >
                            <span>{tok.text}</span>
                            {hasCustomSyl && (
                              <Volume2
                                className="w-3 h-3 text-emerald-600 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {isHighlighted && (
                              <PointerMarker
                                config={pointerConfig}
                                scaleMultiplier={0.8}
                                className="absolute -bottom-3 -right-2"
                              />
                            )}
                          </button>
                        );
                      }

                      const vocab = vocabMap[tok.pictureId];
                      if (!vocab) return null;

                      return (
                        <button
                          key={tok.id}
                          ref={(el) => {
                            previewTokenRefs.current[`${rowIdx}:${tokIdx}`] = el;
                          }}
                          type="button"
                          onClick={() =>
                            handleTapPreviewPicture(rowIdx, tokIdx, vocab)
                          }
                          title={
                            editAudioMode
                              ? `កែសំឡេងពាក្យ ${vocab.word}`
                              : `ស្ដាប់ពាក្យ ${vocab.word}`
                          }
                          aria-label={`ស្ដាប់ពាក្យ ${vocab.word}`}
                          className={`relative min-h-[48px] flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all duration-150 ${
                            isHighlighted
                              ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400 -translate-y-1.5 scale-105 shadow-md animate-gentle-pop'
                              : editAudioMode
                              ? 'bg-pink-50/60 border-pink-300 hover:border-pink-500'
                              : 'bg-stone-50 border-stone-200 hover:border-pink-300 hover:bg-pink-50/30 active:scale-95'
                          }`}
                        >
                          <PictureIllustration
                            id={tok.pictureId}
                            imageUrl={vocab.imageDataUrl}
                            alt={vocab.word}
                            className="w-11 h-11"
                          />
                          <span className="text-xs font-semibold text-stone-700 inline-flex items-center gap-1">
                            <span>({vocab.word})</span>
                            {vocab.audioDataUrl && (
                              <Volume2
                                className="w-3 h-3 text-emerald-600 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          {isHighlighted && (
                            <PointerMarker
                              config={pointerConfig}
                              scaleMultiplier={0.85}
                              className="absolute -bottom-3 -right-2"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePlayPreviewRow(rowIdx, row)}
                    title={`ស្ដាប់ជួរទី ${rowIdx + 1}`}
                    aria-label={`ស្ដាប់ជួរទី ${rowIdx + 1}`}
                    className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900 transition-colors inline-flex items-center justify-center shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </form>
  );
};
