import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ClipboardCheck, Layers, Search } from 'lucide-react';
import rawStudyData from './data/studyData.json';
import type {
  CorpusRecord,
  MockExamDataset,
  MockPracticeState,
  StudyData,
  UserAnnotationState,
} from './types';
import { KnowledgeStudio } from './components/KnowledgeStudio';
import { ProblemWalkthrough } from './components/ProblemWalkthrough';
import { MockExamBank } from './components/MockExamBank';
import { TextbookReader } from './components/TextbookReader';
import { ContextDrawer } from './components/ContextDrawer';

const studyData = rawStudyData as StudyData;
const STORAGE_KEY = 'cn-exam-studio-annotations-v1';
const MOCK_STORAGE_KEY = 'cn-exam-studio-mock-v1';

type WorkspaceView = 'knowledge' | 'problems' | 'mockbank' | 'reader';

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: WorkspaceView =
    rawView === 'problems' || rawView === 'reader' || rawView === 'mockbank'
      ? rawView
      : 'knowledge';
  const chapter = params.get('chapter') || 'all';
  const card = params.get('card') || studyData.knowledgeCards[0]?.id || '';
  const problem = params.get('problem') || studyData.problems[0]?.id || '';
  const mode: 'guided' | 'blind' =
    params.get('mode') === 'blind' ? 'blind' : 'guided';
  return { view, chapter, card, problem, mode };
}

function loadUserState(): UserAnnotationState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { checkedIds: {}, customNotes: {}, solvedProblems: {} };
    }
    const parsed = JSON.parse(raw) as Partial<UserAnnotationState>;
    return {
      checkedIds: parsed.checkedIds ?? {},
      customNotes: parsed.customNotes ?? {},
      solvedProblems: parsed.solvedProblems ?? {},
    };
  } catch {
    return { checkedIds: {}, customNotes: {}, solvedProblems: {} };
  }
}

function loadMockPracticeState(): MockPracticeState {
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
    if (!raw) {
      return {
        doneKeys: {},
        bookmarkedKeys: {},
        selectedOptions: {},
        submittedKeys: {},
        selfNotes: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<MockPracticeState>;
    return {
      doneKeys: parsed.doneKeys ?? {},
      bookmarkedKeys: parsed.bookmarkedKeys ?? {},
      selectedOptions: parsed.selectedOptions ?? {},
      submittedKeys: parsed.submittedKeys ?? {},
      selfNotes: parsed.selfNotes ?? {},
    };
  } catch {
    return {
      doneKeys: {},
      bookmarkedKeys: {},
      selectedOptions: {},
      submittedKeys: {},
      selfNotes: {},
    };
  }
}

export default function App() {
  const initial = useMemo(() => readUrlParams(), []);
  const [activeView, setActiveView] = useState<WorkspaceView>(initial.view);
  const [selectedChapter, setSelectedChapter] = useState<string>(initial.chapter);
  const [selectedCardId, setSelectedCardId] = useState<string>(initial.card);
  const [selectedProblemId, setSelectedProblemId] = useState<string>(initial.problem);
  const [studyMode, setStudyMode] = useState<'guided' | 'blind'>(initial.mode);
  const [userState, setUserState] = useState<UserAnnotationState>(() => loadUserState());
  const [mockPractice, setMockPractice] = useState<MockPracticeState>(() =>
    loadMockPracticeState()
  );
  const [readerSeedQuery, setReaderSeedQuery] = useState<string>('');

  // Full verbatim textbook corpus lazy-loaded from public/textbook-corpus.json
  const [corpus, setCorpus] = useState<CorpusRecord[] | null>(null);
  const [corpusLoading, setCorpusLoading] = useState<boolean>(false);
  const [corpusError, setCorpusError] = useState<string | null>(null);

  // 60-exam bank lazy-loaded from public/mock-exams.json
  const [mockDataset, setMockDataset] = useState<MockExamDataset | null>(null);
  const [mockLoading, setMockLoading] = useState<boolean>(false);
  const [mockError, setMockError] = useState<string | null>(null);

  // Context drawer state
  const [drawerTarget, setDrawerTarget] = useState<{
    corpusId: string;
    highlight?: string;
  } | null>(null);

  // Sync URL query params for shareable / reload-safe state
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

  // Persist student annotations & progress
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore storage quota errors
    }
  }, [userState]);

  // Persist 60-exam practice progress
  useEffect(() => {
    try {
      window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(mockPractice));
    } catch {
      // Ignore storage quota errors
    }
  }, [mockPractice]);

  const fetchCorpus = useCallback(async () => {
    setCorpusLoading(true);
    setCorpusError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}textbook-corpus.json`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as CorpusRecord[];
      setCorpus(data);
    } catch (err) {
      setCorpusError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setCorpusLoading(false);
    }
  }, []);

  const fetchMockExams = useCallback(async () => {
    setMockLoading(true);
    setMockError(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}mock-exams.json`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as MockExamDataset;
      setMockDataset(data);
    } catch (err) {
      setMockError(err instanceof Error ? err.message : '网络读取失败');
    } finally {
      setMockLoading(false);
    }
  }, []);

  // Load corpus automatically when entering Reader or opening Context Drawer
  useEffect(() => {
    if ((activeView === 'reader' || drawerTarget) && !corpus && !corpusLoading && !corpusError) {
      void fetchCorpus();
    }
  }, [activeView, drawerTarget, corpus, corpusLoading, corpusError, fetchCorpus]);

  // Load 60-exam bank automatically when entering Mock Exam Bank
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

  const handleSelectMockOption = useCallback(
    (dedupeKey: string, optionKey: string, isMulti: boolean) => {
      setMockPractice((prev) => {
        const cur = prev.selectedOptions[dedupeKey] ?? [];
        const next = isMulti
          ? cur.includes(optionKey)
            ? cur.filter((k) => k !== optionKey)
            : [...cur, optionKey].sort()
          : [optionKey];
        if (!isMulti) {
          return {
            ...prev,
            selectedOptions: { ...prev.selectedOptions, [dedupeKey]: next },
            submittedKeys: { ...prev.submittedKeys, [dedupeKey]: true },
            doneKeys: { ...prev.doneKeys, [dedupeKey]: true },
          };
        }
        return {
          ...prev,
          selectedOptions: { ...prev.selectedOptions, [dedupeKey]: next },
          submittedKeys: { ...prev.submittedKeys, [dedupeKey]: false },
        };
      });
    },
    []
  );

  const handleSubmitMockMulti = useCallback((dedupeKey: string) => {
    setMockPractice((prev) => ({
      ...prev,
      submittedKeys: { ...prev.submittedKeys, [dedupeKey]: true },
      doneKeys: { ...prev.doneKeys, [dedupeKey]: true },
    }));
  }, []);

  const handleClearMockOption = useCallback((dedupeKey: string) => {
    setMockPractice((prev) => {
      const nextMap = { ...prev.selectedOptions };
      const nextSub = { ...prev.submittedKeys };
      delete nextMap[dedupeKey];
      delete nextSub[dedupeKey];
      return { ...prev, selectedOptions: nextMap, submittedKeys: nextSub };
    });
  }, []);

  const handleUpdateMockSelfNote = useCallback((dedupeKey: string, note: string) => {
    setMockPractice((prev) => ({
      ...prev,
      selfNotes: { ...prev.selfNotes, [dedupeKey]: note },
    }));
  }, []);

  const handleOpenContext = useCallback((corpusId: string, highlight?: string) => {
    setDrawerTarget({ corpusId, highlight });
  }, []);

  const handleJumpToProblem = useCallback((problemId: string) => {
    setSelectedChapter('all');
    setSelectedProblemId(problemId);
    setActiveView('problems');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleJumpToReaderSearch = useCallback((keyword: string) => {
    setReaderSeedQuery(keyword);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Compute true counts directly from course data (zero invented numbers!)
  const totalNotesCount = useMemo(() => {
    const cardNotes = studyData.knowledgeCards.reduce((sum, c) => sum + c.anchors.length, 0);
    const probNotes = studyData.problems.reduce((sum, p) => sum + p.annotationBundle.length, 0);
    return cardNotes + probNotes;
  }, []);

  const checkedNotesCount = useMemo(
    () => Object.values(userState.checkedIds).filter(Boolean).length,
    [userState.checkedIds]
  );

  const solvedCount = useMemo(
    () => Object.values(userState.solvedProblems).filter(Boolean).length,
    [userState.solvedProblems]
  );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-workspace">
        跳至复习工作区
      </a>

      {/* Single sticky top chrome */}
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <a
              href="?view=knowledge"
              className="brand__title"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('knowledge');
              }}
            >
              计网精读工作台
            </a>
            <span className="brand__sub">赖粤班 PPT 考纲、教材 9 版与 60 套题库</span>
          </div>

          <nav className="primary-tabs" role="tablist" aria-label="复习工作台主视图">
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'knowledge'}
              onClick={() => setActiveView('knowledge')}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>考纲精读</span>
            </button>
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'problems'}
              onClick={() => setActiveView('problems')}
            >
              <ClipboardCheck size={15} aria-hidden="true" />
              <span>真题精讲</span>
            </button>
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'mockbank'}
              onClick={() => setActiveView('mockbank')}
            >
              <Layers size={15} aria-hidden="true" />
              <span>60套题库</span>
            </button>
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'reader'}
              onClick={() => setActiveView('reader')}
            >
              <Search size={15} aria-hidden="true" />
              <span>教材批注本</span>
            </button>
          </nav>

          <div className="topbar__meta">
            <div className="progress-pill">
              <span>已抄批注</span>
              <span className="progress-pill__num">
                {checkedNotesCount}/{totalNotesCount}
              </span>
            </div>
            <div className="progress-pill">
              <span>已掌握真题</span>
              <span className="progress-pill__num">
                {solvedCount}/{studyData.problems.length}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main id="main-workspace" className="workspace">
        {activeView !== 'mockbank' && (
          <section className="ledger-strip" aria-label="课程考试范围与语料统计">
            <div>
              <h1 className="ledger-strip__title">
                计算机网络期末精读与真题旁批注工作台
              </h1>
              <p className="ledger-strip__desc">
                严格基于你的课程文件夹（复习大纲、复习(2).pptx、01–06.pptx、广工 2022–2023 A 卷、教材第 9 版 Word 正文与 60 套模拟卷合集）。每条教材引文逐字核对并附 Word 搜索段首，清晰区分原文定义与推导起点。
              </p>
            </div>

            <div className="exam-stats" aria-label="真实收录统计">
              <div className="exam-stat">
                <span className="exam-stat__val">{studyData.meta.verifiedQuotesCount}</span>
                <span className="exam-stat__label">逐字核对引文条数</span>
              </div>
              <div className="exam-stat">
                <span className="exam-stat__val">{studyData.problems.length}</span>
                <span className="exam-stat__label">真题与随堂全解题</span>
              </div>
              <div className="exam-stat">
                <span className="exam-stat__val">2,165</span>
                <span className="exam-stat__label">60套模拟卷题库</span>
              </div>
              <div className="exam-stat">
                <span className="exam-stat__val">
                  {studyData.meta.wordParagraphsIndexed + studyData.meta.ch6SlidesIndexed}
                </span>
                <span className="exam-stat__label">可检索教材/PPT段</span>
              </div>
            </div>
          </section>
        )}

        {activeView === 'knowledge' && (
          <KnowledgeStudio
            chapters={studyData.chapters}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            selectedChapter={selectedChapter}
            selectedCardId={selectedCardId}
            userState={userState}
            onSelectChapter={setSelectedChapter}
            onSelectCard={setSelectedCardId}
            onToggleChecked={handleToggleChecked}
            onUpdateCustomNote={handleUpdateCustomNote}
            onOpenContext={handleOpenContext}
            onJumpToProblem={handleJumpToProblem}
          />
        )}

        {activeView === 'problems' && (
          <ProblemWalkthrough
            chapters={studyData.chapters}
            problems={studyData.problems}
            selectedChapter={selectedChapter}
            selectedProblemId={selectedProblemId}
            studyMode={studyMode}
            userState={userState}
            onSelectChapter={setSelectedChapter}
            onSelectProblem={setSelectedProblemId}
            onChangeStudyMode={setStudyMode}
            onToggleChecked={handleToggleChecked}
            onToggleSolved={handleToggleSolved}
            onOpenContext={handleOpenContext}
          />
        )}

        {activeView === 'mockbank' && (
          <MockExamBank
            dataset={mockDataset}
            loading={mockLoading}
            error={mockError}
            onRetryLoad={fetchMockExams}
            chapters={studyData.chapters}
            problems={studyData.problems}
            practiceState={mockPractice}
            onToggleDone={handleToggleMockDone}
            onToggleBookmark={handleToggleMockBookmark}
            onSelectOption={handleSelectMockOption}
            onSubmitMulti={handleSubmitMockMulti}
            onClearOption={handleClearMockOption}
            onUpdateSelfNote={handleUpdateMockSelfNote}
            onOpenContext={handleOpenContext}
            onJumpToReaderSearch={handleJumpToReaderSearch}
            onJumpToDeepProblem={handleJumpToProblem}
          />
        )}

        {activeView === 'reader' && (
          <TextbookReader
            corpus={corpus}
            loading={corpusLoading}
            error={corpusError}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            userState={userState}
            initialQuery={readerSeedQuery}
            onRetryLoad={fetchCorpus}
            onToggleChecked={handleToggleChecked}
            onOpenContext={handleOpenContext}
          />
        )}
      </main>

      <ContextDrawer
        targetCorpusId={drawerTarget?.corpusId ?? null}
        highlightQuote={drawerTarget?.highlight}
        corpus={corpus}
        loading={corpusLoading}
        error={corpusError}
        onRetryLoad={fetchCorpus}
        onClose={() => setDrawerTarget(null)}
      />
    </div>
  );
}
