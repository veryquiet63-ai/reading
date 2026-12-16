import React from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { AudioMode } from '../types/reading';

interface AudioModeControlProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  compact?: boolean;
}

const MODE_OPTIONS: {
  id: AudioMode;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'both', label: 'សំឡេង + ភ្លេង', shortLabel: 'សំឡេង + ភ្លេង' },
  { id: 'voice', label: 'សំឡេងអានតែប៉ុណ្ណោះ', shortLabel: 'សំឡេងអាន' },
  { id: 'chime', label: 'ឮភ្លេង អត់ឮសំឡេង', shortLabel: 'ភ្លេងអត់សំឡេង' },
  { id: 'mute', label: 'បិទទាំងអស់', shortLabel: 'បិទ' },
];

export const AudioModeControl: React.FC<AudioModeControlProps> = ({
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  compact = false,
}) => {
  return (
    <div className={compact ? 'flex flex-wrap items-center gap-2' : 'space-y-2.5'}>
      <div
        className={`grid ${
          compact ? 'grid-cols-2 sm:flex sm:flex-wrap' : 'grid-cols-2'
        } gap-1.5 p-1 bg-stone-100 rounded-xl`}
        role="group"
        aria-label="របៀបសំឡេង និងភ្លេង"
      >
        {MODE_OPTIONS.map((opt) => {
          const active = audioMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChangeAudioMode(opt.id)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                active
                  ? opt.id === 'chime'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : opt.id === 'mute'
                    ? 'bg-stone-800 text-white shadow-xs'
                    : 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {opt.id === 'chime' ? (
                <Music className="w-3.5 h-3.5 shrink-0" />
              ) : opt.id === 'mute' ? (
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{compact ? opt.shortLabel : opt.label}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-pressed={bgMusicEnabled}
        onClick={onToggleBgMusic}
        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
          compact ? '' : 'w-full'
        } ${
          bgMusicEnabled
            ? 'bg-purple-50 border-purple-300 text-purple-800'
            : 'bg-white border-stone-200 text-stone-700 hover:border-purple-300 hover:text-purple-700'
        }`}
      >
        <Music className="w-3.5 h-3.5 shrink-0" />
        <span>{bgMusicEnabled ? 'កំពុងបើកភ្លេងកំដរ (ចុចបិទ)' : 'បើកភ្លេងកំដរស្រទន់'}</span>
      </button>
    </div>
  );
};
