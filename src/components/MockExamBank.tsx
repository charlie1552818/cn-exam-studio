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
  XCircle,
} from 'lucide-react';
import type {
  Chapter,
  MockAttemptRecord,
  MockExamDataset,
  MockPaperSubmission,
  MockPracticeState,
  MockQuestion,
  MockQuestionType,
  Problem,
} from '../types';
import { RichExamContent, RichInline } from './RichExamContent';

type WorkspaceMode = 'focus' | 'list';
type FocusDeck = 'paper' | 'highfreq' | 'wrong' | 'bookmark' | 'chapter';
type QuizRuleMode = 'instant' | 'exam';
type ListMode = 'papers' | 'highfreq' | 'search';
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

interface MockExamBankProps {
  dataset: MockExamDataset | null;
  loading: boolean;
  error: string | null;
  onRetryLoad: () => void;
  chapters: Chapter[];
  problems: Problem[];
  initialChapterFilter?: string;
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
  onJumpToReaderSearch: (keyword: string) => void;
  onJumpToDeepProblem: (problemId: string) => void;
}

export function MockExamBank({
  dataset,
  loading,
  error,
  onRetryLoad,
  chapters,
  problems,
  initialChapterFilter,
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
  onOpenPpt,
  onJumpToReaderSearch,
  onJumpToDeepProblem,
}: MockExamBankProps) {
  // Top workspace mode: default = single-question focus brush!
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('focus');
  const [focusDeck, setFocusDeck] = useState<FocusDeck>(
    initialChapterFilter && initialChapterFilter !== 'all' ? 'chapter' : 'paper',
  );
  const [quizRuleMode, setQuizRuleMode] = useState<QuizRuleMode>('instant');
  const [selectedPaperId, setSelectedPaperId] = useState<number>(1);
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

  // List-view states
  const [listMode, setListMode] = useState<ListMode>('highfreq');
  const [listChapter, setListChapter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [dedupeOnly, setDedupeOnly] = useState(true);
  const [onlyDiagram, setOnlyDiagram] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [onlyErrata, setOnlyErrata] = useState(false);
  const [onlyLinkedDeep, setOnlyLinkedDeep] = useState(false);
  const [listPage, setListPage] = useState(1);

  // Sync incoming jump-to-chapter from KnowledgeFramework page
  useEffect(() => {
    if (initialChapterFilter && initialChapterFilter !== 'all') {
      setWorkspaceMode('focus');
      setFocusDeck('chapter');
      setChapterFilter(initialChapterFilter);
      setFocusIndex(0);
    }
  }, [initialChapterFilter]);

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

  const questionById = useMemo(() => {
    const m = new Map<string, MockQuestion>();
    if (dataset) {
      for (const q of dataset.questions) {
        m.set(q.id, q);
      }
    }
    return m;
  }, [dataset]);

  const uniqueQuestions = useMemo(() => {
    if (!dataset) return [];
    const seen = new Set<string>();
    const list: MockQuestion[] = [];
    for (const q of dataset.questions) {
      if (!seen.has(q.dedupeKey)) {
        seen.add(q.dedupeKey);
        list.push(q);
      }
    }
    return list;
  }, [dataset]);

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

  const activePaper = useMemo(() => {
    if (!dataset) return null;
    return dataset.papers.find((p) => p.id === selectedPaperId) ?? dataset.papers[0] ?? null;
  }, [dataset, selectedPaperId]);

  const currentRound = useMemo(() => {
    const keyPaper = focusDeck === 'paper' ? selectedPaperId : 0;
    return practiceState.paperRounds[keyPaper] ?? 1;
  }, [focusDeck, selectedPaperId, practiceState.paperRounds]);

  const examRoundKey = `${focusDeck}-${focusDeck === 'paper' ? selectedPaperId : chapterFilter}-r${currentRound}`;
  const isExamHandedIn = Boolean(examHandedInMap[examRoundKey]);

  // Build focused single-question deck
  const focusQuestions = useMemo(() => {
    if (!dataset) return [];
    let pool: MockQuestion[];
    if (focusDeck === 'paper') {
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
    dataset,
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
    const pid = focusDeck === 'paper' ? selectedPaperId : 0;
    return practiceState.paperSubmissions.filter((s) => s.paperId === pid).slice(0, 8);
  }, [focusDeck, selectedPaperId, practiceState.paperSubmissions]);

  // Keyboard shortcuts for single-question focus mode (← / → / A-E / 1-5 / Enter)
  const goPrev = useCallback(() => {
    setFocusIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setFocusIndex((i) => Math.min(Math.max(0, focusQuestions.length - 1), i + 1));
  }, [focusQuestions.length]);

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
        if (idx !== undefined && currentQuestion.options[idx]) {
          e.preventDefault();
          const opt = currentQuestion.options[idx];
          const isMulti = currentQuestion.type === '多选题';
          const instant = quizRuleMode === 'instant' || isExamHandedIn;
          onRecordOptionSelect(
            currentQuestion.dedupeKey,
            opt.key,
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
    if (!dataset) return [];
    let pool: MockQuestion[];
    if (listMode === 'papers') {
      if (!activePaper) return [];
      pool = activePaper.questionIds
        .map((id) => questionById.get(id))
        .filter((x): x is MockQuestion => Boolean(x));
    } else if (listMode === 'highfreq') {
      pool = uniqueQuestions
        .filter((q) => q.freq >= 2)
        .sort((a, b) => b.freq - a.freq || a.paperId - b.paperId || a.num - b.num);
    } else {
      pool = dedupeOnly ? uniqueQuestions : dataset.questions;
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
    dataset,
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
    const pid = focusDeck === 'paper' ? selectedPaperId : 0;
    const sub = onSubmitExamRound(pid, currentRound, focusQuestions);
    setExamHandedInMap((prev) => ({ ...prev, [examRoundKey]: true }));
    setLastSubmission(sub);
  };

  const handleBeginFreshRound = () => {
    if (focusQuestions.length === 0) return;
    const pid = focusDeck === 'paper' ? selectedPaperId : 0;
    onStartNewRound(
      pid,
      focusQuestions.map((q) => q.dedupeKey),
    );
    setRevealedMap({});
    setHistoryOpenMap({});
    setLastSubmission(null);
    setFocusIndex(0);
  };

  const handleJumpIntoFocus = (q: MockQuestion) => {
    setSelectedPaperId(q.paperId);
    setFocusDeck('paper');
    setTypeFilter('all');
    const paper = dataset?.papers.find((p) => p.id === q.paperId);
    const idx = paper ? paper.questionIds.indexOf(q.id) : 0;
    setFocusIndex(Math.max(0, idx));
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
      `请按「教材 Word 原文逐字核对 + PPT 优先 + 区分原文定义与推导起点 + 旁批注集合」的方式带我精讲并核验下面这道模拟题（计算机网络试卷${q.paperId} 第 ${q.num} 题 [${q.type} | ${q.score}]）：`,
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
        `## 试卷${q.paperId} 第${q.num}题 [${q.type} | ${chapterTitleMap[q.chapterId] ?? q.chapterId} | 出现${q.freq}次]`,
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
                setFocusDeck('paper');
                setTypeFilter('all');
                setFocusIndex(0);
              }}
            >
              回到试卷 01 开始刷题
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
              <span className="tag tag--ink">
                试卷{String(q.paperId).padStart(2, '0')} 第{q.num}题
              </span>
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
                  setRevealedMap((prev) => ({ ...prev, [q.id]: false }));
                }}
                title="清空本题当前作答重新刷一遍（保留历史记录）"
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
          </div>

          {/* Interactive Objective Options OR Subjective Answer Workspace */}
          {q.options.length > 0 ? (
            <div
              className="mock-options"
              role="group"
              aria-label={`第 ${q.num} 题作答选项${isMulti ? '（多选）' : ''}`}
            >
              {q.options.map((opt) => {
                const isPicked = selected.includes(opt.key);
                const isKey = Boolean(q.answerKeys?.includes(opt.key));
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
                    key={opt.key}
                    type="button"
                    className={optClass}
                    aria-pressed={isPicked}
                    onClick={() =>
                      onRecordOptionSelect(
                        q.dedupeKey,
                        opt.key,
                        isMulti,
                        quizRuleMode === 'instant' || isExamHandedIn,
                        q.answerKeys,
                        currentRound,
                      )
                    }
                  >
                    <span className="mock-opt__key">{opt.key}</span>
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
                    已选多选项：<strong>{selected.join('、')}</strong>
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
                    模拟套卷模式已暂存你的选择：<strong>{selected.join('、')}</strong>（交卷后统一判分出答案）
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
                          回答正确（官方标准答案：<strong>{formatAnswerKeysLabel(q)}</strong>）
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle size={15} aria-hidden="true" />
                        <span>
                          回答有误（你选了 {selected.join('')}，官方标准答案：
                          <strong>{formatAnswerKeysLabel(q)}</strong>，已归档至错题与历史记录）
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      onResetQuestionRound(q.dedupeKey);
                      setRevealedMap((prev) => ({ ...prev, [q.id]: false }));
                    }}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    再刷一遍
                  </button>
                </div>
              )}
            </div>
          ) : (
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
                  <p className="rich-exam__para">
                    标准答案：<strong>{formatAnswerKeysLabel(q)}</strong>
                  </p>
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
              {(q.pptAnchors ?? []).map((pa, idx) => (
                <button
                  key={`${pa.pptId}-${idx}`}
                  type="button"
                  className="btn btn--accent-outline btn--sm mock-anchor-btn"
                  onClick={() => onOpenPpt(pa.pptId, q.searchKeyword)}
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
                className="btn btn--quiet btn--sm"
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
        <aside className="focus-rail" aria-label="答题卡与交卷历史">
          <div className="focus-rail__summary">
            <div className="focus-rail__head">
              <strong>
                {focusDeck === 'paper' && activePaper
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

  return (
    <section aria-label="60套模拟试卷单题刷题与全库检索">
      <div className="ledger-strip">
        <div>
          <h1 className="ledger-strip__title">60 套模拟卷沉浸式单题刷题台</h1>
          <p className="ledger-strip__desc">
            默认采用 <strong>每次仅呈 1 题的沉浸刷题界面</strong>，同时支持 <strong>「模拟交卷（纯题无答案体验，交卷统一批改）」</strong> 与 <strong>「即时判分（含答案逐题解析）」</strong> 双模式。随时可开启新一轮干净刷题，每题历次作答选择与笔记自动归档且默认折叠防剧透。
          </p>
        </div>
        <div className="exam-stats" aria-label="60套刷题统计">
          <div className="exam-stat">
            <span className="exam-stat__val">{dataset ? dataset.summary.totalQuestions : 2165}</span>
            <span className="exam-stat__label">60套全库含答案题</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{totalHistoryAttempts}</span>
            <span className="exam-stat__label">累计历史作答次数</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{wrongUniqueCount}</span>
            <span className="exam-stat__label">待重刷错题数</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">
              {doneUniqueCount}/{dataset ? dataset.summary.uniqueQuestions : 1784}
            </span>
            <span className="exam-stat__label">去重已刷覆盖</span>
          </div>
        </div>
      </div>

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
                单题刷题（每次 1 题）
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={workspaceMode === 'list'}
                onClick={() => setWorkspaceMode('list')}
              >
                全库检索 / 高频 / 勘误列表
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
                    即时判分（含答案刷题）
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={quizRuleMode === 'exam'}
                    onClick={() => setQuizRuleMode('exam')}
                  >
                    模拟交卷（纯题无答案）
                  </button>
                </div>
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
                <div className="chapter-tabs" role="group" aria-label="选择题源队列">
                  <button
                    type="button"
                    className="chapter-chip"
                    aria-pressed={focusDeck === 'paper'}
                    onClick={() => {
                      setFocusDeck('paper');
                      setFocusIndex(0);
                    }}
                  >
                    按套卷刷（60套）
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
                    高频母题（{dataset.summary.repeatedUnique}）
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
                    错题重刷（{wrongUniqueCount}）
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
                    收藏专练（{bookmarkedUniqueCount}）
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
                  {focusDeck === 'paper' && (
                    <div className="paper-picker">
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={selectedPaperId <= 1}
                        onClick={() => {
                          setSelectedPaperId((p) => Math.max(1, p - 1));
                          setFocusIndex(0);
                        }}
                      >
                        上一套
                      </button>
                      <select
                        className="select-input"
                        aria-label="选择模拟试卷"
                        value={selectedPaperId}
                        onChange={(e) => {
                          setSelectedPaperId(Number(e.target.value));
                          setFocusIndex(0);
                        }}
                      >
                        {dataset.papers.map((p) => (
                          <option key={p.id} value={p.id}>
                            第 {String(p.id).padStart(2, '0')} 套：{p.title}（{p.questionCount}题 / {p.totalScore}分）
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={selectedPaperId >= dataset.papers.length}
                        onClick={() => {
                          setSelectedPaperId((p) => Math.min(dataset.papers.length, p + 1));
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

                  <select
                    className="select-input select-input--narrow"
                    aria-label="筛选题型"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value as 'all' | 'objective' | MockQuestionType);
                      setFocusIndex(0);
                    }}
                  >
                    {ALL_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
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
                    全库检索（2,165 题）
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
                    当前套卷列表（试卷{String(selectedPaperId).padStart(2, '0')}）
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
                        <span>去重（1,784）</span>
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
                            <span className="tag tag--ink">
                              试卷{String(q.paperId).padStart(2, '0')} 第{q.num}题
                            </span>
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
                            {(q.pptAnchors ?? []).slice(0, 1).map((pa, idx) => (
                              <button
                                key={`${pa.pptId}-${idx}`}
                                type="button"
                                className="btn btn--accent-outline btn--sm mock-anchor-btn"
                                onClick={() => onOpenPpt(pa.pptId, q.searchKeyword)}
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
