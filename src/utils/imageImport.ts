import { PromptStyleId, PromptWordEntry } from '../types/reading';

const STYLE_DIRECTIVES: Record<PromptStyleId, string> = {
  realistic_photo:
    'Ultra-realistic studio product photograph, crisp natural lighting, vivid true-to-life textures, isolated centered on a pure solid white background (#FFFFFF), clean edges, child-friendly educational flashcard style, NO text, NO labels, NO watermarks.',
  realistic_3d:
    'Photorealistic 3D studio render, soft diffused lighting, lifelike natural materials and textures, centered single object on a pure white background (#FFFFFF), clean educational icon for kids, NO text, NO letters, NO watermarks.',
  storybook_art:
    'Highly detailed realistic children textbook illustration, natural lifelike colors and shading, crisp clean outline, isolated centered on a pure white background (#FFFFFF), NO text, NO captions, NO watermarks.',
};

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
