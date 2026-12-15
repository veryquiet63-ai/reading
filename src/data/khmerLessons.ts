import { ConsonantItem, PictureId, ReadingLesson, VocabItem, VowelItem } from '../types/reading';

export const VOCABULARY_ITEMS: Record<PictureId, VocabItem> = {
  bok_choy: {
    id: 'bok_choy',
    word: 'ស្ពៃ',
    readingHint: 'spai',
    category: 'បន្លែ',
  },
  shrimp: {
    id: 'shrimp',
    word: 'បង្គា',
    readingHint: 'bong-kea',
    category: 'ម្ហូប',
  },
  noodles: {
    id: 'noodles',
    word: 'មី',
    readingHint: 'mee',
    category: 'អាហារ',
  },
  rice: {
    id: 'rice',
    word: 'បាយ',
    readingHint: 'baay',
    category: 'អាហារ',
  },
  mushrooms: {
    id: 'mushrooms',
    word: 'ផ្សិត',
    readingHint: 'phset',
    category: 'បន្លែ',
  },
  pork: {
    id: 'pork',
    word: 'សាច់',
    readingHint: 'sach',
    category: 'ម្ហូប',
  },
  eggplant: {
    id: 'eggplant',
    word: 'ត្រប់',
    readingHint: 'trop',
    category: 'បន្លែ',
  },
  fish: {
    id: 'fish',
    word: 'ត្រី',
    readingHint: 'trei',
    category: 'ម្ហូប',
  },
  corn: {
    id: 'corn',
    word: 'ពោត',
    readingHint: 'poot',
    category: 'បន្លែ',
  },
  papaya: {
    id: 'papaya',
    word: 'ល្ហុង',
    readingHint: 'lhong',
    category: 'ផ្លែឈើ',
  },
  crab: {
    id: 'crab',
    word: 'ក្ដាម',
    readingHint: 'kdaam',
    category: 'ម្ហូប',
  },
  banana: {
    id: 'banana',
    word: 'ចេក',
    readingHint: 'chek',
    category: 'ផ្លែឈើ',
  },
  apple: {
    id: 'apple',
    word: 'ប៉ោម',
    readingHint: 'paom',
    category: 'ផ្លែឈើ',
  },
  milk: {
    id: 'milk',
    word: 'ទឹកដោះគោ',
    readingHint: 'teuk-doh-ko',
    category: 'អាហារ',
  },
  bread: {
    id: 'bread',
    word: 'នំប៉័ង',
    readingHint: 'nom-pang',
    category: 'អាហារ',
  },
  egg: {
    id: 'egg',
    word: 'ពង',
    readingHint: 'pong',
    category: 'ម្ហូប',
  },
};

export const VOCAB_LIST: VocabItem[] = Object.values(VOCABULARY_ITEMS);

export const DEFAULT_LESSONS: ReadingLesson[] = [
  {
    id: 'lesson-kha',
    title: 'ខា ខា',
    subtitle: 'អត្ថបទគំរូទី ១ · ព្យញ្ជនៈ ខ + ស្រៈ ា',
    referenceImage: '/assets/aistudio/image_f289e271.png',
    rows: [
      { id: 'kha-1', syllables: ['ខា', 'ខា', 'ឆា'], pictureId: 'bok_choy' },
      { id: 'kha-2', syllables: ['ខា', 'ខា', 'ឆា'], pictureId: 'shrimp' },
      { id: 'kha-3', syllables: ['ខា', 'ខា', 'ឆា'], pictureId: 'noodles' },
      { id: 'kha-4', syllables: ['ខា', 'ខា', 'ឆា'], pictureId: 'rice' },
    ],
  },
  {
    id: 'lesson-ki',
    title: 'កិ កិ',
    subtitle: 'អត្ថបទគំរូទី ២ · ព្យញ្ជនៈ ក + ស្រៈ ិ',
    referenceImage: '/assets/aistudio/image_68cc5628.png',
    rows: [
      { id: 'ki-1', syllables: ['កិ', 'កិ', 'ឆា'], pictureId: 'mushrooms' },
      { id: 'ki-2', syllables: ['កិ', 'កិ', 'ឆា'], pictureId: 'noodles' },
      { id: 'ki-3', syllables: ['កិ', 'កិ', 'ឆា'], pictureId: 'pork' },
      { id: 'ki-4', syllables: ['កិ', 'កិ', 'ឆា'], pictureId: 'eggplant' },
    ],
  },
  {
    id: 'lesson-cha',
    title: 'ចា ចា',
    subtitle: 'អត្ថបទបន្ថែមទី ៣ · ព្យញ្ជនៈ ច + ស្រៈ ា',
    rows: [
      { id: 'cha-1', syllables: ['ចា', 'ចា', 'ឆា'], pictureId: 'fish' },
      { id: 'cha-2', syllables: ['ចា', 'ចា', 'ឆា'], pictureId: 'corn' },
      { id: 'cha-3', syllables: ['ចា', 'ចា', 'ឆា'], pictureId: 'crab' },
      { id: 'cha-4', syllables: ['ចា', 'ចា', 'ឆា'], pictureId: 'egg' },
    ],
  },
  {
    id: 'lesson-ka',
    title: 'កា កា',
    subtitle: 'អត្ថបទបន្ថែមទី ៤ · ព្យញ្ជនៈ ក + ស្រៈ ា',
    rows: [
      { id: 'ka-1', syllables: ['កា', 'កា', 'រក'], pictureId: 'banana' },
      { id: 'ka-2', syllables: ['កា', 'កា', 'រក'], pictureId: 'apple' },
      { id: 'ka-3', syllables: ['កា', 'កា', 'រក'], pictureId: 'milk' },
      { id: 'ka-4', syllables: ['កា', 'កា', 'រក'], pictureId: 'bread' },
    ],
  },
];

export const CORE_CONSONANTS: ConsonantItem[] = [
  { char: 'ក', name: 'ក', series: 1 },
  { char: 'ខ', name: 'ខ', series: 1 },
  { char: 'ច', name: 'ច', series: 1 },
  { char: 'ឆ', name: 'ឆ', series: 1 },
  { char: 'ត', name: 'ត', series: 1 },
  { char: 'ប', name: 'ប', series: 1 },
  { char: 'ម', name: 'ម', series: 2 },
  { char: 'ទ', name: 'ទ', series: 2 },
];

export const CORE_VOWELS: VowelItem[] = [
  { char: 'ា', name: 'ស្រៈ ា', displaySample: 'ា' },
  { char: 'ិ', name: 'ស្រៈ ិ', displaySample: 'ិ' },
  { char: 'ី', name: 'ស្រៈ ី', displaySample: 'ី' },
  { char: 'ឹ', name: 'ស្រៈ ឹ', displaySample: 'ឹ' },
  { char: 'ុ', name: 'ស្រៈ ុ', displaySample: 'ុ' },
  { char: 'ូ', name: 'ស្រៈ ូ', displaySample: 'ូ' },
  { char: 'េ', name: 'ស្រៈ េ', displaySample: 'េ' },
  { char: 'ោ', name: 'ស្រៈ ោ', displaySample: 'ោ' },
];
