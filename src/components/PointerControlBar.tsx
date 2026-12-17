import React from 'react';
import { Eye, EyeOff, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { PointerConfig } from '../types/reading';
import {
  clampPointerSizePx,
  getPointerBasePx,
  MAX_POINTER_SIZE_PX,
  MIN_POINTER_SIZE_PX,
} from '../utils/pointerConfig';
import { PointerGlyph } from './PointerMarker';

interface PointerControlBarProps {
  pointerConfig: PointerConfig;
  onToggleEnabled: () => void;
  onOpenCustomizer: () => void;
  onChangeSizePx?: (nextPx: number) => void;
  compact?: boolean;
}

export const PointerControlBar: React.FC<PointerControlBarProps> = ({
  pointerConfig,
  onToggleEnabled,
  onOpenCustomizer,
  onChangeSizePx,
  compact = false,
}) => {
  const currentPx = getPointerBasePx(pointerConfig);

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${
        compact ? '' : 'pt-2 border-t border-stone-100'
      }`}
    >
      <button
        type="button"
        aria-pressed={pointerConfig.enabled}
        onClick={onToggleEnabled}
        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
          pointerConfig.enabled
            ? 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
            : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400 hover:text-stone-900'
        }`}
      >
        <span
          className="inline-flex items-center justify-center shrink-0"
          style={{
            transform: `rotate(${pointerConfig.rotationDeg}deg)${
              pointerConfig.flipX ? ' scaleX(-1)' : ''
            }`,
            opacity: pointerConfig.enabled ? 1 : 0.45,
          }}
        >
          <PointerGlyph
            shapeId={pointerConfig.shapeId}
            skinColor={pointerConfig.skinColor}
            accentColor={pointerConfig.accentColor}
            showTapHalo={false}
            customImageDataUrl={pointerConfig.customImageDataUrl}
            pixelSize={18}
          />
        </span>
        {pointerConfig.enabled ? (
          <>
            <Eye className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>កំពុងប្រើចង្អុលដៃ</span>
          </>
        ) : (
          <>
            <EyeOff className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            <span>បិទចង្អុលដៃ</span>
          </>
        )}
      </button>

      {onChangeSizePx && pointerConfig.enabled && (
        <div
          className="min-h-[38px] inline-flex items-center rounded-xl border border-stone-200 bg-white overflow-hidden shrink-0"
          aria-label="ពង្រីក ឬ បង្រួមទំហំចង្អុលដៃ"
        >
          <button
            type="button"
            disabled={currentPx <= MIN_POINTER_SIZE_PX}
            onClick={() => onChangeSizePx(clampPointerSizePx(currentPx - 6))}
            title="បង្រួមចង្អុលដៃ"
            aria-label="បង្រួមចង្អុលដៃ"
            className="min-w-[34px] min-h-[36px] px-2 text-stone-700 hover:bg-stone-100 disabled:opacity-35 inline-flex items-center justify-center transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-[11px] font-bold text-stone-700 tabular-nums border-x border-stone-100 select-none">
            {currentPx}px
          </span>
          <button
            type="button"
            disabled={currentPx >= MAX_POINTER_SIZE_PX}
            onClick={() => onChangeSizePx(clampPointerSizePx(currentPx + 6))}
            title="ពង្រីកចង្អុលដៃ"
            aria-label="ពង្រីកចង្អុលដៃ"
            className="min-w-[34px] min-h-[36px] px-2 text-stone-700 hover:bg-stone-100 disabled:opacity-35 inline-flex items-center justify-center transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onOpenCustomizer}
        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-700 text-xs font-semibold hover:border-pink-400 hover:text-pink-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-pink-600 shrink-0" />
        <span>ប្តូរ · កែ · នាំចូលដៃ</span>
      </button>
    </div>
  );
};
