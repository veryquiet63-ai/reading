import React, { useMemo, useState } from 'react';
import { BookOpen, Mic, Plus, Volume2 } from 'lucide-react';
import {
  ALL_CONSONANTS,
  ALL_VOWELS,
} from '../data/khmerLessons';
import { CustomAudioItem } from '../types/reading';
import {
  playRevealChime,
  playSyllableChime,
  speakKhmerText,
  toCustomAudioId,
} from '../utils/audio';

interface SyllableBlenderProps {
  soundEnabled: boolean;
  customAudioMap: Record<string, CustomAudioItem>;
  onOpenAudioInspector: (scope?: 'all' | 'word' | 'syllable' | 'consonant' | 'vowel') => void;
}

type SeriesFilter = 'all' | '1' | '2';
type ChartScope = 'core' | 'all';

export const SyllableBlender: React.FC<SyllableBlenderProps> = ({
  soundEnabled,
  customAudioMap,
  onOpenAudioInspector,
}) => {
  const [selectedConsonant, setSelectedConsonant] = useState('ក');
  const [selectedVowel, setSelectedVowel] = useState('ា');
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('all');
  const [chartScope, setChartScope] = useState<ChartScope>('core');
  const [tableConsonantChars, setTableConsonantChars] = useState<string[]>([
    'ក',
    'ខ',
    'ច',
    'ឆ',
  ]);
  const [pulseResult, setPulseResult] = useState(false);
  const [showSampleChart, setShowSampleChart] = useState(false);

  const combinedSyllable = `${selectedConsonant}${selectedVowel}`;

  const visibleConsonants = useMemo(() => {
    if (seriesFilter === '1') return ALL_CONSONANTS.filter((c) => c.series === 1);
    if (seriesFilter === '2') return ALL_CONSONANTS.filter((c) => c.series === 2);
    return ALL_CONSONANTS;
  }, [seriesFilter]);

  const chartConsonants = useMemo(() => {
    if (chartScope === 'all') return ALL_CONSONANTS;
    const byChar = new Map(ALL_CONSONANTS.map((c) => [c.char, c]));
    return tableConsonantChars
      .map((ch) => byChar.get(ch))
      .filter((c): c is (typeof ALL_CONSONANTS)[number] => Boolean(c));
  }, [chartScope, tableConsonantChars]);

  const selectedConsonantInfo = ALL_CONSONANTS.find((c) => c.char === selectedConsonant);
  const selectedVowelInfo = ALL_VOWELS.find((v) => v.char === selectedVowel);

  const getCustomAudio = (
    kind: 'syllable' | 'consonant' | 'vowel',
    text: string
  ): string | undefined => customAudioMap[toCustomAudioId(kind, text)]?.audioDataUrl;

  const triggerBlend = (consonant: string, vowel: string) => {
    const syllable = `${consonant}${vowel}`;
    setSelectedConsonant(consonant);
    setSelectedVowel(vowel);
    setTableConsonantChars((prev) =>
      prev.includes(consonant) ? prev : [consonant, ...prev.slice(0, 3)]
    );
    setPulseResult(true);
    const customAudio = getCustomAudio('syllable', syllable);
    if (!customAudio) {
      playRevealChime(soundEnabled);
    }
    speakKhmerText(syllable, soundEnabled, 0.85, customAudio);
    window.setTimeout(() => setPulseResult(false), 320);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
      {/* Left Interactive Blender & Reference Chart (Full width on Phone & Tablet) */}
      <section className="min-w-0 lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 lg:p-7 space-y-7 shadow-sm">
        {/* Live Interactive Blending Equation */}
        <div className="border-b border-stone-100 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                ផ្គុំព្យញ្ជនៈ និង ស្រៈ
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                ចុចជ្រើសរើសព្យញ្ជនៈ (ពណ៌ខៀវ) រួចផ្គុំជាមួយស្រៈ (ពណ៌ស្វាយ)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAudioInspector('consonant')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5 text-pink-600" />
                <span>ពិនិត្យ &amp; កែសំឡេង</span>
              </button>
              <button
                type="button"
                onClick={() => triggerBlend(selectedConsonant, selectedVowel)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 text-stone-950 text-xs sm:text-sm font-semibold hover:bg-amber-400 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>អានព្យាង្គនេះ</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-5 py-6 bg-stone-50/70 border border-stone-200/80 rounded-2xl px-3 sm:px-5">
            <button
              type="button"
              onClick={() => {
                const customAudio = getCustomAudio('consonant', selectedConsonant);
                if (!customAudio) {
                  playSyllableChime(0, soundEnabled);
                }
                speakKhmerText(selectedConsonant, soundEnabled, 0.85, customAudio);
              }}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border-2 border-blue-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:border-blue-400 transition-transform active:scale-95"
              title="ព្យញ្ជនៈ"
            >
              {selectedConsonant}
            </button>

            <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-stone-400 shrink-0" />

            <button
              type="button"
              onClick={() => {
                const customAudio = getCustomAudio('vowel', selectedVowel);
                if (!customAudio) {
                  playSyllableChime(2, soundEnabled);
                }
                speakKhmerText(selectedVowel, soundEnabled, 0.85, customAudio);
              }}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border-2 border-purple-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#7E22CE] hover:border-purple-400 transition-transform active:scale-95"
              title={selectedVowelInfo?.name || 'ស្រៈ'}
            >
              <span>{`◌${selectedVowel}`}</span>
            </button>

            <span className="text-2xl font-bold text-stone-400 select-none">=</span>

            {/* Single contiguous text node so Khmer Unicode shapes cleanly (e.g. កា, កិ, កេ, កោ) without dotted circle */}
            <button
              type="button"
              onClick={() => triggerBlend(selectedConsonant, selectedVowel)}
              className={`min-w-[116px] h-24 sm:h-28 px-6 rounded-2xl bg-white border-2 border-amber-300 shadow-sm flex items-center justify-center font-khmer-textbook text-5xl sm:text-6xl font-bold text-stone-950 transition-transform hover:scale-105 ${
                pulseResult ? 'animate-gentle-pop bg-amber-50' : ''
              }`}
              aria-label={`ព្យាង្គផ្គុំ ${combinedSyllable}`}
            >
              {combinedSyllable}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">
            <span>
              ព្យញ្ជនៈ{' '}
              <strong className="text-[#1D4ED8] font-khmer-textbook text-sm">
                {selectedConsonant}
              </strong>{' '}
              ({selectedConsonantInfo?.series === 2 ? 'ពួក អ៊' : 'ពួក អ'})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedVowelInfo?.name || `ស្រៈ ${selectedVowel}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              ព្យាង្គផ្គុំ៖{' '}
              <strong className="text-stone-900 font-khmer-textbook text-base">
                {combinedSyllable}
              </strong>
            </span>
          </div>
        </div>

        {/* Reference Table matching Textbook Style */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-stone-900">
              តារាងផ្គុំអក្សរ (ព្យញ្ជនៈ + {selectedVowelInfo?.name || `ស្រៈ ${selectedVowel}`})
            </h2>

            <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                onClick={() => setChartScope('core')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  chartScope === 'core'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                តួគំរូ (៤)
              </button>
              <button
                type="button"
                onClick={() => setChartScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  chartScope === 'all'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ទាំង ៣៣ តួ
              </button>
            </div>
          </div>

          <div
            className={`mx-auto border border-stone-200 rounded-2xl overflow-hidden bg-white ${
              chartScope === 'all' ? 'max-w-full' : 'max-w-md'
            }`}
          >
            {chartScope === 'core' ? (
              <>
                {/* 2-Column Textbook Header */}
                <div className="grid grid-cols-2 border-b-2 border-stone-800 bg-stone-50/50">
                  <div className="py-4 text-center text-xs font-semibold text-stone-500 border-r-2 border-stone-800">
                    ព្យញ្ជនៈ
                  </div>
                  <div className="py-3 text-center font-khmer-textbook text-3xl sm:text-4xl font-bold text-[#7E22CE]">
                    {`◌${selectedVowel}`}
                  </div>
                </div>

                {chartConsonants.map((c, idx) => {
                  const isRowSelected = c.char === selectedConsonant;
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  return (
                    <button
                      key={c.char}
                      type="button"
                      onClick={() => triggerBlend(c.char, selectedVowel)}
                      className={`w-full grid grid-cols-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                        idx < chartConsonants.length - 1 ? 'border-b-2 border-stone-800' : ''
                      } ${isRowSelected ? 'bg-amber-50/90' : 'hover:bg-stone-50'}`}
                    >
                      <div
                        className={`py-4 border-r-2 border-stone-800 font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] ${
                          isRowSelected && pulseResult ? 'animate-gentle-pop' : ''
                        }`}
                      >
                        {c.char}
                      </div>
                      <div
                        className={`py-4 font-khmer-textbook text-4xl sm:text-5xl font-bold text-stone-950 ${
                          isRowSelected && pulseResult ? 'animate-gentle-pop' : ''
                        }`}
                      >
                        {rowSyllable}
                      </div>
                    </button>
                  );
                })}
              </>
            ) : (
              <div className="p-3 sm:p-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {chartConsonants.map((c) => {
                  const isRowSelected = c.char === selectedConsonant;
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  return (
                    <button
                      key={c.char}
                      type="button"
                      onClick={() => triggerBlend(c.char, selectedVowel)}
                      className={`min-h-[56px] px-2 py-2.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                        isRowSelected
                          ? 'bg-amber-50 border-amber-400 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-amber-300 hover:bg-stone-50'
                      }`}
                    >
                      <span className="font-khmer-textbook text-2xl sm:text-3xl font-bold text-stone-950">
                        {rowSyllable}
                      </span>
                      <span className="text-[11px] font-medium text-[#1D4ED8]">
                        {c.char}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Right Consonant & Vowel Selection Deck (33 Consonants + 23 Vowels) */}
      <aside className="min-w-0 lg:col-span-5 space-y-5">
        {/* All 33 Consonants Picker */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-900">
              ជ្រើសរើសព្យញ្ជនៈ ({visibleConsonants.length})
            </h2>
            <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setSeriesFilter('all')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  seriesFilter === 'all'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ទាំង ៣៣
              </button>
              <button
                type="button"
                onClick={() => setSeriesFilter('1')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  seriesFilter === '1'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ពួក អ
              </button>
              <button
                type="button"
                onClick={() => setSeriesFilter('2')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  seriesFilter === '2'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ពួក អ៊
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-11 lg:grid-cols-5 gap-2">
            {visibleConsonants.map((c) => {
              const active = c.char === selectedConsonant;
              return (
                <button
                  key={c.char}
                  type="button"
                  onClick={() => triggerBlend(c.char, selectedVowel)}
                  className={`min-h-[46px] py-2 rounded-xl font-khmer-textbook text-xl sm:text-2xl font-bold border transition-all ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#1D4ED8] border-stone-200 hover:border-blue-300 hover:bg-blue-50/40'
                  }`}
                >
                  {c.char}
                </button>
              );
            })}
          </div>
        </div>

        {/* All 23 Dependent Vowels Picker */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-900">
              ជ្រើសរើសស្រៈ ({ALL_VOWELS.length})
            </h2>
            <span className="text-xs text-stone-500">ស្រៈនិស្ស័យទាំងអស់</span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-5 gap-2">
            {ALL_VOWELS.map((v) => {
              const active = v.char === selectedVowel;
              return (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => triggerBlend(selectedConsonant, v.char)}
                  title={v.name}
                  className={`min-h-[46px] py-2 rounded-xl font-khmer-textbook text-xl sm:text-2xl font-bold border transition-all ${
                    active
                      ? 'bg-purple-700 text-white border-purple-700 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-300 hover:bg-purple-50/40'
                  }`}
                >
                  {v.displaySample}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reference Sample Chart Preview */}
        <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
          <button
            type="button"
            onClick={() => setShowSampleChart((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-bold text-stone-800 hover:text-purple-700 transition-colors"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-700" />
              <span>តារាងគំរូដើម (ស្រៈ ា)</span>
            </span>
            <span className="text-stone-500 font-medium">
              {showSampleChart ? 'លាក់រូប' : 'បើកមើល'}
            </span>
          </button>

          {showSampleChart && (
            <div className="pt-2 border-t border-stone-100">
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/image_f7eded57.png`}
                alt="តារាងផ្គុំព្យញ្ជនៈ និងស្រៈ ា គំរូ"
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-xl border border-stone-200 bg-white"
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
