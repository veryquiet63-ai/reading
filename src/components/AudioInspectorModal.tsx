import React, { useMemo, useState } from 'react';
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
  CustomAudioItem,
  CustomAudioKind,
  ReadingLesson,
  VocabItem,
} from '../types/reading';
import {
  hasKhmerSpeechVoice,
  playSyllableChime,
  speakKhmerText,
  stopSpeaking,
  toCustomAudioId,
} from '../utils/audio';
import { PictureIllustration } from './PictureIllustration';
import { VoiceRecorderControl } from './VoiceRecorderControl';

type InspectorScope = 'all' | 'word' | 'syllable' | 'consonant' | 'vowel';
type AudioStatusFilter = 'all' | 'recorded' | 'missing';

interface AudioInspectorModalProps {
  isOpen: boolean;
  initialScope?: InspectorScope;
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
  text: string;
  displayText: string;
  subtitle: string;
  vocabItem?: VocabItem;
  audioDataUrl?: string;
}

export const AudioInspectorModal: React.FC<AudioInspectorModalProps> = ({
  isOpen,
  initialScope = 'all',
  lessons,
  vocabList,
  customAudioMap,
  onUpdateVocabAudio,
  onSaveCustomAudio,
  onClose,
}) => {
  const [scope, setScope] = useState<InspectorScope>(initialScope);
  const [statusFilter, setStatusFilter] = useState<AudioStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [showAddSyllable, setShowAddSyllable] = useState(false);
  const [extraSyllables, setExtraSyllables] = useState<string[]>([]);
  const [newSyllableInput, setNewSyllableInput] = useState('');
  const [quickConsonant, setQuickConsonant] = useState('ក');
  const [quickVowel, setQuickVowel] = useState('ា');

  const deviceHasKhmerTts = useMemo(() => hasKhmerSpeechVoice(), [isOpen]);

  React.useEffect(() => {
    if (isOpen) {
      setScope(initialScope);
    } else {
      stopSpeaking();
      setPlayingKey(null);
    }
  }, [isOpen, initialScope]);

  const allEntries = useMemo<UnifiedAudioEntry[]>(() => {
    const entries: UnifiedAudioEntry[] = [];

    vocabList.forEach((v) => {
      entries.push({
        key: `word:${v.id}`,
        kind: 'word',
        text: v.word,
        displayText: v.word,
        subtitle: `ពាក្យ · ${v.category}`,
        vocabItem: v,
        audioDataUrl: v.audioDataUrl,
      });
    });

    const syllableSet = new Set<string>();
    lessons.forEach((lesson) => {
      if (lesson.title.trim()) syllableSet.add(lesson.title.trim());
      lesson.rows.forEach((row) => {
        row.syllables.forEach((syl) => {
          if (syl.trim()) syllableSet.add(syl.trim());
        });
      });
    });
    Object.values(customAudioMap).forEach((item) => {
      if (item.kind === 'syllable' && item.text.trim()) {
        syllableSet.add(item.text.trim());
      }
    });
    extraSyllables.forEach((syl) => {
      if (syl.trim()) syllableSet.add(syl.trim());
    });

    syllableSet.forEach((syl) => {
      const id = toCustomAudioId('syllable', syl);
      entries.push({
        key: `syllable:${id}`,
        kind: 'syllable',
        text: syl,
        displayText: syl,
        subtitle: 'ព្យាង្គអាន',
        audioDataUrl: customAudioMap[id]?.audioDataUrl,
      });
    });

    ALL_CONSONANTS.forEach((c) => {
      const id = toCustomAudioId('consonant', c.char);
      entries.push({
        key: `consonant:${id}`,
        kind: 'consonant',
        text: c.char,
        displayText: c.char,
        subtitle: `ព្យញ្ជនៈ · ${c.series === 2 ? 'ពួក អ៊' : 'ពួក អ'}`,
        audioDataUrl: customAudioMap[id]?.audioDataUrl,
      });
    });

    ALL_VOWELS.forEach((v) => {
      const id = toCustomAudioId('vowel', v.char);
      entries.push({
        key: `vowel:${id}`,
        kind: 'vowel',
        text: v.char,
        displayText: v.displaySample,
        subtitle: v.name,
        audioDataUrl: customAudioMap[id]?.audioDataUrl,
      });
    });

    return entries;
  }, [vocabList, lessons, customAudioMap, extraSyllables]);

  const counts = useMemo(() => {
    const byKind = {
      word: { total: 0, recorded: 0 },
      syllable: { total: 0, recorded: 0 },
      consonant: { total: 0, recorded: 0 },
      vowel: { total: 0, recorded: 0 },
    };
    allEntries.forEach((entry) => {
      byKind[entry.kind].total += 1;
      if (entry.audioDataUrl) {
        byKind[entry.kind].recorded += 1;
      }
    });
    const totalAll = allEntries.length;
    const recordedAll = allEntries.filter((e) => Boolean(e.audioDataUrl)).length;
    return { byKind, totalAll, recordedAll };
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (scope !== 'all' && entry.kind !== scope) return false;
      if (statusFilter === 'recorded' && !entry.audioDataUrl) return false;
      if (statusFilter === 'missing' && Boolean(entry.audioDataUrl)) return false;
      if (q) {
        const haystack = `${entry.text} ${entry.displayText} ${entry.subtitle}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, scope, statusFilter, searchQuery]);

  const handleTestPlay = (entry: UnifiedAudioEntry) => {
    if (playingKey === entry.key) {
      stopSpeaking();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(entry.key);
    if (!entry.audioDataUrl) {
      playSyllableChime(0, true, true);
    }
    speakKhmerText(
      entry.text,
      true,
      0.85,
      entry.audioDataUrl,
      entry.kind === 'word' ? undefined : entry.kind
    );
    window.setTimeout(() => {
      setPlayingKey((curr) => (curr === entry.key ? null : curr));
    }, entry.audioDataUrl ? 1400 : 750);
  };

  const handleAddCustomSyllable = (syllableText: string) => {
    const clean = syllableText.trim().slice(0, 40);
    if (!clean) return;
    setExtraSyllables((prev) => (prev.includes(clean) ? prev : [clean, ...prev]));
    const id = toCustomAudioId('syllable', clean);
    setScope('syllable');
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
                ពាក្យ {counts.byKind.word.recorded}/{counts.byKind.word.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ព្យាង្គ {counts.byKind.syllable.recorded}/{counts.byKind.syllable.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ព្យញ្ជនៈ {counts.byKind.consonant.recorded}/{counts.byKind.consonant.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ស្រៈ {counts.byKind.vowel.recorded}/{counts.byKind.vowel.total}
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

        {/* Unified Scrollable Body (keeps entire list roomy and visible on Phone & Tablet) */}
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

          {/* Controls Panel: Wrapping Scope Tabs + Search + Status Filter */}
          <div className="bg-white border border-stone-200 rounded-2xl p-3 sm:p-4 space-y-3">
            {/* Scope Tabs: Clean wrap on mobile & tablet so zero tabs are clipped */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `ទាំងអស់ (${counts.totalAll})` },
                  { id: 'word', label: `ពាក្យ (${counts.byKind.word.total})` },
                  { id: 'syllable', label: `ព្យាង្គ (${counts.byKind.syllable.total})` },
                  { id: 'consonant', label: `ព្យញ្ជនៈ (${counts.byKind.consonant.total})` },
                  { id: 'vowel', label: `ស្រៈ (${counts.byKind.vowel.total})` },
                ] as { id: InspectorScope; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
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

            {/* Search + Status Filter + Optional Add Syllable Toggle */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ស្វែងរកពាក្យ ព្យាង្គ ឬអក្សរ..."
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
                    onClick={() => setStatusFilter(f.id)}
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
                    placeholder="ឬវាយព្យាង្គថ្មី (ឧ. កូ)..."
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
            <span>បង្ហាញ {filteredEntries.length} ធាតុ</span>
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

          {/* Responsive Grid: 1 col on Phone, 2 cols on Tablet/Desktop (expanded card spans 2 cols) */}
          {filteredEntries.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl py-12 px-4 text-center text-sm text-stone-500">
              មិនមានពាក្យ ព្យាង្គ ឬអក្សរដែលត្រូវនឹងការស្វែងរកនេះទេ។
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4">
              {filteredEntries.map((entry) => {
                const isExpanded = expandedKey === entry.key;
                const isPlaying = playingKey === entry.key;
                const hasCustomAudio = Boolean(entry.audioDataUrl);

                return (
                  <div
                    key={entry.key}
                    className={`border rounded-2xl p-3.5 sm:p-4 transition-colors ${
                      isExpanded
                        ? 'md:col-span-2 border-pink-300 bg-pink-50/30 shadow-xs'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    {/* Card Content: Stack cleanly on mobile so word & subtitle are never crushed; side-by-side on sm+ */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {entry.kind === 'word' && entry.vocabItem ? (
                          <div className="w-12 h-12 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-center shrink-0 p-1">
                            <PictureIllustration
                              id={entry.vocabItem.id}
                              imageUrl={entry.vocabItem.imageDataUrl}
                              alt={entry.text}
                              className="w-10 h-10"
                            />
                          </div>
                        ) : (
                          <div
                            className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 font-khmer-textbook text-2xl font-bold ${
                              entry.kind === 'consonant'
                                ? 'bg-blue-50/70 border-blue-200 text-[#1D4ED8]'
                                : entry.kind === 'vowel'
                                ? 'bg-purple-50/70 border-purple-200 text-[#7E22CE]'
                                : 'bg-amber-50/70 border-amber-200 text-stone-900'
                            }`}
                          >
                            {entry.displayText}
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="font-khmer-textbook text-xl font-bold text-stone-900">
                              {entry.displayText}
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

                      {/* Action Buttons: Full-width 2-button row on mobile, compact right-aligned on sm+ */}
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

                    {/* Inline Voice Recorder & Audio Editor */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-stone-200/80">
                        <VoiceRecorderControl
                          wordLabel={entry.text}
                          audioDataUrl={entry.audioDataUrl}
                          onChange={(nextAudio) => {
                            if (entry.kind === 'word' && entry.vocabItem) {
                              onUpdateVocabAudio(entry.vocabItem.id, nextAudio);
                            } else if (entry.kind !== 'word') {
                              onSaveCustomAudio(entry.kind, entry.text, nextAudio);
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
