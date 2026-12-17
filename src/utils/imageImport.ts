import { PROMPT_PRESET_PACKS } from '../data/khmerLessons';
import { PromptStyleId, PromptWordEntry, VocabCategory, VocabItem } from '../types/reading';

const STYLE_DIRECTIVES: Record<PromptStyleId, string> = {
  realistic_photo:
    'Ultra-realistic studio product photograph, crisp natural lighting, vivid true-to-life textures, isolated centered on a pure solid white background (#FFFFFF), clean edges, child-friendly educational flashcard style, NO text, NO labels, NO watermarks.',
  realistic_3d:
    'Photorealistic 3D studio render, soft diffused lighting, lifelike natural materials and textures, centered single object on a pure white background (#FFFFFF), clean educational icon for kids, NO text, NO letters, NO watermarks.',
  storybook_art:
    'Highly detailed realistic children textbook illustration, natural lifelike colors and shading, crisp clean outline, isolated centered on a pure white background (#FFFFFF), NO text, NO captions, NO watermarks.',
};

const HINT_STOP_WORDS = new Set([
  'fresh',
  'cute',
  'white',
  'yellow',
  'green',
  'red',
  'brown',
  'orange',
  'purple',
  'black',
  'blue',
  'golden',
  'bright',
  'cozy',
  'small',
  'open',
  'whole',
  'ripe',
  'slice',
  'sliced',
  'cooked',
  'friendly',
  'fluffy',
  'gentle',
  'baby',
  'side',
  'view',
  'with',
  'and',
  'or',
  'of',
  'in',
  'top',
  'half',
  'showing',
  'bowl',
  'bunch',
  'glass',
  'bottle',
  'carton',
  'three',
  'sitting',
  'kids',
  'asian',
  'land',
  'sea',
  'river',
  'farm',
  'sweet',
  'wooden',
  'colorful',
  'classic',
  'compact',
  'sharp',
  'leaf',
  'seeds',
  'flesh',
  'stem',
  'ears',
  'husks',
  'chopsticks',
  'steamed',
  'baked',
  'silver',
  'tabby',
  'bok',
  'image',
  'img',
  'photo',
  'picture',
  'pic',
  'download',
  'untitled',
  'generated',
  'gemini',
  'chatgpt',
]);

const PACK_CATEGORY_HINTS: Record<string, VocabCategory> = {
  animals: 'សត្វ',
  wild_animals: 'សត្វ',
  school: 'វត្ថុ',
  home_items: 'វត្ថុ',
  vehicles: 'វត្ថុ',
  clothes: 'វត្ថុ',
  toys_music: 'វត្ថុ',
  nature: 'ផ្សេងៗ',
  body_parts: 'ផ្សេងៗ',
};

const WORD_CATEGORY_OVERRIDES: Record<string, VocabCategory> = {
  ស្វាយ: 'ផ្លែឈើ',
  ឪឡឹក: 'ផ្លែឈើ',
  ម្នាស់: 'ផ្លែឈើ',
  ក្រូច: 'ផ្លែឈើ',
  ទំពាំងបាយជូរ: 'ផ្លែឈើ',
  ស្ត្រប៊ែរី: 'ផ្លែឈើ',
  ការ៉ុត: 'បន្លែ',
  ប៉េងប៉ោះ: 'បន្លែ',
  ល្ពៅ: 'បន្លែ',
  ត្រសក់: 'បន្លែ',
  បបរ: 'អាហារ',
  គុយទាវ: 'អាហារ',
  នំបញ្ចុក: 'អាហារ',
  សម្ល: 'ម្ហូប',
  សាច់គោ: 'ម្ហូប',
  នំខេក: 'អាហារ',
  ការ៉េម: 'អាហារ',
  ទឹកសុទ្ធ: 'អាហារ',
  ទឹកក្រូច: 'អាហារ',
  ទឹកអំពៅ: 'អាហារ',
};

export function containsKhmerText(text: string): boolean {
  return /[\u1780-\u17FF]/.test(text);
}

export function inferCategoryForWord(
  word: string,
  existingVocab: VocabItem[]
): VocabCategory {
  const clean = word.trim();
  const existing = existingVocab.find((v) => v.word.trim() === clean);
  if (existing) return existing.category;
  if (WORD_CATEGORY_OVERRIDES[clean]) return WORD_CATEGORY_OVERRIDES[clean];

  for (const pack of PROMPT_PRESET_PACKS) {
    if (pack.entries.some((e) => e.word.trim() === clean)) {
      if (PACK_CATEGORY_HINTS[pack.id]) {
        return PACK_CATEGORY_HINTS[pack.id];
      }
    }
  }
  return 'ផ្សេងៗ';
}

export function parseWordLines(rawText: string): PromptWordEntry[] {
  return rawText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separatorMatch = line.match(/^(.+?)\s*[-–:|]\s*(.+)$/);
      if (separatorMatch) {
        return {
          word: separatorMatch[1].trim(),
          englishHint: separatorMatch[2].trim(),
        };
      }
      return {
        word: line,
        englishHint: line,
      };
    });
}

export function serializeWordLines(entries: PromptWordEntry[]): string {
  return entries
    .map((entry) =>
      entry.englishHint && entry.englishHint !== entry.word
        ? `${entry.word} - ${entry.englishHint}`
        : entry.word
    )
    .join('\n');
}

export function generateBatchPromptText(
  entries: PromptWordEntry[],
  style: PromptStyleId,
  mode: 'itemized' | 'grid'
): string {
  const styleDesc = STYLE_DIRECTIVES[style];
  if (entries.length === 0) {
    return 'សូមបញ្ចូលពាក្យយ៉ាងតិច ១ ពាក្យ ដើម្បីបង្កើត Prompt ។';
  }

  if (mode === 'grid') {
    const itemList = entries
      .map((entry, idx) => `${idx + 1}. "${entry.word}" (${entry.englishHint})`)
      .join('\n');
    return [
      `Create a clean, well-spaced grid of ${entries.length} separate realistic educational flashcards on a pure solid white background (#FFFFFF), one object per cell with generous white space between each item so they can be cropped individually.`,
      `Visual Style: ${styleDesc}`,
      '',
      'Items to generate (in exact order, left-to-right, top-to-bottom):',
      itemList,
      '',
      'Important: Do NOT write any text, numbers, borders, or labels inside the images.',
    ].join('\n');
  }

  const lines = [
    `Generate ${entries.length} separate square (1:1) images, one for each item below. Save or number them in exact order so they can be imported cleanly.`,
    `Shared Style for ALL images: ${styleDesc}`,
    '',
  ];

  entries.forEach((entry, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    lines.push(
      `[${num}] Khmer Word: "${entry.word}" | Prompt: Single centered ${entry.englishHint}, ${styleDesc}`
    );
  });

  return lines.join('\n');
}

export function guessWordFromFilename(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '');
  const cleaned = base.replace(/^\d+[\s._-]*/, '').replace(/[_-]+/g, ' ').trim();
  return cleaned || 'រូបភាពថ្មី';
}

export interface FilenameMatchResult {
  word: string;
  category: VocabCategory;
  replaceExistingId?: string;
  matchedConfidently: boolean;
}

export function matchImportMetadataFromFilename(
  filename: string,
  existingVocab: VocabItem[],
  parsedEntries: PromptWordEntry[],
  fallbackIndex: number,
  allowPositionalFallback: boolean
): FilenameMatchResult {
  const baseNoExt = filename.replace(/\.[^/.]+$/, '').trim();
  const normalizedLower = baseNoExt.toLowerCase();
  const fileTokens = normalizedLower
    .split(/[\s._\-()[\]]+/)
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !HINT_STOP_WORDS.has(t));

  // 1. Direct Khmer word match inside filename
  for (const v of existingVocab) {
    const w = v.word.trim();
    if (w && baseNoExt.includes(w)) {
      return {
        word: w,
        category: v.category,
        replaceExistingId: v.id,
        matchedConfidently: true,
      };
    }
  }
  for (const entry of parsedEntries) {
    const w = entry.word.trim();
    if (w && baseNoExt.includes(w)) {
      const existing = existingVocab.find((v) => v.word.trim() === w);
      return {
        word: w,
        category: inferCategoryForWord(w, existingVocab),
        replaceExistingId: existing?.id,
        matchedConfidently: true,
      };
    }
  }
  for (const pack of PROMPT_PRESET_PACKS) {
    for (const entry of pack.entries) {
      const w = entry.word.trim();
      if (w && baseNoExt.includes(w)) {
        const existing = existingVocab.find((v) => v.word.trim() === w);
        return {
          word: w,
          category: inferCategoryForWord(w, existingVocab),
          replaceExistingId: existing?.id,
          matchedConfidently: true,
        };
      }
    }
  }

  // 2. Match English hint / ID keywords from existingVocab, parsedEntries, and preset packs
  interface CandidateMatch {
    word: string;
    category: VocabCategory;
    existingId?: string;
    keywords: string[];
  }
  const candidates: CandidateMatch[] = [];

  existingVocab.forEach((v) => {
    const hintTokens = `${v.id.replace(/[_-]+/g, ' ')} ${v.readingHint}`
      .toLowerCase()
      .split(/[\s._\-(),]+/)
      .filter((t) => t.length >= 3 && !HINT_STOP_WORDS.has(t));
    candidates.push({
      word: v.word,
      category: v.category,
      existingId: v.id,
      keywords: hintTokens,
    });
  });

  parsedEntries.forEach((entry) => {
    const hintTokens = entry.englishHint
      .toLowerCase()
      .split(/[\s._\-(),]+/)
      .filter((t) => t.length >= 3 && !HINT_STOP_WORDS.has(t));
    const existing = existingVocab.find((v) => v.word.trim() === entry.word.trim());
    candidates.push({
      word: entry.word,
      category: inferCategoryForWord(entry.word, existingVocab),
      existingId: existing?.id,
      keywords: hintTokens,
    });
  });

  PROMPT_PRESET_PACKS.forEach((pack) => {
    pack.entries.forEach((entry) => {
      const hintTokens = entry.englishHint
        .toLowerCase()
        .split(/[\s._\-(),]+/)
        .filter((t) => t.length >= 3 && !HINT_STOP_WORDS.has(t));
      const existing = existingVocab.find((v) => v.word.trim() === entry.word.trim());
      candidates.push({
        word: entry.word,
        category: inferCategoryForWord(entry.word, existingVocab),
        existingId: existing?.id,
        keywords: hintTokens,
      });
    });
  });

  if (fileTokens.length > 0) {
    let bestScore = 0;
    let bestCandidate: CandidateMatch | null = null;
    for (const cand of candidates) {
      let score = 0;
      for (const ft of fileTokens) {
        if (cand.keywords.includes(ft)) {
          score += 3;
        } else if (cand.keywords.some((kw) => kw.startsWith(ft) || ft.startsWith(kw))) {
          score += 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = cand;
      }
    }
    if (bestCandidate && bestScore >= 2) {
      return {
        word: bestCandidate.word,
        category: bestCandidate.category,
        replaceExistingId: bestCandidate.existingId,
        matchedConfidently: true,
      };
    }
  }

  // 3. Explicit leading 1-based numbering like "01.png" or "03_something.png"
  const leadingNumMatch = baseNoExt.match(/^0*(\d{1,2})(?:$|[\s._-])/);
  if (leadingNumMatch) {
    const idx = Number(leadingNumMatch[1]) - 1;
    if (idx >= 0 && idx < parsedEntries.length) {
      const entry = parsedEntries[idx];
      const existing = existingVocab.find((v) => v.word.trim() === entry.word.trim());
      return {
        word: entry.word,
        category: inferCategoryForWord(entry.word, existingVocab),
        replaceExistingId: existing?.id,
        matchedConfidently: true,
      };
    }
  }

  // 4. Positional fallback ONLY when user selected matching count of batch files
  if (allowPositionalFallback && parsedEntries[fallbackIndex]) {
    const entry = parsedEntries[fallbackIndex];
    const existing = existingVocab.find((v) => v.word.trim() === entry.word.trim());
    return {
      word: entry.word,
      category: inferCategoryForWord(entry.word, existingVocab),
      replaceExistingId: existing?.id,
      matchedConfidently: true,
    };
  }

  // 5. Fallback to cleaned filename (mark unconfirmed if not Khmer so user picks/confirms)
  const guessed = guessWordFromFilename(filename);
  const existingByWord = existingVocab.find((v) => v.word.trim() === guessed.trim());
  return {
    word: containsKhmerText(guessed) ? guessed : '',
    category: existingByWord?.category || 'ផ្សេងៗ',
    replaceExistingId: existingByWord?.id,
    matchedConfidently: containsKhmerText(guessed),
  };
}

export function compressImageToDataUrl(file: File, maxDim = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Try WebP first for compact size, fallback to JPEG
        const webp = canvas.toDataURL('image/webp', 0.84);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
