export type SourceKind = 'word_textbook' | 'ch6_ppt';

export interface Chapter {
  id: string;
  num: number;
  title: string;
  syllabusScope: string;
  pptSource: string;
  recommendedExercises: string;
  summary: string;
}

export interface TextbookLocator {
  corpusId: string;
  sourceKind: SourceKind;
  docFile: string;
  paraIndex: number;
  chapter: string;
  section: string;
  subHeading: string;
  page: string;
  searchPrefix: string;
}

export interface VerbatimCitation extends TextbookLocator {
  fullText: string;
  quote: string;
}

export interface CardAnchor extends TextbookLocator {
  fullText: string;
  highlight: string;
  marginNote: string;
}

export interface KnowledgeCard {
  id: string;
  chapterId: string;
  syllabusTag: string;
  title: string;
  pptPriority: {
    source: string;
    points: string[];
    diffNote: string;
  };
  anchors: CardAnchor[];
  linkedProblems: string[];
}

export interface ProblemTrigger {
  stemClause: string;
  knowledgePoint: string;
  why: string;
  locator: TextbookLocator;
}

export interface McqOption {
  label: string;
  optionText: string;
  isCorrect: boolean;
  kind: 'textbook' | 'derivation' | 'ppt_priority';
  derivedFromDefinition?: string;
  citations: VerbatimCitation[];
  teacherWalkthrough: string;
  marginNote: string;
  examReadyVerdict: string;
}

export interface WalkthroughStep {
  kind: 'textbook' | 'derivation' | 'ppt_priority';
  derivedFromDefinition?: string;
  title: string;
  citations: VerbatimCitation[];
  teacherWalkthrough: string;
  marginNote: string;
}

export interface AnnotationBundleItem {
  id: string;
  sourceTag: string;
  locationLabel: string;
  corpusId: string | null;
  searchPrefix: string | null;
  note: string;
}

export interface Problem {
  id: string;
  chapterId: string;
  sourceBadge: string;
  type: 'mcq' | 'short_answer' | 'calculation' | 'comprehensive';
  typeLabel: string;
  pptRef: string;
  diagramType?: 'manchester' | 'topology' | 'cwnd';
  title: string;
  stem: string;
  correctOption?: string;
  triggers: ProblemTrigger[];
  options?: McqOption[];
  steps: WalkthroughStep[];
  annotationBundle: AnnotationBundleItem[];
  examReadyAnswer: string;
  closingRecap: {
    oneSentenceCore: string;
    keyConditions: string;
    whyTriggered: string;
  };
}

export interface StudyData {
  meta: {
    courseTitle: string;
    textbookVersion: string;
    examFormat: { name: string; detail: string }[];
    verifiedQuotesCount: number;
    wordParagraphsIndexed: number;
    ch6SlidesIndexed: number;
  };
  chapters: Chapter[];
  knowledgeCards: KnowledgeCard[];
  problems: Problem[];
}

export interface CorpusRecord {
  id: string;
  sourceKind: SourceKind;
  docFile: string;
  paraIndex: number;
  chapter: string;
  section: string;
  subHeading: string;
  page: string;
  searchPrefix: string;
  text: string;
}

export interface UserAnnotationState {
  checkedIds: Record<string, boolean>;
  customNotes: Record<string, string>;
  solvedProblems: Record<string, boolean>;
}
