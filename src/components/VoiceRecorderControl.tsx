import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Mic,
  Scissors,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  decodeAudioToMono,
  DecodedAudioClip,
  encodeSamplesToWavDataUrl,
  enhanceSpeechSamples,
  getSupportedAudioMimeType,
  MAX_AUDIO_DATA_URL_LENGTH,
  playCustomAudioDataUrl,
  processAudioBlobToDataUrl,
  speakKhmerText,
  stopSpeaking,
} from '../utils/audio';

interface VoiceRecorderControlProps {
  wordLabel: string;
  audioDataUrl?: string;
  onChange: (nextAudioDataUrl: string | undefined) => void;
  compact?: boolean;
}

const MAX_RECORDING_MS = 6000;

export const VoiceRecorderControl: React.FC<VoiceRecorderControlProps> = ({
  wordLabel,
  audioDataUrl,
  onChange,
  compact = false,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // Expandable Trim / Volume / Clarity Editor State
  const [showEditor, setShowEditor] = useState(false);
  const [decodedClip, setDecodedClip] = useState<DecodedAudioClip | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [gainBoost, setGainBoost] = useState(1);
  const [clarityEnhance, setClarityEnhance] = useState(true);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecordingHandles = () => {
    if (meterRafRef.current !== null) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (meterCtxRef.current) {
      meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    setMicLevel(0);

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecordingHandles();
    };
  }, []);

  // Close trim editor if audio was deleted externally or switched card
  useEffect(() => {
    if (!audioDataUrl) {
      setShowEditor(false);
      setDecodedClip(null);
    }
  }, [audioDataUrl]);

  const startLiveMicMeter = (stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      meterCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!meterCtxRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sq += norm * norm;
        }
        const rms = Math.sqrt(sq / data.length);
        setMicLevel(Math.min(1, rms * 4.2));
        meterRafRef.current = window.requestAnimationFrame(updateMeter);
      };
      meterRafRef.current = window.requestAnimationFrame(updateMeter);
    } catch {
      // Ignore optional meter failures on restricted browsers
    }
  };

  const handleStartRecording = async () => {
    if (isRecording || isProcessing) return;
    setErrorMsg('');
    stopSpeaking();
    setIsPlaying(false);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('ឧបករណ៍នេះមិនគាំទ្រការថតសំឡេងផ្ទាល់ទេ — សូមបញ្ចូលឯកសារសំឡេងជំនួស។');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: { ideal: 48000 },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      streamRef.current = stream;
      chunksRef.current = [];
      startLiveMicMeter(stream);

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128000 })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const recordedType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedType });
        cleanupRecordingHandles();
        setIsRecording(false);
        setElapsedMs(0);

        if (blob.size < 200) {
          setErrorMsg('សំឡេងខ្លីពេក ឬមិនមានសំឡេង — សូមព្យាយាមថតម្ដងទៀត។');
          return;
        }

        setIsProcessing(true);
        try {
          const processed = await processAudioBlobToDataUrl(blob);
          onChange(processed.dataUrl);
          setDecodedClip(null);
          setShowEditor(false);
        } catch {
          setErrorMsg('មិនអាចរក្សាទុកសំឡេងបានទេ សូមថតឱ្យខ្លីជាង ៦ វិនាទី។');
        } finally {
          setIsProcessing(false);
        }
      };

      recorder.start(100);
      setIsRecording(true);
      setElapsedMs(0);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startedAt);
      }, 100);

      autoStopRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, MAX_RECORDING_MS);
    } catch {
      cleanupRecordingHandles();
      setIsRecording(false);
      setErrorMsg('មិនមានសិទ្ធិប្រើមីក្រូហ្វូន — សូមអនុញ្ញាតមីក្រូហ្វូន ឬបញ្ចូលឯកសារសំឡេងជំនួស។');
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      cleanupRecordingHandles();
      setIsRecording(false);
    }
  };

  const handleUploadAudioFile = async (file: File) => {
    setErrorMsg('');
    if (!file.type.startsWith('audio/')) {
      setErrorMsg('សូមជ្រើសរើសឯកសារសំឡេង (MP3, WAV, M4A, WebM)។');
      return;
    }

    setIsProcessing(true);
    try {
      const processed = await processAudioBlobToDataUrl(file);
      if (processed.dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
        setErrorMsg('ឯកសារសំឡេងធំពេក (សូមប្រើសំឡេងក្រោម ៦ វិនាទី)។');
        return;
      }
      onChange(processed.dataUrl);
      setDecodedClip(null);
      setShowEditor(false);
    } catch {
      setErrorMsg('ឯកសារសំឡេងនេះធំពេក ឬមិនអាចបើកបានទេ (សូមប្រើសំឡេងខ្លីក្រោម ៦ វិនាទី)។');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePlayPreview = () => {
    if (isPlaying) {
      stopSpeaking();
      setIsPlaying(false);
      return;
    }

    if (audioDataUrl) {
      setIsPlaying(true);
      playCustomAudioDataUrl(audioDataUrl, 1, () => {
        setIsPlaying(false);
      });
    } else if (wordLabel.trim()) {
      speakKhmerText(wordLabel.trim(), true);
    }
  };

  const handleOpenEditor = async () => {
    if (!audioDataUrl) return;
    if (showEditor) {
      setShowEditor(false);
      return;
    }
    setErrorMsg('');
    setIsProcessing(true);
    try {
      const clip = await decodeAudioToMono(audioDataUrl);
      setDecodedClip(clip);
      setTrimStart(0);
      setTrimEnd(Number(clip.durationSec.toFixed(2)));
      setGainBoost(1);
      setClarityEnhance(true);
      setShowEditor(true);
    } catch {
      setErrorMsg('មិនអាចកែប្រវែងឯកសារសំឡេងនេះបានទេ (សូមថតសំឡេងថ្មី)។');
    } finally {
      setIsProcessing(false);
    }
  };

  const buildEditedDataUrl = async (): Promise<string | null> => {
    if (!decodedClip) return null;
    const safeEnd = Math.max(trimStart + 0.2, trimEnd);
    let workingSamples = decodedClip.samples;
    if (clarityEnhance) {
      workingSamples = await enhanceSpeechSamples(
        decodedClip.samples,
        decodedClip.sampleRate
      );
    }
    const { dataUrl } = encodeSamplesToWavDataUrl(
      workingSamples,
      decodedClip.sampleRate,
      trimStart,
      safeEnd,
      clarityEnhance,
      gainBoost
    );
    return dataUrl;
  };

  const handlePreviewEdited = async () => {
    const editedUrl = await buildEditedDataUrl();
    if (!editedUrl) return;
    setIsPlaying(true);
    playCustomAudioDataUrl(editedUrl, 1, () => setIsPlaying(false));
  };

  const handleApplyTrim = async () => {
    const editedUrl = await buildEditedDataUrl();
    if (!editedUrl || editedUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
      setErrorMsg('សំឡេងវែងពេក សូមកាត់ឱ្យខ្លីបន្តិចទៀត។');
      return;
    }
    onChange(editedUrl);
    setShowEditor(false);
    setDecodedClip(null);
  };

  const elapsedSecondsLabel = `${(elapsedMs / 1000).toFixed(1)} វិ`;

  return (
    <div className="space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleUploadAudioFile(file);
            e.target.value = '';
          }
        }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {isRecording ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStopRecording}
              className={`${
                compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-xs'
              } rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap`}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="tabular-nums">ឈប់ថត ({elapsedSecondsLabel})</span>
            </button>

            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200"
              aria-label="កម្រិតសំឡេងមីក្រូហ្វូន"
            >
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse shrink-0" />
              <div className="w-16 h-2 rounded-full bg-rose-200/80 overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-[width] duration-75"
                  style={{ width: `${Math.max(8, Math.round(micLevel * 100))}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleStartRecording}
            className={`${
              compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-xs'
            } rounded-lg border font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 ${
              audioDataUrl
                ? 'bg-white border-stone-300 text-stone-700 hover:border-pink-400 hover:text-pink-700'
                : 'bg-pink-50 border-pink-200 text-pink-800 hover:bg-pink-100'
            }`}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isProcessing
                ? 'កំពុងរៀបចំ...'
                : audioDataUrl
                ? 'ថតម្ដងទៀត'
                : 'ថតសំឡេង'}
            </span>
          </button>
        )}

        {audioDataUrl && !isRecording && (
          <>
            <button
              type="button"
              onClick={handlePlayPreview}
              className={`${
                compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-xs'
              } rounded-lg border font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                isPlaying
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isPlaying ? 'កំពុងស្ដាប់' : 'ស្ដាប់'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenEditor}
              title="កាត់ត ឬ បង្កើនសំឡេង"
              className={`${
                compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-xs'
              } rounded-lg border font-semibold transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                showEditor
                  ? 'bg-stone-900 border-stone-900 text-white'
                  : 'bg-white border-stone-300 text-stone-700 hover:border-stone-400'
              }`}
            >
              <Scissors className="w-3.5 h-3.5 shrink-0" />
              <span>កែសំឡេង</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setIsPlaying(false);
                onChange(undefined);
              }}
              title="លុបសំឡេងដែលបានថត"
              aria-label="លុបសំឡេង"
              className={`${
                compact ? 'min-h-[34px] px-2 py-1' : 'min-h-[38px] px-2.5 py-1.5'
              } rounded-lg border border-stone-200 bg-white text-stone-500 hover:text-rose-600 hover:border-rose-300 transition-colors inline-flex items-center justify-center`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {!isRecording && (
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            title="បញ្ចូលឯកសារសំឡេងពីម៉ាស៊ីន"
            className={`${
              compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-xs'
            } rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-stone-400 font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60`}
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>{compact ? 'ឯកសារ' : 'បញ្ចូលសំឡេង'}</span>
          </button>
        )}
      </div>

      {!audioDataUrl && !isRecording && (
        <p className="text-[11px] text-stone-500">
          ថតសំឡេងអានពាក្យ «{wordLabel || '...'}» ឱ្យត្រូវតាមរូបភាព (អតិបរមា ៦ វិនាទី)
        </p>
      )}

      {showEditor && decodedClip && (
        <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-stone-700 font-semibold">
            <span>កាត់កែប្រវែងសំឡេង ({wordLabel || 'ពាក្យ'})</span>
            <span className="tabular-nums text-stone-500">
              ប្រវែង៖ {Math.max(0.2, trimEnd - trimStart).toFixed(2)} វិ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 block">
              <span className="text-[11px] text-stone-600 flex justify-between tabular-nums">
                <span>កាត់ផ្នែកដើម</span>
                <span>{trimStart.toFixed(2)}s</span>
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, Number((decodedClip.durationSec - 0.25).toFixed(2)))}
                step={0.05}
                value={trimStart}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setTrimStart(nextStart);
                  if (trimEnd - nextStart < 0.25) {
                    setTrimEnd(Math.min(decodedClip.durationSec, nextStart + 0.25));
                  }
                }}
                className="w-full accent-pink-600"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] text-stone-600 flex justify-between tabular-nums">
                <span>កាត់ផ្នែកចុង</span>
                <span>{trimEnd.toFixed(2)}s</span>
              </span>
              <input
                type="range"
                min={Math.min(decodedClip.durationSec, trimStart + 0.25)}
                max={Number(decodedClip.durationSec.toFixed(2))}
                step={0.05}
                value={trimEnd}
                onChange={(e) => setTrimEnd(Number(e.target.value))}
                className="w-full accent-pink-600"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={clarityEnhance}
                onClick={() => setClarityEnhance((prev) => !prev)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors inline-flex items-center gap-1 ${
                  clarityEnhance
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>សំឡេងច្បាស់ &amp; កាត់រំខាន</span>
              </button>

              <span className="text-[11px] text-stone-600 font-medium ml-1">កម្រិត៖</span>
              {[1, 1.35, 1.75].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setGainBoost(lvl)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    gainBoost === lvl
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {lvl === 1 ? 'ធម្មតា' : lvl === 1.35 ? 'ឮល្មម' : 'ឮខ្លាំង'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePreviewEdited}
                className="px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-800 font-semibold hover:bg-stone-200 inline-flex items-center gap-1"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>សាកស្ដាប់</span>
              </button>
              <button
                type="button"
                onClick={handleApplyTrim}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>អនុវត្ត</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
      )}
    </div>
  );
};
