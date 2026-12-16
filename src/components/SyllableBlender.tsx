import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Mic, Pencil, Play, Plus, Volume2 } from 'lucide-react';
import { ALL_CONSONANTS, ALL_VOWELS } from '../data/khmerLessons';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  ConsonantSeries,
  CustomAudioItem,
} from '../types/reading';
import {
  getVowelSpokenText,
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playConsonantChime,
  playRevealChime,
  playVowelChime,
  speakKhmerText,
  stopSpeaking,
  toCustomAudioId,
  toVowelAudioStorageKey,
} from '../utils/audio';
import { AudioModeControl } from './AudioModeControl';

interface SyllableBlenderProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  customAudioMap: Record<string, CustomAudioItem>;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
}

type SeriesFilter = 'all' | '1' | '2';
type ChartScope = 'core' | 'all';

const DEFAULT_S1_TABLE = ['ក', 'ខ', 'ច', 'ឆ'];
const DEFAULT_S2_TABLE = ['គ', 'ឃ', 'ង', 'ជ'];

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
  const [vowelSeries, setVowelSeries] = useState<ConsonantSeries>(1);
  const [chartScope, setChartScope] = useState<ChartScope>('core');
  const [tableConsonantChars, setTableConsonantChars] = useState<string[]>(DEFAULT_S1_TABLE);
  const [pulseTarget, setPulseTarget] = useState<string | null>(null);
  const [showSampleChart, setShowSampleChart] = useState(false);
  const [editAudioMode, setEditAudioMode] = useState(false);

  const pulseTimerRef = useRef<number | null>(null);
  const seqTimersRef = useRef<number[]>([]);

  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);
  const combinedSyllable = `${selectedConsonant}${selectedVowel}`;

  const consonantSeriesMap = useMemo(
    () => new Map(ALL_CONSONANTS.map((c) => [c.char, c.series])),
    []
  );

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
    if (chartScope === 'all') {
      return seriesFilter === 'all' ? ALL_CONSONANTS : visibleConsonants;
    }
    const byChar = new Map(ALL_CONSONANTS.map((c) => [c.char, c]));
    return tableConsonantChars
      .map((ch) => byChar.get(ch))
      .filter((c): c is (typeof ALL_CONSONANTS)[number] => Boolean(c));
  }, [chartScope, seriesFilter, visibleConsonants, tableConsonantChars]);

  const selectedConsonantInfo = ALL_CONSONANTS.find((c) => c.char === selectedConsonant);
  const selectedVowelInfo = ALL_VOWELS.find((v) => v.char === selectedVowel);
  const activeVowelSpoken = getVowelSpokenText(selectedVowel, vowelSeries);

  const getCustomAudio = (
    kind: 'syllable' | 'consonant' | 'vowel',
    text: string
  ): string | undefined => customAudioMap[toCustomAudioId(kind, text)]?.audioDataUrl;

  const ensureConsonantInTable = (consonant: string) => {
    setTableConsonantChars((prev) =>
      prev.includes(consonant) ? prev : [consonant, ...prev.slice(0, 3)]
    );
  };

  const handleSelectSeriesFilter = (nextFilter: SeriesFilter) => {
    setSeriesFilter(nextFilter);
    if (nextFilter === '1') {
      setVowelSeries(1);
      if (consonantSeriesMap.get(selectedConsonant) !== 1) {
        setSelectedConsonant('ក');
      }
      setTableConsonantChars((prev) =>
        prev.some((ch) => consonantSeriesMap.get(ch) === 1) ? prev : DEFAULT_S1_TABLE
      );
    } else if (nextFilter === '2') {
      setVowelSeries(2);
      if (consonantSeriesMap.get(selectedConsonant) !== 2) {
        setSelectedConsonant('គ');
      }
      setTableConsonantChars((prev) =>
        prev.some((ch) => consonantSeriesMap.get(ch) === 2) ? prev : DEFAULT_S2_TABLE
      );
    }
  };

  const handleSwitchVowelSeries = (nextSeries: ConsonantSeries) => {
    setVowelSeries(nextSeries);
    if (consonantSeriesMap.get(selectedConsonant) !== nextSeries) {
      const nextConsonant = nextSeries === 2 ? 'គ' : 'ក';
      setSelectedConsonant(nextConsonant);
      setTableConsonantChars(nextSeries === 2 ? DEFAULT_S2_TABLE : DEFAULT_S1_TABLE);
      if (seriesFilter !== 'all') {
        setSeriesFilter(String(nextSeries) as SeriesFilter);
      }
    }
  };

  const openInspectorForConsonant = (consonant: string) => {
    onOpenAudioInspector({
      scope: 'consonant',
      focusKey: `consonant:${toCustomAudioId('consonant', consonant)}`,
    });
  };

  const openInspectorForVowel = (vowel: string, series: ConsonantSeries) => {
    const key = toVowelAudioStorageKey(vowel, series);
    const id = toCustomAudioId('vowel', key);
    onOpenAudioInspector({
      scope: series === 2 ? 'vowel-2' : 'vowel-1',
      focusKey: `${series === 2 ? 'vowel-2' : 'vowel-1'}:${id}`,
    });
  };

  const openInspectorForSyllable = (syllable: string, vowelChar: string) => {
    const id = toCustomAudioId('syllable', syllable);
    onOpenAudioInspector({
      scope: 'syllable',
      syllableVowelFilter: vowelChar,
      focusKey: `syllable:${id}`,
    });
  };

  const playConsonant = (consonant: string, pulseKey: string, cancelSequence = true) => {
    if (cancelSequence) {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
      seqTimersRef.current = [];
    }
    const nextSeries = consonantSeriesMap.get(consonant) ?? 1;
    setSelectedConsonant(consonant);
    setVowelSeries(nextSeries);
    ensureConsonantInTable(consonant);
    triggerPulse(pulseKey);

    if (editAudioMode && cancelSequence) {
      openInspectorForConsonant(consonant);
      return;
    }

    const idx = Math.max(0, ALL_CONSONANTS.findIndex((c) => c.char === consonant));
    const customAudio = getCustomAudio('consonant', consonant);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playConsonantChime(idx, true, voiceEnabled);
    }
    speakKhmerText(consonant, voiceEnabled, 0.85, customAudio, 'consonant');
  };

  const playVowel = (
    vowel: string,
    pulseKey: string,
    cancelSequence = true,
    seriesOverride?: ConsonantSeries
  ) => {
    if (cancelSequence) {
      seqTimersRef.current.forEach((t) => window.clearTimeout(t));
      seqTimersRef.current = [];
    }
    const effectiveSeries = seriesOverride ?? vowelSeries;
    setSelectedVowel(vowel);
    triggerPulse(pulseKey);

    if (editAudioMode && cancelSequence) {
      openInspectorForVowel(vowel, effectiveSeries);
      return;
    }

    const idx = Math.max(0, ALL_VOWELS.findIndex((v) => v.char === vowel));
    const storageKey = toVowelAudioStorageKey(vowel, effectiveSeries);
    const customAudio = getCustomAudio('vowel', storageKey);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playVowelChime(idx, true, voiceEnabled);
    }
    speakKhmerText(vowel, voiceEnabled, 0.85, customAudio, 'vowel', effectiveSeries);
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
    const nextSeries = consonantSeriesMap.get(consonant) ?? 1;
    const syllable = `${consonant}${vowel}`;
    setSelectedConsonant(consonant);
    setSelectedVowel(vowel);
    setVowelSeries(nextSeries);
    ensureConsonantInTable(consonant);
    triggerPulse(pulseKey, 360);

    if (editAudioMode && cancelSequence) {
      openInspectorForSyllable(syllable, vowel);
      return;
    }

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
    const seriesNow = consonantSeriesMap.get(cNow) ?? vowelSeries;

    playConsonant(cNow, 'eq-consonant', false);

    const t1 = window.setTimeout(() => {
      playVowel(vNow, 'eq-vowel', false, seriesNow);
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
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={editAudioMode}
                onClick={() => setEditAudioMode((prev) => !prev)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  editAudioMode
                    ? 'bg-pink-600 border-pink-600 text-white shadow-xs'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editAudioMode ? 'កំពុងកែសំឡេង (ចុចតួ)' : 'ចុចតួដើម្បីកែសំឡេង'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenAudioInspector({
                    scope: 'syllable',
                    syllableVowelFilter: selectedVowel,
                  })
                }
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5 text-pink-600" />
                <span>ពិនិត្យសំឡេងទាំងអស់</span>
              </button>
            </div>
          </div>
          <AudioModeControl
            compact
            audioMode={audioMode}
            onChangeAudioMode={onChangeAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={onToggleBgMusic}
          />
          {editAudioMode && (
            <div className="px-3 py-2 rounded-xl bg-pink-50 border border-pink-200 text-xs font-semibold text-pink-900">
              របៀបកែសំឡេង៖ ចុចលើ ព្យញ្ជនៈ (ក, ខ, គ...), ស្រៈ (◌ា, ◌ី...) ឬព្យាង្គផ្គុំ (កី, គី...) ណាមួយ ដើម្បីស្ដាប់ ថត ឬកែសំឡេងផ្ទាល់!
            </div>
          )}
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
              className={`min-w-[82px] sm:min-w-[96px] h-20 sm:h-24 px-2 rounded-2xl bg-white border-2 border-purple-200 flex flex-col items-center justify-center hover:border-purple-400 transition-transform active:scale-95 ${
                pulseTarget === 'eq-vowel' ? 'animate-gentle-pop bg-purple-50 border-purple-500' : ''
              }`}
              title={`${selectedVowelInfo?.name || 'ស្រៈ'} (${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'}: ${activeVowelSpoken})`}
              aria-label={`អានស្រៈនិស្ស័យ ${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ${activeVowelSpoken}`}
            >
              <span className="font-khmer-textbook text-3xl sm:text-4xl font-bold text-[#7E22CE] leading-none">
                {`◌${selectedVowel}`}
              </span>
              <span className="mt-1 text-[11px] font-bold text-purple-700 leading-none">
                {activeVowelSpoken}
              </span>
            </button>

            <span className="text-2xl font-bold text-stone-400 select-none">=</span>

            {/* Single contiguous text node so Khmer Unicode shapes cleanly (e.g. កា, គា, កិ, គិ) without dotted circle */}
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
              ស្រៈនិស្ស័យ{vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ({activeVowelSpoken})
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenAudioInspector({
                    scope: 'syllable',
                    syllableVowelFilter: selectedVowel,
                  })
                }
                className="min-h-[34px] px-2.5 py-1 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5 text-pink-600" />
                <span>កែសំឡេងតារាងនេះ</span>
              </button>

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
                  {seriesFilter === '1'
                    ? 'ពួក អ (១៥)'
                    : seriesFilter === '2'
                    ? 'ពួក អ៊ (១៨)'
                    : 'ទាំង ៣៣ តួ'}
                </button>
              </div>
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
                    className={`py-2.5 px-2 text-center text-[#7E22CE] hover:bg-purple-50/80 active:bg-purple-100/70 transition-colors flex flex-col items-center justify-center ${
                      pulseTarget === 'table-header-v'
                        ? 'bg-purple-100/80 animate-gentle-pop'
                        : ''
                    }`}
                    aria-label={`អានស្រៈនិស្ស័យ ${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ${activeVowelSpoken}`}
                  >
                    <span className="font-khmer-textbook text-3xl sm:text-4xl font-bold leading-none">
                      {`◌${selectedVowel}`}
                    </span>
                    <span className="text-[11px] font-semibold text-purple-700 mt-1">
                      {vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} · {activeVowelSpoken}
                    </span>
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

      {/* Right Consonant & Vowel Selection Deck (33 Consonants + 23 Vowels by Series) */}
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
                onClick={() => handleSelectSeriesFilter('all')}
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
                onClick={() => handleSelectSeriesFilter('1')}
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
                onClick={() => handleSelectSeriesFilter('2')}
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

        {/* All 23 Dependent Vowels Picker with Series 1 (ពួក អ) vs Series 2 (ពួក អ៊) Switch */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                ស្រៈនិស្ស័យ ({ALL_VOWELS.length})
              </h2>
              <p className="text-[11px] text-stone-500 mt-0.5">
                {vowelSeries === 2
                  ? 'កំពុងប្រើសំឡេង ស្រៈនិស្ស័យពួក អ៊ (អ៊ា, អ៊ិ...)'
                  : 'កំពុងប្រើសំឡេង ស្រៈនិស្ស័យពួក អ (អា, អិ...)'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => handleSwitchVowelSeries(1)}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                    vowelSeries === 1
                      ? 'bg-white text-[#1D4ED8] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  ពួក អ
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchVowelSeries(2)}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                    vowelSeries === 2
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  ពួក អ៊
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenAudioInspector(vowelSeries === 2 ? 'vowel-2' : 'vowel-1')
                }
                title="កែសម្រួលសំឡេងស្រៈនិស្ស័យ"
                aria-label="កែសម្រួលសំឡេងស្រៈនិស្ស័យ"
                className="min-w-[34px] min-h-[34px] rounded-lg border border-stone-200 bg-white text-pink-600 hover:border-pink-400 inline-flex items-center justify-center"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-5 gap-2">
            {ALL_VOWELS.map((v) => {
              const active = v.char === selectedVowel;
              const pKey = `picker-v-${v.char}`;
              const spokenGuide =
                vowelSeries === 2 ? v.series2Spoken : v.series1Spoken;
              return (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => playVowel(v.char, pKey, true, vowelSeries)}
                  title={`${v.name} · ${spokenGuide}`}
                  className={`min-h-[54px] py-1.5 px-1 rounded-xl border transition-all active:scale-95 flex flex-col items-center justify-center ${
                    active
                      ? vowelSeries === 2
                        ? 'bg-purple-700 text-white border-purple-700 shadow-sm scale-[1.03]'
                        : 'bg-indigo-700 text-white border-indigo-700 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-300 hover:bg-purple-50/40'
                  } ${pulseTarget === pKey ? 'animate-gentle-pop' : ''}`}
                  aria-label={`អានស្រៈនិស្ស័យ ${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ${spokenGuide}`}
                >
                  <span className="font-khmer-textbook text-xl sm:text-2xl font-bold leading-none">
                    {v.displaySample}
                  </span>
                  <span
                    className={`mt-1 text-[10px] font-semibold leading-none ${
                      active ? 'text-purple-100' : 'text-stone-500'
                    }`}
                  >
                    {spokenGuide}
                  </span>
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
