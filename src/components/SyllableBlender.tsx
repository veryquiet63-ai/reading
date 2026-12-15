import React, { useState } from 'react';
import { BookOpen, Plus, Volume2 } from 'lucide-react';
import { CORE_CONSONANTS, CORE_VOWELS } from '../data/khmerLessons';
import { playRevealChime, playSyllableChime, speakKhmerText } from '../utils/audio';

interface SyllableBlenderProps {
  soundEnabled: boolean;
}

export const SyllableBlender: React.FC<SyllableBlenderProps> = ({ soundEnabled }) => {
  const [selectedConsonant, setSelectedConsonant] = useState('ក');
  const [selectedVowel, setSelectedVowel] = useState('ា');
  const [pulseResult, setPulseResult] = useState(false);
  const [showSampleChart, setShowSampleChart] = useState(false);

  const combinedSyllable = `${selectedConsonant}${selectedVowel}`;
  const chartConsonants = CORE_CONSONANTS.slice(0, 4); // ក, ខ, ច, ឆ (matching Image 3)

  const triggerBlend = (consonant: string, vowel: string) => {
    setSelectedConsonant(consonant);
    setSelectedVowel(vowel);
    setPulseResult(true);
    playRevealChime(soundEnabled);
    speakKhmerText(`${consonant}${vowel}`, soundEnabled);
    window.setTimeout(() => setPulseResult(false), 320);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start">
      {/* Left Interactive Blender & 2-Column Textbook Chart */}
      <section className="md:col-span-7 lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-5 sm:p-7 space-y-8 shadow-sm">
        {/* Live Interactive Blending Equation */}
        <div className="border-b border-stone-100 pb-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                ផ្គុំព្យញ្ជនៈ និង ស្រៈ
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                ចុចជ្រើសរើសព្យញ្ជនៈ (ពណ៌ខៀវ) រួចផ្គុំជាមួយស្រៈ (ពណ៌ស្វាយ)
              </p>
            </div>
            <button
              type="button"
              onClick={() => triggerBlend(selectedConsonant, selectedVowel)}
              className="px-4 py-2 rounded-xl bg-amber-500 text-stone-950 text-xs font-semibold hover:bg-amber-400 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>អានព្យាង្គនេះ</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 py-6 bg-stone-50/70 border border-stone-200/80 rounded-2xl px-4">
            <button
              type="button"
              onClick={() => {
                playSyllableChime(0, soundEnabled);
                speakKhmerText(selectedConsonant, soundEnabled);
              }}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border border-blue-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8] hover:border-blue-400 transition-transform active:scale-95"
              title="ព្យញ្ជនៈ"
            >
              {selectedConsonant}
            </button>

            <Plus className="w-6 h-6 text-stone-400 shrink-0" />

            <button
              type="button"
              onClick={() => {
                playSyllableChime(2, soundEnabled);
                speakKhmerText(selectedVowel, soundEnabled);
              }}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border border-purple-200 flex items-center justify-center font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#7E22CE] hover:border-purple-400 transition-transform active:scale-95"
              title="ស្រៈ"
            >
              ◌{selectedVowel}
            </button>

            <span className="text-2xl font-bold text-stone-400 select-none">=</span>

            <button
              type="button"
              onClick={() => triggerBlend(selectedConsonant, selectedVowel)}
              className={`min-w-[112px] h-24 sm:h-28 px-6 rounded-2xl bg-white border-2 border-amber-300 shadow-sm flex items-center justify-center font-khmer-textbook text-5xl sm:text-6xl font-bold transition-transform hover:scale-105 ${
                pulseResult ? 'animate-gentle-pop bg-amber-50' : ''
              }`}
              aria-label={`ព្យាង្គផ្គុំ ${combinedSyllable}`}
            >
              <span className="text-[#1D4ED8]">{selectedConsonant}</span>
              <span className="text-[#7E22CE]">{selectedVowel}</span>
            </button>
          </div>
        </div>

        {/* 2-Column Reference Table matching Image 3 */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-stone-900">
              តារាងផ្គុំអក្សរគំរូ (ព្យញ្ជនៈ + ស្រៈ {selectedVowel})
            </h2>
            <span className="text-xs text-stone-500">ចុចលើជួរនីមួយៗដើម្បីអាន</span>
          </div>

          <div className="max-w-md mx-auto border border-stone-200 rounded-2xl overflow-hidden bg-white">
            {/* Table Header */}
            <div className="grid grid-cols-2 border-b-2 border-stone-800 bg-stone-50/50">
              <div className="py-4 text-center text-xs font-semibold text-stone-500 border-r-2 border-stone-800">
                ព្យញ្ជនៈ
              </div>
              <div className="py-3 text-center font-khmer-textbook text-3xl sm:text-4xl font-bold text-[#7E22CE]">
                {selectedVowel}
              </div>
            </div>

            {/* 4 Core Rows: ក, ខ, ច, ឆ */}
            {chartConsonants.map((c, idx) => {
              const isRowSelected = c.char === selectedConsonant;
              return (
                <button
                  key={c.char}
                  type="button"
                  onClick={() => triggerBlend(c.char, selectedVowel)}
                  className={`w-full grid grid-cols-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    idx < chartConsonants.length - 1 ? 'border-b-2 border-stone-800' : ''
                  } ${
                    isRowSelected
                      ? 'bg-amber-50/90'
                      : 'hover:bg-stone-50'
                  }`}
                >
                  <div className="py-4 border-r-2 border-stone-800 font-khmer-textbook text-4xl sm:text-5xl font-bold text-[#1D4ED8]">
                    {c.char}
                  </div>
                  <div className="py-4 font-khmer-textbook text-4xl sm:text-5xl font-bold">
                    <span className="text-[#1D4ED8]">{c.char}</span>
                    <span className="text-[#7E22CE]">{selectedVowel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Consonant & Vowel Selection Deck */}
      <aside className="md:col-span-5 lg:col-span-4 space-y-5">
        {/* Consonant Picker */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-stone-900">ជ្រើសរើសព្យញ្ជនៈ</h2>
          <div className="grid grid-cols-4 gap-2">
            {CORE_CONSONANTS.map((c) => {
              const active = c.char === selectedConsonant;
              return (
                <button
                  key={c.char}
                  type="button"
                  onClick={() => triggerBlend(c.char, selectedVowel)}
                  className={`py-3 rounded-xl font-khmer-textbook text-2xl font-bold border transition-all ${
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

        {/* Vowel Picker */}
        <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-stone-900">ជ្រើសរើសស្រៈ</h2>
          <div className="grid grid-cols-4 gap-2">
            {CORE_VOWELS.map((v) => {
              const active = v.char === selectedVowel;
              return (
                <button
                  key={v.char}
                  type="button"
                  onClick={() => triggerBlend(selectedConsonant, v.char)}
                  className={`py-3 rounded-xl font-khmer-textbook text-2xl font-bold border transition-all ${
                    active
                      ? 'bg-purple-700 text-white border-purple-700 shadow-sm scale-[1.03]'
                      : 'bg-white text-[#7E22CE] border-stone-200 hover:border-purple-300 hover:bg-purple-50/40'
                  }`}
                >
                  ◌{v.char}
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
