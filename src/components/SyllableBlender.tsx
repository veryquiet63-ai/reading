import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Mic,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { ALL_CONSONANTS, ALL_VOWELS } from '../data/khmerLessons';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  ConsonantSeries,
  CustomAudioItem,
  PointerConfig,
  TapBlendMode,
  VocabItem,
} from '../types/reading';
import {
  AudioQueueItem,
  getVowelSpokenText,
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playAudioTokenQueue,
  playConsonantChime,
  playRevealChime,
  playVowelChime,
  speakKhmerSmart,
  stopSpeaking,
  toCustomAudioId,
  toVowelAudioStorageKey,
} from '../utils/audio';
import { AudioModeControl } from './AudioModeControl';
import { PointerControlBar } from './PointerControlBar';
import { PointerMarker } from './PointerMarker';

interface SyllableBlenderProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  vocabList?: VocabItem[];
  customAudioMap: Record<string, CustomAudioItem>;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
  pointerConfig: PointerConfig;
  onTogglePointerEnabled: () => void;
  onOpenPointerCustomizer: () => void;
  onChangePointerSize?: (sizePx: number) => void;
  tableConsonantChars?: string[];
  onChangeTableConsonantChars?: React.Dispatch<React.SetStateAction<string[]>>;
  tapBlendMode?: TapBlendMode;
  onChangeTapBlendMode?: (mode: TapBlendMode) => void;
}

type SeriesFilter = 'all' | '1' | '2';
type ChartScope = 'core' | 'all';

const DEFAULT_S1_TABLE = ['ក', 'ខ', 'ច', 'ឆ'];
const TABLE_4_STORAGE_KEY = 'khmer_blender_table_4_chars';
const TAP_MODE_STORAGE_KEY = 'khmer_blender_tap_mode_v1';

const QUICK_FOUR_PRESETS: { label: string; chars: string[] }[] = [
  { label: 'គំរូដើម (ក ខ ច ឆ)', chars: ['ក', 'ខ', 'ច', 'ឆ'] },
  { label: 'ក វគ្គ (ក ខ គ ឃ)', chars: ['ក', 'ខ', 'គ', 'ឃ'] },
  { label: 'ច វគ្គ (ង ច ឆ ជ)', chars: ['ង', 'ច', 'ឆ', 'ជ'] },
  { label: 'ត វគ្គ (ត ថ ទ ធ)', chars: ['ត', 'ថ', 'ទ', 'ធ'] },
  { label: 'ប វគ្គ (ប ផ ព ភ)', chars: ['ប', 'ផ', 'ព', 'ភ'] },
  { label: 'រ វគ្គ (ម យ រ ល)', chars: ['ម', 'យ', 'រ', 'ល'] },
];

function loadSavedTableFourChars(): string[] {
  const validSet = new Set(ALL_CONSONANTS.map((c) => c.char));
  try {
    const raw = localStorage.getItem(TABLE_4_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed.filter(
          (ch): ch is string => typeof ch === 'string' && validSet.has(ch)
        );
        if (clean.length === 4) {
          return clean;
        }
      }
    }
  } catch {
    // Ignore storage read error
  }
  return DEFAULT_S1_TABLE;
}

function loadSavedTapBlendMode(): TapBlendMode {
  try {
    const raw = localStorage.getItem(TAP_MODE_STORAGE_KEY);
    if (raw === 'manual' || raw === 'auto-from-c' || raw === 'auto-on-v') {
      return raw;
    }
  } catch {
    // Ignore storage read error
  }
  return 'manual';
}

export const SyllableBlender: React.FC<SyllableBlenderProps> = ({
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  vocabList = [],
  customAudioMap,
  onOpenAudioInspector,
  pointerConfig,
  onTogglePointerEnabled,
  onOpenPointerCustomizer,
  onChangePointerSize,
  tableConsonantChars: controlledTableChars,
  onChangeTableConsonantChars,
  tapBlendMode: controlledTapBlendMode,
  onChangeTapBlendMode,
}) => {
  const [selectedConsonant, setSelectedConsonant] = useState('ក');
  const [selectedVowel, setSelectedVowel] = useState('ា');
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('all');
  const [vowelSeries, setVowelSeries] = useState<ConsonantSeries>(1);
  const [chartScope, setChartScope] = useState<ChartScope>('core');
  const [localTapBlendMode, setLocalTapBlendMode] =
    useState<TapBlendMode>(loadSavedTapBlendMode);
  const [localTableConsonantChars, setLocalTableConsonantChars] = useState<string[]>(
    loadSavedTableFourChars
  );
  const tapBlendMode = controlledTapBlendMode ?? localTapBlendMode;
  const setTapBlendMode = onChangeTapBlendMode ?? setLocalTapBlendMode;
  const tableConsonantChars = controlledTableChars ?? localTableConsonantChars;
  const setTableConsonantChars = onChangeTableConsonantChars ?? setLocalTableConsonantChars;
  const [isEditingTable4, setIsEditingTable4] = useState(false);
  const [isPickingTableVowel, setIsPickingTableVowel] = useState(false);
  const [activeTableSlot, setActiveTableSlot] = useState(0);
  const [pointerTarget, setPointerTarget] = useState<string | null>('table-c-ក');
  const [pulseTarget, setPulseTarget] = useState<string | null>(null);
  const [showSampleChart, setShowSampleChart] = useState(false);
  const [editAudioMode, setEditAudioMode] = useState(false);

  const pulseTimerRef = useRef<number | null>(null);
  const seqRunIdRef = useRef(0);
  const nextPickerInsertSlotRef = useRef<number>(0);
  const lastConsonantTapRef = useRef<{
    char: string;
    source: 'table' | 'grid' | 'eq' | 'picker';
  } | null>(null);

  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);
  const combinedSyllable = `${selectedConsonant}${selectedVowel}`;

  const consonantSeriesMap = useMemo(
    () => new Map(ALL_CONSONANTS.map((c) => [c.char, c.series])),
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(TABLE_4_STORAGE_KEY, JSON.stringify(tableConsonantChars));
    } catch {
      // Ignore storage write error
    }
  }, [tableConsonantChars]);

  useEffect(() => {
    try {
      localStorage.setItem(TAP_MODE_STORAGE_KEY, tapBlendMode);
    } catch {
      // Ignore storage write error
    }
  }, [tapBlendMode]);

  const clearTimers = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    seqRunIdRef.current += 1;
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

  const handleAssignTableSlot = (consonant: string) => {
    setTableConsonantChars((prev) => {
      const next = [...prev];
      const existingIdx = next.indexOf(consonant);
      if (existingIdx !== -1 && existingIdx !== activeTableSlot) {
        // Swap positions so all 4 stay distinct and ordered cleanly
        const prevAtSlot = next[activeTableSlot];
        next[activeTableSlot] = consonant;
        next[existingIdx] = prevAtSlot;
      } else {
        next[activeTableSlot] = consonant;
      }
      return next;
    });
    setActiveTableSlot((prev) => (prev + 1) % 4);
    const idx = Math.max(0, ALL_CONSONANTS.findIndex((c) => c.char === consonant));
    speakKhmerSmart({
      text: consonant,
      kind: 'consonant',
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabList,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playConsonantChime(idx, true, voiceEnabled);
        }
      },
    });
  };

  const handleStepTableFour = (direction: -1 | 1) => {
    const pool = ALL_CONSONANTS.map((c) => c.char);
    const firstIdx = Math.max(0, pool.indexOf(tableConsonantChars[0]));
    const nextStart = (firstIdx + direction * 4 + pool.length) % pool.length;
    const nextFour: string[] = [];
    for (let i = 0; i < 4; i++) {
      nextFour.push(pool[(nextStart + i) % pool.length]);
    }
    setTableConsonantChars(nextFour);
    setSelectedConsonant(nextFour[0]);
    setVowelSeries(consonantSeriesMap.get(nextFour[0]) ?? 1);
    setPointerTarget(`table-c-${nextFour[0]}`);
  };

  const handleStepTableVowel = (direction: -1 | 1) => {
    const currentIdx = Math.max(
      0,
      ALL_VOWELS.findIndex((v) => v.char === selectedVowel)
    );
    const nextIdx = (currentIdx + direction + ALL_VOWELS.length) % ALL_VOWELS.length;
    const nextVowel = ALL_VOWELS[nextIdx];
    lastConsonantTapRef.current = null;
    playVowel(nextVowel.char, 'table-header-v', false, vowelSeries);
  };

  const handlePickTableVowel = (vowelChar: string) => {
    lastConsonantTapRef.current = null;
    playVowel(vowelChar, 'table-header-v', false, vowelSeries);
  };

  const handleSelectSeriesFilter = (nextFilter: SeriesFilter) => {
    setSeriesFilter(nextFilter);
    if (nextFilter === '1') {
      setVowelSeries(1);
      if (consonantSeriesMap.get(selectedConsonant) !== 1) {
        setSelectedConsonant('ក');
      }
    } else if (nextFilter === '2') {
      setVowelSeries(2);
      if (consonantSeriesMap.get(selectedConsonant) !== 2) {
        setSelectedConsonant('គ');
      }
    }
  };

  const handleSwitchVowelSeries = (nextSeries: ConsonantSeries) => {
    setVowelSeries(nextSeries);
    if (consonantSeriesMap.get(selectedConsonant) !== nextSeries) {
      const nextConsonant = nextSeries === 2 ? 'គ' : 'ក';
      setSelectedConsonant(nextConsonant);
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

  const handleChangeTapBlendMode = (nextMode: TapBlendMode) => {
    clearTimers();
    stopSpeaking();
    lastConsonantTapRef.current = null;
    setTapBlendMode(nextMode);
  };

  const playConsonant = (consonant: string, pulseKey: string, cancelSequence = true) => {
    const source: 'table' | 'grid' | 'eq' | 'picker' = pulseKey.startsWith('table-')
      ? 'table'
      : pulseKey.startsWith('grid-')
      ? 'grid'
      : pulseKey.startsWith('eq-')
      ? 'eq'
      : 'picker';

    let effectiveTableChars = tableConsonantChars;

    if (cancelSequence) {
      seqRunIdRef.current += 1;
      lastConsonantTapRef.current =
        !editAudioMode && tapBlendMode === 'auto-on-v'
          ? { char: consonant, source }
          : null;

      // When picking a consonant in the 33-consonant selector, also place it into the 4-letter table
      if (source === 'picker' && !editAudioMode && !tableConsonantChars.includes(consonant)) {
        const targetSlot = nextPickerInsertSlotRef.current % 4;
        const nextFour = [...tableConsonantChars];
        nextFour[targetSlot] = consonant;
        effectiveTableChars = nextFour;
        setTableConsonantChars(nextFour);
        nextPickerInsertSlotRef.current = (targetSlot + 1) % 4;
        setActiveTableSlot((targetSlot + 1) % 4);
      }
    } else {
      lastConsonantTapRef.current = null;
    }

    const nextSeries = consonantSeriesMap.get(consonant) ?? 1;
    setSelectedConsonant(consonant);
    setVowelSeries(nextSeries);
    setPointerTarget(pulseKey);
    triggerPulse(pulseKey);

    if (editAudioMode && cancelSequence) {
      openInspectorForConsonant(consonant);
      return;
    }

    const idx = Math.max(0, ALL_CONSONANTS.findIndex((c) => c.char === consonant));

    if (cancelSequence && tapBlendMode === 'auto-from-c') {
      const vNow = selectedVowel;
      const sylNow = `${consonant}${vNow}`;
      const vIdx = Math.max(0, ALL_VOWELS.findIndex((v) => v.char === vNow));

      let vowelTargetKey = 'eq-vowel';
      let syllableTargetKey = 'eq-result';
      if (source === 'table') {
        vowelTargetKey = 'table-header-v';
        syllableTargetKey = effectiveTableChars.includes(consonant)
          ? `table-s-${sylNow}`
          : 'eq-result';
      } else if (source === 'grid') {
        vowelTargetKey = 'eq-vowel';
        syllableTargetKey = `grid-s-${sylNow}`;
      } else if (source === 'picker') {
        vowelTargetKey = chartScope === 'core' ? 'table-header-v' : 'eq-vowel';
        syllableTargetKey =
          chartScope === 'core' && effectiveTableChars.includes(consonant)
            ? `table-s-${sylNow}`
            : chartScope === 'all'
            ? `grid-s-${sylNow}`
            : 'eq-result';
      }

      const items: AudioQueueItem[] = [
        {
          text: consonant,
          kind: 'consonant',
          rate: 0.85,
          fallbackWaitMs: 560,
          onActivate: () => {
            setSelectedConsonant(consonant);
            setVowelSeries(nextSeries);
            setPointerTarget(pulseKey);
            triggerPulse(pulseKey);
          },
          onChime: (hasRecorded) => {
            if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
              playConsonantChime(idx, true, voiceEnabled);
            }
          },
        },
        {
          text: vNow,
          kind: 'vowel',
          vowelSeries: nextSeries,
          rate: 0.85,
          fallbackWaitMs: 650,
          onActivate: () => {
            setSelectedVowel(vNow);
            setPointerTarget(vowelTargetKey);
            triggerPulse(vowelTargetKey);
          },
          onChime: (hasRecorded) => {
            if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
              playVowelChime(vIdx, true, voiceEnabled);
            }
          },
        },
        {
          text: sylNow,
          kind: 'syllable',
          rate: 0.85,
          fallbackWaitMs: 650,
          onActivate: () => {
            setPointerTarget(syllableTargetKey);
            triggerPulse(syllableTargetKey, 360);
          },
          onChime: (hasRecorded) => {
            if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
              playRevealChime(true, voiceEnabled);
            }
          },
        },
      ];

      void playAudioTokenQueue(items, {
        voiceEnabled,
        customAudioMap,
        vocabItems: vocabList,
        defaultRate: 0.85,
        defaultFallbackWaitMs: 620,
        gapMs: 140,
      });
      return;
    }

    speakKhmerSmart({
      text: consonant,
      kind: 'consonant',
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabList,
      fallbackWaitMs: 560,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playConsonantChime(idx, true, voiceEnabled);
        }
      },
    });
  };

  const playSyllable = (
    consonant: string,
    vowel: string,
    pulseKey: string,
    cancelSequence = true
  ) => {
    if (cancelSequence) {
      seqRunIdRef.current += 1;
      lastConsonantTapRef.current = null;
    }
    const nextSeries = consonantSeriesMap.get(consonant) ?? 1;
    const syllable = `${consonant}${vowel}`;
    setSelectedConsonant(consonant);
    setSelectedVowel(vowel);
    setVowelSeries(nextSeries);
    setPointerTarget(pulseKey);
    triggerPulse(pulseKey, 360);

    if (editAudioMode && cancelSequence) {
      openInspectorForSyllable(syllable, vowel);
      return;
    }

    speakKhmerSmart({
      text: syllable,
      kind: 'syllable',
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabList,
      fallbackWaitMs: 620,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playRevealChime(true, voiceEnabled);
        }
      },
    });
  };

  const playVowel = (
    vowel: string,
    pulseKey: string,
    cancelSequence = true,
    seriesOverride?: ConsonantSeries
  ) => {
    let pendingConsonant: {
      char: string;
      source: 'table' | 'grid' | 'eq' | 'picker';
    } | null = null;

    if (cancelSequence) {
      seqRunIdRef.current += 1;
      pendingConsonant =
        !editAudioMode && tapBlendMode === 'auto-on-v'
          ? lastConsonantTapRef.current
          : null;
      lastConsonantTapRef.current = null;
    }

    const effectiveSeries = seriesOverride ?? vowelSeries;
    setSelectedVowel(vowel);
    setPointerTarget(pulseKey);
    triggerPulse(pulseKey);

    if (editAudioMode && cancelSequence) {
      openInspectorForVowel(vowel, effectiveSeries);
      return;
    }

    const runId = seqRunIdRef.current;
    const idx = Math.max(0, ALL_VOWELS.findIndex((v) => v.char === vowel));

    // Prepare jump key only when user selected 2-tap consonant -> vowel jump mode
    let jumpInfo: { targetChar: string; jumpKey: string } | null = null;
    if (pendingConsonant) {
      const targetChar = pendingConsonant.char;
      const targetSyl = `${targetChar}${vowel}`;
      let jumpKey = 'eq-result';
      if (
        (pendingConsonant.source === 'table' || pulseKey.startsWith('table-')) &&
        chartScope === 'core' &&
        tableConsonantChars.includes(targetChar)
      ) {
        jumpKey = `table-s-${targetSyl}`;
      } else if (pendingConsonant.source === 'grid' || chartScope === 'all') {
        jumpKey = `grid-s-${targetSyl}`;
      }
      jumpInfo = { targetChar, jumpKey };
    }

    speakKhmerSmart({
      text: vowel,
      kind: 'vowel',
      vowelSeries: effectiveSeries,
      voiceEnabled,
      rate: 0.85,
      customAudioMap,
      vocabItems: vocabList,
      fallbackWaitMs: 650,
      onChime: (hasRecorded) => {
        if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
          playVowelChime(idx, true, voiceEnabled);
        }
      },
      onDone: jumpInfo
        ? () => {
            if (seqRunIdRef.current !== runId) return;
            window.setTimeout(() => {
              if (seqRunIdRef.current !== runId) return;
              playSyllable(jumpInfo.targetChar, vowel, jumpInfo.jumpKey, false);
            }, 140);
          }
        : undefined,
    });
  };

  const handlePlayBlendSequence = () => {
    clearTimers();
    stopSpeaking();

    const cNow = selectedConsonant;
    const vNow = selectedVowel;
    const seriesNow = consonantSeriesMap.get(cNow) ?? vowelSeries;
    const cIdx = Math.max(0, ALL_CONSONANTS.findIndex((c) => c.char === cNow));
    const vIdx = Math.max(0, ALL_VOWELS.findIndex((v) => v.char === vNow));

    const items: AudioQueueItem[] = [
      {
        text: cNow,
        kind: 'consonant',
        rate: 0.85,
        fallbackWaitMs: 620,
        onActivate: () => {
          setSelectedConsonant(cNow);
          setVowelSeries(seriesNow);
          setPointerTarget('eq-consonant');
          triggerPulse('eq-consonant');
        },
        onChime: (hasRecorded) => {
          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playConsonantChime(cIdx, true, voiceEnabled);
          }
        },
      },
      {
        text: vNow,
        kind: 'vowel',
        vowelSeries: seriesNow,
        rate: 0.85,
        fallbackWaitMs: 660,
        onActivate: () => {
          setSelectedVowel(vNow);
          setPointerTarget('eq-vowel');
          triggerPulse('eq-vowel');
        },
        onChime: (hasRecorded) => {
          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playVowelChime(vIdx, true, voiceEnabled);
          }
        },
      },
      {
        text: `${cNow}${vNow}`,
        kind: 'syllable',
        rate: 0.85,
        fallbackWaitMs: 650,
        onActivate: () => {
          setPointerTarget('eq-result');
          triggerPulse('eq-result', 360);
        },
        onChime: (hasRecorded) => {
          if (chimeEnabled && (!voiceEnabled || !hasRecorded)) {
            playRevealChime(true, voiceEnabled);
          }
        },
      },
    ];

    playAudioTokenQueue(items, {
      voiceEnabled,
      customAudioMap,
      vocabItems: vocabList,
      defaultRate: 0.85,
      defaultFallbackWaitMs: 640,
      gapMs: 140,
    });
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
          <PointerControlBar
            compact
            pointerConfig={pointerConfig}
            onToggleEnabled={onTogglePointerEnabled}
            onOpenCustomizer={onOpenPointerCustomizer}
            onChangeSizePx={onChangePointerSize}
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
              className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border-2 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:border-blue-400 transition-transform active:scale-95 ${
                pointerTarget === 'eq-consonant'
                  ? 'border-blue-500 ring-2 ring-blue-300 bg-blue-50/60'
                  : 'border-blue-200'
              } ${pulseTarget === 'eq-consonant' ? 'animate-gentle-pop' : ''}`}
              title={`ព្យញ្ជនៈ ${selectedConsonant}`}
              aria-label={`អានព្យញ្ជនៈ ${selectedConsonant}`}
            >
              {selectedConsonant}
              {pointerTarget === 'eq-consonant' && (
                <PointerMarker
                  config={pointerConfig}
                  className="absolute -bottom-3 -right-2"
                />
              )}
            </button>

            <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-stone-400 shrink-0" />

            <button
              type="button"
              onClick={() => playVowel(selectedVowel, 'eq-vowel')}
              className={`relative min-w-[82px] sm:min-w-[96px] h-20 sm:h-24 px-2 rounded-2xl bg-white border-2 flex flex-col items-center justify-center hover:border-purple-400 transition-transform active:scale-95 ${
                pointerTarget === 'eq-vowel'
                  ? 'border-purple-500 ring-2 ring-purple-300 bg-purple-50/60'
                  : 'border-purple-200'
              } ${pulseTarget === 'eq-vowel' ? 'animate-gentle-pop' : ''}`}
              title={`${selectedVowelInfo?.name || 'ស្រៈ'} (${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'}: ${activeVowelSpoken})`}
              aria-label={`អានស្រៈនិស្ស័យ ${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ${activeVowelSpoken}`}
            >
              <span className="font-khmer-textbook text-3xl sm:text-4xl font-bold text-[#7E22CE] leading-none">
                {`◌${selectedVowel}`}
              </span>
              <span className="mt-1 text-[11px] font-bold text-purple-700 leading-none">
                {activeVowelSpoken}
              </span>
              {pointerTarget === 'eq-vowel' && (
                <PointerMarker
                  config={pointerConfig}
                  className="absolute -bottom-3 -right-2"
                />
              )}
            </button>

            <span className="text-2xl font-bold text-stone-400 select-none">=</span>

            {/* Single contiguous text node so Khmer Unicode shapes cleanly (e.g. កា, គា, កិ, គិ) without dotted circle */}
            <button
              type="button"
              onClick={() =>
                playSyllable(selectedConsonant, selectedVowel, 'eq-result')
              }
              className={`relative min-w-[116px] h-24 sm:h-28 px-6 rounded-2xl bg-white border-2 shadow-sm flex items-center justify-center font-khmer-textbook text-5xl sm:text-6xl font-bold text-stone-950 transition-transform hover:scale-105 active:scale-95 ${
                pointerTarget === 'eq-result'
                  ? 'border-amber-500 ring-2 ring-amber-300 bg-amber-50/70'
                  : 'border-amber-300'
              } ${pulseTarget === 'eq-result' ? 'animate-gentle-pop' : ''}`}
              aria-label={`ព្យាង្គផ្គុំ ${combinedSyllable}`}
            >
              {combinedSyllable}
              {pointerTarget === 'eq-result' && (
                <PointerMarker
                  config={pointerConfig}
                  className="absolute -bottom-3 -right-2"
                />
              )}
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

        {/* Reference Table matching Textbook Style (Every cell independently clickable with pointing hand) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
                  ម្ដង ៤ តួ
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

          {/* Interactive Tap & Pointer Auto-Jump Mode Selector */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/90 p-2.5 sm:p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-800">
                របៀបចុចអាន &amp; ចង្អុល៖
              </span>
              <span className="text-[11px] font-medium text-stone-500">
                {tapBlendMode === 'manual'
                  ? 'ចុចតួណា ចង្អុល និងអានតួនោះ'
                  : tapBlendMode === 'auto-from-c'
                  ? 'ចុចព្យញ្ជនៈ លោតទៅស្រៈ និងព្យាង្គផ្គុំស្វ័យប្រវត្តិ'
                  : 'ចុចព្យញ្ជនៈ រួចចុចស្រៈ លោតទៅព្យាង្គផ្គុំ'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                aria-pressed={tapBlendMode === 'manual'}
                onClick={() => handleChangeTapBlendMode('manual')}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors text-center ${
                  tapBlendMode === 'manual'
                    ? 'bg-stone-900 border-stone-900 text-white shadow-xs'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-stone-400'
                }`}
              >
                {`ចុច ${selectedConsonant} · ចុច ◌${selectedVowel} · ចុច ${combinedSyllable}`}
              </button>
              <button
                type="button"
                aria-pressed={tapBlendMode === 'auto-from-c'}
                onClick={() => handleChangeTapBlendMode('auto-from-c')}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors text-center ${
                  tapBlendMode === 'auto-from-c'
                    ? 'bg-pink-600 border-pink-600 text-white shadow-xs'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
                }`}
              >
                {`ចុច ${selectedConsonant} លោត ◌${selectedVowel} → ${combinedSyllable} ស្វ័យប្រវត្តិ`}
              </button>
              <button
                type="button"
                aria-pressed={tapBlendMode === 'auto-on-v'}
                onClick={() => handleChangeTapBlendMode('auto-on-v')}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors text-center ${
                  tapBlendMode === 'auto-on-v'
                    ? 'bg-amber-500 border-amber-500 text-stone-950 shadow-xs'
                    : 'bg-white border-stone-200 text-stone-700 hover:border-amber-400'
                }`}
              >
                {`ចុច ${selectedConsonant} + ◌${selectedVowel} → លោត ${combinedSyllable}`}
              </button>
            </div>
          </div>

          {/* 4-Consonant Quick Stepper & Customizer Bar */}
          {chartScope === 'core' && (
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-stone-700">អក្សរ ៤ តួ៖</span>
                  {tableConsonantChars.map((ch, slotIdx) => (
                    <button
                      key={`${ch}-${slotIdx}`}
                      type="button"
                      onClick={() => {
                        setIsEditingTable4(true);
                        setActiveTableSlot(slotIdx);
                      }}
                      className={`min-w-[36px] min-h-[36px] px-2 rounded-lg border font-khmer-textbook text-base font-bold transition-colors ${
                        isEditingTable4 && activeTableSlot === slotIdx
                          ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                          : 'bg-white text-[#1D4ED8] border-stone-200 hover:border-pink-400'
                      }`}
                      title={`ប្ដូរអក្សរទី ${slotIdx + 1}`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleStepTableFour(-1)}
                    className="min-h-[34px] px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-stone-400 inline-flex items-center gap-0.5 whitespace-nowrap"
                    title="៤ តួមុន"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>៤ តួមុន</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepTableFour(1)}
                    className="min-h-[34px] px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-stone-400 inline-flex items-center gap-0.5 whitespace-nowrap"
                    title="៤ តួបន្ទាប់"
                  >
                    <span>៤ តួបន្ទាប់</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-expanded={isEditingTable4}
                    onClick={() => {
                      setIsEditingTable4((prev) => {
                        const next = !prev;
                        if (next) setIsPickingTableVowel(false);
                        return next;
                      });
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      isEditingTable4
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-pink-700 border-pink-200 hover:border-pink-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isEditingTable4 ? 'រួចរាល់' : 'កំណត់តាមចិត្ត'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Vowel Selector inside the 4-letter Table Box */}
              <div className="pt-2.5 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-stone-700">ស្រៈ៖</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPickingTableVowel((prev) => {
                        const next = !prev;
                        if (next) setIsEditingTable4(false);
                        return next;
                      });
                    }}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                      isPickingTableVowel
                        ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                        : 'bg-white text-[#7E22CE] border-purple-200 hover:border-purple-400'
                    }`}
                    title="ចុចដើម្បីជ្រើសស្រៈផ្សេងទៀត"
                  >
                    <span className="font-khmer-textbook text-lg font-bold leading-none">
                      {`◌${selectedVowel}`}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isPickingTableVowel ? 'text-purple-100' : 'text-purple-700'
                      }`}
                    >
                      ({activeVowelSpoken})
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleStepTableVowel(-1)}
                    className="min-h-[34px] px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-purple-400 hover:text-purple-700 inline-flex items-center gap-0.5 whitespace-nowrap"
                    title="ស្រៈមុន"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>ស្រៈមុន</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepTableVowel(1)}
                    className="min-h-[34px] px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:border-purple-400 hover:text-purple-700 inline-flex items-center gap-0.5 whitespace-nowrap"
                    title="ស្រៈបន្ទាប់"
                  >
                    <span>ស្រៈបន្ទាប់</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-expanded={isPickingTableVowel}
                    onClick={() => {
                      setIsPickingTableVowel((prev) => {
                        const next = !prev;
                        if (next) setIsEditingTable4(false);
                        return next;
                      });
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      isPickingTableVowel
                        ? 'bg-purple-700 text-white border-purple-700'
                        : 'bg-white text-purple-700 border-purple-200 hover:border-purple-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isPickingTableVowel ? 'រួចរាល់' : 'ជ្រើសស្រៈ'}</span>
                  </button>
                </div>
              </div>

              {isPickingTableVowel && (
                <div className="pt-2.5 border-t border-stone-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-stone-600">
                      ជ្រើសរើសស្រៈនិស្ស័យ ({ALL_VOWELS.length}) សម្រាប់តារាងនេះ៖
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPickingTableVowel(false)}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>បិទ</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5">
                    {ALL_VOWELS.map((v) => {
                      const active = v.char === selectedVowel;
                      const spokenGuide =
                        vowelSeries === 2 ? v.series2Spoken : v.series1Spoken;
                      return (
                        <button
                          key={v.char}
                          type="button"
                          onClick={() => handlePickTableVowel(v.char)}
                          className={`min-h-[44px] py-1 px-1 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                            active
                              ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                              : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-400'
                          }`}
                          title={`${v.name} · ${spokenGuide}`}
                        >
                          <span className="font-khmer-textbook text-lg font-bold leading-none">
                            {v.displaySample}
                          </span>
                          <span
                            className={`mt-0.5 text-[9px] font-semibold leading-none ${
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
              )}

              {isEditingTable4 && (
                <div className="pt-2.5 border-t border-stone-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-stone-600">
                      ជ្រើសរើសអក្សរដាក់ជួរទី {activeTableSlot + 1} ឬ ចុចឈុតគំរូខាងក្រោម៖
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingTable4(false)}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>បិទ</span>
                    </button>
                  </div>

                  {/* Quick 4-letter presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_FOUR_PRESETS.map((preset) => {
                      const isMatch =
                        preset.chars.join('') === tableConsonantChars.join('');
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setTableConsonantChars(preset.chars);
                            setSelectedConsonant(preset.chars[0]);
                            setVowelSeries(consonantSeriesMap.get(preset.chars[0]) ?? 1);
                            setPointerTarget(`table-c-${preset.chars[0]}`);
                          }}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            isMatch
                              ? 'bg-pink-600 text-white border-pink-600'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* All 33 Consonants Selector for Custom 4-letter slots */}
                  <div className="grid grid-cols-7 sm:grid-cols-11 gap-1.5">
                    {ALL_CONSONANTS.map((c) => {
                      const slotPos = tableConsonantChars.indexOf(c.char);
                      const isInTable = slotPos !== -1;
                      return (
                        <button
                          key={c.char}
                          type="button"
                          onClick={() => handleAssignTableSlot(c.char)}
                          className={`relative min-h-[38px] rounded-lg border font-khmer-textbook text-base font-bold transition-colors ${
                            isInTable
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-[#1D4ED8] border-stone-200 hover:border-pink-400'
                          }`}
                        >
                          {c.char}
                          {isInTable && (
                            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-400 text-stone-950 font-sans text-[10px] font-bold flex items-center justify-center">
                              {slotPos + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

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
                    className={`relative py-4 px-2 text-center text-xs font-semibold text-stone-600 border-r-2 border-stone-800 hover:bg-blue-50/70 hover:text-[#1D4ED8] active:bg-blue-100/60 transition-colors inline-flex items-center justify-center gap-1.5 ${
                      pointerTarget === 'table-header-c'
                        ? 'bg-blue-50 text-[#1D4ED8] ring-2 ring-inset ring-blue-500'
                        : ''
                    } ${pulseTarget === 'table-header-c' ? 'animate-gentle-pop' : ''}`}
                    aria-label={`ស្ដាប់ព្យញ្ជនៈ ${selectedConsonant}`}
                  >
                    <Volume2 className="w-3.5 h-3.5 opacity-70" />
                    <span>ព្យញ្ជនៈ ({selectedConsonant})</span>
                    {pointerTarget === 'table-header-c' && (
                      <PointerMarker
                        config={pointerConfig}
                        className="absolute bottom-0.5 right-1.5"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => playVowel(selectedVowel, 'table-header-v')}
                    className={`relative py-2.5 px-2 text-center text-[#7E22CE] hover:bg-purple-50/80 active:bg-purple-100/70 transition-colors flex flex-col items-center justify-center ${
                      pointerTarget === 'table-header-v'
                        ? 'bg-purple-50 ring-2 ring-inset ring-purple-500'
                        : ''
                    } ${pulseTarget === 'table-header-v' ? 'animate-gentle-pop' : ''}`}
                    aria-label={`អានស្រៈនិស្ស័យ ${vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} ${activeVowelSpoken}`}
                  >
                    <span className="font-khmer-textbook text-3xl sm:text-4xl font-bold leading-none">
                      {`◌${selectedVowel}`}
                    </span>
                    <span className="text-[11px] font-semibold text-purple-700 mt-1">
                      {vowelSeries === 2 ? 'ពួក អ៊' : 'ពួក អ'} · {activeVowelSpoken}
                    </span>
                    {pointerTarget === 'table-header-v' && (
                      <PointerMarker
                        config={pointerConfig}
                        className="absolute bottom-0.5 right-2"
                      />
                    )}
                  </button>
                </div>

                {chartConsonants.map((c, idx) => {
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  const cPulseKey = `table-c-${c.char}`;
                  const sPulseKey = `table-s-${rowSyllable}`;
                  const isCPointed = pointerTarget === cPulseKey;
                  const isSPointed = pointerTarget === sPulseKey;
                  const isSelectedRow = c.char === selectedConsonant;

                  return (
                    <div
                      key={c.char}
                      className={`w-full grid grid-cols-2 text-center ${
                        idx < chartConsonants.length - 1 ? 'border-b-2 border-stone-800' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => playConsonant(c.char, cPulseKey)}
                        className={`relative py-4 border-r-2 border-stone-800 font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:bg-blue-50/80 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isCPointed
                            ? 'bg-blue-50/90 ring-2 ring-inset ring-blue-500'
                            : isSelectedRow
                            ? 'bg-blue-50/40'
                            : ''
                        } ${pulseTarget === cPulseKey ? 'animate-gentle-pop' : ''}`}
                        aria-label={`អានព្យញ្ជនៈ ${c.char}`}
                      >
                        {c.char}
                        {isCPointed && (
                          <PointerMarker
                            config={pointerConfig}
                            className="absolute bottom-1 right-3 sm:right-5"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => playSyllable(c.char, selectedVowel, sPulseKey)}
                        className={`relative py-4 font-khmer-textbook text-4xl sm:text-5xl font-bold text-stone-950 hover:bg-amber-50/80 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-500 ${
                          isSPointed
                            ? 'bg-amber-100/90 ring-2 ring-inset ring-amber-500'
                            : isSelectedRow && pointerTarget === 'eq-result'
                            ? 'bg-amber-50/60'
                            : ''
                        } ${pulseTarget === sPulseKey ? 'animate-gentle-pop' : ''}`}
                        aria-label={`អានព្យាង្គ ${rowSyllable}`}
                      >
                        {rowSyllable}
                        {isSPointed && (
                          <PointerMarker
                            config={pointerConfig}
                            className="absolute bottom-1 right-3 sm:right-5"
                          />
                        )}
                      </button>
                    </div>
                  );
                })}
              </>
            ) : (
              <div className="p-3 sm:p-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                {chartConsonants.map((c) => {
                  const rowSyllable = `${c.char}${selectedVowel}`;
                  const sPulseKey = `grid-s-${rowSyllable}`;
                  const cPulseKey = `grid-c-${c.char}`;
                  const isSPointed = pointerTarget === sPulseKey;
                  const isCPointed = pointerTarget === cPulseKey;
                  return (
                    <div
                      key={c.char}
                      className={`rounded-xl border overflow-hidden flex flex-col transition-all ${
                        isSPointed || isCPointed
                          ? 'bg-amber-50/40 border-amber-400 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-amber-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => playSyllable(c.char, selectedVowel, sPulseKey)}
                        className={`relative min-h-[48px] px-2 py-2 font-khmer-textbook text-2xl sm:text-3xl font-bold text-stone-950 hover:bg-amber-100/60 active:scale-95 transition-all ${
                          isSPointed ? 'bg-amber-100 ring-2 ring-inset ring-amber-500' : ''
                        } ${pulseTarget === sPulseKey ? 'animate-gentle-pop' : ''}`}
                        aria-label={`អានព្យាង្គ ${rowSyllable}`}
                      >
                        {rowSyllable}
                        {isSPointed && (
                          <PointerMarker
                            config={pointerConfig}
                            scaleMultiplier={0.75}
                            className="absolute -bottom-0.5 right-0.5"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => playConsonant(c.char, cPulseKey)}
                        className={`relative min-h-[30px] py-1 border-t border-stone-100 text-xs font-bold text-[#1D4ED8] hover:bg-blue-50 active:scale-95 transition-colors ${
                          isCPointed ? 'bg-blue-100 text-blue-900 ring-2 ring-inset ring-blue-400' : ''
                        }`}
                        aria-label={`អានព្យញ្ជនៈ ${c.char}`}
                      >
                        {c.char}
                        {isCPointed && (
                          <PointerMarker
                            config={pointerConfig}
                            scaleMultiplier={0.65}
                            className="absolute -bottom-1 right-0.5"
                          />
                        )}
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
              const isPointed = pointerTarget === pKey;
              return (
                <button
                  key={c.char}
                  type="button"
                  onClick={() => playConsonant(c.char, pKey)}
                  className={`relative min-h-[46px] py-2 rounded-xl font-khmer-textbook text-xl sm:text-2xl font-bold border transition-all active:scale-95 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#1D4ED8] border-stone-200 hover:border-blue-300 hover:bg-blue-50/40'
                  } ${pulseTarget === pKey ? 'animate-gentle-pop' : ''}`}
                  aria-label={`អានព្យញ្ជនៈ ${c.char}`}
                >
                  {c.char}
                  {isPointed && (
                    <PointerMarker
                      config={pointerConfig}
                      scaleMultiplier={0.75}
                      className="absolute -bottom-2 -right-1.5"
                    />
                  )}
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
              const isPointed = pointerTarget === pKey;
              const spokenGuide =
                vowelSeries === 2 ? v.series2Spoken : v.series1Spoken;
              return (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => playVowel(v.char, pKey, true, vowelSeries)}
                  title={`${v.name} · ${spokenGuide}`}
                  className={`relative min-h-[54px] py-1.5 px-1 rounded-xl border transition-all active:scale-95 flex flex-col items-center justify-center ${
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
                  {isPointed && (
                    <PointerMarker
                      config={pointerConfig}
                      scaleMultiplier={0.75}
                      className="absolute -bottom-2 -right-1.5"
                    />
                  )}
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
