import React from 'react';
import { Eye, EyeOff, SlidersHorizontal } from 'lucide-react';
import { PointerConfig } from '../types/reading';
import { PointerGlyph } from './PointerMarker';

interface PointerControlBarProps {
  pointerConfig: PointerConfig;
  onToggleEnabled: () => void;
  onOpenCustomizer: () => void;
  compact?: boolean;
}

export const PointerControlBar: React.FC<PointerControlBarProps> = ({
  pointerConfig,
  onToggleEnabled,
  onOpenCustomizer,
  compact = false,
}) => {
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
