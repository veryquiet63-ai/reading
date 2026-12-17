import React from 'react';
import { PointerConfig, PointerShapeId } from '../types/reading';
import { getPointerBasePx } from '../utils/pointerConfig';

interface PointerMarkerProps {
  config: PointerConfig;
  className?: string;
  scaleMultiplier?: number;
  forceShow?: boolean;
}

export const PointerGlyph: React.FC<{
  shapeId: PointerShapeId;
  skinColor: string;
  accentColor: string;
  showTapHalo: boolean;
  customImageDataUrl?: string;
  pixelSize?: number;
}> = ({
  shapeId,
  skinColor,
  accentColor,
  showTapHalo,
  customImageDataUrl,
  pixelSize = 34,
}) => {
  if (shapeId === 'custom_image' && customImageDataUrl) {
    return (
      <span
        className="relative inline-flex items-center justify-center"
        style={{ width: pixelSize, height: pixelSize }}
      >
        {showTapHalo && (
          <span
            className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full opacity-40"
            style={{ backgroundColor: accentColor }}
          />
        )}
        <img
          src={customImageDataUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-sm"
        />
      </span>
    );
  }

  return (
    <svg
      viewBox="0 0 40 40"
      width={pixelSize}
      height={pixelSize}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-md"
    >
      {shapeId === 'hand_classic' && (
        <>
          {showTapHalo && (
            <>
              <circle cx="14.2" cy="5.2" r="5" fill={accentColor} opacity="0.2" />
              <circle cx="14.2" cy="5.2" r="2.6" fill={accentColor} opacity="0.4" />
            </>
          )}
          <path
            d="M13 30L10.5 25L6.7 21C5.6 19.8 5.6 17.9 6.8 16.9C7.9 15.9 9.7 16.1 10.7 17.2L12 18.6V6.4C12 4.9 13 3.8 14.3 3.8C15.6 3.8 16.6 4.9 16.6 6.4V15.3C17.2 14.2 18.2 13.7 19.3 13.9C20.2 14 20.9 14.7 21.1 15.6C21.7 14.7 22.7 14.3 23.7 14.6C24.6 14.9 25.2 15.6 25.4 16.5C26 15.8 27 15.6 27.9 16C28.8 16.4 29.4 17.3 29.4 18.3V23C29.4 26.2 27.6 28.8 25.8 30H13Z"
            fill={skinColor}
            stroke="#292524"
            strokeWidth="1.9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M16.6 15.3V19.6M21.1 15.6V19.8M25.4 16.5V20.3"
            stroke="#292524"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect x="13" y="4.9" width="2.6" height="2.8" rx="1.2" fill="#FFF7ED" />
          <rect
            x="11.8"
            y="29.4"
            width="15"
            height="5.2"
            rx="2.2"
            fill={accentColor}
            stroke="#292524"
            strokeWidth="1.8"
          />
          <circle cx="15" cy="32" r="1" fill="#FCE7F3" />
        </>
      )}

      {shapeId === 'hand_gloved' && (
        <>
          {showTapHalo && (
            <>
              <circle cx="14.5" cy="5.5" r="5" fill={accentColor} opacity="0.22" />
              <circle cx="14.5" cy="5.5" r="2.5" fill={accentColor} opacity="0.45" />
            </>
          )}
          <path
            d="M12.5 29.5L9.5 24.5L6.2 20.6C5.1 19.3 5.4 17.4 6.8 16.5C8 15.7 9.7 16.1 10.6 17.3L12.1 19.3V6.3C12.1 4.7 13.2 3.5 14.6 3.5C16 3.5 17.1 4.7 17.1 6.3V15.4C17.8 14.2 19 13.6 20.2 13.9C21.2 14.1 21.9 14.9 22.1 15.8C22.8 14.8 23.9 14.4 24.9 14.8C25.8 15.1 26.4 15.9 26.6 16.8C27.2 16 28.3 15.8 29.2 16.3C30.1 16.8 30.6 17.8 30.5 18.8L29.8 24.2C29.3 26.9 27.6 28.8 25.8 29.5H12.5Z"
            fill={skinColor === '#FFE2C4' ? '#FFFFFF' : skinColor}
            stroke="#1C1917"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M17.1 18.2V24.5M21.9 18.5V24.5M26.3 19.2V24"
            stroke="#1C1917"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M11.6 29.6H26.8L27.8 35H10.6L11.6 29.6Z"
            fill={accentColor}
            stroke="#1C1917"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </>
      )}

      {shapeId === 'magic_wand' && (
        <>
          {showTapHalo && (
            <circle cx="13" cy="11.5" r="7.5" fill={accentColor} opacity="0.22" />
          )}
          <path
            d="M16 14.5L32.5 32.5"
            stroke={accentColor}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <path
            d="M16 14.5L32.5 32.5"
            stroke="#292524"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M13 3.2L15.6 8.4L21.3 9.2L17.1 13.3L18.1 19L13 16.3L7.9 19L8.9 13.3L4.7 9.2L10.4 8.4L13 3.2Z"
            fill={skinColor === '#FFE2C4' ? '#FDE047' : skinColor}
            stroke="#292524"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="6.2" cy="5.5" r="1.3" fill={accentColor} />
          <circle cx="22.5" cy="5.5" r="1.1" fill={accentColor} />
        </>
      )}

      {shapeId === 'pencil_tip' && (
        <>
          {showTapHalo && (
            <circle cx="8" cy="8" r="4.8" fill={accentColor} opacity="0.26" />
          )}
          <path
            d="M7.2 7.2L13.8 10L32.2 28.4C33.1 29.3 33.1 30.8 32.2 31.7L30.8 33.1C29.9 34 28.4 34 27.5 33.1L9.1 14.7L7.2 7.2Z"
            fill={skinColor === '#FFE2C4' ? '#FACC15' : skinColor}
            stroke="#292524"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 7.2L13.8 10L9.1 14.7L7.2 7.2Z"
            fill="#FDE68A"
            stroke="#292524"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 7.2L9.8 8.3L8.2 9.9L7.2 7.2Z"
            fill="#1C1917"
          />
          <path
            d="M25.8 31.4L30.5 26.7L32.4 28.6C33.2 29.4 33.2 30.7 32.4 31.5L30.6 33.3C29.8 34.1 28.5 34.1 27.7 33.3L25.8 31.4Z"
            fill={accentColor}
            stroke="#292524"
            strokeWidth="1.6"
          />
        </>
      )}

      {shapeId === 'bamboo_stick' && (
        <>
          {showTapHalo && (
            <>
              <circle cx="8.5" cy="8.5" r="5" fill={accentColor} opacity="0.22" />
              <circle cx="8.5" cy="8.5" r="2.5" fill={accentColor} opacity="0.45" />
            </>
          )}
          <path
            d="M9.5 9.5L32.5 32.5"
            stroke="#292524"
            strokeWidth="5.8"
            strokeLinecap="round"
          />
          <path
            d="M9.5 9.5L32.5 32.5"
            stroke={skinColor === '#FFE2C4' ? '#FDE68A' : skinColor}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle
            cx="9"
            cy="9"
            r="3.8"
            fill={accentColor}
            stroke="#292524"
            strokeWidth="1.7"
          />
          <circle cx="8.2" cy="8.2" r="1.1" fill="#FFFFFF" opacity="0.85" />
        </>
      )}

      {shapeId === 'cute_arrow' && (
        <>
          {showTapHalo && (
            <circle cx="9.2" cy="6.5" r="5" fill={accentColor} opacity="0.25" />
          )}
          <path
            d="M9 5.5L30.5 18.5L21 21.4L26.5 30.8L22.2 33.3L16.7 23.9L11.2 30.8L9 5.5Z"
            fill={skinColor === '#FFE2C4' ? accentColor : skinColor}
            stroke="#1C1917"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M11.6 10.6L12.6 21.8"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      )}
    </svg>
  );
};

export const PointerMarker: React.FC<PointerMarkerProps> = ({
  config,
  className = '',
  scaleMultiplier = 1,
  forceShow = false,
}) => {
  if (!config.enabled && !forceShow) return null;

  const basePx = getPointerBasePx(config);
  const pixelSize = Math.max(16, Math.round(basePx * scaleMultiplier));
  const transformStyle = `rotate(${config.rotationDeg}deg)${
    config.flipX ? ' scaleX(-1)' : ''
  }`;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none inline-flex items-center justify-center z-20 animate-gentle-pop ${className}`}
    >
      <span className="inline-flex items-center justify-center" style={{ transform: transformStyle }}>
        <PointerGlyph
          shapeId={config.shapeId}
          skinColor={config.skinColor}
          accentColor={config.accentColor}
          showTapHalo={config.showTapHalo}
          customImageDataUrl={config.customImageDataUrl}
          pixelSize={pixelSize}
        />
      </span>
    </span>
  );
};
