export type AppMode = 'read' | 'blend' | 'quiz' | 'create';

export type PictureId =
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

export interface VocabItem {
  id: PictureId;
  word: string;
  readingHint: string;
  category: 'បន្លែ' | 'ម្ហូប' | 'ផ្លែឈើ' | 'អាហារ';
}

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

export interface ConsonantItem {
  char: string;
  name: string;
  series: 1 | 2;
}

export interface VowelItem {
  char: string;
  name: string;
  displaySample: string;
}

export type WordVisibilityMode = 'covered' | 'peek' | 'shown';
export type ReadingSpeed = 'slow' | 'normal' | 'fast';
