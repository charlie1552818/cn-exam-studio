import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  History,
  List,
  Presentation,
  RotateCcw,
  StepForward,
  XCircle,
} from 'lucide-react';
import type {
  Chapter,
  CorpusRecord,
  CuratedCorpusHighlight,
  Problem,
  UserAnnotationState,
} from '../types';
import { CwndChart, ManchesterDiagram, TopologyDiagram } from './InteractiveDiagrams';
import {
  buildShuffledOptions,
  formatShuffleMappingSummary,
  mapOrigKeysToDisplay,
  remapOptionLettersInMarkdown,
  type ShuffledOption,
} from '../utils/optionShuffle';
import { LocatorBar, VerbatimCitationBlock } from './VerbatimLocatorBar';
import { parsePptRefChips } from '../utils/pptRefParser';
import { RichExamContent, RichInline } from './RichExamContent';
import { AnswerFolioCards, buildProblemFolioItems } from './AnswerFolioCards';
import { IpBinaryCheatSheet, shouldShowIpBinaryCheatSheet } from './IpBinaryCheatSheet';
import { MobileSheet } from './UiPrimitives';
import { TEACHER_STARRED_BY_PID, TEACHER_STARRED_ID_SET } from '../data/teacherStarred';

type SelfRating = 'mastered' | 'fuzzy' | 'missed';
const RATING_LABELS: Record<SelfRating, string> = {
  mastered: '已掌握',
  fuzzy: '有点模糊',
  missed: '不会（需重刷）',
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

interface Props {
  chapters: Chapter[];
  problems: Problem[];
  corpus?: CorpusRecord[] | null;
  curatedHighlightMap: Record<string, CuratedCorpusHighlight>;
  selectedChapter: string;
  selectedProblemId: string;
  initialSourceCat?: SourceCategory;
  initialSourceNonce?: number;
  studyMode: 'practice' | 'guided' | 'blind';
  userState: UserAnnotationState;
  onSelectChapter: (chId: string) => void;
  onSelectProblem: (pid: string) => void;
  onChangeStudyMode: (mode: 'practice' | 'guided' | 'blind') => void;
  onToggleChecked: (key: string) => void;
  onUpdateCustomNote: (key: string, note: string) => void;
  onToggleSolved: (pid: string) => void;
  onPracticeMcqPick: (pid: string, label: string, isCorrect: boolean) => void;
  onPracticeDraftChange: (pid: string, draft: string) => void;
  onPracticeRate: (pid: string, rating: SelfRating) => void;
  onPracticeReset: (pid: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onCopied?: (msg: string) => void;
}

type SourceCategory =
  | 'all'
  | 't14'
  | 'topic_bw'
  | 'topic_nyq'
  | 'topic_crc'
  | 'topic_rto'
  | 'exam_a'
  | 'ppt_mcq'
  | 'tb_calc';

const T14_PROBLEM_IDS = TEACHER_STARRED_ID_SET;
const TOPIC_BW_IDS = new Set(['tb-calc-t101', 'tb-calc-t103', 'tb-calc-t105', 'tb-calc-t107', 'tb-calc-t111', 'tb-calc-t113', 'exam-a-calc1']);
const TOPIC_NYQ_IDS = new Set(['tb-calc-t201', 'tb-calc-t202', 'tb-calc-shannon', 'tb-calc-t216', 'tb-calc-cdma']);
const TOPIC_CRC_IDS = new Set(['tb-calc-t301', 'tb-calc-t306', 'tb-calc-t307', 'tb-calc-t308', 'tb-calc-csmacd-all', 'exam-a-calc2']);
const TOPIC_RTO_IDS = new Set(['tb-calc-t512', 'tb-calc-t513', 'tb-calc-t514', 'tb-calc-t517', 'tb-calc-t532', 'tb-calc-t534', 'tb-calc-tcp-seq-all', 'exam-a-calc3']);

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
  corpus,
  curatedHighlightMap,
  selectedChapter,
  selectedProblemId,
  initialSourceCat,
  initialSourceNonce,
  studyMode,
  userState,
  onSelectChapter,
  onSelectProblem,
  onChangeStudyMode,
  onToggleChecked,
  onUpdateCustomNote,
  onToggleSolved,
  onPracticeMcqPick,
  onPracticeDraftChange,
  onPracticeRate,
  onPracticeReset,
  onOpenContext,
  onOpenPptRef,
  onCopied,
}: Props) {
  const [sourceCat, setSourceCat] = useState<SourceCategory>(initialSourceCat ?? 'all');

  useEffect(() => {
    if (initialSourceCat !== undefined) {
      setSourceCat(initialSourceCat);
    }
  }, [initialSourceCat, initialSourceNonce]);
  const [searchTerm, setSearchTerm] = useState('');
  const [revealedCount, setRevealedCount] = useState<number>(99);
  const [showAnswerInBlind, setShowAnswerInBlind] = useState(false);
  const [practiceSubmittedMap, setPracticeSubmittedMap] = useState<Record<string, boolean>>({});
  const [practiceShowFullMap, setPracticeShowFullMap] = useState<Record<string, boolean>>({});
  const [historyOpenMap, setHistoryOpenMap] = useState<Record<string, boolean>>({});
  const [selectedMcqGuess, setSelectedMcqGuess] = useState<string | null>(null);
  const [copiedWhich, setCopiedWhich] = useState<string | null>(null);
  const [mobileIndexOpen, setMobileIndexOpen] = useState(false);
  const [sessionSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000_000));
  const [retryNonceMap, setRetryNonceMap] = useState<Record<string, number>>({});

  const visibleProblems = useMemo(() => {
    const filtered = problems.filter((p) => {
      if (selectedChapter !== 'all' && p.chapterId !== selectedChapter) return false;
      if (sourceCat === 't14' && !T14_PROBLEM_IDS.has(p.id)) return false;
      if (sourceCat === 'topic_bw' && !TOPIC_BW_IDS.has(p.id)) return false;
      if (sourceCat === 'topic_nyq' && !TOPIC_NYQ_IDS.has(p.id)) return false;
      if (sourceCat === 'topic_crc' && !TOPIC_CRC_IDS.has(p.id)) return false;
      if (sourceCat === 'topic_rto' && !TOPIC_RTO_IDS.has(p.id)) return false;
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
    if (sourceCat === 't14') {
      return [...filtered].sort(
        (a, b) =>
          (TEACHER_STARRED_BY_PID[a.id]?.order ?? 999) -
          (TEACHER_STARRED_BY_PID[b.id]?.order ?? 999),
      );
    }
    return filtered;
  }, [problems, selectedChapter, sourceCat, searchTerm]);

  const activeIndex = useMemo(() => {
    const idx = visibleProblems.findIndex((p) => p.id === selectedProblemId);
    return idx >= 0 ? idx : 0;
  }, [visibleProblems, selectedProblemId]);

  const corpusMap = useMemo(() => {
    const m = new Map<string, CorpusRecord>();
    for (const r of corpus ?? []) m.set(r.id, r);
    return m;
  }, [corpus]);

  const activeProblem = visibleProblems[activeIndex] ?? null;
  const activeFolioItems = useMemo(
    () =>
      activeProblem
        ? buildProblemFolioItems(activeProblem, curatedHighlightMap, corpusMap)
        : [],
    [activeProblem, curatedHighlightMap, corpusMap],
  );
  const handleNextVisibleProblem = useMemo(
    () =>
      activeIndex < visibleProblems.length - 1
        ? () => {
            onSelectProblem(visibleProblems[activeIndex + 1].id);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        : undefined,
    [activeIndex, visibleProblems, onSelectProblem],
  );

  const totalUnits = activeProblem
    ? activeProblem.type === 'mcq'
      ? activeProblem.options?.length ?? 0
      : activeProblem.steps.length
    : 0;

  useEffect(() => {
    setSelectedMcqGuess(null);
    setCopiedWhich(null);
    if (studyMode === 'blind') {
      setRevealedCount(0);
      setShowAnswerInBlind(false);
    } else if (studyMode === 'guided') {
      setRevealedCount(99);
      setShowAnswerInBlind(true);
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

  const renderDirectLocateBar = (prob: Problem) => {
    const pptChips = parsePptRefChips(prob.pptRef, prob.chapterId);
    const tbLocators = prob.triggers.slice(0, 2).map((t) => t.locator);

    return (
      <div className="direct-locate-bar" aria-label="本题直达 PPT 与教材定位">
        <span className="direct-locate-bar__label">一键打开原件定位：</span>
        <div className="mock-q__anchors">
          {pptChips.map((chip) => (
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
          {tbLocators.map((loc, idx) => (
            <button
              key={`${loc.corpusId}-${idx}`}
              type="button"
              className="btn btn--quiet btn--sm mock-anchor-btn"
              onClick={() => onOpenContext(loc.corpusId)}
            >
              <BookOpen size={13} aria-hidden="true" />
              <span>
                直达教材：{loc.section || loc.chapter} {loc.page}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderProblemHistory = (prob: Problem) => {
    const attempts = userState.problemAttempts[prob.id] ?? [];
    const isOpen = Boolean(historyOpenMap[prob.id]);
    return (
      <div className="history-strip">
        <button
          type="button"
          className="history-strip__toggle"
          aria-expanded={isOpen}
          onClick={() => setHistoryOpenMap((prev) => ({ ...prev, [prob.id]: !isOpen }))}
        >
          <span className="history-strip__left">
            <History size={14} aria-hidden="true" />
            <span>
              本题历史刷题记录（共 <strong>{attempts.length}</strong> 次
              {attempts.length > 0 && !isOpen ? '，默认折叠防剧透' : ''}）
            </span>
          </span>
          <span className="history-strip__hint">{isOpen ? '收起历史' : '查看历次作答'}</span>
        </button>

        {isOpen && (
          <div className="history-strip__body">
            {attempts.length === 0 ? (
              <p className="history-empty">本题尚无历史刷题记录，提交作答或自评后将自动保存。</p>
            ) : (
              <ol className="history-list">
                {attempts.map((rec, idx) => (
                  <li key={`${rec.ts}-${idx}`} className="history-item">
                    <span className="history-item__seq">第 {attempts.length - idx} 次</span>
                    <span className="history-item__time">{formatTime(rec.ts)}</span>
                    {rec.selected && (
                      <span className={rec.isCorrect ? 'tag tag--ok' : 'tag tag--warn'}>
                        选 {rec.selected}（{rec.isCorrect ? '正确' : `错，正解 ${prob.correctOption}`}）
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
                    {rec.draft && <span className="history-item__note">我的作答：{rec.draft}</span>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderTriggersSection = (prob: Problem, isAtBottom: boolean) => (
    <div id="prob-sec-1" className="study-block">
      <div className="study-block__head">
        <div>
          <h3 className="study-block__title">
            {isAtBottom ? '读题触发回顾' : '一、读题触发器'}
          </h3>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', marginTop: '2px' }}>
            读到题干哪一句，就该想到书本哪一节哪一段及原因
          </p>
        </div>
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
                <RichInline text={trig.why} />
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

  const renderFullWalkthroughSections = (
    prob: Problem,
    shuffledOpts?: ShuffledOption<NonNullable<Problem['options']>[number]>[],
  ) => {
    const useShuffled = Boolean(shuffledOpts && shuffledOpts.some((s) => s.wasShuffled));
    const remapText = (txt: string) =>
      useShuffled && shuffledOpts ? remapOptionLettersInMarkdown(txt, shuffledOpts) : txt;
    const orderedMcqOptions =
      prob.type === 'mcq' && prob.options
        ? useShuffled && shuffledOpts
          ? shuffledOpts.map((s) => ({
              displayKey: s.displayKey,
              origKey: s.origKey,
              opt: s.item,
              wasShuffled: true,
            }))
          : prob.options.map((opt) => ({
              displayKey: opt.label,
              origKey: opt.label,
              opt,
              wasShuffled: false,
            }))
        : [];
    const displayedExamReadyAnswer = remapText(prob.examReadyAnswer);
    return (
    <>
      {studyMode === 'guided' && renderTriggersSection(prob, false)}

      <div id="prob-sec-2" className="study-block">
        <div className="study-block__head">
          <div>
            <h3 className="study-block__title">
              {prob.type === 'mcq' ? '二、逐选项核对与推导' : '二、老师一步步带做'}
            </h3>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', marginTop: '2px' }}>
              {prob.type === 'mcq'
                ? '逐选项查教材 Word 正文核对与分步推导（A / B / C / D 全覆）'
                : '先逐字引书，再清晰标注推导起点'}
            </p>
          </div>
          <div className="source-row">
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              第 {Math.min(revealedCount, totalUnits)} / {totalUnits} 步
            </span>
            {revealedCount > 1 && revealedCount < totalUnits && (
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setRevealedCount((c) => Math.max(1, c - 1))}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>上一步</span>
              </button>
            )}
            {revealedCount < totalUnits && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setRevealedCount((c) => Math.min(totalUnits, c + 1))}
              >
                <StepForward size={14} aria-hidden="true" />
                <span>下一步</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => setRevealedCount((c) => (c >= totalUnits ? 1 : totalUnits))}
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
              自测步进模式已就绪：先独立思考，再点击上方「下一步」逐项对照教材原文与推导过程。
            </p>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setRevealedCount(1)}
            >
              开始第 1 步精讲
            </button>
          </div>
        ) : prob.type === 'mcq' && prob.options ? (
          <div>
            {orderedMcqOptions.slice(0, revealedCount).map(({ displayKey, origKey, opt, wasShuffled }) => (
              <article key={`${displayKey}-${origKey}`} className="step-item">
                <div className="step-head">
                  <span className="step-title">
                    选项 {displayKey}：{opt.optionText}
                  </span>
                  <div className="source-row">
                    {wasShuffled && (
                      <span className="tag num">原卷 {origKey}</span>
                    )}
                    <span className={opt.isCorrect ? 'tag tag--success' : 'tag tag--error'}>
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
                    <RichInline text={remapText(opt.derivedFromDefinition)} />
                  </div>
                )}

                <div className="walkthrough-prose">
                  <RichExamContent markdown={remapText(opt.teacherWalkthrough)} />
                </div>

                <div className="step-margin-strip">
                  <strong>对应教材旁批注：</strong>
                  <RichInline text={remapText(opt.marginNote)} />
                </div>

                <div className="option-verdict">
                  <strong>本选项考试直接写法：</strong>
                  <RichInline text={remapText(opt.examReadyVerdict)} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div>
            {prob.steps.slice(0, revealedCount).map((st, idx) => (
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
                    <RichInline text={st.derivedFromDefinition} />
                  </div>
                )}

                <div className="walkthrough-prose">
                  <RichExamContent markdown={st.teacherWalkthrough} />
                </div>

                <div className="step-margin-strip">
                  <strong>写到教材对应处的旁批注：</strong>
                  <RichInline text={st.marginNote} />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {prob.annotationBundle.length > 0 &&
        (studyMode !== 'blind' || revealedCount >= totalUnits) && (
          <div id="prob-sec-3" className="study-block">
            <div className="study-block__head">
              <div>
                <h3 className="study-block__title">三、本题教材旁批注合集</h3>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', marginTop: '2px' }}>
                  集齐这些批注即可独立解出整道题
                </p>
              </div>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() =>
                  handleCopyBlock(
                    'bundle',
                    prob.annotationBundle
                      .map(
                        (b, i) =>
                          `${i + 1}. [${b.locationLabel}] ${b.note}${
                            b.searchPrefix ? `（Word搜索：${b.searchPrefix}）` : ''
                          }`,
                      )
                      .join('\n'),
                  )
                }
              >
                {copiedWhich === 'bundle' ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedWhich === 'bundle' ? '已复制全套批注' : '复制全套批注'}</span>
              </button>
            </div>

            {prob.chapterId === 'ch4' &&
              shouldShowIpBinaryCheatSheet(null, `${prob.title} ${prob.stem}`) && (
                <div style={{ marginBottom: 'var(--space-3)' }}>
                  <IpBinaryCheatSheet defaultOpen={true} compact={false} />
                </div>
              )}

            <div className="table-scroll">
            <table className="bundle-table">
              <thead>
                <tr>
                  <th>已抄录</th>
                  <th>步骤归属与书本位置</th>
                  <th>抄在书旁的批注内容</th>
                </tr>
              </thead>
              <tbody>
                {prob.annotationBundle.map((item) => {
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
                      <td>
                        <RichInline text={item.note} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}

      <div id="prob-sec-4" className="study-block">
        <div className="study-block__head">
          <h3 className="study-block__title">四、考场标准答案</h3>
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
            {(studyMode !== 'blind' || showAnswerInBlind) && (
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => handleCopyBlock('answer', displayedExamReadyAnswer)}
              >
                {copiedWhich === 'answer' ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedWhich === 'answer' ? '已复制答案' : '复制标准答案'}</span>
              </button>
            )}
          </div>
        </div>

        {studyMode === 'blind' && !showAnswerInBlind ? (
          <div className="state-panel">
            <p>答案已折叠，点击上方「揭晓考场标准答案与收尾复盘」核对得分点。</p>
          </div>
        ) : (
          <>
            <div className="answer-sheet role-answer">
              <RichExamContent markdown={displayedExamReadyAnswer} />
            </div>
            <AnswerFolioCards
              items={activeFolioItems}
              scopeId={`prob-guided-${prob.id}`}
              checkedIds={userState.checkedIds}
              customNotes={userState.customNotes}
              onToggleChecked={onToggleChecked}
              onUpdateCustomNote={onUpdateCustomNote}
              onOpenContext={onOpenContext}
              onCopied={onCopied}
              onNextQuestion={handleNextVisibleProblem}
            />
          </>
        )}
      </div>

      {studyMode !== 'guided' && (studyMode === 'practice' || showAnswerInBlind) &&
        renderTriggersSection(prob, true)}

      {(studyMode !== 'blind' || showAnswerInBlind) && (
        <div id="prob-sec-5" className="study-block">
          <div className="study-block__head">
            <div>
              <h3 className="study-block__title">五、收尾复盘</h3>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', marginTop: '2px' }}>
                考什么、看哪个条件、为什么想到
              </p>
            </div>
          </div>
          <div className="recap-grid">
            <div className="recap-cell">
              <div className="recap-cell__label">一句话说这题在考什么</div>
              <p className="recap-cell__text">
                <RichInline text={remapText(prob.closingRecap.oneSentenceCore)} />
              </p>
            </div>
            <div className="recap-cell">
              <div className="recap-cell__label">看到题目里的哪个条件</div>
              <p className="recap-cell__text">
                <RichInline text={remapText(prob.closingRecap.keyConditions)} />
              </p>
            </div>
            <div className="recap-cell">
              <div className="recap-cell__label">为什么会想到这个知识点</div>
              <p className="recap-cell__text">
                <RichInline text={remapText(prob.closingRecap.whyTriggered)} />
              </p>
            </div>
          </div>
        </div>
      )}
    </>
    );
  };

  const renderPracticeStage = (prob: Problem) => {
    const picked = userState.problemMcqPicks[prob.id] ?? '';
    const draft = userState.problemDrafts[prob.id] ?? '';
    const rating = userState.problemRatings[prob.id];
    const isMcq = prob.type === 'mcq' && Boolean(prob.options && prob.options.length > 0);
    const hasSubmitted = isMcq
      ? Boolean(picked)
      : Boolean(practiceSubmittedMap[prob.id] || rating);
    const showFullWalkthrough = Boolean(practiceShowFullMap[prob.id]);
    const isCorrect = isMcq && picked === prob.correctOption;
    const shuffledOptions =
      isMcq && prob.options
        ? buildShuffledOptions(
            prob.options,
            (o) => o.label,
            (o) => o.optionText,
            {
              enabled: true,
              sessionSeed,
              questionKey: prob.id,
              attemptNo: retryNonceMap[prob.id] ?? 0,
            },
          )
        : [];
    const isShuffledNow = shuffledOptions.some((s) => s.wasShuffled);
    const shuffleMapSummary = isShuffledNow
      ? formatShuffleMappingSummary(shuffledOptions)
      : '';
    const displayedPracticeAnswer = isShuffledNow
      ? remapOptionLettersInMarkdown(prob.examReadyAnswer, shuffledOptions)
      : prob.examReadyAnswer;
    const pickedDisplay =
      mapOrigKeysToDisplay(picked ? [picked] : [], shuffledOptions)[0] || picked;
    const correctDisplay =
      mapOrigKeysToDisplay(
        prob.correctOption ? [prob.correctOption] : [],
        shuffledOptions,
      )[0] || prob.correctOption;

    return (
      <div className="problem-practice-card">
        {isMcq && prob.options ? (
          <div className="option-list" role="group" aria-label="真题选择题自测选项">
            {shuffledOptions.map((sOpt) => {
              const opt = sOpt.item;
              const isSelected = picked === sOpt.origKey;
              let cls = 'option-card';
              if (hasSubmitted) {
                cls += ' option-card--locked';
                if (opt.isCorrect) cls += ' option-card--correct';
                else if (isSelected && !opt.isCorrect) cls += ' option-card--wrong';
              } else if (isSelected) {
                cls += ' option-card--selected';
              }
              return (
                <button
                  key={`${sOpt.displayKey}-${sOpt.origKey}`}
                  type="button"
                  className={cls}
                  aria-pressed={isSelected}
                  disabled={hasSubmitted}
                  onClick={() => {
                    if (hasSubmitted) return;
                    onPracticeMcqPick(prob.id, sOpt.origKey, opt.isCorrect);
                  }}
                >
                  <span className="option-card__bubble">{sOpt.displayKey}</span>
                  <span className="option-card__text">{opt.optionText}</span>
                  {hasSubmitted && opt.isCorrect && (
                    <span className="option-card__status option-card__status--ok">
                      <CheckCircle2 size={18} aria-hidden="true" />
                      <span>{isSelected ? '正确' : '正解'}</span>
                    </span>
                  )}
                  {hasSubmitted && isSelected && !opt.isCorrect && (
                    <span className="option-card__status option-card__status--err">
                      <XCircle size={18} aria-hidden="true" />
                      <span>误选</span>
                    </span>
                  )}
                </button>
              );
            })}

            {hasSubmitted && (
              <div className="option-lock-bar" role="status">
                <span className={isCorrect ? 'badge badge--success' : 'badge badge--error'}>
                  {isCorrect ? (
                    <>
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>
                        回答正确 · 已锁定（当前选项：{correctDisplay}
                        {isShuffledNow ? `，原卷 ${prob.correctOption}` : ''}，已自动计入历史记录）
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle size={14} aria-hidden="true" />
                      <span>
                        回答有误 · 已锁定（你选了 {pickedDisplay}，当前正解：{correctDisplay}
                        {isShuffledNow ? `，原卷 ${prob.correctOption}` : ''}，已计入历史记录）
                      </span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={() => {
                    onPracticeReset(prob.id);
                    setRetryNonceMap((prev) => ({
                      ...prev,
                      [prob.id]: (prev[prob.id] ?? 0) + 1,
                    }));
                    setPracticeShowFullMap((prev) => ({ ...prev, [prob.id]: false }));
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>再刷一遍（重新乱序）</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="subjective-box">
            <label className="subjective-box__label" htmlFor={`exam-draft-${prob.id}`}>
              真题手写自测区（先独立写出核心公式、推导过程或答题要点，再提交核对考场标准答案）
            </label>
            <textarea
              id={`exam-draft-${prob.id}`}
              className="subjective-textarea"
              placeholder="在此输入你的完整解答或关键得分点（自动保存在本机）…"
              value={draft}
              onChange={(e) => onPracticeDraftChange(prob.id, e.target.value)}
            />
            <div className="subjective-box__actions">
              {!hasSubmitted ? (
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() =>
                    setPracticeSubmittedMap((prev) => ({ ...prev, [prob.id]: true }))
                  }
                >
                  <Eye size={13} aria-hidden="true" />
                  提交作答并核对考场标准答案
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => {
                    onPracticeReset(prob.id);
                    setPracticeSubmittedMap((prev) => ({ ...prev, [prob.id]: false }));
                    setPracticeShowFullMap((prev) => ({ ...prev, [prob.id]: false }));
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  再刷一遍本题（保留历史）
                </button>
              )}
            </div>
          </div>
        )}

        {hasSubmitted && (
          <div className="mock-answer-panel">
            <div className="mock-answer-panel__head">
              <div className="badge-row">
                <span className="mock-answer-panel__title">考场标准答案核对</span>
                {isShuffledNow && shuffleMapSummary && (
                  <span
                    className="badge badge--xs num"
                    title={`本轮解析中的选项字母与逐项顺序已同步当前乱序：${shuffleMapSummary}`}
                  >
                    解析已同步乱序（{shuffleMapSummary}）
                  </span>
                )}
              </div>
              <div className="mock-pager">
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => handleCopyBlock('answer', displayedPracticeAnswer)}
                >
                  {copiedWhich === 'answer' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                  <span>{copiedWhich === 'answer' ? '已复制' : '复制答案'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--accent-outline btn--sm"
                  onClick={() =>
                    setPracticeShowFullMap((prev) => ({ ...prev, [prob.id]: !showFullWalkthrough }))
                  }
                >
                  {showFullWalkthrough ? '收起完整教材逐字精讲' : '展开完整教材逐字精讲与批注'}
                </button>
              </div>
            </div>

            <div className="answer-sheet">
              <RichExamContent markdown={displayedPracticeAnswer} />
            </div>

            <AnswerFolioCards
              items={activeFolioItems}
              scopeId={`prob-practice-${prob.id}`}
              checkedIds={userState.checkedIds}
              customNotes={userState.customNotes}
              onToggleChecked={onToggleChecked}
              onUpdateCustomNote={onUpdateCustomNote}
              onOpenContext={onOpenContext}
              onCopied={onCopied}
              onNextQuestion={handleNextVisibleProblem}
            />

            {!isMcq && (
              <div className="self-rate-row">
                <span className="self-rate-row__label">对照评分点自评（自动记入本题刷题历史）：</span>
                <div className="mock-pager">
                  {(['mastered', 'fuzzy', 'missed'] as SelfRating[]).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      className={
                        rating === rt
                          ? rt === 'mastered'
                            ? 'btn btn--primary btn--sm'
                            : 'btn btn--accent-outline btn--sm'
                          : 'btn btn--quiet btn--sm'
                      }
                      aria-pressed={rating === rt}
                      onClick={() => onPracticeRate(prob.id, rt)}
                    >
                      {RATING_LABELS[rt]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {renderProblemHistory(prob)}

        {hasSubmitted && showFullWalkthrough && renderFullWalkthroughSections(prob, shuffledOptions)}
      </div>
    );
  };

  return (
    <div>
      {/* Filter & Teaching Mode Bar */}
      <div className="filter-bar">
        <div className="chip-scroll-row" role="group" aria-label="按题目来源筛选" style={{ flex: '1 1 auto' }}>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'all'}
            onClick={() => setSourceCat('all')}
          >
            全部 {problems.length} 题
          </button>
          <button
            type="button"
            className={sourceCat === 't14' ? 'chapter-chip chip--gold chip--active' : 'chapter-chip chip--gold'}
            aria-pressed={sourceCat === 't14'}
            onClick={() => setSourceCat('t14')}
          >
            ★ 老师勾的重点习题 ({problems.filter((p) => T14_PROBLEM_IDS.has(p.id)).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'topic_bw'}
            onClick={() => setSourceCat('topic_bw')}
          >
            带宽与时延 ({problems.filter((p) => TOPIC_BW_IDS.has(p.id)).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'topic_nyq'}
            onClick={() => setSourceCat('topic_nyq')}
          >
            奈氏与香农 ({problems.filter((p) => TOPIC_NYQ_IDS.has(p.id)).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'topic_crc'}
            onClick={() => setSourceCat('topic_crc')}
          >
            CRC 校验 ({problems.filter((p) => TOPIC_CRC_IDS.has(p.id)).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'topic_rto'}
            onClick={() => setSourceCat('topic_rto')}
          >
            RTO 计时 ({problems.filter((p) => TOPIC_RTO_IDS.has(p.id)).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'exam_a'}
            onClick={() => setSourceCat('exam_a')}
          >
            广工 A 卷真题 ({problems.filter((p) => p.id.startsWith('exam-a-')).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'ppt_mcq'}
            onClick={() => setSourceCat('ppt_mcq')}
          >
            PPT 选择题 ({problems.filter((p) => p.id.startsWith('ppt-mcq-')).length})
          </button>
          <button
            type="button"
            className="chapter-chip"
            aria-pressed={sourceCat === 'tb_calc'}
            onClick={() => setSourceCat('tb_calc')}
          >
            大纲与教材必做 ({problems.filter((p) => p.id.startsWith('tb-')).length})
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
          <div className="seg-group" role="group" aria-label="真题学习与刷题模式">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={studyMode === 'practice'}
              onClick={() => onChangeStudyMode('practice')}
            >
              沉浸刷题
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={studyMode === 'guided'}
              onClick={() => onChangeStudyMode('guided')}
            >
              老师带做
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={studyMode === 'blind'}
              onClick={() => onChangeStudyMode('blind')}
            >
              自测步进
            </button>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm mobile-index-toggle"
            aria-expanded={mobileIndexOpen}
            onClick={() => setMobileIndexOpen((o) => !o)}
          >
            <List size={14} aria-hidden="true" />
            {mobileIndexOpen ? '收起' : '目录'}
          </button>
        </div>
      </div>

      {/* Chapter quick chips */}
      <div className="filter-bar" style={{ paddingTop: 0, marginTop: 'calc(-1 * var(--space-xs))' }}>
        <div className="chip-scroll-row" role="group" aria-label="按章节筛选题目">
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

      <MobileSheet
        open={mobileIndexOpen}
        title={`精讲题目目录（${visibleProblems.length} 题）`}
        variant="drawer"
        onClose={() => setMobileIndexOpen(false)}
      >
        <div className="rail-search">
          <label htmlFor="prob-search-mobile" className="visually-hidden">
            搜索题目关键词
          </label>
          <input
            id="prob-search-mobile"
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
          </div>
        ) : (
          <ul className="rail-list rail-list--drawer">
            {visibleProblems.map((prob, idx) => {
              const isSolved = !!userState.solvedProblems[prob.id];
              const histLen = (userState.problemAttempts[prob.id] ?? []).length;
              const starredMeta = TEACHER_STARRED_BY_PID[prob.id];
              return (
                <li key={prob.id} className="rail-item">
                  <button
                    type="button"
                    className="rail-item__btn"
                    aria-current={activeProblem?.id === prob.id ? 'true' : undefined}
                    onClick={() => {
                      onSelectProblem(prob.id);
                      setMobileIndexOpen(false);
                    }}
                  >
                    <span className="rail-item__meta">
                      <span className="num">
                        #{String(idx + 1).padStart(2, '0')}{' '}
                        {starredMeta
                          ? `★ 勾 ${starredMeta.code}${starredMeta.alias ? `/${starredMeta.alias}` : ''}`
                          : prob.typeLabel}
                      </span>
                      <span>
                        {histLen > 0 ? `刷${histLen}次 ` : ''}
                        {isSolved && <span className="rail-item__done">已掌握</span>}
                      </span>
                    </span>
                    <span className="rail-item__title">{prob.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </MobileSheet>

      {/* Two-column Workbench */}
      <div className="workbench-grid">
        <aside className="index-rail index-rail--desktop" aria-label="精讲题目列表">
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
                恢复全部 {problems.length} 题
              </button>
            </div>
          ) : (
            <ul className="rail-list">
              {visibleProblems.map((prob, idx) => {
                const isSolved = !!userState.solvedProblems[prob.id];
                const histLen = (userState.problemAttempts[prob.id] ?? []).length;
                const starredMeta = TEACHER_STARRED_BY_PID[prob.id];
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
                          #{String(idx + 1).padStart(2, '0')}{' '}
                          {starredMeta
                            ? `★ 勾 ${starredMeta.code}${starredMeta.alias ? `/${starredMeta.alias}` : ''}`
                            : prob.typeLabel}
                        </span>
                        <span>
                          {histLen > 0 ? `刷${histLen}次 ` : ''}
                          {isSolved && <span className="rail-item__done">已掌握</span>}
                        </span>
                      </span>
                      <span className="rail-item__title">{prob.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="desk" aria-label="真题刷题与分步精讲区">
          {!activeProblem ? (
            <div className="state-panel">
              <p>请从左侧列表选择一道题目开始刷题或精讲。</p>
            </div>
          ) : (
            <>
              <header className="desk-header">
                <div className="desk-header__top">
                  <div className="source-row">
                    <span className="tag tag--ink">
                      第 {activeIndex + 1} / {visibleProblems.length} 题
                    </span>
                    <span className="tag tag--accent">{activeProblem.sourceBadge}</span>
                    <span className="tag">PPT：{activeProblem.pptRef}</span>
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
                {renderDirectLocateBar(activeProblem)}
              </header>

              {/* Problem Stem */}
              <div className="study-block" style={{ paddingTop: 0 }}>
                <div className="role-card role-card--question">
                  <div className="role-card__meta">
                    <div className="badge-row">
                      <span className="badge badge--ink num">
                        原题 · 第 {activeIndex + 1} / {visibleProblems.length} 题
                      </span>
                      {studyMode === 'practice' && activeProblem.type === 'mcq' && (
                        <span className="badge">选项已自动乱序</span>
                      )}
                    </div>
                  </div>
                  <div className="stem-well" style={{ border: 0, padding: 0, background: 'transparent' }}>
                    <RichExamContent
                      markdown={
                        studyMode === 'practice' &&
                        activeProblem.type === 'mcq' &&
                        activeProblem.options &&
                        activeProblem.options.length > 0
                          ? activeProblem.stem
                              .split('\n')
                              .filter((line) => !/^\s*[A-D]\.\s/.test(line))
                              .join('\n')
                              .trim()
                          : activeProblem.stem
                      }
                    />
                  </div>
                </div>
                {renderDiagram(activeProblem)}

                {/* Quick self-check for MCQs in guided/blind mode */}
                {studyMode !== 'practice' && activeProblem.type === 'mcq' && activeProblem.options && (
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

              {studyMode === 'practice'
                ? renderPracticeStage(activeProblem)
                : renderFullWalkthroughSections(activeProblem)}

              {/* Bottom Prev / Next Exam Navigation */}
              <footer className="focus-nav-bar">
                <button
                  type="button"
                  className="btn btn--quiet"
                  disabled={activeIndex <= 0}
                  onClick={() => {
                    if (activeIndex > 0) {
                      onSelectProblem(visibleProblems[activeIndex - 1].id);
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  上一道真题
                </button>
                <span className="focus-nav-bar__hint">
                  当前第 {activeIndex + 1} / {visibleProblems.length} 题
                </span>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={activeIndex >= visibleProblems.length - 1}
                  onClick={() => {
                    if (activeIndex < visibleProblems.length - 1) {
                      onSelectProblem(visibleProblems[activeIndex + 1].id);
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                  }}
                >
                  下一道真题
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </footer>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
