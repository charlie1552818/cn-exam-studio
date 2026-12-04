import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, List, Presentation } from 'lucide-react';
import type { Chapter, KnowledgeCard, Problem, UserAnnotationState } from '../types';
import { HighlightedText, LocatorBar } from './VerbatimLocatorBar';
import { parsePptRefChips } from '../utils/pptRefParser';
import { ScrollStrip } from './UiPrimitives';

interface Props {
  chapters: Chapter[];
  cards: KnowledgeCard[];
  problems: Problem[];
  selectedChapter: string;
  selectedCardId: string;
  userState: UserAnnotationState;
  onSelectChapter: (chId: string) => void;
  onSelectCard: (cardId: string) => void;
  onToggleChecked: (key: string) => void;
  onUpdateCustomNote: (key: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onJumpToProblem: (problemId: string) => void;
}

export function KnowledgeStudio({
  chapters,
  cards,
  problems,
  selectedChapter,
  selectedCardId,
  userState,
  onSelectChapter,
  onSelectCard,
  onToggleChecked,
  onUpdateCustomNote,
  onOpenContext,
  onOpenPptRef,
  onJumpToProblem,
}: Props) {
  const [filterText, setFilterText] = useState('');

  const visibleCards = useMemo(() => {
    return cards.filter((c) => {
      if (selectedChapter !== 'all' && c.chapterId !== selectedChapter) return false;
      if (!filterText.trim()) return true;
      const q = filterText.trim().toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.syllabusTag.toLowerCase().includes(q) ||
        c.anchors.some(
          (a) =>
            a.fullText.toLowerCase().includes(q) ||
            a.marginNote.toLowerCase().includes(q)
        )
      );
    });
  }, [cards, selectedChapter, filterText]);

  const activeCard =
    visibleCards.find((c) => c.id === selectedCardId) ?? visibleCards[0] ?? null;

  const activeCardIdx = activeCard
    ? Math.max(0, visibleCards.findIndex((c) => c.id === activeCard.id))
    : 0;

  const activeChapterObj = activeCard
    ? chapters.find((ch) => ch.id === activeCard.chapterId)
    : chapters.find((ch) => ch.id === selectedChapter);

  const [mobileIndexOpen, setMobileIndexOpen] = useState(false);

  const problemMap = useMemo(() => {
    const m = new Map<string, Problem>();
    problems.forEach((p) => m.set(p.id, p));
    return m;
  }, [problems]);

  return (
    <div>
      {/* Chapter filter bar */}
      <div className="toolbar-row">
        <ScrollStrip role="group" ariaLabel="按章节筛选考纲精读卡片" className="toolbar-row__strip">
          <button
            type="button"
            className={selectedChapter === 'all' ? 'chip chip--active' : 'chip'}
            aria-pressed={selectedChapter === 'all'}
            onClick={() => onSelectChapter('all')}
          >
            全部 6 章 ({cards.length})
          </button>
          {chapters.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={selectedChapter === ch.id ? 'chip chip--active' : 'chip'}
              aria-pressed={selectedChapter === ch.id}
              onClick={() => onSelectChapter(ch.id)}
            >
              {ch.title.startsWith('第') ? ch.title : `第 ${ch.num} 章 ${ch.title}`}
            </button>
          ))}
        </ScrollStrip>
        <div className="toolbar-row__right">
          {activeChapterObj && (
            <span className="badge" style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeChapterObj.recommendedExercises}
            </span>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--sm mobile-index-toggle"
            aria-expanded={mobileIndexOpen}
            onClick={() => setMobileIndexOpen((o) => !o)}
          >
            <List size={14} aria-hidden="true" />
            {mobileIndexOpen ? '收起目录' : '目录'}
          </button>
        </div>
      </div>

      {/* Workbench two-column grid */}
      <div className="workbench-grid">
        <aside className={`index-rail ${mobileIndexOpen ? '' : 'index-rail--desktop'}`} aria-label="考纲精读目录">
          <div className="rail-search">
            <label htmlFor="kc-search" className="visually-hidden">
              筛选考纲知识点或关键词
            </label>
            <input
              id="kc-search"
              type="search"
              className="text-input"
              placeholder="搜考点、术语或教材原词…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>

          {visibleCards.length === 0 ? (
            <div className="state-panel">
              <p>当前筛选条件下没有匹配的考纲精读卡片。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setFilterText('');
                  onSelectChapter('all');
                }}
              >
                重置章节与关键词筛选
              </button>
            </div>
          ) : (
            <ul className="rail-list">
              {visibleCards.map((card) => {
                const doneCount = card.anchors.filter(
                  (_, idx) => userState.checkedIds[`${card.id}-a-${idx}`]
                ).length;
                const chObj = chapters.find((c) => c.id === card.chapterId);
                return (
                  <li key={card.id} className="rail-item">
                    <button
                      type="button"
                      className="rail-item__btn"
                      aria-current={activeCard?.id === card.id ? 'true' : undefined}
                      onClick={() => onSelectCard(card.id)}
                    >
                      <span className="rail-item__meta">
                        <span>{chObj?.title}</span>
                        <span className={doneCount === card.anchors.length ? 'rail-item__done num' : 'num'}>
                          已抄批注 {doneCount}/{card.anchors.length}
                        </span>
                      </span>
                      <span className="rail-item__title">{card.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="desk" aria-label="教材精读与旁批注区">
          {!activeCard ? (
            <div className="state-panel">
              <p>请从左侧列表选择一组考纲知识点开始对照教材写批注。</p>
            </div>
          ) : (
            <>
              <header className="detail-card-head">
                <div className="detail-card-head__row">
                  <div className="badge-row">
                    <span className="badge badge--accent">{activeCard.syllabusTag}</span>
                    <span className="badge num">含 {activeCard.anchors.length} 处逐字核对定位</span>
                  </div>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn--secondary btn--xs"
                      disabled={activeCardIdx <= 0}
                      onClick={() => {
                        if (activeCardIdx > 0) onSelectCard(visibleCards[activeCardIdx - 1].id);
                      }}
                    >
                      <ArrowLeft size={13} aria-hidden="true" />
                      <span>上一卡</span>
                    </button>
                    <span className="pager-count num">
                      {activeCardIdx + 1} / {visibleCards.length}
                    </span>
                    <button
                      type="button"
                      className="btn btn--secondary btn--xs"
                      disabled={activeCardIdx >= visibleCards.length - 1}
                      onClick={() => {
                        if (activeCardIdx < visibleCards.length - 1) {
                          onSelectCard(visibleCards[activeCardIdx + 1].id);
                        }
                      }}
                    >
                      <span>下一卡</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <h2 className="detail-card-head__title">{activeCard.title}</h2>
              </header>

              {/* Step 1: PPT Priority Block */}
              <div className="study-block">
                <div className="study-block__head">
                  <h3 className="study-block__title">一、PPT 优先考纲要点（以赖粤老师课件口径为准）</h3>
                  <div className="mock-q__anchors">
                    {parsePptRefChips(activeCard.pptPriority.source, activeCard.chapterId).map((chip) => (
                      <button
                        key={`${chip.docFile}-${chip.slideNum}`}
                        type="button"
                        className="btn btn--accent-outline btn--sm mock-anchor-btn"
                        onClick={() => onOpenPptRef(chip.docFile, chip.slideNum)}
                      >
                        <Presentation size={13} aria-hidden="true" />
                        <span>直达 PPT：{chip.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ppt-well">
                  <div className="ppt-well__source">课件核心提炼</div>
                  <ul className="ppt-list">
                    {activeCard.pptPriority.points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                  <div className="diff-callout">
                    <strong>PPT 与教材第 9 版对照提醒：</strong>
                    {activeCard.pptPriority.diffNote}
                  </div>
                </div>
              </div>

              {/* Step 2: Signature Split Textbook Passage & Side-Margin Annotation Ledger */}
              <div className="study-block">
                <div className="study-block__head">
                  <h3 className="study-block__title">二、带你找书本精确原句并写旁批注</h3>
                  <span className="tag">
                    左栏逐字核对原文并高光关键词，右栏手把手写批注
                  </span>
                </div>

                <div className="folio-ledger">
                  {activeCard.anchors.map((anc, idx) => {
                    const noteKey = `${activeCard.id}-a-${idx}`;
                    const isChecked = !!userState.checkedIds[noteKey];
                    const customNote = userState.customNotes[noteKey] ?? '';
                    const prevAnc = idx > 0 ? activeCard.anchors[idx - 1] : null;
                      const isSameAsPrev =
                        !!prevAnc &&
                        prevAnc.page === anc.page &&
                        prevAnc.section === anc.section;
                      return (
                        <article key={noteKey} className="folio-row">
                          <div className="folio-passage">
                            <div className="role-quote">
                              <p className="folio-text">
                                <HighlightedText
                                  text={anc.fullText}
                                  highlight={anc.highlight}
                                />
                              </p>
                              <LocatorBar
                                locator={anc}
                                compactParaOnly={isSameAsPrev}
                                onOpenContext={(id) => onOpenContext(id, anc.highlight)}
                              />
                            </div>
                          </div>

                          <aside className="folio-margin" aria-label="教材旁批注">
                            <div className="margin-head">
                              <span className="margin-label">
                                <span className="margin-badge-char" aria-hidden="true">批</span>
                                <span>建议写在该段书旁</span>
                              </span>
                              <label className="check-toggle">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => onToggleChecked(noteKey)}
                                />
                                <span>{isChecked ? '已抄到书上' : '标记已抄'}</span>
                              </label>
                            </div>
                            <p className="margin-note-body">{anc.marginNote}</p>
                            <label htmlFor={`note-${noteKey}`} className="visually-hidden">
                              补充我的个人旁批注
                            </label>
                            <textarea
                              id={`note-${noteKey}`}
                              className="personal-note-input"
                              placeholder="补充我自己的易错提醒或页码记号…"
                              value={customNote}
                              onChange={(e) => onUpdateCustomNote(noteKey, e.target.value)}
                            />
                            <div className="autosave-hint">输入即自动保存到本机</div>
                          </aside>
                        </article>
                      );
                  })}
                </div>
              </div>

              {/* Step 3: Linked Real Exam & PPT Practice Problems */}
              {activeCard.linkedProblems.length > 0 && (
                <div className="study-block">
                  <div className="study-block__head">
                    <h3 className="study-block__title">三、立刻结合真题与随堂例题深化理解</h3>
                  </div>
                  <div className="source-row">
                    {activeCard.linkedProblems.map((pid) => {
                      const p = problemMap.get(pid);
                      if (!p) return null;
                      const solved = !!userState.solvedProblems[p.id];
                      return (
                        <button
                          key={pid}
                          type="button"
                          className="btn btn--quiet"
                          onClick={() => onJumpToProblem(p.id)}
                        >
                          {solved && <Check size={14} aria-hidden="true" />}
                          <span>
                            {p.typeLabel}：{p.title}
                          </span>
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
