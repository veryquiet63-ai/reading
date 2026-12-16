import { CustomAudioKind } from '../types/reading';

let audioContext: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;

export const MAX_AUDIO_DATA_URL_LENGTH = 350000;
const TARGET_SAMPLE_RATE = 16000;
const MAX_CLIP_SECONDS = 6.5;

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

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export function playSyllableChime(stepIndex = 0, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const freq = PENTATONIC_FREQS[Math.abs(stepIndex) % PENTATONIC_FREQS.length];
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.25);
}

export function playRevealChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [659.25, 880.0];
  notes.forEach((freq, idx) => {
    const now = ctx.currentTime + idx * 0.08;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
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

export function hasKhmerSpeechVoice(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const voices = window.speechSynthesis.getVoices();
  return voices.some((v) => v.lang.toLowerCase().startsWith('km'));
}

export function stopSpeaking(): void {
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
    window.speechSynthesis.cancel();
  }
}

function speakViaSynthesis(text: string, rate = 0.85): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  const khmerVoice = voices.find((v) => v.lang.toLowerCase().startsWith('km'));
  if (!khmerVoice) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = khmerVoice;
  utterance.lang = 'km-KH';
  utterance.rate = rate;
  utterance.pitch = 1.05;
  window.speechSynthesis.speak(utterance);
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
  customAudioDataUrl?: string
): void {
  if (!enabled || typeof window === 'undefined') return;
  stopSpeaking();

  if (customAudioDataUrl) {
    const playbackRate = rate < 0.8 ? 0.88 : rate > 0.95 ? 1.1 : 1.0;
    const started = playCustomAudioDataUrl(customAudioDataUrl, playbackRate);
    if (started) return;
  }

  speakViaSynthesis(text, rate);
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

function resampleMono(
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

  const resampled = resampleMono(mono, audioBuffer.sampleRate, TARGET_SAMPLE_RATE);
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

  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }

  const adaptiveThreshold = Math.max(0.008, Math.min(threshold, peak * 0.12));
  let firstActive = -1;
  let lastActive = -1;

  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) >= adaptiveThreshold) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }

  if (firstActive === -1 || lastActive <= firstActive) {
    return { startSec: 0, endSec: Math.min(MAX_CLIP_SECONDS, totalSec) };
  }

  const padSamples = Math.floor(sampleRate * 0.12);
  const startIdx = Math.max(0, firstActive - padSamples);
  const endIdx = Math.min(samples.length, lastActive + padSamples);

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

  const slice = samples.subarray(startIdx, endIdx);
  let peak = 0;
  for (let i = 0; i < slice.length; i++) {
    const abs = Math.abs(slice[i]);
    if (abs > peak) peak = abs;
  }

  let autoGain = 1;
  if (normalizeGain && peak > 0.01 && peak < 0.72) {
    autoGain = Math.min(3.5, 0.78 / peak);
  }
  const totalGain = autoGain * manualGainMultiplier;

  const dataByteLength = slice.length * 2;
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
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < slice.length; i++) {
    const scaled = Math.max(-1, Math.min(1, slice[i] * totalGain));
    const int16 = scaled < 0 ? scaled * 0x8000 : scaled * 0x7fff;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  const base64 = uint8ToBase64(new Uint8Array(buffer));
  return {
    dataUrl: `data:audio/wav;base64,${base64}`,
    durationSec: slice.length / sampleRate,
  };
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
    const bounds = findSpeechBounds(decoded.samples, decoded.sampleRate);
    const encoded = encodeSamplesToWavDataUrl(
      decoded.samples,
      decoded.sampleRate,
      bounds.startSec,
      bounds.endSec,
      true,
      1
    );
    if (encoded.dataUrl.length <= MAX_AUDIO_DATA_URL_LENGTH) {
      return encoded;
    }
    // Trim slightly shorter if near max length
    return encodeSamplesToWavDataUrl(
      decoded.samples,
      decoded.sampleRate,
      bounds.startSec,
      bounds.startSec + 5.5,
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
