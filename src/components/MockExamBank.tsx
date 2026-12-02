import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Search,
} from 'lucide-react';
import type {
  Chapter,
  MockExamDataset,
  MockPracticeState,
  MockQuestion,
  MockQuestionType,
  Problem,
} from '../types';
import { RichExamContent, RichInline } from './RichExamContent';

type BankMode = 'papers' | 'highfreq' | 'search';

const ALL_TYPES: Array<{ id: 'all' | MockQuestionType; label: string }> = [
  { id: 'all', label: '全部题型' },
  { id: '单选题', label: '单选题' },
  { id: '多选题', label: '多选题' },
  { id: '判断题', label: '判断题' },
  { id: '填空题', label: '填空题' },
  { id: '问答题', label: '问答题' },
];

const PAGE_SIZE = 20;

interface MockExamBankProps {
  dataset: MockExamDataset | null;
  loading: boolean;
  error: string | null;
  onRetryLoad: () => void;
  chapters: Chapter[];
  problems: Problem[];
  practiceState: MockPracticeState;
  onToggleDone: (dedupeKey: string) => void;
  onToggleBookmark: (dedupeKey: string) => void;
  onSelectOption: (dedupeKey: string, optionKey: string, isMulti: boolean) => void;
  onClearOption: (dedupeKey: string) => void;
  onUpdateSelfNote: (dedupeKey: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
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
  practiceState,
  onToggleDone,
  onToggleBookmark,
  onSelectOption,
  onClearOption,
  onUpdateSelfNote,
  onOpenContext,
  onJumpToReaderSearch,
  onJumpToDeepProblem,
}: MockExamBankProps) {
  const [mode, setMode] = useState<BankMode>('papers');
  const [selectedPaperId, setSelectedPaperId] = useState<number>(1);
  const [paperFilter, setPaperFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MockQuestionType>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [dedupeOnly, setDedupeOnly] = useState(true);
  const [onlyDiagram, setOnlyDiagram] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [onlyLinkedDeep, setOnlyLinkedDeep] = useState(false);
  const [page, setPage] = useState(1);
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  // Unique representative questions (first occurrence per dedupeKey)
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

  const filteredPapers = useMemo(() => {
    if (!dataset) return [];
    const q = paperFilter.trim().toLowerCase();
    if (!q) return dataset.papers;
    return dataset.papers.filter(
      (p) =>
        String(p.id).includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.typeSummary.toLowerCase().includes(q) ||
        (q === '含图' && p.diagramCount > 0),
    );
  }, [dataset, paperFilter]);

  const activePaper = useMemo(() => {
    if (!dataset) return null;
    return dataset.papers.find((p) => p.id === selectedPaperId) ?? dataset.papers[0] ?? null;
  }, [dataset, selectedPaperId]);

  const activeQuestions = useMemo(() => {
    if (!dataset) return [];

    let pool: MockQuestion[];
    if (mode === 'papers') {
      if (!activePaper) return [];
      pool = activePaper.questionIds
        .map((id) => questionById.get(id))
        .filter((x): x is MockQuestion => Boolean(x));
    } else if (mode === 'highfreq') {
      pool = uniqueQuestions
        .filter((q) => q.freq >= 2)
        .sort((a, b) => b.freq - a.freq || a.paperId - b.paperId || a.num - b.num);
    } else {
      pool = dedupeOnly ? uniqueQuestions : dataset.questions;
    }

    const qStr = query.trim().toLowerCase();

    return pool.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (mode !== 'papers' && chapterFilter !== 'all' && item.chapterId !== chapterFilter) return false;
      if (onlyDiagram && !item.hasDiagram) return false;
      if (onlyBookmarked && !practiceState.bookmarkedKeys[item.dedupeKey]) return false;
      if (onlyLinkedDeep && !item.relatedProblemId) return false;
      if (qStr) {
        const hay = `${item.stemMarkdown} ${item.options.map((o) => o.text).join(' ')} ${item.searchKeyword}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });
  }, [
    dataset,
    mode,
    activePaper,
    questionById,
    uniqueQuestions,
    dedupeOnly,
    query,
    typeFilter,
    chapterFilter,
    onlyDiagram,
    onlyBookmarked,
    onlyLinkedDeep,
    practiceState.bookmarkedKeys,
  ]);

  const totalPages = Math.max(1, Math.ceil(activeQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return activeQuestions.slice(start, start + PAGE_SIZE);
  }, [activeQuestions, safePage]);

  const handleCopyPrompt = async (q: MockQuestion) => {
    const optsBlock =
      q.options.length > 0
        ? '\n' + q.options.map((o) => `${o.key}. ${o.text}`).join('\n')
        : '';
    const prompt = [
      `请按「教材 Word 原文逐字核对 + PPT 优先 + 区分原文定义与推导起点 + 旁批注集合」的方式带我精讲下面这道模拟题（计算机网络试卷${q.paperId} 第 ${q.num} 题 [${q.type} | ${q.score}]）：`,
      '',
      q.stemMarkdown + optsBlock,
      '',
      '要求：1) 先说读到题干哪句触发教材哪一章哪一节；2) 每个选项/得分点先换行加粗给出教材原文，并附章/节/小标题/Word搜索段首；3) 标明推导起点；4) 最后给考试直接作答版和收尾三问复盘。',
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
        (practiceState.selfNotes[q.dedupeKey] && practiceState.selfNotes[q.dedupeKey].trim().length > 0),
    );
    const lines = [
      '# 计算机网络 60 套模拟卷 · 错题收藏与自测笔记导出',
      '',
      `共导出 ${picked.length} 道收藏/有笔记题目（已刷去重题 ${doneUniqueCount}/${uniqueQuestions.length}）。`,
      '',
    ];
    for (const q of picked) {
      const sel = practiceState.selectedOptions[q.dedupeKey]?.join(', ') || '未选';
      const note = practiceState.selfNotes[q.dedupeKey]?.trim() || '';
      lines.push(`## 试卷${q.paperId} 第${q.num}题 [${q.type} | ${chapterTitleMap[q.chapterId] ?? q.chapterId} | 出现${q.freq}次]`);
      lines.push('');
      lines.push(q.stemMarkdown);
      if (q.options.length > 0) {
        lines.push('');
        for (const o of q.options) {
          lines.push(`- **${o.key}.** ${o.text}`);
        }
      }
      lines.push('');
      lines.push(`- **我的选择**：${sel}`);
      if (note) {
        lines.push(`- **我的笔记/思路**：${note}`);
      }
      if (q.anchors.length > 0) {
        lines.push(
          `- **关联教材**：${q.anchors.map((a) => `${a.chapter} ${a.section} ${a.page}（Word搜：${a.searchPrefix}）`).join('；')}`,
        );
      }
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '计网60套模拟卷_错题与笔记.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderQuestionCard = (q: MockQuestion) => {
    const isDone = Boolean(practiceState.doneKeys[q.dedupeKey]);
    const isBookmarked = Boolean(practiceState.bookmarkedKeys[q.dedupeKey]);
    const selected = practiceState.selectedOptions[q.dedupeKey] ?? [];
    const selfNote = practiceState.selfNotes[q.dedupeKey] ?? '';
    const noteExpanded = Boolean(openNotes[q.id] || selfNote.length > 0);
    const relDeep = q.relatedProblemId ? problemTitleMap[q.relatedProblemId] : null;
    const isMulti = q.type === '多选题';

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
            {q.freq >= 2 && (
              <span
                className="tag tag--accent"
                title={`同时出现在：${q.appearsInPapers.map((p) => `试卷${p}`).join('、')}`}
              >
                高频 ×{q.freq}
              </span>
            )}
            {q.hasDiagram && <span className="tag">含图</span>}
            {q.hasMath && <span className="tag">公式</span>}
          </div>

          <div className="mock-q__actions">
            <label className="check-toggle">
              <input
                type="checkbox"
                checked={isDone}
                onChange={() => onToggleDone(q.dedupeKey)}
              />
              <span>已刷</span>
            </label>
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

        {mode !== 'papers' && q.appearsInPapers.length > 1 && (
          <div className="mock-q__papers-note">
            出现于：{q.appearsInPapers.map((pid) => `试卷${String(pid).padStart(2, '0')}`).join('、')}
          </div>
        )}

        <div className="mock-q__body">
          <RichExamContent markdown={q.stemMarkdown} />
        </div>

        {q.options.length > 0 && (
          <div
            className="mock-options"
            role="group"
            aria-label={`第 ${q.num} 题自测选项${isMulti ? '（可多选）' : ''}`}
          >
            {q.options.map((opt) => {
              const active = selected.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={active ? 'mock-opt mock-opt--selected' : 'mock-opt'}
                  aria-pressed={active}
                  onClick={() => onSelectOption(q.dedupeKey, opt.key, isMulti)}
                >
                  <span className="mock-opt__key">{opt.key}</span>
                  <span className="mock-opt__text">
                    <RichInline text={opt.text} />
                  </span>
                </button>
              );
            })}
            {selected.length > 0 && (
              <div className="mock-options__foot">
                <span className="mock-options__picked">
                  已选自测项：<strong>{selected.join('、')}</strong>（原卷未附答案，可点下方直接核对教材原文）
                </span>
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => onClearOption(q.dedupeKey)}
                >
                  清空选择
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mock-q__bridge">
          <div className="mock-q__anchors">
            {q.anchors.map((anc, idx) => (
              <button
                key={`${anc.corpusId}-${idx}`}
                type="button"
                className="btn btn--quiet btn--sm mock-anchor-btn"
                onClick={() => onOpenContext(anc.corpusId, q.searchKeyword)}
                title={`打开教材上下文 · Word 搜：${anc.searchPrefix}`}
              >
                <BookOpen size={13} aria-hidden="true" />
                <span>
                  教材核对：{anc.section || anc.chapter} {anc.page}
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
                title={relDeep.title}
              >
                <ArrowUpRight size={13} aria-hidden="true" />
                看站内深度精讲 #{String(relDeep.index).padStart(2, '0')}
              </button>
            )}

            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => setOpenNotes((prev) => ({ ...prev, [q.id]: !noteExpanded }))}
            >
              <FileText size={13} aria-hidden="true" />
              {noteExpanded ? '收起自测笔记' : '写思路/笔记'}
            </button>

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

          {noteExpanded && (
            <div className="mock-note-box">
              <textarea
                className="personal-note-input"
                aria-label={`试卷${q.paperId} 第${q.num}题 个人思路与笔记`}
                placeholder="记录你的解题步骤、核对教材后的答案或易错点（自动保存在本机浏览器，同题跨卷共享）…"
                value={selfNote}
                onChange={(e) => onUpdateSelfNote(q.dedupeKey, e.target.value)}
              />
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <section aria-label="60套模拟试卷题库">
      <div className="ledger-strip">
        <div>
          <h1 className="ledger-strip__title">60 套模拟试卷全库与教材原文核对台</h1>
          <p className="ledger-strip__desc">
            完整收录悦学课堂《计算机网络（第 9 版）》第 1～60 套模拟原题（含 47 幅拓扑/时序图、33 处公式与 55 张表格）。
            <strong>原卷未附带官方参考答案</strong>，本站已为每题自动归类章节、去重标出 299 道高频重复母题，并匹配教材 Word 逐字段落，点击即可唤起原文抽屉核对。
          </p>
        </div>
        <div className="exam-stats" aria-label="60套模拟题库统计">
          <div className="exam-stat">
            <span className="exam-stat__val">{dataset ? dataset.summary.totalPapers : 60}</span>
            <span className="exam-stat__label">模拟套卷数</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{dataset ? dataset.summary.totalQuestions : 2165}</span>
            <span className="exam-stat__label">全库原题总数</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{dataset ? dataset.summary.repeatedUnique : 299}</span>
            <span className="exam-stat__label">高频重复母题</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">
              {doneUniqueCount}/{dataset ? dataset.summary.uniqueQuestions : 1784}
            </span>
            <span className="exam-stat__label">去重已刷进度</span>
          </div>
        </div>
      </div>

      {loading && (
        <div className="skeleton-stack" aria-busy="true" aria-label="正在加载60套模拟卷题库">
          <div className="skeleton-line" style={{ width: '52%' }} />
          <div className="skeleton-line" style={{ width: '88%' }} />
          <div className="skeleton-line" style={{ width: '74%' }} />
          <div className="skeleton-line" style={{ width: '63%' }} />
        </div>
      )}

      {!loading && error && (
        <div className="state-panel state-panel--error" role="alert">
          <p>
            <strong>60 套模拟题库加载失败</strong>（{error}）。请确认 `public/mock-exams.json` 可正常访问后重试。
          </p>
          <button type="button" className="btn btn--primary btn--sm" onClick={onRetryLoad}>
            重新加载题库
          </button>
        </div>
      )}

      {!loading && !error && dataset && (
        <>
          <div className="filter-bar">
            <div className="seg-group" role="group" aria-label="60套题库浏览模式">
              <button
                type="button"
                className="seg-btn"
                aria-pressed={mode === 'papers'}
                onClick={() => {
                  setMode('papers');
                  setPage(1);
                }}
              >
                按套刷卷（60 套）
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={mode === 'highfreq'}
                onClick={() => {
                  setMode('highfreq');
                  setPage(1);
                }}
              >
                高频母题（{dataset.summary.repeatedUnique} 题）
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={mode === 'search'}
                onClick={() => {
                  setMode('search');
                  setPage(1);
                }}
              >
                全库检索 / 错题本（{bookmarkedUniqueCount} 收藏）
              </button>
            </div>

            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={handleExportBookmarks}
            >
              <Download size={14} aria-hidden="true" />
              导出收藏与笔记 (.md)
            </button>
          </div>

          <div className="mock-controls">
            <div className="chapter-tabs" role="group" aria-label="按题型筛选">
              {ALL_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="chapter-chip"
                  aria-pressed={typeFilter === t.id}
                  onClick={() => {
                    setTypeFilter(t.id);
                    setPage(1);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mode !== 'papers' && (
              <div className="chapter-tabs" role="group" aria-label="按章节筛选">
                <button
                  type="button"
                  className="chapter-chip"
                  aria-pressed={chapterFilter === 'all'}
                  onClick={() => {
                    setChapterFilter('all');
                    setPage(1);
                  }}
                >
                  所有章节
                </button>
                {chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    className="chapter-chip"
                    aria-pressed={chapterFilter === ch.id}
                    onClick={() => {
                      setChapterFilter(ch.id);
                      setPage(1);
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
                aria-label="检索模拟卷题目关键词"
                placeholder={
                  mode === 'papers'
                    ? '在本卷内搜索题干或术语（如：CRC、子网掩码、ARP）'
                    : '跨 60 套全文检索题目（如：曼彻斯特、拥塞窗口、OSPF、VLSM）'
                }
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />

              <div className="mock-toggle-chips">
                {mode === 'search' && (
                  <label className="check-toggle">
                    <input
                      type="checkbox"
                      checked={dedupeOnly}
                      onChange={(e) => {
                        setDedupeOnly(e.target.checked);
                        setPage(1);
                      }}
                    />
                    <span>去重（1,784 题）</span>
                  </label>
                )}
                <label className="check-toggle">
                  <input
                    type="checkbox"
                    checked={onlyDiagram}
                    onChange={(e) => {
                      setOnlyDiagram(e.target.checked);
                      setPage(1);
                    }}
                  />
                  <span>仅含图题</span>
                </label>
                <label className="check-toggle">
                  <input
                    type="checkbox"
                    checked={onlyBookmarked}
                    onChange={(e) => {
                      setOnlyBookmarked(e.target.checked);
                      setPage(1);
                    }}
                  />
                  <span>仅已收藏</span>
                </label>
                <label className="check-toggle">
                  <input
                    type="checkbox"
                    checked={onlyLinkedDeep}
                    onChange={(e) => {
                      setOnlyLinkedDeep(e.target.checked);
                      setPage(1);
                    }}
                  />
                  <span>直连深度精讲</span>
                </label>
              </div>
            </div>
          </div>

          {mode === 'papers' ? (
            <div className="workbench-grid">
              <aside className="index-rail" aria-label="60套模拟卷目录">
                <div className="rail-search">
                  <input
                    type="search"
                    className="text-input"
                    aria-label="筛选试卷编号或题型"
                    placeholder="筛套卷（如：12 / 多选 / 含图）"
                    value={paperFilter}
                    onChange={(e) => setPaperFilter(e.target.value)}
                  />
                </div>
                <ul className="rail-list mock-paper-rail">
                  {filteredPapers.map((p) => {
                    const doneInPaper = p.questionIds.filter((qid) => {
                      const q = questionById.get(qid);
                      return q ? practiceState.doneKeys[q.dedupeKey] : false;
                    }).length;
                    const isCurrent = activePaper?.id === p.id;
                    return (
                      <li key={p.id} className="rail-item">
                        <button
                          type="button"
                          className="rail-item__btn"
                          aria-current={isCurrent ? 'true' : undefined}
                          onClick={() => {
                            setSelectedPaperId(p.id);
                            setPage(1);
                          }}
                        >
                          <span className="rail-item__meta">
                            <span>
                              第 {String(p.id).padStart(2, '0')} 套（{p.questionCount} 题 / {p.totalScore} 分）
                            </span>
                            {p.diagramCount > 0 && <span>图 {p.diagramCount}</span>}
                          </span>
                          <span className="rail-item__title">{p.title}</span>
                          <span className="rail-item__meta">
                            <span>{p.typeSummary}</span>
                            {doneInPaper > 0 && (
                              <span className="rail-item__done">
                                {doneInPaper}/{p.questionCount}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>

              <div className="detail-desk">
                {activePaper && (
                  <header className="desk-header">
                    <div className="desk-header__top">
                      <span className="tag tag--ink">试卷 {String(activePaper.id).padStart(2, '0')} / 60</span>
                      <span className="tag">
                        共 {activePaper.questionCount} 题 / 满 {activePaper.totalScore} 分
                      </span>
                      {activePaper.diagramCount > 0 && (
                        <span className="tag tag--accent">含图转写 {activePaper.diagramCount} 题</span>
                      )}
                    </div>
                    <h2 className="desk-title">{activePaper.title}</h2>
                    <p className="mock-paper-sub">{activePaper.typeSummary}</p>
                  </header>
                )}

                <div className="mock-list-meta">
                  <span>
                    当前显示 <strong>{activeQuestions.length}</strong> 题
                    {totalPages > 1 ? `（第 ${safePage}/${totalPages} 页，每页 ${PAGE_SIZE} 题）` : ''}
                  </span>
                  {totalPages > 1 && (
                    <div className="mock-pager">
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        上一页
                      </button>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        下一页
                      </button>
                    </div>
                  )}
                </div>

                {pagedQuestions.length === 0 ? (
                  <div className="state-panel">
                    <p>当前筛选条件下暂无匹配题目，可清空关键词或切换题型。</p>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => {
                        setQuery('');
                        setTypeFilter('all');
                        setOnlyDiagram(false);
                        setOnlyBookmarked(false);
                        setOnlyLinkedDeep(false);
                        setPage(1);
                      }}
                    >
                      重置筛选
                    </button>
                  </div>
                ) : (
                  <div className="mock-q-list">{pagedQuestions.map(renderQuestionCard)}</div>
                )}

                {totalPages > 1 && pagedQuestions.length > 0 && (
                  <div className="mock-list-meta mock-list-meta--bottom">
                    <span>
                      第 {safePage} / {totalPages} 页（共 {activeQuestions.length} 题）
                    </span>
                    <div className="mock-pager">
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={safePage <= 1}
                        onClick={() => {
                          setPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        上一页
                      </button>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          setPage((p) => Math.min(totalPages, p + 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        下一页
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="detail-desk">
              <div className="mock-list-meta">
                <span>
                  {mode === 'highfreq'
                    ? `高频重复母题按出现次数降序排列：共命中 `
                    : `全库检索命中 `}
                  <strong>{activeQuestions.length}</strong> 题
                  {totalPages > 1 ? `（第 ${safePage}/${totalPages} 页，每页 ${PAGE_SIZE} 题）` : ''}
                </span>
                {totalPages > 1 && (
                  <div className="mock-pager">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      下一页
                    </button>
                  </div>
                )}
              </div>

              {pagedQuestions.length === 0 ? (
                <div className="state-panel">
                  <p>未找到符合条件的题目。可尝试更换关键词（如 `CRC`、`子网掩码`、`TCP`）或取消筛选勾选。</p>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => {
                      setQuery('');
                      setTypeFilter('all');
                      setChapterFilter('all');
                      setOnlyDiagram(false);
                      setOnlyBookmarked(false);
                      setOnlyLinkedDeep(false);
                      setPage(1);
                    }}
                  >
                    重置全部筛选
                  </button>
                </div>
              ) : (
                <div className="mock-q-list">{pagedQuestions.map(renderQuestionCard)}</div>
              )}

              {totalPages > 1 && pagedQuestions.length > 0 && (
                <div className="mock-list-meta mock-list-meta--bottom">
                  <span>
                    第 {safePage} / {totalPages} 页（共 {activeQuestions.length} 题）
                  </span>
                  <div className="mock-pager">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      下一页
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
