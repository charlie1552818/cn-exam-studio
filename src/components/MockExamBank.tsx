import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  History,
  List,
  Play,
  Presentation,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { buildShuffledOptions, mapOrigKeysToDisplay } from '../utils/optionShuffle';
import type {
  Chapter,
  ContextDrawerTarget,
  ExtraBanksDataset,
  MockAttemptRecord,
  MockExamDataset,
  MockPaper,
  MockPaperSubmission,
  MockPracticeState,
  MockQuestion,
  MockQuestionAnchor,
  MockQuestionPptAnchor,
  MockQuestionType,
  Problem,
} from '../types';
import { RichExamContent, RichInline } from './RichExamContent';
import { CwndChart, ManchesterDiagram, TopologyDiagram } from './InteractiveDiagrams';
import { parsePptRefChips } from '../utils/pptRefParser';

type PdfOpenTarget = Extract<ContextDrawerTarget, { kind: 'pdf' }>;
type WorkspaceMode = 'focus' | 'list';
type FocusDeck = 'real' | 'extra' | 'paper' | 'highfreq' | 'wrong' | 'bookmark' | 'chapter';
type QuizRuleMode = 'instant' | 'exam';
type ListMode = 'real' | 'extra' | 'highfreq' | 'search' | 'papers';
type ExtraBankFilter = 'all' | 'bank1' | 'bank2' | 'bank5' | 'bank7';
type SelfRating = 'mastered' | 'fuzzy' | 'missed';

const ALL_TYPES: Array<{ id: 'all' | 'objective' | MockQuestionType; label: string }> = [
  { id: 'all', label: '全部题型' },
  { id: 'objective', label: '仅客观题' },
  { id: '单选题', label: '单选题' },
  { id: '多选题', label: '多选题' },
  { id: '判断题', label: '判断题' },
  { id: '填空题', label: '填空题' },
  { id: '问答题', label: '问答题' },
];

const RATING_LABELS: Record<SelfRating, string> = {
  mastered: '已掌握',
  fuzzy: '有点模糊',
  missed: '不会（需重刷）',
};

const PAGE_SIZE = 20;

function formatAnswerKeysLabel(q: MockQuestion): string {
  if (!q.answerKeys || q.answerKeys.length === 0) return '';
  if (q.type === '判断题') {
    return q.answerKeys[0] === 'A' ? '正确（A）' : '错误（B）';
  }
  return q.answerKeys.join('');
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

function isExactMatch(selected: string[], answerKeys?: string[]): boolean {
  if (!answerKeys || answerKeys.length === 0 || selected.length === 0) return false;
  return [...selected].sort().join('') === [...answerKeys].sort().join('');
}

function getGradeResult(
  q: MockQuestion,
  practiceState: MockPracticeState,
): 'ungraded' | 'correct' | 'wrong' {
  if (!q.answerKeys || q.answerKeys.length === 0) return 'ungraded';
  const sel = practiceState.selectedOptions[q.dedupeKey] ?? [];
  const submitted = Boolean(practiceState.submittedKeys[q.dedupeKey]);
  if (sel.length === 0 || !submitted) return 'ungraded';
  return isExactMatch(sel, q.answerKeys) ? 'correct' : 'wrong';
}

function hasEverBeenWrong(q: MockQuestion, practiceState: MockPracticeState): boolean {
  if (getGradeResult(q, practiceState) === 'wrong') return true;
  if (practiceState.selfRatings[q.dedupeKey] === 'missed') return true;
  const hist = practiceState.attemptHistory[q.dedupeKey];
  if (!hist || hist.length === 0) return false;
  const latest = hist[0];
  return latest.isCorrect === false || latest.selfRating === 'missed';
}

function extractRealScoreLabel(p: Problem): string {
  const m = p.sourceBadge.match(/（(\d+\s*分)）/);
  if (m) return m[1];
  if (p.type === 'mcq') return '随堂单选';
  return '大纲必做';
}

function buildRealExamBank(problems: Problem[]): {
  realQuestions: MockQuestion[];
  realPapers: MockPaper[];
} {
  const examAIds: string[] = [];
  const mustDoIds: string[] = [];
  let examANum = 0;
  let mustDoNum = 0;

  const realQuestions: MockQuestion[] = problems.map((p) => {
    const isExamA = p.id.startsWith('exam-a-');
    const paperId = isExamA ? -1 : -2;
    const num = isExamA ? ++examANum : ++mustDoNum;
    const id = `REAL-${p.id}`;
    if (isExamA) examAIds.push(id);
    else mustDoIds.push(id);

    const anchors: MockQuestionAnchor[] = [];
    const seenCorpus = new Set<string>();
    for (const trig of p.triggers) {
      if (trig.locator?.corpusId && !seenCorpus.has(trig.locator.corpusId)) {
        seenCorpus.add(trig.locator.corpusId);
        anchors.push({
          corpusId: trig.locator.corpusId,
          sourceKind: trig.locator.sourceKind,
          chapter: trig.locator.chapter,
          section: trig.locator.section,
          page: trig.locator.page,
          searchPrefix: trig.locator.searchPrefix,
        });
      }
      if (anchors.length >= 2) break;
    }
    if (anchors.length === 0) {
      for (const step of p.steps) {
        for (const c of step.citations) {
          if (c.corpusId && !seenCorpus.has(c.corpusId)) {
            seenCorpus.add(c.corpusId);
            anchors.push({
              corpusId: c.corpusId,
              sourceKind: c.sourceKind,
              chapter: c.chapter,
              section: c.section,
              page: c.page,
              searchPrefix: c.searchPrefix,
            });
          }
          if (anchors.length >= 2) break;
        }
        if (anchors.length >= 2) break;
      }
    }

    const pptAnchors: MockQuestionPptAnchor[] = parsePptRefChips(p.pptRef, p.chapterId).map(
      (chip) => ({
        pptId: `${chip.docFile}-${chip.slideNum}`,
        docFile: chip.docFile,
        slideNum: chip.slideNum,
        chapter: p.chapterId,
        title: chip.label,
        materialUrl: `materials/ppt/${chip.docFile}`,
      }),
    );

    const options =
      p.options && p.options.length > 0
        ? p.options.map((o) => ({ key: o.label, text: o.optionText }))
        : [];
    const answerKeys = p.correctOption ? [p.correctOption] : undefined;
    const qType: MockQuestionType = p.type === 'mcq' ? '单选题' : '问答题';
    const rawKw = p.triggers[0]?.knowledgePoint || p.title;
    const searchKeyword = rawKw.replace(/[（(].*?[）)]/g, '').trim().slice(0, 14) || p.title.slice(0, 12);

    const cleanStem =
      options.length > 0
        ? p.stem
            .split('\n')
            .filter((line) => !/^\s*[A-D]\.\s/.test(line))
            .join('\n')
            .trim()
        : p.stem;

    return {
      id,
      paperId,
      num,
      type: qType,
      score: extractRealScoreLabel(p),
      stemMarkdown: `**${p.title}**\n\n${cleanStem}`,
      options,
      answerMarkdown: `${p.examReadyAnswer}\n\n> **一句话核心考点**：${p.closingRecap.oneSentenceCore}`,
      answerKeys,
      hasMermaid: false,
      hasDiagram: Boolean(p.diagramType),
      hasTable: false,
      hasMath: /\$/.test(p.stem) || /\$/.test(p.examReadyAnswer),
      dedupeKey: `real-${p.id}`,
      chapterId: p.chapterId,
      searchKeyword,
      anchors,
      pptAnchors,
      relatedProblemId: p.id,
      diagramType: p.diagramType,
      sourceLabel: isExamA ? '广工 A卷真题' : p.type === 'mcq' ? 'PPT 随堂选择' : '大纲点名必做',
      isRealExam: true,
      freq: 1,
      appearsInPapers: [paperId],
    };
  });

  const realPapers: MockPaper[] = [
    {
      id: -1,
      title: '广工 2022~2023 A 卷真题原卷',
      questionCount: examAIds.length,
      totalScore: 100,
      typeSummary: '简答 5 + 计算 4 + 综合 1',
      diagramCount: 2,
      questionIds: examAIds,
    },
    {
      id: -2,
      title: 'PPT 随堂选择与大纲必做专卷',
      questionCount: mustDoIds.length,
      totalScore: 100,
      typeSummary: '单选 6 + 计算/综合 8',
      diagramCount: 1,
      questionIds: mustDoIds,
    },
  ];

  return { realQuestions, realPapers };
}

function formatPaperShortLabel(q: MockQuestion): string {
  if (q.paperId === -1) return `真题 A卷 第${q.num}题`;
  if (q.paperId === -2) return `PPT/大纲必做 第${q.num}题`;
  if (q.paperId === -11) return `题库1 第${q.num}题`;
  if (q.paperId === -12) return `题库2 第${q.num}题`;
  if (q.paperId === -15) return `题库5 第${q.num}题`;
  if (q.paperId === -17) return `题库7 第${q.num}题`;
  return `试卷${String(q.paperId).padStart(2, '0')} 第${q.num}题`;
}

function formatPaperOptionLabel(p: MockPaper): string {
  if (p.id === -1) return `【真题】${p.title}（${p.questionCount}题 / ${p.totalScore}分）`;
  if (p.id === -2) return `【必做】${p.title}（${p.questionCount}题）`;
  if (p.id <= -10) return `【扩展】${p.title}（${p.questionCount}题）`;
  return `第 ${String(p.id).padStart(2, '0')} 套：${p.title}（${p.questionCount}题 / ${p.totalScore}分）`;
}

interface MockExamBankProps {
  dataset: MockExamDataset | null;
  loading: boolean;
  error: string | null;
  onRetryLoad: () => void;
  extraDataset: ExtraBanksDataset | null;
  extraLoading: boolean;
  extraError: string | null;
  onRetryExtraLoad: () => void;
  chapters: Chapter[];
  problems: Problem[];
  initialChapterFilter?: string;
  initialPaperId?: number;
  initialJumpNonce?: number;
  practiceState: MockPracticeState;
  onToggleDone: (dedupeKey: string) => void;
  onToggleBookmark: (dedupeKey: string) => void;
  onRecordOptionSelect: (
    dedupeKey: string,
    optionKey: string,
    isMulti: boolean,
    instantGrade: boolean,
    answerKeys: string[] | undefined,
    round: number,
  ) => void;
  onSubmitMultiOption: (
    dedupeKey: string,
    answerKeys: string[] | undefined,
    round: number,
  ) => void;
  onRecordSubjective: (
    dedupeKey: string,
    rating: SelfRating,
    mode: 'exam' | 'instant',
    round: number,
  ) => void;
  onResetQuestionRound: (dedupeKey: string) => void;
  onSubmitExamRound: (
    paperId: number,
    round: number,
    questions: MockQuestion[],
  ) => MockPaperSubmission;
  onStartNewRound: (paperId: number, dedupeKeys: string[]) => void;
  onUpdateSelfNote: (dedupeKey: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPpt: (pptId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onOpenPdf: (target: PdfOpenTarget) => void;
  onJumpToReaderSearch: (keyword: string) => void;
  onJumpToDeepProblem: (problemId: string) => void;
}

export function MockExamBank({
  dataset,
  loading,
  error,
  onRetryLoad,
  extraDataset,
  extraLoading,
  extraError,
  onRetryExtraLoad,
  chapters,
  problems,
  initialChapterFilter,
  initialPaperId,
  initialJumpNonce,
  practiceState,
  onToggleDone,
  onToggleBookmark,
  onRecordOptionSelect,
  onSubmitMultiOption,
  onRecordSubjective,
  onResetQuestionRound,
  onSubmitExamRound,
  onStartNewRound,
  onUpdateSelfNote,
  onOpenContext,
  onOpenPpt: _onOpenPpt,
  onOpenPptRef,
  onOpenPdf,
  onJumpToReaderSearch,
  onJumpToDeepProblem,
}: MockExamBankProps) {
  // Top workspace mode: default = single-question focus brush!
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('focus');
  const [focusDeck, setFocusDeck] = useState<FocusDeck>(
    initialPaperId !== undefined
      ? 'paper'
      : initialChapterFilter && initialChapterFilter !== 'all'
        ? 'chapter'
        : 'real',
  );
  const [quizRuleMode, setQuizRuleMode] = useState<QuizRuleMode>('instant');
  const [selectedPaperId, setSelectedPaperId] = useState<number>(initialPaperId ?? -1);
  const [extraBankFilter, setExtraBankFilter] = useState<ExtraBankFilter>('all');
  const [chapterFilter, setChapterFilter] = useState<string>(
    initialChapterFilter && initialChapterFilter !== 'all' ? initialChapterFilter : 'ch1',
  );
  const [typeFilter, setTypeFilter] = useState<'all' | 'objective' | MockQuestionType>('all');
  const [focusIndex, setFocusIndex] = useState<number>(0);

  // Per-question UI ephemeral states (reset cleanly when changing round)
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [historyOpenMap, setHistoryOpenMap] = useState<Record<string, boolean>>({});
  const [examHandedInMap, setExamHandedInMap] = useState<Record<string, boolean>>({});
  const [lastSubmission, setLastSubmission] = useState<MockPaperSubmission | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPaletteMobile, setShowPaletteMobile] = useState(false);
  const [sessionSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000_000));
  const [shuffleOptionsEnabled, setShuffleOptionsEnabled] = useState<boolean>(true);
  const [retryNonceMap, setRetryNonceMap] = useState<Record<string, number>>({});
  const [deckShuffleNonce, setDeckShuffleNonce] = useState<number>(0);

  // List-view states
  const [listMode, setListMode] = useState<ListMode>('real');
  const [listChapter, setListChapter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [dedupeOnly, setDedupeOnly] = useState(true);
  const [onlyDiagram, setOnlyDiagram] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [onlyErrata, setOnlyErrata] = useState(false);
  const [onlyLinkedDeep, setOnlyLinkedDeep] = useState(false);
  const [listPage, setListPage] = useState(1);

  // Sync incoming jump-to-chapter or jump-to-extra-bank from KnowledgeFramework page
  useEffect(() => {
    if (initialPaperId !== undefined) {
      setWorkspaceMode('focus');
      setFocusDeck('paper');
      setSelectedPaperId(initialPaperId);
      setTypeFilter('all');
      setFocusIndex(0);
    } else if (initialChapterFilter && initialChapterFilter !== 'all') {
      setWorkspaceMode('focus');
      setFocusDeck('chapter');
      setChapterFilter(initialChapterFilter);
      setFocusIndex(0);
    }
  }, [initialChapterFilter, initialPaperId, initialJumpNonce]);

  const chapterTitleMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of chapters) {
      m[c.id] = `第${c.num}章`;
    }
    return m;
  }, [chapters]);

  const problemTitleMap = useMemo(() => {
    const m: Record<string, { index: number; title: string }> = {};
    problems.forEach((p, idx) => {
      m[p.id] = { index: idx + 1, title: p.title };
    });
    return m;
  }, [problems]);

  const { realQuestions, realPapers } = useMemo(() => buildRealExamBank(problems), [problems]);
  const extraQuestions = useMemo(() => extraDataset?.questions ?? [], [extraDataset]);
  const extraPapers = useMemo(() => extraDataset?.papers ?? [], [extraDataset]);

  const allPapers = useMemo<MockPaper[]>(() => {
    return [...realPapers, ...extraPapers, ...(dataset?.papers ?? [])];
  }, [realPapers, extraPapers, dataset]);

  const allQuestions = useMemo<MockQuestion[]>(() => {
    return [...realQuestions, ...extraQuestions, ...(dataset?.questions ?? [])];
  }, [realQuestions, extraQuestions, dataset]);

  const questionById = useMemo(() => {
    const m = new Map<string, MockQuestion>();
    for (const q of allQuestions) {
      m.set(q.id, q);
    }
    return m;
  }, [allQuestions]);

  const uniqueQuestions = useMemo(() => {
    const seen = new Set<string>();
    const list: MockQuestion[] = [];
    for (const q of allQuestions) {
      if (!seen.has(q.dedupeKey)) {
        seen.add(q.dedupeKey);
        list.push(q);
      }
    }
    return list;
  }, [allQuestions]);

  const doneUniqueCount = useMemo(
    () => uniqueQuestions.filter((q) => practiceState.doneKeys[q.dedupeKey]).length,
    [uniqueQuestions, practiceState.doneKeys],
  );

  const bookmarkedUniqueCount = useMemo(
    () => uniqueQuestions.filter((q) => practiceState.bookmarkedKeys[q.dedupeKey]).length,
    [uniqueQuestions, practiceState.bookmarkedKeys],
  );

  const wrongUniqueCount = useMemo(
    () => uniqueQuestions.filter((q) => hasEverBeenWrong(q, practiceState)).length,
    [uniqueQuestions, practiceState],
  );

  const totalHistoryAttempts = useMemo(
    () =>
      Object.values(practiceState.attemptHistory).reduce((sum, arr) => sum + arr.length, 0),
    [practiceState.attemptHistory],
  );

  const activePaperIndex = useMemo(() => {
    const idx = allPapers.findIndex((p) => p.id === selectedPaperId);
    return idx >= 0 ? idx : 0;
  }, [allPapers, selectedPaperId]);

  const activePaper = allPapers[activePaperIndex] ?? null;

  const deckPaperKey =
    focusDeck === 'paper'
      ? selectedPaperId
      : focusDeck === 'real'
        ? -100
        : focusDeck === 'extra'
          ? -200
          : 0;

  const currentRound = useMemo(() => {
    return practiceState.paperRounds[deckPaperKey] ?? 1;
  }, [deckPaperKey, practiceState.paperRounds]);

  const examRoundKey = `${focusDeck}-${
    focusDeck === 'paper' ? selectedPaperId : focusDeck === 'extra' ? extraBankFilter : chapterFilter
  }-r${currentRound}`;
  const isExamHandedIn = Boolean(examHandedInMap[examRoundKey]);

  // Build focused single-question deck (Real Exam 24 + 4 Extra Banks 1,204 + 60 Mock Papers 2,165)
  const focusQuestions = useMemo(() => {
    let pool: MockQuestion[];
    if (focusDeck === 'real') {
      pool = realQuestions;
    } else if (focusDeck === 'extra') {
      pool =
        extraBankFilter === 'all'
          ? extraQuestions
          : extraQuestions.filter((q) => q.sourceBankId === extraBankFilter);
    } else if (focusDeck === 'paper') {
      if (!activePaper) return [];
      pool = activePaper.questionIds
        .map((id) => questionById.get(id))
        .filter((x): x is MockQuestion => Boolean(x));
    } else if (focusDeck === 'highfreq') {
      pool = uniqueQuestions
        .filter((q) => q.freq >= 2)
        .sort((a, b) => b.freq - a.freq || a.paperId - b.paperId || a.num - b.num);
    } else if (focusDeck === 'wrong') {
      pool = uniqueQuestions.filter((q) => hasEverBeenWrong(q, practiceState));
    } else if (focusDeck === 'bookmark') {
      pool = uniqueQuestions.filter((q) => practiceState.bookmarkedKeys[q.dedupeKey]);
    } else {
      pool = uniqueQuestions.filter((q) => q.chapterId === chapterFilter);
    }

    return pool.filter((item) => {
      if (typeFilter === 'all') return true;
      if (typeFilter === 'objective') return Boolean(item.answerKeys && item.answerKeys.length > 0);
      return item.type === typeFilter;
    });
  }, [
    realQuestions,
    extraQuestions,
    extraBankFilter,
    focusDeck,
    activePaper,
    questionById,
    uniqueQuestions,
    practiceState,
    chapterFilter,
    typeFilter,
  ]);

  const safeFocusIndex = Math.min(focusIndex, Math.max(0, focusQuestions.length - 1));
  const currentQuestion = focusQuestions[safeFocusIndex] ?? null;

  // Compute current deck's live progress stats
  const deckStats = useMemo(() => {
    let answered = 0;
    let objCorrect = 0;
    let objWrong = 0;
    let objTotal = 0;
    for (const q of focusQuestions) {
      const sel = practiceState.selectedOptions[q.dedupeKey] ?? [];
      const note = practiceState.selfNotes[q.dedupeKey]?.trim() ?? '';
      const rating = practiceState.selfRatings[q.dedupeKey];
      const hasAns = sel.length > 0 || note.length > 0 || Boolean(rating);
      if (hasAns) answered += 1;
      if (q.answerKeys && q.answerKeys.length > 0) {
        objTotal += 1;
        const g = getGradeResult(q, practiceState);
        if (g === 'correct') objCorrect += 1;
        else if (g === 'wrong') objWrong += 1;
      }
    }
    return { answered, objCorrect, objWrong, objTotal };
  }, [focusQuestions, practiceState]);

  const paperSubmissionsForDeck = useMemo(() => {
    return practiceState.paperSubmissions.filter((s) => s.paperId === deckPaperKey).slice(0, 8);
  }, [deckPaperKey, practiceState.paperSubmissions]);

  // Keyboard shortcuts for single-question focus mode (← / → / A-E / 1-5 / Enter)
  const goPrev = useCallback(() => {
    setFocusIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setFocusIndex((i) => Math.min(Math.max(0, focusQuestions.length - 1), i + 1));
  }, [focusQuestions.length]);

  const currentShuffledOptions = useMemo(() => {
    if (!currentQuestion) return [];
    const attemptNo =
      (currentRound - 1) +
      deckShuffleNonce +
      (retryNonceMap[currentQuestion.dedupeKey] ?? 0);
    return buildShuffledOptions(
      currentQuestion.options,
      (o) => o.key,
      (o) => o.text,
      {
        enabled: shuffleOptionsEnabled,
        isTrueFalse: currentQuestion.type === '判断题',
        sessionSeed,
        questionKey: currentQuestion.dedupeKey,
        attemptNo,
      },
    );
  }, [
    currentQuestion,
    currentRound,
    deckShuffleNonce,
    retryNonceMap,
    shuffleOptionsEnabled,
    sessionSeed,
  ]);

  useEffect(() => {
    if (workspaceMode !== 'focus' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
        return;
      }

      if (currentQuestion.options.length > 0) {
        const keyMap: Record<string, number> = {
          a: 0,
          b: 1,
          c: 2,
          d: 3,
          e: 4,
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          '5': 4,
        };
        const idx = keyMap[e.key.toLowerCase()];
        if (idx !== undefined && currentShuffledOptions[idx]) {
          if (practiceState.submittedKeys[currentQuestion.dedupeKey] || isExamHandedIn) {
            return;
          }
          e.preventDefault();
          const sOpt = currentShuffledOptions[idx];
          const isMulti = currentQuestion.type === '多选题';
          const instant = quizRuleMode === 'instant' || isExamHandedIn;
          onRecordOptionSelect(
            currentQuestion.dedupeKey,
            sOpt.origKey,
            isMulti,
            instant,
            currentQuestion.answerKeys,
            currentRound,
          );
          return;
        }
        if (e.key === 'Enter' && currentQuestion.type === '多选题') {
          const sel = practiceState.selectedOptions[currentQuestion.dedupeKey] ?? [];
          if (sel.length > 0 && !practiceState.submittedKeys[currentQuestion.dedupeKey]) {
            e.preventDefault();
            if (quizRuleMode === 'instant') {
              onSubmitMultiOption(
                currentQuestion.dedupeKey,
                currentQuestion.answerKeys,
                currentRound,
              );
            } else {
              goNext();
            }
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    workspaceMode,
    currentQuestion,
    currentShuffledOptions,
    goPrev,
    goNext,
    quizRuleMode,
    isExamHandedIn,
    onRecordOptionSelect,
    onSubmitMultiOption,
    currentRound,
    practiceState.selectedOptions,
    practiceState.submittedKeys,
  ]);

  // List-view filtered pool
  const listQuestions = useMemo(() => {
    let pool: MockQuestion[];
    if (listMode === 'real') {
      pool = realQuestions;
    } else if (listMode === 'extra') {
      pool =
        extraBankFilter === 'all'
          ? extraQuestions
          : extraQuestions.filter((q) => q.sourceBankId === extraBankFilter);
    } else if (listMode === 'papers') {
      if (!activePaper) return [];
      pool = activePaper.questionIds
        .map((id) => questionById.get(id))
        .filter((x): x is MockQuestion => Boolean(x));
    } else if (listMode === 'highfreq') {
      pool = uniqueQuestions
        .filter((q) => q.freq >= 2)
        .sort((a, b) => b.freq - a.freq || a.paperId - b.paperId || a.num - b.num);
    } else {
      pool = dedupeOnly ? uniqueQuestions : allQuestions;
    }

    const qStr = query.trim().toLowerCase();
    return pool.filter((item) => {
      if (typeFilter === 'objective') {
        if (!item.answerKeys || item.answerKeys.length === 0) return false;
      } else if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (listMode !== 'papers' && listChapter !== 'all' && item.chapterId !== listChapter) {
        return false;
      }
      if (onlyDiagram && !item.hasDiagram) return false;
      if (onlyBookmarked && !practiceState.bookmarkedKeys[item.dedupeKey]) return false;
      if (onlyWrong && !hasEverBeenWrong(item, practiceState)) return false;
      if (onlyErrata && !item.errata) return false;
      if (onlyLinkedDeep && !item.relatedProblemId) return false;
      if (qStr) {
        const hay = `${item.stemMarkdown} ${item.options.map((o) => o.text).join(' ')} ${item.answerMarkdown} ${item.searchKeyword}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });
  }, [
    realQuestions,
    extraQuestions,
    extraBankFilter,
    allQuestions,
    listMode,
    activePaper,
    questionById,
    uniqueQuestions,
    dedupeOnly,
    query,
    typeFilter,
    listChapter,
    onlyDiagram,
    onlyBookmarked,
    onlyWrong,
    onlyErrata,
    onlyLinkedDeep,
    practiceState,
  ]);

  const listTotalPages = Math.max(1, Math.ceil(listQuestions.length / PAGE_SIZE));
  const safeListPage = Math.min(listPage, listTotalPages);
  const pagedListQuestions = useMemo(() => {
    const start = (safeListPage - 1) * PAGE_SIZE;
    return listQuestions.slice(start, start + PAGE_SIZE);
  }, [listQuestions, safeListPage]);

  const handleHandInExam = () => {
    if (focusQuestions.length === 0) return;
    const sub = onSubmitExamRound(deckPaperKey, currentRound, focusQuestions);
    setExamHandedInMap((prev) => ({ ...prev, [examRoundKey]: true }));
    setLastSubmission(sub);
  };

  const handleBeginFreshRound = () => {
    if (focusQuestions.length === 0) return;
    onStartNewRound(
      deckPaperKey,
      focusQuestions.map((q) => q.dedupeKey),
    );
    setDeckShuffleNonce((n) => n + 1);
    setRevealedMap({});
    setHistoryOpenMap({});
    setLastSubmission(null);
    setFocusIndex(0);
  };

  const handleJumpIntoFocus = (q: MockQuestion) => {
    setTypeFilter('all');
    if (q.isRealExam) {
      setFocusDeck('real');
      const idx = realQuestions.findIndex((item) => item.id === q.id);
      setFocusIndex(Math.max(0, idx));
    } else {
      setSelectedPaperId(q.paperId);
      setFocusDeck('paper');
      const paper = allPapers.find((p) => p.id === q.paperId);
      const idx = paper ? paper.questionIds.indexOf(q.id) : 0;
      setFocusIndex(Math.max(0, idx));
    }
    setWorkspaceMode('focus');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleCopyPrompt = async (q: MockQuestion) => {
    const optsBlock =
      q.options.length > 0
        ? '\n' + q.options.map((o) => `${o.key}. ${o.text}`).join('\n')
        : '';
    const ansSummary = q.answerMarkdown
      ? `\n\n【平台官方参考答案】\n${q.answerMarkdown.slice(0, 600)}`
      : '';
    const prompt = [
      `请按「教材 Word 原文逐字核对 + PPT 优先 + 区分原文定义与推导起点 + 旁批注集合」的方式带我精讲并核验下面这道题（${formatPaperShortLabel(q)} [${q.type} | ${q.score}]）：`,
      '',
      q.stemMarkdown + optsBlock + ansSummary,
      '',
      '要求：1) 先说读到题干哪句触发教材哪一章哪一节；2) 每个选项/得分点先换行加粗给出教材原文，并附章/节/小标题/Word搜索段首；3) 标明推导起点并核对官方答案有无笔误；4) 最后给考试直接作答版和收尾三问复盘。',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(q.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === q.id ? null : prev)), 1800);
  };

  const handleExportBookmarks = () => {
    if (!dataset) return;
    const picked = uniqueQuestions.filter(
      (q) =>
        practiceState.bookmarkedKeys[q.dedupeKey] ||
        hasEverBeenWrong(q, practiceState) ||
        (practiceState.selfNotes[q.dedupeKey] && practiceState.selfNotes[q.dedupeKey].trim().length > 0),
    );
    const lines = [
      '# 计算机网络 60 套刷题：错题、收藏、历次作答记录与标准答案导出',
      '',
      `共导出 ${picked.length} 道错题/收藏/笔记题（去重已刷 ${doneUniqueCount}/${uniqueQuestions.length}，累计历史作答 ${totalHistoryAttempts} 次）。`,
      '',
    ];
    for (const q of picked) {
      const hist = practiceState.attemptHistory[q.dedupeKey] ?? [];
      const note = practiceState.selfNotes[q.dedupeKey]?.trim() || '';
      lines.push(
        `## ${formatPaperShortLabel(q)} [${q.type} | ${chapterTitleMap[q.chapterId] ?? q.chapterId}${q.freq >= 2 ? ` | 出现${q.freq}次` : ''}]`,
      );
      lines.push('');
      lines.push(q.stemMarkdown);
      if (q.options.length > 0) {
        lines.push('');
        for (const o of q.options) {
          lines.push(`- **${o.key}.** ${o.text}`);
        }
      }
      lines.push('');
      lines.push('**【官方标准答案】**');
      lines.push('');
      lines.push(q.answerMarkdown);
      if (q.errata) {
        lines.push('');
        lines.push(`> **【${q.errata.tag}】** ${q.errata.note}`);
      }
      if (hist.length > 0) {
        lines.push('');
        lines.push('**【历次作答历史】**');
        hist.slice(0, 6).forEach((h, i) => {
          const detail = h.selected
            ? `选 ${h.selected.join('')}（${h.isCorrect ? '正确' : '错误'}）`
            : h.selfRating
              ? `自评：${RATING_LABELS[h.selfRating]}`
              : '已作答';
          lines.push(`- 第${hist.length - i}次（${formatTime(h.ts)}，第${h.round}轮）：${detail}`);
        });
      }
      if (note) {
        lines.push('');
        lines.push(`- **我的笔记/思路**：${note}`);
      }
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '计网60套刷题_错题收藏与历史记录.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderAttemptHistoryPanel = (q: MockQuestion) => {
    const history: MockAttemptRecord[] = practiceState.attemptHistory[q.dedupeKey] ?? [];
    const isOpen = Boolean(historyOpenMap[q.id]);

    return (
      <div className="history-strip">
        <button
          type="button"
          className="history-strip__toggle"
          aria-expanded={isOpen}
          onClick={() => setHistoryOpenMap((prev) => ({ ...prev, [q.id]: !isOpen }))}
        >
          <span className="history-strip__left">
            <History size={14} aria-hidden="true" />
            <span>
              历史作答记录（共 <strong>{history.length}</strong> 次
              {history.length > 0 && !isOpen ? '，默认折叠防剧透' : ''}）
            </span>
          </span>
          <span className="history-strip__hint">{isOpen ? '收起历史' : '点击查看历次选择'}</span>
        </button>

        {isOpen && (
          <div className="history-strip__body">
            {history.length === 0 ? (
              <p className="history-empty">本题尚无历史作答记录；完成后将自动归档到这里。</p>
            ) : (
              <ol className="history-list">
                {history.map((rec, idx) => {
                  const seqNo = history.length - idx;
                  const modeLabel = rec.mode === 'exam' ? '模拟交卷' : '即时练习';
                  return (
                    <li key={`${rec.ts}-${idx}`} className="history-item">
                      <span className="history-item__seq">第 {seqNo} 次</span>
                      <span className="history-item__time">{formatTime(rec.ts)}</span>
                      <span className="tag">
                        第 {rec.round} 轮 / {modeLabel}
                      </span>
                      {rec.selected && rec.selected.length > 0 && (
                        <span
                          className={
                            rec.isCorrect === true
                              ? 'tag tag--ok'
                              : rec.isCorrect === false
                                ? 'tag tag--warn'
                                : 'tag'
                          }
                        >
                          选 {rec.selected.join('')}
                          {rec.isCorrect === true
                            ? '（正确）'
                            : rec.isCorrect === false
                              ? `（错，正解 ${formatAnswerKeysLabel(q)}）`
                              : ''}
                        </span>
                      )}
                      {rec.selfRating && (
                        <span
                          className={
                            rec.selfRating === 'mastered'
                              ? 'tag tag--ok'
                              : rec.selfRating === 'missed'
                                ? 'tag tag--warn'
                                : 'tag tag--accent'
                          }
                        >
                          自评：{RATING_LABELS[rec.selfRating]}
                        </span>
                      )}
                      {rec.note && <span className="history-item__note">作答摘要：{rec.note}</span>}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderSingleQuestionStage = () => {
    if (!currentQuestion) {
      return (
        <div className="state-panel">
          <p>
            当前刷题队列为空（例如「错题重刷」或「收藏夹」尚无题目，或当前题型筛选无匹配）。
          </p>
          <div className="mock-pager">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                setFocusDeck('real');
                setTypeFilter('all');
                setFocusIndex(0);
              }}
            >
              回到广工真题与必做（24题）开始刷题
            </button>
          </div>
        </div>
      );
    }

    const q = currentQuestion;
    const isMulti = q.type === '多选题';
    const isObjective = Boolean(q.answerKeys && q.answerKeys.length > 0);
    const selected = practiceState.selectedOptions[q.dedupeKey] ?? [];
    const selfNote = practiceState.selfNotes[q.dedupeKey] ?? '';
    const selfRating = practiceState.selfRatings[q.dedupeKey];
    const isBookmarked = Boolean(practiceState.bookmarkedKeys[q.dedupeKey]);
    const relDeep = q.relatedProblemId ? problemTitleMap[q.relatedProblemId] : null;

    // In 'exam' mode before hand-in, hide grading and standard answers completely!
    const allowShowAnswer = quizRuleMode === 'instant' || isExamHandedIn;
    const grade = allowShowAnswer ? getGradeResult(q, practiceState) : 'ungraded';
    const showAnswerPanel =
      allowShowAnswer &&
      (Boolean(revealedMap[q.id]) ||
        (isExamHandedIn && !isObjective) ||
        (!isObjective && Boolean(selfRating)));
    const showOptionGrading = allowShowAnswer && (grade !== 'ungraded' || Boolean(revealedMap[q.id]));

    return (
      <div className="focus-layout">
        {/* Main Single-Question Stage */}
        <div className="focus-stage">
          {/* Exam Submission Summary Banner (when just handed in) */}
          {quizRuleMode === 'exam' && isExamHandedIn && lastSubmission && (
            <div className="exam-result-banner" role="status">
              <div className="exam-result-banner__head">
                <strong>
                  第 {lastSubmission.round} 轮已交卷（{formatTime(lastSubmission.ts)}）
                </strong>
                <span>
                  本轮已答 {lastSubmission.answeredCount}/{lastSubmission.totalQuestions} 题，客观题对{' '}
                  <strong>
                    {lastSubmission.objectiveCorrect}/{lastSubmission.objectiveTotal}
                  </strong>
                  （
                  {lastSubmission.objectiveTotal > 0
                    ? `${Math.round((lastSubmission.objectiveCorrect / lastSubmission.objectiveTotal) * 100)}%`
                    : '—'}
                  ）
                </span>
              </div>
              <div className="exam-result-banner__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={handleBeginFreshRound}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  开始第 {currentRound + 1} 轮全新刷题（保留本次历史）
                </button>
              </div>
            </div>
          )}

          {/* Active Question Progress & Meta Header */}
          <header className="focus-card__head">
            <div className="focus-card__counter">
              <span className="focus-card__num">
                第 <strong>{safeFocusIndex + 1}</strong> / {focusQuestions.length} 题
              </span>
              <span className="tag tag--ink">{formatPaperShortLabel(q)}</span>
              {q.sourceLabel && <span className="tag tag--accent">{q.sourceLabel}</span>}
              <span className="tag">
                {q.type}（{q.score}）
              </span>
              <span className="tag">{chapterTitleMap[q.chapterId] ?? q.chapterId}</span>
              <span className="tag">第 {currentRound} 轮</span>
              {q.freq >= 2 && (
                <span
                  className="tag tag--accent"
                  title={`同时出现在：${q.appearsInPapers.map((p) => `试卷${p}`).join('、')}`}
                >
                  高频 ×{q.freq}
                </span>
              )}
              {q.errata && (
                <span className={q.errata.severity === 'warn' ? 'tag tag--warn' : 'tag tag--ok'}>
                  {q.errata.tag}
                </span>
              )}
            </div>

            <div className="mock-q__actions">
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  onResetQuestionRound(q.dedupeKey);
                  setRetryNonceMap((prev) => ({
                    ...prev,
                    [q.dedupeKey]: (prev[q.dedupeKey] ?? 0) + 1,
                  }));
                  setRevealedMap((prev) => ({ ...prev, [q.id]: false }));
                }}
                title="清空本题当前作答并自动重排选项（保留历史记录）"
              >
                <RotateCcw size={13} aria-hidden="true" />
                再刷本题
              </button>
              <button
                type="button"
                className={isBookmarked ? 'btn btn--accent-outline btn--sm' : 'btn btn--quiet btn--sm'}
                aria-pressed={isBookmarked}
                onClick={() => onToggleBookmark(q.dedupeKey)}
              >
                <Bookmark size={13} aria-hidden="true" />
                {isBookmarked ? '已收藏' : '收藏'}
              </button>
            </div>
          </header>

          {/* Thin linear progress rail */}
          <div className="focus-progress-track" aria-hidden="true">
            <div
              className="focus-progress-fill"
              style={{ width: `${Math.round(((safeFocusIndex + 1) / focusQuestions.length) * 100)}%` }}
            />
          </div>

          {/* Stem */}
          <div className="focus-card__body">
            <RichExamContent markdown={q.stemMarkdown} />
            {q.diagramType === 'manchester' && <ManchesterDiagram />}
            {q.diagramType === 'topology' && <TopologyDiagram />}
            {q.diagramType === 'cwnd' && <CwndChart />}
          </div>

          {/* Interactive Objective Options OR Subjective Answer Workspace */}
          {q.options.length > 0 ? (() => {
            const isShuffledNow = currentShuffledOptions.some((s) => s.wasShuffled);
            const isOptionLocked =
              Boolean(practiceState.submittedKeys[q.dedupeKey]) ||
              (quizRuleMode === 'exam' && isExamHandedIn);
            const selectedDisplay = mapOrigKeysToDisplay(selected, currentShuffledOptions);
            const answerDisplay = mapOrigKeysToDisplay(q.answerKeys, currentShuffledOptions);
            const displayAnswerText =
              q.type === '判断题'
                ? formatAnswerKeysLabel(q)
                : answerDisplay.join('') || formatAnswerKeysLabel(q);

            return (
            <div
              className="mock-options"
              role="group"
              aria-label={`第 ${q.num} 题作答选项${isMulti ? '（多选）' : ''}`}
            >
              {currentShuffledOptions.map((sOpt) => {
                const opt = sOpt.item;
                const isPicked = selected.includes(sOpt.origKey);
                const isKey = Boolean(q.answerKeys?.includes(sOpt.origKey));
                let optClass = 'mock-opt';
                let badgeText = '';

                if (showOptionGrading && isObjective) {
                  if (isPicked && isKey) {
                    optClass = 'mock-opt mock-opt--correct';
                    badgeText = '正确';
                  } else if (isPicked && !isKey) {
                    optClass = 'mock-opt mock-opt--wrong';
                    badgeText = '误选';
                  } else if (!isPicked && isKey) {
                    optClass = 'mock-opt mock-opt--correct-hint';
                    badgeText = '正解';
                  }
                } else if (isPicked) {
                  optClass = 'mock-opt mock-opt--selected';
                  badgeText = quizRuleMode === 'exam' && !isExamHandedIn ? '已选' : '';
                }

                return (
                  <button
                    key={`${sOpt.displayKey}-${sOpt.origKey}`}
                    type="button"
                    className={optClass}
                    aria-pressed={isPicked}
                    disabled={isOptionLocked}
                    onClick={() => {
                      if (isOptionLocked) return;
                      onRecordOptionSelect(
                        q.dedupeKey,
                        sOpt.origKey,
                        isMulti,
                        quizRuleMode === 'instant' || isExamHandedIn,
                        q.answerKeys,
                        currentRound,
                      );
                    }}
                  >
                    <span className="mock-opt__key">{sOpt.displayKey}</span>
                    <span className="mock-opt__text">
                      <RichInline text={opt.text} />
                    </span>
                    {badgeText && <span className="mock-opt__badge">{badgeText}</span>}
                  </button>
                );
              })}

              {/* Multi-choice submit button in instant mode */}
              {isMulti && selected.length > 0 && quizRuleMode === 'instant' && grade === 'ungraded' && (
                <div className="mock-options__foot">
                  <span className="mock-options__picked">
                    已选多选项：<strong>{selectedDisplay.join('、')}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onSubmitMultiOption(q.dedupeKey, q.answerKeys, currentRound)}
                  >
                    <Send size={13} aria-hidden="true" />
                    提交本题判分
                  </button>
                </div>
              )}

              {/* Exam-mode saved draft note */}
              {quizRuleMode === 'exam' && !isExamHandedIn && selected.length > 0 && (
                <div className="mock-options__foot">
                  <span className="mock-options__picked">
                    模拟套卷模式已暂存你的选择：<strong>{selectedDisplay.join('、')}</strong>（交卷后统一判分出答案）
                  </span>
                </div>
              )}

              {/* Instant / post-exam grade verdict bar */}
              {grade !== 'ungraded' && (
                <div
                  className={
                    grade === 'correct'
                      ? 'mock-grade-bar mock-grade-bar--ok'
                      : 'mock-grade-bar mock-grade-bar--bad'
                  }
                  role="status"
                >
                  <span className="mock-grade-bar__msg">
                    {grade === 'correct' ? (
                      <>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>
                          回答正确（当前选项：<strong>{displayAnswerText}</strong>
                          {isShuffledNow ? `，原卷 ${formatAnswerKeysLabel(q)}` : ''}）
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle size={15} aria-hidden="true" />
                        <span>
                          回答有误（你选了 {selectedDisplay.join('')}，当前正解：
                          <strong>{displayAnswerText}</strong>
                          {isShuffledNow ? `，原卷 ${formatAnswerKeysLabel(q)}` : ''}，已归档至错题与历史记录）
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      onResetQuestionRound(q.dedupeKey);
                      setRetryNonceMap((prev) => ({
                        ...prev,
                        [q.dedupeKey]: (prev[q.dedupeKey] ?? 0) + 1,
                      }));
                      setRevealedMap((prev) => ({ ...prev, [q.id]: false }));
                    }}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    再刷一遍
                  </button>
                </div>
              )}
            </div>
            );
          })() : (
            /* Subjective (填空 / 问答) dedicated focused answer box */
            <div className="subjective-box">
              <label className="subjective-box__label" htmlFor={`subj-${q.id}`}>
                我的作答 / 解题草稿（先写再对答案，支持交卷或随时记录自评）
              </label>
              <textarea
                id={`subj-${q.id}`}
                className="subjective-textarea"
                placeholder="在此输入你的填空答案、计算步骤或简答要点（自动保存）…"
                value={selfNote}
                onChange={(e) => onUpdateSelfNote(q.dedupeKey, e.target.value)}
              />
              {quizRuleMode === 'instant' && !showAnswerPanel && (
                <div className="subjective-box__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: true }))}
                  >
                    <Eye size={13} aria-hidden="true" />
                    提交并核对官方标准答案
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mismatch warning visible upfront if allowed */}
          {allowShowAnswer && q.errata && q.errata.tag === '平台错配' && !showAnswerPanel && (
            <div className="errata-callout errata-callout--warn" role="note">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>
                <strong>【平台错配提醒】</strong>
                <RichInline text={q.errata.note} />
              </span>
            </div>
          )}

          {/* Official Standard Answer Panel */}
          {showAnswerPanel && (
            <div className="mock-answer-panel">
              <div className="mock-answer-panel__head">
                <span className="mock-answer-panel__title">官方标准答案与核对</span>
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: false }))}
                >
                  <EyeOff size={13} aria-hidden="true" />
                  收起答案
                </button>
              </div>
              <div className="mock-answer-panel__body">
                {isObjective ? (
                  <>
                    <p className="rich-exam__para">
                      标准答案：<strong>{formatAnswerKeysLabel(q)}</strong>
                    </p>
                    {q.isRealExam && <RichExamContent markdown={q.answerMarkdown} />}
                  </>
                ) : (
                  <RichExamContent markdown={q.answerMarkdown} />
                )}
              </div>

              {q.errata && (
                <div
                  className={
                    q.errata.severity === 'warn'
                      ? 'errata-callout errata-callout--warn'
                      : 'errata-callout errata-callout--info'
                  }
                  role="note"
                >
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>
                    <strong>【{q.errata.tag}】</strong>
                    <RichInline text={q.errata.note} />
                  </span>
                </div>
              )}

              {/* Subjective self-rating logged to history */}
              {!isObjective && (
                <div className="self-rate-row">
                  <span className="self-rate-row__label">核对后自评（自动记入本题历史）：</span>
                  <div className="mock-pager">
                    {(['mastered', 'fuzzy', 'missed'] as SelfRating[]).map((rt) => (
                      <button
                        key={rt}
                        type="button"
                        className={
                          selfRating === rt
                            ? rt === 'mastered'
                              ? 'btn btn--primary btn--sm'
                              : 'btn btn--accent-outline btn--sm'
                            : 'btn btn--quiet btn--sm'
                        }
                        aria-pressed={selfRating === rt}
                        onClick={() =>
                          onRecordSubjective(
                            q.dedupeKey,
                            rt,
                            isExamHandedIn ? 'exam' : 'instant',
                            currentRound,
                          )
                        }
                      >
                        {RATING_LABELS[rt]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Objective errata if graded without separate answer panel */}
          {isObjective && grade !== 'ungraded' && !showAnswerPanel && q.errata && (
            <div
              className={
                q.errata.severity === 'warn'
                  ? 'errata-callout errata-callout--warn'
                  : 'errata-callout errata-callout--info'
              }
              role="note"
            >
              <AlertTriangle size={14} aria-hidden="true" />
              <span>
                <strong>【{q.errata.tag}】</strong>
                <RichInline text={q.errata.note} />
              </span>
            </div>
          )}

          {/* Collapsible Attempt History Panel (防剧透，随时查看历史选择!) */}
          {renderAttemptHistoryPanel(q)}

          {/* Direct PPT & Textbook Provenance Bridge */}
          <div className="mock-q__bridge">
            <div className="mock-q__anchors">
              {allowShowAnswer && !showAnswerPanel && isObjective && grade === 'ungraded' && (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: true }))}
                >
                  <Eye size={13} aria-hidden="true" />
                  先看答案
                </button>
              )}
              {q.sourcePdf && (
                <button
                  type="button"
                  className="btn btn--accent-outline btn--sm mock-anchor-btn"
                  onClick={() =>
                    onOpenPdf({
                      kind: 'pdf',
                      pdfUrl: q.sourcePdf!.pdfUrl,
                      title: q.sourceLabel ?? formatPaperShortLabel(q),
                      subtitle: q.sourcePdf!.docFile,
                      pageNum: q.sourcePdf!.pageNum,
                      totalPages: q.sourcePdf!.totalPages,
                      downloadUrl: q.sourcePdf!.pdfUrl,
                      downloadName: q.sourcePdf!.docFile,
                    })
                  }
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>看原题库 PDF 第{q.sourcePdf.pageNum}页</span>
                </button>
              )}
              {(q.pptAnchors ?? []).map((pa, idx) => (
                <button
                  key={`${pa.pptId}-${idx}`}
                  type="button"
                  className="btn btn--accent-outline btn--sm mock-anchor-btn"
                  onClick={() => onOpenPptRef(pa.docFile, pa.slideNum, q.searchKeyword)}
                  title={`${pa.docFile} 第${pa.slideNum}页：${pa.title}`}
                >
                  <Presentation size={13} aria-hidden="true" />
                  <span>
                    直达 PPT：{pa.docFile} 第{pa.slideNum}页
                  </span>
                </button>
              ))}
              {q.anchors.map((anc, idx) => (
                <button
                  key={`${anc.corpusId}-${idx}`}
                  type="button"
                  className="btn btn--quiet btn--sm mock-anchor-btn"
                  onClick={() => onOpenContext(anc.corpusId, q.searchKeyword)}
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>
                    直达教材：{anc.section || anc.chapter} {anc.page}
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => onJumpToReaderSearch(q.searchKeyword)}
              >
                <Search size={13} aria-hidden="true" />
                全书搜「{q.searchKeyword}」
              </button>
              {relDeep && q.relatedProblemId && (
                <button
                  type="button"
                  className="btn btn--accent-outline btn--sm"
                  onClick={() => onJumpToDeepProblem(q.relatedProblemId!)}
                >
                  <ArrowUpRight size={13} aria-hidden="true" />
                  看站内深度精讲 #{String(relDeep.index).padStart(2, '0')}
                </button>
              )}
              <button
                type="button"
                className="btn btn--tertiary btn--sm"
                onClick={() => handleCopyPrompt(q)}
              >
                {copiedId === q.id ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    已复制提问词
                  </>
                ) : (
                  <>
                    <Copy size={13} aria-hidden="true" />
                    复制精讲提问词
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Stable Bottom Single-Question Navigation */}
          <footer className="focus-nav-bar">
            <button
              type="button"
              className="btn btn--quiet"
              disabled={safeFocusIndex <= 0}
              onClick={goPrev}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              上一题
            </button>

            <span className="focus-nav-bar__hint">
              快捷键：← / → 切题，A 到 E 选选项，Enter 提交多选
            </span>

            {safeFocusIndex < focusQuestions.length - 1 ? (
              <button type="button" className="btn btn--primary" onClick={goNext}>
                下一题
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : quizRuleMode === 'exam' && !isExamHandedIn ? (
              <button type="button" className="btn btn--primary" onClick={handleHandInExam}>
                <ClipboardCheck size={15} aria-hidden="true" />
                交卷核对全卷
              </button>
            ) : (
              <button type="button" className="btn btn--accent-outline" onClick={handleBeginFreshRound}>
                <RotateCcw size={15} aria-hidden="true" />
                开启新一轮
              </button>
            )}
          </footer>
        </div>

        {/* Right Side Question Palette & Round History Rail */}
        <aside className="focus-rail" aria-label="答题卡与交卷历史" style={{ position: 'sticky', top: '76px', alignSelf: 'start' }}>
          <div className="focus-rail__summary">
            <div className="focus-rail__head">
              <strong>
                {focusDeck === 'real'
                  ? `广工真题与必做专练（第 ${currentRound} 轮）`
                  : focusDeck === 'extra'
                    ? `扩展专项题库专练（第 ${currentRound} 轮）`
                    : focusDeck === 'paper' && activePaper
                      ? `${activePaper.title}（第 ${currentRound} 轮）`
                      : focusDeck === 'highfreq'
                        ? '高频母题专练'
                        : focusDeck === 'wrong'
                          ? '错题重刷队列'
                          : focusDeck === 'bookmark'
                            ? '收藏夹专练'
                            : `${chapterTitleMap[chapterFilter] ?? chapterFilter} 专练`}
              </strong>
              <button
                type="button"
                className="btn btn--quiet btn--sm focus-rail__mobile-toggle"
                onClick={() => setShowPaletteMobile((v) => !v)}
              >
                {showPaletteMobile ? '收起题卡' : '展开题卡'}
              </button>
            </div>

            <div className="focus-rail__metrics">
              <span>
                本轮已答 <strong>{deckStats.answered}</strong> / {focusQuestions.length}
              </span>
              {allowShowAnswer && deckStats.objTotal > 0 && (
                <span>
                  客观对 <strong>{deckStats.objCorrect}</strong> / 错 <strong>{deckStats.objWrong}</strong>
                </span>
              )}
            </div>

            <div className="focus-rail__btns">
              {quizRuleMode === 'exam' && !isExamHandedIn && (
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={handleHandInExam}
                >
                  <ClipboardCheck size={13} aria-hidden="true" />
                  交卷并核对全卷答案
                </button>
              )}
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={handleBeginFreshRound}
              >
                <RotateCcw size={13} aria-hidden="true" />
                开启第 {currentRound + 1} 轮全新刷题
              </button>
            </div>
          </div>

          <div className={showPaletteMobile ? 'palette-wrap palette-wrap--open' : 'palette-wrap'}>
            <div className="palette-legend">
              <span className="palette-leg-item">
                <i className="palette-swatch palette-swatch--cur" />当前
              </span>
              <span className="palette-leg-item">
                <i className="palette-swatch palette-swatch--ok" />正确
              </span>
              <span className="palette-leg-item">
                <i className="palette-swatch palette-swatch--bad" />错题
              </span>
              <span className="palette-leg-item">
                <i className="palette-swatch palette-swatch--done" />已答
              </span>
            </div>

            <div className="palette-grid" role="grid" aria-label="题号跳转答题卡">
              {focusQuestions.map((item, idx) => {
                const isCur = idx === safeFocusIndex;
                const sel = practiceState.selectedOptions[item.dedupeKey] ?? [];
                const note = practiceState.selfNotes[item.dedupeKey]?.trim() ?? '';
                const rating = practiceState.selfRatings[item.dedupeKey];
                const g = allowShowAnswer ? getGradeResult(item, practiceState) : 'ungraded';
                const hasAns = sel.length > 0 || note.length > 0 || Boolean(rating);
                const marked = Boolean(practiceState.bookmarkedKeys[item.dedupeKey]);

                let cellCls = 'palette-cell';
                if (g === 'correct' || (allowShowAnswer && rating === 'mastered')) {
                  cellCls += ' palette-cell--ok';
                } else if (g === 'wrong' || (allowShowAnswer && rating === 'missed')) {
                  cellCls += ' palette-cell--bad';
                } else if (hasAns) {
                  cellCls += ' palette-cell--done';
                }
                if (isCur) cellCls += ' palette-cell--current';
                if (marked) cellCls += ' palette-cell--marked';

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cellCls}
                    aria-current={isCur ? 'true' : undefined}
                    onClick={() => setFocusIndex(idx)}
                    title={`第 ${idx + 1} 题（${item.type}）`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {paperSubmissionsForDeck.length > 0 && (
              <div className="sub-history">
                <div className="sub-history__title">本卷交卷历史（共 {paperSubmissionsForDeck.length} 轮）</div>
                <ul className="sub-history__list">
                  {paperSubmissionsForDeck.map((sub) => {
                    const pct =
                      sub.objectiveTotal > 0
                        ? Math.round((sub.objectiveCorrect / sub.objectiveTotal) * 100)
                        : null;
                    return (
                      <li key={sub.id} className="sub-history__item">
                        <span>
                          第 {sub.round} 轮（{formatTime(sub.ts)}）
                        </span>
                        <span>
                          答 {sub.answeredCount}/{sub.totalQuestions}
                          {pct !== null ? `，客观 ${pct}%` : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    );
  };

  const statsReady = !loading && !extraLoading;

  return (
    <section aria-label="真题与60套模拟试卷单题刷题与全库检索">
      <div className="ledger-strip">
        <div>
          <h1 className="ledger-strip__title">广工真题与模拟题库</h1>
          <p className="ledger-strip__desc">
            24 道广工真题与必做题 + 4 套扩展专项题库 + 60 套模拟卷，支持防剧透刷题、历史追踪与原文直达。
          </p>
        </div>
        <div className="exam-stats" aria-label="统一题库刷题统计">
          <div className="exam-stat">
            <span className="exam-stat__val num">
              {statsReady ? (
                allQuestions.length.toLocaleString()
              ) : (
                <span className="skeleton-line" style={{ width: '56px', height: '18px', display: 'inline-block' }} />
              )}
            </span>
            <span className="exam-stat__label">总题量</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val num">{totalHistoryAttempts}</span>
            <span className="exam-stat__label">历史作答</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val num">{wrongUniqueCount}</span>
            <span className="exam-stat__label">待重刷错题</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val num">
              {statsReady ? (
                `${doneUniqueCount}/${uniqueQuestions.length}`
              ) : (
                <span className="skeleton-line" style={{ width: '64px', height: '18px', display: 'inline-block' }} />
              )}
            </span>
            <span className="exam-stat__label">已刷覆盖</span>
          </div>
        </div>
      </div>

      {extraError && (
        <div className="state-panel state-panel--error" role="alert" style={{ marginBottom: 'var(--space-md)' }}>
          <p>扩展 4 套题库加载失败（{extraError}），当前仍可继续刷真题与 60 套模拟卷。</p>
          <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryExtraLoad}>
            重试加载扩展题库
          </button>
        </div>
      )}

      {loading && (
        <div className="skeleton-stack" aria-busy="true" aria-label="正在加载60套模拟卷题库">
          <div className="skeleton-line" style={{ width: '52%' }} />
          <div className="skeleton-line" style={{ width: '88%' }} />
          <div className="skeleton-line" style={{ width: '74%' }} />
        </div>
      )}

      {!loading && error && (
        <div className="state-panel state-panel--error" role="alert">
          <p>
            <strong>60 套模拟题库加载失败</strong>（{error}）。
          </p>
          <button type="button" className="btn btn--primary btn--sm" onClick={onRetryLoad}>
            重新加载题库
          </button>
        </div>
      )}

      {!loading && !error && dataset && (
        <>
          {/* Primary Switch: Single-Question Focus Brush vs Full-Bank List Search */}
          <div className="filter-bar">
            <div className="seg-group" role="group" aria-label="刷题或全库检索视图">
              <button
                type="button"
                className="seg-btn"
                aria-pressed={workspaceMode === 'focus'}
                onClick={() => setWorkspaceMode('focus')}
              >
                单题刷题
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={workspaceMode === 'list'}
                onClick={() => setWorkspaceMode('list')}
              >
                全库检索
              </button>
            </div>

            <div className="mock-bar-right">
              {workspaceMode === 'focus' && (
                <div className="seg-group" role="group" aria-label="有答案或模拟套卷刷题规则">
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={quizRuleMode === 'instant'}
                    onClick={() => setQuizRuleMode('instant')}
                  >
                    即时判分
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={quizRuleMode === 'exam'}
                    onClick={() => setQuizRuleMode('exam')}
                  >
                    模拟交卷
                  </button>
                </div>
              )}

              {workspaceMode === 'focus' && (
                <button
                  type="button"
                  className={shuffleOptionsEnabled ? 'btn btn--accent-outline btn--sm' : 'btn btn--quiet btn--sm'}
                  aria-pressed={shuffleOptionsEnabled}
                  onClick={() => setShuffleOptionsEnabled((v) => !v)}
                  title="开启后，每次刷题/再刷本题/新一轮都会自动打乱 A/B/C/D 选项顺序"
                >
                  <Shuffle size={14} aria-hidden="true" />
                  {shuffleOptionsEnabled ? '选项自动乱序' : '原卷选项顺序'}
                </button>
              )}

              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={handleExportBookmarks}
              >
                <Download size={14} aria-hidden="true" />
                导出错题与历史 (.md)
              </button>
            </div>
          </div>

          {workspaceMode === 'focus' ? (
            <>
              {/* Deck & Paper Picker Controls */}
              <div className="focus-toolbar">
                <div className="chip-scroll-row" role="group" aria-label="选择题源队列">
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'real'}
                    onClick={() => {
                      setFocusDeck('real');
                      setFocusIndex(0);
                    }}
                  >
                    广工真题与必做 ({realQuestions.length})
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'extra'}
                    onClick={() => {
                      setFocusDeck('extra');
                      setFocusIndex(0);
                    }}
                  >
                    扩展题库4套 {extraLoading ? '' : `(${extraQuestions.length.toLocaleString()})`}
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'paper'}
                    onClick={() => {
                      setFocusDeck('paper');
                      setFocusIndex(0);
                    }}
                  >
                    按套卷刷 ({allPapers.length}套)
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'highfreq'}
                    onClick={() => {
                      setFocusDeck('highfreq');
                      setFocusIndex(0);
                    }}
                  >
                    高频母题 ({dataset.summary.repeatedUnique})
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'wrong'}
                    onClick={() => {
                      setFocusDeck('wrong');
                      setFocusIndex(0);
                    }}
                  >
                    错题重刷 ({wrongUniqueCount})
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'bookmark'}
                    onClick={() => {
                      setFocusDeck('bookmark');
                      setFocusIndex(0);
                    }}
                  >
                    收藏专练 ({bookmarkedUniqueCount})
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'chapter'}
                    onClick={() => {
                      setFocusDeck('chapter');
                      setFocusIndex(0);
                    }}
                  >
                    按章节刷题
                  </button>
                </div>

                <div className="focus-subcontrols">
                  {focusDeck === 'extra' && (
                    <select
                      className="select-input"
                      aria-label="选择扩展题库来源"
                      value={extraBankFilter}
                      onChange={(e) => {
                        setExtraBankFilter(e.target.value as ExtraBankFilter);
                        setFocusIndex(0);
                      }}
                    >
                      <option value="all">全部 4 套扩展题库（{extraQuestions.length} 题）</option>
                      <option value="bank1">
                        题库1：谢希仁分章大题全解（{extraDataset?.summary.bankCounts.bank1 ?? 305} 题）
                      </option>
                      <option value="bank2">
                        题库2：23章名解/填空/选择/简答计算（{extraDataset?.summary.bankCounts.bank2 ?? 380} 题）
                      </option>
                      <option value="bank5">
                        题库5：期末模拟试题完整卷（{extraDataset?.summary.bankCounts.bank5 ?? 52} 题 / 100分）
                      </option>
                      <option value="bank7">
                        题库7：30页综合试题库含答案（{extraDataset?.summary.bankCounts.bank7 ?? 467} 题）
                      </option>
                    </select>
                  )}

                  {focusDeck === 'paper' && (
                    <div className="paper-picker">
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={activePaperIndex <= 0}
                        onClick={() => {
                          const prevPaper = allPapers[Math.max(0, activePaperIndex - 1)];
                          if (prevPaper) setSelectedPaperId(prevPaper.id);
                          setFocusIndex(0);
                        }}
                      >
                        上一套
                      </button>
                      <select
                        className="select-input"
                        aria-label="选择真题、扩展题库或模拟试卷"
                        value={activePaper?.id ?? -1}
                        onChange={(e) => {
                          setSelectedPaperId(Number(e.target.value));
                          setFocusIndex(0);
                        }}
                      >
                        <optgroup label="广工真题与必做（2套）">
                          {realPapers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {formatPaperOptionLabel(p)}
                            </option>
                          ))}
                        </optgroup>
                        {extraPapers.length > 0 && (
                          <optgroup label="扩展专项题库（4套）">
                            {extraPapers.map((p) => (
                              <option key={p.id} value={p.id}>
                                {formatPaperOptionLabel(p)}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="60 套模拟试卷（第01~60套）">
                          {dataset.papers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {formatPaperOptionLabel(p)}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={activePaperIndex >= allPapers.length - 1}
                        onClick={() => {
                          const nextPaper = allPapers[Math.min(allPapers.length - 1, activePaperIndex + 1)];
                          if (nextPaper) setSelectedPaperId(nextPaper.id);
                          setFocusIndex(0);
                        }}
                      >
                        下一套
                      </button>
                    </div>
                  )}

                  {focusDeck === 'chapter' && (
                    <select
                      className="select-input"
                      aria-label="选择刷题章节"
                      value={chapterFilter}
                      onChange={(e) => {
                        setChapterFilter(e.target.value);
                        setFocusIndex(0);
                      }}
                    >
                      {chapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          第 {ch.num} 章 {ch.title}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="chip-scroll-row" role="group" aria-label="筛选题型">
                    {ALL_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className="chapter-chip"
                        aria-pressed={typeFilter === t.id}
                        onClick={() => {
                          setTypeFilter(t.id as 'all' | 'objective' | MockQuestionType);
                          setFocusIndex(0);
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {renderSingleQuestionStage()}
            </>
          ) : (
            /* Full-Bank Search, High-Frequency & Errata List View */
            <>
              <div className="mock-controls">
                <div className="chapter-tabs" role="group" aria-label="列表范围">
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={listMode === 'real'}
                    onClick={() => {
                      setListMode('real');
                      setListPage(1);
                    }}
                  >
                    广工真题与必做（{realQuestions.length}）
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={listMode === 'extra'}
                    onClick={() => {
                      setListMode('extra');
                      setListPage(1);
                    }}
                  >
                    扩展题库4套（{extraQuestions.length.toLocaleString()}）
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={listMode === 'highfreq'}
                    onClick={() => {
                      setListMode('highfreq');
                      setListPage(1);
                    }}
                  >
                    高频母题（{dataset.summary.repeatedUnique}）
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={listMode === 'search'}
                    onClick={() => {
                      setListMode('search');
                      setListPage(1);
                    }}
                  >
                    全库检索（{allQuestions.length.toLocaleString()} 题）
                  </button>
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={listMode === 'papers'}
                    onClick={() => {
                      setListMode('papers');
                      setListPage(1);
                    }}
                  >
                    当前套卷列表（{activePaper ? activePaper.title.slice(0, 12) : '套卷'}）
                  </button>
                </div>

                {listMode !== 'papers' && (
                  <div className="chapter-tabs" role="group" aria-label="按章节筛选">
                    <button
                      type="button"
                      className="chapter-chip"
                      aria-pressed={listChapter === 'all'}
                      onClick={() => {
                        setListChapter('all');
                        setListPage(1);
                      }}
                    >
                      所有章节
                    </button>
                    {chapters.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        className="chapter-chip"
                        aria-pressed={listChapter === ch.id}
                        onClick={() => {
                          setListChapter(ch.id);
                          setListPage(1);
                        }}
                      >
                        第 {ch.num} 章
                      </button>
                    ))}
                  </div>
                )}

                <div className="mock-search-row">
                  <input
                    type="search"
                    className="text-input"
                    aria-label="全文检索题目与答案"
                    placeholder="跨 60 套搜索题干或标准答案（如：曼彻斯特、拥塞窗口、OSPF、VLSM）"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setListPage(1);
                    }}
                  />
                  <div className="mock-toggle-chips">
                    {listMode === 'search' && (
                      <label className="check-toggle">
                        <input
                          type="checkbox"
                          checked={dedupeOnly}
                          onChange={(e) => {
                            setDedupeOnly(e.target.checked);
                            setListPage(1);
                          }}
                        />
                        <span>去重（{uniqueQuestions.length.toLocaleString()}）</span>
                      </label>
                    )}
                    <label className="check-toggle">
                      <input
                        type="checkbox"
                        checked={onlyWrong}
                        onChange={(e) => {
                          setOnlyWrong(e.target.checked);
                          setListPage(1);
                        }}
                      />
                      <span>仅错题（{wrongUniqueCount}）</span>
                    </label>
                    <label className="check-toggle">
                      <input
                        type="checkbox"
                        checked={onlyErrata}
                        onChange={(e) => {
                          setOnlyErrata(e.target.checked);
                          setListPage(1);
                        }}
                      />
                      <span>勘误核对（{dataset.summary.errataCount ?? 51}）</span>
                    </label>
                    <label className="check-toggle">
                      <input
                        type="checkbox"
                        checked={onlyDiagram}
                        onChange={(e) => {
                          setOnlyDiagram(e.target.checked);
                          setListPage(1);
                        }}
                      />
                      <span>仅含图</span>
                    </label>
                    <label className="check-toggle">
                      <input
                        type="checkbox"
                        checked={onlyBookmarked}
                        onChange={(e) => {
                          setOnlyBookmarked(e.target.checked);
                          setListPage(1);
                        }}
                      />
                      <span>仅收藏</span>
                    </label>
                    <label className="check-toggle">
                      <input
                        type="checkbox"
                        checked={onlyLinkedDeep}
                        onChange={(e) => {
                          setOnlyLinkedDeep(e.target.checked);
                          setListPage(1);
                        }}
                      />
                      <span>直连精讲</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="mock-list-meta">
                <span>
                  列表共命中 <strong>{listQuestions.length}</strong> 题
                  {listTotalPages > 1 ? `（第 ${safeListPage}/${listTotalPages} 页）` : ''}
                </span>
                {listTotalPages > 1 && (
                  <div className="mock-pager">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safeListPage <= 1}
                      onClick={() => setListPage((p) => Math.max(1, p - 1))}
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safeListPage >= listTotalPages}
                      onClick={() => setListPage((p) => Math.min(listTotalPages, p + 1))}
                    >
                      下一页
                    </button>
                  </div>
                )}
              </div>

              {pagedListQuestions.length === 0 ? (
                <div className="state-panel">
                  <p>未找到符合条件的题目，可尝试重置筛选。</p>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      setQuery('');
                      setTypeFilter('all');
                      setListChapter('all');
                      setOnlyDiagram(false);
                      setOnlyBookmarked(false);
                      setOnlyWrong(false);
                      setOnlyErrata(false);
                      setOnlyLinkedDeep(false);
                      setListPage(1);
                    }}
                  >
                    重置筛选
                  </button>
                </div>
              ) : (
                <div className="mock-q-list">
                  {pagedListQuestions.map((q) => {
                    const histLen = (practiceState.attemptHistory[q.dedupeKey] ?? []).length;
                    const isRev = Boolean(revealedMap[q.id]);
                    return (
                      <article key={q.id} className="mock-q">
                        <header className="mock-q__head">
                          <div className="mock-q__meta">
                            <span className="tag tag--ink">{formatPaperShortLabel(q)}</span>
                            {q.sourceLabel && <span className="tag tag--accent">{q.sourceLabel}</span>}
                            <span className="tag">
                              {q.type}（{q.score}）
                            </span>
                            <span className="tag">{chapterTitleMap[q.chapterId] ?? q.chapterId}</span>
                            {q.freq >= 2 && <span className="tag tag--accent">高频 ×{q.freq}</span>}
                            {q.errata && (
                              <span
                                className={
                                  q.errata.severity === 'warn' ? 'tag tag--warn' : 'tag tag--ok'
                                }
                              >
                                {q.errata.tag}
                              </span>
                            )}
                            {histLen > 0 && <span className="tag">历史 {histLen} 次</span>}
                          </div>

                          <div className="mock-q__actions">
                            <button
                              type="button"
                              className="btn btn--primary btn--sm"
                              onClick={() => handleJumpIntoFocus(q)}
                            >
                              <Play size={12} aria-hidden="true" />
                              单题刷本题
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--sm"
                              onClick={() =>
                                setRevealedMap((prev) => ({ ...prev, [q.id]: !isRev }))
                              }
                            >
                              <List size={12} aria-hidden="true" />
                              {isRev ? '收起答案' : '看答案'}
                            </button>
                            <label className="check-toggle">
                              <input
                                type="checkbox"
                                checked={Boolean(practiceState.doneKeys[q.dedupeKey])}
                                onChange={() => onToggleDone(q.dedupeKey)}
                              />
                              <span>已刷</span>
                            </label>
                          </div>
                        </header>

                        <div className="mock-q__body">
                          <RichExamContent markdown={q.stemMarkdown} />
                          {q.diagramType === 'manchester' && <ManchesterDiagram />}
                          {q.diagramType === 'topology' && <TopologyDiagram />}
                          {q.diagramType === 'cwnd' && <CwndChart />}
                        </div>

                        {q.options.length > 0 && (
                          <ul className="list-opts-preview">
                            {q.options.map((o) => (
                              <li key={o.key}>
                                <strong>{o.key}.</strong> <RichInline text={o.text} />
                              </li>
                            ))}
                          </ul>
                        )}

                        {isRev && (
                          <div className="mock-answer-panel">
                            <div className="mock-answer-panel__head">
                              <span className="mock-answer-panel__title">官方标准答案</span>
                            </div>
                            <div className="mock-answer-panel__body">
                              <RichExamContent markdown={q.answerMarkdown} />
                            </div>
                            {q.errata && (
                              <div
                                className={
                                  q.errata.severity === 'warn'
                                    ? 'errata-callout errata-callout--warn'
                                    : 'errata-callout errata-callout--info'
                                }
                              >
                                <AlertTriangle size={14} aria-hidden="true" />
                                <span>
                                  <strong>【{q.errata.tag}】</strong>
                                  <RichInline text={q.errata.note} />
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {renderAttemptHistoryPanel(q)}

                        <div className="mock-q__bridge">
                          <div className="mock-q__anchors">
                            {q.sourcePdf && (
                              <button
                                type="button"
                                className="btn btn--accent-outline btn--sm mock-anchor-btn"
                                onClick={() =>
                                  onOpenPdf({
                                    kind: 'pdf',
                                    pdfUrl: q.sourcePdf!.pdfUrl,
                                    title: q.sourceLabel ?? formatPaperShortLabel(q),
                                    subtitle: q.sourcePdf!.docFile,
                                    pageNum: q.sourcePdf!.pageNum,
                                    totalPages: q.sourcePdf!.totalPages,
                                    downloadUrl: q.sourcePdf!.pdfUrl,
                                    downloadName: q.sourcePdf!.docFile,
                                  })
                                }
                              >
                                <FileText size={13} aria-hidden="true" />
                                <span>看原题库 PDF 第{q.sourcePdf.pageNum}页</span>
                              </button>
                            )}
                            {(q.pptAnchors ?? []).slice(0, 1).map((pa, idx) => (
                              <button
                                key={`${pa.pptId}-${idx}`}
                                type="button"
                                className="btn btn--accent-outline btn--sm mock-anchor-btn"
                                onClick={() => onOpenPptRef(pa.docFile, pa.slideNum, q.searchKeyword)}
                              >
                                <Presentation size={13} aria-hidden="true" />
                                <span>
                                  直达 PPT：{pa.docFile} 第{pa.slideNum}页
                                </span>
                              </button>
                            ))}
                            {q.anchors.map((anc, idx) => (
                              <button
                                key={`${anc.corpusId}-${idx}`}
                                type="button"
                                className="btn btn--quiet btn--sm mock-anchor-btn"
                                onClick={() => onOpenContext(anc.corpusId, q.searchKeyword)}
                              >
                                <BookOpen size={13} aria-hidden="true" />
                                <span>
                                  直达教材：{anc.section || anc.chapter} {anc.page}
                                </span>
                              </button>
                            ))}
                            <button
                              type="button"
                              className="btn btn--quiet btn--sm"
                              onClick={() => onJumpToReaderSearch(q.searchKeyword)}
                            >
                              <FileText size={13} aria-hidden="true" />
                              全书搜「{q.searchKeyword}」
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {listTotalPages > 1 && pagedListQuestions.length > 0 && (
                <div className="mock-list-meta mock-list-meta--bottom">
                  <span>
                    第 {safeListPage} / {listTotalPages} 页（共 {listQuestions.length} 题）
                  </span>
                  <div className="mock-pager">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safeListPage <= 1}
                      onClick={() => {
                        setListPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safeListPage >= listTotalPages}
                      onClick={() => {
                        setListPage((p) => Math.min(listTotalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      下一页
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
