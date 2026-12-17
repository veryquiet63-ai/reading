import { PointerConfig, PointerShapeId } from '../types/reading';

const POINTER_STORAGE_KEY = 'aan_sabay_pointer_config_v1';

export const MIN_POINTER_SIZE_PX = 20;
export const MAX_POINTER_SIZE_PX = 120;

export const POINTER_SIZE_PRESETS: { id: 'sm' | 'md' | 'lg'; label: string; px: number }[] = [
  { id: 'sm', label: 'តូច', px: 28 },
  { id: 'md', label: 'មធ្យម', px: 40 },
  { id: 'lg', label: 'ធំ', px: 60 },
];

export const LEGACY_POINTER_SIZE_PX: Record<PointerConfig['size'], number> = {
  sm: 28,
  md: 40,
  lg: 60,
};

export function clampPointerSizePx(px: number): number {
  if (!Number.isFinite(px)) return 40;
  return Math.max(MIN_POINTER_SIZE_PX, Math.min(MAX_POINTER_SIZE_PX, Math.round(px)));
}

export function getPointerBasePx(config: Pick<PointerConfig, 'size' | 'sizePx'>): number {
  if (typeof config.sizePx === 'number' && Number.isFinite(config.sizePx)) {
    return clampPointerSizePx(config.sizePx);
  }
  return LEGACY_POINTER_SIZE_PX[config.size] ?? 40;
}

export const DEFAULT_POINTER_CONFIG: PointerConfig = {
  enabled: true,
  shapeId: 'hand_classic',
  skinColor: '#FFE2C4',
  accentColor: '#E11D74',
  size: 'md',
  sizePx: 40,
  rotationDeg: -12,
  flipX: false,
  showTapHalo: true,
};

export interface PointerShapeMeta {
  id: Exclude<PointerShapeId, 'custom_image'>;
  label: string;
}

export const POINTER_SHAPE_OPTIONS: PointerShapeMeta[] = [
  { id: 'hand_classic', label: 'ដៃកុមារ' },
  { id: 'hand_gloved', label: 'ដៃស្រោមស' },
  { id: 'magic_wand', label: 'ដំបងផ្កាយ' },
  { id: 'pencil_tip', label: 'ខ្មៅដៃ' },
  { id: 'bamboo_stick', label: 'ឈើចង្អុល' },
  { id: 'cute_arrow', label: 'ព្រួញចង្អុល' },
];

export const POINTER_BODY_SWATCHES: { color: string; label: string }[] = [
  { color: '#FFE2C4', label: 'ស្បែកស្រស់' },
  { color: '#F5C49E', label: 'ស្បែកត្នោតស្រាល' },
  { color: '#FFFFFF', label: 'សស្អាត' },
  { color: '#FDE047', label: 'លឿងភ្លឺ' },
  { color: '#BAE6FD', label: 'ខៀវស្រទន់' },
  { color: '#FBCFE8', label: 'ផ្កាឈូក' },
];

export const POINTER_ACCENT_SWATCHES: { color: string; label: string }[] = [
  { color: '#E11D74', label: 'ផ្កាឈូក' },
  { color: '#2563EB', label: 'ខៀវ' },
  { color: '#D97706', label: 'លឿងទុំ' },
  { color: '#059669', label: 'បៃតង' },
  { color: '#7C3AED', label: 'ស្វាយ' },
  { color: '#1C1917', label: 'ខ្មៅ' },
];

const VALID_SHAPES = new Set<PointerShapeId>([
  'hand_classic',
  'hand_gloved',
  'magic_wand',
  'pencil_tip',
  'bamboo_stick',
  'cute_arrow',
  'custom_image',
]);

export function normalizePointerConfig(raw: unknown): PointerConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_POINTER_CONFIG;
  const parsed = raw as Partial<PointerConfig>;
  const shapeId =
    parsed.shapeId && VALID_SHAPES.has(parsed.shapeId)
      ? parsed.shapeId
      : DEFAULT_POINTER_CONFIG.shapeId;

  const customImageDataUrl =
    typeof parsed.customImageDataUrl === 'string' &&
    parsed.customImageDataUrl.startsWith('data:image/') &&
    parsed.customImageDataUrl.length <= 250000
      ? parsed.customImageDataUrl
      : undefined;

  const sizePx =
    typeof parsed.sizePx === 'number' && Number.isFinite(parsed.sizePx)
      ? clampPointerSizePx(parsed.sizePx)
      : LEGACY_POINTER_SIZE_PX[
          parsed.size === 'sm' || parsed.size === 'md' || parsed.size === 'lg'
            ? parsed.size
            : DEFAULT_POINTER_CONFIG.size
        ];

  return {
    enabled:
      typeof parsed.enabled === 'boolean'
        ? parsed.enabled
        : DEFAULT_POINTER_CONFIG.enabled,
    shapeId:
      shapeId === 'custom_image' && !customImageDataUrl
        ? DEFAULT_POINTER_CONFIG.shapeId
        : shapeId,
    skinColor:
      typeof parsed.skinColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.skinColor)
        ? parsed.skinColor
        : DEFAULT_POINTER_CONFIG.skinColor,
    accentColor:
      typeof parsed.accentColor === 'string' &&
      /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
        ? parsed.accentColor
        : DEFAULT_POINTER_CONFIG.accentColor,
    size: sizePx <= 32 ? 'sm' : sizePx <= 50 ? 'md' : 'lg',
    sizePx,
    rotationDeg:
      typeof parsed.rotationDeg === 'number' && Number.isFinite(parsed.rotationDeg)
        ? Math.max(-45, Math.min(45, Math.round(parsed.rotationDeg)))
        : DEFAULT_POINTER_CONFIG.rotationDeg,
    flipX:
      typeof parsed.flipX === 'boolean'
        ? parsed.flipX
        : DEFAULT_POINTER_CONFIG.flipX,
    showTapHalo:
      typeof parsed.showTapHalo === 'boolean'
        ? parsed.showTapHalo
        : DEFAULT_POINTER_CONFIG.showTapHalo,
    ...(customImageDataUrl ? { customImageDataUrl } : {}),
  };
}

export function loadPointerConfig(): PointerConfig {
  try {
    const raw = localStorage.getItem(POINTER_STORAGE_KEY);
    if (!raw) return DEFAULT_POINTER_CONFIG;
    return normalizePointerConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_POINTER_CONFIG;
  }
}

export function savePointerConfig(config: PointerConfig): void {
  try {
    localStorage.setItem(POINTER_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

function clearNearWhitePixels(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;
    const minChannel = Math.min(r, g, b);
    const maxChannel = Math.max(r, g, b);
    const spread = maxChannel - minChannel;
    if (minChannel >= 240 && spread <= 22) {
      data[i + 3] = 0;
    } else if (minChannel >= 218 && spread <= 26) {
      const fade = Math.round(((240 - minChannel) / 22) * a);
      data[i + 3] = Math.max(0, Math.min(a, fade));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function renderImageToDataUrl(
  src: string,
  maxDim = 256,
  removeWhiteBg = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('មិនអាចអានរូបភាពនេះបានទេ។'));
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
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
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      if (removeWhiteBg) {
        clearNearWhitePixels(ctx, targetW, targetH);
      }
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = src;
  });
}

export function processImportedPointerFile(
  file: File,
  removeWhiteBg = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('មិនអាចបើកឯកសាររូបភាពបានទេ។'));
    reader.onload = () => {
      const src = String(reader.result || '');
      renderImageToDataUrl(src, 256, removeWhiteBg).then(resolve).catch(reject);
    };
    reader.readAsDataURL(file);
  });
}

export function removeWhiteBackgroundFromDataUrl(dataUrl: string): Promise<string> {
  return renderImageToDataUrl(dataUrl, 256, true);
}

export type PointerPromptStyle = 'cartoon_2d' | 'clay_3d' | 'storybook';

export interface PointerPromptPreset {
  id: string;
  label: string;
  subjectEn: string;
}

export const POINTER_PROMPT_PRESETS: PointerPromptPreset[] = [
  {
    id: 'kid_hand',
    label: 'ដៃកុមារចង្អុល',
    subjectEn:
      'cute cartoon child hand with index finger pointing toward the top-left corner and a cheerful pink wristband',
  },
  {
    id: 'gloved_hand',
    label: 'ដៃស្រោមស',
    subjectEn:
      'classic storybook white-gloved cartoon hand pointing toward the top-left corner with a bright blue cuff',
  },
  {
    id: 'cat_paw',
    label: 'ដៃឆ្មាគួរឱ្យស្រឡាញ់',
    subjectEn:
      'cute cartoon tabby cat paw pointing gently toward the top-left corner with soft pink toe pads',
  },
  {
    id: 'magic_wand',
    label: 'ដំបងផ្កាយវេទមន្ត',
    subjectEn:
      'cute golden star magic wand reading pointer angled toward the top-left corner with tiny sparkles at the tip',
  },
  {
    id: 'pencil',
    label: 'ខ្មៅដៃកុមារ',
    subjectEn:
      'cute friendly yellow wooden pencil reading pointer angled toward the top-left corner with a pink eraser',
  },
  {
    id: 'teacher_stick',
    label: 'ឈើចង្អុលគ្រូ',
    subjectEn:
      'colorful teacher reading pointer stick with a bright red rounded pointing tip angled toward the top-left corner',
  },
];

const POINTER_STYLE_DIRECTIVES: Record<PointerPromptStyle, string> = {
  cartoon_2d:
    'Clean flat 2D vector sticker illustration, crisp smooth dark outlines, vibrant child-friendly colors, square 1:1 icon composition',
  clay_3d:
    'Cute soft 3D clay render sticker icon, smooth matte finish, gentle studio lighting, square 1:1 icon composition',
  storybook:
    'Charming children picture-book hand-painted illustration, clean crisp edges, warm playful colors, square 1:1 icon composition',
};

export function buildPointerAiPrompt(
  subjectEn: string,
  style: PointerPromptStyle,
  customExtra?: string
): string {
  const cleanSubject = subjectEn.trim() || POINTER_PROMPT_PRESETS[0].subjectEn;
  const extraPart = customExtra?.trim() ? `, ${customExtra.trim()}` : '';
  return [
    `Create a single ${cleanSubject}${extraPart}.`,
    `${POINTER_STYLE_DIRECTIVES[style]}.`,
    'Isolated centered on a pure solid white background (#FFFFFF) with generous white margin around all edges so it can be cut out cleanly as a transparent UI pointer.',
    'Important: NO text, NO letters, NO numbers, NO drop shadow on the white background, NO frame or border.',
  ].join(' ');
}
