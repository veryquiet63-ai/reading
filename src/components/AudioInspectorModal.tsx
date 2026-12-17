import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  Pencil,
  Plus,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_CONSONANTS, ALL_VOWELS } from '../data/khmerLessons';
import {
  AudioInspectorScope,
  ConsonantSeries,
  CustomAudioItem,
  CustomAudioKind,
  ReadingLesson,
  VocabItem,
} from '../types/reading';
import {
  hasKhmerSpeechVoice,
  playSyllableChime,
  speakKhmerSmart,
  stopSpeaking,
  toCustomAudioId,
  toVowelAudioStorageKey,
} from '../utils/audio';
import { PictureIllustration } from './PictureIllustration';
import { VoiceRecorderControl } from './VoiceRecorderControl';
import { isEncodedPicToken } from '../utils/rowTokens';

type InspectorScope = AudioInspectorScope;
type AudioStatusFilter = 'all' | 'recorded' | 'missing';

interface AudioInspectorModalProps {
  isOpen: boolean;
  initialScope?: InspectorScope;
  initialFocusKey?: string;
  initialSyllableVowelFilter?: string;
  initialSeedSyllables?: string[];
  lessons: ReadingLesson[];
  vocabList: VocabItem[];
  customAudioMap: Record<string, CustomAudioItem>;
  onUpdateVocabAudio: (vocabId: string, audioDataUrl: string | undefined) => void;
  onSaveCustomAudio: (
    kind: CustomAudioKind,
    text: string,
    audioDataUrl: string | undefined
  ) => void;
  onClose: () => void;
}

interface UnifiedAudioEntry {
  key: string;
  kind: 'word' | CustomAudioKind;
  scopeTag: 'word' | 'syllable' | 'consonant' | 'vowel-1' | 'vowel-2';
  vowelSeries?: ConsonantSeries;
  isLessonSyllable?: boolean;
  blendVowelChar?: string;
  storageText: string;
  speakText: string;
  displayText: string;
  subtitle: string;
  vocabItem?: VocabItem;
  audioDataUrl?: string;
}

const PAGE_STEP = 60;

export const AudioInspectorModal: React.FC<AudioInspectorModalProps> = ({
  isOpen,
  initialScope = 'all',
  initialFocusKey,
  initialSyllableVowelFilter,
  initialSeedSyllables,
  lessons,
  vocabList,
  customAudioMap,
  onUpdateVocabAudio,
  onSaveCustomAudio,
  onClose,
}) => {
  const [scope, setScope] = useState<InspectorScope>(initialScope);
  const [syllableVowelFilter, setSyllableVowelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<AudioStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_STEP);
  const [showAddSyllable, setShowAddSyllable] = useState(false);
  const [extraSyllables, setExtraSyllables] = useState<string[]>([]);
  const [newSyllableInput, setNewSyllableInput] = useState('');
  const [quickConsonant, setQuickConsonant] = useState('ក');
  const [quickVowel, setQuickVowel] = useState('ា');

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const deviceHasKhmerTts = useMemo(() => hasKhmerSpeechVoice(), [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setScope(initialScope === 'vowel' ? 'vowel-1' : initialScope);
      setSyllableVowelFilter(initialSyllableVowelFilter || 'all');
      setStatusFilter('all');
      setSearchQuery('');
      setExpandedKey(initialFocusKey || null);
      setVisibleLimit(PAGE_STEP);
      if (initialSeedSyllables && initialSeedSyllables.length > 0) {
        setExtraSyllables((prev) => {
          const next = new Set(prev);
          initialSeedSyllables.forEach((s) => {
            const clean = s.trim();
            if (clean) next.add(clean);
          });
          return Array.from(next);
        });
      }
    } else {
      stopSpeaking();
      setPlayingKey(null);
    }
  }, [isOpen, initialScope, initialFocusKey, initialSyllableVowelFilter, initialSeedSyllables]);

  const allEntries = useMemo<UnifiedAudioEntry[]>(() => {
    const entries: UnifiedAudioEntry[] = [];

    vocabList.forEach((v) => {
      entries.push({
        key: `word:${v.id}`,
        kind: 'word',
        scopeTag: 'word',
        storageText: v.word,
        speakText: v.word,
        displayText: v.word,
        subtitle: `ពាក្យ · ${v.category}`,
        vocabItem: v,
        audioDataUrl: v.audioDataUrl,
      });
    });

    const lessonSyllableSet = new Set<string>();
    lessons.forEach((lesson) => {
      if (lesson.title.trim()) lessonSyllableSet.add(lesson.title.trim());
      lesson.rows.forEach((row) => {
        row.syllables.forEach((syl) => {
          if (syl.trim() && !isEncodedPicToken(syl)) {
            lessonSyllableSet.add(syl.trim());
          }
        });
      });
    });
    Object.values(customAudioMap).forEach((item) => {
      if (item.kind === 'syllable' && item.text.trim()) {
        lessonSyllableSet.add(item.text.trim());
      }
    });
    extraSyllables.forEach((syl) => {
      if (syl.trim()) lessonSyllableSet.add(syl.trim());
    });

    const addedSyllableKeys = new Set<string>();

    // 1. All 33 consonants x 23 vowels blended syllables (grouped by vowel so each table matches ទាំង ៣៣ តួ)
    ALL_VOWELS.forEach((v) => {
      ALL_CONSONANTS.forEach((c) => {
        const syl = `${c.char}${v.char}`;
        const id = toCustomAudioId('syllable', syl);
        if (addedSyllableKeys.has(id)) return;
        addedSyllableKeys.add(id);
        const inLesson = lessonSyllableSet.has(syl);
        entries.push({
          key: `syllable:${id}`,
          kind: 'syllable',
          scopeTag: 'syllable',
          isLessonSyllable: inLesson,
          blendVowelChar: v.char,
          storageText: syl,
          speakText: syl,
          displayText: syl,
          subtitle: inLesson
            ? `ព្យាង្គមេរៀន · ${c.char} + ${v.displaySample}`
            : `ផ្គុំព្យាង្គ · ${c.char} + ${v.displaySample} (${c.series === 2 ? 'ពួក អ៊' : 'ពួក អ'})`,
          audioDataUrl: customAudioMap[id]?.audioDataUrl,
        });
      });
    });

    // 2. Any extra/lesson syllables not in the 33x23 matrix (e.g. រក, ខា ខា, custom text)
    lessonSyllableSet.forEach((syl) => {
      const id = toCustomAudioId('syllable', syl);
      if (addedSyllableKeys.has(id)) return;
      addedSyllableKeys.add(id);
      entries.push({
        key: `syllable:${id}`,
        kind: 'syllable',
        scopeTag: 'syllable',
        isLessonSyllable: true,
        storageText: syl,
        speakText: syl,
        displayText: syl,
        subtitle: 'ព្យាង្គមេរៀន',
        audioDataUrl: customAudioMap[id]?.audioDataUrl,
      });
    });

    ALL_CONSONANTS.forEach((c) => {
      const id = toCustomAudioId('consonant', c.char);
      entries.push({
        key: `consonant:${id}`,
        kind: 'consonant',
        scopeTag: 'consonant',
        storageText: c.char,
        speakText: c.char,
        displayText: c.char,
        subtitle: `ព្យញ្ជនៈ · ${c.series === 2 ? 'ពួក អ៊' : 'ពួក អ'}`,
        audioDataUrl: customAudioMap[id]?.audioDataUrl,
      });
    });

    ALL_VOWELS.forEach((v) => {
      const s1Key = toVowelAudioStorageKey(v.char, 1);
      const s1Id = toCustomAudioId('vowel', s1Key);
      entries.push({
        key: `vowel-1:${s1Id}`,
        kind: 'vowel',
        scopeTag: 'vowel-1',
        vowelSeries: 1,
        storageText: s1Key,
        speakText: v.series1Spoken,
        displayText: v.displaySample,
        subtitle: `ស្រៈនិស្ស័យពួក អ · ${v.series1Spoken}`,
        audioDataUrl: customAudioMap[s1Id]?.audioDataUrl,
      });
    });

    ALL_VOWELS.forEach((v) => {
      const s2Key = toVowelAudioStorageKey(v.char, 2);
      const s2Id = toCustomAudioId('vowel', s2Key);
      entries.push({
        key: `vowel-2:${s2Id}`,
        kind: 'vowel',
        scopeTag: 'vowel-2',
        vowelSeries: 2,
        storageText: s2Key,
        speakText: v.series2Spoken,
        displayText: v.displaySample,
        subtitle: `ស្រៈនិស្ស័យពួក អ៊ · ${v.series2Spoken}`,
        audioDataUrl: customAudioMap[s2Id]?.audioDataUrl,
      });
    });

    return entries;
  }, [vocabList, lessons, customAudioMap, extraSyllables]);

  const counts = useMemo(() => {
    const byScope = {
      word: { total: 0, recorded: 0 },
      syllable: { total: 0, recorded: 0 },
      consonant: { total: 0, recorded: 0 },
      vowel1: { total: 0, recorded: 0 },
      vowel2: { total: 0, recorded: 0 },
    };
    allEntries.forEach((entry) => {
      const bucket =
        entry.scopeTag === 'vowel-1'
          ? byScope.vowel1
          : entry.scopeTag === 'vowel-2'
          ? byScope.vowel2
          : byScope[entry.scopeTag];
      bucket.total += 1;
      if (entry.audioDataUrl) {
        bucket.recorded += 1;
      }
    });
    const totalAll = allEntries.length;
    const recordedAll = allEntries.filter((e) => Boolean(e.audioDataUrl)).length;
    return { byScope, totalAll, recordedAll };
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (scope === 'vowel') {
        if (entry.scopeTag !== 'vowel-1' && entry.scopeTag !== 'vowel-2') return false;
      } else if (scope !== 'all' && entry.scopeTag !== scope) {
        return false;
      }

      if (scope === 'syllable' && syllableVowelFilter !== 'all') {
        if (syllableVowelFilter === 'lessons') {
          if (!entry.isLessonSyllable) return false;
        } else if (entry.blendVowelChar !== syllableVowelFilter) {
          return false;
        }
      }

      if (statusFilter === 'recorded' && !entry.audioDataUrl) return false;
      if (statusFilter === 'missing' && Boolean(entry.audioDataUrl)) return false;
      if (q) {
        const haystack = `${entry.storageText} ${entry.speakText} ${entry.displayText} ${entry.subtitle}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, scope, syllableVowelFilter, statusFilter, searchQuery]);

  // Ensure a deep-linked focused card is within the visible slice and scrolled into view
  useEffect(() => {
    if (!isOpen || !expandedKey) return;
    const idx = filteredEntries.findIndex((e) => e.key === expandedKey);
    if (idx >= 0 && idx >= visibleLimit) {
      setVisibleLimit(idx + PAGE_STEP);
    }
    const t = window.setTimeout(() => {
      cardRefs.current[expandedKey]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
    return () => window.clearTimeout(t);
  }, [isOpen, expandedKey, filteredEntries, visibleLimit]);

  const displayedEntries = useMemo(
    () => filteredEntries.slice(0, visibleLimit),
    [filteredEntries, visibleLimit]
  );

  const handleTestPlay = (entry: UnifiedAudioEntry) => {
    if (playingKey === entry.key) {
      stopSpeaking();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(entry.key);
    const lookupText =
      entry.kind === 'vowel' ? entry.storageText.replace(/^s2:/, '') : entry.speakText;
    speakKhmerSmart({
      text: lookupText,
      kind: entry.kind,
      vowelSeries: entry.vowelSeries || 1,
      preferredVocab: entry.vocabItem,
      voiceEnabled: true,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabList,
      fallbackWaitMs: 750,
      onChime: (hasRecorded) => {
        if (!hasRecorded) {
          playSyllableChime(0, true, true);
        }
      },
      onDone: () => {
        setPlayingKey((curr) => (curr === entry.key ? null : curr));
      },
    });
  };

  const handleAddCustomSyllable = (syllableText: string) => {
    const clean = syllableText.trim().slice(0, 40);
    if (!clean) return;
    setExtraSyllables((prev) => (prev.includes(clean) ? prev : [clean, ...prev]));
    const id = toCustomAudioId('syllable', clean);
    setScope('syllable');
    setSyllableVowelFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setExpandedKey(`syllable:${id}`);
    setNewSyllableInput('');
    setShowAddSyllable(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="ពិនិត្យ និង កែសម្រួលសំឡេងទាំងអស់"
    >
      <div className="bg-white border-t sm:border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-5xl h-[92dvh] sm:h-auto sm:max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {/* Compact Sticky Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-stone-200 flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-bold text-stone-900 truncate">
              ពិនិត្យ និង កែសម្រួលសំឡេងទាំងអស់
            </h2>
            <p className="text-xs text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums mt-0.5">
              <span>
                ថតរួច៖{' '}
                <strong className="text-stone-800">
                  {counts.recordedAll}/{counts.totalAll}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ពាក្យ {counts.byScope.word.recorded}/{counts.byScope.word.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ព្យាង្គ {counts.byScope.syllable.recorded}/{counts.byScope.syllable.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ព្យញ្ជនៈ {counts.byScope.consonant.recorded}/{counts.byScope.consonant.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ស្រៈពួកអ {counts.byScope.vowel1.recorded}/{counts.byScope.vowel1.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ស្រៈពួកអ៊ {counts.byScope.vowel2.recorded}/{counts.byScope.vowel2.total}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[42px] min-h-[42px] rounded-xl border border-stone-200 text-stone-600 hover:text-stone-900 hover:bg-stone-50 inline-flex items-center justify-center shrink-0"
            aria-label="បិទផ្ទាំងពិនិត្យសំឡេង"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unified Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 space-y-4 bg-[#FAFAF7]">
          {/* Compact Device Audio Status Note */}
          <div
            className={`text-xs font-medium px-3.5 py-2.5 rounded-xl border flex items-start gap-2 ${
              deviceHasKhmerTts
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {deviceHasKhmerTts ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span>
              {deviceHasKhmerTts
                ? 'ឧបករណ៍នេះមានសំឡេងខ្មែរស្រាប់ (km-KH) · សំឡេងថតផ្ទាល់នឹងត្រូវចាក់ជាអាទិភាព។'
                : 'ឧបករណ៍នេះមិនមានសំឡេងខ្មែរស្រាប់ (km-KH) ទេ — សូមថត ឬបញ្ចូលសំឡេងផ្ទាល់សម្រាប់ពាក្យ ព្យាង្គ និងអក្សរ។'}
            </span>
          </div>

          {/* Controls Panel: Wrapping Scope Tabs + Search + Status Filter + Vowel Group Filter */}
          <div className="bg-white border border-stone-200 rounded-2xl p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `ទាំងអស់ (${counts.totalAll})` },
                  { id: 'word', label: `ពាក្យ (${counts.byScope.word.total})` },
                  { id: 'syllable', label: `ព្យាង្គ (${counts.byScope.syllable.total})` },
                  { id: 'consonant', label: `ព្យញ្ជនៈ (${counts.byScope.consonant.total})` },
                  { id: 'vowel-1', label: `ស្រៈពួក អ (${counts.byScope.vowel1.total})` },
                  { id: 'vowel-2', label: `ស្រៈពួក អ៊ (${counts.byScope.vowel2.total})` },
                ] as { id: InspectorScope; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScope(tab.id);
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                    scope === tab.id
                      ? 'bg-pink-600 text-white border-pink-600'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-pink-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Vowel Filter Bar when browsing Syllables (lets user jump straight to ◌ា, ◌ិ, ◌ី... 33 syllables) */}
            {scope === 'syllable' && (
              <div className="pt-2 border-t border-stone-100 space-y-1.5">
                <div className="text-[11px] font-semibold text-stone-500">
                  តម្រៀបព្យាង្គតាមស្រៈ (៣៣ តួក្នុងមួយស្រៈ)៖
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSyllableVowelFilter('all');
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      syllableVowelFilter === 'all'
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-pink-300'
                    }`}
                  >
                    ទាំងអស់
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSyllableVowelFilter('lessons');
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      syllableVowelFilter === 'lessons'
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-pink-300'
                    }`}
                  >
                    ក្នុងមេរៀន
                  </button>
                  {ALL_VOWELS.map((v) => (
                    <button
                      key={v.char}
                      type="button"
                      onClick={() => {
                        setSyllableVowelFilter(v.char);
                        setVisibleLimit(PAGE_STEP);
                      }}
                      className={`min-h-[34px] min-w-[40px] px-2 py-1 rounded-lg font-khmer-textbook text-base font-bold border whitespace-nowrap shrink-0 transition-colors ${
                        syllableVowelFilter === v.char
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-300'
                      }`}
                      title={v.name}
                    >
                      {v.displaySample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Search + Status Filter + Optional Add Syllable Toggle */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleLimit(PAGE_STEP);
                  }}
                  placeholder="ស្វែងរកពាក្យ ព្យាង្គ (ឧ. កី, គី) ឬអក្សរ..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="md:col-span-5 grid grid-cols-3 gap-1 p-1 bg-stone-100 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'ទាំងអស់' },
                    { id: 'recorded', label: 'មានសំឡេងថត' },
                    { id: 'missing', label: 'មិនទាន់ថត' },
                  ] as { id: AudioStatusFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(f.id);
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAddSyllable((prev) => !prev)}
                className={`md:col-span-2 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  showAddSyllable
                    ? 'bg-pink-50 border-pink-300 text-pink-800'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-pink-300'
                }`}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>បន្ថែមព្យាង្គ</span>
              </button>
            </div>

            {/* Collapsible Add Custom Syllable Panel */}
            {showAddSyllable && (
              <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label="ជ្រើសព្យញ្ជនៈ"
                    value={quickConsonant}
                    onChange={(e) => setQuickConsonant(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-xl border border-stone-200 bg-stone-50 font-khmer-textbook text-base font-bold text-[#1D4ED8]"
                  >
                    {ALL_CONSONANTS.map((c) => (
                      <option key={c.char} value={c.char}>
                        {c.char}
                      </option>
                    ))}
                  </select>
                  <span className="text-stone-400 font-bold">+</span>
                  <select
                    aria-label="ជ្រើសស្រៈ"
                    value={quickVowel}
                    onChange={(e) => setQuickVowel(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-xl border border-stone-200 bg-stone-50 font-khmer-textbook text-base font-bold text-[#7E22CE]"
                  >
                    {ALL_VOWELS.map((v) => (
                      <option key={v.char} value={v.char}>
                        {v.displaySample}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAddCustomSyllable(`${quickConsonant}${quickVowel}`)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-pink-50 border border-pink-200 text-pink-800 text-xs font-semibold hover:bg-pink-100 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="font-khmer-textbook text-base">
                      {`${quickConsonant}${quickVowel}`}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    maxLength={30}
                    value={newSyllableInput}
                    onChange={(e) => setNewSyllableInput(e.target.value)}
                    placeholder="ឬវាយព្យាង្គផ្សេងទៀត..."
                    className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-300 font-khmer-textbook text-sm font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                  />
                  <button
                    type="button"
                    disabled={!newSyllableInput.trim()}
                    onClick={() => handleAddCustomSyllable(newSyllableInput)}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    បន្ថែម
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Results Count Header */}
          <div className="flex items-center justify-between px-1 text-xs font-semibold text-stone-500 tabular-nums">
            <span>
              បង្ហាញ {displayedEntries.length} / {filteredEntries.length} ធាតុ
            </span>
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="text-pink-700 hover:underline"
              >
                បង្ហាញទាំងអស់វិញ
              </button>
            )}
          </div>

          {/* Responsive Grid */}
          {filteredEntries.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl py-12 px-4 text-center text-sm text-stone-500">
              មិនមានពាក្យ ព្យាង្គ ឬអក្សរដែលត្រូវនឹងការស្វែងរកនេះទេ។
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {displayedEntries.map((entry) => {
                  const isExpanded = expandedKey === entry.key;
                  const isPlaying = playingKey === entry.key;
                  const hasCustomAudio = Boolean(entry.audioDataUrl);

                  return (
                    <div
                      key={entry.key}
                      ref={(el) => {
                        cardRefs.current[entry.key] = el;
                      }}
                      className={`border rounded-2xl p-3.5 sm:p-4 transition-colors ${
                        isExpanded
                          ? 'md:col-span-2 border-pink-400 bg-pink-50/40 shadow-xs'
                          : 'border-stone-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {entry.kind === 'word' && entry.vocabItem ? (
                            <div className="w-12 h-12 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-center shrink-0 p-1">
                              <PictureIllustration
                                id={entry.vocabItem.id}
                                imageUrl={entry.vocabItem.imageDataUrl}
                                alt={entry.speakText}
                                className="w-10 h-10"
                              />
                            </div>
                          ) : (
                            <div
                              className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 font-khmer-textbook font-bold ${
                                entry.kind === 'consonant'
                                  ? 'bg-blue-50/70 border-blue-200 text-[#1D4ED8] text-2xl'
                                  : entry.scopeTag === 'vowel-2'
                                  ? 'bg-purple-50 border-purple-300 text-[#7E22CE]'
                                  : entry.scopeTag === 'vowel-1'
                                  ? 'bg-indigo-50/70 border-indigo-200 text-indigo-700'
                                  : 'bg-amber-50/70 border-amber-200 text-stone-900 text-2xl'
                              }`}
                            >
                              <span className={entry.kind === 'vowel' ? 'text-xl leading-none' : ''}>
                                {entry.displayText}
                              </span>
                              {entry.kind === 'vowel' && (
                                <span className="text-[10px] font-sans font-bold leading-none mt-0.5">
                                  {entry.vowelSeries === 2 ? 'អ៊' : 'អ'}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-khmer-textbook text-xl font-bold text-stone-900">
                                {entry.kind === 'vowel'
                                  ? `${entry.displayText} (${entry.speakText})`
                                  : entry.displayText}
                              </span>
                              <span className="text-xs text-stone-500">
                                · {entry.subtitle}
                              </span>
                            </div>

                            <div className="text-xs flex items-center gap-1.5">
                              {hasCustomAudio ? (
                                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>មានសំឡេងថត / បញ្ចូលរួច</span>
                                </span>
                              ) : deviceHasKhmerTts ? (
                                <span className="text-stone-500 font-medium">
                                  ប្រើសំឡេងម៉ាស៊ីន (km-KH)
                                </span>
                              ) : (
                                <span className="text-amber-700 font-medium inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>មិនទាន់មានសំឡេងថត</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTestPlay(entry)}
                            className={`min-h-[42px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                              isPlaying
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-stone-200 text-stone-700 hover:border-stone-400'
                            }`}
                          >
                            <Volume2 className="w-4 h-4 shrink-0" />
                            <span>{isPlaying ? 'កំពុងស្ដាប់' : 'ស្ដាប់'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedKey((curr) =>
                                curr === entry.key ? null : entry.key
                              )
                            }
                            className={`min-h-[42px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                              isExpanded
                                ? 'bg-stone-900 border-stone-900 text-white'
                                : hasCustomAudio
                                ? 'bg-white border-stone-300 text-stone-800 hover:border-pink-400'
                                : 'bg-pink-600 border-pink-600 text-white hover:bg-pink-700'
                            }`}
                          >
                            {hasCustomAudio ? (
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Mic className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {isExpanded
                                ? 'បិទ'
                                : hasCustomAudio
                                ? 'កែសំឡេង'
                                : 'ថត / បញ្ចូល'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-stone-200/80">
                          <VoiceRecorderControl
                            wordLabel={entry.speakText}
                            audioDataUrl={entry.audioDataUrl}
                            onChange={(nextAudio) => {
                              if (entry.kind === 'word' && entry.vocabItem) {
                                onUpdateVocabAudio(entry.vocabItem.id, nextAudio);
                              } else if (entry.kind !== 'word') {
                                onSaveCustomAudio(entry.kind, entry.storageText, nextAudio);
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {filteredEntries.length > visibleLimit && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                    className="min-h-[42px] px-5 py-2 rounded-xl border border-stone-300 bg-white text-stone-800 text-xs sm:text-sm font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors"
                  >
                    បង្ហាញបន្ថែម ({filteredEntries.length - visibleLimit} ទៀត)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
