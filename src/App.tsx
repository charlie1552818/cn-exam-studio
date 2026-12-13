import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ClipboardCheck,
  Layers,
  Moon,
  Network,
  Search,
  Star,
  Sun,
  Zap,
} from 'lucide-react';
import rawStudyData from './data/studyData.json';
import { TEACHER_STARRED_EXERCISES, TEACHER_STARRED_TOTAL_COUNT } from './data/teacherStarred';
import type {
  ContextDrawerTarget,
  CorpusRecord,
  CuratedCorpusHighlight,
  ExtraBanksDataset,
  GuideJumpTarget,
  MaterialsManifest,
  MockAttemptRecord,
  MockExamDataset,
  MockPaperSubmission,
  MockPracticeState,
  MockQuestion,
  NotesCorpusRecord,
  PptCorpusRecord,
  ProblemAttemptRecord,
  StudyData,
  UserAnnotationState,
} from './types';
import { KnowledgeFramework } from './components/KnowledgeFramework';
import { KnowledgeStudio } from './components/KnowledgeStudio';
import { ProgressRing, UsageTipPopover } from './components/UiPrimitives';
import { ProblemWalkthrough } from './components/ProblemWalkthrough';
import { MockExamBank } from './components/MockExamBank';
import { ExamCramHub } from './components/ExamCramHub';
import { TextbookReader } from './components/TextbookReader';
import { ContextDrawer } from './components/ContextDrawer';
import { collectActiveReinfDedupeKeys } from './utils/mcqReinforcementEngine';

const studyData = rawStudyData as StudyData;
const STORAGE_KEY = 'cn-exam-studio-annotations-v1';
const MOCK_STORAGE_KEY = 'cn-exam-studio-mock-v1';
const THEME_STORAGE_KEY = 'cn-exam-studio-theme';

type WorkspaceView = 'framework' | 'knowledge' | 'problems' | 'mockbank' | 'cram' | 'reader';
type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage error
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: WorkspaceView =
    rawView === 'framework' ||
    rawView === 'knowledge' ||
    rawView === 'problems' ||
    rawView === 'mockbank' ||
    rawView === 'cram' ||
    rawView === 'reader'
      ? rawView
      : 'framework';
  const chapter = params.get('chapter') || 'all';
  const card = params.get('card') || studyData.knowledgeCards[0]?.id || '';
  const problem = params.get('problem') || studyData.problems[0]?.id || '';
  const rawMode = params.get('mode');
  const mode: 'practice' | 'guided' | 'blind' =
    rawMode === 'practice' || rawMode === 'blind' ? rawMode : 'guided';
  return { view, chapter, card, problem, mode };
}

function loadUserState(): UserAnnotationState {
  const empty: UserAnnotationState = {
    checkedIds: {},
    customNotes: {},
    solvedProblems: {},
    problemDrafts: {},
    problemMcqPicks: {},
    problemRatings: {},
    problemAttempts: {},
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<UserAnnotationState>;
    return {
      checkedIds: parsed.checkedIds ?? {},
      customNotes: parsed.customNotes ?? {},
      solvedProblems: parsed.solvedProblems ?? {},
      problemDrafts: parsed.problemDrafts ?? {},
      problemMcqPicks: parsed.problemMcqPicks ?? {},
      problemRatings: parsed.problemRatings ?? {},
      problemAttempts: parsed.problemAttempts ?? {},
    };
  } catch {
    return empty;
  }
}

function pruneOrphanedReinfKeys<T>(
  rec: Record<string, T> | undefined,
  activeReinfKeys: Set<string>,
): Record<string, T> {
  if (!rec) return {};
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!k.includes('::reinf_') || activeReinfKeys.has(k)) out[k] = v;
  }
  return out;
}

function loadMockPracticeState(): MockPracticeState {
  const empty: MockPracticeState = {
    doneKeys: {},
    bookmarkedKeys: {},
    selectedOptions: {},
    submittedKeys: {},
    selfNotes: {},
    selfRatings: {},
    attemptHistory: {},
    paperRounds: {},
    paperSubmissions: [],
  };
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<MockPracticeState>;
    const activeReinfKeys = collectActiveReinfDedupeKeys();
    return {
      doneKeys: pruneOrphanedReinfKeys(parsed.doneKeys, activeReinfKeys),
      bookmarkedKeys: pruneOrphanedReinfKeys(parsed.bookmarkedKeys, activeReinfKeys),
      selectedOptions: pruneOrphanedReinfKeys(parsed.selectedOptions, activeReinfKeys),
      submittedKeys: pruneOrphanedReinfKeys(parsed.submittedKeys, activeReinfKeys),
      selfNotes: pruneOrphanedReinfKeys(parsed.selfNotes, activeReinfKeys),
      selfRatings: pruneOrphanedReinfKeys(parsed.selfRatings, activeReinfKeys),
      attemptHistory: parsed.attemptHistory ?? {},
      paperRounds: parsed.paperRounds ?? {},
      paperSubmissions: parsed.paperSubmissions ?? [],
    };
  } catch {
    return empty;
  }
}

export default function App() {
  const initial = useMemo(() => readUrlParams(), []);
  const [activeView, setActiveView] = useState<WorkspaceView>(initial.view);
  const [selectedChapter, setSelectedChapter] = useState<string>(initial.chapter);
  const [selectedCardId, setSelectedCardId] = useState<string>(initial.card);
  const [selectedProblemId, setSelectedProblemId] = useState<string>(initial.problem);
  const [studyMode, setStudyMode] = useState<'practice' | 'guided' | 'blind'>(initial.mode);
  const [userState, setUserState] = useState<UserAnnotationState>(() => loadUserState());
  const [mockPractice, setMockPractice] = useState<MockPracticeState>(() =>
    loadMockPracticeState()
  );

  // Cross-view deep links
  const [readerSeedQuery, setReaderSeedQuery] = useState<string>('');
  const [readerSeedSubTab, setReaderSeedSubTab] = useState<
    'search' | 'ppt' | 'notesPdf' | 'archive' | 'notes' | undefined
  >(undefined);
  const [readerSeedDoc, setReaderSeedDoc] = useState<string | undefined>(undefined);
  const [readerJumpNonce, setReaderJumpNonce] = useState<number>(0);
  const [mockSeedChapter, setMockSeedChapter] = useState<string | undefined>(undefined);
  const [mockSeedPaperId, setMockSeedPaperId] = useState<number | undefined>(undefined);
  const [mockSeedQuestionId, setMockSeedQuestionId] = useState<string | undefined>(undefined);
  const [mockJumpNonce, setMockJumpNonce] = useState<number>(0);
  const [problemSeedCat, setProblemSeedCat] = useState<'all' | 't14'>('all');
  const [problemSeedNonce, setProblemSeedNonce] = useState<number>(0);
  const [guideJumpTarget, setGuideJumpTarget] = useState<GuideJumpTarget | null>(null);

  // Lazy-loaded datasets
  const [corpus, setCorpus] = useState<CorpusRecord[] | null>(null);
  const [corpusLoading, setCorpusLoading] = useState<boolean>(false);
  const [corpusError, setCorpusError] = useState<string | null>(null);

  const [pptCorpus, setPptCorpus] = useState<PptCorpusRecord[] | null>(null);
  const [pptLoading, setPptLoading] = useState<boolean>(false);
  const [pptError, setPptError] = useState<string | null>(null);

  const [notesCorpus, setNotesCorpus] = useState<NotesCorpusRecord[] | null>(null);
  const [notesLoading, setNotesLoading] = useState<boolean>(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  const [manifest, setManifest] = useState<MaterialsManifest | null>(null);
  const [manifestLoading, setManifestLoading] = useState<boolean>(false);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const [mockDataset, setMockDataset] = useState<MockExamDataset | null>(null);
  const [mockLoading, setMockLoading] = useState<boolean>(false);
  const [mockError, setMockError] = useState<string | null>(null);

  const [extraDataset, setExtraDataset] = useState<ExtraBanksDataset | null>(null);
  const [extraLoading, setExtraLoading] = useState<boolean>(false);
  const [extraError, setExtraError] = useState<string | null>(null);

  // Unified Context Drawer state (Textbook Word OR PPT Slide OR PDF)
  const [drawerTarget, setDrawerTarget] = useState<ContextDrawerTarget | null>(null);

  // Theme & Toast & Progress Popover
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [scrolled, setScrolled] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [quizFocusMode, setQuizFocusMode] = useState(false);
  const progressRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore quota errors
    }
  }, [theme]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveView('reader');
        window.requestAnimationFrame(() => {
          document.getElementById('corpus-search-input')?.focus();
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!progressOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (progressRef.current && !progressRef.current.contains(e.target as Node)) {
        setProgressOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProgressOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [progressOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  }, []);

  // Sync URL query params
  useEffect(() => {
    const params = new URLSearchParams();
    params.set('view', activeView);
    if (selectedChapter !== 'all') params.set('chapter', selectedChapter);
    if (activeView === 'knowledge' && selectedCardId) params.set('card', selectedCardId);
    if (activeView === 'problems' && selectedProblemId) {
      params.set('problem', selectedProblemId);
      params.set('mode', studyMode);
    }
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [activeView, selectedChapter, selectedCardId, selectedProblemId, studyMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore quota errors
    }
  }, [userState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(mockPractice));
    } catch {
      // Ignore quota errors
    }
  }, [mockPractice]);

  const fetchCorpus = useCallback(async () => {
    setCorpusLoading(true);
    setCorpusError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}textbook-corpus.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CorpusRecord[];
      setCorpus(data);
    } catch (err) {
      setCorpusError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setCorpusLoading(false);
    }
  }, []);

  const fetchPptCorpus = useCallback(async () => {
    setPptLoading(true);
    setPptError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}ppt-corpus.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as PptCorpusRecord[];
      setPptCorpus(data);
    } catch (err) {
      setPptError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setPptLoading(false);
    }
  }, []);

  const fetchManifest = useCallback(async () => {
    setManifestLoading(true);
    setManifestError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}materials-manifest.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as MaterialsManifest;
      setManifest(data);
    } catch (err) {
      setManifestError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setManifestLoading(false);
    }
  }, []);

  const fetchMockExams = useCallback(async () => {
    setMockLoading(true);
    setMockError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}mock-exams.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as MockExamDataset;
      setMockDataset(data);
    } catch (err) {
      setMockError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setMockLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      (activeView === 'reader' ||
        activeView === 'mockbank' ||
        activeView === 'problems' ||
        drawerTarget?.kind === 'textbook') &&
      !corpus &&
      !corpusLoading &&
      !corpusError
    ) {
      void fetchCorpus();
    }
  }, [activeView, drawerTarget, corpus, corpusLoading, corpusError, fetchCorpus]);

  useEffect(() => {
    if (
      (activeView === 'reader' || drawerTarget?.kind === 'ppt') &&
      !pptCorpus &&
      !pptLoading &&
      !pptError
    ) {
      void fetchPptCorpus();
    }
  }, [activeView, drawerTarget, pptCorpus, pptLoading, pptError, fetchPptCorpus]);

  const fetchNotesCorpus = useCallback(async () => {
    setNotesLoading(true);
    setNotesError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}notes-corpus.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as NotesCorpusRecord[];
      setNotesCorpus(data);
    } catch (err) {
      setNotesError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setNotesLoading(false);
    }
  }, []);

  const fetchExtraBanks = useCallback(async () => {
    setExtraLoading(true);
    setExtraError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}extra-banks.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ExtraBanksDataset;
      setExtraDataset(data);
    } catch (err) {
      setExtraError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setExtraLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      (activeView === 'reader' ||
        (drawerTarget?.kind === 'pdf' && Boolean(drawerTarget.docKey))) &&
      !notesCorpus &&
      !notesLoading &&
      !notesError
    ) {
      void fetchNotesCorpus();
    }
  }, [activeView, drawerTarget, notesCorpus, notesLoading, notesError, fetchNotesCorpus]);

  useEffect(() => {
    if (activeView === 'mockbank' && !extraDataset && !extraLoading && !extraError) {
      void fetchExtraBanks();
    }
  }, [activeView, extraDataset, extraLoading, extraError, fetchExtraBanks]);

  useEffect(() => {
    if (
      (activeView === 'framework' || activeView === 'reader') &&
      !manifest &&
      !manifestLoading &&
      !manifestError
    ) {
      void fetchManifest();
    }
  }, [activeView, manifest, manifestLoading, manifestError, fetchManifest]);

  useEffect(() => {
    if (activeView === 'mockbank' && !mockDataset && !mockLoading && !mockError) {
      void fetchMockExams();
    }
  }, [activeView, mockDataset, mockLoading, mockError, fetchMockExams]);

  const handleToggleChecked = useCallback((key: string) => {
    setUserState((prev) => ({
      ...prev,
      checkedIds: { ...prev.checkedIds, [key]: !prev.checkedIds[key] },
    }));
  }, []);

  const handleBatchSetChecked = useCallback((keys: string[], checked: boolean) => {
    setUserState((prev) => {
      const nextChecked = { ...prev.checkedIds };
      for (const k of keys) {
        nextChecked[k] = checked;
      }
      return { ...prev, checkedIds: nextChecked };
    });
  }, []);

  const handleUpdateCustomNote = useCallback((key: string, note: string) => {
    setUserState((prev) => ({
      ...prev,
      customNotes: { ...prev.customNotes, [key]: note },
    }));
  }, []);

  const handleToggleSolved = useCallback((pid: string) => {
    setUserState((prev) => ({
      ...prev,
      solvedProblems: { ...prev.solvedProblems, [pid]: !prev.solvedProblems[pid] },
    }));
  }, []);

  const handlePracticeMcqPick = useCallback((pid: string, label: string, isCorrect: boolean) => {
    setUserState((prev) => {
      if (prev.problemMcqPicks[pid]) {
        return prev;
      }
      const rec: ProblemAttemptRecord = { ts: Date.now(), selected: label, isCorrect };
      const prevHist = prev.problemAttempts[pid] ?? [];
      return {
        ...prev,
        problemMcqPicks: { ...prev.problemMcqPicks, [pid]: label },
        solvedProblems: isCorrect ? { ...prev.solvedProblems, [pid]: true } : prev.solvedProblems,
        problemAttempts: { ...prev.problemAttempts, [pid]: [rec, ...prevHist].slice(0, 20) },
      };
    });
  }, []);

  const handlePracticeDraftChange = useCallback((pid: string, draft: string) => {
    setUserState((prev) => ({
      ...prev,
      problemDrafts: { ...prev.problemDrafts, [pid]: draft },
    }));
  }, []);

  const handlePracticeRate = useCallback((pid: string, rating: 'mastered' | 'fuzzy' | 'missed') => {
    setUserState((prev) => {
      const draft = prev.problemDrafts[pid]?.trim();
      const rec: ProblemAttemptRecord = {
        ts: Date.now(),
        selfRating: rating,
        draft: draft ? draft.slice(0, 100) : undefined,
      };
      const prevHist = prev.problemAttempts[pid] ?? [];
      return {
        ...prev,
        problemRatings: { ...prev.problemRatings, [pid]: rating },
        solvedProblems:
          rating === 'mastered' ? { ...prev.solvedProblems, [pid]: true } : prev.solvedProblems,
        problemAttempts: { ...prev.problemAttempts, [pid]: [rec, ...prevHist].slice(0, 20) },
      };
    });
  }, []);

  const handlePracticeReset = useCallback((pid: string) => {
    setUserState((prev) => {
      const nextPicks = { ...prev.problemMcqPicks };
      const nextRatings = { ...prev.problemRatings };
      const nextDrafts = { ...prev.problemDrafts };
      delete nextPicks[pid];
      delete nextRatings[pid];
      delete nextDrafts[pid];
      return {
        ...prev,
        problemMcqPicks: nextPicks,
        problemRatings: nextRatings,
        problemDrafts: nextDrafts,
      };
    });
  }, []);

  const handleToggleMockDone = useCallback((dedupeKey: string) => {
    setMockPractice((prev) => ({
      ...prev,
      doneKeys: { ...prev.doneKeys, [dedupeKey]: !prev.doneKeys[dedupeKey] },
    }));
  }, []);

  const handleToggleMockBookmark = useCallback((dedupeKey: string) => {
    setMockPractice((prev) => ({
      ...prev,
      bookmarkedKeys: { ...prev.bookmarkedKeys, [dedupeKey]: !prev.bookmarkedKeys[dedupeKey] },
    }));
  }, []);

  const handleRecordOptionSelect = useCallback(
    (
      dedupeKey: string,
      optionKey: string,
      isMulti: boolean,
      instantGrade: boolean,
      answerKeys: string[] | undefined,
      round: number,
    ) => {
      setMockPractice((prev) => {
        if (prev.submittedKeys[dedupeKey]) {
          return prev;
        }
        const cur = prev.selectedOptions[dedupeKey] ?? [];
        const next = isMulti
          ? cur.includes(optionKey)
            ? cur.filter((k) => k !== optionKey)
            : [...cur, optionKey].sort()
          : [optionKey];

        if (!isMulti && instantGrade) {
          const ok =
            answerKeys && answerKeys.length > 0
              ? [...next].sort().join('') === [...answerKeys].sort().join('')
              : undefined;
          const rec: MockAttemptRecord = {
            ts: Date.now(),
            mode: 'instant',
            round,
            selected: next,
            isCorrect: ok,
          };
          const prevHist = prev.attemptHistory[dedupeKey] ?? [];
          return {
            ...prev,
            selectedOptions: { ...prev.selectedOptions, [dedupeKey]: next },
            submittedKeys: { ...prev.submittedKeys, [dedupeKey]: true },
            doneKeys: { ...prev.doneKeys, [dedupeKey]: true },
            attemptHistory: {
              ...prev.attemptHistory,
              [dedupeKey]: [rec, ...prevHist].slice(0, 20),
            },
          };
        }

        return {
          ...prev,
          selectedOptions: { ...prev.selectedOptions, [dedupeKey]: next },
          submittedKeys: { ...prev.submittedKeys, [dedupeKey]: false },
        };
      });
    },
    [],
  );

  const handleSubmitMultiOption = useCallback(
    (dedupeKey: string, answerKeys: string[] | undefined, round: number) => {
      setMockPractice((prev) => {
        const sel = prev.selectedOptions[dedupeKey] ?? [];
        const ok =
          answerKeys && answerKeys.length > 0 && sel.length > 0
            ? [...sel].sort().join('') === [...answerKeys].sort().join('')
            : undefined;
        const rec: MockAttemptRecord = {
          ts: Date.now(),
          mode: 'instant',
          round,
          selected: sel,
          isCorrect: ok,
        };
        const prevHist = prev.attemptHistory[dedupeKey] ?? [];
        return {
          ...prev,
          submittedKeys: { ...prev.submittedKeys, [dedupeKey]: true },
          doneKeys: { ...prev.doneKeys, [dedupeKey]: true },
          attemptHistory: {
            ...prev.attemptHistory,
            [dedupeKey]: [rec, ...prevHist].slice(0, 20),
          },
        };
      });
    },
    [],
  );

  const handleRecordSubjective = useCallback(
    (
      dedupeKey: string,
      rating: 'mastered' | 'fuzzy' | 'missed',
      mode: 'exam' | 'instant',
      round: number,
    ) => {
      setMockPractice((prev) => {
        const noteText = prev.selfNotes[dedupeKey]?.trim();
        const rec: MockAttemptRecord = {
          ts: Date.now(),
          mode,
          round,
          selfRating: rating,
          note: noteText ? noteText.slice(0, 80) : undefined,
        };
        const prevHist = prev.attemptHistory[dedupeKey] ?? [];
        return {
          ...prev,
          selfRatings: { ...prev.selfRatings, [dedupeKey]: rating },
          doneKeys: { ...prev.doneKeys, [dedupeKey]: true },
          attemptHistory: {
            ...prev.attemptHistory,
            [dedupeKey]: [rec, ...prevHist].slice(0, 20),
          },
        };
      });
    },
    [],
  );

  const handleResetQuestionRound = useCallback((dedupeKey: string) => {
    setMockPractice((prev) => {
      const nextSel = { ...prev.selectedOptions };
      const nextSub = { ...prev.submittedKeys };
      const nextRate = { ...prev.selfRatings };
      delete nextSel[dedupeKey];
      delete nextSub[dedupeKey];
      delete nextRate[dedupeKey];
      return {
        ...prev,
        selectedOptions: nextSel,
        submittedKeys: nextSub,
        selfRatings: nextRate,
      };
    });
  }, []);

  const handleSubmitExamRound = useCallback(
    (
      paperId: number,
      round: number,
      questions: MockQuestion[],
      paperTitle?: string,
    ): MockPaperSubmission => {
      const now = Date.now();

      setMockPractice((prev) => {
        let answeredCount = 0;
        let objectiveCorrect = 0;
        let objectiveTotal = 0;
        const wrongQuestionIds: string[] = [];
        const answersSnapshot: Record<string, string[]> = {};
        const nextSubmitted = { ...prev.submittedKeys };
        const nextDone = { ...prev.doneKeys };
        const nextHistory = { ...prev.attemptHistory };

        for (const q of questions) {
          const sel = prev.selectedOptions[q.dedupeKey] ?? [];
          const note = prev.selfNotes[q.dedupeKey]?.trim() ?? '';
          const hasObj = Boolean(q.answerKeys && q.answerKeys.length > 0);
          if (hasObj) objectiveTotal += 1;

          if (sel.length > 0 || note.length > 0) {
            answeredCount += 1;
            nextDone[q.dedupeKey] = true;
          }

          if (hasObj && sel.length > 0) {
            nextSubmitted[q.dedupeKey] = true;
            answersSnapshot[q.id] = sel;
            const ok = [...sel].sort().join('') === [...(q.answerKeys ?? [])].sort().join('');
            if (ok) objectiveCorrect += 1;
            else wrongQuestionIds.push(q.id);

            const rec: MockAttemptRecord = {
              ts: now,
              mode: 'exam',
              round,
              selected: sel,
              isCorrect: ok,
            };
            nextHistory[q.dedupeKey] = [rec, ...(nextHistory[q.dedupeKey] ?? [])].slice(0, 20);
          } else if (!hasObj && note.length > 0) {
            const rec: MockAttemptRecord = {
              ts: now,
              mode: 'exam',
              round,
              note: note.slice(0, 80),
            };
            nextHistory[q.dedupeKey] = [rec, ...(nextHistory[q.dedupeKey] ?? [])].slice(0, 20);
          }
        }

        const accuracyPct =
          objectiveTotal > 0 ? Math.round((objectiveCorrect / objectiveTotal) * 100) : 0;

        const submission: MockPaperSubmission = {
          id: `sub-${paperId}-r${round}-${now}`,
          paperId,
          paperTitle,
          round,
          ts: now,
          answeredCount,
          totalQuestions: questions.length,
          objectiveCorrect,
          objectiveTotal,
          accuracyPct,
          wrongQuestionIds,
          answersSnapshot,
        };

        return {
          ...prev,
          submittedKeys: nextSubmitted,
          doneKeys: nextDone,
          attemptHistory: nextHistory,
          paperSubmissions: [submission, ...prev.paperSubmissions].slice(0, 60),
        };
      });

      // Compute synchronous return object from current state snapshot
      let syncAnswered = 0;
      let syncObjCorrect = 0;
      let syncObjTotal = 0;
      const syncWrong: string[] = [];
      const syncSnap: Record<string, string[]> = {};
      for (const q of questions) {
        const sel = mockPractice.selectedOptions[q.dedupeKey] ?? [];
        const note = mockPractice.selfNotes[q.dedupeKey]?.trim() ?? '';
        const hasObj = Boolean(q.answerKeys && q.answerKeys.length > 0);
        if (hasObj) syncObjTotal += 1;
        if (sel.length > 0 || note.length > 0) syncAnswered += 1;
        if (hasObj && sel.length > 0) {
          syncSnap[q.id] = sel;
          const ok = [...sel].sort().join('') === [...(q.answerKeys ?? [])].sort().join('');
          if (ok) syncObjCorrect += 1;
          else syncWrong.push(q.id);
        }
      }
      const syncAcc =
        syncObjTotal > 0 ? Math.round((syncObjCorrect / syncObjTotal) * 100) : 0;
      return {
        id: `sub-${paperId}-r${round}-${now}`,
        paperId,
        paperTitle,
        round,
        ts: now,
        answeredCount: syncAnswered,
        totalQuestions: questions.length,
        objectiveCorrect: syncObjCorrect,
        objectiveTotal: syncObjTotal,
        accuracyPct: syncAcc,
        wrongQuestionIds: syncWrong,
        answersSnapshot: syncSnap,
      };
    },
    [mockPractice],
  );

  const handleStartNewRound = useCallback((paperId: number, dedupeKeys: string[]) => {
    setMockPractice((prev) => {
      const nextSel = { ...prev.selectedOptions };
      const nextSub = { ...prev.submittedKeys };
      const nextRate = { ...prev.selfRatings };
      const nextDone = { ...prev.doneKeys };
      const nextNotes = { ...prev.selfNotes };
      const nextBook = { ...prev.bookmarkedKeys };
      for (const dk of dedupeKeys) {
        delete nextSel[dk];
        delete nextSub[dk];
        delete nextRate[dk];
        if (dk.includes('::reinf_')) {
          delete nextDone[dk];
          delete nextNotes[dk];
          delete nextBook[dk];
        }
      }
      const nextRound = (prev.paperRounds[paperId] ?? 1) + 1;
      return {
        ...prev,
        selectedOptions: nextSel,
        submittedKeys: nextSub,
        selfRatings: nextRate,
        doneKeys: nextDone,
        selfNotes: nextNotes,
        bookmarkedKeys: nextBook,
        paperRounds: { ...prev.paperRounds, [paperId]: nextRound },
      };
    });
  }, []);

  const handlePurgePracticeKeys = useCallback((dedupeKeys: string[]) => {
    if (dedupeKeys.length === 0) return;
    setMockPractice((prev) => {
      const nextSel = { ...prev.selectedOptions };
      const nextSub = { ...prev.submittedKeys };
      const nextRate = { ...prev.selfRatings };
      const nextDone = { ...prev.doneKeys };
      const nextNotes = { ...prev.selfNotes };
      const nextBook = { ...prev.bookmarkedKeys };
      for (const dk of dedupeKeys) {
        delete nextSel[dk];
        delete nextSub[dk];
        delete nextRate[dk];
        delete nextDone[dk];
        delete nextNotes[dk];
        delete nextBook[dk];
      }
      return {
        ...prev,
        selectedOptions: nextSel,
        submittedKeys: nextSub,
        selfRatings: nextRate,
        doneKeys: nextDone,
        selfNotes: nextNotes,
        bookmarkedKeys: nextBook,
      };
    });
  }, []);

  const handleUpdateMockSelfNote = useCallback((dedupeKey: string, note: string) => {
    setMockPractice((prev) => ({
      ...prev,
      selfNotes: { ...prev.selfNotes, [dedupeKey]: note },
    }));
  }, []);

  const handleOpenContext = useCallback((corpusId: string, highlight?: string) => {
    setDrawerTarget({ kind: 'textbook', corpusId, highlight });
  }, []);

  const handleOpenPpt = useCallback((pptId: string, highlight?: string) => {
    setDrawerTarget({ kind: 'ppt', pptId, highlight });
  }, []);

  const handleOpenPptRef = useCallback(
    (docFile: string, slideNum: number, highlight?: string) => {
      setDrawerTarget({ kind: 'ppt', docFile, slideNum, highlight });
    },
    [],
  );

  const handleOpenPdf = useCallback(
    (target: Extract<ContextDrawerTarget, { kind: 'pdf' }>) => {
      setDrawerTarget(target);
    },
    [],
  );

  const handleJumpToProblem = useCallback((problemId: string) => {
    setSelectedChapter('all');
    setProblemSeedCat('all');
    setProblemSeedNonce((n) => n + 1);
    setSelectedProblemId(problemId);
    setActiveView('problems');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToStarredProblems = useCallback((problemId?: string) => {
    setSelectedChapter('all');
    setProblemSeedCat('t14');
    setProblemSeedNonce((n) => n + 1);
    setSelectedProblemId(problemId || TEACHER_STARRED_EXERCISES[0].problemId);
    setActiveView('problems');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToReaderSearch = useCallback((keyword: string) => {
    setReaderSeedSubTab('search');
    setReaderSeedDoc(undefined);
    setReaderSeedQuery(keyword);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToReaderDoc = useCallback((docFile: string, isPpt: boolean) => {
    setReaderSeedQuery('');
    setReaderSeedSubTab(isPpt ? 'ppt' : 'search');
    setReaderSeedDoc(docFile);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToChapterCards = useCallback((chapterId: string) => {
    setSelectedChapter(chapterId);
    const first = studyData.knowledgeCards.find((c) => c.chapterId === chapterId);
    if (first) setSelectedCardId(first.id);
    setActiveView('knowledge');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToChapterProblems = useCallback((chapterId: string) => {
    setSelectedChapter(chapterId);
    const first = studyData.problems.find((p) => p.chapterId === chapterId);
    if (first) setSelectedProblemId(first.id);
    setActiveView('problems');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToChapterQuiz = useCallback((chapterId: string) => {
    setMockSeedPaperId(undefined);
    setMockSeedQuestionId(undefined);
    setMockSeedChapter(chapterId);
    setMockJumpNonce((n) => n + 1);
    setActiveView('mockbank');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToExtraBank = useCallback((paperId: number, targetQuestionId?: string) => {
    setMockSeedChapter(undefined);
    setMockSeedPaperId(paperId);
    setMockSeedQuestionId(targetQuestionId);
    setMockJumpNonce((n) => n + 1);
    setActiveView('mockbank');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToNotesSearch = useCallback(() => {
    setReaderSeedQuery('');
    setReaderSeedDoc(undefined);
    setReaderSeedSubTab('notesPdf');
    setReaderJumpNonce((n) => n + 1);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToMaterialsArchive = useCallback(() => {
    setReaderSeedQuery('');
    setReaderSeedDoc(undefined);
    setReaderSeedSubTab('archive');
    setReaderJumpNonce((n) => n + 1);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToHighlightGuide = useCallback(
    (opts: {
      chapterId: string;
      cardId?: string;
      corpusId?: string;
      mode?: 'cards' | 'book';
    }) => {
      setSelectedChapter(opts.chapterId);
      if (opts.cardId) {
        setSelectedCardId(opts.cardId);
      } else if (opts.chapterId !== 'all') {
        const first = studyData.knowledgeCards.find((c) => c.chapterId === opts.chapterId);
        if (first) setSelectedCardId(first.id);
      }
      setGuideJumpTarget({
        chapterId: opts.chapterId,
        cardId: opts.cardId,
        corpusId: opts.corpusId,
        mode: opts.mode ?? 'book',
        nonce: Date.now(),
      });
      setActiveView('knowledge');
      if (!opts.corpusId && !opts.cardId) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [],
  );

  const curatedHighlightMap = useMemo(() => {
    const map: Record<string, CuratedCorpusHighlight> = {};
    for (const card of studyData.knowledgeCards) {
      card.anchors.forEach((anc, idx) => {
        if (!map[anc.corpusId]) {
          map[anc.corpusId] = {
            corpusId: anc.corpusId,
            checkKey: `${card.id}-a-${idx}`,
            cardId: card.id,
            cardTitle: card.title,
            sourceKind: anc.sourceKind,
            docFile: anc.docFile,
            paraIndex: anc.paraIndex,
            chapter: anc.chapter,
            section: anc.section,
            subHeading: anc.subHeading,
            page: anc.page,
            searchPrefix: anc.searchPrefix,
            fullText: anc.fullText,
            highlight: anc.highlight,
            highlights: anc.highlights,
            marginNote: anc.marginNote,
            importance: anc.importance,
          };
        }
      });
    }
    return map;
  }, []);

  const totalNotesCount = useMemo(() => {
    const cardNotes = studyData.knowledgeCards.reduce((sum, c) => sum + c.anchors.length, 0);
    const probNotes = studyData.problems.reduce((sum, p) => sum + p.annotationBundle.length, 0);
    return cardNotes + probNotes;
  }, []);

  const checkedNotesCount = useMemo(
    () => Object.values(userState.checkedIds).filter(Boolean).length,
    [userState.checkedIds],
  );

  const solvedCount = useMemo(
    () => Object.values(userState.solvedProblems).filter(Boolean).length,
    [userState.solvedProblems],
  );

  const notesPct = totalNotesCount > 0 ? Math.round((checkedNotesCount / totalNotesCount) * 100) : 0;
  const solvedPct =
    studyData.problems.length > 0
      ? Math.round((solvedCount / studyData.problems.length) * 100)
      : 0;

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    shortLabel: string;
    icon: typeof Network;
  }> = [
    { id: 'framework', label: '知识框架', shortLabel: '框架', icon: Network },
    { id: 'knowledge', label: '考纲精读', shortLabel: '考纲', icon: BookOpen },
    { id: 'problems', label: '真题精讲', shortLabel: '精讲', icon: ClipboardCheck },
    { id: 'mockbank', label: '题库刷题', shortLabel: '刷题', icon: Layers },
    { id: 'cram', label: '考前速背', shortLabel: '速背', icon: Zap },
    { id: 'reader', label: '资料定位', shortLabel: '资料', icon: Search },
  ];

  const compactHeaderMeta: Record<
    Exclude<WorkspaceView, 'framework' | 'mockbank'>,
    { title: string; subtitle: string; stats: Array<{ val: string; label: string }> }
  > = {
    knowledge: {
      title: '考纲精读与全书勾教材',
      subtitle: `全书第 1～6 章 ${studyData.knowledgeCards.length} 组 / ${Object.keys(curatedHighlightMap).length} 处必考原句金橙色高亮，支持「按节精读」与「全书逐页带过」逐段勾书。`,
      stats: [
        { val: `${checkedNotesCount}/${totalNotesCount}`, label: '已勾批注' },
        { val: String(studyData.knowledgeCards.length), label: '精读卡组' },
      ],
    },
    problems: {
      title: '真题与必做分步精讲',
      subtitle: '先识别读题触发点，再区分原文定义与推导起点，收尾配齐标准答案。',
      stats: [
        { val: `${solvedCount}/${studyData.problems.length}`, label: '已掌握' },
        { val: String(studyData.meta.verifiedQuotesCount), label: '核对引文' },
      ],
    },
    cram: {
      title: '考前高回报速背总库',
      subtitle: '集中汇总第 1–5 章考前死记硬背回报率最高的公式、单位换算、二级结论、必背对比、大题模板与防坑口诀，支持遮盖盲测与本机掌握打卡。',
      stats: [
        { val: '36 张', label: '速背卡片' },
        { val: '32+18', label: '常量与公式' },
      ],
    },
    reader: {
      title: '全库资料定位与原始资料库',
      subtitle: `统一检索教材 Word（4,775 段）、35 份全套 PPT（${(pptCorpus?.length ?? 7530).toLocaleString()} 页，含第 9 版勾画与考点全 14 份资料）、课堂实录/教案/大纲/408 真题/补充题库（${(notesCorpus?.length ?? 1768).toLocaleString()} 页节）与 ${manifest ? manifest.totalFiles : 145} 份本地课程原件。`,
      stats: [
        {
          val: (4775 + (pptCorpus?.length ?? 7530) + (notesCorpus?.length ?? 1768)).toLocaleString(),
          label: '可检索页段',
        },
        { val: `${manifest ? manifest.totalFiles : 145}`, label: '课程原件' },
      ],
    },
  };

  return (
    <div className={activeView === 'mockbank' && quizFocusMode ? 'app-shell app-shell--quiz-focus' : 'app-shell'}>
      <a className="skip-link" href="#main-workspace">
        跳至复习工作区
      </a>

      {/* Sticky Top Chrome */}
      <header className={scrolled ? 'topbar topbar--scrolled' : 'topbar'}>
        <div className="topbar__inner">
          <div className="brand">
            <a
              href="?view=framework"
              className="brand__title"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('framework');
              }}
            >
              <span className="brand__mark" aria-hidden="true">
                <Network size={16} />
              </span>
              <span>计网精读工作台</span>
            </a>
          </div>

          <nav className="primary-tabs" role="tablist" aria-label="复习工作台主视图">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`tab-${item.id}`}
                  type="button"
                  role="tab"
                  className="primary-tab"
                  aria-selected={activeView === item.id}
                  aria-controls={`panel-${item.id}`}
                  title={item.label}
                  onClick={() => setActiveView(item.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="primary-tab__full">{item.label}</span>
                  <span className="primary-tab__short" aria-hidden="true">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="topbar__meta">
            <button
              type="button"
              className="topbar-starred-btn"
              onClick={() => handleJumpToExtraBank(-35)}
              title={`一键直达全部 ${TEACHER_STARRED_TOTAL_COUNT} 道老师勾重点题（34 课后题 + 51 PPT 纯选 + 5 PPT 大题）`}
            >
              <Star size={14} aria-hidden="true" />
              <span className="topbar-starred-btn__full">老师勾{TEACHER_STARRED_TOTAL_COUNT}题</span>
              <span className="topbar-starred-btn__short" aria-hidden="true">勾{TEACHER_STARRED_TOTAL_COUNT}题</span>
            </button>

            <button
              type="button"
              className="topbar-search-btn"
              onClick={() => {
                setActiveView('reader');
                window.requestAnimationFrame(() => {
                  document.getElementById('corpus-search-input')?.focus();
                });
              }}
              aria-label="跳转全库检索（快捷键 Ctrl+K）"
              title="全库检索（Ctrl+K）"
            >
              <Search size={14} aria-hidden="true" />
              <span className="topbar-search-btn__label">搜索</span>
              <kbd className="kbd-hint">Ctrl K</kbd>
            </button>

            <div ref={progressRef} className="progress-widget-wrap">
              <button
                type="button"
                className="progress-widget"
                aria-expanded={progressOpen}
                aria-label={`复习进度：已抄批注 ${checkedNotesCount}/${totalNotesCount}，已掌握真题 ${solvedCount}/${studyData.problems.length}`}
                onClick={() => setProgressOpen((v) => !v)}
              >
                <ProgressRing value={checkedNotesCount} max={totalNotesCount} size={22} />
                <span className="progress-widget__pair num">
                  <strong>
                    {checkedNotesCount}/{totalNotesCount}
                  </strong>
                  <span className="progress-widget__sep" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {solvedCount}/{studyData.problems.length}
                  </span>
                </span>
              </button>

              {progressOpen && (
                <div className="progress-popover" role="dialog" aria-label="复习进度详情">
                  <div className="progress-popover__item">
                    <span>已抄批注</span>
                    <strong className="num">
                      {checkedNotesCount} / {totalNotesCount}（{notesPct}%）
                    </strong>
                  </div>
                  <div className="progress-popover__item">
                    <span>已掌握真题</span>
                    <strong className="num">
                      {solvedCount} / {studyData.problems.length}（{solvedPct}%）
                    </strong>
                  </div>
                  <p className="progress-popover__hint">所有进度与个人批注均自动保存在当前浏览器本机。</p>
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn-icon"
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main id="main-workspace" className="workspace">
        {(activeView === 'knowledge' || activeView === 'problems' || activeView === 'cram' || activeView === 'reader') && (
          <header className="page-header" aria-label="当前视图概览">
            <div className="page-header__main">
              <h1>{compactHeaderMeta[activeView].title}</h1>
              <p className="page-header__sub">{compactHeaderMeta[activeView].subtitle}</p>
            </div>
            <div className="page-header__meta">
              {compactHeaderMeta[activeView].stats.map((st) => (
                <span key={st.label} className="badge badge--accent num">
                  {st.label} {st.val}
                </span>
              ))}
              <UsageTipPopover summary={compactHeaderMeta[activeView].subtitle} />
            </div>
          </header>
        )}

        {activeView === 'framework' && (
          <div id="panel-framework" role="tabpanel" aria-labelledby="tab-framework">
            <KnowledgeFramework
            chapters={studyData.chapters}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            userState={userState}
            manifest={manifest}
            onJumpToChapterCards={handleJumpToChapterCards}
            onJumpToHighlightGuide={handleJumpToHighlightGuide}
            onJumpToChapterProblems={handleJumpToChapterProblems}
            onJumpToProblem={handleJumpToProblem}
            onJumpToStarredProblems={handleJumpToStarredProblems}
            onJumpToChapterQuiz={handleJumpToChapterQuiz}
            onJumpToExtraBank={handleJumpToExtraBank}
            onJumpToReaderDoc={handleJumpToReaderDoc}
            onJumpToNotesSearch={handleJumpToNotesSearch}
            onJumpToMaterialsArchive={handleJumpToMaterialsArchive}
            onOpenContext={handleOpenContext}
            onOpenPdf={handleOpenPdf}
          />
          </div>
        )}

        {activeView === 'knowledge' && (
          <div id="panel-knowledge" role="tabpanel" aria-labelledby="tab-knowledge">
          <KnowledgeStudio
            chapters={studyData.chapters}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            selectedChapter={selectedChapter}
            selectedCardId={selectedCardId}
            guideJumpTarget={guideJumpTarget}
            userState={userState}
            onSelectChapter={setSelectedChapter}
            onSelectCard={setSelectedCardId}
            onToggleChecked={handleToggleChecked}
            onBatchSetChecked={handleBatchSetChecked}
            onUpdateCustomNote={handleUpdateCustomNote}
            onOpenContext={handleOpenContext}
            onOpenPptRef={handleOpenPptRef}
            onJumpToProblem={handleJumpToProblem}
            onCopied={showToast}
          />
          </div>
        )}

        {activeView === 'problems' && (
          <div id="panel-problems" role="tabpanel" aria-labelledby="tab-problems">
          <ProblemWalkthrough
            chapters={studyData.chapters}
            problems={studyData.problems}
            corpus={corpus}
            curatedHighlightMap={curatedHighlightMap}
            selectedChapter={selectedChapter}
            selectedProblemId={selectedProblemId}
            initialSourceCat={problemSeedCat}
            initialSourceNonce={problemSeedNonce}
            studyMode={studyMode}
            userState={userState}
            onSelectChapter={setSelectedChapter}
            onSelectProblem={setSelectedProblemId}
            onChangeStudyMode={setStudyMode}
            onToggleChecked={handleToggleChecked}
            onUpdateCustomNote={handleUpdateCustomNote}
            onToggleSolved={handleToggleSolved}
            onPracticeMcqPick={handlePracticeMcqPick}
            onPracticeDraftChange={handlePracticeDraftChange}
            onPracticeRate={handlePracticeRate}
            onPracticeReset={handlePracticeReset}
            onOpenContext={handleOpenContext}
            onOpenPptRef={handleOpenPptRef}
            onCopied={showToast}
          />
          </div>
        )}

        {activeView === 'mockbank' && (
          <div id="panel-mockbank" role="tabpanel" aria-labelledby="tab-mockbank">
          <MockExamBank
            dataset={mockDataset}
            loading={mockLoading}
            error={mockError}
            onRetryLoad={fetchMockExams}
            extraDataset={extraDataset}
            extraLoading={extraLoading}
            extraError={extraError}
            onRetryExtraLoad={fetchExtraBanks}
            chapters={studyData.chapters}
            problems={studyData.problems}
            corpus={corpus}
            curatedHighlightMap={curatedHighlightMap}
            checkedIds={userState.checkedIds}
            customNotes={userState.customNotes}
            onToggleChecked={handleToggleChecked}
            onUpdateCustomNote={handleUpdateCustomNote}
            onCopied={showToast}
            initialChapterFilter={mockSeedChapter}
            initialPaperId={mockSeedPaperId}
            initialQuestionId={mockSeedQuestionId}
            initialJumpNonce={mockJumpNonce}
            practiceState={mockPractice}
            onQuizFocusChange={setQuizFocusMode}
            onToggleDone={handleToggleMockDone}
            onToggleBookmark={handleToggleMockBookmark}
            onRecordOptionSelect={handleRecordOptionSelect}
            onSubmitMultiOption={handleSubmitMultiOption}
            onRecordSubjective={handleRecordSubjective}
            onResetQuestionRound={handleResetQuestionRound}
            onSubmitExamRound={handleSubmitExamRound}
            onStartNewRound={handleStartNewRound}
            onPurgePracticeKeys={handlePurgePracticeKeys}
            onUpdateSelfNote={handleUpdateMockSelfNote}
            onOpenContext={handleOpenContext}
            onOpenPpt={handleOpenPpt}
            onOpenPptRef={handleOpenPptRef}
            onOpenPdf={handleOpenPdf}
            onJumpToReaderSearch={handleJumpToReaderSearch}
            onJumpToDeepProblem={handleJumpToProblem}
            onJumpToStarredProblems={handleJumpToStarredProblems}
          />
          </div>
        )}

        {activeView === 'cram' && (
          <div id="panel-cram" role="tabpanel" aria-labelledby="tab-cram">
            <ExamCramHub
              onOpenContext={handleOpenContext}
              onJumpToProblem={handleJumpToProblem}
              onJumpToExtraBank={handleJumpToExtraBank}
              onCopied={showToast}
            />
          </div>
        )}

        {activeView === 'reader' && (
          <div id="panel-reader" role="tabpanel" aria-labelledby="tab-reader">
          <TextbookReader
            corpus={corpus}
            loading={corpusLoading}
            error={corpusError}
            pptCorpus={pptCorpus}
            pptLoading={pptLoading}
            pptError={pptError}
            notesCorpus={notesCorpus}
            notesLoading={notesLoading}
            notesError={notesError}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            userState={userState}
            curatedHighlightMap={curatedHighlightMap}
            manifest={manifest}
            manifestLoading={manifestLoading}
            manifestError={manifestError}
            onRetryManifest={fetchManifest}
            initialQuery={readerSeedQuery}
            initialSubTab={readerSeedSubTab}
            initialDocFilter={readerSeedDoc}
            initialJumpNonce={readerJumpNonce}
            onRetryLoad={fetchCorpus}
            onRetryPptLoad={fetchPptCorpus}
            onRetryNotesLoad={fetchNotesCorpus}
            onToggleChecked={handleToggleChecked}
            onOpenContext={handleOpenContext}
            onOpenPptRef={handleOpenPptRef}
            onOpenPdf={handleOpenPdf}
            onJumpToExtraBank={handleJumpToExtraBank}
          />
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (<768px) */}
      <nav className="mobile-bottom-nav" aria-label="移动端主导航">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="mobile-bottom-nav__btn"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveView(item.id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {toastMsg && (
        <div className="toast-pill" role="status" aria-live="polite">
          <Check size={14} aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}

      <ContextDrawer
        target={drawerTarget}
        corpus={corpus}
        corpusLoading={corpusLoading}
        corpusError={corpusError}
        onRetryCorpus={fetchCorpus}
        pptCorpus={pptCorpus}
        pptLoading={pptLoading}
        pptError={pptError}
        onRetryPpt={fetchPptCorpus}
        notesCorpus={notesCorpus}
        curatedHighlightMap={curatedHighlightMap}
        checkedIds={userState.checkedIds}
        onToggleChecked={handleToggleChecked}
        onCopied={showToast}
        onClose={() => setDrawerTarget(null)}
      />
    </div>
  );
}
