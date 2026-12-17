import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  RefreshCw,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { PROMPT_PRESET_PACKS } from '../data/khmerLessons';
import { PromptStyleId, VocabCategory, VocabItem } from '../types/reading';
import {
  compressImageToDataUrl,
  containsKhmerText,
  generateBatchPromptText,
  inferCategoryForWord,
  matchImportMetadataFromFilename,
  parseWordLines,
  serializeWordLines,
} from '../utils/imageImport';
import { VoiceRecorderControl } from './VoiceRecorderControl';

export interface PendingImportItem {
  tempId: string;
  filename: string;
  word: string;
  category: VocabCategory;
  imageDataUrl: string;
  audioDataUrl?: string;
  replaceExistingId?: string;
  needsConfirmation?: boolean;
}

interface PromptImageStudioProps {
  initialTab?: 'export' | 'import';
  existingVocab: VocabItem[];
  onImportComplete: (items: PendingImportItem[]) => void;
  onClose: () => void;
}

const CATEGORIES: VocabCategory[] = [
  'បន្លែ',
  'ម្ហូប',
  'ផ្លែឈើ',
  'អាហារ',
  'សត្វ',
  'វត្ថុ',
  'ផ្សេងៗ',
];

export const PromptImageStudio: React.FC<PromptImageStudioProps> = ({
  initialTab = 'export',
  existingVocab,
  onImportComplete,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'import'>(initialTab);

  // Export Prompt State
  const [promptStyle, setPromptStyle] = useState<PromptStyleId>('realistic_photo');
  const [promptFormat, setPromptFormat] = useState<'itemized' | 'grid'>('itemized');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    PROMPT_PRESET_PACKS[1].id
  );
  const [presetApplyMode, setPresetApplyMode] = useState<'replace' | 'append'>('replace');
  const [wordsInput, setWordsInput] = useState<string>(() =>
    serializeWordLines(PROMPT_PRESET_PACKS[1].entries)
  );
  const [copied, setCopied] = useState(false);

  // Import Images State
  const [pendingItems, setPendingItems] = useState<PendingImportItem[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [importError, setImportError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [replacingTempId, setReplacingTempId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImageInputRef = useRef<HTMLInputElement | null>(null);

  const parsedEntries = useMemo(() => parseWordLines(wordsInput), [wordsInput]);
  const generatedPrompt = useMemo(
    () => generateBatchPromptText(parsedEntries, promptStyle, promptFormat),
    [parsedEntries, promptStyle, promptFormat]
  );

  // Unique Khmer word suggestions from existing vocab + active prompt pack + preset packs
  const wordSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: { word: string; label: string; category: VocabCategory }[] = [];

    const addOption = (word: string, label: string, category: VocabCategory) => {
      const clean = word.trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({ word: clean, label, category });
    };

    parsedEntries.forEach((e) => {
      addOption(
        e.word,
        e.englishHint && e.englishHint !== e.word ? `${e.word} (${e.englishHint})` : e.word,
        inferCategoryForWord(e.word, existingVocab)
      );
    });
    existingVocab.forEach((v) => {
      addOption(v.word, `${v.word} · ${v.category}`, v.category);
    });
    PROMPT_PRESET_PACKS.forEach((pack) => {
      pack.entries.forEach((e) => {
        addOption(
          e.word,
          `${e.word} (${e.englishHint})`,
          inferCategoryForWord(e.word, existingVocab)
        );
      });
    });

    return list;
  }, [existingVocab, parsedEntries]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const el = document.createElement('textarea');
      el.value = generatedPrompt;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadPromptTxt = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `khmer-picture-prompts-${Date.now()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const matchExistingByWord = (word: string): VocabItem | undefined => {
    const clean = word.trim();
    return existingVocab.find((v) => v.word.trim() === clean);
  };

  const processSelectedFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) {
      setImportError('សូមជ្រើសរើសឯកសាររូបភាព (JPG, PNG, WebP)។');
      return;
    }

    setImportError('');
    setIsProcessingFiles(true);

    try {
      const sorted = [...fileArray].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      );

      const allowPositionalFallback =
        parsedEntries.length > 0 && sorted.length === parsedEntries.length && pendingItems.length === 0;

      const newItems: PendingImportItem[] = [];
      for (let i = 0; i < sorted.length; i++) {
        const file = sorted[i];
        const dataUrl = await compressImageToDataUrl(file, 320);
        const startOffset = pendingItems.length + i;

        const match = matchImportMetadataFromFilename(
          file.name,
          existingVocab,
          parsedEntries,
          startOffset,
          allowPositionalFallback
        );
        const existingItem = match.replaceExistingId
          ? existingVocab.find((v) => v.id === match.replaceExistingId)
          : matchExistingByWord(match.word);

        newItems.push({
          tempId: `pending-${Date.now()}-${i}`,
          filename: file.name,
          word: match.word,
          category: match.category,
          imageDataUrl: dataUrl,
          audioDataUrl: existingItem?.audioDataUrl,
          replaceExistingId: existingItem?.id,
          needsConfirmation: !match.matchedConfidently || !containsKhmerText(match.word),
        });
      }

      setPendingItems((prev) => [...prev, ...newItems]);
    } catch {
      setImportError('មានបញ្ហាក្នុងការអានរូបភាពមួយចំនួន សូមព្យាយាមម្ដងទៀត។');
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const handleReplaceSingleImage = async (file: File) => {
    if (!replacingTempId || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320);
      setPendingItems((prev) =>
        prev.map((item) =>
          item.tempId === replacingTempId
            ? { ...item, imageDataUrl: dataUrl, filename: file.name }
            : item
        )
      );
      setImportError('');
    } catch {
      setImportError('មិនអាចប្ដូររូបភាពនេះបានទេ សូមជ្រើសរើសរូបភាពផ្សេង។');
    } finally {
      setReplacingTempId(null);
    }
  };

  const updateItemWord = (tempId: string, nextWord: string) => {
    const existing = matchExistingByWord(nextWord);
    const inferredCat = inferCategoryForWord(nextWord, existingVocab);
    setPendingItems((prev) =>
      prev.map((p) =>
        p.tempId === tempId
          ? {
              ...p,
              word: nextWord,
              category: existing?.category || (inferredCat !== 'ផ្សេងៗ' ? inferredCat : p.category),
              replaceExistingId: existing?.id,
              audioDataUrl: p.audioDataUrl ?? existing?.audioDataUrl,
              needsConfirmation: !nextWord.trim(),
            }
          : p
      )
    );
  };

  const handleApplyPromptOrderWords = () => {
    if (parsedEntries.length === 0 || pendingItems.length === 0) return;
    setPendingItems((prev) =>
      prev.map((item, idx) => {
        const matched = parsedEntries[idx]?.word;
        if (!matched) return item;
        const existing = matchExistingByWord(matched);
        return {
          ...item,
          word: matched,
          category: inferCategoryForWord(matched, existingVocab),
          replaceExistingId: existing?.id,
          audioDataUrl: item.audioDataUrl ?? existing?.audioDataUrl,
          needsConfirmation: false,
        };
      })
    );
  };

  const handleConfirmImport = () => {
    const invalidCount = pendingItems.filter((item) => !item.word.trim()).length;
    if (pendingItems.length === 0) {
      setImportError('សូមជ្រើសរើសរូបភាពយ៉ាងតិច ១ មុនពេលនាំចូល។');
      return;
    }
    if (invalidCount > 0) {
      setImportError(
        `មានរូបភាពចំនួន ${invalidCount} មិនទាន់មានពាក្យខ្មែរ — សូមបញ្ចូល ឬជ្រើសពាក្យឱ្យត្រូវតាមរូបភាពជាមុនសិន។`
      );
      return;
    }
    setImportError('');
    onImportComplete(pendingItems);
  };

  const unconfirmedCount = pendingItems.filter(
    (item) => !item.word.trim() || item.needsConfirmation
  ).length;

  return (
    <div className="bg-stone-50/80 border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-5">
      {/* Studio Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-stone-200 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'export'
                ? 'bg-pink-600 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>១. នាំចេញ Prompt ឱ្យ AI</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'import'
                ? 'bg-pink-600 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>២. នាំចូលរូប &amp; សំឡេង ({pendingItems.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-white border border-transparent hover:border-stone-200 transition-colors"
          aria-label="បិទផ្ទាំង Prompt និង នាំចូល"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {activeTab === 'export' ? (
        <div className="space-y-5">
          {/* Style & Preset Packs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="block text-xs font-bold text-stone-700">
                រចនាប័ទ្មរូបភាពដែលចង់ឱ្យ AI បង្កើត
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-white border border-stone-200 rounded-xl">
                {(
                  [
                    { id: 'realistic_photo', label: 'រូបថតដូចពិត' },
                    { id: 'realistic_3d', label: '3D ដូចពិត' },
                    { id: 'storybook_art', label: 'គំនូរស្អាត' },
                  ] as { id: PromptStyleId; label: string }[]
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPromptStyle(s.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      promptStyle === s.id
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold text-stone-700">
                ទម្រង់ Prompt
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-stone-200 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPromptFormat('itemized')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    promptFormat === 'itemized'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  បង្កើតច្រើនរូបម្ដងមួយៗ
                </button>
                <button
                  type="button"
                  onClick={() => setPromptFormat('grid')}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    promptFormat === 'grid'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  ផ្ទាំងរួម (Grid)
                </button>
              </div>
            </div>
          </div>

          {/* Quick Word Presets */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-700">
                បញ្ចូលបញ្ជីពាក្យគំរូរហ័ស ({PROMPT_PRESET_PACKS.length} ប្រធានបទ)
              </span>

              <div className="flex items-center gap-1.5">
                <div
                  className="inline-flex p-0.5 rounded-lg bg-white border border-stone-200"
                  role="group"
                  aria-label="របៀបបញ្ចូលពាក្យគំរូ"
                >
                  <button
                    type="button"
                    onClick={() => setPresetApplyMode('replace')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      presetApplyMode === 'replace'
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    ជំនួសបញ្ជី
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetApplyMode('append')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      presetApplyMode === 'append'
                        ? 'bg-pink-600 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    + បន្ថែមចូល
                  </button>
                </div>

                {wordsInput.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setWordsInput('');
                      setSelectedPresetId(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-[11px] font-semibold text-stone-600 hover:text-rose-600 hover:border-rose-300 transition-colors whitespace-nowrap"
                  >
                    សម្អាត
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {PROMPT_PRESET_PACKS.map((pack) => {
                const isSelected = selectedPresetId === pack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(pack.id);
                      if (presetApplyMode === 'replace' || !wordsInput.trim()) {
                        setWordsInput(serializeWordLines(pack.entries));
                        return;
                      }
                      const existingWords = new Set(
                        parseWordLines(wordsInput).map((e) => e.word.trim())
                      );
                      const additions = pack.entries.filter(
                        (e) => !existingWords.has(e.word.trim())
                      );
                      if (additions.length > 0) {
                        setWordsInput(
                          `${wordsInput.trimEnd()}\n${serializeWordLines(additions)}`
                        );
                      }
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-pink-50 border-pink-500 text-pink-700 shadow-xs'
                        : 'bg-white border-stone-200 text-stone-700 hover:border-pink-400 hover:text-pink-700'
                    }`}
                  >
                    {pack.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Word List + Generated Prompt */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="prompt-words-textarea"
                  className="text-xs font-bold text-stone-700"
                >
                  បញ្ជីពាក្យ (១ បន្ទាត់ = ១ រូបភាព)
                </label>
                <span className="text-xs text-stone-500 tabular-nums">
                  {parsedEntries.length} ពាក្យ
                </span>
              </div>
              <textarea
                id="prompt-words-textarea"
                rows={8}
                value={wordsInput}
                onChange={(e) => setWordsInput(e.target.value)}
                placeholder={'ស្វាយ - ripe yellow mango\nឆ្កែ - cute golden puppy'}
                className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-pink-500 leading-relaxed"
              />
              <p className="text-xs text-stone-500">
                គន្លឹះ៖ ដាក់សញ្ញា « - » រួចថែមពាក្យអង់គ្លេសខាងក្រោយ ដើម្បីឱ្យ AI បង្កើតរូបកាន់តែច្បាស់ដូចពិតៗ។
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-pink-600" />
                  <span>គំរូ Prompt សម្រាប់នាំចេញទៅ AI</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPromptTxt}
                    className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-100 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ទាញយក .TXT</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      copied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-900 text-white hover:bg-stone-800'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>បានចម្លង!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>ចម្លង Prompt</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                readOnly
                rows={8}
                value={generatedPrompt}
                className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs text-stone-700 font-mono leading-relaxed focus:outline-none"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-stone-500">
                  បន្ទាប់ពី AI បង្កើតរូបរួច សូមចូល Tab ទី ២ ដើម្បីនាំចូល និង ថតសំឡេង
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('import')}
                  className="text-xs font-bold text-pink-700 hover:text-pink-800 underline whitespace-nowrap"
                >
                  ទៅនាំចូលរូបភាព →
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Hidden single-image replacer input */}
          <input
            ref={replaceImageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleReplaceSingleImage(file);
                e.target.value = '';
              }
            }}
          />

          {/* Multi-file Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) {
                processSelectedFiles(e.dataTransfer.files);
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-5 sm:p-6 text-center transition-colors bg-white ${
              isDragging
                ? 'border-pink-500 bg-pink-50/40'
                : 'border-stone-300 hover:border-pink-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  processSelectedFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-11 h-11 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-stone-900">
                  ទាញដាក់ ឬ ជ្រើសរើសរូបភាពដូចពិតៗច្រើនរូបព្រមគ្នា
                </p>
                <p className="text-xs text-stone-500">
                  គាំទ្រ JPG, PNG, WebP · ពិនិត្យផ្គូផ្គងពាក្យ និង ថត/កែសំឡេងឱ្យត្រូវតាមរូបភាពមុនពេលនាំចូល
                </p>
              </div>
              <button
                type="button"
                disabled={isProcessingFiles}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors disabled:opacity-60"
              >
                {isProcessingFiles ? 'កំពុងរៀបចំរូបភាព...' : 'ជ្រើសរើសរូបភាពពីម៉ាស៊ីន'}
              </button>
            </div>
          </div>

          {importError && (
            <div className="flex items-start gap-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {/* Pending Import Review List */}
          {pendingItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="block text-xs font-bold text-stone-800 tabular-nums">
                    ពិនិត្យរូបភាព ផ្គូផ្គងពាក្យខ្មែរ និង ថតសំឡេងមុននាំចូល ({pendingItems.length} រូប)
                  </span>
                  {unconfirmedCount > 0 && (
                    <span className="block text-[11px] font-semibold text-amber-700">
                      មាន {unconfirmedCount} រូបភាពសូមពិនិត្យឬជ្រើសពាក្យខ្មែរឱ្យត្រូវតាមរូប
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {parsedEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyPromptOrderWords}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 transition-colors whitespace-nowrap"
                    >
                      ផ្គូផ្គងតាមលំដាប់ Prompt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingItems([])}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    សម្អាតទាំងអស់
                  </button>
                </div>
              </div>

              <div className="space-y-3 md:max-h-[560px] md:overflow-y-auto md:pr-1">
                {pendingItems.map((item, idx) => {
                  const existingMatch = matchExistingByWord(item.word);
                  const needsAttention = !item.word.trim() || item.needsConfirmation;

                  return (
                    <div
                      key={item.tempId}
                      className={`bg-white border rounded-xl p-3.5 space-y-3 ${
                        needsAttention ? 'border-amber-300 bg-amber-50/20' : 'border-stone-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-start gap-3">
                        {/* Image Thumbnail + Replace Button */}
                        <div className="flex sm:flex-col items-center gap-2.5 sm:gap-1.5 shrink-0 w-full sm:w-auto justify-between sm:justify-start">
                          <img
                            src={item.imageDataUrl}
                            alt={item.word || item.filename}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-xl object-contain border border-stone-200 bg-white p-1"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setReplacingTempId(item.tempId);
                              replaceImageInputRef.current?.click();
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>ប្ដូររូប</span>
                          </button>
                        </div>

                        {/* Word Matching, Quick Picker, Category */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                            <span className="truncate font-medium">
                              #{idx + 1} · {item.filename}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingItems((prev) =>
                                  prev.filter((p) => p.tempId !== item.tempId)
                                )
                              }
                              className="p-1 text-stone-400 hover:text-rose-600 transition-colors shrink-0"
                              aria-label="ដករូបភាពចេញ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={item.word}
                              onChange={(e) => updateItemWord(item.tempId, e.target.value)}
                              placeholder="វាយពាក្យខ្មែរឱ្យត្រូវតាមរូប..."
                              className={`w-full px-2.5 py-1.5 rounded-lg border font-khmer-textbook text-sm font-bold text-stone-900 focus:outline-none focus:border-pink-500 ${
                                !item.word.trim()
                                  ? 'border-rose-300 bg-rose-50/40'
                                  : 'border-stone-300 bg-white'
                              }`}
                            />

                            <select
                              aria-label="ជ្រើសពាក្យខ្មែរពីបញ្ជី"
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  updateItemWord(item.tempId, e.target.value);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-700 focus:outline-none focus:border-pink-500"
                            >
                              <option value="">ជ្រើសពាក្យគំរូឱ្យត្រូវតាមរូប...</option>
                              {wordSuggestions.map((opt) => (
                                <option key={opt.word} value={opt.word}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <select
                              value={item.category}
                              onChange={(e) => {
                                const cat = e.target.value as VocabCategory;
                                setPendingItems((prev) =>
                                  prev.map((p) =>
                                    p.tempId === item.tempId ? { ...p, category: cat } : p
                                  )
                                );
                              }}
                              className="text-xs border border-stone-200 rounded-md px-2 py-1 text-stone-700 bg-stone-50"
                            >
                              {CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>

                            {existingMatch && (
                              <label className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(item.replaceExistingId)}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setPendingItems((prev) =>
                                      prev.map((p) =>
                                        p.tempId === item.tempId
                                          ? {
                                              ...p,
                                              replaceExistingId: checked
                                                ? existingMatch.id
                                                : undefined,
                                            }
                                          : p
                                      )
                                    );
                                  }}
                                />
                                <span>ជំនួសរូបដើម ({existingMatch.word})</span>
                              </label>
                            )}
                          </div>

                          {needsAttention && (
                            <p className="text-[11px] font-semibold text-amber-700">
                              សូមពិនិត្យ និងបញ្ជាក់ពាក្យខ្មែរឱ្យត្រូវតាមរូបភាពខាងឆ្វេង
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Pre-import Voice Recording & Editing */}
                      <div className="pt-2.5 border-t border-stone-100">
                        <VoiceRecorderControl
                          compact
                          wordLabel={item.word || 'រូបភាពនេះ'}
                          audioDataUrl={item.audioDataUrl}
                          onChange={(nextAudio) => {
                            setPendingItems((prev) =>
                              prev.map((p) =>
                                p.tempId === item.tempId
                                  ? { ...p, audioDataUrl: nextAudio }
                                  : p
                              )
                            );
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
                <span className="text-xs text-stone-500">
                  រូបភាព និង សំឡេងដែលបានថត នឹងត្រូវរក្សាទុកជាមួយពាក្យនីមួយៗ
                </span>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 transition-colors inline-flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>នាំចូល {pendingItems.length} រូបភាពទៅក្នុងកម្មវិធី</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
