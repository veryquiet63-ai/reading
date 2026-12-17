import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  FlipHorizontal2,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { PointerConfig } from '../types/reading';
import {
  buildPointerAiPrompt,
  clampPointerSizePx,
  DEFAULT_POINTER_CONFIG,
  getPointerBasePx,
  MAX_POINTER_SIZE_PX,
  MIN_POINTER_SIZE_PX,
  POINTER_ACCENT_SWATCHES,
  POINTER_BODY_SWATCHES,
  POINTER_PROMPT_PRESETS,
  POINTER_SHAPE_OPTIONS,
  POINTER_SIZE_PRESETS,
  PointerPromptStyle,
  processImportedPointerFile,
  removeWhiteBackgroundFromDataUrl,
} from '../utils/pointerConfig';
import { PointerGlyph, PointerMarker } from './PointerMarker';

interface PointerCustomizerModalProps {
  isOpen: boolean;
  config: PointerConfig;
  onChange: (next: PointerConfig) => void;
  onClose: () => void;
}

export const PointerCustomizerModal: React.FC<PointerCustomizerModalProps> = ({
  isOpen,
  config,
  onChange,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [autoRemoveWhiteBg, setAutoRemoveWhiteBg] = useState(true);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState('');
  const [showPromptPanel, setShowPromptPanel] = useState(true);
  const [promptPresetId, setPromptPresetId] = useState(POINTER_PROMPT_PRESETS[0].id);
  const [promptStyle, setPromptStyle] = useState<PointerPromptStyle>('cartoon_2d');
  const [promptCustomDetail, setPromptCustomDetail] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);

  const selectedPromptPreset =
    POINTER_PROMPT_PRESETS.find((p) => p.id === promptPresetId) ||
    POINTER_PROMPT_PRESETS[0];

  const generatedPrompt = useMemo(
    () =>
      buildPointerAiPrompt(
        selectedPromptPreset.subjectEn,
        promptStyle,
        promptCustomDetail
      ),
    [selectedPromptPreset.subjectEn, promptStyle, promptCustomDetail]
  );

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      // Clipboard API fallback ignored cleanly
    }
  };

  if (!isOpen) return null;

  const update = (patch: Partial<PointerConfig>) => {
    onChange({ ...config, ...patch });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportBusy(true);
    setImportError('');
    try {
      const dataUrl = await processImportedPointerFile(file, autoRemoveWhiteBg);
      onChange({
        ...config,
        enabled: true,
        shapeId: 'custom_image',
        customImageDataUrl: dataUrl,
      });
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'មិនអាចនាំចូលរូបភាពចង្អុលដៃបានទេ។'
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleCleanWhiteBgNow = async () => {
    if (!config.customImageDataUrl) return;
    setImportBusy(true);
    setImportError('');
    try {
      const cleaned = await removeWhiteBackgroundFromDataUrl(
        config.customImageDataUrl
      );
      update({ customImageDataUrl: cleaned, shapeId: 'custom_image' });
    } catch {
      setImportError('មិនអាចកាត់ផ្ទៃពណ៌សបានទេ។');
    } finally {
      setImportBusy(false);
    }
  };

  const handleRemoveCustomImage = () => {
    onChange({
      ...config,
      customImageDataUrl: undefined,
      shapeId:
        config.shapeId === 'custom_image' ? 'hand_classic' : config.shapeId,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="កែសម្រួលរូបរាងចង្អុលដៃ"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900">
              ផ្លាស់ប្តូរ · កែសម្រួល · នាំចូល ចង្អុលដៃ
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              អនុវត្តលើគ្រប់ផ្ទាំងអានទាំងអស់ (អានរូបភាព ផ្គុំអក្សរ និង ល្បែង)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="បិទ"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-100 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-6">
          {/* Enable/Disable Switch + Live Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-stone-50 border border-stone-200 rounded-2xl p-4">
            <div className="space-y-3">
              <div className="text-xs font-bold text-stone-800">
                ការប្រើប្រាស់ចង្អុលដៃ
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => update({ enabled: true })}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    config.enabled
                      ? 'bg-white text-stone-950 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  បើកប្រើចង្អុលដៃ
                </button>
                <button
                  type="button"
                  onClick={() => update({ enabled: false })}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    !config.enabled
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  មិនប្រើចង្អុលដៃ
                </button>
              </div>
              <p className="text-[11px] text-stone-500 leading-relaxed">
                {config.enabled
                  ? 'រូបចង្អុលដៃនឹងបង្ហាញលើពាក្យ អក្សរ ឬរូបភាពដែលកំពុងចុច និងកំពុងអាន។'
                  : 'រូបចង្អុលដៃត្រូវបានបិទ មានតែពណ៌សម្គាល់ស្រទន់ប៉ុណ្ណោះ។'}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center bg-white border border-stone-200 rounded-2xl py-6 px-4 min-h-[148px] overflow-visible">
              <span className="text-[11px] font-semibold text-stone-400 mb-2">
                ទិដ្ឋភាពសាកល្បង ({getPointerBasePx(config)}px)
              </span>
              <div className="relative w-28 h-24 rounded-2xl border-2 border-amber-400 bg-amber-50/70 flex items-center justify-center font-khmer-textbook text-4xl font-bold text-stone-950">
                កា
                {config.enabled ? (
                  <PointerMarker
                    config={config}
                    className="absolute -bottom-3 -right-3"
                  />
                ) : (
                  <span className="absolute -bottom-2 right-1 text-[10px] font-sans font-semibold text-stone-400 bg-white px-1.5 rounded">
                    បានបិទ
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 1. Change Shape */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                ១. ផ្លាស់ប្តូររូបរាងចង្អុលដៃ
              </h3>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...DEFAULT_POINTER_CONFIG,
                    enabled: config.enabled,
                    customImageDataUrl: config.customImageDataUrl,
                  })
                }
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>កំណត់ដើមវិញ</span>
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {POINTER_SHAPE_OPTIONS.map((opt) => {
                const active = config.shapeId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update({ shapeId: opt.id, enabled: true })}
                    className={`min-h-[82px] p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'border-pink-600 bg-pink-50/70 shadow-xs'
                        : 'border-stone-200 bg-white hover:border-pink-300'
                    }`}
                  >
                    <PointerGlyph
                      shapeId={opt.id}
                      skinColor={config.skinColor}
                      accentColor={config.accentColor}
                      showTapHalo={config.showTapHalo}
                      pixelSize={32}
                    />
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        active ? 'text-pink-800' : 'text-stone-700'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}

              {config.customImageDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    update({ shapeId: 'custom_image', enabled: true })
                  }
                  className={`min-h-[82px] p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 transition-all ${
                    config.shapeId === 'custom_image'
                      ? 'border-pink-600 bg-pink-50/70 shadow-xs'
                      : 'border-stone-200 bg-white hover:border-pink-300'
                  }`}
                >
                  <PointerGlyph
                    shapeId="custom_image"
                    skinColor={config.skinColor}
                    accentColor={config.accentColor}
                    showTapHalo={config.showTapHalo}
                    customImageDataUrl={config.customImageDataUrl}
                    pixelSize={32}
                  />
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      config.shapeId === 'custom_image'
                        ? 'text-pink-800'
                        : 'text-stone-700'
                    }`}
                  >
                    រូបនាំចូល
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 2. Import Custom Pointer Image */}
          <div className="space-y-3 pt-4 border-t border-stone-200">
            <h3 className="text-sm font-bold text-stone-900">
              ២. នាំចូលរូបចង្អុលដៃផ្ទាល់ខ្លួន (PNG / SVG / WebP / JPG)
            </h3>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/webp,image/jpeg"
              onChange={handleImportFile}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={importBusy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4" />
                <span>
                  {importBusy ? 'កំពុងរៀបចំរូប...' : 'ជ្រើសរើសរូបភាពនាំចូល'}
                </span>
              </button>

              <label className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoRemoveWhiteBg}
                  onChange={(e) => setAutoRemoveWhiteBg(e.target.checked)}
                  className="rounded accent-pink-600"
                />
                <span>កាត់ផ្ទៃពណ៌សដោយស្វ័យប្រវត្តិ</span>
              </label>

              {config.customImageDataUrl && (
                <>
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={handleCleanWhiteBgNow}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5 text-pink-600" />
                    <span>កាត់ផ្ទៃសចេញ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCustomImage}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-700 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>លុបរូបនាំចូល</span>
                  </button>
                </>
              )}
            </div>

            {importError && (
              <p className="text-xs font-semibold text-rose-600">{importError}</p>
            )}

            {/* AI Prompt Template Exporter for Creating Custom Pointers */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowPromptPanel((prev) => !prev)}
                  className="text-xs font-bold text-stone-900 inline-flex items-center gap-1.5 hover:text-pink-700 transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5 text-pink-600" />
                  <span>គំរូ Prompt នាំចេញឱ្យ AI បង្កើតរូបចង្អុលដៃ</span>
                </button>
                <span className="text-[11px] font-medium text-stone-500">
                  {showPromptPanel ? 'ចម្លងរួចយកទៅឱ្យ AI គូរ' : 'ចុចបើកមើល'}
                </span>
              </div>

              {showPromptPanel && (
                <div className="space-y-3 pt-2 border-t border-stone-200">
                  {/* Pointer Subject Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-stone-600 block">
                      ជ្រើសគំរូប្រធានបទចង្អុលដៃ៖
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {POINTER_PROMPT_PRESETS.map((preset) => {
                        const active = preset.id === promptPresetId;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setPromptPresetId(preset.id)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-pink-600 text-white border-pink-600'
                                : 'bg-white text-stone-700 border-stone-200 hover:border-pink-400'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Style & Extra Detail */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600 block">
                        រចនាប័ទ្មរូបភាព៖
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 bg-stone-200/70 rounded-lg">
                        {(
                          [
                            { id: 'cartoon_2d', label: '2D ស្អាត' },
                            { id: 'clay_3d', label: '3D រលោង' },
                            { id: 'storybook', label: 'គំនូរកុមារ' },
                          ] as const
                        ).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setPromptStyle(st.id)}
                            className={`min-h-[32px] py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              promptStyle === st.id
                                ? 'bg-white text-stone-900 shadow-xs'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="pointer-prompt-custom"
                        className="text-[11px] font-semibold text-stone-600 block"
                      >
                        បន្ថែមលក្ខណៈពិសេស (ស្រេចចិត្ត)៖
                      </label>
                      <input
                        id="pointer-prompt-custom"
                        type="text"
                        value={promptCustomDetail}
                        onChange={(e) => setPromptCustomDetail(e.target.value)}
                        placeholder="ឧ. ពណ៌ខៀវ, មានរូបផ្កាយ..."
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs text-stone-800 focus:outline-none focus:border-pink-500"
                      />
                    </div>
                  </div>

                  {/* Generated Prompt Box + Copy Button */}
                  <div className="space-y-2">
                    <textarea
                      readOnly
                      rows={4}
                      value={generatedPrompt}
                      className="w-full p-2.5 rounded-xl border border-stone-200 bg-white text-xs text-stone-800 leading-relaxed focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-stone-500">
                        ពេល AI បង្កើតរួច សូមចុច «ជ្រើសរើសរូបភាពនាំចូល» ខាងលើដើម្បីប្រើប្រាស់។
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                          promptCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-pink-600 text-white hover:bg-pink-700'
                        }`}
                      >
                        {promptCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>បានចម្លង Prompt!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>ចម្លង Prompt នេះ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Edit Appearance (Size, Rotation, Flip, Colors, Tap Halo) */}
          <div className="space-y-4 pt-4 border-t border-stone-200">
            <h3 className="text-sm font-bold text-stone-900">
              ៣. កែសម្រួលរូបរាង ពណ៌ និងទំហំ
            </h3>

            {/* Free Zoom Size Controls + Flip + Halo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-2.5 bg-stone-50/80 border border-stone-200 rounded-2xl p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-700">
                    ទំហំពង្រីកចង្អុលតាមចិត្ត
                  </span>
                  <span className="font-bold text-pink-700 tabular-nums">
                    {getPointerBasePx(config)}px
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={getPointerBasePx(config) <= MIN_POINTER_SIZE_PX}
                    onClick={() =>
                      update({
                        sizePx: clampPointerSizePx(getPointerBasePx(config) - 4),
                      })
                    }
                    aria-label="បង្រួមចង្អុលដៃ"
                    className="min-w-[36px] min-h-[36px] rounded-xl border border-stone-200 bg-white text-stone-700 hover:border-pink-400 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <input
                    type="range"
                    min={MIN_POINTER_SIZE_PX}
                    max={MAX_POINTER_SIZE_PX}
                    step={2}
                    value={getPointerBasePx(config)}
                    onChange={(e) => {
                      const nextPx = clampPointerSizePx(Number(e.target.value));
                      update({
                        sizePx: nextPx,
                        size: nextPx <= 32 ? 'sm' : nextPx <= 50 ? 'md' : 'lg',
                      });
                    }}
                    className="flex-1 accent-pink-600"
                    aria-label="រំកិលពង្រីកទំហំចង្អុលដៃ"
                  />

                  <button
                    type="button"
                    disabled={getPointerBasePx(config) >= MAX_POINTER_SIZE_PX}
                    onClick={() =>
                      update({
                        sizePx: clampPointerSizePx(getPointerBasePx(config) + 4),
                      })
                    }
                    aria-label="ពង្រីកចង្អុលដៃ"
                    className="min-w-[36px] min-h-[36px] rounded-xl border border-stone-200 bg-white text-stone-700 hover:border-pink-400 disabled:opacity-35 inline-flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 bg-stone-200/70 rounded-xl">
                  {[
                    ...POINTER_SIZE_PRESETS,
                    { id: 'lg' as const, label: 'ធំខ្លាំង', px: 88 },
                  ].map((sz) => {
                    const active = getPointerBasePx(config) === sz.px;
                    return (
                      <button
                        key={sz.px}
                        type="button"
                        onClick={() => update({ size: sz.id, sizePx: sz.px })}
                        className={`min-h-[34px] py-1 px-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-stone-900 shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {sz.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-stone-600 block">
                  ទិសដៅ &amp; ពន្លឺចុច
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={config.flipX}
                    onClick={() => update({ flipX: !config.flipX })}
                    className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      config.flipX
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>ត្រឡប់ឆ្វេង-ស្ដាំ</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.showTapHalo}
                    onClick={() => update({ showTapHalo: !config.showTapHalo })}
                    className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      config.showTapHalo
                        ? 'bg-pink-50 text-pink-800 border-pink-300'
                        : 'bg-white text-stone-600 border-stone-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>ពន្លឺចុច</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Rotation Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-600">
                  បង្វិលមុំចង្អុលដៃ
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-stone-800 tabular-nums">
                    {config.rotationDeg}°
                  </span>
                  <button
                    type="button"
                    onClick={() => update({ rotationDeg: -12 })}
                    className="text-[11px] font-semibold text-pink-700 hover:underline"
                  >
                    -12°
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ rotationDeg: 0 })}
                    className="text-[11px] font-semibold text-stone-600 hover:underline"
                  >
                    0°
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={config.rotationDeg}
                onChange={(e) =>
                  update({ rotationDeg: Number(e.target.value) })
                }
                className="w-full accent-pink-600"
              />
            </div>

            {/* Color Pickers for Built-in Vector Shapes */}
            {config.shapeId !== 'custom_image' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-stone-600 block">
                    ពណ៌ដៃ / តួចង្អុល
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {POINTER_BODY_SWATCHES.map((sw) => {
                      const active =
                        config.skinColor.toLowerCase() === sw.color.toLowerCase();
                      return (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() => update({ skinColor: sw.color })}
                          title={sw.label}
                          aria-label={sw.label}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            active
                              ? 'border-pink-600 scale-110 ring-2 ring-pink-200'
                              : 'border-stone-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      );
                    })}
                    <label
                      title="ជ្រើសពណ៌ផ្សេងទៀត"
                      className="w-8 h-8 rounded-full border border-stone-300 overflow-hidden cursor-pointer relative inline-flex items-center justify-center bg-white text-[10px] font-bold text-stone-600"
                    >
                      +
                      <input
                        type="color"
                        value={config.skinColor}
                        onChange={(e) => update({ skinColor: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-stone-600 block">
                    ពណ៌តុបតែង / កដៃ / ពន្លឺ
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {POINTER_ACCENT_SWATCHES.map((sw) => {
                      const active =
                        config.accentColor.toLowerCase() ===
                        sw.color.toLowerCase();
                      return (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() => update({ accentColor: sw.color })}
                          title={sw.label}
                          aria-label={sw.label}
                          className={`w-8 h-8 rounded-full border-2 transition-transform ${
                            active
                              ? 'border-stone-900 scale-110 ring-2 ring-stone-200'
                              : 'border-stone-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      );
                    })}
                    <label
                      title="ជ្រើសពណ៌ផ្សេងទៀត"
                      className="w-8 h-8 rounded-full border border-stone-300 overflow-hidden cursor-pointer relative inline-flex items-center justify-center bg-white text-[10px] font-bold text-stone-600"
                    >
                      +
                      <input
                        type="color"
                        value={config.accentColor}
                        onChange={(e) => update({ accentColor: e.target.value })}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-pink-600 text-white text-sm font-semibold hover:bg-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>រក្សាទុក &amp; រួចរាល់</span>
          </button>
        </div>
      </div>
    </div>
  );
};
