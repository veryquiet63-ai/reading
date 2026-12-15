import React, { useState } from 'react';
import { Check, ImagePlus, PlusCircle, RotateCcw, Trash2, Wand2 } from 'lucide-react';
import { PictureId, ReadingLesson, VocabCategory, VocabItem } from '../types/reading';
import { playSuccessFanfare } from '../utils/audio';
import { PictureIllustration } from './PictureIllustration';
import { PromptImageStudio } from './PromptImageStudio';

interface LessonBuilderProps {
  soundEnabled: boolean;
  vocabList: VocabItem[];
  vocabMap: Record<string, VocabItem>;
  builtInIds: Set<string>;
  onImportVocabItems: (
    items: {
      word: string;
      category: VocabCategory;
      imageDataUrl: string;
      replaceExistingId?: string;
    }[]
  ) => void;
  onRemoveCustomVocab: (id: string) => void;
  onCreateLesson: (lesson: ReadingLesson) => void;
}

const PRESET_SUBJECTS = ['ខា', 'កិ', 'ចា', 'កា', 'តា', 'បា', 'មី'];
const PRESET_VERBS = ['ឆា', 'ទិញ', 'រក', 'ញ៉ាំ', 'មើល'];

export const LessonBuilder: React.FC<LessonBuilderProps> = ({
  soundEnabled,
  vocabList,
  vocabMap,
  builtInIds,
  onImportVocabItems,
  onRemoveCustomVocab,
  onCreateLesson,
}) => {
  const [subject, setSubject] = useState('ចា');
  const [verb, setVerb] = useState('ឆា');
  const [selectedPictures, setSelectedPictures] = useState<PictureId[]>([
    'bok_choy',
    'shrimp',
    'noodles',
    'rice',
  ]);
  const [studioMode, setStudioMode] = useState<'closed' | 'export' | 'import'>('closed');
  const [errorMsg, setErrorMsg] = useState('');
  const [importNotice, setImportNotice] = useState('');

  const cleanSubject = subject.trim() || 'ខា';
  const cleanVerb = verb.trim() || 'ឆា';

  const togglePicture = (id: PictureId) => {
    setErrorMsg('');
    setSelectedPictures((prev) => {
      if (prev.includes(id)) {
        return prev.filter((p) => p !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPictures.length === 0) {
      setErrorMsg('សូមជ្រើសរើសរូបភាពយ៉ាងតិច ១ សម្រាប់មេរៀន។');
      return;
    }

    const id = `custom-${Date.now()}`;
    const newLesson: ReadingLesson = {
      id,
      title: `${cleanSubject} ${cleanSubject}`,
      subtitle: `មេរៀនបង្កើតថ្មី · ${selectedPictures.length} ជួរ`,
      isCustom: true,
      rows: selectedPictures.map((picId, idx) => ({
        id: `${id}-row-${idx}`,
        syllables: [cleanSubject, cleanSubject, cleanVerb],
        pictureId: picId,
      })),
    };

    playSuccessFanfare(soundEnabled);
    onCreateLesson(newLesson);
  };

  return (
    <form
      onSubmit={handleSave}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left Configuration Form (7 cols) */}
      <section className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-7 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
            បង្កើតទំព័រអានរូបភាពផ្ទាល់ខ្លួន
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            គ្រូបង្រៀន ឬ ឪពុកម្ដាយ អាចជ្រើសរើសព្យាង្គ និង រូបភាព ៤ ដើម្បីឱ្យកូនអានសប្បាយ
          </p>
        </div>

        {/* Subject Syllable */}
        <div className="space-y-3">
          <label
            htmlFor="subject-input"
            className="block text-sm font-bold text-stone-800"
          >
            ១. ព្យាង្គគោល (ឧទាហរណ៍៖ ខា, កិ, ចា)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_SUBJECTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`px-3.5 py-2 rounded-xl font-khmer-textbook text-xl font-bold border transition-colors ${
                  subject === s
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-white text-stone-800 border-stone-200 hover:border-pink-300'
                }`}
              >
                {s}
              </button>
            ))}
            <input
              id="subject-input"
              type="text"
              maxLength={8}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="វាយព្យាង្គ..."
              className="w-28 px-3 py-2 rounded-xl border border-stone-300 font-khmer-textbook text-lg font-bold text-stone-900 focus:outline-none focus:border-pink-500"
            />
          </div>
        </div>

        {/* Action Verb */}
        <div className="space-y-3">
          <label
            htmlFor="verb-input"
            className="block text-sm font-bold text-stone-800"
          >
            ២. ពាក្យកិរិយាសព្ទ (ឧទាហរណ៍៖ ឆា, ទិញ, រក)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_VERBS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVerb(v)}
                className={`px-3.5 py-2 rounded-xl font-khmer-textbook text-lg font-bold border transition-colors ${
                  verb === v
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-800 border-stone-200 hover:border-stone-400'
                }`}
              >
                {v}
              </button>
            ))}
            <input
              id="verb-input"
              type="text"
              maxLength={10}
              value={verb}
              onChange={(e) => setVerb(e.target.value)}
              placeholder="វាយពាក្យ..."
              className="w-32 px-3 py-2 rounded-xl border border-stone-300 font-khmer-textbook text-lg font-bold text-stone-900 focus:outline-none focus:border-stone-700"
            />
          </div>
        </div>

        {/* Section 3: Picture Gallery Picker + AI Prompt Export / Batch Import */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-stone-800">
              ៣. ជ្រើសរើសរូបភាពតំណាងពាក្យ (រហូតដល់ ៤ រូប)
            </span>
            <span className="text-xs font-semibold text-pink-700 tabular-nums">
              បានជ្រើស {selectedPictures.length} / 4
            </span>
          </div>

          {/* Export AI Prompt & Import Realistic Images Action Row */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setStudioMode((prev) => (prev === 'export' ? 'closed' : 'export'))
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                studioMode === 'export'
                  ? 'bg-pink-600 text-white border-pink-600'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>គំរូនាំចេញ Prompt ឱ្យ AI បង្កើតរូបដូចពិត</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setStudioMode((prev) => (prev === 'import' ? 'closed' : 'import'))
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                studioMode === 'import'
                  ? 'bg-pink-600 text-white border-pink-600'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>នាំចូលរូបភាពពី AI មកវិញ</span>
            </button>
          </div>

          {importNotice && (
            <p className="text-xs font-semibold text-emerald-700">{importNotice}</p>
          )}

          {studioMode !== 'closed' && (
            <PromptImageStudio
              initialTab={studioMode}
              existingVocab={vocabList}
              onImportComplete={(items) => {
                onImportVocabItems(items);
                playSuccessFanfare(soundEnabled);
                setImportNotice(`បាននាំចូលរូបភាពចំនួន ${items.length} រូបដោយជោគជ័យ!`);
                setStudioMode('closed');
              }}
              onClose={() => setStudioMode('closed')}
            />
          )}

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {vocabList.map((item) => {
              const isSelected = selectedPictures.includes(item.id);
              const isCustomItem = !builtInIds.has(item.id);
              const hasRealisticOverride = builtInIds.has(item.id) && Boolean(item.imageDataUrl);

              return (
                <div key={item.id} className="relative group">
                  <button
                    type="button"
                    onClick={() => togglePicture(item.id)}
                    className={`w-full p-2.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all ${
                      isSelected
                        ? 'bg-pink-50/70 border-pink-500 shadow-xs'
                        : 'bg-white border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-pink-600 text-white flex items-center justify-center z-10">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <PictureIllustration
                      id={item.id}
                      imageUrl={item.imageDataUrl}
                      alt={item.word}
                      className="w-14 h-14"
                    />
                    <span className="font-khmer-textbook text-sm font-bold text-stone-800 truncate max-w-full">
                      {item.word}
                    </span>
                  </button>

                  {(isCustomItem || hasRealisticOverride) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCustomItem) {
                          setSelectedPictures((prev) => prev.filter((id) => id !== item.id));
                        }
                        onRemoveCustomVocab(item.id);
                      }}
                      title={isCustomItem ? 'លុបរូបភាពនាំចូលនេះ' : 'ស្ដាររូបដើមវិញ'}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-white/95 border border-stone-200 text-stone-500 hover:text-rose-600 flex items-center justify-center shadow-xs transition-opacity z-10"
                    >
                      {isCustomItem ? (
                        <Trash2 className="w-3 h-3" />
                      ) : (
                        <RotateCcw className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-pink-600 text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>រក្សាទុក និង អានមេរៀននេះ</span>
          </button>
        </div>
      </section>

      {/* Right Live Sheet Preview (5 cols) */}
      <aside className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-stone-100 pb-4">
          <span className="text-xs font-bold text-stone-500">ទិដ្ឋភាពមេរៀនសាកល្បង</span>
          <span className="font-khmer-textbook text-2xl font-bold text-[#E11D74]">
            {cleanSubject} {cleanSubject}
          </span>
        </div>

        {selectedPictures.length === 0 ? (
          <p className="text-sm text-stone-400 py-12 text-center">
            សូមជ្រើសរើសរូបភាពពីបញ្ជីខាងឆ្វេង
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {selectedPictures.map((picId, idx) => {
              const vocab = vocabMap[picId];
              if (!vocab) return null;
              return (
                <div
                  key={`${picId}-${idx}`}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="font-khmer-textbook text-2xl sm:text-3xl font-bold text-stone-900 flex items-center gap-2.5">
                    <span>{cleanSubject}</span>
                    <span>{cleanSubject}</span>
                    <span>{cleanVerb}</span>
                  </div>
                  <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5">
                    <PictureIllustration
                      id={picId}
                      imageUrl={vocab.imageDataUrl}
                      alt={vocab.word}
                      className="w-12 h-12"
                    />
                    <span className="text-xs font-semibold text-stone-500">
                      ({vocab.word})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </form>
  );
};
