import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { PictureId } from '../types/reading';

interface PictureIllustrationProps {
  id: PictureId;
  imageUrl?: string;
  alt?: string;
  className?: string;
}

export const PictureIllustration: React.FC<PictureIllustrationProps> = ({
  id,
  imageUrl,
  alt,
  className = 'w-20 h-20',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={alt || id}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-contain rounded-xl bg-white select-none`}
      />
    );
  }

  switch (id) {
    case 'bok_choy':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ស្ពៃ">
          <g stroke="#14532D" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
            <path d="M52 104 C49 85 43 68 35 55 C23 42 23 22 39 18 C52 15 58 29 58 46 C59 68 58 88 57 104 Z" fill="#22C55E" />
            <path d="M68 104 C71 84 79 68 89 55 C100 41 97 22 82 20 C70 18 65 32 63 49 C61 68 62 88 63 104 Z" fill="#16A34A" />
            <path d="M59 106 C58 84 56 64 51 44 C46 25 54 11 63 11 C73 11 79 25 73 45 C68 65 65 86 64 106 Z" fill="#4ADE80" />
            <path d="M48 64 C52 78 53 92 54 105 L66 105 C67 92 69 78 72 64 C66 68 54 68 48 64 Z" fill="#DCFCE7" />
            <path d="M61 18 L61 95" stroke="#BBF7D0" strokeWidth="2" />
            <path d="M39 26 L53 60" stroke="#BBF7D0" strokeWidth="1.8" />
            <path d="M82 28 L68 62" stroke="#BBF7D0" strokeWidth="1.8" />
          </g>
        </svg>
      );

    case 'shrimp':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="បង្គា">
          <g stroke="#7C2D12" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M88 30 L108 24 M89 35 L109 34" fill="none" stroke="#9A3412" strokeWidth="2" />
            <path d="M55 86 L48 98 M62 85 L58 98 M69 83 L68 96" fill="none" stroke="#9A3412" strokeWidth="2.2" />
            <path d="M74 88 C86 92 97 86 101 76 C91 74 82 77 74 82 Z" fill="#FB923C" />
            <path d="M74 82 C60 88 45 84 36 72 C28 60 32 42 46 33 C59 24 79 25 94 33 C82 39 74 44 65 44 C52 44 45 54 50 66 C54 74 64 78 74 75 Z" fill="#F97316" />
            <path d="M48 34 C53 40 53 47 47 52" fill="none" />
            <path d="M35 55 C42 54 47 58 47 64" fill="none" />
            <path d="M42 74 C49 70 55 72 57 78" fill="none" />
            <path d="M59 83 C63 77 67 76 71 80" fill="none" />
            <path d="M63 32 C74 30 85 31 94 33 C86 38 78 41 68 41 Z" fill="#FDBA74" />
            <circle cx="80" cy="34" r="3.2" fill="#18181B" stroke="none" />
            <circle cx="81" cy="33" r="1" fill="#FFFFFF" stroke="none" />
          </g>
        </svg>
      );

    case 'noodles':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="មី">
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M24 58 C26 37 44 28 60 28 C78 28 94 38 96 58 Z" fill="#FACC15" stroke="#A16207" strokeWidth="2.2" />
            <path d="M33 48 C43 38 56 38 66 47 M41 37 C54 32 68 35 78 45 M34 55 C48 48 68 48 86 55" fill="none" stroke="#CA8A04" strokeWidth="2.2" />
            <line x1="84" y1="18" x2="67" y2="57" stroke="#9A3412" strokeWidth="4" />
            <line x1="94" y1="21" x2="73" y2="57" stroke="#C2410C" strokeWidth="4" />
            <path d="M16 56 L104 56 C103 82 86 96 60 96 C34 96 17 82 16 56 Z" fill="#E0F2FE" stroke="#0F172A" strokeWidth="2.5" />
            <path d="M40 96 L80 96 L76 103 L44 103 Z" fill="#BAE6FD" stroke="#0F172A" strokeWidth="2.2" />
            <ellipse cx="60" cy="56" rx="44" ry="6" fill="none" stroke="#0F172A" strokeWidth="2.2" />
          </g>
        </svg>
      );

    case 'rice':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="បាយ">
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 54 C24 31 40 22 60 22 C80 22 96 31 98 54 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="2.2" />
            <circle cx="44" cy="40" r="2.2" fill="#E2E8F0" />
            <circle cx="58" cy="34" r="2.4" fill="#E2E8F0" />
            <circle cx="72" cy="41" r="2.2" fill="#E2E8F0" />
            <circle cx="52" cy="48" r="2.2" fill="#E2E8F0" />
            <circle cx="67" cy="49" r="2.2" fill="#E2E8F0" />
            <path d="M18 54 L102 54 C101 82 85 96 60 96 C35 96 19 82 18 54 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="2.5" />
            <path d="M42 96 L78 96 L74 103 L46 103 Z" fill="#C2410C" stroke="#7C2D12" strokeWidth="2.2" />
            <circle cx="38" cy="72" r="4" fill="#FED7AA" />
            <circle cx="60" cy="76" r="4.5" fill="#FED7AA" />
            <circle cx="82" cy="72" r="4" fill="#FED7AA" />
          </g>
        </svg>
      );

    case 'mushrooms':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ផ្សិត">
          <g stroke="#451A03" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="66" y="42" width="14" height="30" rx="6" fill="#FDE68A" />
            <path d="M51 44 C51 24 95 24 95 44 C95 50 51 50 51 44 Z" fill="#B45309" />
            <ellipse cx="73" cy="35" rx="8" ry="4" fill="#D97706" stroke="none" />
            <rect x="33" y="54" width="15" height="32" rx="6" fill="#FEF3C7" />
            <path d="M16 56 C16 34 64 34 64 56 C64 62 16 62 16 56 Z" fill="#92400E" />
            <ellipse cx="40" cy="46" rx="9" ry="4" fill="#D97706" stroke="none" />
            <rect x="70" y="72" width="14" height="26" rx="6" fill="#FEF3C7" />
            <path d="M56 74 C56 54 98 54 98 74 C98 80 56 80 56 74 Z" fill="#A16207" />
            <ellipse cx="77" cy="65" rx="8" ry="3.5" fill="#F59E0B" stroke="none" />
          </g>
        </svg>
      );

    case 'pork':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="សាច់">
          <g stroke="#7F1D1D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 46 L84 30 L102 46 L38 64 Z" fill="#EF4444" />
            <path d="M22 46 L38 64 L38 74 L22 56 Z" fill="#FDE68A" />
            <path d="M38 64 L102 46 L102 56 L38 74 Z" fill="#FCA5A5" />
            <path d="M33 52 L92 36" stroke="#FEF2F2" strokeWidth="4" />
            <path d="M18 68 L80 52 L98 70 L36 86 Z" fill="#DC2626" />
            <path d="M18 68 L36 86 L36 96 L18 78 Z" fill="#FDE68A" />
            <path d="M36 86 L98 70 L98 80 L36 96 Z" fill="#FECACA" />
            <path d="M28 74 L88 58" stroke="#FFFFFF" strokeWidth="4" />
          </g>
        </svg>
      );

    case 'eggplant':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ត្រប់">
          <g stroke="#3B0764" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M84 36 C70 48 56 64 38 73 C21 82 17 95 27 101 C39 108 62 98 79 80 C92 66 96 50 91 40 Z" fill="#9333EA" />
            <path d="M40 80 C55 72 68 58 78 46" fill="none" stroke="#D8B4FE" strokeWidth="4" />
            <path d="M80 37 L92 24 L98 30 L88 43 Z" fill="#4ADE80" stroke="#14532D" />
            <path d="M77 35 C83 35 89 39 92 46 C86 46 80 43 77 35 Z" fill="#22C55E" stroke="#14532D" />
            <path d="M92 24 L102 15" stroke="#15803D" strokeWidth="4" />
          </g>
        </svg>
      );

    case 'fish':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ត្រី">
          <g stroke="#0C4A6E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M86 60 L106 40 L102 60 L106 80 Z" fill="#38BDF8" />
            <path d="M52 38 L66 26 L72 38 Z" fill="#0284C7" />
            <ellipse cx="54" cy="60" rx="36" ry="22" fill="#0EA5E9" />
            <path d="M36 44 C42 54 42 66 36 76" fill="none" stroke="#BAE6FD" strokeWidth="2.5" />
            <path d="M50 42 C56 54 56 66 50 78" fill="none" stroke="#BAE6FD" strokeWidth="2.2" />
            <path d="M64 44 C70 54 70 66 64 76" fill="none" stroke="#BAE6FD" strokeWidth="2.2" />
            <circle cx="30" cy="54" r="4" fill="#FFFFFF" stroke="#0C4A6E" strokeWidth="2" />
            <circle cx="29" cy="54" r="1.8" fill="#0F172A" stroke="none" />
          </g>
        </svg>
      );

    case 'corn':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ពោត">
          <g stroke="#713F12" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="60" cy="52" rx="18" ry="34" fill="#FACC15" />
            <path d="M46 36 L74 36 M43 48 L77 48 M43 60 L77 60 M46 72 L74 72" stroke="#CA8A04" strokeWidth="2" />
            <path d="M52 20 L52 84 M60 18 L60 86 M68 20 L68 84" stroke="#CA8A04" strokeWidth="2" />
            <path d="M42 54 C30 68 34 94 56 100 C48 86 48 68 42 54 Z" fill="#22C55E" stroke="#14532D" />
            <path d="M78 54 C90 68 86 94 64 100 C72 86 72 68 78 54 Z" fill="#16A34A" stroke="#14532D" />
            <path d="M46 74 C52 88 68 88 74 74 C70 92 65 102 60 102 C55 102 50 92 46 74 Z" fill="#4ADE80" stroke="#14532D" />
          </g>
        </svg>
      );

    case 'papaya':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ល្ហុង">
          <g stroke="#7C2D12" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M60 18 C78 18 90 42 88 72 C86 94 74 104 60 104 C46 104 34 94 32 72 C30 42 42 18 60 18 Z" fill="#84CC16" stroke="#365314" />
            <path d="M60 30 C71 30 78 48 76 72 C75 88 68 94 60 94 C52 94 45 88 44 72 C42 48 49 30 60 30 Z" fill="#FB923C" />
            <circle cx="56" cy="54" r="2.6" fill="#18181B" stroke="none" />
            <circle cx="64" cy="58" r="2.6" fill="#18181B" stroke="none" />
            <circle cx="58" cy="66" r="2.6" fill="#18181B" stroke="none" />
            <circle cx="63" cy="74" r="2.6" fill="#18181B" stroke="none" />
            <circle cx="56" cy="80" r="2.6" fill="#18181B" stroke="none" />
          </g>
        </svg>
      );

    case 'crab':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ក្ដាម">
          <g stroke="#7F1D1D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M34 62 L18 52 M32 70 L16 70 M36 78 L22 88" fill="none" strokeWidth="3.5" />
            <path d="M86 62 L102 52 M88 70 L104 70 M84 78 L98 88" fill="none" strokeWidth="3.5" />
            <path d="M36 48 C22 40 20 26 30 22 C35 28 33 34 38 36 C43 32 41 24 44 22 C50 28 48 42 40 50 Z" fill="#EF4444" />
            <path d="M84 48 C98 40 100 26 90 22 C85 28 87 34 82 36 C77 32 79 24 76 22 C70 28 72 42 80 50 Z" fill="#EF4444" />
            <ellipse cx="60" cy="68" rx="28" ry="20" fill="#DC2626" />
            <circle cx="48" cy="48" r="4" fill="#FFFFFF" />
            <circle cx="72" cy="48" r="4" fill="#FFFFFF" />
            <circle cx="48" cy="48" r="1.8" fill="#18181B" stroke="none" />
            <circle cx="72" cy="48" r="1.8" fill="#18181B" stroke="none" />
            <path d="M51 73 C56 78 64 78 69 73" fill="none" stroke="#FEE2E2" strokeWidth="2.5" />
          </g>
        </svg>
      );

    case 'banana':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ចេក">
          <g stroke="#854D0E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 28 C58 24 88 46 92 84 C74 88 42 74 28 46 C24 37 28 30 36 28 Z" fill="#FDE047" />
            <path d="M26 52 C48 48 76 66 86 96 C64 98 34 86 20 62 C18 56 21 53 26 52 Z" fill="#FACC15" />
            <rect x="24" y="24" width="12" height="10" rx="3" fill="#A16207" />
          </g>
        </svg>
      );

    case 'apple':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ប៉ោម">
          <g stroke="#7F1D1D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M60 36 L62 20" stroke="#78350F" strokeWidth="4" />
            <path d="M63 26 C74 18 88 22 86 32 C76 36 67 32 63 26 Z" fill="#4ADE80" stroke="#14532D" />
            <path d="M60 38 C46 30 24 38 24 64 C24 88 42 102 54 98 C58 96 62 96 66 98 C78 102 96 88 96 64 C96 38 74 30 60 38 Z" fill="#EF4444" />
            <path d="M38 50 C34 58 34 66 36 74" fill="none" stroke="#FCA5A5" strokeWidth="4" />
          </g>
        </svg>
      );

    case 'milk':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ទឹកដោះគោ">
          <g stroke="#1E3A8A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 40 L60 22 L84 40 L84 98 L36 98 Z" fill="#EFF6FF" />
            <path d="M60 22 L84 40 L84 98 L68 98 L68 40 Z" fill="#DBEAFE" />
            <rect x="44" y="16" width="32" height="8" rx="3" fill="#3B82F6" />
            <rect x="36" y="54" width="48" height="24" fill="#60A5FA" />
            <circle cx="60" cy="66" r="8" fill="#FFFFFF" stroke="none" />
          </g>
        </svg>
      );

    case 'bread':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="នំប៉័ង">
          <g stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 72 C20 42 40 34 60 34 C80 34 100 42 100 72 C100 84 88 90 60 90 C32 90 20 84 20 72 Z" fill="#F59E0B" />
            <path d="M40 44 L48 56 M58 40 L66 54 M76 44 L82 56" stroke="#FEF3C7" strokeWidth="4" />
          </g>
        </svg>
      );

    case 'egg':
      return (
        <svg viewBox="0 0 120 120" className={className} aria-label="ពង">
          <g stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M60 22 C80 22 92 52 92 72 C92 92 78 102 60 102 C42 102 28 92 28 72 C28 52 40 22 60 22 Z" fill="#FEF3C7" />
            <path d="M44 46 C40 54 39 64 40 72" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          </g>
        </svg>
      );

    default:
      return (
        <div
          className={`${className} rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400`}
        >
          <ImageOff className="w-6 h-6" />
        </div>
      );
  }
};
