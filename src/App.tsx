import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ClipboardCheck, Search } from 'lucide-react';
import rawStudyData from './data/studyData.json';
import type { CorpusRecord, StudyData, UserAnnotationState } from './types';
import { KnowledgeStudio } from './components/KnowledgeStudio';
import { ProblemWalkthrough } from './components/ProblemWalkthrough';
import { TextbookReader } from './components/TextbookReader';
import { ContextDrawer } from './components/ContextDrawer';

const studyData = rawStudyData as StudyData;
const STORAGE_KEY = 'cn-exam-studio-annotations-v1';

type WorkspaceView = 'knowledge' | 'problems' | 'reader';

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: WorkspaceView =
    rawView === 'problems' || rawView === 'reader' ? rawView : 'knowledge';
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

export default function App() {
  const initial = useMemo(() => readUrlParams(), []);
  const [activeView, setActiveView] = useState<WorkspaceView>(initial.view);
  const [selectedChapter, setSelectedChapter] = useState<string>(initial.chapter);
  const [selectedCardId, setSelectedCardId] = useState<string>(initial.card);
  const [selectedProblemId, setSelectedProblemId] = useState<string>(initial.problem);
  const [studyMode, setStudyMode] = useState<'guided' | 'blind'>(initial.mode);
  const [userState, setUserState] = useState<UserAnnotationState>(() => loadUserState());

  // Full verbatim textbook corpus lazy-loaded from public/textbook-corpus.json
  const [corpus, setCorpus] = useState<CorpusRecord[] | null>(null);
  const [corpusLoading, setCorpusLoading] = useState<boolean>(false);
  const [corpusError, setCorpusError] = useState<string | null>(null);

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

  // Load corpus automatically when entering Reader or opening Context Drawer
  useEffect(() => {
    if ((activeView === 'reader' || drawerTarget) && !corpus && !corpusLoading && !corpusError) {
      void fetchCorpus();
    }
  }, [activeView, drawerTarget, corpus, corpusLoading, corpusError, fetchCorpus]);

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

  const handleOpenContext = useCallback((corpusId: string, highlight?: string) => {
    setDrawerTarget({ corpusId, highlight });
  }, []);

  const handleJumpToProblem = useCallback((problemId: string) => {
    setSelectedChapter('all');
    setSelectedProblemId(problemId);
    setActiveView('problems');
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
            <span className="brand__sub">赖粤班 PPT 考纲与教材第 9 版逐字对照</span>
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
              <span>考纲精读与批注</span>
            </button>
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'problems'}
              onClick={() => setActiveView('problems')}
            >
              <ClipboardCheck size={15} aria-hidden="true" />
              <span>真题分步带做</span>
            </button>
            <button
              type="button"
              role="tab"
              className="primary-tab"
              aria-selected={activeView === 'reader'}
              onClick={() => setActiveView('reader')}
            >
              <Search size={15} aria-hidden="true" />
              <span>教材定位与批注本</span>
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
        {/* Compact Course Ledger Header */}
        <section className="ledger-strip" aria-label="课程考试范围与语料统计">
          <div>
            <h1 className="ledger-strip__title">
              计算机网络期末精读与真题旁批注工作台
            </h1>
            <p className="ledger-strip__desc">
              严格基于你的课程文件夹（复习大纲、复习(2).pptx、01–06.pptx、广工 2022–2023 A 卷与教材第 9 版 Word 正文）。每条教材引文逐字核对并附 Word 搜索段首，清晰区分原文定义与推导起点。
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
              <span className="exam-stat__val">{studyData.meta.wordParagraphsIndexed}</span>
              <span className="exam-stat__label">可检索 Word 正文段</span>
            </div>
            <div className="exam-stat">
              <span className="exam-stat__val">{studyData.meta.ch6SlidesIndexed}</span>
              <span className="exam-stat__label">第 6 章课件核对页</span>
            </div>
          </div>
        </section>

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

        {activeView === 'reader' && (
          <TextbookReader
            corpus={corpus}
            loading={corpusLoading}
            error={corpusError}
            cards={studyData.knowledgeCards}
            problems={studyData.problems}
            userState={userState}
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
