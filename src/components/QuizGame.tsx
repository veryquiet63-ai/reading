import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Mic,
  RotateCcw,
  Shuffle,
  Star,
  Volume2,
} from 'lucide-react';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  CustomAudioItem,
  PictureId,
  PointerConfig,
  ReadingLesson,
  VocabItem,
} from '../types/reading';
import {
  AudioQueueItem,
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playAudioTokenQueue,
  playGentleTryAgain,
  playRevealChime,
  playSuccessFanfare,
  playSyllableChime,
  speakKhmerSmart,
  stopSpeaking,
} from '../utils/audio';
import { AudioModeControl } from './AudioModeControl';
import { PictureIllustration } from './PictureIllustration';
import { PointerControlBar } from './PointerControlBar';
import { PointerMarker } from './PointerMarker';
import { parseRowTokens } from '../utils/rowTokens';

interface QuizGameProps {
  lessons: ReadingLesson[];
  vocabList: VocabItem[];
  vocabMap: Record<string, VocabItem>;
  customAudioMap: Record<string, CustomAudioItem>;
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  totalStars: number;
  onEarnStar: () => void;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
  pointerConfig: PointerConfig;
  onTogglePointerEnabled: () => void;
  onOpenPointerCustomizer: () => void;
  onChangePointerSize?: (sizePx: number) => void;
}

type QuizType = 'find-picture' | 'find-word' | 'mixed';
type SingleQuestionType = 'find-picture' | 'find-word';

interface QuizQuestion {
  syllables: string[];
  targetId: PictureId;
  options: PictureId[];
  questionType: SingleQuestionType;
}

function buildQuestions(
  lessons: ReadingLesson[],
  vocabList: VocabItem[],
  vocabMap: Record<string, VocabItem>,
  quizType: QuizType,
  selectedLessonId: string
): QuizQuestion[] {
  const pool = vocabList;
  if (pool.length === 0) return [];
  const poolIds = new Set(pool.map((v) => v.id));

  const extractPromptFromRow = (
    tokens: ReturnType<typeof parseRowTokens>
  ): { syllables: string[]; pictureId: PictureId } | null => {
    const validPictures = tokens.filter(
      (t): t is { id: string; type: 'picture'; pictureId: PictureId } =>
        t.type === 'picture' && poolIds.has(t.pictureId)
    );
    if (validPictures.length === 0) return null;

    const targetToken = validPictures[validPictures.length - 1];
    const syllables = tokens
      .filter((t) => t.id !== targetToken.id)
      .map((t) =>
        t.type === 'syllable' ? t.text : vocabMap[t.pictureId]?.word || ''
      )
      .filter(Boolean);

    return {
      syllables,
      pictureId: targetToken.pictureId,
    };
  };

  let candidatePrompts: { syllables: string[]; pictureId: PictureId }[] = [];

  if (selectedLessonId === 'all') {
    const lessonPrompts = lessons
      .flatMap((l) => l.rows.map((r) => extractPromptFromRow(parseRowTokens(r))))
      .filter((p): p is { syllables: string[]; pictureId: PictureId } => Boolean(p));
    const usedIds = new Set(lessonPrompts.map((p) => p.pictureId));
    const extraVocabPrompts = pool
      .filter((v) => !usedIds.has(v.id))
      .map((v) => ({ syllables: [], pictureId: v.id }));
    candidatePrompts = [...lessonPrompts, ...extraVocabPrompts];
  } else {
    const targetLesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0];
    if (targetLesson) {
      candidatePrompts = targetLesson.rows
        .map((r) => extractPromptFromRow(parseRowTokens(r)))
        .filter((p): p is { syllables: string[]; pictureId: PictureId } => Boolean(p));
    }
  }

  if (candidatePrompts.length === 0) {
    candidatePrompts = pool.map((v) => ({ syllables: [], pictureId: v.id }));
  }

  const shuffled = [...candidatePrompts].sort(() => Math.random() - 0.5);
  const limitCount =
    selectedLessonId === 'all' ? Math.min(8, shuffled.length) : shuffled.length;
  const picked = shuffled.slice(0, limitCount);

  return picked.map((row, idx) => {
    const distractorSource = pool.filter((v) => v.id !== row.pictureId);
    const distractors = distractorSource
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((v) => v.id);

    const options = [row.pictureId, ...distractors]
      .filter((id) => poolIds.has(id))
      .sort(() => Math.random() - 0.5);

    const questionType: SingleQuestionType =
      quizType === 'mixed'
        ? idx % 2 === 0
          ? 'find-picture'
          : 'find-word'
        : quizType;

    return {
      syllables: row.syllables,
      targetId: row.pictureId,
      options,
      questionType,
    };
  });
}

export const QuizGame: React.FC<QuizGameProps> = ({
  lessons,
  vocabList,
  vocabMap,
  customAudioMap,
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  totalStars,
  onEarnStar,
  onOpenAudioInspector,
  pointerConfig,
  onTogglePointerEnabled,
  onOpenPointerCustomizer,
  onChangePointerSize,
}) => {
  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);
  const [quizType, setQuizType] = useState<QuizType>('mixed');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('all');
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuestions(lessons, vocabList, vocabMap, 'mixed', 'all')
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<PictureId | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState<PictureId[]>([]);
  const [isCorrect, setIsCorrect] = useState(false);
  const [sessionScore, setSessionScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [pointerKey, setPointerKey] = useState<string | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
      }
      stopSpeaking();
    };
  }, []);

  const currentQ = questions[currentIdx];
  const targetVocab = useMemo(
    () =>
      currentQ
        ? vocabMap[currentQ.targetId] || vocabList[0]
        : vocabList[0],
    [currentQ, vocabMap, vocabList]
  );

  const handleRestart = (nextType?: QuizType, nextLessonId?: string) => {
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    stopSpeaking();
    const effectiveType = nextType ?? quizType;
    const effectiveLessonId = nextLessonId ?? selectedLessonId;
    if (nextType) setQuizType(nextType);
    if (nextLessonId) setSelectedLessonId(nextLessonId);
    setQuestions(buildQuestions(lessons, vocabList, vocabMap, effectiveType, effectiveLessonId));
    setCurrentIdx(0);
    setSelectedId(null);
    setWrongAttempts([]);
    setIsCorrect(false);
    setSessionScore(0);
    setFinished(false);
    setPointerKey(null);
  };

  const playFullPhraseAudio = (
    syllables: string[],
    vocab: VocabItem,
    highlightPrompt: boolean,
    withChime: boolean
  ) => {
    const items: AudioQueueItem[] = [
      ...syllables.map((syl, idx): AudioQueueItem => ({
        text: syl,
        kind: 'syllable',
        rate: 0.85,
        fallbackWaitMs: 520,
        onActivate: highlightPrompt
          ? () => setPointerKey(`prompt-syl-${idx}`)
          : undefined,
        onChime: withChime
          ? (hasRecorded) => {
              if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                playSyllableChime(idx, true, voiceEnabled);
              }
            }
          : undefined,
      })),
      {
        text: vocab.word,
        kind: 'word',
        preferredVocab: vocab,
        rate: 0.85,
        fallbackWaitMs: 650,
        onActivate: highlightPrompt ? () => setPointerKey('prompt-word') : undefined,
        onChime: withChime
          ? (hasRecorded) => {
              if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                playRevealChime(true, voiceEnabled);
              }
            }
          : undefined,
      },
    ];

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabList,
      defaultRate: 0.85,
      defaultFallbackWaitMs: 540,
      gapMs: 110,
    });
  };

  const handlePickOption = (optionId: PictureId) => {
    if (isCorrect || !currentQ) return;

    setSelectedId(optionId);
    setPointerKey(`option-${optionId}`);
    if (optionId === currentQ.targetId) {
      setIsCorrect(true);
      if (wrongAttempts.length === 0) {
        setSessionScore((s) => s + 1);
      }
      onEarnStar();
      playSuccessFanfare(chimeEnabled);
      if (speechTimerRef.current !== null) {
        window.clearTimeout(speechTimerRef.current);
      }
      const startDelayMs = chimeEnabled ? 300 : 0;
      speechTimerRef.current = window.setTimeout(() => {
        playFullPhraseAudio(currentQ.syllables, targetVocab, false, false);
      }, startDelayMs);
    } else {
      if (!wrongAttempts.includes(optionId)) {
        setWrongAttempts((prev) => [...prev, optionId]);
      }
      playGentleTryAgain(chimeEnabled);
    }
  };

  const handleNext = () => {
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    stopSpeaking();
    setPointerKey(null);
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
      playSuccessFanfare(chimeEnabled);
    } else {
      setCurrentIdx((i) => i + 1);
      setSelectedId(null);
      setWrongAttempts([]);
      setIsCorrect(false);
    }
  };

  if (!currentQ || !targetVocab) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-3 shadow-sm">
        <p className="text-sm font-semibold text-stone-700">
          មិនមានរូបភាពសម្រាប់លេងល្បែងទេ។ សូមនាំចូល ឬបន្ថែមរូបភាពនៅក្នុង «បង្កើតមេរៀន»។
        </p>
      </div>
    );
  }

  const activeQuestionType = currentQ.questionType;
  const fullPhrase =
    currentQ.syllables.length > 0
      ? `${currentQ.syllables.join(' ')} ${targetVocab.word}`
      : targetVocab.word;

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5">
      {/* Mode Switch + Tally + Lesson Scope Selector */}
      <div className="bg-white border border-stone-200 rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 3 Quiz Modes: Find Picture / Find Word / Mixed */}
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-xl w-full sm:w-auto"
            role="tablist"
            aria-label="ប្រភេទល្បែង"
          >
            <button
              type="button"
              role="tab"
              aria-selected={quizType === 'mixed'}
              onClick={() => handleRestart('mixed', selectedLessonId)}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                quizType === 'mixed'
                  ? 'bg-white text-pink-700 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
              <span>ចម្រុះ រូប &amp; ពាក្យ</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={quizType === 'find-picture'}
              onClick={() => handleRestart('find-picture', selectedLessonId)}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                quizType === 'find-picture'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              អានពាក្យ រករូប
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={quizType === 'find-word'}
              onClick={() => handleRestart('find-word', selectedLessonId)}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                quizType === 'find-word'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              មើលរូប ទាយពាក្យ
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold text-stone-700 tabular-nums">
            <span>
              សំណួរ {Math.min(currentIdx + 1, questions.length)} / {questions.length}
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
              <span>ផ្កាយ៖ {totalStars}</span>
            </span>
          </div>
        </div>

        {/* Lesson Filter Strip: Mixed Across All Lessons or Specific Lesson */}
        <div className="pt-2.5 border-t border-stone-100 flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
          <span className="text-xs font-semibold text-stone-500 inline-flex items-center gap-1 shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-stone-400" />
            <span>មេរៀន៖</span>
          </span>

          <button
            type="button"
            onClick={() => handleRestart(quizType, 'all')}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              selectedLessonId === 'all'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-white text-stone-700 border-stone-200 hover:border-pink-300'
            }`}
          >
            ចម្រុះគ្រប់មេរៀន
          </button>

          {lessons.map((l) => {
            const active = selectedLessonId === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => handleRestart(quizType, l.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl font-khmer-textbook text-sm font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-pink-300'
                }`}
              >
                {l.title}
              </button>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
          <AudioModeControl
            compact
            audioMode={audioMode}
            onChangeAudioMode={onChangeAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={onToggleBgMusic}
          />
          <div className="flex flex-wrap items-center gap-2">
            <PointerControlBar
              compact
              pointerConfig={pointerConfig}
              onToggleEnabled={onTogglePointerEnabled}
              onOpenCustomizer={onOpenPointerCustomizer}
              onChangeSizePx={onChangePointerSize}
            />
            <button
              type="button"
              onClick={() =>
                onOpenAudioInspector(
                  targetVocab
                    ? {
                        scope: 'word',
                        focusKey: `word:${targetVocab.id}`,
                        seedSyllables: currentQ
                          ? [targetVocab.word, ...currentQ.syllables]
                          : [targetVocab.word],
                      }
                    : 'all'
                )
              }
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 text-pink-600" />
              <span>កែសំឡេង</span>
            </button>
          </div>
        </div>
      </div>

      {finished ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-12 text-center space-y-6 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Star className="w-9 h-9 fill-amber-400 text-amber-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">
              ពូកែណាស់! កូនអានបានត្រឹមត្រូវ
            </h2>
            <p className="text-sm sm:text-base text-stone-600 tabular-nums">
              ឆ្លើយត្រូវភ្លាមៗ {sessionScore} / {questions.length} សំណួរ
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleRestart()}
            className="px-6 py-3 rounded-xl bg-pink-600 text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>លេងម្ដងទៀត</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 space-y-6 sm:space-y-8 shadow-sm">
          {/* Prompt Stage */}
          <div className="flex flex-col items-center text-center space-y-4">
            <p className="text-xs sm:text-sm font-semibold text-stone-500">
              {activeQuestionType === 'find-picture'
                ? 'ចូរអានពាក្យខាងក្រោម រួចជ្រើសរើសរូបភាពឱ្យបានត្រឹមត្រូវ'
                : 'តើរូបភាពតំណាងនេះ មានពាក្យអ្វី?'}
            </p>

            {activeQuestionType === 'find-picture' ? (
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 bg-stone-50 border border-stone-200 rounded-2xl px-5 py-4 sm:px-6 sm:py-5">
                {currentQ.syllables.map((syl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (speechTimerRef.current !== null) {
                        window.clearTimeout(speechTimerRef.current);
                        speechTimerRef.current = null;
                      }
                      setPointerKey(`prompt-syl-${idx}`);
                      speakKhmerSmart({
                        text: syl,
                        kind: 'syllable',
                        voiceEnabled,
                        rate: 0.85,
                        customAudioMap,
                        vocabItems: vocabList,
                        fallbackWaitMs: 520,
                        onChime: (hasRecorded) => {
                          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                            playSyllableChime(idx, true, voiceEnabled);
                          }
                        },
                      });
                    }}
                    className="relative font-khmer-textbook text-3xl sm:text-5xl font-bold text-stone-900 hover:text-amber-700 transition-colors px-1.5 rounded-xl"
                  >
                    {syl}
                    {pointerKey === `prompt-syl-${idx}` && (
                      <PointerMarker
                        config={pointerConfig}
                        scaleMultiplier={0.85}
                        className="absolute -bottom-3 -right-2"
                      />
                    )}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    if (speechTimerRef.current !== null) {
                      window.clearTimeout(speechTimerRef.current);
                      speechTimerRef.current = null;
                    }
                    setPointerKey('prompt-word');
                    speakKhmerSmart({
                      text: targetVocab.word,
                      kind: 'word',
                      preferredVocab: targetVocab,
                      voiceEnabled,
                      rate: 0.85,
                      customAudioMap,
                      vocabItems: vocabList,
                      fallbackWaitMs: 650,
                      onChime: (hasRecorded) => {
                        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                          playSyllableChime(3, true, voiceEnabled);
                        }
                      },
                    });
                  }}
                  className="relative font-khmer-textbook text-3xl sm:text-5xl font-bold text-pink-600 px-4 py-1.5 rounded-xl bg-pink-50 border border-pink-200 hover:bg-pink-100 transition-colors"
                >
                  {targetVocab.word}
                  {pointerKey === 'prompt-word' && (
                    <PointerMarker
                      config={pointerConfig}
                      className="absolute -bottom-3 -right-2"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (speechTimerRef.current !== null) {
                      window.clearTimeout(speechTimerRef.current);
                      speechTimerRef.current = null;
                    }
                    playFullPhraseAudio(currentQ.syllables, targetVocab, true, true);
                  }}
                  className="min-w-[40px] min-h-[40px] p-2.5 rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-stone-900 inline-flex items-center justify-center"
                  aria-label="ស្ដាប់ពាក្យ"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-4 bg-stone-50 border border-stone-200 rounded-2xl px-5 py-4 sm:px-6 sm:py-5">
                {currentQ.syllables.length > 0 && (
                  <div className="flex items-center gap-3">
                    {currentQ.syllables.map((syl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (speechTimerRef.current !== null) {
                            window.clearTimeout(speechTimerRef.current);
                            speechTimerRef.current = null;
                          }
                          setPointerKey(`prompt-syl-${idx}`);
                          speakKhmerSmart({
                            text: syl,
                            kind: 'syllable',
                            voiceEnabled,
                            rate: 0.85,
                            customAudioMap,
                            vocabItems: vocabList,
                            fallbackWaitMs: 520,
                            onChime: (hasRecorded) => {
                              if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                                playSyllableChime(idx, true, voiceEnabled);
                              }
                            },
                          });
                        }}
                        className="relative font-khmer-textbook text-3xl sm:text-4xl font-bold text-stone-900 hover:text-amber-700 transition-colors px-1.5 py-1 rounded-lg"
                      >
                        {syl}
                        {pointerKey === `prompt-syl-${idx}` && (
                          <PointerMarker
                            config={pointerConfig}
                            scaleMultiplier={0.85}
                            className="absolute -bottom-3 -right-2"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (speechTimerRef.current !== null) {
                      window.clearTimeout(speechTimerRef.current);
                      speechTimerRef.current = null;
                    }
                    setPointerKey('prompt-pic');
                    speakKhmerSmart({
                      text: targetVocab.word,
                      kind: 'word',
                      preferredVocab: targetVocab,
                      voiceEnabled,
                      rate: 0.85,
                      customAudioMap,
                      vocabItems: vocabList,
                      fallbackWaitMs: 650,
                      onChime: (hasRecorded) => {
                        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
                          playRevealChime(true, voiceEnabled);
                        }
                      },
                    });
                  }}
                  className="relative p-3 rounded-2xl bg-white border-2 border-pink-200 shadow-xs hover:border-pink-400 active:scale-95 transition-all"
                  aria-label="ស្ដាប់សំឡេងរូបភាព"
                >
                  <PictureIllustration
                    id={currentQ.targetId}
                    imageUrl={targetVocab.imageDataUrl}
                    alt={targetVocab.word}
                    className="w-24 h-24 sm:w-28 sm:h-28"
                  />
                  {pointerKey === 'prompt-pic' && (
                    <PointerMarker
                      config={pointerConfig}
                      className="absolute -bottom-3 -right-2"
                    />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* 4 Options Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {currentQ.options.map((optId) => {
              const vocab = vocabMap[optId] || targetVocab;
              const isThisCorrect = isCorrect && optId === currentQ.targetId;
              const isThisWrong = wrongAttempts.includes(optId);
              const isThisSelected = selectedId === optId;
              const isThisPointed = pointerKey === `option-${optId}`;

              return (
                <button
                  key={optId}
                  type="button"
                  disabled={isCorrect}
                  onClick={() => handlePickOption(optId)}
                  className={`relative p-4 sm:p-5 rounded-2xl border-2 flex flex-col items-center justify-center gap-2.5 transition-all focus-visible:outline-2 focus-visible:outline-pink-600 ${
                    isThisCorrect
                      ? 'bg-emerald-50 border-emerald-500 scale-[1.03] shadow-sm animate-gentle-pop'
                      : isThisWrong
                      ? 'bg-stone-100 border-stone-200 opacity-55 animate-gentle-wobble'
                      : isThisSelected
                      ? 'bg-amber-50/40 border-amber-400'
                      : 'bg-white border-stone-200 hover:border-amber-400 hover:bg-amber-50/40 active:scale-95'
                  }`}
                >
                  {activeQuestionType === 'find-picture' ? (
                    <>
                      <PictureIllustration
                        id={optId}
                        imageUrl={vocab.imageDataUrl}
                        alt={vocab.word}
                        className="w-20 h-20 sm:w-24 sm:h-24"
                      />
                      {isThisCorrect && (
                        <span className="font-khmer-textbook text-xl font-bold text-emerald-700">
                          {vocab.word}
                        </span>
                      )}
                    </>
                  ) : (
                    <span
                      className={`font-khmer-textbook text-2xl sm:text-3xl font-bold py-4 ${
                        isThisCorrect ? 'text-emerald-700' : 'text-stone-900'
                      }`}
                    >
                      {vocab.word}
                    </span>
                  )}
                  {isThisPointed && (
                    <PointerMarker
                      config={pointerConfig}
                      className="absolute -bottom-3 -right-2"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback & Next Row */}
          <div className="min-h-[52px] flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-stone-100">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isCorrect ? (
                <span className="text-emerald-700 inline-flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>ត្រឹមត្រូវ! «{fullPhrase}»</span>
                </span>
              ) : wrongAttempts.length > 0 ? (
                <span className="text-amber-700 inline-flex items-center gap-2">
                  <HelpCircle className="w-5 h-5" />
                  <span>សាកល្បងជ្រើសរើសម្ដងទៀតណា!</span>
                </span>
              ) : (
                <span className="text-stone-400 font-normal">
                  ចុចលើជម្រើសដែលត្រឹមត្រូវ
                </span>
              )}
            </div>

            {isCorrect && (
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>
                  {currentIdx + 1 >= questions.length ? 'មើលលទ្ធផល' : 'សំណួរបន្ទាប់'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
