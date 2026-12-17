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
    label: 'សត្វស្រុក (៨ មុខ)',
    entries: [
      { word: 'ឆ្កែ', englishHint: 'friendly golden puppy dog sitting' },
      { word: 'ឆ្មា', englishHint: 'cute fluffy orange tabby kitten sitting' },
      { word: 'ទា', englishHint: 'cute white farm duck' },
      { word: 'មាន់', englishHint: 'colorful farm rooster chicken' },
      { word: 'គោ', englishHint: 'gentle brown and white cow' },
      { word: 'សេះ', englishHint: 'friendly brown pony horse standing' },
      { word: 'ជ្រូក', englishHint: 'cute pink farm piglet' },
      { word: 'ទន្សាយ', englishHint: 'fluffy white rabbit with pink ears' },
    ],
  },
  {
    id: 'wild_animals',
    label: 'សត្វព្រៃ & ទឹក (១០ មុខ)',
    entries: [
      { word: 'ដំរី', englishHint: 'cute baby Asian elephant' },
      { word: 'តោ', englishHint: 'friendly cute lion cub sitting' },
      { word: 'ខ្លា', englishHint: 'cute orange striped baby tiger' },
      { word: 'ស្វា', englishHint: 'playful cute brown monkey smiling' },
      { word: 'ក្ដាន់', englishHint: 'gentle spotted fawn deer standing' },
      { word: 'អណ្ដើក', englishHint: 'friendly green land turtle' },
      { word: 'កង្កែប', englishHint: 'cute bright green tree frog sitting' },
      { word: 'ចាប', englishHint: 'small cute brown sparrow bird perched' },
      { word: 'មេអំបៅ', englishHint: 'colorful blue and yellow butterfly with open wings' },
      { word: 'ផ្សោត', englishHint: 'cute friendly gray Mekong river dolphin jumping' },
    ],
  },
  {
    id: 'fruits_veg',
    label: 'ផ្លែឈើ & បន្លែ (១០ មុខ)',
    entries: [
      { word: 'ស្វាយ', englishHint: 'ripe golden yellow mango fruit with green leaf' },
      { word: 'ឪឡឹក', englishHint: 'fresh sliced red watermelon wedge' },
      { word: 'ម្នាស់', englishHint: 'whole fresh golden pineapple' },
      { word: 'ក្រូច', englishHint: 'fresh ripe orange fruit with leaf' },
      { word: 'ទំពាំងបាយជូរ', englishHint: 'bunch of fresh purple grapes with green leaf' },
      { word: 'ស្ត្រប៊ែរី', englishHint: 'fresh bright red strawberry with green calyx' },
      { word: 'ការ៉ុត', englishHint: 'fresh orange carrot with green top' },
      { word: 'ប៉េងប៉ោះ', englishHint: 'fresh ripe red tomato' },
      { word: 'ល្ពៅ', englishHint: 'whole orange pumpkin' },
      { word: 'ត្រសក់', englishHint: 'fresh green cucumber' },
    ],
  },
  {
    id: 'khmer_food',
    label: 'ម្ហូប & ភេសជ្ជៈ (១០ មុខ)',
    entries: [
      { word: 'បបរ', englishHint: 'warm bowl of Asian rice porridge with green onions' },
      { word: 'គុយទាវ', englishHint: 'bowl of Cambodian rice noodle soup with herbs' },
      { word: 'នំបញ្ចុក', englishHint: 'bowl of fresh white Khmer rice noodles with green curry' },
      { word: 'សម្ល', englishHint: 'ceramic bowl of warm savory vegetable soup' },
      { word: 'សាច់គោ', englishHint: 'fresh cooked grilled beef steak slices on plate' },
      { word: 'នំខេក', englishHint: 'small strawberry birthday cake slice' },
      { word: 'ការ៉េម', englishHint: 'vanilla and strawberry ice cream cone' },
      { word: 'ទឹកសុទ្ធ', englishHint: 'clear plastic bottle of pure drinking water' },
      { word: 'ទឹកក្រូច', englishHint: 'clear glass of fresh orange juice with straw' },
      { word: 'ទឹកអំពៅ', englishHint: 'tall clear glass of fresh green sugarcane juice with ice' },
    ],
  },
  {
    id: 'school',
    label: 'សម្ភារៈសិក្សា (៨ មុខ)',
    entries: [
      { word: 'សៀវភៅ', englishHint: 'colorful open children picture book' },
      { word: 'ខ្មៅដៃ', englishHint: 'sharp yellow wooden pencil' },
      { word: 'ប៊ិច', englishHint: 'blue school ballpoint pen' },
      { word: 'ជ័រលុប', englishHint: 'clean white and blue rubber eraser' },
      { word: 'បន្ទាត់', englishHint: 'yellow school wooden ruler with measurement marks' },
      { word: 'កាបូប', englishHint: 'bright blue kids school backpack' },
      { word: 'ក្ដារខៀន', englishHint: 'small wooden framed classroom green chalkboard' },
      { word: 'កន្ត្រៃ', englishHint: 'safe colorful kids craft scissors' },
    ],
  },
  {
    id: 'home_items',
    label: 'របស់ក្នុងផ្ទះ (១០ មុខ)',
    entries: [
      { word: 'ផ្ទះ', englishHint: 'cozy small wooden house with red roof' },
      { word: 'តុ', englishHint: 'simple light wooden study table' },
      { word: 'កៅអី', englishHint: 'simple wooden kids chair' },
      { word: 'គ្រែ', englishHint: 'cozy wooden kids bed with blue blanket and pillow' },
      { word: 'កែវ', englishHint: 'clear glass drinking cup' },
      { word: 'ចាន', englishHint: 'clean white ceramic dinner bowl' },
      { word: 'ស្លាបព្រា', englishHint: 'shiny stainless steel soup spoon' },
      { word: 'ឆ័ត្រ', englishHint: 'open colorful rainbow umbrella' },
      { word: 'នាឡិកា', englishHint: 'colorful round kids wall clock' },
      { word: 'ចង្កៀង', englishHint: 'cute warm desk lamp turned on' },
    ],
  },
  {
    id: 'vehicles',
    label: 'យានយន្ត (៨ មុខ)',
    entries: [
      { word: 'ឡាន', englishHint: 'bright red compact car side view' },
      { word: 'កង់', englishHint: 'kids red bicycle side view' },
      { word: 'ម៉ូតូ', englishHint: 'clean blue scooter motorbike side view' },
      { word: 'រថយន្តក្រុង', englishHint: 'bright yellow school bus side view' },
      { word: 'រថភ្លើង', englishHint: 'colorful toy style passenger train locomotive' },
      { word: 'ទូក', englishHint: 'traditional wooden row boat with paddle' },
      { word: 'កប៉ាល់', englishHint: 'big white and blue passenger ship' },
      { word: 'យន្តហោះ', englishHint: 'white commercial passenger airplane side view' },
    ],
  },
  {
    id: 'nature',
    label: 'ធម្មជាតិ & អាកាសធាតុ (១០ មុខ)',
    entries: [
      { word: 'ព្រះអាទិត្យ', englishHint: 'bright smiling warm yellow sun' },
      { word: 'ព្រះច័ន្ទ', englishHint: 'golden crescent moon' },
      { word: 'ផ្កាយ', englishHint: 'bright golden five-pointed star' },
      { word: 'ពពក', englishHint: 'soft fluffy white cloud' },
      { word: 'ភ្លៀង', englishHint: 'blue rain cloud with gentle falling water drops' },
      { word: 'ឥន្ទធនូ', englishHint: 'bright colorful rainbow arch' },
      { word: 'ដើមឈើ', englishHint: 'lush green leafy tree with brown trunk' },
      { word: 'ផ្កាឈូក', englishHint: 'blooming pink lotus flower with green pad' },
      { word: 'ផ្កា', englishHint: 'bright red blooming rose flower with green stem' },
      { word: 'ភ្នំ', englishHint: 'scenic green mountain peak' },
    ],
  },
  {
    id: 'clothes',
    label: 'សម្លៀកបំពាក់ (៨ មុខ)',
    entries: [
      { word: 'អាវ', englishHint: 'clean folded bright blue kids t-shirt' },
      { word: 'ខោ', englishHint: 'clean blue denim kids shorts' },
      { word: 'រ៉ូប', englishHint: 'pretty pink kids cotton dress' },
      { word: 'ស្បែកជើង', englishHint: 'pair of colorful kids sneakers' },
      { word: 'មួក', englishHint: 'bright red kids baseball cap' },
      { word: 'ស្រោមជើង', englishHint: 'pair of striped colorful kids socks' },
      { word: 'វ៉ែនតា', englishHint: 'cute round kids eyeglasses' },
      { word: 'ក្រមា', englishHint: 'traditional Cambodian red and white checkered krama scarf' },
    ],
  },
  {
    id: 'toys_music',
    label: 'ប្រដាប់លេង & តន្ត្រី (៨ មុខ)',
    entries: [
      { word: 'បាល់', englishHint: 'classic black and white soccer ball' },
      { word: 'ប៉េងប៉ោង', englishHint: 'three colorful floating party balloons' },
      { word: 'ខ្លែង', englishHint: 'colorful diamond kite with ribbon tail' },
      { word: 'តុក្កតា', englishHint: 'cute cuddly brown teddy bear toy' },
      { word: 'ស្គរ', englishHint: 'colorful wooden kids drum with drumsticks' },
      { word: 'ហ្គីតា', englishHint: 'small wooden acoustic guitar' },
      { word: 'អំណោយ', englishHint: 'red gift box tied with golden ribbon bow' },
      { word: 'កាមេរ៉ា', englishHint: 'cute compact digital camera' },
    ],
  },
  {
    id: 'body_parts',
    label: 'រាងកាយ (៨ មុខ)',
    entries: [
      { word: 'ភ្នែក', englishHint: 'clean friendly brown human eye illustration' },
      { word: 'ត្រចៀក', englishHint: 'clean friendly human ear illustration' },
      { word: 'ច្រមុះ', englishHint: 'clean friendly human nose illustration' },
      { word: 'មាត់', englishHint: 'clean friendly smiling lips mouth illustration' },
      { word: 'ដៃ', englishHint: 'friendly open waving child hand palm' },
      { word: 'ជើង', englishHint: 'clean friendly child foot illustration' },
      { word: 'ធ្មេញ', englishHint: 'cute shiny clean white tooth' },
      { word: 'បេះដូង', englishHint: 'glossy bright red heart shape' },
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

