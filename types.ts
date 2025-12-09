export enum Category {
  FAMILY = 'Family',
  WORK = 'Work',
  SPORTS = 'Sports',
  FOOD = 'Food',
  TRAVEL = 'Travel',
  CULTURE = 'Culture',
  PSYCHOLOGY = 'Psychology',
  TECHNOLOGY = 'Technology'
}

export interface Vocabulary {
  word: string;
  pronunciation: string; // IPA or phonetic
  meaning: string;
  example: string;
}

export interface GrammarExample {
  sentence: string;
  label: 'Correct' | 'Incorrect' | 'Variation';
  explanation?: string;
}

export interface GrammarPoint {
  sentence: string;
  translation: string;
  coreReason: string; // 核心原因
  analysisPoints: string[]; // 关键语法解析
  examples: GrammarExample[]; // 同类例句
}

export interface Segment {
  english: string;
  chinese: string;
}

export interface QuizOption {
  text: string;
}

export interface QuizQuestion {
  question: string;
  options: string[]; // 4 options
  correctAnswerIndex: number;
  explanation: string;
}

export interface ArticleContent {
  segments: Segment[];
  vocabulary: Vocabulary[];
  grammar: GrammarPoint[];
  quiz: QuizQuestion[];
  audioBase64?: string; // For the full article audio
}

export interface Article {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  title: string;
  summary: string;
  category: string;
  coverKeyword: string; // Used to seed the image
  difficulty: string; // e.g., "IELTS 6.0"
  content?: ArticleContent; // Content is loaded/generated on demand
  isToday: boolean;
}

export interface WordDefinition {
  word: string;
  pronunciation: string;
  meaning: string;
  type: string; // noun, verb, etc.
}

export type ViewState = 'LIST' | 'DETAIL' | 'LOADING_CONTENT';