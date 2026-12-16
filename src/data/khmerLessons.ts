import {
  BuiltInPictureId,
  ConsonantItem,
  PromptWordEntry,
  ReadingLesson,
  VocabItem,
  VowelItem,
} from '../types/reading';

export const BUILT_IN_VOCABULARY: Record<BuiltInPictureId, VocabItem> = {
  bok_choy: {
    id: 'bok_choy',
    word: 'ស្ពៃ',
    readingHint: 'fresh green bok choy vegetable',
    category: 'បន្លែ',
  },
  shrimp: {
    id: 'shrimp',
    word: 'បង្គា',
    readingHint: 'fresh orange cooked shrimp prawn',
    category: 'ម្ហូប',
  },
  noodles: {
    id: 'noodles',
    word: 'មី',
    readingHint: 'bowl of yellow egg noodles with chopsticks',
    category: 'អាហារ',
  },
  rice: {
    id: 'rice',
    word: 'បាយ',
    readingHint: 'bowl of steamed white jasmine rice',
    category: 'អាហារ',
  },
  mushrooms: {
    id: 'mushrooms',
    word: 'ផ្សិត',
    readingHint: 'three fresh brown shiitake mushrooms',
    category: 'បន្លែ',
  },
  pork: {
    id: 'pork',
    word: 'សាច់',
    readingHint: 'fresh sliced pork belly meat',
    category: 'ម្ហូប',
  },
  eggplant: {
    id: 'eggplant',
    word: 'ត្រប់',
    readingHint: 'shiny purple Asian eggplant with green stem',
    category: 'បន្លែ',
  },
  fish: {
    id: 'fish',
    word: 'ត្រី',
    readingHint: 'fresh whole silver river fish',
    category: 'ម្ហូប',
  },
  corn: {
    id: 'corn',
    word: 'ពោត',
    readingHint: 'fresh yellow sweet corn cob with green husks',
    category: 'បន្លែ',
  },
  papaya: {
    id: 'papaya',
    word: 'ល្ហុង',
    readingHint: 'ripe papaya cut in half showing orange flesh and black seeds',
    category: 'ផ្លែឈើ',
  },
  crab: {
    id: 'crab',
    word: 'ក្ដាម',
    readingHint: 'red cooked sea crab',
    category: 'ម្ហូប',
  },
  banana: {
    id: 'banana',
    word: 'ចេក',
    readingHint: 'bunch of ripe yellow bananas',
    category: 'ផ្លែឈើ',
  },
  apple: {
    id: 'apple',
    word: 'ប៉ោម',
    readingHint: 'fresh red apple with green leaf',
    category: 'ផ្លែឈើ',
  },
  milk: {
    id: 'milk',
    word: 'ទឹកដោះគោ',
    readingHint: 'glass bottle or carton of fresh white milk',
    category: 'អាហារ',
  },
  bread: {
    id: 'bread',
    word: 'នំប៉័ង',
    readingHint: 'golden baked bread loaf',
    category: 'អាហារ',
  },
  egg: {
    id: 'egg',
    word: 'ពង',
    readingHint: 'fresh farm egg',
    category: 'ម្ហូប',
  },
};

export const VOCABULARY_ITEMS: Record<string, VocabItem> = BUILT_IN_VOCABULARY;
export const VOCAB_LIST: VocabItem[] = Object.values(BUILT_IN_VOCABULARY);

export interface PromptPack {
  id: string;
  label: string;
  entries: PromptWordEntry[];
}

export const PROMPT_PRESET_PACKS: PromptPack[] = [
  {
    id: 'built_in_16',
    label: 'ពាក្យមេរៀនទាំង ១៦',
    entries: VOCAB_LIST.map((item) => ({
      word: item.word,
      englishHint: item.readingHint,
    })),
  },
  {
    id: 'animals',
    label: 'សត្វ (៨ មុខ)',
    entries: [
      { word: 'ឆ្កែ', englishHint: 'friendly golden puppy dog sitting' },
      { word: 'ឆ្មា', englishHint: 'cute fluffy orange tabby kitten sitting' },
      { word: 'ទា', englishHint: 'cute white farm duck' },
      { word: 'មាន់', englishHint: 'colorful farm rooster chicken' },
      { word: 'គោ', englishHint: 'gentle brown and white cow' },
      { word: 'ដំរី', englishHint: 'cute baby Asian elephant' },
      { word: 'ទន្សាយ', englishHint: 'fluffy white rabbit with pink ears' },
      { word: 'អណ្ដើក', englishHint: 'friendly green land turtle' },
    ],
  },
  {
    id: 'fruits_veg',
    label: 'ផ្លែឈើ & បន្លែ (៨ មុខ)',
    entries: [
      { word: 'ស្វាយ', englishHint: 'ripe golden yellow mango fruit with green leaf' },
      { word: 'ឪឡឹក', englishHint: 'fresh sliced red watermelon wedge' },
      { word: 'ម្នាស់', englishHint: 'whole fresh golden pineapple' },
      { word: 'ក្រូច', englishHint: 'fresh ripe orange fruit with leaf' },
      { word: 'ការ៉ុត', englishHint: 'fresh orange carrot with green top' },
      { word: 'ប៉េងប៉ោះ', englishHint: 'fresh ripe red tomato' },
      { word: 'ល្ពៅ', englishHint: 'whole orange pumpkin' },
      { word: 'ត្រសក់', englishHint: 'fresh green cucumber' },
    ],
  },
  {
    id: 'everyday',
    label: 'សម្ភារៈ & យានយន្ត (៨ មុខ)',
    entries: [
      { word: 'សៀវភៅ', englishHint: 'colorful open children picture book' },
      { word: 'ខ្មៅដៃ', englishHint: 'sharp yellow wooden pencil' },
      { word: 'កាបូប', englishHint: 'bright blue kids school backpack' },
      { word: 'បាល់', englishHint: 'classic black and white soccer ball' },
      { word: 'ឡាន', englishHint: 'bright red compact car side view' },
      { word: 'កង់', englishHint: 'kids red bicycle side view' },
      { word: 'ផ្ទះ', englishHint: 'cozy small wooden house with red roof' },
      { word: 'ឆ័ត្រ', englishHint: 'open colorful rainbow umbrella' },
    ],
  },
];

export const DEFAULT_LESSONS: ReadingLesson[] = [
  {
    id: 'lesson-kha',
    title: 'ខា ខា',
    subtitle: 'អត្ថបទគំរូទី ១ · ព្យញ្ជនៈ ខ + ស្រៈ ា',
    referenceImage: `${import.meta.env.BASE_URL}assets/aistudio/image_f289e271.png`,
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
    referenceImage: `${import.meta.env.BASE_URL}assets/aistudio/image_68cc5628.png`,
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

export const ALL_CONSONANTS: ConsonantItem[] = [
  // ក វគ្គ
  { char: 'ក', name: 'ក', series: 1 },
  { char: 'ខ', name: 'ខ', series: 1 },
  { char: 'គ', name: 'គ', series: 2 },
  { char: 'ឃ', name: 'ឃ', series: 2 },
  { char: 'ង', name: 'ង', series: 2 },
  // ច វគ្គ
  { char: 'ច', name: 'ច', series: 1 },
  { char: 'ឆ', name: 'ឆ', series: 1 },
  { char: 'ជ', name: 'ជ', series: 2 },
  { char: 'ឈ', name: 'ឈ', series: 2 },
  { char: 'ញ', name: 'ញ', series: 2 },
  // ដ វគ្គ
  { char: 'ដ', name: 'ដ', series: 1 },
  { char: 'ឋ', name: 'ឋ', series: 1 },
  { char: 'ឌ', name: 'ឌ', series: 2 },
  { char: 'ឍ', name: 'ឍ', series: 2 },
  { char: 'ណ', name: 'ណ', series: 1 },
  // ត វគ្គ
  { char: 'ត', name: 'ត', series: 1 },
  { char: 'ថ', name: 'ថ', series: 1 },
  { char: 'ទ', name: 'ទ', series: 2 },
  { char: 'ធ', name: 'ធ', series: 2 },
  { char: 'ន', name: 'ន', series: 2 },
  // ប វគ្គ
  { char: 'ប', name: 'ប', series: 1 },
  { char: 'ផ', name: 'ផ', series: 1 },
  { char: 'ព', name: 'ព', series: 2 },
  { char: 'ភ', name: 'ភ', series: 2 },
  { char: 'ម', name: 'ម', series: 2 },
  // សេសវគ្គ
  { char: 'យ', name: 'យ', series: 2 },
  { char: 'រ', name: 'រ', series: 2 },
  { char: 'ល', name: 'ល', series: 2 },
  { char: 'វ', name: 'វ', series: 2 },
  { char: 'ស', name: 'ស', series: 1 },
  { char: 'ហ', name: 'ហ', series: 1 },
  { char: 'ឡ', name: 'ឡ', series: 1 },
  { char: 'អ', name: 'អ', series: 1 },
];

export const ALL_VOWELS: VowelItem[] = [
  { char: 'ា', name: 'ស្រៈ ា', displaySample: '◌ា', series1Spoken: 'អា', series2Spoken: 'អ៊ា' },
  { char: 'ិ', name: 'ស្រៈ ិ', displaySample: '◌ិ', series1Spoken: 'អិ', series2Spoken: 'អ៊ិ' },
  { char: 'ី', name: 'ស្រៈ ី', displaySample: '◌ី', series1Spoken: 'អី', series2Spoken: 'អ៊ី' },
  { char: 'ឹ', name: 'ស្រៈ ឹ', displaySample: '◌ឹ', series1Spoken: 'អឹ', series2Spoken: 'អ៊ឹ' },
  { char: 'ឺ', name: 'ស្រៈ ឺ', displaySample: '◌ឺ', series1Spoken: 'អឺ', series2Spoken: 'អ៊ឺ' },
  { char: 'ុ', name: 'ស្រៈ ុ', displaySample: '◌ុ', series1Spoken: 'អុ', series2Spoken: 'អ៊ុ' },
  { char: 'ូ', name: 'ស្រៈ ូ', displaySample: '◌ូ', series1Spoken: 'អូ', series2Spoken: 'អ៊ូ' },
  { char: 'ួ', name: 'ស្រៈ ួ', displaySample: '◌ួ', series1Spoken: 'អួ', series2Spoken: 'អ៊ួ' },
  { char: 'ើ', name: 'ស្រៈ ើ', displaySample: '◌ើ', series1Spoken: 'អើ', series2Spoken: 'អ៊ើ' },
  { char: 'ឿ', name: 'ស្រៈ ឿ', displaySample: '◌ឿ', series1Spoken: 'អឿ', series2Spoken: 'អ៊ឿ' },
  { char: 'ៀ', name: 'ស្រៈ ៀ', displaySample: '◌ៀ', series1Spoken: 'អៀ', series2Spoken: 'អ៊ៀ' },
  { char: 'េ', name: 'ស្រៈ េ', displaySample: '◌េ', series1Spoken: 'អេ', series2Spoken: 'អ៊េ' },
  { char: 'ែ', name: 'ស្រៈ ែ', displaySample: '◌ែ', series1Spoken: 'អែ', series2Spoken: 'អ៊ែ' },
  { char: 'ៃ', name: 'ស្រៈ ៃ', displaySample: '◌ៃ', series1Spoken: 'អៃ', series2Spoken: 'អ៊ៃ' },
  { char: 'ោ', name: 'ស្រៈ ោ', displaySample: '◌ោ', series1Spoken: 'អោ', series2Spoken: 'អ៊ោ' },
  { char: 'ៅ', name: 'ស្រៈ ៅ', displaySample: '◌ៅ', series1Spoken: 'អៅ', series2Spoken: 'អ៊ៅ' },
  { char: 'ុំ', name: 'ស្រៈ ុំ', displaySample: '◌ុំ', series1Spoken: 'អុំ', series2Spoken: 'អ៊ុំ' },
  { char: 'ំ', name: 'ស្រៈ ំ', displaySample: '◌ំ', series1Spoken: 'អំ', series2Spoken: 'អ៊ំ' },
  { char: 'ាំ', name: 'ស្រៈ ាំ', displaySample: '◌ាំ', series1Spoken: 'អាំ', series2Spoken: 'អ៊ាំ' },
  { char: 'ះ', name: 'ស្រៈ ះ', displaySample: '◌ះ', series1Spoken: 'អះ', series2Spoken: 'អ៊ះ' },
  { char: 'ុះ', name: 'ស្រៈ ុះ', displaySample: '◌ុះ', series1Spoken: 'អុះ', series2Spoken: 'អ៊ុះ' },
  { char: 'េះ', name: 'ស្រៈ េះ', displaySample: '◌េះ', series1Spoken: 'អេះ', series2Spoken: 'អ៊េះ' },
  { char: 'ោះ', name: 'ស្រៈ ោះ', displaySample: '◌ោះ', series1Spoken: 'អោះ', series2Spoken: 'អ៊ោះ' },
];

export const CORE_CONSONANTS: ConsonantItem[] = ALL_CONSONANTS.filter((c) =>
  ['ក', 'ខ', 'ច', 'ឆ', 'ត', 'ប', 'ម', 'ទ'].includes(c.char)
);

export const CORE_VOWELS: VowelItem[] = ALL_VOWELS.filter((v) =>
  ['ា', 'ិ', 'ី', 'ឹ', 'ុ', 'ូ', 'េ', 'ោ'].includes(v.char)
);

