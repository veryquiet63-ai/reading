import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { PROMPT_PRESET_PACKS } from '../data/khmerLessons';
import { PromptStyleId, VocabCategory, VocabItem } from '../types/reading';
import {
  compressImageToDataUrl,
  generateBatchPromptText,
  guessWordFromFilename,
  parseWordLines,
  serializeWordLines,
} from '../utils/imageImport';

interface PendingImportItem {
  tempId: string;
  filename: string;
  word: string;
  category: VocabCategory;
  imageDataUrl: string;
  replaceExistingId?: string;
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
  const [wordsInput, setWordsInput] = useState<string>(() =>
    serializeWordLines(PROMPT_PRESET_PACKS[1].entries)
  );
  const [copied, setCopied] = useState(false);

  // Import Images State
  const [pendingItems, setPendingItems] = useState<PendingImportItem[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [importError, setImportError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedEntries = useMemo(() => parseWordLines(wordsInput), [wordsInput]);
  const generatedPrompt = useMemo(
    () => generateBatchPromptText(parsedEntries, promptStyle, promptFormat),
    [parsedEntries, promptStyle, promptFormat]
  );

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary textarea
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

  const matchExistingByWord = (word: string): string | undefined => {
    const clean = word.trim();
    const match = existingVocab.find((v) => v.word.trim() === clean);
    return match?.id;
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

      const newItems: PendingImportItem[] = [];
      for (let i = 0; i < sorted.length; i++) {
        const file = sorted[i];
        const dataUrl = await compressImageToDataUrl(file, 320);
        const startOffset = pendingItems.length + i;
        const pairedWord =
          parsedEntries[startOffset]?.word || guessWordFromFilename(file.name);

        newItems.push({
          tempId: `pending-${Date.now()}-${i}`,
          filename: file.name,
          word: pairedWord,
          category: 'ផ្សេងៗ',
          imageDataUrl: dataUrl,
          replaceExistingId: matchExistingByWord(pairedWord),
        });
      }

      setPendingItems((prev) => [...prev, ...newItems]);
    } catch {
      setImportError('មានបញ្ហាក្នុងការអានរូបភាពមួយចំនួន សូមព្យាយាមម្ដងទៀត។');
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const handleApplyPromptOrderWords = () => {
    if (parsedEntries.length === 0 || pendingItems.length === 0) return;
    setPendingItems((prev) =>
      prev.map((item, idx) => {
        const matched = parsedEntries[idx]?.word;
        if (!matched) return item;
        return {
          ...item,
          word: matched,
          replaceExistingId: matchExistingByWord(matched),
        };
      })
    );
  };

  const handleConfirmImport = () => {
    const valid = pendingItems.filter((item) => item.word.trim().length > 0);
    if (valid.length === 0) {
      setImportError('សូមបញ្ចូលពាក្យខ្មែរសម្រាប់រូបភាពយ៉ាងតិច ១ ។');
      return;
    }
    onImportComplete(valid);
  };

  return (
    <div className="bg-stone-50/80 border border-stone-200 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Studio Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-1 p-1 bg-white border border-stone-200 rounded-xl">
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
            <span>២. នាំចូលរូបភាពមកវិញ ({pendingItems.length})</span>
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
          <div className="space-y-2">
            <span className="block text-xs font-bold text-stone-700">
              បញ្ចូលបញ្ជីពាក្យគំរូរហ័ស
            </span>
            <div className="flex flex-wrap gap-2">
              {PROMPT_PRESET_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setWordsInput(serializeWordLines(pack.entries))}
                  className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 transition-colors whitespace-nowrap"
                >
                  {pack.label}
                </button>
              ))}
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
                  បន្ទាប់ពី AI បង្កើតរូបរួច សូមចូល Tab ទី ២ ដើម្បីនាំចូល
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
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors bg-white ${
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
                  គាំទ្រ JPG, PNG, WebP · ប្រព័ន្ធនឹងបង្រួមទំហំឱ្យស្អាតនិងលឿនដោយស្វ័យប្រវត្តិ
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
            <p className="text-xs font-semibold text-rose-600">{importError}</p>
          )}

          {/* Pending Import Review Grid */}
          {pendingItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-stone-800 tabular-nums">
                  ពិនិត្យ និង កែសម្រួលពាក្យខ្មែរ ({pendingItems.length} រូប)
                </span>
                <div className="flex items-center gap-2">
                  {parsedEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyPromptOrderWords}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:border-pink-400 hover:text-pink-700 transition-colors whitespace-nowrap"
                    >
                      ផ្គូផ្គងតាមលំដាប់ពាក្យ Prompt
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                {pendingItems.map((item, idx) => (
                  <div
                    key={item.tempId}
                    className="bg-white border border-stone-200 rounded-xl p-3 flex items-center gap-3"
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={item.word}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-contain border border-stone-100 bg-white shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-stone-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.word}
                          onChange={(e) => {
                            const val = e.target.value;
                            const replaceId = matchExistingByWord(val);
                            setPendingItems((prev) =>
                              prev.map((p) =>
                                p.tempId === item.tempId
                                  ? { ...p, word: val, replaceExistingId: replaceId }
                                  : p
                              )
                            );
                          }}
                          placeholder="វាយពាក្យខ្មែរ..."
                          className="w-full px-2.5 py-1 rounded-lg border border-stone-300 font-khmer-textbook text-sm font-bold text-stone-900 focus:outline-none focus:border-pink-500"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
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
                          className="text-xs border border-stone-200 rounded-md px-2 py-1 text-stone-600 bg-stone-50"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>

                        {item.replaceExistingId && (
                          <label className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium cursor-pointer">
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
                                            ? matchExistingByWord(p.word)
                                            : undefined,
                                        }
                                      : p
                                  )
                                );
                              }}
                            />
                            <span>ជំនួសរូបដើម</span>
                          </label>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingItems((prev) =>
                          prev.filter((p) => p.tempId !== item.tempId)
                        )
                      }
                      className="p-1.5 text-stone-400 hover:text-rose-600 transition-colors"
                      aria-label="ដកចេញ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2 border-t border-stone-200">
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
