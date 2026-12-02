import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff, StepForward } from 'lucide-react';
import type { Chapter, Problem, UserAnnotationState } from '../types';
import { CwndChart, ManchesterDiagram, TopologyDiagram } from './InteractiveDiagrams';
import { LocatorBar, VerbatimCitationBlock } from './VerbatimLocatorBar';

interface Props {
  chapters: Chapter[];
  problems: Problem[];
  selectedChapter: string;
  selectedProblemId: string;
  studyMode: 'guided' | 'blind';
  userState: UserAnnotationState;
  onSelectChapter: (chId: string) => void;
  onSelectProblem: (pid: string) => void;
  onChangeStudyMode: (mode: 'guided' | 'blind') => void;
  onToggleChecked: (key: string) => void;
  onToggleSolved: (pid: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
}

type SourceCategory = 'all' | 'exam_a' | 'ppt_mcq' | 'tb_calc';

async function copyText(str: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(str);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = str;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  }
}

export function ProblemWalkthrough({
  chapters,
  problems,
  selectedChapter,
  selectedProblemId,
  studyMode,
  userState,
  onSelectChapter,
  onSelectProblem,
  onChangeStudyMode,
  onToggleChecked,
  onToggleSolved,
  onOpenContext,
}: Props) {
  const [sourceCat, setSourceCat] = useState<SourceCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [revealedCount, setRevealedCount] = useState<number>(99);
  const [showAnswerInBlind, setShowAnswerInBlind] = useState(false);
  const [selectedMcqGuess, setSelectedMcqGuess] = useState<string | null>(null);
  const [copiedWhich, setCopiedWhich] = useState<string | null>(null);

  const visibleProblems = useMemo(() => {
    return problems.filter((p) => {
      if (selectedChapter !== 'all' && p.chapterId !== selectedChapter) return false;
      if (sourceCat === 'exam_a' && !p.id.startsWith('exam-a-')) return false;
      if (sourceCat === 'ppt_mcq' && p.type !== 'mcq') return false;
      if (sourceCat === 'tb_calc' && !p.id.startsWith('tb-calc-')) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.trim().toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.stem.toLowerCase().includes(q) ||
        p.sourceBadge.toLowerCase().includes(q)
      );
    });
  }, [problems, selectedChapter, sourceCat, searchTerm]);

  const activeProblem =
    visibleProblems.find((p) => p.id === selectedProblemId) ?? visibleProblems[0] ?? null;

  const totalUnits = activeProblem
    ? activeProblem.type === 'mcq'
      ? activeProblem.options?.length ?? 0
      : activeProblem.steps.length
    : 0;

  // Reset reveal progression when switching problem or mode
  useEffect(() => {
    setSelectedMcqGuess(null);
    setCopiedWhich(null);
    if (studyMode === 'blind') {
      setRevealedCount(0);
      setShowAnswerInBlind(false);
    } else {
      setRevealedCount(99);
      setShowAnswerInBlind(true);
    }
  }, [activeProblem?.id, studyMode]);

  const handleCopyBlock = async (id: string, text: string) => {
    await copyText(text);
    setCopiedWhich(id);
    window.setTimeout(() => setCopiedWhich(null), 1800);
  };

  const renderDiagram = (prob: Problem) => {
    if (prob.diagramType === 'manchester') return <ManchesterDiagram />;
    if (prob.diagramType === 'topology') return <TopologyDiagram />;
    if (prob.diagramType === 'cwnd') return <CwndChart />;
    return null;
  };

  const renderTriggersSection = (prob: Problem, isAtBottom: boolean) => (
    <div className="study-block">
      <div className="study-block__head">
        <h3 className="study-block__title">
          {isAtBottom
            ? '读题触发回顾（题干哪一句 → 触发书本哪一节哪一段 → 为什么）'
            : '一、读题触发器（读到题干哪一句，就该想到书本哪一节哪一段及原因）'}
        </h3>
      </div>
      <div className="trigger-list">
        {prob.triggers.map((trig, i) => (
          <div key={i} className="trigger-item">
            <div>
              <div className="recap-cell__label">读到题干这一句</div>
              <div className="trigger-clause">「{trig.stemClause}」</div>
            </div>
            <div className="trigger-detail">
              <div className="trigger-kp">立刻想到：{trig.knowledgePoint}</div>
              <div>
                <strong>为什么会想到：</strong>
                {trig.why}
              </div>
              <LocatorBar
                locator={trig.locator}
                onOpenContext={(id) => onOpenContext(id)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      {/* Filter & Teaching Mode Bar */}
      <div className="filter-bar">
        <div className="chapter-tabs" role="group" aria-label="按题目来源筛选">
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'all'}
            onClick={() => setSourceCat('all')}
          >
            全部 24 题
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'exam_a'}
            onClick={() => setSourceCat('exam_a')}
          >
            广工 A 卷真题（10）
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'ppt_mcq'}
            onClick={() => setSourceCat('ppt_mcq')}
          >
            PPT 选择题逐项核对（6）
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'tb_calc'}
            onClick={() => setSourceCat('tb_calc')}
          >
            大纲与教材必做题（8）
          </button>
        </div>

        <div className="seg-group" role="group" aria-label="讲解节奏模式">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={studyMode === 'guided'}
            onClick={() => onChangeStudyMode('guided')}
          >
            老师带做（先看读题触发）
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={studyMode === 'blind'}
            onClick={() => onChangeStudyMode('blind')}
          >
            自测步进（触发与考点放最后）
          </button>
        </div>
      </div>

      {/* Chapter quick chips */}
      <div className="filter-bar" style={{ paddingTop: 0, marginTop: 'calc(-1 * var(--space-xs))' }}>
        <div className="chapter-tabs" role="group" aria-label="按章节筛选题目">
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={selectedChapter === 'all'}
            onClick={() => onSelectChapter('all')}
          >
            所有章节
          </button>
          {chapters.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className="chapter-chip"
              aria-pressed={selectedChapter === ch.id}
              onClick={() => onSelectChapter(ch.id)}
            >
              第 {ch.num} 章
            </button>
          ))}
        </div>
      </div>

      {/* Two-column Workbench */}
      <div className="workbench-grid">
        <aside className="index-rail" aria-label="精讲题目列表">
          <div className="rail-search">
            <label htmlFor="prob-search" className="visually-hidden">
              搜索题目关键词
            </label>
            <input
              id="prob-search"
              type="search"
              className="text-input"
              placeholder="搜题干、知识点或题号…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {visibleProblems.length === 0 ? (
            <div className="state-panel">
              <p>没有符合当前条件的题目。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setSourceCat('all');
                  setSearchTerm('');
                  onSelectChapter('all');
                }}
              >
                恢复全部 24 题
              </button>
            </div>
          ) : (
            <ul className="rail-list">
              {visibleProblems.map((prob, idx) => {
                const isSolved = !!userState.solvedProblems[prob.id];
                return (
                  <li key={prob.id} className="rail-item">
                    <button
                      type="button"
                      className="rail-item__btn"
                      aria-current={activeProblem?.id === prob.id ? 'true' : undefined}
                      onClick={() => onSelectProblem(prob.id)}
                    >
                      <span className="rail-item__meta">
                        <span className="num">
                          #{String(idx + 1).padStart(2, '0')} {prob.typeLabel}
                        </span>
                        {isSolved && <span className="rail-item__done">已掌握</span>}
                      </span>
                      <span className="rail-item__title">{prob.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="desk" aria-label="分步精讲与答题区">
          {!activeProblem ? (
            <div className="state-panel">
              <p>请从左侧列表选择一道题目开始分步精讲。</p>
            </div>
          ) : (
            <>
              <header className="desk-header">
                <div className="desk-header__top">
                  <div className="source-row">
                    <span className="tag tag--accent">{activeProblem.sourceBadge}</span>
                    <span className="tag">PPT 对应：{activeProblem.pptRef}</span>
                  </div>
                  <button
                    type="button"
                    className={
                      userState.solvedProblems[activeProblem.id]
                        ? 'btn btn--accent-outline btn--sm'
                        : 'btn btn--quiet btn--sm'
                    }
                    onClick={() => onToggleSolved(activeProblem.id)}
                  >
                    <Check size={14} aria-hidden="true" />
                    <span>
                      {userState.solvedProblems[activeProblem.id]
                        ? '已标记掌握本题'
                        : '标记本题已掌握'}
                    </span>
                  </button>
                </div>
                <h2 className="desk-title">{activeProblem.title}</h2>
              </header>

              {/* Problem Stem */}
              <div className="study-block" style={{ paddingTop: 0 }}>
                <div className="stem-well">{activeProblem.stem}</div>
                {renderDiagram(activeProblem)}

                {/* Quick self-check for MCQs */}
                {activeProblem.type === 'mcq' && activeProblem.options && (
                  <div style={{ marginTop: 'var(--space-md)' }}>
                    <div className="source-row">
                      <span className="margin-label">先试选一项检验直觉：</span>
                      {activeProblem.options.map((opt) => {
                        const picked = selectedMcqGuess === opt.label;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            className={picked ? 'btn btn--primary btn--sm' : 'btn btn--quiet btn--sm'}
                            onClick={() => setSelectedMcqGuess(opt.label)}
                          >
                            选 {opt.label}
                          </button>
                        );
                      })}
                      {selectedMcqGuess && (
                        <span
                          className={
                            selectedMcqGuess === activeProblem.correctOption
                              ? 'tag tag--success'
                              : 'tag tag--error'
                          }
                        >
                          {selectedMcqGuess === activeProblem.correctOption
                            ? `答对了！正确答案是 ${activeProblem.correctOption}，下面逐项核对书本依据。`
                            : `你选了 ${selectedMcqGuess}，正确答案是 ${activeProblem.correctOption}，看下面逐选项教材依据找原因。`}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Guided mode shows triggers UP FRONT per user's instruction "先告诉我，读到题干哪一句..." */}
              {studyMode === 'guided' && renderTriggersSection(activeProblem, false)}

              {/* Step-by-Step Walkthrough (MCQ option-by-option OR Non-MCQ scoring points) */}
              <div className="study-block">
                <div className="study-block__head">
                  <h3 className="study-block__title">
                    {activeProblem.type === 'mcq'
                      ? '二、逐选项查教材 Word 正文核对与分步推导（A / B / C / D 全覆）'
                      : '二、老师一步步带做（先粗体逐字引书，再清晰标注推导起点）'}
                  </h3>
                  <div className="source-row">
                    {revealedCount < totalUnits && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => setRevealedCount((c) => Math.min(totalUnits, c + 1))}
                      >
                        <StepForward size={14} aria-hidden="true" />
                        <span>
                          下一步（已展开 {revealedCount}/{totalUnits}）
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() =>
                        setRevealedCount((c) => (c >= totalUnits ? 1 : totalUnits))
                      }
                    >
                      {revealedCount >= totalUnits ? (
                        <>
                          <EyeOff size={14} aria-hidden="true" />
                          <span>收起为一步步看</span>
                        </>
                      ) : (
                        <>
                          <Eye size={14} aria-hidden="true" />
                          <span>展开全部步骤</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {revealedCount === 0 ? (
                  <div className="state-panel">
                    <p>
                      自测模式已就绪：先在草稿纸上独立审题作答，再点击上方「下一步」逐项对照教材原文与推导过程。
                    </p>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => setRevealedCount(1)}
                    >
                      开始第 1 步精讲
                    </button>
                  </div>
                ) : activeProblem.type === 'mcq' && activeProblem.options ? (
                  <div>
                    {activeProblem.options.slice(0, revealedCount).map((opt) => (
                      <article key={opt.label} className="step-item">
                        <div className="step-head">
                          <span className="step-title">
                            选项 {opt.label}：{opt.optionText}
                          </span>
                          <div className="source-row">
                            <span
                              className={
                                opt.isCorrect ? 'tag tag--success' : 'tag tag--error'
                              }
                            >
                              {opt.isCorrect ? '正确选项' : '错误干扰项'}
                            </span>
                            {opt.kind === 'derivation' && (
                              <span className="tag tag--derive">含定义推导步骤</span>
                            )}
                            {opt.kind === 'ppt_priority' && (
                              <span className="tag tag--accent">PPT 优先补充</span>
                            )}
                          </div>
                        </div>

                        {/* Verbatim textbook citations FIRST, bold on own line */}
                        {opt.citations.map((c, ci) => (
                          <VerbatimCitationBlock
                            key={ci}
                            citation={c}
                            onOpenContext={onOpenContext}
                          />
                        ))}

                        {opt.kind === 'derivation' && opt.derivedFromDefinition && (
                          <div className="derive-banner">
                            <strong>【从此步开始是推导】</strong> 推导依据定义：
                            {opt.derivedFromDefinition}
                          </div>
                        )}

                        <p className="walkthrough-prose">{opt.teacherWalkthrough}</p>

                        <div className="step-margin-strip">
                          <strong>对应教材旁批注：</strong>
                          {opt.marginNote}
                        </div>

                        <div className="option-verdict">
                          <strong>本选项考试直接写法：</strong>
                          {opt.examReadyVerdict}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div>
                    {activeProblem.steps.slice(0, revealedCount).map((st, idx) => (
                      <article key={idx} className="step-item">
                        <div className="step-head">
                          <span className="step-title">{st.title}</span>
                          <span
                            className={
                              st.kind === 'derivation'
                                ? 'tag tag--derive'
                                : st.kind === 'ppt_priority'
                                ? 'tag tag--accent'
                                : 'tag'
                            }
                          >
                            {st.kind === 'derivation'
                              ? '从此步开始是推导'
                              : st.kind === 'ppt_priority'
                              ? 'PPT 优先要点'
                              : '教材原文直接依据'}
                          </span>
                        </div>

                        {/* Verbatim textbook citations FIRST, bold on own line */}
                        {st.citations.map((c, ci) => (
                          <VerbatimCitationBlock
                            key={ci}
                            citation={c}
                            onOpenContext={onOpenContext}
                          />
                        ))}

                        {st.kind === 'derivation' && st.derivedFromDefinition && (
                          <div className="derive-banner">
                            <strong>【从此步开始是推导】</strong> 推导依据定义：
                            {st.derivedFromDefinition}
                          </div>
                        )}

                        <p className="walkthrough-prose">{st.teacherWalkthrough}</p>

                        <div className="step-margin-strip">
                          <strong>写到教材对应处的旁批注：</strong>
                          {st.marginNote}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {/* Complete Margin Annotation Bundle ("所有批注集合在一起应当能够解出整道题目") */}
              {activeProblem.annotationBundle.length > 0 &&
                (studyMode === 'guided' || revealedCount >= totalUnits) && (
                  <div className="study-block">
                    <div className="study-block__head">
                      <h3 className="study-block__title">
                        三、本题全套教材旁批注合集（集齐这些批注即可独立解出整道题）
                      </h3>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() =>
                          handleCopyBlock(
                            'bundle',
                            activeProblem.annotationBundle
                              .map(
                                (b, i) =>
                                  `${i + 1}. [${b.locationLabel}] ${b.note}${
                                    b.searchPrefix ? `（Word搜索：${b.searchPrefix}）` : ''
                                  }`
                              )
                              .join('\n')
                          )
                        }
                      >
                        {copiedWhich === 'bundle' ? (
                          <Check size={14} aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                        <span>
                          {copiedWhich === 'bundle' ? '已复制全套批注' : '复制全套批注'}
                        </span>
                      </button>
                    </div>

                    <table className="bundle-table">
                      <thead>
                        <tr>
                          <th>已抄录</th>
                          <th>步骤归属与书本位置</th>
                          <th>抄在书旁的批注内容</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeProblem.annotationBundle.map((item) => {
                          const checked = !!userState.checkedIds[item.id];
                          return (
                            <tr key={item.id}>
                              <td>
                                <label className="check-toggle">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => onToggleChecked(item.id)}
                                  />
                                  <span>{checked ? '已抄' : '未抄'}</span>
                                </label>
                              </td>
                              <td>
                                <div>
                                  <strong>{item.sourceTag}</strong>
                                </div>
                                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                                  {item.locationLabel}
                                </div>
                                {item.corpusId && (
                                  <button
                                    type="button"
                                    className="btn btn--quiet btn--sm"
                                    style={{ marginTop: 'var(--space-2xs)' }}
                                    onClick={() => onOpenContext(item.corpusId!)}
                                  >
                                    定位书本该段
                                  </button>
                                )}
                              </td>
                              <td>{item.note}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

              {/* Exam-Ready Standard Answer */}
              <div className="study-block">
                <div className="study-block__head">
                  <h3 className="study-block__title">四、考试时可以直接照写的标准答案</h3>
                  <div className="source-row">
                    {studyMode === 'blind' && !showAnswerInBlind && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => setShowAnswerInBlind(true)}
                      >
                        揭晓考场标准答案与收尾复盘
                      </button>
                    )}
                    {(studyMode === 'guided' || showAnswerInBlind) && (
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() =>
                          handleCopyBlock('answer', activeProblem.examReadyAnswer)
                        }
                      >
                        {copiedWhich === 'answer' ? (
                          <Check size={14} aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                        <span>
                          {copiedWhich === 'answer' ? '已复制答案' : '复制标准答案'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {studyMode === 'blind' && !showAnswerInBlind ? (
                  <div className="state-panel">
                    <p>答案已折叠，点击上方「揭晓考场标准答案与收尾复盘」核对得分点。</p>
                  </div>
                ) : (
                  <div className="answer-sheet">{activeProblem.examReadyAnswer}</div>
                )}
              </div>

              {/* In blind mode, show triggers at bottom right before closing recap */}
              {studyMode === 'blind' && showAnswerInBlind && renderTriggersSection(activeProblem, true)}

              {/* Closing Recap placed AT THE VERY END ("放到最后") */}
              {(studyMode === 'guided' || showAnswerInBlind) && (
                <div className="study-block">
                  <div className="study-block__head">
                    <h3 className="study-block__title">五、收尾复盘（放到最后：考什么、看哪个条件、为什么想到）</h3>
                  </div>
                  <div className="recap-grid">
                    <div className="recap-cell">
                      <div className="recap-cell__label">一句话说这题在考什么</div>
                      <p className="recap-cell__text">
                        {activeProblem.closingRecap.oneSentenceCore}
                      </p>
                    </div>
                    <div className="recap-cell">
                      <div className="recap-cell__label">看到题目里的哪个条件</div>
                      <p className="recap-cell__text">
                        {activeProblem.closingRecap.keyConditions}
                      </p>
                    </div>
                    <div className="recap-cell">
                      <div className="recap-cell__label">为什么会想到这个知识点</div>
                      <p className="recap-cell__text">
                        {activeProblem.closingRecap.whyTriggered}
                      </p>
                    </div>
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
