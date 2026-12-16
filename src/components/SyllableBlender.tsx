import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Mic, Play, Plus, Volume2 } from 'lucide-react';
import { ALL_CONSONANTS, ALL_VOWELS } from '../data/khmerLessons';
import { AudioMode, CustomAudioItem } from '../types/reading';
import {
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playConsonantChime,
  playRevealChime,
  playVowelChime,
  speakKhmerText,
  stopSpeaking,
  toCustomAudioId,
} from '../utils/audio';
import { AudioModeControl } from './AudioModeControl';

interface SyllableBlenderProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  customAudioMap: Record<string, CustomAudioItem>;
  onOpenAudioInspector: (scope?: 'all' | 'word' | 'syllable' | 'consonant' | 'vowel') => void;
}

type SeriesFilter = 'all' | '1' | '2';
type ChartScope = 'core' | 'all';

export const SyllableBlender: React.FC<SyllableBlenderProps> = ({
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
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
  const [pulseTarget, setPulseTarget] = useState<string | null>(null);
  const [showSampleChart, setShowSampleChart] = useState(false);

  const pulseTimerRef = useRef<number | null>(null);
  const seqTimersRef = useRef<number[]>([]);

  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);
  const combinedSyllable = `${selectedConsonant}${selectedVowel}`;

  const clearTimers = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    seqTimersRef.current.forEach((t) => window.clearTimeout(t));
    seqTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      stopSpeaking();
    };
  }, []);

  const triggerPulse = (key: string, ms = 320) => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    setPulseTarget(key);
    pulseTimerRef.current = window.setTimeout(() => {
      setPulseTarget((curr) => (curr === key ? null : curr));
    }, ms);
  };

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

  const ensureConsonantInTable = (consonant: string) => {
    setTableConsonantChars((prev) =>
      prev.includes(consonant) ? prev : [consonant, ...prev.slice(0, 3)]
    );
  };

  const playConsonant = (consonant: string, pulseKey: string, cancelSequence = true) => {
    if (cancelSequence) {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
      seqTimersRef.current = [];
    }
    setSelectedConsonant(consonant);
    ensureConsonantInTable(consonant);
    triggerPulse(pulseKey);

    const idx = Math.max(0, ALL_CONSONANTS.findIndex((c) => c.char === consonant));
    const customAudio = getCustomAudio('consonant', consonant);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playConsonantChime(idx, true, voiceEnabled);
    }
    speakKhmerText(consonant, voiceEnabled, 0.85, customAudio, 'consonant');
  };

  const playVowel = (vowel: string, pulseKey: string, cancelSequence = true) => {
    if (cancelSequence) {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
      seqTimersRef.current = [];
    }
    setSelectedVowel(vowel);
    triggerPulse(pulseKey);

    const idx = Math.max(0, ALL_VOWELS.findIndex((v) => v.char === vowel));
    const customAudio = getCustomAudio('vowel', vowel);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playVowelChime(idx, true, voiceEnabled);
    }
    speakKhmerText(vowel, voiceEnabled, 0.85, customAudio, 'vowel');
  };

  const playSyllable = (
    consonant: string,
    vowel: string,
    pulseKey: string,
    cancelSequence = true
  ) => {
    if (cancelSequence) {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
      seqTimersRef.current = [];
    }
    const syllable = `${consonant}${vowel}`;
    setSelectedConsonant(consonant);
    setSelectedVowel(vowel);
    ensureConsonantInTable(consonant);
    triggerPulse(pulseKey, 360);

    const customAudio = getCustomAudio('syllable', syllable);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playRevealChime(true, voiceEnabled);
    }
    speakKhmerText(syllable, voiceEnabled, 0.85, customAudio, 'syllable');
  };

  const handlePlayBlendSequence = () => {
    clearTimers();
    stopSpeaking();

    const cNow = selectedConsonant;
    const vNow = selectedVowel;

    playConsonant(cNow, 'eq-consonant', false);

    const t1 = window.setTimeout(() => {
      playVowel(vNow, 'eq-vowel', false);
    }, 680);

    const t2 = window.setTimeout(() => {
      playSyllable(cNow, vNow, 'eq-result', false);
    }, 1420);

    seqTimersRef.current.push(t1, t2);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
      {/* Left Interactive Blender & Reference Chart (Full width on Phone & Tablet) */}
      <section className="min-w-0 lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 lg:p-7 space-y-6 shadow-sm">
        {/* Audio & Chime Mode Controls */}
        <div className="bg-stone-50/80 border border-stone-200/80 rounded-2xl p-3 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-stone-700">
              របៀបសំឡេង &amp; ភ្លេង
            </span>
            <button
              type="button"
              onClick={() => onOpenAudioInspector('consonant')}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5 text-pink-600" />
              <span>ពិនិត្យ &amp; កែសំឡេង</span>
            </button>
          </div>
          <AudioModeControl
            compact
            audioMode={audioMode}
            onChangeAudioMode={onChangeAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={onToggleBgMusic}
          />
        </div>

        {/* Live Interactive Blending Equation */}
        <div className="border-b border-stone-100 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                ផ្គុំព្យញ្ជនៈ និង ស្រៈ
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                ចុចលើអក្សរ ស្រៈ ឬ ព្យាង្គផ្គុំ នីមួយៗ ដើម្បីស្ដាប់សំឡេង
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePlayBlendSequence}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-stone-800 text-xs font-semibold hover:border-amber-400 hover:bg-amber-50/40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current text-amber-600" />
                <span>អានតាមលំដាប់</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  playSyllable(selectedConsonant, selectedVowel, 'eq-result')
                }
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
              onClick={() => playConsonant(selectedConsonant, 'eq-consonant')}
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border-2 border-blue-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:border-blue-400 transition-transform active:scale-95 ${
                pulseTarget === 'eq-consonant' ? 'animate-gentle-pop bg-blue-50 border-blue-500' : ''
              }`}
              title={`ព្យញ្ជនៈ ${selectedConsonant}`}
              aria-label={`អានព្យញ្ជនៈ ${selectedConsonant}`}
            >
              {selectedConsonant}
            </button>

            <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-stone-400 shrink-0" />

            <button
              type="button"
              onClick={() => playVowel(selectedVowel, 'eq-vowel')}
              className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border-2 border-purple-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#7E22CE] hover:border-purple-400 transition-transform active:scale-95 ${
                pulseTarget === 'eq-vowel' ? 'animate-gentle-pop bg-purple-50 border-purple-500' : ''
              }`}
              title={selectedVowelInfo?.name || 'ស្រៈ'}
              aria-label={`អាន${selectedVowelInfo?.name || 'ស្រៈ'}`}
            >
              <span>{`◌${selectedVowel}`}</span>
            </button>

            <span className="text-2xl font-bold text-stone-400 select-none">=</span>

            {/* Single contiguous text node so Khmer Unicode shapes cleanly (e.g. កា, កិ, កេ, កោ) without dotted circle */}
            <button
              type="button"
              onClick={() =>
                playSyllable(selectedConsonant, selectedVowel, 'eq-result')
              }
              className={`min-w-[116px] h-24 sm:h-28 px-6 rounded-2xl bg-white border-2 border-amber-300 shadow-sm flex items-center justify-center font-khmer-textbook text-5xl sm:text-6xl font-bold text-stone-950 transition-transform hover:scale-105 active:scale-95 ${
                pulseTarget === 'eq-result' ? 'animate-gentle-pop bg-amber-50 border-amber-500' : ''
              }`}
              aria-label={`ព្យាង្គផ្គុំ ${combinedSyllable}`}
            >
              {combinedSyllable}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">
            <button
              type="button"
              onClick={() => playConsonant(selectedConsonant, 'eq-consonant')}
              className="px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors"
            >
              ព្យញ្ជនៈ{' '}
              <strong className="text-[#1D4ED8] font-khmer-textbook text-sm">
                {selectedConsonant}
              </strong>{' '}
              ({selectedConsonantInfo?.series === 2 ? 'ពួក អ៊' : 'ពួក អ'})
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => playVowel(selectedVowel, 'eq-vowel')}
              className="px-2 py-1 rounded-lg hover:bg-purple-50 text-[#7E22CE] font-semibold transition-colors"
            >
              {selectedVowelInfo?.name || `ស្រៈ ${selectedVowel}`}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                playSyllable(selectedConsonant, selectedVowel, 'eq-result')
              }
              className="px-2 py-1 rounded-lg hover:bg-amber-50 transition-colors"
            >
              ព្យាង្គផ្គុំ៖{' '}
              <strong className="text-stone-900 font-khmer-textbook text-base">
                {combinedSyllable}
              </strong>
            </button>
          </div>
        </div>

        {/* Reference Table matching Textbook Style (Every cell independently clickable) */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-stone-900">
              តារាងផ្គុំអក្សរ (ចុចលើ ព្យញ្ជនៈ ស្រៈ ឬ ព្យាង្គ នីមួយៗ)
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
                {/* 2-Column Interactive Textbook Header */}
                <div className="grid grid-cols-2 border-b-2 border-stone-800 bg-stone-50/70">
                  <button
                    type="button"
                    onClick={() => playConsonant(selectedConsonant, 'table-header-c')}
                    className={`py-4 px-2 text-center text-xs font-semibold text-stone-600 border-r-2 border-stone-800 hover:bg-blue-50/70 hover:text-[#1D4ED8] active:bg-blue-100/60 transition-colors inline-flex items-center justify-center gap-1.5 ${
                      pulseTarget === 'table-header-c' ? 'bg-blue-50 text-[#1D4ED8]' : ''
                    }`}
                    aria-label={`ស្ដាប់ព្យញ្ជនៈ ${selectedConsonant}`}
                  >
                    <Volume2 className="w-3.5 h-3.5 opacity-70" />
                    <span>ព្យញ្ជនៈ ({selectedConsonant})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => playVowel(selectedVowel, 'table-header-v')}
                    className={`py-3 px-2 text-center font-khmer-textbook text-3xl sm:text-4xl font-bold text-[#7E22CE] hover:bg-purple-50/80 active:bg-purple-100/70 transition-colors flex items-center justify-center gap-2 ${
                      pulseTarget === 'table-header-v'
                        ? 'bg-purple-100/80 animate-gentle-pop'
                        : ''
                    }`}
                    aria-label={`អាន${selectedVowelInfo?.name || 'ស្រៈ'}`}
                  >
                    <span>{`◌${selectedVowel}`}</span>
                  </button>
                </div>

                {chartConsonants.map((c, idx) => {
                  const isRowSelected = c.char === selectedConsonant;
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  const cPulseKey = `table-c-${c.char}`;
                  const sPulseKey = `table-s-${rowSyllable}`;

                  return (
                    <div
                      key={c.char}
                      className={`w-full grid grid-cols-2 text-center ${
                        idx < chartConsonants.length - 1 ? 'border-b-2 border-stone-800' : ''
                      } ${isRowSelected ? 'bg-amber-50/70' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => playConsonant(c.char, cPulseKey)}
                        className={`py-4 border-r-2 border-stone-800 font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:bg-blue-50/80 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          pulseTarget === cPulseKey ? 'bg-blue-100/70 animate-gentle-pop' : ''
                        }`}
                        aria-label={`អានព្យញ្ជនៈ ${c.char}`}
                      >
                        {c.char}
                      </button>
                      <button
                        type="button"
                        onClick={() => playSyllable(c.char, selectedVowel, sPulseKey)}
                        className={`py-4 font-khmer-textbook text-4xl sm:text-5xl font-bold text-stone-950 hover:bg-amber-100/70 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-500 ${
                          pulseTarget === sPulseKey ? 'bg-amber-200/70 animate-gentle-pop' : ''
                        }`}
                        aria-label={`អានព្យាង្គ ${rowSyllable}`}
                      >
                        {rowSyllable}
                      </button>
                    </div>
                  );
                })}
              </>
            ) : (
              <div className="p-3 sm:p-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {chartConsonants.map((c) => {
                  const isRowSelected = c.char === selectedConsonant;
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  const sPulseKey = `grid-s-${rowSyllable}`;
                  const cPulseKey = `grid-c-${c.char}`;
                  return (
                    <div
                      key={c.char}
                      className={`rounded-xl border overflow-hidden flex flex-col transition-all ${
                        isRowSelected
                          ? 'bg-amber-50 border-amber-400 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-amber-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => playSyllable(c.char, selectedVowel, sPulseKey)}
                        className={`min-h-[46px] px-2 py-2 font-khmer-textbook text-2xl sm:text-3xl font-bold text-stone-950 hover:bg-amber-100/60 active:scale-95 transition-all ${
                          pulseTarget === sPulseKey ? 'bg-amber-200/70 animate-gentle-pop' : ''
                        }`}
                        aria-label={`អានព្យាង្គ ${rowSyllable}`}
                      >
                        {rowSyllable}
                      </button>
                      <button
                        type="button"
                        onClick={() => playConsonant(c.char, cPulseKey)}
                        className={`min-h-[30px] py-1 border-t border-stone-100 text-xs font-bold text-[#1D4ED8] hover:bg-blue-50 active:scale-95 transition-colors ${
                          pulseTarget === cPulseKey ? 'bg-blue-100 text-blue-900' : ''
                        }`}
                        aria-label={`អានព្យញ្ជនៈ ${c.char}`}
                      >
                        {c.char}
                      </button>
                    </div>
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
              const pKey = `picker-c-${c.char}`;
              return (
                <button
                  key={c.char}
                  type="button"
                  onClick={() => playConsonant(c.char, pKey)}
                  className={`min-h-[46px] py-2 rounded-xl font-khmer-textbook text-xl sm:text-2xl font-bold border transition-all active:scale-95 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#1D4ED8] border-stone-200 hover:border-blue-300 hover:bg-blue-50/40'
                  } ${pulseTarget === pKey ? 'animate-gentle-pop' : ''}`}
                  aria-label={`អានព្យញ្ជនៈ ${c.char}`}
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
              const pKey = `picker-v-${v.char}`;
              return (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => playVowel(v.char, pKey)}
                  title={v.name}
                  className={`min-h-[46px] py-2 rounded-xl font-khmer-textbook text-xl sm:text-2xl font-bold border transition-all active:scale-95 ${
                    active
                      ? 'bg-purple-700 text-white border-purple-700 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-300 hover:bg-purple-50/40'
                  } ${pulseTarget === pKey ? 'animate-gentle-pop' : ''}`}
                  aria-label={`អាន${v.name}`}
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
