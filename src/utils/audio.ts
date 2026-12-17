import {
  AudioMode,
  ConsonantSeries,
  CustomAudioItem,
  CustomAudioKind,
  VocabItem,
} from '../types/reading';

let audioContext: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let pendingSpeechTimer: number | null = null;
let bgMusicTimer: number | null = null;
let bgMusicStep = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;
let playbackEpoch = 0;
let activePlaybackAbort: (() => void) | null = null;

export const MAX_AUDIO_DATA_URL_LENGTH = 350000;
const TARGET_SAMPLE_RATE = 22050;
const FALLBACK_SAMPLE_RATE = 16000;
const MAX_CLIP_SECONDS = 6.5;

const KHMER_VOWEL_SPOKEN_S1: Record<string, string> = {
  'ា': 'អា',
  'ិ': 'អិ',
  'ី': 'អី',
  'ឹ': 'អឹ',
  'ឺ': 'អឺ',
  'ុ': 'អុ',
  'ូ': 'អូ',
  'ួ': 'អួ',
  'ើ': 'អើ',
  'ឿ': 'អឿ',
  'ៀ': 'អៀ',
  'េ': 'អេ',
  'ែ': 'អែ',
  'ៃ': 'អៃ',
  'ោ': 'អោ',
  'ៅ': 'អៅ',
  'ុំ': 'អុំ',
  'ំ': 'អំ',
  'ាំ': 'អាំ',
  'ះ': 'អះ',
  'ុះ': 'អុះ',
  'េះ': 'អេះ',
  'ោះ': 'អោះ',
};

const KHMER_VOWEL_SPOKEN_S2: Record<string, string> = {
  'ា': 'អ៊ា',
  'ិ': 'អ៊ិ',
  'ី': 'អ៊ី',
  'ឹ': 'អ៊ឹ',
  'ឺ': 'អ៊ឺ',
  'ុ': 'អ៊ុ',
  'ូ': 'អ៊ូ',
  'ួ': 'អ៊ួ',
  'ើ': 'អ៊ើ',
  'ឿ': 'អ៊ឿ',
  'ៀ': 'អ៊ៀ',
  'េ': 'អ៊េ',
  'ែ': 'អ៊ែ',
  'ៃ': 'អ៊ៃ',
  'ោ': 'អ៊ោ',
  'ៅ': 'អ៊ៅ',
  'ុំ': 'អ៊ុំ',
  'ំ': 'អ៊ំ',
  'ាំ': 'អ៊ាំ',
  'ះ': 'អ៊ះ',
  'ុះ': 'អ៊ុះ',
  'េះ': 'អ៊េះ',
  'ោះ': 'អ៊ោះ',
};

export function toVowelAudioStorageKey(
  vowelChar: string,
  series: ConsonantSeries = 1
): string {
  const clean = vowelChar.trim();
  return series === 2 ? `s2:${clean}` : clean;
}

export function getVowelSpokenText(
  vowelChar: string,
  series: ConsonantSeries = 1
): string {
  const clean = vowelChar.trim();
  if (series === 2) {
    return KHMER_VOWEL_SPOKEN_S2[clean] || `អ៊${clean}`;
  }
  return KHMER_VOWEL_SPOKEN_S1[clean] || `អ${clean}`;
}

export function isVoiceModeEnabled(mode: AudioMode): boolean {
  return mode === 'both' || mode === 'voice';
}

export function isChimeModeEnabled(mode: AudioMode): boolean {
  return mode === 'both' || mode === 'chime';
}

export function normalizeKhmerForSpeech(
  text: string,
  kind?: CustomAudioKind,
  vowelSeries: ConsonantSeries = 1
): string {
  const clean = text.trim();
  if (!clean) return '';
  if (clean.startsWith('s2:')) {
    return getVowelSpokenText(clean.slice(3), 2);
  }
  if (kind === 'vowel' || clean in KHMER_VOWEL_SPOKEN_S1) {
    return getVowelSpokenText(clean, vowelSeries);
  }
  return clean;
}

export function toCustomAudioId(kind: CustomAudioKind, text: string): string {
  const prefix = kind === 'consonant' ? 'c_' : kind === 'vowel' ? 'v_' : 's_';
  const hex = Array.from(text.trim())
    .map((ch) => ch.codePointAt(0)?.toString(16) || '0')
    .join('-');
  return `${prefix}${hex}`.slice(0, 128);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }
  if (audioContext && audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

function ensureSpeechVoicesLoaded(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    try {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        cachedVoices = window.speechSynthesis.getVoices();
      });
    } catch {
      // ignore older Safari/WebView listener issues
    }
  }
  const latest = window.speechSynthesis.getVoices();
  if (latest.length > 0) {
    cachedVoices = latest;
  }
  return cachedVoices;
}

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const CONSONANT_SCALE_FREQS = [
  392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0,
];
const VOWEL_SCALE_FREQS = [
  659.25, 739.99, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51,
];

export function playConsonantChime(
  index = 0,
  enabled = true,
  voiceAlsoActive = false
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const freq = CONSONANT_SCALE_FREQS[Math.abs(index) % CONSONANT_SCALE_FREQS.length];
  const now = ctx.currentTime;
  const peakGain = voiceAlsoActive ? 0.07 : 0.17;
  const duration = voiceAlsoActive ? 0.16 : 0.28;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playVowelChime(
  index = 0,
  enabled = true,
  voiceAlsoActive = false
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const freq = VOWEL_SCALE_FREQS[Math.abs(index) % VOWEL_SCALE_FREQS.length];
  const now = ctx.currentTime;
  const peakGain = voiceAlsoActive ? 0.065 : 0.15;
  const duration = voiceAlsoActive ? 0.18 : 0.3;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + duration * 0.5);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSyllableChime(
  stepIndex = 0,
  enabled = true,
  voiceAlsoActive = false
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const freq = PENTATONIC_FREQS[Math.abs(stepIndex) % PENTATONIC_FREQS.length];
  const now = ctx.currentTime;
  const peakGain = voiceAlsoActive ? 0.07 : 0.16;
  const duration = voiceAlsoActive ? 0.16 : 0.25;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playRevealChime(enabled = true, voiceAlsoActive = false): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [659.25, 880.0];
  const peakGain = voiceAlsoActive ? 0.065 : 0.15;
  const duration = voiceAlsoActive ? 0.16 : 0.24;

  notes.forEach((freq, idx) => {
    const now = ctx.currentTime + idx * 0.08;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  });
}

export function playSuccessFanfare(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const now = ctx.currentTime + idx * 0.08;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.15, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  });
}

export function playGentleTryAgain(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(329.63, now);
  osc.frequency.linearRampToValueAtTime(277.18, now + 0.16);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

const BG_MELODY_NOTES = [
  523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99,
  523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33,
];

function playSoftMusicBoxNote(freq: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0005, now);
  gain.gain.exponentialRampToValueAtTime(0.036, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.48);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.5);
}

export function startBackgroundMusic(): void {
  if (typeof window === 'undefined') return;
  if (bgMusicTimer !== null) return;
  playSoftMusicBoxNote(BG_MELODY_NOTES[bgMusicStep % BG_MELODY_NOTES.length]);
  bgMusicStep += 1;
  bgMusicTimer = window.setInterval(() => {
    playSoftMusicBoxNote(BG_MELODY_NOTES[bgMusicStep % BG_MELODY_NOTES.length]);
    bgMusicStep += 1;
  }, 540);
}

export function stopBackgroundMusic(): void {
  if (bgMusicTimer !== null) {
    window.clearInterval(bgMusicTimer);
    bgMusicTimer = null;
  }
}

export function hasKhmerSpeechVoice(): boolean {
  const voices = ensureSpeechVoicesLoaded();
  return voices.some((v) => v.lang.toLowerCase().startsWith('km'));
}

export function stopSpeaking(): void {
  playbackEpoch += 1;
  if (activePlaybackAbort) {
    const abortFn = activePlaybackAbort;
    activePlaybackAbort = null;
    abortFn();
  }
  if (pendingSpeechTimer !== null) {
    window.clearTimeout(pendingSpeechTimer);
    pendingSpeechTimer = null;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore playback reset errors
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancel errors
    }
  }
}

function speakViaSynthesis(
  text: string,
  rate = 0.85,
  kind?: CustomAudioKind,
  vowelSeries: ConsonantSeries = 1,
  onEnd?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  const speakable = normalizeKhmerForSpeech(text, kind, vowelSeries);
  if (!speakable) {
    onEnd?.();
    return;
  }

  const voices = ensureSpeechVoicesLoaded();
  const khmerVoice = voices.find((v) => v.lang.toLowerCase().startsWith('km'));

  const doSpeak = () => {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      const utterance = new SpeechSynthesisUtterance(speakable);
      if (khmerVoice) {
        utterance.voice = khmerVoice;
      }
      utterance.lang = 'km-KH';
      utterance.rate = rate;
      utterance.pitch = 1.04;
      if (onEnd) {
        utterance.onend = () => onEnd();
        utterance.onerror = () => onEnd();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      onEnd?.();
    }
  };

  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    window.speechSynthesis.cancel();
    pendingSpeechTimer = window.setTimeout(() => {
      pendingSpeechTimer = null;
      doSpeak();
    }, 30);
  } else {
    doSpeak();
  }
}

export function playCustomAudioDataUrl(
  audioDataUrl: string,
  rate = 1,
  onEnded?: () => void
): boolean {
  if (!audioDataUrl || typeof window === 'undefined') return false;
  stopSpeaking();
  try {
    const audio = new Audio(audioDataUrl);
    if (rate !== 1) {
      audio.playbackRate = Math.min(1.4, Math.max(0.7, rate));
    }
    activeAudioEl = audio;
    const cleanup = () => {
      if (activeAudioEl === audio) {
        activeAudioEl = null;
      }
      onEnded?.();
    };
    audio.addEventListener('ended', cleanup, { once: true });
    audio.addEventListener('error', cleanup, { once: true });
    audio.play().catch(() => {
      cleanup();
    });
    return true;
  } catch {
    onEnded?.();
    return false;
  }
}

export function speakKhmerText(
  text: string,
  enabled = true,
  rate = 0.85,
  customAudioDataUrl?: string,
  kind?: CustomAudioKind,
  vowelSeries: ConsonantSeries = 1
): void {
  if (!enabled || typeof window === 'undefined') return;
  stopSpeaking();

  if (customAudioDataUrl) {
    const playbackRate = rate < 0.8 ? 0.88 : rate > 0.95 ? 1.1 : 1.0;
    const started = playCustomAudioDataUrl(customAudioDataUrl, playbackRate);
    if (started) return;
  }

  speakViaSynthesis(text, rate, kind, vowelSeries);
}

export interface AudioLookupContext {
  customAudioMap: Record<string, CustomAudioItem>;
  vocabItems?: VocabItem[] | Record<string, VocabItem>;
}

export function normalizeAudioLookupText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function toVocabArray(vocabItems?: VocabItem[] | Record<string, VocabItem>): VocabItem[] {
  if (!vocabItems) return [];
  return Array.isArray(vocabItems) ? vocabItems : Object.values(vocabItems);
}

function lookupVocabAudio(
  cleanText: string,
  vocabItems?: VocabItem[] | Record<string, VocabItem>
): string | undefined {
  if (!cleanText || !vocabItems) return undefined;
  const list = toVocabArray(vocabItems);
  for (const item of list) {
    if (item.audioDataUrl && normalizeAudioLookupText(item.word) === cleanText) {
      return item.audioDataUrl;
    }
  }
  return undefined;
}

function lookupSyllableAudio(
  cleanText: string,
  customAudioMap: Record<string, CustomAudioItem>
): string | undefined {
  if (!cleanText) return undefined;
  const direct = customAudioMap[toCustomAudioId('syllable', cleanText)]?.audioDataUrl;
  if (direct) return direct;
  for (const item of Object.values(customAudioMap)) {
    if (
      item.kind === 'syllable' &&
      item.audioDataUrl &&
      normalizeAudioLookupText(item.text) === cleanText
    ) {
      return item.audioDataUrl;
    }
  }
  return undefined;
}

function lookupConsonantAudio(
  cleanText: string,
  customAudioMap: Record<string, CustomAudioItem>
): string | undefined {
  if (!cleanText) return undefined;
  return customAudioMap[toCustomAudioId('consonant', cleanText)]?.audioDataUrl;
}

export function resolveRecordedAudioUrl(
  params: {
    text: string;
    kind?: 'word' | CustomAudioKind;
    vowelSeries?: ConsonantSeries;
    preferredVocab?: VocabItem;
  } & AudioLookupContext
): string | undefined {
  const {
    text,
    kind = 'syllable',
    vowelSeries = 1,
    customAudioMap,
    vocabItems,
    preferredVocab,
  } = params;

  const clean = normalizeAudioLookupText(text);

  if (kind === 'word') {
    if (preferredVocab?.audioDataUrl) return preferredVocab.audioDataUrl;
    if (!clean) return undefined;
    return (
      lookupVocabAudio(clean, vocabItems) ||
      lookupSyllableAudio(clean, customAudioMap) ||
      lookupConsonantAudio(clean, customAudioMap)
    );
  }

  if (!clean) return undefined;

  if (kind === 'consonant') {
    return (
      lookupConsonantAudio(clean, customAudioMap) ||
      lookupSyllableAudio(clean, customAudioMap) ||
      lookupVocabAudio(clean, vocabItems)
    );
  }

  if (kind === 'vowel') {
    const key = toVowelAudioStorageKey(clean, vowelSeries);
    const vowelClip = customAudioMap[toCustomAudioId('vowel', key)]?.audioDataUrl;
    if (vowelClip) return vowelClip;
    const spoken = getVowelSpokenText(clean, vowelSeries);
    return (
      lookupSyllableAudio(spoken, customAudioMap) ||
      lookupVocabAudio(spoken, vocabItems)
    );
  }

  // kind === 'syllable'
  return (
    lookupSyllableAudio(clean, customAudioMap) ||
    preferredVocab?.audioDataUrl ||
    lookupVocabAudio(clean, vocabItems) ||
    lookupConsonantAudio(clean, customAudioMap)
  );
}

interface ResolvedAudioSegment {
  text: string;
  kind?: CustomAudioKind;
  vowelSeries?: ConsonantSeries;
  audioDataUrl?: string;
}

function resolveAudioSegments(
  params: {
    text: string;
    kind?: 'word' | CustomAudioKind;
    vowelSeries?: ConsonantSeries;
    preferredVocab?: VocabItem;
  } & AudioLookupContext
): ResolvedAudioSegment[] {
  const clean = normalizeAudioLookupText(params.text);
  const directUrl = resolveRecordedAudioUrl(params);
  const fallbackKind: CustomAudioKind | undefined =
    params.kind === 'word' ? undefined : params.kind;

  if (directUrl) {
    return [
      {
        text: clean || params.text,
        kind: fallbackKind,
        vowelSeries: params.vowelSeries,
        audioDataUrl: directUrl,
      },
    ];
  }

  // If a multi-word title or phrase has no single combined recording,
  // check whether its constituent tokens have recorded clips (e.g. "ចា ចា" -> "ចា" + "ចា").
  if (clean.includes(' ')) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      const partSegments: ResolvedAudioSegment[] = parts.map((part) => ({
        text: part,
        kind: 'syllable',
        audioDataUrl: resolveRecordedAudioUrl({
          text: part,
          kind: 'syllable',
          customAudioMap: params.customAudioMap,
          vocabItems: params.vocabItems,
        }),
      }));
      if (partSegments.some((s) => Boolean(s.audioDataUrl))) {
        return partSegments;
      }
    }
  }

  return [
    {
      text: clean || params.text,
      kind: fallbackKind,
      vowelSeries: params.vowelSeries,
      audioDataUrl: undefined,
    },
  ];
}

function waitMsEpoch(ms: number, epoch: number): Promise<boolean> {
  if (ms <= 0) return Promise.resolve(epoch === playbackEpoch);
  return new Promise((resolve) => {
    let settled = false;
    const prevAbort = activePlaybackAbort;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timerId);
      if (activePlaybackAbort === abortSelf) {
        activePlaybackAbort = null;
      }
      resolve(ok);
    };
    const abortSelf = () => {
      prevAbort?.();
      finish(false);
    };
    activePlaybackAbort = abortSelf;
    const timerId = window.setTimeout(() => {
      finish(epoch === playbackEpoch);
    }, ms);
  });
}

function playRecordedClipEpoch(
  audioDataUrl: string,
  rate: number,
  epoch: number
): Promise<boolean> {
  if (typeof window === 'undefined' || epoch !== playbackEpoch) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let settled = false;
    let audio: HTMLAudioElement | null = null;
    let safetyTimer: number | null = null;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (safetyTimer !== null) {
        window.clearTimeout(safetyTimer);
      }
      if (audio && activeAudioEl === audio) {
        activeAudioEl = null;
      }
      if (activePlaybackAbort === abortSelf) {
        activePlaybackAbort = null;
      }
      resolve(ok && epoch === playbackEpoch);
    };

    const abortSelf = () => {
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
      finish(false);
    };

    try {
      audio = new Audio(audioDataUrl);
      if (rate !== 1) {
        audio.playbackRate = Math.min(1.4, Math.max(0.7, rate));
      }
      activeAudioEl = audio;
      activePlaybackAbort = abortSelf;

      safetyTimer = window.setTimeout(() => finish(true), 8500);
      audio.addEventListener('ended', () => finish(true), { once: true });
      audio.addEventListener('error', () => finish(true), { once: true });
      audio.play().catch(() => finish(true));
    } catch {
      finish(true);
    }
  });
}

function speakTtsAndWaitEpoch(
  text: string,
  rate: number,
  kind: CustomAudioKind | undefined,
  vowelSeries: ConsonantSeries,
  minWaitMs: number,
  epoch: number
): Promise<boolean> {
  if (epoch !== playbackEpoch) return Promise.resolve(false);
  let ttsDone = false;
  speakViaSynthesis(text, rate, kind, vowelSeries, () => {
    ttsDone = true;
  });

  return waitMsEpoch(minWaitMs, epoch).then(async (ok) => {
    if (!ok) return false;
    // If real Khmer TTS is still speaking a longer phrase, wait cleanly up to 1.2s more
    const startedExtra = Date.now();
    while (
      !ttsDone &&
      epoch === playbackEpoch &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking &&
      Date.now() - startedExtra < 1200
    ) {
      const stepOk = await waitMsEpoch(80, epoch);
      if (!stepOk) return false;
    }
    return epoch === playbackEpoch;
  });
}

export interface AudioQueueItem {
  text: string;
  kind?: 'word' | CustomAudioKind;
  vowelSeries?: ConsonantSeries;
  preferredVocab?: VocabItem;
  rate?: number;
  fallbackWaitMs?: number;
  onActivate?: () => void;
  onChime?: (hasRecordedAudio: boolean) => void;
}

export interface PlayAudioQueueOptions extends AudioLookupContext {
  voiceEnabled: boolean;
  defaultRate?: number;
  defaultFallbackWaitMs?: number;
  gapMs?: number;
  onDone?: () => void;
}

export function playAudioTokenQueue(
  items: AudioQueueItem[],
  options: PlayAudioQueueOptions
): () => void {
  stopSpeaking();
  const myEpoch = playbackEpoch;
  const {
    voiceEnabled,
    customAudioMap,
    vocabItems,
    defaultRate = 0.85,
    defaultFallbackWaitMs = 560,
    gapMs = 110,
    onDone,
  } = options;

  void (async () => {
    for (let i = 0; i < items.length; i++) {
      if (myEpoch !== playbackEpoch) return;
      const item = items[i];
      item.onActivate?.();

      const segments = resolveAudioSegments({
        text: item.text,
        kind: item.kind,
        vowelSeries: item.vowelSeries,
        preferredVocab: item.preferredVocab,
        customAudioMap,
        vocabItems,
      });

      const hasAnyRecording = segments.some((s) => Boolean(s.audioDataUrl));
      item.onChime?.(hasAnyRecording);

      const rate = item.rate ?? defaultRate;
      const baseFallbackMs = item.fallbackWaitMs ?? defaultFallbackWaitMs;

      for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        if (myEpoch !== playbackEpoch) return;
        const seg = segments[sIdx];
        const segFallbackMs =
          segments.length > 1
            ? Math.max(420, Math.round(baseFallbackMs * 0.85))
            : baseFallbackMs;

        if (voiceEnabled && seg.audioDataUrl) {
          const clipRate = rate < 0.8 ? 0.88 : rate > 0.95 ? 1.1 : 1.0;
          const ok = await playRecordedClipEpoch(seg.audioDataUrl, clipRate, myEpoch);
          if (!ok) return;
        } else if (voiceEnabled) {
          const ok = await speakTtsAndWaitEpoch(
            seg.text,
            rate,
            seg.kind,
            seg.vowelSeries ?? 1,
            segFallbackMs,
            myEpoch
          );
          if (!ok) return;
        } else {
          const ok = await waitMsEpoch(segFallbackMs, myEpoch);
          if (!ok) return;
        }

        if (sIdx < segments.length - 1) {
          const pauseOk = await waitMsEpoch(70, myEpoch);
          if (!pauseOk) return;
        }
      }

      if (i < items.length - 1) {
        const gapOk = await waitMsEpoch(gapMs, myEpoch);
        if (!gapOk) return;
      }
    }

    if (myEpoch === playbackEpoch) {
      onDone?.();
    }
  })();

  return () => {
    if (myEpoch === playbackEpoch) {
      stopSpeaking();
    }
  };
}

export function speakKhmerSmart(
  params: {
    text: string;
    kind?: 'word' | CustomAudioKind;
    vowelSeries?: ConsonantSeries;
    preferredVocab?: VocabItem;
    voiceEnabled: boolean;
    rate?: number;
    fallbackWaitMs?: number;
    onChime?: (hasRecordedAudio: boolean) => void;
    onDone?: () => void;
  } & AudioLookupContext
): () => void {
  return playAudioTokenQueue(
    [
      {
        text: params.text,
        kind: params.kind,
        vowelSeries: params.vowelSeries,
        preferredVocab: params.preferredVocab,
        rate: params.rate,
        fallbackWaitMs: params.fallbackWaitMs,
        onChime: params.onChime,
      },
    ],
    {
      voiceEnabled: params.voiceEnabled,
      customAudioMap: params.customAudioMap,
      vocabItems: params.vocabItems,
      defaultRate: params.rate ?? 0.85,
      defaultFallbackWaitMs: params.fallbackWaitMs ?? 560,
      gapMs: 0,
      onDone: params.onDone,
    }
  );
}

export function getSupportedAudioMimeType(): string | undefined {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export interface DecodedAudioClip {
  samples: Float32Array;
  sampleRate: number;
  durationSec: number;
}

function resampleMonoLinear(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

function removeDcOffset(samples: Float32Array): Float32Array {
  if (samples.length === 0) return samples;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i];
  }
  const mean = sum / samples.length;
  if (Math.abs(mean) < 1e-5) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = samples[i] - mean;
  }
  return out;
}

function applySoftNoiseGateAndFades(
  samples: Float32Array,
  sampleRate: number,
  reduceNoise = true
): Float32Array {
  const len = samples.length;
  if (len === 0) return samples;

  const out = new Float32Array(samples);

  if (reduceNoise && len > sampleRate * 0.15) {
    const frameSize = Math.max(64, Math.floor(sampleRate * 0.02)); // 20ms frames
    const frameCount = Math.ceil(len / frameSize);
    const frameRms = new Float32Array(frameCount);

    for (let f = 0; f < frameCount; f++) {
      const start = f * frameSize;
      const end = Math.min(len, start + frameSize);
      let sq = 0;
      for (let i = start; i < end; i++) {
        sq += out[i] * out[i];
      }
      frameRms[f] = Math.sqrt(sq / Math.max(1, end - start));
    }

    const sortedRms = Array.from(frameRms).sort((a, b) => a - b);
    const floorIdx = Math.min(sortedRms.length - 1, Math.floor(sortedRms.length * 0.15));
    const noiseFloor = sortedRms[floorIdx];
    const peakRms = sortedRms[sortedRms.length - 1] || 0;

    // Only gate when there is meaningful speech above a subtle noise floor
    if (peakRms > 0.015 && noiseFloor > 0 && noiseFloor < peakRms * 0.35) {
      const openThresh = Math.max(noiseFloor * 2.2, peakRms * 0.07);
      let envelope = 1;
      for (let f = 0; f < frameCount; f++) {
        const targetGain =
          frameRms[f] >= openThresh
            ? 1
            : Math.max(0.18, (frameRms[f] / Math.max(1e-6, openThresh)) * 0.85);

        const start = f * frameSize;
        const end = Math.min(len, start + frameSize);
        const coeff = targetGain > envelope ? 0.28 : 0.08;
        for (let i = start; i < end; i++) {
          envelope += (targetGain - envelope) * coeff;
          out[i] *= envelope;
        }
      }
    }
  }

  // Smooth fade-in (12ms) & fade-out (22ms) to eliminate clicks/pops at boundaries
  const fadeInSamples = Math.min(Math.floor(len * 0.25), Math.floor(sampleRate * 0.012));
  const fadeOutSamples = Math.min(Math.floor(len * 0.25), Math.floor(sampleRate * 0.022));
  for (let i = 0; i < fadeInSamples; i++) {
    out[i] *= i / Math.max(1, fadeInSamples);
  }
  for (let i = 0; i < fadeOutSamples; i++) {
    const idx = len - 1 - i;
    out[idx] *= i / Math.max(1, fadeOutSamples);
  }

  return out;
}

export async function enhanceSpeechSamples(
  samples: Float32Array,
  sampleRate: number
): Promise<Float32Array> {
  const dcCleaned = removeDcOffset(samples);

  const OfflineCtx =
    typeof window !== 'undefined'
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;

  if (!OfflineCtx || dcCleaned.length < 64) {
    return applySoftNoiseGateAndFades(dcCleaned, sampleRate, true);
  }

  try {
    const offline = new OfflineCtx(1, dcCleaned.length, sampleRate);
    const audioBuf = offline.createBuffer(1, dcCleaned.length, sampleRate);
    audioBuf.copyToChannel(new Float32Array(dcCleaned), 0);

    const source = offline.createBufferSource();
    source.buffer = audioBuf;

    // 1. High-pass filter cuts mic wind, handling thumps, and low rumble < 90 Hz
    const highpass = offline.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;
    highpass.Q.value = 0.707;

    // 2. Gentle cut at 280 Hz reduces boxy/muddy room resonance
    const mudCut = offline.createBiquadFilter();
    mudCut.type = 'peaking';
    mudCut.frequency.value = 280;
    mudCut.Q.value = 1.1;
    mudCut.gain.value = -2.2;

    // 3. Speech presence boost at 3.1 kHz sharpens Khmer consonants & vowels
    const clarityBoost = offline.createBiquadFilter();
    clarityBoost.type = 'peaking';
    clarityBoost.frequency.value = 3100;
    clarityBoost.Q.value = 0.9;
    clarityBoost.gain.value = 3.6;

    // 4. Air shelf adds crispness on mobile & tablet speakers
    const airShelf = offline.createBiquadFilter();
    airShelf.type = 'highshelf';
    airShelf.frequency.value = 5800;
    airShelf.gain.value = 2.0;

    // 5. Gentle speech compressor evens out soft vs loud syllables
    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -21;
    compressor.knee.value = 14;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    source.connect(highpass);
    highpass.connect(mudCut);
    mudCut.connect(clarityBoost);
    clarityBoost.connect(airShelf);
    airShelf.connect(compressor);
    compressor.connect(offline.destination);

    source.start(0);
    const rendered = await offline.startRendering();
    const processed = new Float32Array(rendered.getChannelData(0));
    return applySoftNoiseGateAndFades(processed, sampleRate, true);
  } catch {
    return applySoftNoiseGateAndFades(dcCleaned, sampleRate, true);
  }
}

export async function decodeAudioToMono(source: Blob | string): Promise<DecodedAudioClip> {
  const ctx = getAudioContext();
  if (!ctx) {
    throw new Error('AudioContext unavailable');
  }

  let buffer: ArrayBuffer;
  if (typeof source === 'string') {
    const res = await fetch(source);
    buffer = await res.arrayBuffer();
  } else {
    buffer = await source.arrayBuffer();
  }

  const audioBuffer = await ctx.decodeAudioData(buffer.slice(0));
  const channelCount = audioBuffer.numberOfChannels;
  const len = audioBuffer.length;
  const mono = new Float32Array(len);

  for (let ch = 0; ch < channelCount; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      mono[i] += channelData[i] / channelCount;
    }
  }

  // Use OfflineAudioContext for high-quality anti-aliased resampling when available
  const OfflineCtx =
    typeof window !== 'undefined'
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;

  if (OfflineCtx && audioBuffer.sampleRate !== TARGET_SAMPLE_RATE) {
    try {
      const targetLen = Math.max(
        1,
        Math.round((len * TARGET_SAMPLE_RATE) / audioBuffer.sampleRate)
      );
      const offline = new OfflineCtx(1, targetLen, TARGET_SAMPLE_RATE);
      const monoBuf = offline.createBuffer(1, len, audioBuffer.sampleRate);
      monoBuf.copyToChannel(mono, 0);
      const src = offline.createBufferSource();
      src.buffer = monoBuf;
      src.connect(offline.destination);
      src.start(0);
      const resampledBuf = await offline.startRendering();
      const resampled = new Float32Array(resampledBuf.getChannelData(0));
      return {
        samples: resampled,
        sampleRate: TARGET_SAMPLE_RATE,
        durationSec: resampled.length / TARGET_SAMPLE_RATE,
      };
    } catch {
      // Fall through to linear resampler
    }
  }

  const resampled = resampleMonoLinear(mono, audioBuffer.sampleRate, TARGET_SAMPLE_RATE);
  return {
    samples: resampled,
    sampleRate: TARGET_SAMPLE_RATE,
    durationSec: resampled.length / TARGET_SAMPLE_RATE,
  };
}

export function findSpeechBounds(
  samples: Float32Array,
  sampleRate: number,
  threshold = 0.018
): { startSec: number; endSec: number } {
  const totalSec = samples.length / sampleRate;
  if (totalSec <= 0.35) {
    return { startSec: 0, endSec: totalSec };
  }

  // Use 20ms sliding-window RMS so single mic clicks don't defeat silence trimming
  const winSize = Math.max(64, Math.floor(sampleRate * 0.02));
  const winCount = Math.ceil(samples.length / winSize);
  const rmsList = new Float32Array(winCount);
  let peakRms = 0;

  for (let w = 0; w < winCount; w++) {
    const s = w * winSize;
    const e = Math.min(samples.length, s + winSize);
    let sq = 0;
    for (let i = s; i < e; i++) {
      sq += samples[i] * samples[i];
    }
    const rms = Math.sqrt(sq / Math.max(1, e - s));
    rmsList[w] = rms;
    if (rms > peakRms) peakRms = rms;
  }

  const adaptiveRmsThreshold = Math.max(0.008, Math.min(threshold, peakRms * 0.14));
  let firstWin = -1;
  let lastWin = -1;

  for (let w = 0; w < winCount; w++) {
    if (rmsList[w] >= adaptiveRmsThreshold) {
      if (firstWin === -1) firstWin = w;
      lastWin = w;
    }
  }

  if (firstWin === -1 || lastWin < firstWin) {
    return { startSec: 0, endSec: Math.min(MAX_CLIP_SECONDS, totalSec) };
  }

  const leadPadSamples = Math.floor(sampleRate * 0.1);
  const tailPadSamples = Math.floor(sampleRate * 0.18);
  const startIdx = Math.max(0, firstWin * winSize - leadPadSamples);
  const endIdx = Math.min(samples.length, (lastWin + 1) * winSize + tailPadSamples);

  const startSec = startIdx / sampleRate;
  const endSec = Math.min(startSec + MAX_CLIP_SECONDS, endIdx / sampleRate);

  if (endSec - startSec < 0.25) {
    return { startSec: 0, endSec: Math.min(MAX_CLIP_SECONDS, totalSec) };
  }

  return { startSec, endSec };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function encodeSamplesToWavDataUrl(
  samples: Float32Array,
  sampleRate: number,
  startSec = 0,
  endSec?: number,
  normalizeGain = true,
  manualGainMultiplier = 1
): { dataUrl: string; durationSec: number } {
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const requestedEnd =
    endSec !== undefined ? Math.floor(endSec * sampleRate) : samples.length;
  const maxSamples = Math.floor(MAX_CLIP_SECONDS * sampleRate);
  const endIdx = Math.min(
    samples.length,
    Math.max(startIdx + Math.floor(sampleRate * 0.15), Math.min(requestedEnd, startIdx + maxSamples))
  );

  const rawSlice = removeDcOffset(samples.subarray(startIdx, endIdx));
  const slice = applySoftNoiseGateAndFades(rawSlice, sampleRate, false);

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < slice.length; i++) {
    const v = slice[i];
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, slice.length));

  let autoGain = 1;
  if (normalizeGain && peak > 0.008) {
    const targetRmsGain = rms > 0.004 ? 0.18 / rms : 1;
    const peakSafeGain = 0.88 / peak;
    autoGain = Math.min(4.2, Math.max(0.85, Math.min(targetRmsGain, peakSafeGain * 1.15)));
  }
  const totalGain = autoGain * manualGainMultiplier;

  const writeWavDataUrl = (
    pcmSlice: Float32Array,
    pcmRate: number,
    gainScale: number
  ): { dataUrl: string; durationSec: number } => {
    const dataByteLength = pcmSlice.length * 2;
    const buffer = new ArrayBuffer(44 + dataByteLength);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataByteLength, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, pcmRate, true);
    view.setUint32(28, pcmRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataByteLength, true);

    let offset = 44;
    for (let i = 0; i < pcmSlice.length; i++) {
      // Soft-clipping limiter above 0.85 avoids harsh crackling while keeping voice loud and clear
      let scaled = pcmSlice[i] * gainScale;
      if (Math.abs(scaled) > 0.85) {
        const sign = scaled < 0 ? -1 : 1;
        const excess = Math.abs(scaled) - 0.85;
        scaled = sign * (0.85 + 0.14 * Math.tanh(excess / 0.25));
      }
      scaled = Math.max(-1, Math.min(1, scaled));
      const int16 = scaled < 0 ? scaled * 0x8000 : scaled * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }

    const base64 = uint8ToBase64(new Uint8Array(buffer));
    return {
      dataUrl: `data:audio/wav;base64,${base64}`,
      durationSec: pcmSlice.length / pcmRate,
    };
  };

  const primary = writeWavDataUrl(slice, sampleRate, totalGain);
  if (primary.dataUrl.length <= MAX_AUDIO_DATA_URL_LENGTH || sampleRate <= FALLBACK_SAMPLE_RATE) {
    return primary;
  }

  const compactSlice = resampleMonoLinear(slice, sampleRate, FALLBACK_SAMPLE_RATE);
  return writeWavDataUrl(compactSlice, FALLBACK_SAMPLE_RATE, totalGain);
}

function blobToRawDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read audio file'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

export async function processAudioBlobToDataUrl(
  blob: Blob
): Promise<{ dataUrl: string; durationSec: number }> {
  try {
    const decoded = await decodeAudioToMono(blob);
    const enhanced = await enhanceSpeechSamples(decoded.samples, decoded.sampleRate);
    const bounds = findSpeechBounds(enhanced, decoded.sampleRate);

    const encoded = encodeSamplesToWavDataUrl(
      enhanced,
      decoded.sampleRate,
      bounds.startSec,
      bounds.endSec,
      true,
      1
    );
    if (encoded.dataUrl.length <= MAX_AUDIO_DATA_URL_LENGTH) {
      return encoded;
    }

    // For longer 4.5s-6.5s clips, step down smoothly to 16kHz rather than truncating words
    const startIdx = Math.floor(bounds.startSec * decoded.sampleRate);
    const endIdx = Math.floor(bounds.endSec * decoded.sampleRate);
    const trimmed = enhanced.subarray(startIdx, endIdx);
    const compact16k = resampleMonoLinear(trimmed, decoded.sampleRate, FALLBACK_SAMPLE_RATE);
    const encodedCompact = encodeSamplesToWavDataUrl(
      compact16k,
      FALLBACK_SAMPLE_RATE,
      0,
      compact16k.length / FALLBACK_SAMPLE_RATE,
      true,
      1
    );
    if (encodedCompact.dataUrl.length <= MAX_AUDIO_DATA_URL_LENGTH) {
      return encodedCompact;
    }

    return encodeSamplesToWavDataUrl(
      compact16k,
      FALLBACK_SAMPLE_RATE,
      0,
      5.5,
      true,
      1
    );
  } catch {
    const raw = await blobToRawDataUrl(blob);
    if (raw.length > MAX_AUDIO_DATA_URL_LENGTH) {
      throw new Error('AUDIO_TOO_LARGE');
    }
    return { dataUrl: raw, durationSec: 0 };
  }
}
