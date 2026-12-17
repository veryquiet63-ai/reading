export type AppMode = 'read' | 'blend' | 'quiz' | 'create';

export type BuiltInPictureId =
  | 'bok_choy'
  | 'shrimp'
  | 'noodles'
  | 'rice'
  | 'mushrooms'
  | 'pork'
  | 'eggplant'
  | 'fish'
  | 'corn'
  | 'papaya'
  | 'crab'
  | 'banana'
  | 'apple'
  | 'milk'
  | 'bread'
  | 'egg';

export type PictureId = string;

export type VocabCategory = 'បន្លែ' | 'ម្ហូប' | 'ផ្លែឈើ' | 'អាហារ' | 'សត្វ' | 'វត្ថុ' | 'ផ្សេងៗ';

export interface VocabItem {
  id: PictureId;
  word: string;
  readingHint: string;
  category: VocabCategory;
  imageDataUrl?: string;
  audioDataUrl?: string;
}

export type RowToken =
  | { id: string; type: 'syllable'; text: string }
  | { id: string; type: 'picture'; pictureId: PictureId };

export interface ReadingRow {
  id: string;
  syllables: string[];
  pictureId: PictureId;
}

export interface ReadingLesson {
  id: string;
  title: string;
  subtitle: string;
  referenceImage?: string;
  isCustom?: boolean;
  rows: ReadingRow[];
}

export type ConsonantSeries = 1 | 2;

export interface ConsonantItem {
  char: string;
  name: string;
  series: ConsonantSeries;
}

export interface VowelItem {
  char: string;
  name: string;
  displaySample: string;
  series1Spoken: string;
  series2Spoken: string;
}

export type WordVisibilityMode = 'covered' | 'peek' | 'shown';
export type ReadingSpeed = 'slow' | 'normal' | 'fast';
export type AudioMode = 'both' | 'voice' | 'chime' | 'mute';

export type PromptStyleId = 'realistic_photo' | 'realistic_3d' | 'storybook_art';

export interface PromptWordEntry {
  word: string;
  englishHint: string;
}

export type CustomAudioKind = 'syllable' | 'consonant' | 'vowel';
export type AudioInspectorScope =
  | 'all'
  | 'word'
  | 'syllable'
  | 'consonant'
  | 'vowel'
  | 'vowel-1'
  | 'vowel-2';

export interface AudioInspectorLaunch {
  scope?: AudioInspectorScope;
  focusKey?: string;
  syllableVowelFilter?: string;
  seedSyllables?: string[];
}

export interface CustomAudioItem {
  id: string;
  kind: CustomAudioKind;
  text: string;
  audioDataUrl: string;
}

export type AccessStatus = 'pending' | 'approved' | 'rejected';

export interface AccessRequest {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  note: string;
  status: AccessStatus;
  reviewedBy: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type PointerShapeId =
  | 'hand_classic'
  | 'hand_gloved'
  | 'magic_wand'
  | 'pencil_tip'
  | 'bamboo_stick'
  | 'cute_arrow'
  | 'custom_image';

export interface PointerConfig {
  enabled: boolean;
  shapeId: PointerShapeId;
  skinColor: string;
  accentColor: string;
  size: 'sm' | 'md' | 'lg';
  sizePx?: number;
  rotationDeg: number;
  flipX: boolean;
  showTapHalo: boolean;
  customImageDataUrl?: string;
}

export type TapBlendMode = 'manual' | 'auto-from-c' | 'auto-on-v';

export interface CloudAppPreferences {
  audioMode: AudioMode;
  tableConsonantChars: string[];
  tapBlendMode: TapBlendMode;
  pointerConfig: PointerConfig;
}

