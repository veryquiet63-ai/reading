import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Mic,
  Pencil,
  Play,
  PlusCircle,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AudioInspectorLaunch,
  AudioInspectorScope,
  AudioMode,
  CustomAudioItem,
  PictureId,
  ReadingLesson,
  VocabCategory,
  VocabItem,
} from '../types/reading';
import {
  isChimeModeEnabled,
  isVoiceModeEnabled,
  playRevealChime,
  playSuccessFanfare,
  playSyllableChime,
  speakKhmerText,
  stopSpeaking,
  toCustomAudioId,
} from '../utils/audio';
import { AudioModeControl } from './AudioModeControl';
import { compressImageToDataUrl } from '../utils/imageImport';
import { PictureIllustration } from './PictureIllustration';
import { PromptImageStudio } from './PromptImageStudio';
import { VoiceRecorderControl } from './VoiceRecorderControl';

interface LessonBuilderProps {
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  bgMusicEnabled: boolean;
  onToggleBgMusic: () => void;
  vocabList: VocabItem[];
  vocabMap: Record<string, VocabItem>;
  customAudioMap: Record<string, CustomAudioItem>;
  builtInIds: Set<string>;
  hasModifiedDefaults: boolean;
  onImportVocabItems: (
    items: {
      word: string;
      category: VocabCategory;
      imageDataUrl: string;
      audioDataUrl?: string;
      replaceExistingId?: string;
    }[]
  ) => void;
  onUpdateVocabItem: (item: VocabItem) => void;
  onDeleteVocabItem: (id: string) => void;
  onResetBuiltInVocabItem: (id: string) => void;
  onRestoreAllDefaults: () => void;
  onCreateLesson: (lesson: ReadingLesson) => void;
  onOpenAudioInspector: (target?: AudioInspectorScope | AudioInspectorLaunch) => void;
}

const PRESET_SUBJECTS = ['ខា', 'កិ', 'ចា', 'កា', 'តា', 'បា', 'មី'];
const PRESET_VERBS = ['ឆា', 'ទិញ', 'រក', 'ញ៉ាំ', 'មើល'];
const CATEGORIES: VocabCategory[] = [
  'បន្លែ',
  'ម្ហូប',
  'ផ្លែឈើ',
  'អាហារ',
  'សត្វ',
  'វត្ថុ',
  'ផ្សេងៗ',
];

export const LessonBuilder: React.FC<LessonBuilderProps> = ({
  audioMode,
  onChangeAudioMode,
  bgMusicEnabled,
  onToggleBgMusic,
  vocabList,
  vocabMap,
  customAudioMap,
  builtInIds,
  hasModifiedDefaults,
  onImportVocabItems,
  onUpdateVocabItem,
  onDeleteVocabItem,
  onResetBuiltInVocabItem,
  onRestoreAllDefaults,
  onCreateLesson,
  onOpenAudioInspector,
}) => {
  const voiceEnabled = isVoiceModeEnabled(audioMode);
  const chimeEnabled = isChimeModeEnabled(audioMode);

  const [subject, setSubject] = useState('ចា');
  const [verb, setVerb] = useState('ឆា');
  const [selectedPictures, setSelectedPictures] = useState<PictureId[]>([
    'bok_choy',
    'shrimp',
    'noodles',
    'rice',
  ]);
  const [studioMode, setStudioMode] = useState<'closed' | 'export' | 'import'>('closed');
  const [manageMode, setManageMode] = useState(false);
  const [editingItem, setEditingItem] = useState<VocabItem | null>(null);
  const [editError, setEditError] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const [editAudioMode, setEditAudioMode] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [activePreviewToken, setActivePreviewToken] = useState<
    { rowIndex: number; tokenIndex: number } | 'title' | null
  >(null);

  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const previewTimersRef = useRef<number[]>([]);

  const cleanSubject = subject.trim() || 'ខា';
  const cleanVerb = verb.trim() || 'ឆា';

  const getSyllableAudio = (text: string): string | undefined =>
    customAudioMap[toCustomAudioId('syllable', text.trim())]?.audioDataUrl;

  const clearPreviewPlayback = () => {
    previewTimersRef.current.forEach((t) => window.clearTimeout(t));
    previewTimersRef.current = [];
    setActivePreviewToken(null);
    setIsPreviewPlaying(false);
    stopSpeaking();
  };

  useEffect(() => {
    return () => {
      previewTimersRef.current.forEach((t) => window.clearTimeout(t));
      previewTimersRef.current = [];
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    clearPreviewPlayback();
  }, [subject, verb, selectedPictures]);

  const previewSingleSyllable = (
    syl: string,
    stepIdx = 0,
    highlight?: { rowIndex: number; tokenIndex: number } | 'title'
  ) => {
    clearPreviewPlayback();
    if (highlight) {
      setActivePreviewToken(highlight);
    }
    const customAudio = getSyllableAudio(syl);
    if (chimeEnabled && (!voiceEnabled || !customAudio)) {
      playSyllableChime(stepIdx, true, voiceEnabled);
    }
    speakKhmerText(syl, voiceEnabled, 0.85, customAudio, 'syllable');

    if (highlight) {
      const t = window.setTimeout(() => {
        setActivePreviewToken(null);
      }, voiceEnabled && customAudio ? 850 : 520);
      previewTimersRef.current.push(t);
    }
  };

  const handleTapPreviewTitle = () => {
    const titleText = `${cleanSubject} ${cleanSubject}`;
    if (editAudioMode) {
      clearPreviewPlayback();
      onOpenAudioInspector({
        scope: 'syllable',
        focusKey: `syllable:${toCustomAudioId('syllable', titleText)}`,
        seedSyllables: [titleText, cleanSubject, cleanVerb],
      });
      return;
    }
    previewSingleSyllable(titleText, 0, 'title');
  };

  const handleTapPreviewSyllable = (
    rowIndex: number,
    tokenIndex: number,
    syl: string
  ) => {
    if (editAudioMode) {
      clearPreviewPlayback();
      onOpenAudioInspector({
        scope: 'syllable',
        focusKey: `syllable:${toCustomAudioId('syllable', syl)}`,
        seedSyllables: [`${cleanSubject} ${cleanSubject}`, cleanSubject, cleanVerb],
      });
      return;
    }
    previewSingleSyllable(syl, tokenIndex, { rowIndex, tokenIndex });
  };

  const handleTapPreviewPicture = (rowIndex: number, vocab: VocabItem) => {
    clearPreviewPlayback();
    if (editAudioMode) {
      onOpenAudioInspector({
        scope: 'word',
        focusKey: `word:${vocab.id}`,
      });
      return;
    }
    setActivePreviewToken({ rowIndex, tokenIndex: 3 });
    if (chimeEnabled && (!voiceEnabled || !vocab.audioDataUrl)) {
      playRevealChime(true, voiceEnabled);
    }
    speakKhmerText(vocab.word, voiceEnabled, 0.85, vocab.audioDataUrl);

    const t = window.setTimeout(() => {
      setActivePreviewToken((prev) =>
        prev && prev !== 'title' && prev.rowIndex === rowIndex && prev.tokenIndex === 3
          ? null
          : prev
      );
    }, voiceEnabled && vocab.audioDataUrl ? 1050 : 650);
    previewTimersRef.current.push(t);
  };

  const schedulePreviewRow = (
    rowIndex: number,
    picId: PictureId,
    startOffsetMs: number,
    isFinalRow: boolean
  ): number => {
    const stepMs = 560;
    const syllables = [cleanSubject, cleanSubject, cleanVerb];
    const vocab = vocabMap[picId];
    const pictureWaitMs =
      voiceEnabled && vocab?.audioDataUrl ? Math.max(stepMs, 1150) : stepMs;

    syllables.forEach((syl, idx) => {
      const customAudio = getSyllableAudio(syl);
      const t = window.setTimeout(() => {
        setActivePreviewToken({ rowIndex, tokenIndex: idx });
        if (chimeEnabled && (!voiceEnabled || !customAudio)) {
          playSyllableChime(idx, true, voiceEnabled);
        }
        speakKhmerText(syl, voiceEnabled, 0.88, customAudio, 'syllable');
      }, startOffsetMs + idx * stepMs);
      previewTimersRef.current.push(t);
    });

    const picTime = startOffsetMs + syllables.length * stepMs;
    if (vocab) {
      const tPic = window.setTimeout(() => {
        setActivePreviewToken({ rowIndex, tokenIndex: 3 });
        if (chimeEnabled && (!voiceEnabled || !vocab.audioDataUrl)) {
          playRevealChime(true, voiceEnabled);
        }
        speakKhmerText(vocab.word, voiceEnabled, 0.88, vocab.audioDataUrl);
      }, picTime);
      previewTimersRef.current.push(tPic);
    }

    if (isFinalRow) {
      const tEnd = window.setTimeout(() => {
        setActivePreviewToken(null);
        setIsPreviewPlaying(false);
        playSuccessFanfare(chimeEnabled);
      }, picTime + pictureWaitMs + 220);
      previewTimersRef.current.push(tEnd);
    }

    return syllables.length * stepMs + pictureWaitMs + 320;
  };

  const handlePlayPreviewRow = (rowIndex: number, picId: PictureId) => {
    clearPreviewPlayback();
    setIsPreviewPlaying(true);
    schedulePreviewRow(rowIndex, picId, 0, true);
  };

  const handlePlayAllPreview = () => {
    if (selectedPictures.length === 0) return;
    clearPreviewPlayback();
    setIsPreviewPlaying(true);
    let offset = 40;
    const validPics = selectedPictures.filter((picId) => Boolean(vocabMap[picId]));
    validPics.forEach((picId, idx) => {
      const isLast = idx === validPics.length - 1;
      offset += schedulePreviewRow(idx, picId, offset, isLast);
    });
  };

  const togglePicture = (id: PictureId) => {
    setErrorMsg('');
    const willAdd = !selectedPictures.includes(id);
    if (willAdd && vocabMap[id]) {
      const vocab = vocabMap[id];
      if (chimeEnabled && (!voiceEnabled || !vocab.audioDataUrl)) {
        playRevealChime(true, voiceEnabled);
      }
      speakKhmerText(vocab.word, voiceEnabled, 0.88, vocab.audioDataUrl);
    }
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

  const handleStartEdit = (item: VocabItem) => {
    setEditError('');
    setEditingItem({ ...item });
  };

  const handleEditImageUpload = async (file: File) => {
    if (!editingItem) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320);
      setEditingItem((prev) => (prev ? { ...prev, imageDataUrl: dataUrl } : null));
      setEditError('');
    } catch {
      setEditError('មិនអាចបើកឯកសាររូបភាពនេះបានទេ។');
    }
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    if (!editingItem.word.trim()) {
      setEditError('សូមបញ្ចូលពាក្យខ្មែរសម្រាប់រូបភាពនេះ។');
      return;
    }
    onUpdateVocabItem({
      ...editingItem,
      word: editingItem.word.trim(),
    });
    setNoticeMsg(`បានកែសម្រួល «${editingItem.word.trim()}» រួចរាល់!`);
    setEditingItem(null);
  };

  const handleDeleteCard = (item: VocabItem) => {
    setSelectedPictures((prev) => prev.filter((id) => id !== item.id));
    if (editingItem?.id === item.id) {
      setEditingItem(null);
    }
    onDeleteVocabItem(item.id);
    setNoticeMsg(`បានលុបរូប «${item.word}» ចេញពីបញ្ជី។`);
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

    clearPreviewPlayback();
    playSuccessFanfare(chimeEnabled);
    onCreateLesson(newLesson);
  };

  return (
    <form
      onSubmit={handleSave}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start"
    >
      {/* Left Configuration Form */}
      <section className="min-w-0 lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 sm:p-8 space-y-7 shadow-sm">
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
            {PRESET_SUBJECTS.map((s, idx) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSubject(s);
                  previewSingleSyllable(s, idx);
                }}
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
            {PRESET_VERBS.map((v, idx) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setVerb(v);
                  previewSingleSyllable(v, idx);
                }}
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

        {/* Section 3: Picture Gallery Picker + AI Prompt Export / Batch Import / Manage */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-stone-800">
              ៣. ជ្រើសរើសរូបភាពតំណាងពាក្យ (រហូតដល់ ៤ រូប)
            </span>
            <span className="text-xs font-semibold text-pink-700 tabular-nums">
              បានជ្រើស {selectedPictures.length} / 4
            </span>
          </div>

          {/* Action Toolbar */}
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
              <span>គំរូនាំចេញ Prompt ឱ្យ AI</span>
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
              <span>នាំចូលរូបភាពពី AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setManageMode((prev) => !prev);
                if (manageMode) setEditingItem(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                manageMode
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{manageMode ? 'បិទការកែសម្រួល' : 'កែរូប / ថតសំឡេង'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAudioInspector('all')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-stone-200 bg-white text-stone-700 hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-600" />
              <span>ពិនិត្យសំឡេងទាំងអស់</span>
            </button>

            {hasModifiedDefaults && (
              <button
                type="button"
                onClick={() => {
                  onRestoreAllDefaults();
                  setEditingItem(null);
                  setNoticeMsg('បានស្ដាររូបតំណាងដើមទាំងអស់ឡើងវិញ!');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ស្ដាររូបដើមទាំងអស់</span>
              </button>
            )}
          </div>

          {noticeMsg && (
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
              <span>{noticeMsg}</span>
              <button
                type="button"
                onClick={() => setNoticeMsg('')}
                className="text-emerald-700 hover:text-emerald-900"
                aria-label="បិទសារ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {studioMode !== 'closed' && (
            <PromptImageStudio
              initialTab={studioMode}
              existingVocab={vocabList}
              onImportComplete={(items) => {
                onImportVocabItems(items);
                playSuccessFanfare(chimeEnabled);
                setNoticeMsg(`បាននាំចូលរូបភាពចំនួន ${items.length} រូបដោយជោគជ័យ!`);
                setStudioMode('closed');
              }}
              onClose={() => setStudioMode('closed')}
            />
          )}

          {/* Inline Single Picture Card Editor */}
          {editingItem && (
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <h3 className="text-sm font-bold text-stone-900">
                  កែសម្រួលរូបតំណាងពាក្យ
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="p-1 text-stone-500 hover:text-stone-900"
                  aria-label="បិទ"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="p-3 rounded-2xl bg-white border border-stone-200 shrink-0">
                  <PictureIllustration
                    id={editingItem.id}
                    imageUrl={editingItem.imageDataUrl}
                    alt={editingItem.word}
                    className="w-20 h-20"
                  />
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="edit-word-input"
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        ពាក្យខ្មែរ
                      </label>
                      <input
                        id="edit-word-input"
                        type="text"
                        value={editingItem.word}
                        onChange={(e) =>
                          setEditingItem((prev) =>
                            prev ? { ...prev, word: e.target.value } : null
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-khmer-textbook text-base font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-cat-select"
                        className="block text-xs font-bold text-stone-700 mb-1"
                      >
                        ប្រភេទ
                      </label>
                      <select
                        id="edit-cat-select"
                        value={editingItem.category}
                        onChange={(e) =>
                          setEditingItem((prev) =>
                            prev
                              ? { ...prev, category: e.target.value as VocabCategory }
                              : null
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm font-semibold text-stone-800 focus:outline-none focus:border-pink-500"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={editFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleEditImageUpload(file);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => editFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>ប្ដូររូបភាពថ្មី</span>
                    </button>

                    {builtInIds.has(editingItem.id) &&
                      (editingItem.imageDataUrl || editingItem.audioDataUrl) && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetBuiltInVocabItem(editingItem.id);
                            setEditingItem(null);
                            setNoticeMsg('បានស្ដាររូប និងសំឡេងដើមឡើងវិញ!');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-semibold text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>ប្រើរូប និងសំឡេងដើមវិញ</span>
                        </button>
                      )}
                  </div>

                  {/* Voice Recording & Editing Section */}
                  <div className="pt-2.5 border-t border-stone-200 space-y-1.5">
                    <span className="block text-xs font-bold text-stone-700">
                      សំឡេងអានពាក្យ និង រូបភាព ({editingItem.word || '...'})
                    </span>
                    <VoiceRecorderControl
                      wordLabel={editingItem.word}
                      audioDataUrl={editingItem.audioDataUrl}
                      onChange={(nextAudio) =>
                        setEditingItem((prev) =>
                          prev ? { ...prev, audioDataUrl: nextAudio } : null
                        )
                      }
                    />
                  </div>
                </div>
              </div>

              {editError && (
                <p className="text-xs font-semibold text-rose-600">{editError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  បោះបង់
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>រក្សាទុកការកែសម្រួល</span>
                </button>
              </div>
            </div>
          )}

          {vocabList.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-stone-300 text-center space-y-3">
              <p className="text-sm text-stone-500">
                មិនមានរូបតំណាងនៅក្នុងបញ្ជីទេ។
              </p>
              <button
                type="button"
                onClick={onRestoreAllDefaults}
                className="px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-semibold hover:bg-pink-700 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ស្ដាររូបដើមទាំង ១៦ ឡើងវិញ</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {vocabList.map((item) => {
                const isSelected = selectedPictures.includes(item.id);
                const isEditingThis = editingItem?.id === item.id;

                return (
                  <div key={item.id} className="relative group">
                    <button
                      type="button"
                      onClick={() =>
                        manageMode ? handleStartEdit(item) : togglePicture(item.id)
                      }
                      className={`w-full p-2.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all ${
                        isEditingThis
                          ? 'bg-amber-50 border-amber-500 shadow-xs'
                          : isSelected && !manageMode
                          ? 'bg-pink-50/70 border-pink-500 shadow-xs'
                          : 'bg-white border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {isSelected && !manageMode && (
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
                      <span className="font-khmer-textbook text-sm font-bold text-stone-800 truncate max-w-full inline-flex items-center gap-1">
                        <span className="truncate">{item.word}</span>
                        {item.audioDataUrl && (
                          <Volume2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-label="មានសំឡេងថតផ្ទាល់"
                          />
                        )}
                      </span>
                    </button>

                    {/* Edit & Delete Controls: always visible in Manage Mode, or on hover */}
                    <div
                      className={`absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none transition-opacity z-10 ${
                        manageMode
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEdit(item);
                        }}
                        title={`កែសម្រួល ${item.word}`}
                        aria-label={`កែសម្រួល ${item.word}`}
                        className="pointer-events-auto w-6 h-6 rounded-full bg-white border border-stone-200 text-stone-600 hover:text-amber-700 hover:border-amber-400 flex items-center justify-center shadow-xs"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>

                      {(!isSelected || manageMode) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCard(item);
                          }}
                          title={`លុប ${item.word}`}
                          aria-label={`លុប ${item.word}`}
                          className="pointer-events-auto w-6 h-6 rounded-full bg-white border border-stone-200 text-stone-500 hover:text-rose-600 hover:border-rose-400 flex items-center justify-center shadow-xs"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

      {/* Right Live Sheet Preview */}
      <aside className="min-w-0 lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 sm:p-7 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="min-w-0">
            <span className="block text-xs font-bold text-stone-500">
              ទិដ្ឋភាពមេរៀនសាកល្បង
            </span>
            <span className="block text-xs text-stone-400 mt-0.5">
              ចុចលើព្យាង្គ រូបភាព ឬ ប៊ូតុងស្តាប់ ដើម្បីសាកល្បងសំឡេង
            </span>
          </div>
          <button
            type="button"
            onClick={handleTapPreviewTitle}
            title="ចុចដើម្បីស្ដាប់សំឡេងចំណងជើង"
            className={`min-h-[44px] px-3 py-1 rounded-xl font-khmer-textbook text-2xl font-bold text-[#E11D74] inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
              activePreviewToken === 'title'
                ? 'bg-pink-50 scale-105 ring-2 ring-pink-300'
                : 'hover:bg-pink-50/70 active:scale-95'
            }`}
          >
            <span>
              {cleanSubject} {cleanSubject}
            </span>
            <Volume2 className="w-4 h-4 text-pink-500 shrink-0" />
          </button>
        </div>

        {/* Sound Preview & Edit Toolbar */}
        <div className="space-y-3 pb-3 border-b border-stone-100">
          <div className="flex flex-wrap items-center gap-2">
            {isPreviewPlaying ? (
              <button
                type="button"
                onClick={clearPreviewPlayback}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>ឈប់អាន</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={selectedPictures.length === 0}
                onClick={handlePlayAllPreview}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>ស្ដាប់សាកល្បងទាំងអស់</span>
              </button>
            )}

            <button
              type="button"
              aria-pressed={editAudioMode}
              onClick={() => setEditAudioMode((prev) => !prev)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                editAudioMode
                  ? 'bg-pink-600 border-pink-600 text-white'
                  : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>{editAudioMode ? 'កំពុងកែសំឡេង (ចុចតួ)' : 'ចុចតួដើម្បីកែសំឡេង'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenAudioInspector({
                  scope: 'syllable',
                  focusKey: `syllable:${toCustomAudioId('syllable', cleanSubject)}`,
                  seedSyllables: [`${cleanSubject} ${cleanSubject}`, cleanSubject, cleanVerb],
                })
              }
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-600 shrink-0" />
              <span>កែសំឡេងព្យាង្គ</span>
            </button>
          </div>

          <AudioModeControl
            compact
            audioMode={audioMode}
            onChangeAudioMode={onChangeAudioMode}
            bgMusicEnabled={bgMusicEnabled}
            onToggleBgMusic={onToggleBgMusic}
          />

          {editAudioMode && (
            <p className="text-xs font-semibold text-pink-700">
              ចុចលើព្យាង្គ ({cleanSubject}, {cleanVerb}) ឬ រូបភាពណាមួយខាងក្រោម ដើម្បីថត ឬ កែសំឡេងផ្ទាល់។
            </p>
          )}
        </div>

        {selectedPictures.length === 0 ? (
          <p className="text-sm text-stone-400 py-12 text-center">
            សូមជ្រើសរើសរូបភាពពីបញ្ជីខាងឆ្វេង
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {selectedPictures.map((picId, rowIdx) => {
              const vocab = vocabMap[picId];
              if (!vocab) return null;
              const rowSyllables = [cleanSubject, cleanSubject, cleanVerb];
              const isPicHighlighted =
                activePreviewToken !== 'title' &&
                activePreviewToken?.rowIndex === rowIdx &&
                activePreviewToken?.tokenIndex === 3;

              return (
                <div
                  key={`${picId}-${rowIdx}`}
                  className="py-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    {rowSyllables.map((syl, sylIdx) => {
                      const isSylHighlighted =
                        activePreviewToken !== 'title' &&
                        activePreviewToken?.rowIndex === rowIdx &&
                        activePreviewToken?.tokenIndex === sylIdx;
                      const hasCustomSyl = Boolean(getSyllableAudio(syl));

                      return (
                        <button
                          key={`${picId}-${rowIdx}-s-${sylIdx}`}
                          type="button"
                          onClick={() =>
                            handleTapPreviewSyllable(rowIdx, sylIdx, syl)
                          }
                          title={
                            editAudioMode
                              ? `កែសំឡេងព្យាង្គ ${syl}`
                              : `ស្ដាប់ព្យាង្គ ${syl}`
                          }
                          aria-label={`ស្ដាប់ព្យាង្គ ${syl}`}
                          className={`min-h-[44px] px-2 py-1 rounded-xl font-khmer-textbook text-2xl sm:text-3xl font-bold transition-all inline-flex items-center gap-1 select-none ${
                            isSylHighlighted
                              ? 'bg-amber-200 text-stone-950 scale-105 shadow-xs'
                              : editAudioMode
                              ? 'text-pink-700 bg-pink-50/70 hover:bg-pink-100'
                              : 'text-stone-900 hover:bg-amber-50 active:scale-95'
                          }`}
                        >
                          <span>{syl}</span>
                          {hasCustomSyl && (
                            <Volume2
                              className="w-3 h-3 text-emerald-600 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTapPreviewPicture(rowIdx, vocab)}
                      title={
                        editAudioMode
                          ? `កែសំឡេងពាក្យ ${vocab.word}`
                          : `ស្ដាប់ពាក្យ ${vocab.word}`
                      }
                      aria-label={`ស្ដាប់ពាក្យ ${vocab.word}`}
                      className={`min-h-[48px] flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all ${
                        isPicHighlighted
                          ? 'bg-amber-100 border-amber-400 scale-105 shadow-xs'
                          : editAudioMode
                          ? 'bg-pink-50/60 border-pink-300 hover:border-pink-500'
                          : 'bg-stone-50 border-stone-200 hover:border-pink-300 hover:bg-pink-50/30 active:scale-95'
                      }`}
                    >
                      <PictureIllustration
                        id={picId}
                        imageUrl={vocab.imageDataUrl}
                        alt={vocab.word}
                        className="w-11 h-11"
                      />
                      <span className="text-xs font-semibold text-stone-700 inline-flex items-center gap-1">
                        <span>({vocab.word})</span>
                        {vocab.audioDataUrl && (
                          <Volume2
                            className="w-3 h-3 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePlayPreviewRow(rowIdx, picId)}
                      title={`ស្ដាប់ជួរទី ${rowIdx + 1}`}
                      aria-label={`ស្ដាប់ជួរទី ${rowIdx + 1}`}
                      className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-900 transition-colors inline-flex items-center justify-center shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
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
