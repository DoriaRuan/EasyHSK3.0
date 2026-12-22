export interface VocabItem {
  id: string;
  word: string;
  pinyin: string;
  pos: string;
  meaningVi: string;
  meaningEn?: string;
  collocationZh: string;
  collocationVi: string;
  exampleZh: string;
  examplePinyin: string;
  exampleVi: string;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  role: string;
  zh: string;
  pinyin: string;
  vi: string;
}

export interface CollocationItem {
  id: string;
  left: string;
  right: string;
  pinyin: string;
  meaningVi: string;
}

export interface FillBlankItem {
  id: string;
  sentence: string;
  answer: string;
  options: string[];
  hintVi: string;
}

export interface QuizQuestion {
  id: string;
  wordId?: string;
  wordIds?: string[];
  category: string;
  question: string;
  questionPinyin?: string;
  audioZh?: string;
  passageZh?: string;
  options: string[];
  optionsPinyin?: string[];
  answerIndex: number;
  explanationVi: string;
}

export interface PinyinWriteQuestion {
  id: string;
  pinyin: string;
  meaningVi: string;
  answer: string;
  acceptedAnswers?: string[];
  explanationVi: string;
  wordIds?: string[];
}

export interface FillHanziWriteQuestion {
  id: string;
  sentenceWithBlank: string;
  hintMeaningVi: string;
  answer: string;
  acceptedAnswers?: string[];
  explanationVi: string;
  wordIds?: string[];
}

export interface ReorderSentenceQuestion {
  id: string;
  words: string[];
  correctOrder: string;
  hintZh?: string;
  hintVi: string;
  explanationVi: string;
  wordIds?: string[];
}

export interface EssayOutlinePart {
  section: string;
  guidanceVi: string;
}

export interface EssayPromptTask {
  id: string;
  type: 'short-essay' | 'story' | 'opinion' | 'summary' | 'analysis';
  titleZh?: string;
  titleVi: string;
  promptZh?: string;
  promptVi: string;
  imageUrl?: string;
  imageAlt?: string;
  sourceTextZh?: string;
  targetChars: number;
  minChars: number;
  maxChars: number;
  suggestedWords: string[];
  outline: EssayOutlinePart[];
  sampleEssayZh: string;
  sampleEssayVi: string;
}

export interface ConfusableWordNote {
  word: string;
  pinyin: string;
  meaningVi: string;
}

export interface ConfusableWordItem {
  id: string;
  contextZh: string;
  meaningVi: string;
  meaningEn: string;
  collocationHint?: string;
  options: string[];
  answer: string;
  distinguishVi: string;
  pairNotes: ConfusableWordNote[];
}

export interface ExamBank {
  listening: QuizQuestion[];
  reading: QuizQuestion[];
  writing?: {
    pinyinInputs?: PinyinWriteQuestion[];
    fillHanzi?: FillHanziWriteQuestion[];
    reorder?: ReorderSentenceQuestion[];
    essays?: EssayPromptTask[];
  };
  drawLimits?: {
    listening?: number;
    reading?: number;
    reorder?: number;
    pinyinInputs?: number;
    fillHanzi?: number;
  };
}

export interface LessonData {
  id: string;
  level: number;
  lessonNumber: number;
  title: string;
  titleVi: string;
  topic: string;
  estimatedMinutes: number;
  summary: string;
  vocab: VocabItem[];
  dialogue: {
    title: string;
    context: string;
    lines: DialogueLine[];
  };
  collocations: CollocationItem[];
  fillBlanks: FillBlankItem[];
  confusables?: ConfusableWordItem[];
  quiz: QuizQuestion[];
  examBank?: ExamBank;
}

export interface LevelInfo {
  level: number;
  title: string;
  subtitle: string;
  description: string;
  vocabPerLesson?: number;
}

export interface LevelModule {
  LEVEL_INFO?: LevelInfo;
  LESSONS: LessonData[];
}

export type VocabStatus = 'mastered' | 'review' | 'unseen';

export interface LessonProgress {
  vocabStatus: Record<string, VocabStatus>;
  bestQuizScore?: number;
  bestQuizTotal?: number;
  bestMatchTimeSec?: number;
  seenQuizIds?: string[];
}

export type ProgressMap = Record<string, LessonProgress>;

export interface AuthUser {
  id: string | null;
  name: string;
  phone: string | null;
  tier: 'beta' | 'free' | 'vip';
  isLoggedIn: boolean;
}

export interface AuthMode {
  mode: string;
  bannerText: string;
  ctaLabel: string;
  phaseDescription: string;
}

export interface AuthState {
  user: AuthUser;
  mode: AuthMode;
  dialogOpen: boolean;
}

export interface AuthModule {
  getAuthMode: () => AuthMode;
  getCurrentUser: () => AuthUser;
  canAccessLesson: (level: number, lessonNumber: number) => boolean | Promise<boolean>;
  getAuthState: () => AuthState;
  openAuthDialog: () => void;
  closeAuthDialog: () => void;
  subscribeAuth: (listener: (state: AuthState) => void) => () => void;
}
