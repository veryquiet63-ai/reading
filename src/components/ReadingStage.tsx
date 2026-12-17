import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Mic,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  CustomAudioItem,
  PointerConfig,
  ReadingLesson,
  ReadingRow,
  ReadingSpeed,
  VocabItem,
  WordVisibilityMode,
} from '../types/reading';
import {
  AudioQueueItem,
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playAudioTokenQueue,
  playRevealChime,
  playSuccessFanfare,
  playSyllableChime,
  speakKhmerSmart,
  stopSpeaking,
  toCustomAudioId,
} from '../utils/audio';
import { parseRowTokens, rowHasExplicitPicTokens } from '../utils/rowTokens';
import { AudioModeControl } from './AudioModeControl';
import { PictureIllustration } from './PictureIllustration';
import { PointerControlBar } from './PointerControlBar';
import { PointerMarker } from './PointerMarker';

interface ReadingStageProps {
  lessons: ReadingLesson[];
  vocabMap: Record<string, VocabItem>;
  customAudioMap: Record<string, CustomAudioItem>;
  activeLessonId: string;
  onSelectLesson: (id: string) => void;
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  completedRowIds: string[];
  onMarkRowCompleted: (rowId: string) => void;
  onResetLessonProgress: (lessonId: string) => void;
  autoPlaySignal: number;
  onEditCustomLesson?: (lesson: ReadingLesson) => void;
  onDeleteCustomLesson?: (lessonId: string) => void;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
  pointerConfig: PointerConfig;
  onTogglePointerEnabled: () => void;
  onOpenPointerCustomizer: () => void;
  onChangePointerSize?: (sizePx: number) => void;
}

const SPEED_MS: Record<ReadingSpeed, number> = {
  slow: 820,
  normal: 560,
  fast: 380,
};

const SPEED_GAP_MS: Record<ReadingSpeed, number> = {
  slow: 220,
  normal: 110,
  fast: 45,
};

export const ReadingStage: React.FC<ReadingStageProps> = ({
  lessons,
  vocabMap,
  customAudioMap,
  activeLessonId,
  onSelectLesson,
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  completedRowIds,
  onMarkRowCompleted,
  onResetLessonProgress,
  autoPlaySignal,
  onEditCustomLesson,
  onDeleteCustomLesson,
  onOpenAudioInspector,
  pointerConfig,
  onTogglePointerEnabled,
  onOpenPointerCustomizer,
  onChangePointerSize,
}) => {
  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);
  const lesson = lessons.find((l) => l.id === activeLessonId) || lessons[0];

  const [visibilityMode, setVisibilityMode] = useState<WordVisibilityMode>('peek');
  const [speed, setSpeed] = useState<ReadingSpeed>('normal');
  const [revealedRows, setRevealedRows] = useState<Record<string, boolean>>({});
  const [activeToken, setActiveToken] = useState<
    | {
        rowId: string;
        tokenIndex: number;
      }
    | 'title'
    | null
  >(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [showSampleSheet, setShowSampleSheet] = useState(false);
  const [editAudioMode, setEditAudioMode] = useState(false);

  const playbackRunIdRef = useRef(0);
  const tokenRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const clearPlayback = () => {
    playbackRunIdRef.current += 1;
    setActiveToken(null);
    setIsAutoPlaying(false);
    stopSpeaking();
  };

  useEffect(() => {
    if (!isAutoPlaying || !activeToken) return;
    const key =
      activeToken === 'title'
        ? '__title__'
        : `${activeToken.rowId}:${activeToken.tokenIndex}`;
    const targetEl = tokenRefs.current[key];
    if (targetEl) {
      targetEl.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  }, [activeToken, isAutoPlaying]);

  useEffect(() => {
    clearPlayback();
    setRevealedRows({});
    setShowSampleSheet(false);
  }, [activeLessonId]);

  useEffect(() => {
    return () => {
      clearPlayback();
    };
  }, []);

  useEffect(() => {
    if (autoPlaySignal > 0) {
      if (isAutoPlaying) {
        clearPlayback();
      } else {
        handlePlayAllRows();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlaySignal]);

  const getRowTokensForDisplay = (row: ReadingRow) => {
    const tokens = parseRowTokens(row);
    return tokens.filter(
      (tok) => tok.type === 'syllable' || Boolean(vocabMap[tok.pictureId])
    );
  };

  const visibleRows = lesson.rows.filter((row) => {
    const tokens = getRowTokensForDisplay(row);
    if (tokens.length === 0) return false;
    // If legacy textbook row's picture was permanently deleted, omit that deleted row
    if (!rowHasExplicitPicTokens(row) && row.pictureId && !vocabMap[row.pictureId]) {
      return false;
    }
    return true;
  });

  const lessonSeedSyllables = Array.from(
    new Set([
      lesson.title.trim(),
      ...visibleRows.flatMap((row) =>
        getRowTokensForDisplay(row)
          .filter((t): t is { id: string; type: 'syllable'; text: string } => t.type === 'syllable')
          .map((t) => t.text)
      ),
    ])
  ).filter(Boolean);

  const handleTapSyllable = (rowId: string, syllable: string, idx: number) => {
    clearPlayback();
    if (editAudioMode) {
      onOpenAudioInspector({
        scope: 'syllable',
        focusKey: `syllable:${toCustomAudioId('syllable', syllable)}`,
        seedSyllables: lessonSeedSyllables,
      });
      return;
    }
    const runId = ++playbackRunIdRef.current;
    setActiveToken({ rowId, tokenIndex: idx });

    speakKhmerSmart({
      text: syllable,
      kind: 'syllable',
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabMap,
      fallbackWaitMs: 520,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playSyllableChime(idx, true, voiceEnabled);
        }
      },
      onDone: () => {
        if (playbackRunIdRef.current !== runId) return;
        setActiveToken((prev) =>
          prev && prev !== 'title' && prev.rowId === rowId && prev.tokenIndex === idx
            ? null
            : prev
        );
      },
    });
  };

  const getVocab = (id: string): VocabItem | undefined => vocabMap[id];

  const handleTapPicture = (rowId: string, pictureId: string, tokenIdx: number) => {
    clearPlayback();
    const vocab = getVocab(pictureId);
    if (!vocab) return;
    if (editAudioMode) {
      onOpenAudioInspector({
        scope: 'word',
        focusKey: `word:${vocab.id}`,
      });
      return;
    }

    const runId = ++playbackRunIdRef.current;
    setActiveToken({ rowId, tokenIndex: tokenIdx });

    if (visibilityMode === 'peek') {
      const revealKey = `${rowId}:${tokenIdx}`;
      setRevealedRows((prev) => ({
        ...prev,
        [rowId]: !prev[rowId],
        [revealKey]: !prev[revealKey],
      }));
    }

    onMarkRowCompleted(rowId);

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
        if (playbackRunIdRef.current !== runId) return;
        setActiveToken((prev) =>
          prev && prev !== 'title' && prev.rowId === rowId && prev.tokenIndex === tokenIdx
            ? null
            : prev
        );
      },
    });
  };

  const buildRowQueueItems = (row: ReadingRow): AudioQueueItem[] => {
    const stepMs = SPEED_MS[speed];
    const tokenRate = speed === 'slow' ? 0.72 : speed === 'fast' ? 0.98 : 0.9;
    const tokens = getRowTokensForDisplay(row);

    return tokens.map((tok, idx): AudioQueueItem => {
      if (tok.type === 'syllable') {
        return {
          text: tok.text,
          kind: 'syllable',
          rate: tokenRate,
          fallbackWaitMs: stepMs,
          onActivate: () => {
            setActiveToken({ rowId: row.id, tokenIndex: idx });
          },
          onChime: (hasRecorded) => {
            if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
              playSyllableChime(idx, true, voiceEnabled);
            }
          },
        };
      }

      const vocab = getVocab(tok.pictureId);
      return {
        text: vocab?.word || '',
        kind: 'word',
        preferredVocab: vocab,
        rate: speed === 'slow' ? 0.75 : speed === 'fast' ? 0.98 : 0.9,
        fallbackWaitMs: Math.max(stepMs, 650),
        onActivate: () => {
          setActiveToken({ rowId: row.id, tokenIndex: idx });
          if (visibilityMode === 'peek') {
            setRevealedRows((prev) => ({
              ...prev,
              [row.id]: true,
              [`${row.id}:${idx}`]: true,
            }));
          }
          onMarkRowCompleted(row.id);
        },
        onChime: (hasRecorded) => {
          if (vocab && chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playRevealChime(true, voiceEnabled);
          }
        },
      };
    });
  };

  const handlePlayRow = (row: ReadingRow) => {
    clearPlayback();
    const items = buildRowQueueItems(row);
    if (items.length === 0) return;

    const runId = ++playbackRunIdRef.current;
    setIsAutoPlaying(true);

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabMap,
      defaultRate: speed === 'slow' ? 0.75 : 0.9,
      defaultFallbackWaitMs: SPEED_MS[speed],
      gapMs: SPEED_GAP_MS[speed],
      onDone: () => {
        if (playbackRunIdRef.current !== runId) return;
        setActiveToken(null);
        setIsAutoPlaying(false);
        onMarkRowCompleted(row.id);
        playSuccessFanfare(chimeEnabled);
      },
    });
  };

  const handlePlayAllRows = () => {
    clearPlayback();
    const runId = ++playbackRunIdRef.current;
    setIsAutoPlaying(true);

    const stepMs = SPEED_MS[speed];
    const items: AudioQueueItem[] = [
      {
        text: lesson.title,
        kind: 'syllable',
        rate: speed === 'slow' ? 0.72 : 0.88,
        fallbackWaitMs: Math.max(stepMs, 820),
        onActivate: () => {
          setActiveToken('title');
        },
        onChime: (hasRecorded) => {
          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playSyllableChime(0, true, voiceEnabled);
          }
        },
      },
      ...visibleRows.flatMap((row) => buildRowQueueItems(row)),
    ];

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabMap,
      defaultRate: speed === 'slow' ? 0.75 : 0.88,
      defaultFallbackWaitMs: stepMs,
      gapMs: SPEED_GAP_MS[speed] + 40,
      onDone: () => {
        if (playbackRunIdRef.current !== runId) return;
        setActiveToken(null);
        setIsAutoPlaying(false);
        if (visibleRows.length > 0) {
          playSuccessFanfare(chimeEnabled);
        }
      },
    });
  };

  const completedCount = visibleRows.filter((r) => completedRowIds.includes(r.id)).length;
  const totalCount = visibleRows.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const isLessonCompleted = totalCount > 0 && completedCount >= totalCount;
  const currentLessonIndex = lessons.findIndex((l) => l.id === lesson.id);
  const prevLesson = currentLessonIndex > 0 ? lessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < lessons.length - 1
      ? lessons[currentLessonIndex + 1]
      : null;

  const handleSwitchLesson = (targetId: string) => {
    clearPlayback();
    onSelectLesson(targetId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Lesson Selector Strip: single-row swipe on mobile, clean wrap on tablet/desktop */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 md:flex-wrap"
          role="tablist"
          aria-label="ជ្រើសរើសមេរៀន"
        >
          {lessons.map((item) => {
            const isActive = item.id === lesson.id;
            const doneRows = item.rows.filter((r) => completedRowIds.includes(r.id)).length;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectLesson(item.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-600 ${
                  isActive
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'bg-white text-stone-700 border border-stone-200 hover:border-pink-300 hover:text-pink-700'
                }`}
              >
                <span className="font-khmer-textbook text-base">{item.title}</span>
                {doneRows === item.rows.length && item.rows.length > 0 && (
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'fill-amber-300 text-amber-300' : 'fill-amber-400 text-amber-400'
                    }`}
                    aria-label="បានអានចប់"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 text-xs text-stone-500 font-medium shrink-0">
          <span className="truncate">{lesson.subtitle}</span>
          {lesson.isCustom && (
            <div className="flex items-center gap-2 shrink-0">
              {onEditCustomLesson && (
                <button
                  type="button"
                  onClick={() => onEditCustomLesson(lesson)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-stone-800 hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5 text-pink-600" />
                  <span>កែសម្រួលមេរៀន</span>
                </button>
              )}
              {onDeleteCustomLesson && (
                <button
                  type="button"
                  onClick={() => onDeleteCustomLesson(lesson.id)}
                  className="text-rose-600 hover:text-rose-700 underline whitespace-nowrap shrink-0 min-h-[36px] px-1"
                >
                  លុបមេរៀននេះ
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Two-Zone Educational Sandbox Layout: Full width on Mobile/Tablet, 2-col on Desktop (lg:) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left/Main Interactive Reading Sheet */}
        <section
          aria-label="ទំព័រអានរូបភាព"
          className="min-w-0 lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 lg:p-8 shadow-sm"
        >
          {/* Textbook Sheet Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-stone-100">
            <button
              ref={(el) => {
                tokenRefs.current['__title__'] = el;
              }}
              type="button"
              onClick={() => {
                clearPlayback();
                if (editAudioMode) {
                  onOpenAudioInspector({
                    scope: 'syllable',
                    focusKey: `syllable:${toCustomAudioId('syllable', lesson.title.trim())}`,
                    seedSyllables: lessonSeedSyllables,
                  });
                  return;
                }
                const runId = ++playbackRunIdRef.current;
                setActiveToken('title');
                speakKhmerSmart({
                  text: lesson.title,
                  kind: 'syllable',
                  voiceEnabled,
                  rate: 0.85,
                  customAudioMap,
                  vocabItems: vocabMap,
                  fallbackWaitMs: 650,
                  onChime: (hasRecorded) => {
                    if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                      playSyllableChime(0, true, voiceEnabled);
                    }
                  },
                  onDone: () => {
                    if (playbackRunIdRef.current !== runId) return;
                    setActiveToken((prev) => (prev === 'title' ? null : prev));
                  },
                });
              }}
              className={`relative group text-left focus-visible:outline-2 focus-visible:outline-pink-600 rounded-xl px-2.5 py-1.5 -mx-2 transition-all duration-150 ${
                activeToken === 'title'
                  ? 'bg-pink-100 ring-2 ring-pink-400 -translate-y-1.5 scale-105 shadow-md animate-gentle-pop'
                  : 'hover:bg-pink-50/60 active:scale-95'
              }`}
              title="ចុចដើម្បីស្ដាប់ចំណងជើង"
            >
              <h1 className="font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#E11D74] tracking-wide">
                {lesson.title}
              </h1>
              {activeToken === 'title' && (
                <PointerMarker
                  config={pointerConfig}
                  className="absolute -bottom-3 -right-3"
                />
              )}
            </button>

            <div className="flex items-center gap-2">
              {isAutoPlaying ? (
                <button
                  type="button"
                  onClick={clearPlayback}
                  className="px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-semibold flex items-center gap-2 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>ឈប់អាន</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePlayAllRows}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-stone-950 text-sm font-semibold flex items-center gap-2 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>អានទាំងអស់</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Reading Rows (supports both classic textbook rows and flexible mixed-position sentences) */}
          {visibleRows.length === 0 ? (
            <p className="text-sm text-stone-500 py-12 text-center">
              មិនមានជួរអាននៅក្នុងមេរៀននេះទេ។
            </p>
          ) : (
            <div className="divide-y divide-stone-100 mt-2">
              {visibleRows.map((row, rowIndex) => {
                const tokens = getRowTokensForDisplay(row);
                const isRowCompleted = completedRowIds.includes(row.id);
                const isFlexibleSentence = rowHasExplicitPicTokens(row);

                if (isFlexibleSentence) {
                  return (
                    <div
                      key={row.id}
                      className="py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start sm:items-center gap-2 sm:gap-3 flex-1 min-w-0">
                        <span className="text-xs font-semibold text-stone-400 tabular-nums w-5 pt-2 sm:pt-0 select-none shrink-0">
                          {rowIndex + 1}.
                        </span>

                        <div className="flex items-center flex-wrap gap-2 sm:gap-3 min-w-0">
                          {tokens.map((tok, tokIndex) => {
                            const isActive =
                              activeToken !== null &&
                              activeToken !== 'title' &&
                              activeToken.rowId === row.id &&
                              activeToken.tokenIndex === tokIndex;

                            if (tok.type === 'syllable') {
                              return (
                                <button
                                  key={tok.id}
                                  ref={(el) => {
                                    tokenRefs.current[`${row.id}:${tokIndex}`] = el;
                                  }}
                                  type="button"
                                  onClick={() =>
                                    handleTapSyllable(row.id, tok.text, tokIndex)
                                  }
                                  className={`relative min-h-[44px] font-khmer-textbook text-3xl sm:text-4xl lg:text-5xl font-bold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-amber-500 ${
                                    isActive
                                      ? 'bg-amber-300 text-stone-950 ring-2 ring-amber-500 -translate-y-1.5 scale-110 shadow-md animate-gentle-pop'
                                      : 'text-stone-900 hover:bg-amber-50 hover:text-amber-900 active:scale-95'
                                  }`}
                                  aria-label={`អានព្យាង្គ ${tok.text}`}
                                >
                                  {tok.text}
                                  {isActive && (
                                    <PointerMarker
                                      config={pointerConfig}
                                      scaleMultiplier={0.85}
                                      className="absolute -bottom-3 -right-2"
                                    />
                                  )}
                                </button>
                              );
                            }

                            const vocab = getVocab(tok.pictureId);
                            if (!vocab) return null;
                            const isWordVisible =
                              visibilityMode === 'shown' ||
                              (visibilityMode === 'peek' &&
                                Boolean(revealedRows[`${row.id}:${tokIndex}`]));

                            return (
                              <button
                                key={tok.id}
                                ref={(el) => {
                                  tokenRefs.current[`${row.id}:${tokIndex}`] = el;
                                }}
                                type="button"
                                onClick={() =>
                                  handleTapPicture(row.id, tok.pictureId, tokIndex)
                                }
                                className={`relative group flex flex-col items-center justify-center min-w-[96px] sm:min-w-[112px] px-3 py-2 rounded-2xl border-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-pink-600 ${
                                  isActive
                                    ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400 -translate-y-1.5 scale-[1.05] shadow-md animate-gentle-pop'
                                    : isRowCompleted
                                    ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-400'
                                    : 'bg-stone-50/80 border-stone-200 hover:border-pink-300 hover:bg-pink-50/30'
                                }`}
                                aria-label={
                                  isWordVisible
                                    ? `រូបភាព ${vocab.word}`
                                    : 'រូបភាពតំណាងពាក្យ — ចុចដើម្បីអាន'
                                }
                              >
                                <PictureIllustration
                                  id={tok.pictureId}
                                  imageUrl={vocab.imageDataUrl}
                                  alt={vocab.word}
                                  className="w-16 h-16 sm:w-20 sm:h-20 transition-transform duration-200 group-hover:scale-105"
                                />
                                {isWordVisible ? (
                                  <span className="mt-1 font-khmer-textbook text-base sm:text-lg font-bold text-pink-700 animate-gentle-pop">
                                    {vocab.word}
                                  </span>
                                ) : (
                                  <span className="mt-1 text-[11px] font-medium text-stone-400 group-hover:text-pink-600 transition-colors">
                                    {visibilityMode === 'peek' ? 'ចុចបើកពាក្យ' : 'បិទពាក្យ'}
                                  </span>
                                )}
                                {isActive && (
                                  <PointerMarker
                                    config={pointerConfig}
                                    className="absolute -bottom-3 -right-2"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 shrink-0">
                        {isRowCompleted && (
                          <span
                            className="text-emerald-600 flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
                            title="បានអានរួច"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="hidden lg:inline">រួចរាល់</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePlayRow(row)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>អានជួរនេះ</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                // Classic textbook row layout
                const vocab = getVocab(row.pictureId);
                if (!vocab) return null;
                const syllableTokens = tokens.filter(
                  (t): t is { id: string; type: 'syllable'; text: string } =>
                    t.type === 'syllable'
                );
                const picTokenIdx = syllableTokens.length;
                const isWordVisible =
                  visibilityMode === 'shown' ||
                  (visibilityMode === 'peek' && Boolean(revealedRows[row.id]));
                const isPictureActive =
                  activeToken !== null &&
                  activeToken !== 'title' &&
                  activeToken.rowId === row.id &&
                  activeToken.tokenIndex === picTokenIdx;

                return (
                  <div
                    key={row.id}
                    className="py-5 sm:py-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-4 w-full sm:w-auto min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5 sm:gap-3 min-w-0">
                        <span className="text-xs font-semibold text-stone-400 tabular-nums w-5 select-none shrink-0">
                          {rowIndex + 1}.
                        </span>

                        <div className="flex items-center gap-1.5 sm:gap-3">
                          {syllableTokens.map((tok, sylIndex) => {
                            const isHighlighted =
                              activeToken !== null &&
                              activeToken !== 'title' &&
                              activeToken.rowId === row.id &&
                              activeToken.tokenIndex === sylIndex;

                            return (
                              <button
                                key={tok.id}
                                ref={(el) => {
                                  tokenRefs.current[`${row.id}:${sylIndex}`] = el;
                                }}
                                type="button"
                                onClick={() =>
                                  handleTapSyllable(row.id, tok.text, sylIndex)
                                }
                                className={`relative min-h-[44px] font-khmer-textbook text-3xl sm:text-4xl lg:text-5xl font-bold px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-amber-500 ${
                                  isHighlighted
                                    ? 'bg-amber-300 text-stone-950 ring-2 ring-amber-500 -translate-y-1.5 scale-110 shadow-md animate-gentle-pop'
                                    : 'text-stone-900 hover:bg-amber-50 hover:text-amber-900 active:scale-95'
                                }`}
                                aria-label={`អានព្យាង្គ ${tok.text}`}
                              >
                                {tok.text}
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
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePlayRow(row)}
                        className="sm:hidden min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:bg-amber-50 flex items-center gap-1 shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>អាន</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                      <button
                        ref={(el) => {
                          tokenRefs.current[`${row.id}:${picTokenIdx}`] = el;
                        }}
                        type="button"
                        onClick={() =>
                          handleTapPicture(row.id, row.pictureId, picTokenIdx)
                        }
                        className={`relative group flex-1 sm:flex-initial flex flex-col items-center justify-center min-w-[116px] sm:min-w-[132px] px-4 py-3 sm:py-2.5 rounded-2xl border-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-pink-600 ${
                          isPictureActive
                            ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400 -translate-y-1.5 scale-[1.04] shadow-md animate-gentle-pop'
                            : isRowCompleted
                            ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-400'
                            : 'bg-stone-50/80 border-stone-200 hover:border-pink-300 hover:bg-pink-50/30'
                        }`}
                        aria-label={
                          isWordVisible
                            ? `រូបភាព ${vocab.word}`
                            : 'រូបភាពតំណាងពាក្យដែលបានបិទ — ចុចដើម្បីអាន'
                        }
                      >
                        <PictureIllustration
                          id={row.pictureId}
                          imageUrl={vocab.imageDataUrl}
                          alt={vocab.word}
                          className="w-24 h-24 sm:w-20 sm:h-20 lg:w-24 lg:h-24 transition-transform duration-200 group-hover:scale-105"
                        />

                        {isWordVisible ? (
                          <span className="mt-1 font-khmer-textbook text-xl sm:text-2xl font-bold text-pink-700 animate-gentle-pop">
                            {vocab.word}
                          </span>
                        ) : (
                          <span className="mt-1 text-xs font-medium text-stone-400 group-hover:text-pink-600 transition-colors">
                            {visibilityMode === 'peek'
                              ? 'ចុចបើកពាក្យ'
                              : 'ពាក្យបិទដោយរូប'}
                          </span>
                        )}
                        {isPictureActive && (
                          <PointerMarker
                            config={pointerConfig}
                            className="absolute -bottom-3 -right-2"
                          />
                        )}
                      </button>

                      <div className="hidden sm:flex items-center gap-3">
                        {isRowCompleted && (
                          <span
                            className="text-emerald-600 flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
                            title="បានអានរួច"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="hidden lg:inline">រួចរាល់</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePlayRow(row)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>អានជួរនេះ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Desktop-only Prev/Next Lesson Footer when finished */}
          {isLessonCompleted && lessons.length > 1 && (
            <div className="hidden lg:flex items-center justify-between gap-3 pt-5 mt-4 border-t border-stone-100">
              <button
                type="button"
                disabled={!prevLesson}
                onClick={() => prevLesson && handleSwitchLesson(prevLesson.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 bg-white text-stone-800 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span>
                  មេរៀនមុន{prevLesson ? ` (${prevLesson.title})` : ''}
                </span>
              </button>

              <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>អានមេរៀននេះចប់ហើយ!</span>
              </span>

              <button
                type="button"
                disabled={!nextLesson}
                onClick={() => nextLesson && handleSwitchLesson(nextLesson.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-semibold hover:bg-pink-700 inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>
                  មេរៀនបន្ទាប់{nextLesson ? ` (${nextLesson.title})` : ''}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}
        </section>

        {/* Right Control & Concept Deck: 2-col grid on Tablet (md:), stacked sidebar on Desktop (lg:) */}
        <aside className="min-w-0 lg:col-span-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4 lg:gap-5">
          {/* Progress Card */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-900">វឌ្ឍនភាពមេរៀន</h2>
              <span className="text-sm font-bold text-emerald-700 tabular-nums">
                {completedCount} / {totalCount} ជួរ
              </span>
            </div>

            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-stone-500">
              <span>ចុចលើព្យាង្គ ឬ រូបភាព ដើម្បីអាន</span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => onResetLessonProgress(lesson.id)}
                  className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900 font-medium whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>រៀនម្ដងទៀត</span>
                </button>
              )}
            </div>

            {isLessonCompleted && lessons.length > 1 && (
              <div className="pt-3 border-t border-stone-100 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>រៀនមេរៀននេះចប់ហើយ!</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!prevLesson}
                    onClick={() => prevLesson && handleSwitchLesson(prevLesson.id)}
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-stone-800 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 inline-flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    title={prevLesson ? `ទៅមេរៀនមុន៖ ${prevLesson.title}` : 'មិនមានមេរៀនមុន'}
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      មេរៀនមុន{prevLesson ? ` · ${prevLesson.title}` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && handleSwitchLesson(nextLesson.id)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-pink-600 text-white text-xs font-semibold hover:bg-pink-700 inline-flex items-center justify-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    title={nextLesson ? `ទៅមេរៀនបន្ទាប់៖ ${nextLesson.title}` : 'មិនមានមេរៀនបន្ទាប់'}
                  >
                    <span className="truncate">
                      មេរៀនបន្ទាប់{nextLesson ? ` · ${nextLesson.title}` : ''}
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Picture-Word Visibility Controls */}
          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-stone-900">ការបង្ហាញពាក្យលើរូបភាព</h2>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setVisibilityMode('covered');
                  setRevealedRows({});
                }}
                className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold border transition-colors flex items-center justify-between ${
                  visibilityMode === 'covered'
                    ? 'bg-pink-50 border-pink-300 text-pink-900'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <EyeOff className="w-4 h-4 shrink-0" />
                  <span>បិទពាក្យទាំងអស់ (អានតាមរូបភាព)</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setVisibilityMode('peek')}
                className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold border transition-colors flex items-center justify-between ${
                  visibilityMode === 'peek'
                    ? 'bg-pink-50 border-pink-300 text-pink-900'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>ចុចលើរូបភាព ដើម្បីបើកមើលពាក្យ</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setVisibilityMode('shown')}
                className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold border transition-colors flex items-center justify-between ${
                  visibilityMode === 'shown'
                    ? 'bg-pink-50 border-pink-300 text-pink-900'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>បង្ហាញពាក្យក្រោមរូបភាពជានិច្ច</span>
                </span>
              </button>
            </div>
          </div>

          {/* Speed & Sound Controls */}
          <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-stone-900">ល្បឿនអាន និង សំឡេង</h2>

            <AudioModeControl
              audioMode={audioMode}
              onChangeAudioMode={onChangeAudioMode}
              bgMusicEnabled={bgMusicEnabled}
              onToggleBgMusic={onToggleBgMusic}
            />

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-xl">
              {(['slow', 'normal', 'fast'] as ReadingSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    speed === spd
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {spd === 'slow' ? 'យឺត' : spd === 'normal' ? 'ធម្មតា' : 'លឿន'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={editAudioMode}
                onClick={() => setEditAudioMode((prev) => !prev)}
                className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                  editAudioMode
                    ? 'bg-pink-600 border-pink-600 text-white'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
                }`}
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>{editAudioMode ? 'កំពុងកែសំឡេង (ចុចតួ)' : 'ចុចពាក្យដើម្បីកែ'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAudioInspector('all')}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-800 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors flex items-center justify-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                <span>ពិនិត្យសំឡេងទាំងអស់</span>
              </button>
            </div>

            <PointerControlBar
              pointerConfig={pointerConfig}
              onToggleEnabled={onTogglePointerEnabled}
              onOpenCustomizer={onOpenPointerCustomizer}
              onChangeSizePx={onChangePointerSize}
            />
          </div>

          {/* Original Textbook Sample Reference */}
          {lesson.referenceImage && (
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
              <button
                type="button"
                onClick={() => setShowSampleSheet((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-bold text-stone-800 hover:text-pink-700 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-pink-600" />
                  <span>ទំព័រអត្ថបទគំរូដើម</span>
                </span>
                <span className="text-stone-500 font-medium">
                  {showSampleSheet ? 'លាក់រូប' : 'បើកមើល'}
                </span>
              </button>

              {showSampleSheet && (
                <div className="pt-2 border-t border-stone-100">
                  <img
                    src={lesson.referenceImage}
                    alt={`អត្ថបទគំរូដើម ${lesson.title}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-xl border border-stone-200 bg-white"
                  />
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
