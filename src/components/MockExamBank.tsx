import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Grid2x2,
  History,
  Layers,
  List,
  Play,
  Presentation,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Star,
  TrendingUp,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  buildCompactExamBank,
  type BankEdition,
  type CompactChapterFilter,
  type CompactDeckId,
  type CompactKindFilter,
} from '../utils/compactExamBank';
import {
  buildShuffledOptions,
  formatShuffleMappingSummary,
  mapOrigKeysToDisplay,
  remapOptionLettersInMarkdown,
} from '../utils/optionShuffle';
import {
  composeStandardExam,
  createEmptyComposeHistory,
  EXAM_CALC_COUNT,
  EXAM_CALC_SCORE,
  EXAM_MCQ_COUNT,
  EXAM_MCQ_SCORE,
  EXAM_TOTAL_SCORE,
  exportComposedExamMarkdown,
  loadComposeHistoryMap,
  recordComposedPaperInHistory,
  saveComposeHistoryMap,
  type ComposePreset,
  type ComposeRotationHistory,
} from '../utils/examComposer';
import {
  buildPureMcqTopicPool,
  MCQ_TOPIC_DEFS,
  type McqTopicId,
} from '../utils/mcqTopicClassifier';
import {
  appendWrongMcqReinforcement,
  hydrateReinforcementTail,
  isObjectiveReinforceable,
  KNOWLEDGE_TAXONOMY_CORE,
  loadStoredReinforcementMap,
  saveStoredReinforcementMap,
  serializeReinforcementTail,
  type McqClassificationProfile,
  type ReinforcedMockQuestion,
  type StoredDeckReinforcement,
} from '../utils/mcqReinforcementEngine';
import type {
  Chapter,
  ContextDrawerTarget,
  CorpusRecord,
  CuratedCorpusHighlight,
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
import { AnswerFolioCards, buildQuestionFolioItems } from './AnswerFolioCards';
import { CwndChart, ManchesterDiagram, TopologyDiagram } from './InteractiveDiagrams';
import { parsePptRefChips } from '../utils/pptRefParser';
import {
  EmptyState,
  MobileSheet,
  PaperCombobox,
  ScrollStrip,
  SkeletonCards,
  ToastNotice,
  ToggleSwitch,
  UsageTipPopover,
} from './UiPrimitives';

type PdfOpenTarget = Extract<ContextDrawerTarget, { kind: 'pdf' }>;
type WorkspaceMode = 'focus' | 'list';
type FocusDeck =
  | 'real'
  | 'starred'
  | 'compose'
  | 'mcqtopic'
  | 'kaodian'
  | 'kaoyan'
  | 'topic'
  | 'ppt'
  | 'extra'
  | 'paper'
  | 'highfreq'
  | 'wrong'
  | 'bookmark'
  | 'chapter';
type QuizRuleMode = 'instant' | 'exam';
type ListMode = 'real' | 'kaoyan' | 'ppt' | 'extra' | 'highfreq' | 'search' | 'papers';
type ExtraBankFilter = 'all' | 'bank1' | 'bank2' | 'bank5' | 'bank7';
type KaoyanDeckFilter = 'all' | 'kaoyan-408-mcq' | 'kaoyan-408-big' | 'kaoyan-sol-9ed';

function formatPptChipLabel(docFile: string, slideNum: number): string {
  const shortMap: Record<string, string> = {
    'ch1-9ed-kaodian.pptx': '第9版第1章PPT',
    'ch2-9ed-kaodian.pptx': '第9版第2章PPT',
    'ch3-9ed-kaodian.pptx': '第9版第3章PPT',
    'ch4-9ed-kaodian.pptx': '第9版第4章PPT',
    'ch5-9ed-kaodian.pptx': '第9版第5章PPT',
    '01--jiang.pptx': '考点讲义第1章',
    '02--jiang.pptx': '考点讲义第2章',
    'ch3-kaodian.pptx': '考点第3章PPT',
    'ch4-kaodian.pptx': '考点第4章PPT',
    '05--jiang.pptx': '考点讲义第5章',
    '复习.pptx': '考前总复习PPT',
    '复习2026 - 习题 (1).pptx': '2026复习习题PPT',
    '复习(2).pptx': '期末复习(2)',
  };
  const label = shortMap[docFile] ?? `PPT ${docFile}`;
  return `${label} P${slideNum}`;
}
type TopicDeckFilter =
  | 'all'
  | 'topic-tcp-seq'
  | 'topic-csmacd'
  | 'topic-bw'
  | 'topic-nyq'
  | 'topic-crc'
  | 'topic-hub-sw'
  | 'topic-ip-mac'
  | 'topic-ip-frag'
  | 'topic-route'
  | 'topic-rto'
  | 'topic-tcp-wnd'
  | 'topic-tcp-fsm'
  | 'topic-headers'
  | 'topic-t14';
type PptDeckFilter =
  | 'all'
  | 'ppt-gap'
  | 'ppt-01'
  | 'ppt-02'
  | 'ppt-03'
  | 'ppt-04'
  | 'ppt-05'
  | 'ppt-06'
  | 'ppt-review'
  | 'ppt-sup-16'
  | 'ppt-sup-79';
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
const BANK_EDITION_STORAGE_KEY = 'cn-exam-studio-bank-edition-v1';

function loadSavedBankEdition(): BankEdition {
  try {
    const saved = window.localStorage.getItem(BANK_EDITION_STORAGE_KEY);
    if (saved === 'compact' || saved === 'full') return saved;
  } catch {
    // Ignore storage error
  }
  return 'compact';
}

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

function getSubAccuracyPct(sub: MockPaperSubmission): number {
  if (typeof sub.accuracyPct === 'number') return sub.accuracyPct;
  return sub.objectiveTotal > 0
    ? Math.round((sub.objectiveCorrect / sub.objectiveTotal) * 100)
    : 0;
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
    const citMap = new Map<string, MockQuestionAnchor>();
    for (const trig of p.triggers) {
      if (trig.locator?.corpusId && !citMap.has(trig.locator.corpusId)) {
        citMap.set(trig.locator.corpusId, {
          corpusId: trig.locator.corpusId,
          sourceKind: trig.locator.sourceKind,
          chapter: trig.locator.chapter,
          section: trig.locator.section,
          page: trig.locator.page,
          searchPrefix: trig.locator.searchPrefix,
        });
      }
    }
    for (const step of p.steps) {
      for (const c of step.citations) {
        if (c.corpusId && !citMap.has(c.corpusId)) {
          citMap.set(c.corpusId, {
            corpusId: c.corpusId,
            sourceKind: c.sourceKind,
            chapter: c.chapter,
            section: c.section,
            page: c.page,
            searchPrefix: c.searchPrefix,
          });
        }
      }
    }
    // Collect ALL hand-verified annotationBundle anchors first (no 2-item truncation!)
    for (const ab of p.annotationBundle ?? []) {
      if (!ab.corpusId || seenCorpus.has(ab.corpusId)) continue;
      seenCorpus.add(ab.corpusId);
      const known = citMap.get(ab.corpusId);
      if (known) {
        anchors.push(known);
      } else {
        const parts = ab.locationLabel.split(' · ');
        anchors.push({
          corpusId: ab.corpusId,
          sourceKind: ab.corpusId.startsWith('06-') ? 'ch6_ppt' : 'word_textbook',
          chapter: parts[0] || p.chapterId,
          section: parts[1] || ab.sourceTag,
          page: (parts[2] || '').split('（')[0].trim(),
          searchPrefix: ab.searchPrefix || '',
        });
      }
    }
    if (anchors.length === 0) {
      for (const anc of citMap.values()) {
        if (!seenCorpus.has(anc.corpusId)) {
          seenCorpus.add(anc.corpusId);
          anchors.push(anc);
        }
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
    const cleanClause = rawKw
      .replace(/[（(].*?[）)]/g, '')
      .split(/[：:、，,；;+→]/)[0]
      .trim();
    const searchKeyword =
      cleanClause && cleanClause.length <= 20
        ? cleanClause
        : p.title.replace(/[（(].*?[）)]/g, '').split(/[：:、，,；;+→]/)[0].trim();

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
      title: 'PPT 随堂选择与教材指定必做专卷',
      questionCount: mustDoIds.length,
      totalScore: 100,
      typeSummary: `单选 ${realQuestions.filter((q) => q.paperId === -2 && q.type === '单选题').length} + 计算/综合 ${realQuestions.filter((q) => q.paperId === -2 && q.type !== '单选题').length}`,
      diagramCount: 1,
      questionIds: mustDoIds,
    },
  ];

  return { realQuestions, realPapers };
}

function formatPaperShortLabel(q: MockQuestion): string {
  if (q.paperId === -500) {
    return q.num <= EXAM_MCQ_COUNT
      ? `标准卷 · 选择第${q.num}题`
      : `标准卷 · 计算第${q.num - EXAM_MCQ_COUNT}题`;
  }
  if (q.paperId === -1) return `真题 A卷 第${q.num}题`;
  if (q.paperId === -2) return `PPT/大纲必做 第${q.num}题`;
  if (q.paperId === -11) return `题库1 第${q.num}题`;
  if (q.paperId === -12) return `题库2 第${q.num}题`;
  if (q.paperId === -15) return `题库5 第${q.num}题`;
  if (q.paperId === -17) return `题库7 第${q.num}题`;
  if (q.paperId === -21) return `01.pptx 第${q.num}题`;
  if (q.paperId === -22) return `02.pptx 第${q.num}题`;
  if (q.paperId === -23) return `03.pptx 第${q.num}题`;
  if (q.paperId === -24) return `04.pptx 第${q.num}题`;
  if (q.paperId === -25) return `05.pptx 第${q.num}题`;
  if (q.paperId === -26) return `06.pptx 第${q.num}题`;
  if (q.paperId === -27) return `复习(2)PPT 第${q.num}题`;
  if (q.paperId === -28) return `补充PPT(1-6章) 第${q.num}题`;
  if (q.paperId === -29) return `补充PPT(7-9章) 第${q.num}题`;
  if (q.paperId === -30) return `教材/PPT补盲 第${q.num}题`;
  if (q.paperId === -31) return `带宽时延专题 第${q.num}题`;
  if (q.paperId === -32) return `奈氏香农曼码专题 第${q.num}题`;
  if (q.paperId === -33) return `CRC专题 第${q.num}题`;
  if (q.paperId === -34) return `TCP停等/RTO专题 第${q.num}题`;
  if (q.paperId === -35) return `老师勾重点 第${q.num}题`;
  if (q.paperId === -36) return `集线器/交换机专题 第${q.num}题`;
  if (q.paperId === -37) return `IP与MAC交互专题 第${q.num}题`;
  if (q.paperId === -38) return `TTL分片子网专题 第${q.num}题`;
  if (q.paperId === -39) return `路由聚合与RIP专题 第${q.num}题`;
  if (q.paperId === -41) return `408真题单选 第${q.num}题`;
  if (q.paperId === -42) return `408综合大题 第${q.num}题`;
  if (q.paperId === -43) return `第9版习题解答 第${q.num}题`;
  if (q.paperId === -44) return `TCP序号窗口拥塞 第${q.num}题`;
  if (q.paperId === -45) return `TCP握手挥手状态机 第${q.num}题`;
  if (q.paperId === -46) return `各层协议首部专题 第${q.num}题`;
  if (q.paperId === -47) return `TCP序号确认号专题 第${q.num}题`;
  if (q.paperId === -48) return `考点14份资料抽题 第${q.num}题`;
  if (q.paperId === -49) return `CSMA/CD冲突检测 第${q.num}题`;
  return `试卷${String(q.paperId).padStart(2, '0')} 第${q.num}题`;
}

function AccuracyTrendChart({
  submissions,
  onStartFirstRound,
}: {
  submissions: MockPaperSubmission[];
  onStartFirstRound: () => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const ordered = [...submissions].reverse().slice(-15);

  if (ordered.length === 0) {
    return (
      <EmptyState
        icon={<TrendingUp size={22} />}
        title="还没有交卷结算记录"
        description="完成任意一轮刷题并在右侧答题卡点击「结算并记入历次正确率」，即可在这里追踪每次提升曲线。"
        action={
          <button type="button" className="btn btn--primary btn--sm" onClick={onStartFirstRound}>
            <Play size={14} aria-hidden="true" />
            <span>开始第一轮刷题</span>
          </button>
        }
      />
    );
  }

  const W = 720;
  const H = 204;
  const padL = 44;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xOf = (idx: number) =>
    ordered.length === 1 ? padL + innerW / 2 : padL + (idx / (ordered.length - 1)) * innerW;
  const yOf = (pct: number) => padT + innerH * (1 - Math.max(0, Math.min(100, pct)) / 100);

  const pts = ordered.map((s, i) => {
    const pct = getSubAccuracyPct(s);
    return { x: xOf(i), y: yOf(pct), sub: s, pct, idx: i + 1 };
  });
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    pts.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';
  const hovered = hoverIdx !== null ? pts[hoverIdx] : null;

  return (
    <div className="accuracy-chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="accuracy-chart-svg" role="img" aria-label="历次刷题正确率走势图">
        <defs>
          <linearGradient id="cnAccAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 60, 85, 100].map((v) => {
          const y = yOf(v);
          const stroke =
            v === 85
              ? 'var(--color-success)'
              : v === 60
                ? 'var(--color-warning)'
                : 'var(--color-border)';
          return (
            <g key={v}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={stroke}
                strokeWidth={v === 60 || v === 85 ? 1.1 : 0.9}
                strokeDasharray={v === 60 || v === 85 ? '4 4' : undefined}
                opacity={v === 60 || v === 85 ? 0.65 : 0.9}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--color-text-3)"
                fontFamily="var(--font-mono)"
              >
                {v}%
              </text>
            </g>
          );
        })}

        <text x={W - padR} y={yOf(85) - 5} textAnchor="end" fontSize="10" fill="var(--color-success)">
          优秀线 85%
        </text>
        <text x={W - padR} y={yOf(60) - 5} textAnchor="end" fontSize="10" fill="var(--color-warning)">
          及格线 60%
        </text>

        {areaPath && <path d={areaPath} fill="url(#cnAccAreaGrad)" />}
        {pts.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {pts.map((p, i) => {
          const isHover = hoverIdx === i;
          return (
            <g
              key={p.sub.id}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={isHover ? 7 : 5}
                fill="var(--color-accent)"
                stroke="var(--color-surface)"
                strokeWidth="2.2"
              />
              <text
                x={p.x}
                y={Math.max(14, p.y - 11)}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--color-text)"
                fontFamily="var(--font-mono)"
              >
                {p.pct}%
              </text>
              <text x={p.x} y={H - 12} textAnchor="middle" fontSize="10" fill="var(--color-text-3)">
                第{p.idx}次
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="chart-tooltip num">
          <strong>{hovered.sub.paperTitle ?? `套卷 ${hovered.sub.paperId}`}</strong>
          <span>
            第 {hovered.sub.round} 轮 · {hovered.sub.objectiveCorrect}/{hovered.sub.objectiveTotal} 题正确（
            {hovered.pct}%） · {formatTime(hovered.sub.ts)}
          </span>
        </div>
      )}
    </div>
  );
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
  corpus?: CorpusRecord[] | null;
  curatedHighlightMap: Record<string, CuratedCorpusHighlight>;
  checkedIds: Record<string, boolean>;
  customNotes: Record<string, string>;
  onToggleChecked: (key: string) => void;
  onUpdateCustomNote: (key: string, note: string) => void;
  onCopied?: (msg: string) => void;
  initialChapterFilter?: string;
  initialPaperId?: number;
  initialQuestionId?: string;
  initialJumpNonce?: number;
  practiceState: MockPracticeState;
  onQuizFocusChange?: (focused: boolean) => void;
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
    paperTitle?: string,
  ) => MockPaperSubmission;
  onStartNewRound: (paperId: number, dedupeKeys: string[]) => void;
  onPurgePracticeKeys?: (dedupeKeys: string[]) => void;
  onUpdateSelfNote: (dedupeKey: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPpt: (pptId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onOpenPdf: (target: PdfOpenTarget) => void;
  onJumpToReaderSearch: (keyword: string) => void;
  onJumpToDeepProblem: (problemId: string) => void;
  onJumpToStarredProblems?: (problemId?: string) => void;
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
  corpus,
  curatedHighlightMap,
  checkedIds,
  customNotes,
  onToggleChecked,
  onUpdateCustomNote,
  onCopied,
  initialChapterFilter,
  initialPaperId,
  initialQuestionId,
  initialJumpNonce,
  practiceState,
  onQuizFocusChange,
  onToggleDone,
  onToggleBookmark,
  onRecordOptionSelect,
  onSubmitMultiOption,
  onRecordSubjective,
  onResetQuestionRound,
  onSubmitExamRound,
  onStartNewRound,
  onPurgePracticeKeys,
  onUpdateSelfNote,
  onOpenContext,
  onOpenPpt: _onOpenPpt,
  onOpenPptRef,
  onOpenPdf,
  onJumpToReaderSearch,
  onJumpToDeepProblem,
  onJumpToStarredProblems,
}: MockExamBankProps) {
  const hasInitialExternalJump =
    initialPaperId !== undefined || Boolean(initialChapterFilter && initialChapterFilter !== 'all');
  const [bankEdition, setBankEdition] = useState<BankEdition>(() =>
    hasInitialExternalJump ? 'full' : loadSavedBankEdition(),
  );
  const [compactDeck, setCompactDeck] = useState<CompactDeckId>('all');
  const [compactChapterFilter, setCompactChapterFilter] = useState<CompactChapterFilter>('all');
  const [compactKindFilter, setCompactKindFilter] = useState<CompactKindFilter>('all');
  const [compactReviewSub, setCompactReviewSub] = useState<'wrong' | 'bookmark'>('wrong');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('focus');
  const [focusDeck, setFocusDeck] = useState<FocusDeck>(
    initialPaperId === -500
      ? 'compose'
      : initialPaperId === -510 || initialPaperId === -511
        ? 'mcqtopic'
        : initialPaperId === -35
          ? 'starred'
          : initialPaperId === -48
            ? 'kaodian'
            : initialPaperId !== undefined
              ? 'paper'
              : initialChapterFilter && initialChapterFilter !== 'all'
                ? 'chapter'
                : 'real',
  );
  const [quizRuleMode, setQuizRuleMode] = useState<QuizRuleMode>('instant');
  const [composePreset, setComposePreset] = useState<ComposePreset>('balanced');
  const [composeSeed, setComposeSeed] = useState<number>(101);
  const [composeHistoryByEdition, setComposeHistoryByEdition] = useState<
    Record<string, ComposeRotationHistory>
  >(() => loadComposeHistoryMap());
  const [showComposeMcqTopics, setShowComposeMcqTopics] = useState<boolean>(false);
  const [composeCalcScores, setComposeCalcScores] = useState<Record<string, number>>({});
  const [mcqTopicFilter, setMcqTopicFilter] = useState<McqTopicId>(
    initialPaperId === -511 ? 'mcq-ppt9-starred' : 'all',
  );
  const [mcqIncludeMulti, setMcqIncludeMulti] = useState<boolean>(false);
  const [kaodianSubFilter, setKaodianSubFilter] = useState<'all' | 'mcq' | 'calc'>('all');
  const [starredChapterFilter, setStarredChapterFilter] = useState<'all' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5'>('all');
  const [starredSourceFilter, setStarredSourceFilter] = useState<'all' | 'ppt9-mcq' | 'ppt9-all' | 'textbook'>('all');
  const pendingTargetQidRef = useRef<string | null>(initialQuestionId ?? null);
  const [reinforcementByDeck, setReinforcementByDeck] = useState<Record<string, ReinforcedMockQuestion[]>>({});
  const reinforcementByDeckRef = useRef<Record<string, ReinforcedMockQuestion[]>>(reinforcementByDeck);
  reinforcementByDeckRef.current = reinforcementByDeck;
  const hydratedReinfKeysRef = useRef<Set<string>>(new Set());
  const [lastReinforcementNotice, setLastReinforcementNotice] = useState<{
    deckKey: string;
    categories: string[];
    addedRepeats: number;
    addedRelated: number;
    totalTail: number;
  } | null>(null);
  const reinfProfileCacheRef = useRef<Map<string, McqClassificationProfile>>(new Map());
  const reinfSeqRef = useRef<number>(0);
  const practiceStateRef = useRef<MockPracticeState>(practiceState);
  practiceStateRef.current = practiceState;
  const safeFocusIndexRef = useRef<number>(0);
  const lastViewedSlotRef = useRef<{ deckKey: string; dedupeKey: string; focusIndex: number } | null>(null);
  const [sessionRetainedKeysByDeck, setSessionRetainedKeysByDeck] = useState<
    Record<string, string[]>
  >({});
  const [selectedPaperId, setSelectedPaperId] = useState<number>(initialPaperId ?? -1);
  const [extraBankFilter, setExtraBankFilter] = useState<ExtraBankFilter>('all');
  const [kaoyanDeckFilter, setKaoyanDeckFilter] = useState<KaoyanDeckFilter>('all');
  const [pptDeckFilter, setPptDeckFilter] = useState<PptDeckFilter>('all');
  const [topicDeckFilter, setTopicDeckFilter] = useState<TopicDeckFilter>('all');
  const [chapterFilter, setChapterFilter] = useState<string>(
    initialChapterFilter && initialChapterFilter !== 'all' ? initialChapterFilter : 'ch1',
  );
  const [typeFilter, setTypeFilter] = useState<'all' | 'objective' | MockQuestionType>('all');
  const [focusIndex, setFocusIndex] = useState<number>(0);

  // Dashboard & drawer UI state
  const [showDashboard, setShowDashboard] = useState<boolean>(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Per-question UI ephemeral states
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [historyOpenMap, setHistoryOpenMap] = useState<Record<string, boolean>>({});
  const [examHandedInMap, setExamHandedInMap] = useState<Record<string, boolean>>({});
  const [lastSubmission, setLastSubmission] = useState<MockPaperSubmission | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  const quizAreaRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2200);
  }, []);

  // Notify shell when phone is in single-question quiz focus mode
  useEffect(() => {
    onQuizFocusChange?.(workspaceMode === 'focus');
    return () => onQuizFocusChange?.(false);
  }, [workspaceMode, onQuizFocusChange]);

  // Sync incoming jump-to-chapter or jump-to-extra-bank from KnowledgeFramework / ExamCramHub
  useEffect(() => {
    if (initialPaperId !== undefined) {
      setBankEdition('full');
      setWorkspaceMode('focus');
      const topicMap: Record<number, TopicDeckFilter> = {
        [-31]: 'topic-bw',
        [-32]: 'topic-nyq',
        [-33]: 'topic-crc',
        [-34]: 'topic-rto',
        [-35]: 'topic-t14',
        [-36]: 'topic-hub-sw',
        [-37]: 'topic-ip-mac',
        [-38]: 'topic-ip-frag',
        [-39]: 'topic-route',
        [-44]: 'topic-tcp-wnd',
        [-45]: 'topic-tcp-fsm',
        [-46]: 'topic-headers',
        [-47]: 'topic-tcp-seq',
        [-49]: 'topic-csmacd',
      };
      const kaoyanMap: Record<number, KaoyanDeckFilter> = {
        [-41]: 'kaoyan-408-mcq',
        [-42]: 'kaoyan-408-big',
        [-43]: 'kaoyan-sol-9ed',
      };
      if (initialPaperId === -500) {
        setFocusDeck('compose');
      } else if (initialPaperId === -511) {
        setFocusDeck('mcqtopic');
        setMcqTopicFilter('mcq-ppt9-starred');
      } else if (initialPaperId === -510) {
        setFocusDeck('mcqtopic');
        setMcqTopicFilter('all');
      } else if (initialPaperId === -35) {
        setFocusDeck('starred');
        setStarredChapterFilter('all');
        setStarredSourceFilter('all');
      } else if (initialPaperId === -48) {
        setFocusDeck('kaodian');
        setKaodianSubFilter('all');
      } else if (topicMap[initialPaperId]) {
        setFocusDeck('topic');
        setTopicDeckFilter(topicMap[initialPaperId]);
      } else if (kaoyanMap[initialPaperId]) {
        setFocusDeck('kaoyan');
        setKaoyanDeckFilter(kaoyanMap[initialPaperId]);
      } else {
        setFocusDeck('paper');
        setSelectedPaperId(initialPaperId);
      }
      setTypeFilter('all');
      if (initialQuestionId) {
        pendingTargetQidRef.current = initialQuestionId;
      } else {
        pendingTargetQidRef.current = null;
        setFocusIndex(0);
      }
    } else if (initialChapterFilter && initialChapterFilter !== 'all') {
      setBankEdition('full');
      setWorkspaceMode('focus');
      setFocusDeck('chapter');
      setChapterFilter(initialChapterFilter);
      pendingTargetQidRef.current = null;
      setFocusIndex(0);
    }
  }, [initialChapterFilter, initialPaperId, initialQuestionId, initialJumpNonce]);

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

  const problemById = useMemo(() => {
    const m = new Map<string, Problem>();
    for (const p of problems) m.set(p.id, p);
    return m;
  }, [problems]);

  const corpusMap = useMemo(() => {
    const m = new Map<string, CorpusRecord>();
    for (const r of corpus ?? []) m.set(r.id, r);
    return m;
  }, [corpus]);

  const { realQuestions, realPapers } = useMemo(() => buildRealExamBank(problems), [problems]);
  const allExtraDatasetQuestions = useMemo(() => extraDataset?.questions ?? [], [extraDataset]);
  const kaodianQuestions = useMemo(
    () => allExtraDatasetQuestions.filter((q) => q.sourceBankId === 'kaodian-2026'),
    [allExtraDatasetQuestions],
  );
  const starredQuestions = useMemo(
    () => allExtraDatasetQuestions.filter((q) => q.paperId === -35),
    [allExtraDatasetQuestions],
  );
  const kaoyanQuestions = useMemo(
    () => allExtraDatasetQuestions.filter((q) => q.sourceBankId?.startsWith('kaoyan-')),
    [allExtraDatasetQuestions],
  );
  const topicQuestions = useMemo(
    () => allExtraDatasetQuestions.filter((q) => q.sourceBankId?.startsWith('topic-')),
    [allExtraDatasetQuestions],
  );
  const pptQuestions = useMemo(
    () => allExtraDatasetQuestions.filter((q) => q.sourceBankId?.startsWith('ppt-')),
    [allExtraDatasetQuestions],
  );
  const extraQuestions = useMemo(
    () =>
      allExtraDatasetQuestions.filter(
        (q) =>
          !q.sourceBankId?.startsWith('ppt-') &&
          !q.sourceBankId?.startsWith('topic-') &&
          !q.sourceBankId?.startsWith('kaoyan-') &&
          q.sourceBankId !== 'kaodian-2026',
      ),
    [allExtraDatasetQuestions],
  );
  const extraPapers = useMemo(() => extraDataset?.papers ?? [], [extraDataset]);

  const allPapers = useMemo<MockPaper[]>(() => {
    return [...realPapers, ...extraPapers, ...(dataset?.papers ?? [])];
  }, [realPapers, extraPapers, dataset]);

  const allQuestions = useMemo<MockQuestion[]>(() => {
    return [...realQuestions, ...allExtraDatasetQuestions, ...(dataset?.questions ?? [])];
  }, [realQuestions, allExtraDatasetQuestions, dataset]);

  const compactBank = useMemo(
    () => buildCompactExamBank(realQuestions, allExtraDatasetQuestions, dataset?.questions ?? []),
    [realQuestions, allExtraDatasetQuestions, dataset],
  );

  const isCompactMode = bankEdition === 'compact';
  const isComposeDeck = isCompactMode ? compactDeck === 'compose' : focusDeck === 'compose';

  const handleSwitchBankEdition = useCallback((nextEdition: BankEdition) => {
    setBankEdition(nextEdition);
    try {
      window.localStorage.setItem(BANK_EDITION_STORAGE_KEY, nextEdition);
    } catch {
      // Ignore storage error
    }
    setWorkspaceMode('focus');
    setFocusIndex(0);
    setLastSubmission(null);
  }, []);

  const composeEditionKey = isCompactMode ? 'compact' : 'full';
  const activeComposeHistory = useMemo(
    () => composeHistoryByEdition[composeEditionKey] ?? createEmptyComposeHistory(),
    [composeHistoryByEdition, composeEditionKey],
  );

  const composedExam = useMemo(
    () =>
      composeStandardExam(
        isCompactMode ? compactBank.allQuestions : allQuestions,
        composePreset,
        composeSeed,
        practiceStateRef.current,
        activeComposeHistory,
      ),
    [
      isCompactMode,
      compactBank.allQuestions,
      allQuestions,
      composePreset,
      composeSeed,
      activeComposeHistory,
    ],
  );

  const pureMcqTopicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const def of MCQ_TOPIC_DEFS) {
      counts[def.id] = buildPureMcqTopicPool(allQuestions, def.id, mcqIncludeMulti).length;
    }
    return counts;
  }, [allQuestions, mcqIncludeMulti]);

  const pureMcqQuestions = useMemo(
    () => buildPureMcqTopicPool(allQuestions, mcqTopicFilter, mcqIncludeMulti),
    [allQuestions, mcqTopicFilter, mcqIncludeMulti],
  );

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

  const questionByDedupeKey = useMemo(() => {
    const m = new Map<string, MockQuestion>();
    for (const q of uniqueQuestions) {
      m.set(q.dedupeKey, q);
    }
    return m;
  }, [uniqueQuestions]);

  // Full unique objective pool (单选题/多选题/判断题) & full corpus pool across all chapters (Ch1–Ch6+) for dynamic reinforcement
  const allObjectivePool = useMemo(
    () => uniqueQuestions.filter((q) => isObjectiveReinforceable(q)),
    [uniqueQuestions],
  );

  const allReinforceablePool = useMemo(() => uniqueQuestions, [uniqueQuestions]);

  const activeObjectivePool = useMemo(
    () => (isCompactMode ? compactBank.mcqQuestions : allObjectivePool),
    [isCompactMode, compactBank.mcqQuestions, allObjectivePool],
  );

  const activeReinforceablePool = useMemo(
    () => (isCompactMode ? compactBank.allQuestions : allReinforceablePool),
    [isCompactMode, compactBank.allQuestions, allReinforceablePool],
  );

  const compactDoneCount = useMemo(
    () => compactBank.allQuestions.filter((q) => practiceState.doneKeys[q.dedupeKey]).length,
    [compactBank.allQuestions, practiceState.doneKeys],
  );

  const compactWrongQuestions = useMemo(
    () => compactBank.allQuestions.filter((q) => hasEverBeenWrong(q, practiceState)),
    [compactBank.allQuestions, practiceState],
  );

  const compactBookmarkedQuestions = useMemo(
    () => compactBank.allQuestions.filter((q) => practiceState.bookmarkedKeys[q.dedupeKey]),
    [compactBank.allQuestions, practiceState.bookmarkedKeys],
  );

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

  const dashboardMetrics = useMemo(() => {
    const subs = practiceState.paperSubmissions;
    const totalRounds = subs.length;
    if (totalRounds === 0) {
      return { totalRounds: 0, latestAcc: null as number | null, avgAcc: null as number | null, bestAcc: null as number | null };
    }
    const pcts = subs.map((s) => getSubAccuracyPct(s));
    const latestAcc = pcts[0];
    const avgAcc = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    const bestAcc = Math.max(...pcts);
    return { totalRounds, latestAcc, avgAcc, bestAcc };
  }, [practiceState.paperSubmissions]);

  const weakSpotStats = useMemo(() => {
    const typeKeys: MockQuestionType[] = ['单选题', '多选题', '判断题', '填空题', '问答题'];
    const byType = typeKeys.map((tp) => {
      const list = uniqueQuestions.filter((q) => q.type === tp);
      let attempted = 0;
      let correct = 0;
      for (const q of list) {
        const hist = practiceState.attemptHistory[q.dedupeKey];
        if (!hist || hist.length === 0) continue;
        const latest = hist[0];
        if (latest.isCorrect !== undefined) {
          attempted += 1;
          if (latest.isCorrect) correct += 1;
        } else if (latest.selfRating) {
          attempted += 1;
          if (latest.selfRating === 'mastered') correct += 1;
        }
      }
      const accPct = attempted > 0 ? Math.round((correct / attempted) * 100) : -1;
      return { key: tp, label: tp, total: list.length, attempted, correct, accPct };
    });

    const byChapter = chapters
      .map((ch) => {
        const list = uniqueQuestions.filter((q) => q.chapterId === ch.id);
        let attempted = 0;
        let correct = 0;
        for (const q of list) {
          const hist = practiceState.attemptHistory[q.dedupeKey];
          if (!hist || hist.length === 0) continue;
          const latest = hist[0];
          if (latest.isCorrect !== undefined) {
            attempted += 1;
            if (latest.isCorrect) correct += 1;
          } else if (latest.selfRating) {
            attempted += 1;
            if (latest.selfRating === 'mastered') correct += 1;
          }
        }
        const accPct = attempted > 0 ? Math.round((correct / attempted) * 100) : -1;
        return {
          key: ch.id,
          label: ch.title.startsWith('第') ? ch.title : `第${ch.num}章 ${ch.title}`,
          total: list.length,
          attempted,
          correct,
          accPct,
        };
      })
      .sort((a, b) => {
        if (a.attempted > 0 && b.attempted === 0) return -1;
        if (a.attempted === 0 && b.attempted > 0) return 1;
        if (a.attempted > 0 && b.attempted > 0) return a.accPct - b.accPct;
        return b.total - a.total;
      });

    return { byType, byChapter };
  }, [uniqueQuestions, chapters, practiceState.attemptHistory]);

  const activePaperIndex = useMemo(() => {
    const idx = allPapers.findIndex((p) => p.id === selectedPaperId);
    return idx >= 0 ? idx : 0;
  }, [allPapers, selectedPaperId]);

  const activePaper = allPapers[activePaperIndex] ?? null;

  const deckPaperKey = isCompactMode
    ? compactDeck === 'compose'
      ? -600
      : compactDeck === 'all'
        ? -601
        : compactDeck === 'mcq'
          ? -602
          : compactDeck === 'starredCalc'
            ? -603
            : compactDeck === 'realBig'
              ? -604
              : -605
    : focusDeck === 'compose'
      ? -500
      : focusDeck === 'mcqtopic'
        ? -510
        : focusDeck === 'starred'
          ? -35
          : focusDeck === 'kaodian'
            ? -48
            : focusDeck === 'paper'
              ? selectedPaperId
              : focusDeck === 'real'
                ? -100
                : focusDeck === 'kaoyan'
                  ? -120
                  : focusDeck === 'topic'
                    ? -130
                    : focusDeck === 'ppt'
                      ? -150
                      : focusDeck === 'extra'
                        ? -200
                        : 0;

  const activeDeckTitle = useMemo(() => {
    if (isCompactMode) {
      if (compactDeck === 'compose') {
        return `100 分精简模考 #${composeSeed}（${EXAM_MCQ_COUNT}选×${EXAM_MCQ_SCORE}分 + ${EXAM_CALC_COUNT}算×${EXAM_CALC_SCORE}分 = ${EXAM_TOTAL_SCORE}分）`;
      }
      if (compactDeck === 'all') return `精简冲刺总集（去重 ${compactBank.counts.total} 题）`;
      if (compactDeck === 'mcq') return `精简核心单选精选（${compactBank.counts.mcq} 题）`;
      if (compactDeck === 'starredCalc') return `老师勾课后必做计算（${compactBank.counts.starredCalc} 题）`;
      if (compactDeck === 'realBig') return `广工 A 卷与压轴大题（${compactBank.counts.realBig} 题）`;
      return compactReviewSub === 'wrong' ? '精简版错题清零队列' : '精简版收藏专练';
    }
    if (focusDeck === 'compose') {
      return `考场标准组卷 #${composeSeed}（${EXAM_MCQ_COUNT}选×${EXAM_MCQ_SCORE}分 + ${EXAM_CALC_COUNT}算×${EXAM_CALC_SCORE}分 = ${EXAM_TOTAL_SCORE}分）`;
    }
    if (focusDeck === 'starred') {
      return `★ 老师勾的重点考察习题全集（第 1～5 章全部 ${starredQuestions.length} 题）`;
    }
    if (focusDeck === 'mcqtopic') {
      const def = MCQ_TOPIC_DEFS.find((d) => d.id === mcqTopicFilter);
      return def ? `纯选特训 · ${def.title}` : '核心考点纯选择题特训';
    }
    if (focusDeck === 'kaodian') {
      return '考前考点全 8 份资料抽题训练（Ch1–Ch5 讲义 + 复习 + 2026习题 + 第5章录音提纲）';
    }
    if (focusDeck === 'real') return '广工真题与必做专练';
    if (focusDeck === 'kaoyan') {
      const names: Record<KaoyanDeckFilter, string> = {
        all: '408 考研真题（含 2026）与谢希仁第 9 版官方习题解答',
        'kaoyan-408-mcq': '408 历年考研真题单选题汇编（2009–2026年 · 63题）',
        'kaoyan-408-big': '408 历年考研综合应用大题（含 2026 年 · 9大题）',
        'kaoyan-sol-9ed': '谢希仁第 9 版官方重点习题解答全集（T1~T9 · 147题）',
      };
      return names[kaoyanDeckFilter];
    }
    if (focusDeck === 'topic') {
      const names: Record<TopicDeckFilter, string> = {
        all: '14 大核心专题特训（含 PPT 原图）',
        'topic-tcp-seq': '【新增专题】TCP 序号 (seq) 与确认号 (ack) 全考点专项（小题 + 全源汇总）',
        'topic-csmacd': '【新增专题】CSMA/CD 冲突检测全考点特训（31页新讲义 + 全源汇总）',
        'topic-bw': '【专题一】带宽、时延与吞吐量（含 T1-03/05/07/11/13）',
        'topic-nyq': '【专题二】奈奎斯特、香农与曼彻斯特编码（低→高=1）',
        'topic-crc': '【专题三】CRC 循环冗余校验与差错检测',
        'topic-hub-sw': '【专题四】集线器 vs 以太网交换机（自学习/碰撞域/吞吐量）',
        'topic-ip-mac': '【专题五】IP 地址与硬件地址 (MAC) 逐跳交互与 ARP',
        'topic-ip-frag': '【专题六】IPv4 TTL、分片片偏移与子网划分/VLSM',
        'topic-route': '【专题七】路由查找、最长前缀、路由器合并网与 RIP',
        'topic-rto': '【专题八】TCP 停止等待、超时重传、连续 ARQ 与 RTO/Karn',
        'topic-tcp-wnd': '【专题九】TCP 序号/确认号、rwnd 滑动窗口与 cwnd 拥塞控制',
        'topic-tcp-fsm': '【专题十】TCP 三次握手、四次挥手与有限状态机',
        'topic-headers': '【专题十一】各层协议首部全景（MAC / IPv4 / UDP / TCP）',
        'topic-t14': '【专题十二】老师勾重点考察全集（34 课后题 + 28 第 9 版 PPT 勾画页码 · 共 62 题）',
      };
      return names[topicDeckFilter];
    }
    if (focusDeck === 'ppt') {
      return pptDeckFilter === 'ppt-gap'
        ? '教材与 PPT 盲区补全专练'
        : '本地 PPT 课件例题与教材补盲';
    }
    if (focusDeck === 'extra') return '扩展专项题库专练';
    if (focusDeck === 'paper' && activePaper) return activePaper.title;
    if (focusDeck === 'highfreq') return '高频母题专练';
    if (focusDeck === 'wrong') return '错题重刷队列';
    if (focusDeck === 'bookmark') return '收藏夹专练';
    const ch = chapters.find((c) => c.id === chapterFilter);
    return ch ? (ch.title.startsWith('第') ? ch.title : `第${ch.num}章 ${ch.title}`) : '按章节专练';
  }, [isCompactMode, compactDeck, compactBank.counts.total, compactBank.counts.mcq, compactBank.counts.starredCalc, compactBank.counts.realBig, compactReviewSub, focusDeck, composeSeed, mcqTopicFilter, kaoyanDeckFilter, topicDeckFilter, pptDeckFilter, activePaper, chapters, chapterFilter, starredQuestions.length]);

  const currentRound = useMemo(() => {
    return practiceState.paperRounds[deckPaperKey] ?? 1;
  }, [deckPaperKey, practiceState.paperRounds]);

  const examDeckBaseKey = isCompactMode
    ? `compact-${compactDeck}-${
        compactDeck === 'compose'
          ? `${composePreset}-${composeSeed}`
          : compactDeck === 'review'
            ? compactReviewSub
            : `${compactChapterFilter}-${compactKindFilter}`
      }`
    : `${focusDeck}-${
        focusDeck === 'compose'
          ? `${composePreset}-${composeSeed}`
          : focusDeck === 'starred'
            ? `${starredChapterFilter}-${starredSourceFilter}`
            : focusDeck === 'mcqtopic'
              ? `${mcqTopicFilter}-${mcqIncludeMulti ? 'm' : 's'}`
              : focusDeck === 'kaodian'
                ? kaodianSubFilter
                : focusDeck === 'paper'
                  ? selectedPaperId
                  : focusDeck === 'kaoyan'
                    ? kaoyanDeckFilter
                    : focusDeck === 'topic'
                      ? topicDeckFilter
                      : focusDeck === 'ppt'
                        ? pptDeckFilter
                        : focusDeck === 'extra'
                          ? extraBankFilter
                          : chapterFilter
      }`;
  const examRoundKey = `${examDeckBaseKey}-r${currentRound}`;
  const isExamHandedIn = Boolean(examHandedInMap[examRoundKey]);

  // Build base single-question deck (before dynamic wrong-MCQ reinforcement tail)
  const retainedSetForDeck = useMemo(
    () => new Set(sessionRetainedKeysByDeck[examDeckBaseKey] ?? []),
    [sessionRetainedKeysByDeck, examDeckBaseKey],
  );

  const retainCurrentQuestionInReviewDeck = useCallback(
    (dedupeKey: string) => {
      const isDynamicReviewDeck = isCompactMode
        ? compactDeck === 'review'
        : focusDeck === 'wrong' || focusDeck === 'bookmark';
      if (!isDynamicReviewDeck) return;
      setSessionRetainedKeysByDeck((prev) => {
        const cur = prev[examDeckBaseKey] ?? [];
        if (cur.includes(dedupeKey)) return prev;
        return { ...prev, [examDeckBaseKey]: [...cur, dedupeKey] };
      });
    },
    [isCompactMode, compactDeck, focusDeck, examDeckBaseKey],
  );

  const baseFocusQuestions = useMemo(() => {
    if (isCompactMode) {
      if (compactDeck === 'compose') {
        return composedExam.questions;
      }
      if (compactDeck === 'review') {
        return compactReviewSub === 'wrong'
          ? compactBank.allQuestions.filter(
              (q) => hasEverBeenWrong(q, practiceState) || retainedSetForDeck.has(q.dedupeKey),
            )
          : compactBank.allQuestions.filter(
              (q) =>
                Boolean(practiceState.bookmarkedKeys[q.dedupeKey]) ||
                retainedSetForDeck.has(q.dedupeKey),
            );
      }
      let cpool: MockQuestion[];
      if (compactDeck === 'mcq') {
        cpool = compactBank.mcqQuestions;
      } else if (compactDeck === 'starredCalc') {
        cpool = compactBank.starredCalcQuestions;
      } else if (compactDeck === 'realBig') {
        cpool = compactBank.realBigQuestions;
      } else {
        cpool = compactBank.allQuestions;
      }
      if (compactChapterFilter !== 'all') {
        cpool = cpool.filter((q) => q.chapterId === compactChapterFilter);
      }
      if (compactDeck === 'all' && compactKindFilter !== 'all') {
        cpool =
          compactKindFilter === 'mcq'
            ? cpool.filter((q) => Boolean(q.answerKeys && q.answerKeys.length > 0))
            : cpool.filter((q) => !q.answerKeys || q.answerKeys.length === 0);
      }
      return cpool;
    }
    if (focusDeck === 'compose') {
      return composedExam.questions;
    }
    if (focusDeck === 'starred') {
      let sp = starredQuestions;
      if (starredSourceFilter === 'ppt9-mcq') {
        sp = sp.filter(
          (q) =>
            q.id.startsWith('STAR-PPT9-') &&
            (q.type === '单选题' || q.type === '多选题') &&
            Boolean(q.answerKeys && q.answerKeys.length > 0),
        );
      } else if (starredSourceFilter === 'ppt9-all') {
        sp = sp.filter((q) => q.id.startsWith('STAR-PPT9-'));
      } else if (starredSourceFilter === 'textbook') {
        sp = sp.filter((q) => !q.id.startsWith('STAR-PPT9-'));
      }
      return starredChapterFilter === 'all'
        ? sp
        : sp.filter((q) => q.chapterId === starredChapterFilter);
    }
    if (focusDeck === 'mcqtopic') {
      return pureMcqQuestions;
    }
    let pool: MockQuestion[];
    if (focusDeck === 'kaodian') {
      pool =
        kaodianSubFilter === 'mcq'
          ? kaodianQuestions.filter((q) => Boolean(q.answerKeys && q.answerKeys.length > 0))
          : kaodianSubFilter === 'calc'
            ? kaodianQuestions.filter((q) => !q.answerKeys || q.answerKeys.length === 0)
            : kaodianQuestions;
      return pool;
    }
    if (focusDeck === 'real') {
      pool = realQuestions;
    } else if (focusDeck === 'kaoyan') {
      pool =
        kaoyanDeckFilter === 'all'
          ? kaoyanQuestions
          : kaoyanQuestions.filter((q) => q.sourceBankId === kaoyanDeckFilter);
    } else if (focusDeck === 'topic') {
      pool =
        topicDeckFilter === 'all'
          ? topicQuestions
          : topicQuestions.filter((q) => q.sourceBankId === topicDeckFilter);
    } else if (focusDeck === 'ppt') {
      pool =
        pptDeckFilter === 'all'
          ? pptQuestions
          : pptQuestions.filter((q) => q.sourceBankId === pptDeckFilter);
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
      pool = uniqueQuestions.filter(
        (q) => hasEverBeenWrong(q, practiceState) || retainedSetForDeck.has(q.dedupeKey),
      );
    } else if (focusDeck === 'bookmark') {
      pool = uniqueQuestions.filter(
        (q) =>
          Boolean(practiceState.bookmarkedKeys[q.dedupeKey]) ||
          retainedSetForDeck.has(q.dedupeKey),
      );
    } else {
      pool = uniqueQuestions.filter((q) => q.chapterId === chapterFilter);
    }

    return pool.filter((item) => {
      if (typeFilter === 'all') return true;
      if (typeFilter === 'objective') return Boolean(item.answerKeys && item.answerKeys.length > 0);
      return item.type === typeFilter;
    });
  }, [
    isCompactMode,
    compactDeck,
    compactChapterFilter,
    compactKindFilter,
    compactReviewSub,
    compactBank,
    compactWrongQuestions,
    compactBookmarkedQuestions,
    composedExam.questions,
    starredQuestions,
    starredChapterFilter,
    starredSourceFilter,
    pureMcqQuestions,
    kaodianQuestions,
    kaodianSubFilter,
    realQuestions,
    kaoyanQuestions,
    kaoyanDeckFilter,
    topicQuestions,
    topicDeckFilter,
    pptQuestions,
    pptDeckFilter,
    extraQuestions,
    extraBankFilter,
    focusDeck,
    activePaper,
    questionById,
    uniqueQuestions,
    practiceState,
    retainedSetForDeck,
    chapterFilter,
    typeFilter,
  ]);

  const activeReinforcementTail = useMemo(
    () => reinforcementByDeck[examRoundKey] ?? [],
    [reinforcementByDeck, examRoundKey],
  );

  const focusQuestions = useMemo<ReinforcedMockQuestion[]>(
    () => [...baseFocusQuestions, ...activeReinforcementTail],
    [baseFocusQuestions, activeReinforcementTail],
  );

  // Resolve exact question jump once deck data finishes loading
  useEffect(() => {
    const targetId = pendingTargetQidRef.current;
    if (!targetId || baseFocusQuestions.length === 0) return;
    const idx = baseFocusQuestions.findIndex((q) => q.id === targetId);
    if (idx >= 0) {
      setFocusIndex(idx);
      pendingTargetQidRef.current = null;
    }
  }, [baseFocusQuestions]);

  const persistDeckReinforcement = useCallback(
    (deckKey: string, entry: StoredDeckReinforcement | null) => {
      const map = loadStoredReinforcementMap();
      if (entry === null) {
        delete map[deckKey];
      } else {
        map[deckKey] = entry;
      }
      saveStoredReinforcementMap(map);
    },
    [],
  );

  const clearStoredReinforcementsByPrefix = useCallback((basePrefix: string) => {
    const map = loadStoredReinforcementMap();
    let changed = false;
    for (const k of Object.keys(map)) {
      if (
        k === basePrefix ||
        k.startsWith(`${basePrefix}-r`) ||
        (basePrefix === 'compose' && k.startsWith('compose-'))
      ) {
        delete map[k];
        changed = true;
      }
    }
    if (changed) saveStoredReinforcementMap(map);
  }, []);

  const isFullCorpusReady =
    !loading &&
    !extraLoading &&
    (Boolean(dataset) || Boolean(error)) &&
    (Boolean(extraDataset) || Boolean(extraError));

  // Hydrate persisted mid-round reinforcement tail OR auto-backfill from already-wrong questions in the active unfinished round
  useEffect(() => {
    if (!isFullCorpusReady || baseFocusQuestions.length === 0 || allQuestions.length === 0) {
      return;
    }
    if (hydratedReinfKeysRef.current.has(examRoundKey)) {
      return;
    }
    hydratedReinfKeysRef.current.add(examRoundKey);

    const allowShowAnswer = quizRuleMode === 'instant' || isExamHandedIn;
    const storedMap = loadStoredReinforcementMap();
    const entry = storedMap[examRoundKey];

    if (entry?.cleared) {
      return;
    }

    let curTail: ReinforcedMockQuestion[] = [];
    let seq = reinfSeqRef.current;
    let restoredNotice = entry?.notice ?? null;

    if (entry && Array.isArray(entry.items) && entry.items.length > 0) {
      curTail = hydrateReinforcementTail(entry.items, questionById, questionByDedupeKey);
      seq = Math.max(seq, entry.seq ?? 0);
    }

    // Check if any base questions are already marked wrong in this active round without a corresponding reinforcement trigger yet
    if (allowShowAnswer) {
      const curState = practiceStateRef.current;
      const triggeredSet = new Set<string>();
      for (const it of curTail) {
        if (it.reinforcementMeta?.triggerDedupeKey) {
          triggeredSet.add(it.reinforcementMeta.triggerDedupeKey);
        }
      }

      const missingWrong = baseFocusQuestions.filter((q) => {
        if (triggeredSet.has(q.dedupeKey)) return false;
        if (q.answerKeys && q.answerKeys.length > 0) {
          return getGradeResult(q, curState) === 'wrong';
        }
        return curState.selfRatings[q.dedupeKey] === 'missed';
      });

      if (missingWrong.length > 0) {
        const answeredKeys = new Set<string>();
        for (const [k, v] of Object.entries(curState.submittedKeys)) {
          if (v) answeredKeys.add(k);
        }
        for (const [k, v] of Object.entries(curState.selectedOptions)) {
          if (v && v.length > 0) answeredKeys.add(k);
        }
        for (const [k, v] of Object.entries(curState.selfRatings)) {
          if (v) answeredKeys.add(k);
        }
        const baseDeckKeys = new Set(baseFocusQuestions.map((q) => q.dedupeKey));
        let totalRep = 0;
        let totalRel = 0;
        let lastCats: string[] = [];

        for (const missed of missingWrong) {
          const isObj = isObjectiveReinforceable(missed);
          const res = appendWrongMcqReinforcement({
            missed,
            existingTail: curTail,
            answeredKeys,
            allMcqs: isObj ? activeObjectivePool : activeReinforceablePool,
            baseDeckDedupeKeys: baseDeckKeys,
            seqStart: seq,
            profileCache: reinfProfileCacheRef.current,
          });
          curTail = res.nextTail;
          seq = res.nextSeq;
          totalRep += res.addedRepeats;
          totalRel += res.addedRelated;
          if (res.triggerCategories.length > 0) lastCats = res.triggerCategories;
        }

        restoredNotice = {
          categories: lastCats.length > 0 ? lastCats : ['综合考点溯源'],
          addedRepeats: totalRep,
          addedRelated: totalRel,
        };
        persistDeckReinforcement(examRoundKey, {
          cleared: false,
          seq,
          items: serializeReinforcementTail(curTail),
          notice: restoredNotice,
        });
      }
    }

    reinfSeqRef.current = seq;
    if (curTail.length > 0) {
      reinforcementByDeckRef.current = {
        ...reinforcementByDeckRef.current,
        [examRoundKey]: curTail,
      };
      setReinforcementByDeck((prev) => ({ ...prev, [examRoundKey]: curTail }));
      if (restoredNotice) {
        setLastReinforcementNotice({
          deckKey: examRoundKey,
          categories: restoredNotice.categories,
          addedRepeats: restoredNotice.addedRepeats,
          addedRelated: restoredNotice.addedRelated,
          totalTail: curTail.length,
        });
      }
    }
  }, [
    activeObjectivePool,
    allQuestions.length,
    activeReinforceablePool,
    baseFocusQuestions,
    examRoundKey,
    isExamHandedIn,
    isFullCorpusReady,
    persistDeckReinforcement,
    questionByDedupeKey,
    questionById,
    quizRuleMode,
  ]);

  // Trigger dynamic wrong-question reinforcement: append 3 repeats + related questions interleaved (never 3 consecutive repeats unless all others exhausted)
  const triggerWrongReinforcement = useCallback(
    (missedList: MockQuestion[]) => {
      const validMissed = missedList;
      if (validMissed.length === 0) return;

      const answeredKeys = new Set<string>();
      const curState = practiceStateRef.current;
      for (const [k, v] of Object.entries(curState.submittedKeys)) {
        if (v) answeredKeys.add(k);
      }
      for (const [k, v] of Object.entries(curState.selectedOptions)) {
        if (v && v.length > 0) answeredKeys.add(k);
      }
      for (const [k, v] of Object.entries(curState.selfRatings)) {
        if (v) answeredKeys.add(k);
      }
      // Explicitly include every newly-missed question so stale async React state can never treat it as pending
      for (const m of validMissed) {
        answeredKeys.add(m.dedupeKey);
      }
      const baseDeckKeys = new Set(baseFocusQuestions.map((q) => q.dedupeKey));
      const activeTailIndex = safeFocusIndexRef.current - baseFocusQuestions.length;

      let curTail = reinforcementByDeckRef.current[examRoundKey] ?? [];
      let seq = reinfSeqRef.current;
      let totalRep = 0;
      let totalRel = 0;
      let lastCats: string[] = [];

      for (const missed of validMissed) {
        const isObj = isObjectiveReinforceable(missed);
        const res = appendWrongMcqReinforcement({
          missed,
          existingTail: curTail,
          answeredKeys,
          allMcqs: isObj ? activeObjectivePool : activeReinforceablePool,
          baseDeckDedupeKeys: baseDeckKeys,
          seqStart: seq,
          pinnedTailIndex: activeTailIndex >= 0 ? activeTailIndex : undefined,
          profileCache: reinfProfileCacheRef.current,
        });
        curTail = res.nextTail;
        seq = res.nextSeq;
        totalRep += res.addedRepeats;
        totalRel += res.addedRelated;
        if (res.triggerCategories.length > 0) lastCats = res.triggerCategories;
      }

      reinfSeqRef.current = seq;
      const cats = lastCats.length > 0 ? lastCats : ['综合考点溯源'];
      reinforcementByDeckRef.current = {
        ...reinforcementByDeckRef.current,
        [examRoundKey]: curTail,
      };
      hydratedReinfKeysRef.current.add(examRoundKey);
      persistDeckReinforcement(examRoundKey, {
        cleared: false,
        seq,
        items: serializeReinforcementTail(curTail),
        notice: {
          categories: cats,
          addedRepeats: totalRep,
          addedRelated: totalRel,
        },
      });
      setReinforcementByDeck((prev) => ({ ...prev, [examRoundKey]: curTail }));

      setLastReinforcementNotice({
        deckKey: examRoundKey,
        categories: cats,
        addedRepeats: totalRep,
        addedRelated: totalRel,
        totalTail: curTail.length,
      });
      showToast(
        `本题保留当前页方便核对解析 · 答题卡末尾已追加 +${totalRep} 遍原题 + ${totalRel} 道关联题`,
      );
    },
    [
      activeObjectivePool,
      activeReinforceablePool,
      baseFocusQuestions,
      examRoundKey,
      persistDeckReinforcement,
      showToast,
    ],
  );

  const handlePickMcqOption = useCallback(
    (q: MockQuestion, origKey: string, isMulti: boolean, instant: boolean) => {
      const alreadySubmitted = Boolean(practiceStateRef.current.submittedKeys[q.dedupeKey]);
      retainCurrentQuestionInReviewDeck(q.dedupeKey);
      onRecordOptionSelect(q.dedupeKey, origKey, isMulti, instant, q.answerKeys, currentRound);
      if (
        !alreadySubmitted &&
        !isMulti &&
        instant &&
        isObjectiveReinforceable(q) &&
        q.answerKeys &&
        q.answerKeys.length > 0
      ) {
        const isCorrect = q.answerKeys.length === 1 && q.answerKeys[0] === origKey;
        if (!isCorrect) {
          triggerWrongReinforcement([q]);
        }
      }
    },
    [currentRound, onRecordOptionSelect, retainCurrentQuestionInReviewDeck, triggerWrongReinforcement],
  );

  const handleSubmitMultiWithReinforcement = useCallback(
    (q: MockQuestion) => {
      const sel = practiceStateRef.current.selectedOptions[q.dedupeKey] ?? [];
      const alreadySubmitted = Boolean(practiceStateRef.current.submittedKeys[q.dedupeKey]);
      retainCurrentQuestionInReviewDeck(q.dedupeKey);
      onSubmitMultiOption(q.dedupeKey, q.answerKeys, currentRound);
      if (
        !alreadySubmitted &&
        isObjectiveReinforceable(q) &&
        q.answerKeys &&
        q.answerKeys.length > 0 &&
        sel.length > 0
      ) {
        const isCorrect = [...sel].sort().join('') === [...q.answerKeys].sort().join('');
        if (!isCorrect) {
          triggerWrongReinforcement([q]);
        }
      }
    },
    [currentRound, onSubmitMultiOption, retainCurrentQuestionInReviewDeck, triggerWrongReinforcement],
  );

  const handleRecordSubjectiveWithReinforcement = useCallback(
    (q: MockQuestion, rating: SelfRating, mode: 'exam' | 'instant', round: number) => {
      const prevRating = practiceStateRef.current.selfRatings[q.dedupeKey];
      retainCurrentQuestionInReviewDeck(q.dedupeKey);
      onRecordSubjective(q.dedupeKey, rating, mode, round);
      if (rating === 'missed' && prevRating !== 'missed') {
        triggerWrongReinforcement([q]);
      }
    },
    [onRecordSubjective, retainCurrentQuestionInReviewDeck, triggerWrongReinforcement],
  );

  const handleClearReinforcement = useCallback(() => {
    const removedKeys = (reinforcementByDeckRef.current[examRoundKey] ?? []).map(
      (q) => q.dedupeKey,
    );
    if (removedKeys.length > 0) {
      onPurgePracticeKeys?.(removedKeys);
    }
    const nextRef = { ...reinforcementByDeckRef.current };
    delete nextRef[examRoundKey];
    reinforcementByDeckRef.current = nextRef;
    hydratedReinfKeysRef.current.add(examRoundKey);
    persistDeckReinforcement(examRoundKey, {
      cleared: true,
      seq: reinfSeqRef.current,
      items: [],
    });
    setReinforcementByDeck((prev) => {
      if (!prev[examRoundKey]) return prev;
      const next = { ...prev };
      delete next[examRoundKey];
      return next;
    });
    setLastReinforcementNotice((prev) => (prev?.deckKey === examRoundKey ? null : prev));
    setFocusIndex((i) => Math.min(i, Math.max(0, baseFocusQuestions.length - 1)));
    showToast('已清空本轮答题卡末尾的错题强化追加题');
  }, [
    baseFocusQuestions.length,
    examRoundKey,
    onPurgePracticeKeys,
    persistDeckReinforcement,
    showToast,
  ]);

  const safeFocusIndex = Math.min(focusIndex, Math.max(0, focusQuestions.length - 1));
  safeFocusIndexRef.current = safeFocusIndex;
  const currentQuestion: ReinforcedMockQuestion | null = focusQuestions[safeFocusIndex] ?? null;

  // Clear stale review-deck pins when switching to a different deck
  useEffect(() => {
    setSessionRetainedKeysByDeck((prev) =>
      Object.keys(prev).length === 0 ? prev : {},
    );
  }, [examDeckBaseKey]);

  // Identity preservation guard: once full corpus is ready, if the same deck mutates in-place while `safeFocusIndex`
  // itself did NOT change (e.g. an item is inserted before the active slot), keep focusIndex pinned on the exact question!
  useEffect(() => {
    if (!isFullCorpusReady) return;
    const prev = lastViewedSlotRef.current;
    const curKey = currentQuestion?.dedupeKey ?? '';
    if (
      prev &&
      prev.deckKey === examDeckBaseKey &&
      prev.focusIndex === safeFocusIndex &&
      prev.dedupeKey &&
      curKey !== prev.dedupeKey
    ) {
      const relocatedIdx = focusQuestions.findIndex((q) => q.dedupeKey === prev.dedupeKey);
      if (relocatedIdx >= 0) {
        lastViewedSlotRef.current = {
          deckKey: examDeckBaseKey,
          dedupeKey: prev.dedupeKey,
          focusIndex: relocatedIdx,
        };
        setFocusIndex(relocatedIdx);
        return;
      }
    }
    if (curKey) {
      lastViewedSlotRef.current = {
        deckKey: examDeckBaseKey,
        dedupeKey: curKey,
        focusIndex: safeFocusIndex,
      };
    }
  }, [isFullCorpusReady, examDeckBaseKey, safeFocusIndex, focusQuestions, currentQuestion?.dedupeKey]);

  const deckStats = useMemo(() => {
    let answered = 0;
    let objDone = 0;
    let objCorrect = 0;
    let objWrong = 0;
    let objTotal = 0;
    let subjMastered = 0;
    let subjMissed = 0;
    for (const q of focusQuestions) {
      const sel = practiceState.selectedOptions[q.dedupeKey] ?? [];
      const note = practiceState.selfNotes[q.dedupeKey]?.trim() ?? '';
      const rating = practiceState.selfRatings[q.dedupeKey];
      const hasAns = sel.length > 0 || note.length > 0 || Boolean(rating);
      if (hasAns) answered += 1;
      if (q.answerKeys && q.answerKeys.length > 0) {
        objTotal += 1;
        const g = getGradeResult(q, practiceState);
        if (g === 'correct') {
          objDone += 1;
          objCorrect += 1;
        } else if (g === 'wrong') {
          objDone += 1;
          objWrong += 1;
        }
      } else if (rating === 'mastered') {
        subjMastered += 1;
      } else if (rating === 'missed') {
        subjMissed += 1;
      }
    }
    return { answered, objDone, objCorrect, objWrong, objTotal, subjMastered, subjMissed };
  }, [focusQuestions, practiceState]);

  const getComposedCalcScore = useCallback(
    (q: MockQuestion): number | undefined => {
      const scoreKey = `${composeSeed}:${q.dedupeKey}`;
      if (composeCalcScores[scoreKey] !== undefined) return composeCalcScores[scoreKey];
      const rating = practiceState.selfRatings[q.dedupeKey];
      if (rating === 'mastered') return EXAM_CALC_SCORE;
      if (rating === 'fuzzy') return Math.round(EXAM_CALC_SCORE / 2);
      if (rating === 'missed') return 0;
      return undefined;
    },
    [composeSeed, composeCalcScores, practiceState.selfRatings],
  );

  const composeScoreStats = useMemo(() => {
    const mcqs = composedExam.questions.slice(0, composedExam.mcqCount);
    const calcs = composedExam.questions.slice(composedExam.mcqCount);
    let mcqDone = 0;
    let mcqCorrect = 0;
    let mcqWrong = 0;
    for (const q of mcqs) {
      const g = getGradeResult(q, practiceState);
      if (g === 'correct') {
        mcqDone += 1;
        mcqCorrect += 1;
      } else if (g === 'wrong') {
        mcqDone += 1;
        mcqWrong += 1;
      }
    }
    let calcGradedCount = 0;
    let calcPoints = 0;
    for (const q of calcs) {
      const sc = getComposedCalcScore(q);
      if (sc !== undefined) {
        calcGradedCount += 1;
        calcPoints += sc;
      }
    }
    const mcqPoints = mcqCorrect * EXAM_MCQ_SCORE;
    const mcqMax = composedExam.mcqCount * EXAM_MCQ_SCORE;
    const calcMax = composedExam.calcCount * EXAM_CALC_SCORE;
    return {
      mcqDone,
      mcqCorrect,
      mcqWrong,
      mcqPoints,
      mcqMax,
      calcGradedCount,
      calcPoints,
      calcMax,
      totalPoints: mcqPoints + calcPoints,
      totalMax: mcqMax + calcMax,
    };
  }, [composedExam, practiceState, getComposedCalcScore]);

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

  // Keyboard shortcuts (← / → / A-E / 1-5 / Enter)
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
          handlePickMcqOption(currentQuestion, sOpt.origKey, isMulti, instant);
          return;
        }
        if (e.key === 'Enter' && currentQuestion.type === '多选题') {
          const sel = practiceState.selectedOptions[currentQuestion.dedupeKey] ?? [];
          if (sel.length > 0 && !practiceState.submittedKeys[currentQuestion.dedupeKey]) {
            e.preventDefault();
            if (quizRuleMode === 'instant') {
              handleSubmitMultiWithReinforcement(currentQuestion);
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
    handlePickMcqOption,
    handleSubmitMultiWithReinforcement,
    practiceState.selectedOptions,
    practiceState.submittedKeys,
  ]);

  // List-view filtered pool
  const listQuestions = useMemo(() => {
    let pool: MockQuestion[];
    if (listMode === 'real') {
      pool = realQuestions;
    } else if (listMode === 'kaoyan') {
      pool =
        kaoyanDeckFilter === 'all'
          ? kaoyanQuestions
          : kaoyanQuestions.filter((q) => q.sourceBankId === kaoyanDeckFilter);
    } else if (listMode === 'ppt') {
      pool =
        pptDeckFilter === 'all'
          ? pptQuestions
          : pptQuestions.filter((q) => q.sourceBankId === pptDeckFilter);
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
    kaoyanQuestions,
    kaoyanDeckFilter,
    topicQuestions,
    topicDeckFilter,
    pptQuestions,
    pptDeckFilter,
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
    const sub = onSubmitExamRound(deckPaperKey, currentRound, focusQuestions, activeDeckTitle);
    setExamHandedInMap((prev) => ({ ...prev, [examRoundKey]: true }));
    setLastSubmission(sub);
    if (quizRuleMode === 'exam' && sub.wrongQuestionIds.length > 0) {
      const wrongSet = new Set(sub.wrongQuestionIds);
      const alreadyTriggered = new Set(
        (reinforcementByDeckRef.current[examRoundKey] ?? [])
          .map((it) => it.reinforcementMeta?.triggerDedupeKey)
          .filter((x): x is string => Boolean(x)),
      );
      const missedObjs = focusQuestions.filter(
        (q) =>
          wrongSet.has(q.id) &&
          !alreadyTriggered.has(q.dedupeKey) &&
          isObjectiveReinforceable(q),
      );
      if (missedObjs.length > 0) {
        triggerWrongReinforcement(missedObjs);
      }
    }
    if (isComposeDeck) {
      const mcqPts = sub.objectiveCorrect * EXAM_MCQ_SCORE;
      showToast(
        `已交卷结算 · 选择题 ${mcqPts}/${composedExam.mcqCount * EXAM_MCQ_SCORE} 分（请核对第 21–26 题计算题并勾选 10 分自评）`,
      );
    } else {
      showToast(`已结算第 ${sub.round} 轮 · 正确率 ${getSubAccuracyPct(sub)}%`);
    }
  };

  const handleBeginFreshRound = () => {
    if (focusQuestions.length === 0) return;
    onStartNewRound(
      deckPaperKey,
      focusQuestions.map((q) => q.dedupeKey),
    );
    clearStoredReinforcementsByPrefix(examDeckBaseKey);
    const nextRef: Record<string, ReinforcedMockQuestion[]> = {};
    for (const [k, v] of Object.entries(reinforcementByDeckRef.current)) {
      if (k !== examRoundKey && !k.startsWith(`${examDeckBaseKey}-r`)) {
        nextRef[k] = v;
      }
    }
    reinforcementByDeckRef.current = nextRef;
    for (const k of Array.from(hydratedReinfKeysRef.current)) {
      if (k === examRoundKey || k.startsWith(`${examDeckBaseKey}-r`)) {
        hydratedReinfKeysRef.current.delete(k);
      }
    }
    setReinforcementByDeck(nextRef);
    setLastReinforcementNotice(null);
    if (isComposeDeck) {
      setComposeCalcScores((prev) => {
        const next = { ...prev };
        for (const q of composedExam.questions) {
          delete next[`${composeSeed}:${q.dedupeKey}`];
        }
        return next;
      });
    }
    setDeckShuffleNonce((n) => n + 1);
    setRevealedMap({});
    setHistoryOpenMap({});
    setLastSubmission(null);
    setFocusIndex(0);
    showToast(`已开启第 ${currentRound + 1} 轮重刷，选项已重新乱序，新增强化题已清零`);
  };

  const handleRecomposeExam = (nextPreset?: ComposePreset) => {
    const presetToUse = nextPreset ?? composePreset;
    const nextSeed = composeSeed + 1 + Math.floor(Math.random() * 7);
    const composePool = isCompactMode ? compactBank.allQuestions : allQuestions;
    const composePaperKey = isCompactMode ? -600 : -500;
    const composePrefix = isCompactMode ? 'compact-compose' : 'compose';

    // Record the previous composed paper into rotation memory so the new paper avoids its questions & knowledge points
    const nextEditionHistory = recordComposedPaperInHistory(activeComposeHistory, composedExam);
    const nextHistoryMap = {
      ...composeHistoryByEdition,
      [composeEditionKey]: nextEditionHistory,
    };
    saveComposeHistoryMap(nextHistoryMap);
    setComposeHistoryByEdition(nextHistoryMap);

    const nextExam = composeStandardExam(
      composePool,
      presetToUse,
      nextSeed,
      practiceStateRef.current,
      nextEditionHistory,
    );
    onStartNewRound(composePaperKey, [
      ...composedExam.questions.map((q) => q.dedupeKey),
      ...nextExam.questions.map((q) => q.dedupeKey),
      ...activeReinforcementTail.map((q) => q.dedupeKey),
    ]);
    clearStoredReinforcementsByPrefix(composePrefix);
    const nextRef: Record<string, ReinforcedMockQuestion[]> = {};
    for (const [k, v] of Object.entries(reinforcementByDeckRef.current)) {
      if (!k.startsWith(`${composePrefix}-`)) {
        nextRef[k] = v;
      }
    }
    reinforcementByDeckRef.current = nextRef;
    for (const k of Array.from(hydratedReinfKeysRef.current)) {
      if (k.startsWith(`${composePrefix}-`)) hydratedReinfKeysRef.current.delete(k);
    }
    setReinforcementByDeck(nextRef);
    setLastReinforcementNotice(null);
    setComposeCalcScores({});
    setComposePreset(presetToUse);
    setComposeSeed(nextSeed);
    setDeckShuffleNonce((n) => n + 1);
    setRevealedMap({});
    setHistoryOpenMap({});
    setLastSubmission(null);
    setFocusIndex(0);
    const vs = nextExam.diversity.vsPrev;
    const diffSummary = vs
      ? `新题 ${vs.freshQuestions}/${vs.totalQuestions} · 单选新换 ${vs.freshMcqSubtopics}/${vs.totalMcqs} 考点 · 计算新换 ${vs.freshCalcSubtopics}/${vs.totalCalcs} 考点`
      : `${EXAM_MCQ_COUNT}选×${EXAM_MCQ_SCORE}分 + ${EXAM_CALC_COUNT}算×${EXAM_CALC_SCORE}分 = ${EXAM_TOTAL_SCORE}分`;
    showToast(`已组${isCompactMode ? '精简' : ''}新卷 #${nextSeed}（${diffSummary}）`);
  };

  const handleResetComposeHistory = () => {
    const emptyHist = createEmptyComposeHistory();
    const nextHistoryMap = {
      ...composeHistoryByEdition,
      [composeEditionKey]: emptyHist,
    };
    saveComposeHistoryMap(nextHistoryMap);
    setComposeHistoryByEdition(nextHistoryMap);
    setComposeSeed((s) => s + 1);
    setComposeCalcScores({});
    setRevealedMap({});
    setLastSubmission(null);
    setFocusIndex(0);
    showToast('已清空本模式组卷轮换记录，开始全新知识点轮换周期');
  };

  const handleExportComposedExam = () => {
    const md = exportComposedExamMarkdown(composedExam);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `计网${isCompactMode ? '精简冲刺' : '考场标准'}模拟卷_${composeSeed}_20选6算100分.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 100 分${isCompactMode ? '精简' : '标准'}模拟卷 #${composeSeed} (.md)`);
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
      ? `\n\n【平台官方参考答案】\n${q.answerMarkdown}`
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
    showToast(`已导出 ${picked.length} 道错题与历史记录 (.md)`);
  };

  const renderAttemptHistoryPanel = (q: MockQuestion) => {
    const history: MockAttemptRecord[] = practiceState.attemptHistory[q.dedupeKey] ?? [];
    if (history.length === 0) return null;
    const isOpen = Boolean(historyOpenMap[q.id]);

    return (
      <div className="history-box">
        <button
          type="button"
          className="badge"
          aria-expanded={isOpen}
          onClick={() => setHistoryOpenMap((prev) => ({ ...prev, [q.id]: !isOpen }))}
          style={{ cursor: 'pointer' }}
        >
          <History size={12} aria-hidden="true" />
          <span>
            历史作答 {history.length} 次{isOpen ? ' · 点击收起' : ' · 默认折叠防剧透'}
          </span>
        </button>

        {isOpen && (
          <ul className="attempt-list">
            {history.slice(0, 8).map((rec, idx) => (
              <li key={`${rec.ts}-${idx}`} className="attempt-list__row">
                <span className="attempt-list__time num">{formatTime(rec.ts)}</span>
                <span className="badge badge--xs num">第 {rec.round} 轮</span>
                {rec.selected && rec.selected.length > 0 && (
                  <span
                    className={
                      rec.isCorrect === true
                        ? 'badge badge--xs badge--success'
                        : rec.isCorrect === false
                          ? 'badge badge--xs badge--error'
                          : 'badge badge--xs'
                    }
                  >
                    原卷 {rec.selected.join('')} · {rec.isCorrect ? '✓' : '✕'}
                  </span>
                )}
                {rec.selfRating && (
                  <span
                    className={
                      rec.selfRating === 'mastered'
                        ? 'badge badge--xs badge--success'
                        : rec.selfRating === 'missed'
                          ? 'badge badge--xs badge--error'
                          : 'badge badge--xs badge--warning'
                    }
                  >
                    {RATING_LABELS[rec.selfRating]}
                  </span>
                )}
                {rec.note && <span className="attempt-list__draft">{rec.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const renderAnswerSheet = (onSelectCell?: () => void, inMobileSheet = false) => {
    const allowShowAnswer = quizRuleMode === 'instant' || isExamHandedIn;
    const isCompose = isComposeDeck;
    const objPct =
      deckStats.objTotal > 0 ? Math.round((deckStats.objDone / deckStats.objTotal) * 100) : 0;

    const renderSheetCell = (item: ReinforcedMockQuestion, idx: number, isCalcSlot = false) => {
      const isCur = idx === safeFocusIndex;
      const sel = practiceState.selectedOptions[item.dedupeKey] ?? [];
      const note = practiceState.selfNotes[item.dedupeKey]?.trim() ?? '';
      const rating = practiceState.selfRatings[item.dedupeKey];
      const calcSc = isCalcSlot ? getComposedCalcScore(item) : undefined;
      const g = allowShowAnswer ? getGradeResult(item, practiceState) : 'ungraded';
      const hasAns = sel.length > 0 || note.length > 0 || Boolean(rating) || calcSc !== undefined;
      const isOk =
        g === 'correct' ||
        (allowShowAnswer && (isCalcSlot ? calcSc !== undefined && calcSc >= 6 : rating === 'mastered'));
      const isWrong =
        g === 'wrong' ||
        (allowShowAnswer && (isCalcSlot ? calcSc !== undefined && calcSc < 6 : rating === 'missed'));
      const isPending = !isOk && !isWrong && hasAns;
      const reinf = item.reinforcementMeta;

      let cls = 'sheet-cell num';
      if (isCalcSlot) cls += ' sheet-cell--calc';
      if (reinf?.kind === 'repeat') cls += ' sheet-cell--reinf-rep';
      else if (reinf?.kind === 'related') cls += ' sheet-cell--reinf-rel';
      if (isCur) cls += ' sheet-cell--active';
      if (isOk) cls += ' sheet-cell--ok';
      else if (isWrong) cls += ' sheet-cell--wrong';
      else if (isPending) cls += ' sheet-cell--picked';

      const displayType = reinf
        ? reinf.kind === 'repeat'
          ? `错题重练 ${reinf.repeatIndex}/${reinf.repeatTotal}`
          : `关联巩固 · ${reinf.reasons[0] ?? '同考点'}`
        : isCalcSlot
          ? '计算题 · 10分'
          : isCompose
            ? '选择题 · 2分'
            : item.type;
      const statusLabel =
        allowShowAnswer && isCalcSlot && calcSc !== undefined
          ? `自评 ${calcSc}/10分`
          : isOk
            ? '正确'
            : isWrong
              ? '错误'
              : isPending
                ? '已答待交'
                : '未作答';

      return (
        <button
          key={item.id}
          type="button"
          className={cls}
          aria-current={isCur ? 'true' : undefined}
          aria-label={`第 ${idx + 1} 题（${displayType}，${statusLabel}）`}
          title={`第 ${idx + 1} 题 · ${displayType} · ${statusLabel}`}
          onClick={() => {
            setFocusIndex(idx);
            onSelectCell?.();
          }}
        >
          <span>{idx + 1}</span>
          {reinf && (
            <span className="sheet-cell__reinf-tag">
              {reinf.kind === 'repeat' ? `重${reinf.repeatIndex}` : '关'}
            </span>
          )}
          {allowShowAnswer && isCalcSlot && calcSc !== undefined ? (
            <span className="sheet-cell__pts num">{calcSc}分</span>
          ) : (
            <>
              {isOk && <Check size={10} className="sheet-cell__mark" aria-hidden="true" />}
              {isWrong && <X size={10} className="sheet-cell__mark" aria-hidden="true" />}
              {isPending && <span className="sheet-cell__dot" aria-hidden="true" />}
            </>
          )}
        </button>
      );
    };

    return (
      <div className={inMobileSheet ? 'sheet-card sheet-card--in-sheet' : 'sheet-card'}>
        <div className="sheet-card__head">
          <div>
            {!inMobileSheet && <strong>{isCompose ? '考场标准答题卡' : '答题卡'}</strong>}
            <span className="sheet-card__sub num">
              {isCompose
                ? `${baseFocusQuestions.length} 题${activeReinforcementTail.length > 0 ? ` + ${activeReinforcementTail.length} 强化` : ''} · 满分 ${composeScoreStats.totalMax} 分 · 卷 #${composeSeed}`
                : `${baseFocusQuestions.length} 题${activeReinforcementTail.length > 0 ? ` + ${activeReinforcementTail.length} 强化` : ''} · 第 ${currentRound} 轮`}
            </span>
          </div>
          {isCompose ? (
            <span className="badge badge--ink num">
              {allowShowAnswer
                ? `${composeScoreStats.totalPoints}/${composeScoreStats.totalMax}分`
                : `已答 ${deckStats.answered}/${focusQuestions.length}`}
            </span>
          ) : deckStats.objTotal > 0 ? (
            <span className="badge badge--accent num">
              已判 {deckStats.objDone}/{deckStats.objTotal}
            </span>
          ) : (
            <span className="badge badge--accent num">
              已答 {deckStats.answered}/{focusQuestions.length}
            </span>
          )}
        </div>

        {isCompose ? (
          <div className="compose-score-box" aria-label="考场标准卷100分计分板">
            <div className="compose-score-box__row">
              <span>一、选择题（{composedExam.mcqCount}×{EXAM_MCQ_SCORE}分）</span>
              <strong className="num">
                {allowShowAnswer ? composeScoreStats.mcqPoints : '—'} / {composeScoreStats.mcqMax} 分
              </strong>
            </div>
            <div className="compose-score-box__row">
              <span>二、计算题（{composedExam.calcCount}×{EXAM_CALC_SCORE}分）</span>
              <strong className="num">
                {allowShowAnswer ? composeScoreStats.calcPoints : '—'} / {composeScoreStats.calcMax} 分
              </strong>
            </div>
            <div className="compose-score-box__total">
              <span>标准卷总分</span>
              <strong className="num">
                {allowShowAnswer ? composeScoreStats.totalPoints : '待交卷'} / {composeScoreStats.totalMax} 分
              </strong>
            </div>
          </div>
        ) : (
          deckStats.objTotal > 0 && (
            <div className="sheet-progress">
              <div className="mini-progress mini-progress--md">
                <span className="mini-progress__fill" style={{ width: `${objPct}%` }} />
              </div>
              <span className="sheet-progress__meta num">
                {allowShowAnswer ? (
                  <>
                    对 {deckStats.objCorrect} 题 · 错 {deckStats.objWrong} 题
                    {deckStats.objDone > 0
                      ? ` · 实时 ${Math.round((deckStats.objCorrect / deckStats.objDone) * 100)}%`
                      : ''}
                    {deckStats.subjMissed > 0 ? ` · 主观不会 ${deckStats.subjMissed} 题` : ''}
                  </>
                ) : (
                  <>本轮已答 {deckStats.answered} / {focusQuestions.length} 题（交卷后出分）</>
                )}
              </span>
            </div>
          )
        )}

        {isCompose ? (
          <>
            <div className="sheet-section-title">
              <span>一、选择题（1–{composedExam.mcqCount}）</span>
              <span className="num">2分/题 · 共{composeScoreStats.mcqMax}分</span>
            </div>
            <div className="sheet-grid sheet-grid--part" role="grid" aria-label="选择题答题卡">
              {baseFocusQuestions
                .slice(0, composedExam.mcqCount)
                .map((item, idx) => renderSheetCell(item, idx, false))}
            </div>

            <div className="sheet-section-title">
              <span>二、计算题（{composedExam.mcqCount + 1}–{baseFocusQuestions.length}）</span>
              <span className="num">10分/题 · 共{composeScoreStats.calcMax}分</span>
            </div>
            <div className="sheet-grid sheet-grid--part sheet-grid--calc" role="grid" aria-label="计算题答题卡">
              {baseFocusQuestions
                .slice(composedExam.mcqCount)
                .map((item, idx) => renderSheetCell(item, composedExam.mcqCount + idx, true))}
            </div>
          </>
        ) : (
          <div className="sheet-grid-tray">
            <div className="sheet-grid" role="grid" aria-label="题号跳转答题卡">
              {baseFocusQuestions.map((item, idx) => renderSheetCell(item, idx, false))}
            </div>
            {baseFocusQuestions.length > 35 && (
              <div className="sheet-grid-tray__foot num">
                <span>共 {baseFocusQuestions.length} 题（当前第 {Math.min(safeFocusIndex + 1, focusQuestions.length)} 题）</span>
                <span>↕ 框内滚动看后续题号</span>
              </div>
            )}
          </div>
        )}

        {activeReinforcementTail.length > 0 && (
          <div className="sheet-reinf-section" aria-label="错题动态强化追加题区">
            <div className="sheet-section-title sheet-section-title--reinf">
              <span>错题强化追加（+{activeReinforcementTail.length} 题）</span>
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={handleClearReinforcement}
                title="清空本轮末尾追加的强化题"
              >
                清空
              </button>
            </div>
            <div className="sheet-grid-tray sheet-grid-tray--reinf">
              <div className="sheet-grid sheet-grid--reinf" role="grid" aria-label="错题强化追加答题卡">
                {activeReinforcementTail.map((item, idx) =>
                  renderSheetCell(item, baseFocusQuestions.length + idx, false),
                )}
              </div>
              {activeReinforcementTail.length > 20 && (
                <div className="sheet-grid-tray__foot num">
                  <span>共新增 {activeReinforcementTail.length} 题（重练+关联）</span>
                  <span>↕ 框内滚动查看</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="sheet-legend" aria-label="答题卡状态图例">
          <span className="sheet-legend__item">
            <span className="sheet-legend__dot sheet-legend__dot--ok">✓</span>正确
          </span>
          <span className="sheet-legend__item">
            <span className="sheet-legend__dot sheet-legend__dot--wrong">✕</span>错误
          </span>
          <span className="sheet-legend__item">
            <span className="sheet-legend__dot sheet-legend__dot--picked">•</span>待交
          </span>
          <span className="sheet-legend__item">
            <span className="sheet-legend__dot sheet-legend__dot--reinf">+</span>新增
          </span>
          <span className="sheet-legend__item">
            <span className="sheet-legend__dot sheet-legend__dot--cur" />当前
          </span>
        </div>

        <div className="sheet-actions">
          <button
            type="button"
            className="btn btn--primary btn--full"
            onClick={() => {
              handleHandInExam();
              onSelectCell?.();
            }}
          >
            <Send size={14} aria-hidden="true" />
            <span>{quizRuleMode === 'exam' ? '整卷交卷并计分' : '结算并记入历次正确率'}</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--full"
            title="开启新一轮重做（清空本轮作答并将末尾新增强化题清零）"
            onClick={() => {
              handleBeginFreshRound();
              onSelectCell?.();
            }}
          >
            <Play size={14} aria-hidden="true" />
            <span>开第 {currentRound + 1} 轮重刷{activeReinforcementTail.length > 0 ? '（新增清零）' : ''}</span>
          </button>
        </div>
      </div>
    );
  };

  const renderSingleQuestionStage = () => {
    if (!currentQuestion) {
      const isWrongEmpty = isCompactMode
        ? compactDeck === 'review' && compactReviewSub === 'wrong'
        : focusDeck === 'wrong';
      const isBookmarkEmpty = isCompactMode
        ? compactDeck === 'review' && compactReviewSub === 'bookmark'
        : focusDeck === 'bookmark';
      return (
        <EmptyState
          icon={isWrongEmpty ? <CheckCircle2 size={24} /> : <Layers size={24} />}
          title={
            isWrongEmpty
              ? isCompactMode
                ? '太棒了，精简版错题已全部清空'
                : '太棒了，错题本目前为空'
              : isBookmarkEmpty
                ? isCompactMode
                  ? '精简版收藏夹暂无题目'
                  : '收藏夹暂无题目'
                : '当前筛选下暂无题目'
          }
          description={
            isCompactMode
              ? '可切换其他精简冲刺队列或恢复全部章节继续刷题。'
              : '可切换其他题源队列或放宽题型筛选后继续刷题。'
          }
          action={
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                if (isCompactMode) {
                  setCompactDeck('all');
                  setCompactChapterFilter('all');
                  setCompactKindFilter('all');
                } else {
                  setFocusDeck('real');
                  setTypeFilter('all');
                }
                setFocusIndex(0);
              }}
            >
              {isCompactMode
                ? `回到精简冲刺总集（${compactBank.counts.total} 题）`
                : `回到广工真题与必做（${realQuestions.length} 题）`}
            </button>
          }
        />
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

    const allowShowAnswer = quizRuleMode === 'instant' || isExamHandedIn;
    const grade = allowShowAnswer ? getGradeResult(q, practiceState) : 'ungraded';
    const hasRichExplanation =
      q.answerMarkdown.trim().length > 6 &&
      q.answerMarkdown.trim() !== (q.answerKeys?.join('') ?? '');
    const showAnswerPanel =
      allowShowAnswer &&
      (revealedMap[q.id] === true ||
        (revealedMap[q.id] !== false &&
          ((isObjective && grade !== 'ungraded') ||
            (isExamHandedIn && !isObjective) ||
            (!isObjective && Boolean(selfRating)))));
    const currentFolioItems = showAnswerPanel
      ? buildQuestionFolioItems(
          q,
          curatedHighlightMap,
          corpusMap,
          q.relatedProblemId ? problemById.get(q.relatedProblemId) : null,
        )
      : [];
    const showOptionGrading = allowShowAnswer && (grade !== 'ungraded' || revealedMap[q.id] === true);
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
    const shuffleMapSummary =
      isObjective && isShuffledNow ? formatShuffleMappingSummary(currentShuffledOptions) : '';
    const displayedAnswerMarkdown =
      isObjective && isShuffledNow
        ? remapOptionLettersInMarkdown(q.answerMarkdown, currentShuffledOptions)
        : q.answerMarkdown;
    const displayedErrataNote =
      q.errata && isObjective && isShuffledNow
        ? remapOptionLettersInMarkdown(q.errata.note, currentShuffledOptions)
        : q.errata?.note;

    const handleResetCurrent = () => {
      onResetQuestionRound(q.dedupeKey);
      setRetryNonceMap((prev) => ({
        ...prev,
        [q.dedupeKey]: (prev[q.dedupeKey] ?? 0) + 1,
      }));
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[q.id];
        return next;
      });
    };

    return (
      <div className="quiz-layout">
        {/* Left Main Question Workspace */}
        <section className="quiz-main" aria-label="当前刷题作答区">
          {/* Submission Result Banner */}
          {lastSubmission && (
            <section className="role-card role-card--answer submission-banner" role="status" aria-label="本轮交卷成绩单">
              <div className="submission-banner__top">
                <div className="submission-banner__title">
                  <Award size={18} aria-hidden="true" />
                  <strong>
                    {lastSubmission.paperTitle ?? activeDeckTitle} · 第 {lastSubmission.round} 轮成绩单
                  </strong>
                </div>
                <div className="badge-row">
                  <span
                    className={
                      (isComposeDeck
                        ? composeScoreStats.totalPoints
                        : getSubAccuracyPct(lastSubmission)) >= 85
                        ? 'badge badge--success num'
                        : (isComposeDeck
                              ? composeScoreStats.totalPoints
                              : getSubAccuracyPct(lastSubmission)) >= 60
                          ? 'badge badge--accent num'
                          : 'badge badge--error num'
                    }
                  >
                    {isComposeDeck ? (
                      <>
                        总分 {composeScoreStats.totalPoints} / {composeScoreStats.totalMax} 分（选择{' '}
                        {composeScoreStats.mcqPoints}/{composeScoreStats.mcqMax} 分 · 计算自评{' '}
                        {composeScoreStats.calcPoints}/{composeScoreStats.calcMax} 分，已评{' '}
                        {composeScoreStats.calcGradedCount}/{composedExam.calcCount} 题）
                      </>
                    ) : (
                      <>
                        正确率 {getSubAccuracyPct(lastSubmission)}%（{lastSubmission.objectiveCorrect} /{' '}
                        {lastSubmission.objectiveTotal} 客观题 · 已答 {lastSubmission.answeredCount}/
                        {lastSubmission.totalQuestions}）
                      </>
                    )}
                  </span>
                </div>
              </div>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={handleBeginFreshRound}
                >
                  <Play size={14} aria-hidden="true" />
                  <span>开第 {currentRound + 1} 轮再刷一遍</span>
                </button>
                {lastSubmission.wrongQuestionIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => {
                      if (isCompactMode) {
                        setCompactDeck('review');
                        setCompactReviewSub('wrong');
                      } else {
                        setFocusDeck('wrong');
                        setTypeFilter('all');
                      }
                      setFocusIndex(0);
                      setLastSubmission(null);
                    }}
                  >
                    去重刷错题本（{isCompactMode ? compactWrongQuestions.length : wrongUniqueCount} 题）
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Question Meta Header Row */}
          <header className="quiz-card-head">
            <div className="badge-row">
              <span className="badge badge--accent">{formatPaperShortLabel(q)}</span>
              <span className="badge num">第 {currentRound} 轮</span>
              <span className="badge">
                {isComposeDeck && !isObjective ? '计算题' : q.type}
              </span>
              <span className={isComposeDeck ? 'badge badge--ink num' : 'badge num'}>
                {q.score}
              </span>
              <span className="badge">{chapterTitleMap[q.chapterId] ?? q.chapterId}</span>
              {q.sourceLabel && <span className="badge">{q.sourceLabel}</span>}
              {q.freq >= 2 && (
                <span
                  className="badge badge--warning num"
                  title={`同时出现在：${q.appearsInPapers.map((p) => `试卷${p}`).join('、')}`}
                >
                  高频 ×{q.freq}
                </span>
              )}
              {q.errata && (
                <span className={q.errata.severity === 'warn' ? 'badge badge--error' : 'badge badge--success'}>
                  {q.errata.tag}
                </span>
              )}
              {isObjective && hasRichExplanation && !q.isRealExam && (
                <span className="badge badge--success">含教材精讲</span>
              )}
            </div>

            <div className="btn-group">
              <button
                type="button"
                className={isBookmarked ? 'icon-btn icon-btn--active' : 'icon-btn'}
                aria-pressed={isBookmarked}
                aria-label={isBookmarked ? '取消收藏本题' : '收藏本题'}
                title={isBookmarked ? '已收藏（点击取消）' : '收藏本题'}
                onClick={() => {
                  retainCurrentQuestionInReviewDeck(q.dedupeKey);
                  onToggleBookmark(q.dedupeKey);
                }}
              >
                <Star size={17} fill={isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="再刷本题并重新乱序选项"
                title="再刷本题（清空当前作答并重新乱序选项）"
                onClick={handleResetCurrent}
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Dynamic Wrong-MCQ Reinforcement Status Bar */}
          {activeReinforcementTail.length > 0 && (
            <div className="reinf-status-bar" role="status" aria-label="错题动态强化队列状态">
              <div className="reinf-status-bar__body">
                <span className="badge badge--ink">
                  错题强化已激活（{KNOWLEDGE_TAXONOMY_CORE.length} 类四维分类核心）
                </span>
                <span className="reinf-status-bar__text">
                  {lastReinforcementNotice && lastReinforcementNotice.deckKey === examRoundKey ? (
                    <>
                      命中「<strong>{lastReinforcementNotice.categories.join(' / ')}</strong>」· 末尾已追加{' '}
                      <strong className="num">{activeReinforcementTail.length}</strong> 题（本轮做错/不会即自动追加 3 遍原题 + 同考点/同溯源题交错混排，重做新一轮自动清零）
                    </>
                  ) : (
                    <>
                      答题卡末尾已动态扩展 <strong className="num">{activeReinforcementTail.length}</strong> 道强化巩固题（3 遍原题重练 + 关联题交错混排，重做新一轮自动清零）
                    </>
                  )}
                </span>
              </div>
              <div className="reinf-status-bar__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={() => {
                    const firstPendingIdx = activeReinforcementTail.findIndex(
                      (it) =>
                        !practiceState.submittedKeys[it.dedupeKey] &&
                        !practiceState.selfRatings[it.dedupeKey],
                    );
                    setFocusIndex(
                      baseFocusQuestions.length + (firstPendingIdx >= 0 ? firstPendingIdx : 0),
                    );
                  }}
                >
                  跳至强化区
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={handleClearReinforcement}
                >
                  清空追加
                </button>
              </div>
            </div>
          )}

          {/* Elevated Question Stem Card */}
          <div className="role-card role-card--question">
            <div className="role-card__meta">
              <div className="badge-row">
                <span className="badge badge--ink num">
                  {q.reinforcementMeta
                    ? q.reinforcementMeta.kind === 'repeat'
                      ? `错题重练 ${q.reinforcementMeta.repeatIndex}/${q.reinforcementMeta.repeatTotal} · 第 ${safeFocusIndex + 1} / ${focusQuestions.length} 题`
                      : `关联巩固 · 第 ${safeFocusIndex + 1} / ${focusQuestions.length} 题`
                    : `原题 · 第 ${safeFocusIndex + 1} / ${focusQuestions.length} 题`}
                </span>
                {q.reinforcementMeta && (
                  <span
                    className={
                      q.reinforcementMeta.kind === 'repeat'
                        ? 'badge badge--warning'
                        : 'badge badge--accent'
                    }
                    title={q.reinforcementMeta.reasons.join('；')}
                  >
                    {q.reinforcementMeta.reasons.slice(0, 2).join(' · ')}
                  </span>
                )}
                {isShuffledNow && (
                  <span className="badge">
                    <Shuffle size={12} aria-hidden="true" />
                    选项已自动乱序
                  </span>
                )}
              </div>
              <span className="kbd-tip">快捷键：A–E / 1–5 作答 · ← / → 切题</span>
            </div>
            <RichExamContent markdown={q.stemMarkdown} />
            {q.diagramType === 'manchester' && <ManchesterDiagram />}
            {q.diagramType === 'topology' && <TopologyDiagram />}
            {q.diagramType === 'cwnd' && <CwndChart />}
          </div>

          {/* Upfront Errata Callout for Mismatch */}
          {allowShowAnswer && q.errata && q.errata.tag === '平台错配' && !showAnswerPanel && (
            <div className="callout callout--warning" role="note">
              <AlertTriangle size={16} className="callout__icon" aria-hidden="true" />
              <div className="callout__body">
                <strong>【平台错配提醒】</strong>
                <RichInline text={displayedErrataNote ?? q.errata.note} />
              </div>
            </div>
          )}

          {/* Elevated Selectable Option Cards OR Subjective Draft */}
          {q.options.length > 0 ? (
            <div
              className="option-list"
              role="group"
              aria-label={`第 ${q.num} 题作答选项${isMulti ? '（多选）' : ''}`}
            >
              {currentShuffledOptions.map((sOpt) => {
                const opt = sOpt.item;
                const isPicked = selected.includes(sOpt.origKey);
                const isKey = Boolean(q.answerKeys?.includes(sOpt.origKey));
                let cls = 'option-card';
                if (isOptionLocked) cls += ' option-card--locked';
                if (showOptionGrading && isObjective) {
                  if (isKey) cls += ' option-card--correct';
                  else if (isPicked && !isKey) cls += ' option-card--wrong';
                } else if (isPicked) {
                  cls += ' option-card--selected';
                }

                return (
                  <button
                    key={`${sOpt.displayKey}-${sOpt.origKey}`}
                    type="button"
                    className={cls}
                    aria-pressed={isPicked}
                    disabled={isOptionLocked}
                    onClick={() => {
                      if (isOptionLocked) return;
                      handlePickMcqOption(
                        q,
                        sOpt.origKey,
                        isMulti,
                        quizRuleMode === 'instant' || isExamHandedIn,
                      );
                    }}
                  >
                    <span className="option-card__bubble">{sOpt.displayKey}</span>
                    <span className="option-card__text">
                      <RichInline text={opt.text} />
                    </span>
                    {showOptionGrading && isObjective && isKey && (
                      <span className="option-card__status option-card__status--ok">
                        <CheckCircle2 size={18} aria-hidden="true" />
                        <span>{isPicked ? '正确' : '正解'}</span>
                      </span>
                    )}
                    {showOptionGrading && isObjective && isPicked && !isKey && (
                      <span className="option-card__status option-card__status--err">
                        <XCircle size={18} aria-hidden="true" />
                        <span>误选</span>
                      </span>
                    )}
                    {!showOptionGrading && isPicked && quizRuleMode === 'exam' && !isExamHandedIn && (
                      <span className="badge badge--xs">已选</span>
                    )}
                  </button>
                );
              })}

              {/* Multi-choice submit button */}
              {isMulti && selected.length > 0 && quizRuleMode === 'instant' && grade === 'ungraded' && (
                <div className="option-lock-bar">
                  <span className="badge">
                    已选多选项：<strong>{selectedDisplay.join('、')}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleSubmitMultiWithReinforcement(q)}
                  >
                    <Send size={13} aria-hidden="true" />
                    <span>提交本题判分</span>
                  </button>
                </div>
              )}

              {/* Exam-mode saved draft note */}
              {quizRuleMode === 'exam' && !isExamHandedIn && selected.length > 0 && (
                <div className="option-lock-bar">
                  <span className="badge">
                    模拟交卷模式已暂存：<strong>{selectedDisplay.join('、')}</strong>（交卷后统一判分）
                  </span>
                </div>
              )}

              {/* Locked Grading Verdict Bar */}
              {grade !== 'ungraded' && (
                <div className="option-lock-bar" role="status">
                  <span className={grade === 'correct' ? 'badge badge--success' : 'badge badge--error'}>
                    {grade === 'correct' ? (
                      <>
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>
                          回答正确 · 已锁定（当前选项：{displayAnswerText}
                          {isShuffledNow ? `，原卷 ${formatAnswerKeysLabel(q)}` : ''}）
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle size={14} aria-hidden="true" />
                        <span>
                          回答有误 · 已锁定（你选了 {selectedDisplay.join('')}，当前正解：{displayAnswerText}
                          {isShuffledNow ? `，原卷 ${formatAnswerKeysLabel(q)}` : ''}，已归档错题）
                        </span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    onClick={handleResetCurrent}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>再刷一遍（重新乱序）</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="practice-draft-wrap">
              <textarea
                id={`subj-${q.id}`}
                className="textarea"
                rows={4}
                placeholder="先写下你的填空答案、计算步骤或简答要点（自动保存），再核对标准答案并自评…"
                value={selfNote}
                onChange={(e) => onUpdateSelfNote(q.dedupeKey, e.target.value)}
              />
              <div className="practice-draft-actions">
                {quizRuleMode === 'instant' && (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() =>
                      setRevealedMap((prev) => ({ ...prev, [q.id]: !showAnswerPanel }))
                    }
                  >
                    {showAnswerPanel ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                    <span>{showAnswerPanel ? '隐藏标准答案' : '查看标准答案与核对'}</span>
                  </button>
                )}
                {allowShowAnswer &&
                  (isComposeDeck ? (
                    <div className="calc-score-picker" role="group" aria-label="计算题10分制自评打分">
                      <span className="calc-score-picker__label">本题 10 分自评：</span>
                      {[10, 8, 6, 4, 0].map((pts) => {
                        const curPts = getComposedCalcScore(q);
                        const active = curPts === pts;
                        return (
                          <button
                            key={pts}
                            type="button"
                            className={active ? 'chip chip--active chip--sm num' : 'chip chip--sm num'}
                            aria-pressed={active}
                            onClick={() => {
                              const scoreKey = `${composeSeed}:${q.dedupeKey}`;
                              const prevPts = getComposedCalcScore(q);
                              setComposeCalcScores((prev) => ({ ...prev, [scoreKey]: pts }));
                              const mappedRating: SelfRating =
                                pts >= 8 ? 'mastered' : pts >= 4 ? 'fuzzy' : 'missed';
                              onRecordSubjective(
                                q.dedupeKey,
                                mappedRating,
                                isExamHandedIn ? 'exam' : 'instant',
                                currentRound,
                              );
                              if (pts < 6 && (prevPts === undefined || prevPts >= 6)) {
                                triggerWrongReinforcement([q]);
                              }
                            }}
                          >
                            {pts} 分
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="btn-group" role="group" aria-label="主观题掌握度自评">
                      {(['mastered', 'fuzzy', 'missed'] as SelfRating[]).map((rt) => (
                        <button
                          key={rt}
                          type="button"
                          className={selfRating === rt ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                          aria-pressed={selfRating === rt}
                          onClick={() =>
                            handleRecordSubjectiveWithReinforcement(
                              q,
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
                  ))}
              </div>
            </div>
          )}

          {/* Peek / Re-expand Answer Ghost Button */}
          {allowShowAnswer && !showAnswerPanel && isObjective && (grade === 'ungraded' || hasRichExplanation) && (
            <div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: true }))}
              >
                <Eye size={14} aria-hidden="true" />
                <span>{grade === 'ungraded' ? '提前偷看解析' : '展开逐字教材精讲解析'}</span>
              </button>
            </div>
          )}

          {/* Official Standard Answer & Explanation */}
          {showAnswerPanel && (
            <div className="role-card role-card--answer">
              <div className="role-card__meta">
                <div className="badge-row">
                  <span className="badge badge--success">
                    {hasRichExplanation ? '教材逐字精讲与排雷解析' : '官方标准答案与核对'}
                  </span>
                  {isObjective && (
                    <span className="badge badge--success num">
                      当前对应选项：{displayAnswerText}
                      {isShuffledNow ? `（原卷 ${formatAnswerKeysLabel(q)}）` : ''}
                    </span>
                  )}
                  {isObjective && isShuffledNow && shuffleMapSummary && (
                    <span
                      className="badge badge--xs num"
                      title={`本轮解析中的选项字母与逐项顺序已同步当前乱序：${shuffleMapSummary}`}
                    >
                      解析已同步乱序（{shuffleMapSummary}）
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: false }))}
                >
                  <EyeOff size={13} aria-hidden="true" />
                  <span>收起</span>
                </button>
              </div>
              {isObjective ? (
                <>
                  {!hasRichExplanation && (
                    <p className="rich-exam__para">
                      标准答案：<strong>{displayAnswerText}</strong>
                      {isShuffledNow ? `（原卷 ${formatAnswerKeysLabel(q)}）` : ''}
                    </p>
                  )}
                  {hasRichExplanation && <RichExamContent markdown={displayedAnswerMarkdown} />}
                </>
              ) : (
                <RichExamContent markdown={q.answerMarkdown} />
              )}

              {q.errata && (
                <div className="callout callout--warning" role="note">
                  <AlertTriangle size={15} className="callout__icon" aria-hidden="true" />
                  <div className="callout__body">
                    <strong>【{q.errata.tag}】</strong>
                    <RichInline text={displayedErrataNote ?? q.errata.note} />
                  </div>
                </div>
              )}

              <AnswerFolioCards
                items={currentFolioItems}
                scopeId={q.id}
                checkedIds={checkedIds}
                customNotes={customNotes}
                onToggleChecked={onToggleChecked}
                onUpdateCustomNote={onUpdateCustomNote}
                onOpenContext={onOpenContext}
                onCopied={onCopied ?? showToast}
                onNextQuestion={safeFocusIndex < focusQuestions.length - 1 ? goNext : undefined}
              />
            </div>
          )}

          {/* Objective errata when graded without separate answer panel */}
          {isObjective && grade !== 'ungraded' && !showAnswerPanel && q.errata && (
            <div className="callout callout--warning" role="note">
              <AlertTriangle size={15} className="callout__icon" aria-hidden="true" />
              <div className="callout__body">
                <strong>【{q.errata.tag}】</strong>
                <RichInline text={displayedErrataNote ?? q.errata.note} />
              </div>
            </div>
          )}

          {/* Traceability Strip (ds-style clean source-chip-row) */}
          <div className="source-chip-row">
            <span className="source-chip-row__label">溯源：</span>
            {q.sourcePdf && (
              <button
                type="button"
                className="source-chip source-chip--muted"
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
                <span>
                  {q.sourceBankId?.startsWith('ppt-')
                    ? `原 PPT 视图 P${q.sourcePdf.pageNum}`
                    : `原卷 PDF P${q.sourcePdf.pageNum}`}
                </span>
              </button>
            )}
            {(q.pptAnchors ?? []).slice(0, 4).map((pa, idx) => (
              <button
                key={`${pa.pptId}-${idx}`}
                type="button"
                className="source-chip"
                onClick={() => onOpenPptRef(pa.docFile, pa.slideNum, q.searchKeyword)}
                title={`${pa.docFile} 第${pa.slideNum}页：${pa.title}`}
              >
                <Presentation size={13} aria-hidden="true" />
                <span>{formatPptChipLabel(pa.docFile, pa.slideNum)}</span>
              </button>
            ))}
            {(() => {
              const seenTb = new Set<string>();
              const uniqueAnchors = q.anchors.filter((anc) => {
                const k = `${anc.section || anc.chapter}|${anc.page}`;
                if (seenTb.has(k)) return false;
                seenTb.add(k);
                return true;
              });
              return uniqueAnchors.slice(0, 3).map((anc, idx) => (
                <button
                  key={`${anc.corpusId}-${idx}`}
                  type="button"
                  className="source-chip source-chip--muted"
                  onClick={() => onOpenContext(anc.corpusId, q.searchKeyword)}
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>
                    教材 {anc.section || anc.chapter} {anc.page}
                  </span>
                </button>
              ));
            })()}
            <button
              type="button"
              className="source-chip source-chip--muted"
              onClick={() => onJumpToReaderSearch(q.searchKeyword)}
            >
              <Search size={13} aria-hidden="true" />
              <span>搜「{q.searchKeyword}」</span>
            </button>
            {relDeep && q.relatedProblemId && (
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                onClick={() => onJumpToDeepProblem(q.relatedProblemId!)}
              >
                <ClipboardCheck size={13} aria-hidden="true" />
                <span>打开本题深度精讲 #{String(relDeep.index).padStart(2, '0')}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--xs"
              onClick={() => handleCopyPrompt(q)}
            >
              {copiedId === q.id ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>已复制提问词</span>
                </>
              ) : (
                <>
                  <Copy size={13} aria-hidden="true" />
                  <span>复制精讲提问词</span>
                </>
              )}
            </button>
          </div>

          {/* Anti-Spoiler Attempt History */}
          {renderAttemptHistoryPanel(q)}

          {/* Desktop Prev / Next Footer */}
          <footer className="quiz-nav-footer">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={safeFocusIndex <= 0}
              onClick={goPrev}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>上一题</span>
            </button>

            <span className="pager-count num">
              {safeFocusIndex + 1} / {focusQuestions.length}
            </span>

            {safeFocusIndex < focusQuestions.length - 1 ? (
              <button type="button" className="btn btn--primary" onClick={goNext}>
                <span>下一题</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : quizRuleMode === 'exam' && !isExamHandedIn ? (
              <button type="button" className="btn btn--primary" onClick={handleHandInExam}>
                <ClipboardCheck size={15} aria-hidden="true" />
                <span>交卷核对全卷</span>
              </button>
            ) : (
              <button type="button" className="btn btn--secondary" onClick={handleBeginFreshRound}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>开启新一轮</span>
              </button>
            )}
          </footer>
        </section>

        {/* Desktop Sticky Right Answer Sheet Rail */}
        <aside className="quiz-rail desktop-only-rail" aria-label="本轮题号答题卡">
          {renderAnswerSheet()}
        </aside>

        {/* Mobile Sticky Bottom Quiz Bar + Bottom Sheet Drawer */}
        <div className="mobile-quiz-bar">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={safeFocusIndex <= 0}
            onClick={goPrev}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>上一题</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setMobileSheetOpen(true)}
          >
            <Grid2x2 size={15} aria-hidden="true" />
            <span className="num">
              {safeFocusIndex + 1} / {focusQuestions.length} · 答题卡
            </span>
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={safeFocusIndex >= focusQuestions.length - 1}
            onClick={goNext}
          >
            <span>下一题</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>

        <MobileSheet
          open={mobileSheetOpen}
          title={`答题卡（${focusQuestions.length} 题）`}
          variant="sheet"
          onClose={() => setMobileSheetOpen(false)}
        >
          {renderAnswerSheet(() => setMobileSheetOpen(false), true)}
        </MobileSheet>
      </div>
    );
  };

  const statsReady = !loading && !extraLoading;

  if (loading || (!extraDataset && !extraError)) {
    return (
      <div className="mock-page">
        <header className="page-header">
          <div className="page-header__main">
            <h1>在线刷题</h1>
            <p className="page-header__sub">正在载入精简核心题库与全部模拟试卷…</p>
          </div>
        </header>
        <SkeletonCards count={4} label="正在加载计算机网络完整刷题题库" />
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <EmptyState
        icon={<AlertTriangle size={24} />}
        title="60 套模拟题库加载失败"
        description={error ?? '数据为空，请重试。'}
        action={
          <button type="button" className="btn btn--primary btn--sm" onClick={onRetryLoad}>
            重新加载题库
          </button>
        }
      />
    );
  }

  return (
    <div className="mock-page" aria-label="真题与60套模拟试卷单题刷题与全库检索">
      <ToastNotice message={toastMsg} />

      {/* Unified Page Header (ds-style) */}
      <header className="page-header">
        <div className="page-header__main">
          <h1>
            {isCompactMode ? '在线刷题 · 精简冲刺版' : '在线刷题 · 完整题库版'}
          </h1>
          <p className="page-header__sub">
            {isCompactMode ? (
              <>
                严格去重并覆盖全书第 1–6 章及第 7–9 章、4.7–4.9 与 CDMA 扩展内容，将全库提炼为{' '}
                <strong>{statsReady ? `${compactBank.counts.total} 道高命中核心题` : '全章精选核心题'}</strong>
                （{compactBank.counts.mcq} 道精选纯单选 + {compactBank.counts.starredCalc} 道老师勾课后必做 +{' '}
                {compactBank.counts.realBig} 道真题与全章压轴大题），另配 100 分精简模考；进度与完整题库版实时同步。
              </>
            ) : (
              <>
                {realQuestions.length} 道广工真题与必做 +{' '}
                {!extraLoading
                  ? `${kaoyanQuestions.length} 道 408 考研真题（含 2026）与第 9 版官方习题解答 + ${pptQuestions.length} 道本地 PPT 例题 + `
                  : ''}
                4 套扩展题库 + 60 套模拟卷（每套附原卷 PDF），共{' '}
                {statsReady ? allQuestions.length.toLocaleString() : '4,300+'} 题，支持自动乱序、防剧透与原文直达。
              </>
            )}
          </p>
        </div>
        <div className="page-header__meta">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setShowDashboard((v) => !v)}
          >
            <TrendingUp size={14} aria-hidden="true" />
            <span>
              {showDashboard
                ? '收起曲线分析'
                : `正确率与弱项（${dashboardMetrics.totalRounds}）`}
            </span>
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={handleExportBookmarks}
            title="导出错题、收藏与历次作答记录为 Markdown"
          >
            <Download size={14} aria-hidden="true" />
            <span>导出错题 (.md)</span>
          </button>
          <UsageTipPopover
            summary={`顶部可一键切换「精简冲刺版（${compactBank.counts.total}题去重精华，覆盖全书1–6章及7–9章扩展/CDMA/4.7–4.9）」与「完整题库版（全量${allQuestions.length.toLocaleString()}题）」，两版作答、错题与收藏进度完全互通。支持即时判分/模拟交卷、选项乱序与键盘 A–E / ← → 切题。`}
          />
        </div>
      </header>

      {/* Clear Edition Switcher: Compact Sprint Edition vs Full Archive Edition */}
      <section className="bank-edition-switcher" aria-label="刷题版本切换：精简冲刺版与完整题库版">
        <button
          type="button"
          className={
            isCompactMode
              ? 'bank-edition-card bank-edition-card--active'
              : 'bank-edition-card'
          }
          aria-pressed={isCompactMode}
          onClick={() => handleSwitchBankEdition('compact')}
        >
          <div className="bank-edition-card__head">
            <span className="bank-edition-card__title">
              <Zap size={15} aria-hidden="true" />
              <span>精简冲刺版</span>
            </span>
            <div className="badge-row">
              <span className="badge badge--warning num">
                {statsReady ? `${compactBank.counts.total} 题 · 6 队列` : '精简核心'}
              </span>
              {isCompactMode && <span className="badge badge--ink">当前</span>}
            </div>
          </div>
          <p className="bank-edition-card__desc">
            全章去重精华（覆盖 1–6 章及第 7–9 章/4.7–4.9/CDMA）：{compactBank.counts.mcq} 道核心纯单选 +{' '}
            {compactBank.counts.starredCalc} 道老师勾课后必做 + {compactBank.counts.realBig} 道真题与全章压轴大题 + 100 分精简模考。
          </p>
        </button>

        <button
          type="button"
          className={
            !isCompactMode
              ? 'bank-edition-card bank-edition-card--active'
              : 'bank-edition-card'
          }
          aria-pressed={!isCompactMode}
          onClick={() => handleSwitchBankEdition('full')}
        >
          <div className="bank-edition-card__head">
            <span className="bank-edition-card__title">
              <Layers size={15} aria-hidden="true" />
              <span>完整题库版</span>
            </span>
            <div className="badge-row">
              <span className="badge num">
                {statsReady ? `${allQuestions.length.toLocaleString()} 题 · ${allPapers.length} 套` : '全量题库'}
              </span>
              {!isCompactMode && <span className="badge badge--ink">当前</span>}
            </div>
          </div>
          <p className="bank-edition-card__desc">
            保留全部 15 个刷题队列与全库检索：60 套模拟卷 + 14 大核心专题 + 408 考研真题 + 考点全 14 份资料 + 4 套扩展题库，刷题进度与精简版完全同步。
          </p>
        </button>
      </section>

      {extraError && (
        <div className="callout callout--error" role="alert">
          <AlertTriangle size={16} className="callout__icon" aria-hidden="true" />
          <div className="callout__body">
            扩展 4 套题库加载失败（{extraError}），当前仍可继续刷真题与 60 套模拟卷。{' '}
            <button type="button" className="btn btn--secondary btn--xs" onClick={onRetryExtraLoad}>
              重试加载
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Strip + Collapsible Accuracy Curve & Weakness Analysis */}
      <section className="dashboard-panel" aria-label="刷题统计与正确率走势">
        <div className="kpi-grid">
          <div className="kpi-tile">
            <span className="kpi-tile__icon kpi-tile__icon--accent" aria-hidden="true">
              {isCompactMode ? <Zap size={18} /> : <Layers size={18} />}
            </span>
            <div className="kpi-tile__body">
              <span className="kpi-tile__val num">
                {statsReady
                  ? isCompactMode
                    ? compactBank.counts.total.toLocaleString()
                    : allQuestions.length.toLocaleString()
                  : '—'}
              </span>
              <span className="kpi-tile__label">
                {isCompactMode
                  ? `精简总题量 · 省去 ${Math.max(0, allQuestions.length - compactBank.counts.total).toLocaleString()} 题`
                  : `完整总题量 · ${allPapers.length} 套`}
              </span>
            </div>
          </div>

          <div className="kpi-tile">
            <span className="kpi-tile__icon kpi-tile__icon--success" aria-hidden="true">
              <CheckCircle2 size={18} />
            </span>
            <div className="kpi-tile__body">
              <span className="kpi-tile__val num">
                {dashboardMetrics.latestAcc !== null
                  ? `${dashboardMetrics.latestAcc}%`
                  : String(totalHistoryAttempts)}
              </span>
              <span className="kpi-tile__label">
                {dashboardMetrics.latestAcc !== null
                  ? `最近正确率 · 共 ${dashboardMetrics.totalRounds} 轮`
                  : '累计历史作答次数'}
              </span>
            </div>
          </div>

          <div className="kpi-tile">
            <span className="kpi-tile__icon kpi-tile__icon--info" aria-hidden="true">
              <TrendingUp size={18} />
            </span>
            <div className="kpi-tile__body">
              <span className="kpi-tile__val num">
                {statsReady
                  ? isCompactMode
                    ? `${compactDoneCount}/${compactBank.counts.total}`
                    : `${doneUniqueCount}/${uniqueQuestions.length}`
                  : '—'}
              </span>
              <span className="kpi-tile__label">
                {isCompactMode ? '精简版已刷覆盖' : '全库去重已刷覆盖'}
              </span>
            </div>
          </div>

          <div className="kpi-tile">
            <span className="kpi-tile__icon kpi-tile__icon--warn" aria-hidden="true">
              <AlertTriangle size={18} />
            </span>
            <div className="kpi-tile__body">
              <span className="kpi-tile__val num">
                {isCompactMode ? compactWrongQuestions.length : wrongUniqueCount}
              </span>
              <span className="kpi-tile__label">
                {isCompactMode ? '精简版待消错题' : '全库待重刷错题'}
              </span>
            </div>
          </div>
        </div>

        {showDashboard && (
          <div className="dashboard-panel__chart">
            <AccuracyTrendChart
              submissions={practiceState.paperSubmissions}
              onStartFirstRound={() => {
                setWorkspaceMode('focus');
                quizAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />

            <div className="weak-analysis-grid" aria-label="题型与章节弱项分析">
              <div className="weak-panel">
                <div className="weak-panel__head">
                  <strong>按题型正确率分析</strong>
                  <span className="weak-panel__hint">优先专练薄弱题型</span>
                </div>
                <div className="weak-panel__list">
                  {weakSpotStats.byType.map((row) => (
                    <div key={row.key} className="weak-row">
                      <div className="weak-row__main">
                        <span className="weak-row__label">{row.label}</span>
                        <span className="weak-row__meta num">
                          {row.attempted > 0
                            ? `对 ${row.correct}/${row.attempted}（${row.accPct}%）· 共 ${row.total} 题`
                            : `未作答 · 共 ${row.total} 题`}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() => {
                          setWorkspaceMode('focus');
                          if (isCompactMode) {
                            setCompactDeck('all');
                            setCompactKindFilter(row.key === '单选题' ? 'mcq' : 'big');
                            setCompactChapterFilter('all');
                          } else {
                            setFocusDeck('paper');
                            setTypeFilter(row.key);
                          }
                          setFocusIndex(0);
                          setShowDashboard(false);
                        }}
                      >
                        专练这一类
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="weak-panel">
                <div className="weak-panel__head">
                  <strong>按章节正确率分析</strong>
                  <span className="weak-panel__hint">按正确率从低到高排序</span>
                </div>
                <div className="weak-panel__list">
                  {weakSpotStats.byChapter.map((row) => (
                    <div key={row.key} className="weak-row">
                      <div className="weak-row__main">
                        <span className="weak-row__label">{row.label}</span>
                        <span className="weak-row__meta num">
                          {row.attempted > 0
                            ? `对 ${row.correct}/${row.attempted}（${row.accPct}%）· 共 ${row.total} 题`
                            : `未作答 · 共 ${row.total} 题`}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() => {
                          setWorkspaceMode('focus');
                          if (
                            isCompactMode &&
                            (row.key === 'ch1' ||
                              row.key === 'ch2' ||
                              row.key === 'ch3' ||
                              row.key === 'ch4' ||
                              row.key === 'ch5' ||
                              row.key === 'ch6')
                          ) {
                            setCompactDeck('all');
                            setCompactChapterFilter(row.key);
                            setCompactKindFilter('all');
                          } else {
                            setBankEdition('full');
                            setFocusDeck('chapter');
                            setChapterFilter(row.key);
                            setTypeFilter('all');
                          }
                          setFocusIndex(0);
                          setShowDashboard(false);
                        }}
                      >
                        专练这一章
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {practiceState.paperSubmissions.length > 0 && (
              <div className="table-scroll" style={{ marginTop: 'var(--space-4)' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>时间</th>
                      <th>套卷 / 队列</th>
                      <th>轮次</th>
                      <th>答对 / 客观</th>
                      <th>正确率</th>
                      <th>错题</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {practiceState.paperSubmissions.slice(0, 12).map((sub) => {
                      const pct = getSubAccuracyPct(sub);
                      const pctCls =
                        pct >= 85
                          ? 'badge badge--success'
                          : pct >= 60
                            ? 'badge badge--accent'
                            : 'badge badge--error';
                      const isExpanded = expandedSubId === sub.id;
                      return (
                        <tr key={sub.id}>
                          <td className="num">{formatTime(sub.ts)}</td>
                          <td>
                            <strong>{sub.paperTitle ?? `套卷 ${sub.paperId}`}</strong>
                          </td>
                          <td className="num">第 {sub.round} 轮</td>
                          <td className="num">
                            {sub.objectiveCorrect} / {sub.objectiveTotal}
                          </td>
                          <td>
                            <span className={`${pctCls} num`}>{pct}%</span>
                          </td>
                          <td className="num">{sub.wrongQuestionIds.length} 题</td>
                          <td>
                            <div className="btn-group">
                              {sub.wrongQuestionIds.length > 0 && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn--secondary btn--xs"
                                    onClick={() => {
                                      setWorkspaceMode('focus');
                                      if (isCompactMode) {
                                        setCompactDeck('review');
                                        setCompactReviewSub('wrong');
                                      } else {
                                        setFocusDeck('wrong');
                                        setTypeFilter('all');
                                      }
                                      setFocusIndex(0);
                                      setShowDashboard(false);
                                    }}
                                  >
                                    重刷错题
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--ghost btn--xs"
                                    onClick={() => setExpandedSubId(isExpanded ? null : sub.id)}
                                  >
                                    {isExpanded ? '收起' : '预览'}
                                  </button>
                                </>
                              )}
                            </div>
                            {isExpanded && (
                              <div className="sub-wrong-preview">
                                {sub.wrongQuestionIds.slice(0, 8).map((wid) => {
                                  const wq = questionById.get(wid);
                                  if (!wq) return null;
                                  return (
                                    <div key={wid} className="sub-wrong-item">
                                      <span>
                                        [{formatPaperShortLabel(wq)}] {wq.stemMarkdown.slice(0, 44)}…
                                      </span>
                                      <span className="badge badge--xs badge--success">
                                        标答 {formatAnswerKeysLabel(wq) || '见解析'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Row 1: Unified Underline Sub-Tabs + Grading Segmented Control */}
      <div className="subtabs-bar" ref={quizAreaRef}>
        {isCompactMode ? (
          <ScrollStrip role="tablist" ariaLabel="精简冲刺版刷题队列" className="underline-tabs-strip">
            {(
              [
                ['all', '精简冲刺总集', extraLoading ? null : compactBank.counts.total],
                ['mcq', '核心单选精选', extraLoading ? null : compactBank.counts.mcq],
                ['starredCalc', '老师勾课后必做', extraLoading ? null : compactBank.counts.starredCalc],
                ['realBig', '广工A卷与压轴', compactBank.counts.realBig],
                ['compose', '100分精简模考', composedExam.questions.length],
                [
                  'review',
                  '精简错题与收藏',
                  compactWrongQuestions.length + compactBookmarkedQuestions.length,
                ],
              ] as Array<[CompactDeckId, string, number | null]>
            ).map(([id, label, count]) => {
              const active = compactDeck === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="underline-tab"
                  aria-selected={active}
                  onClick={() => {
                    setWorkspaceMode('focus');
                    setCompactDeck(id);
                    setFocusIndex(0);
                    setLastSubmission(null);
                  }}
                >
                  <span>{label}</span>
                  {count !== null && (
                    <span className="underline-tab__count num">{count.toLocaleString()}</span>
                  )}
                </button>
              );
            })}
          </ScrollStrip>
        ) : (
          <ScrollStrip role="tablist" ariaLabel="完整题库版刷题队列与全库检索" className="underline-tabs-strip">
            {(
              [
                ['real', '广工真题与必做', realQuestions.length],
                ['starred', `★ 老师勾${starredQuestions.length || 90}题`, extraLoading ? null : starredQuestions.length],
                ['compose', '考场标准组卷', composedExam.questions.length],
                ['mcqtopic', '核心考点纯选特训', pureMcqTopicCounts.all ?? 0],
                ['kaodian', '考点+课堂实录', extraLoading ? null : kaodianQuestions.length],
                ['topic', '14大专题特训', extraLoading ? null : topicQuestions.length],
                ['kaoyan', '408 真题与第9版解答', extraLoading ? null : kaoyanQuestions.length],
                ['ppt', 'PPT 与教材补盲', extraLoading ? null : pptQuestions.length],
                ['paper', '按套卷刷题', allPapers.length],
                ['extra', '扩展专项题库', extraLoading ? null : extraQuestions.length],
                ['highfreq', '高频母题', dataset.summary.repeatedUnique],
                ['wrong', '错题重刷', wrongUniqueCount],
                ['bookmark', '收藏专练', bookmarkedUniqueCount],
                ['chapter', '按章节刷题', chapters.length],
                ['list', '全库检索', allQuestions.length],
              ] as Array<[FocusDeck | 'list', string, number | null]>
            ).map(([id, label, count]) => {
              const active =
                id === 'list' ? workspaceMode === 'list' : workspaceMode === 'focus' && focusDeck === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="underline-tab"
                  aria-selected={active}
                  onClick={() => {
                    if (id === 'list') {
                      setWorkspaceMode('list');
                    } else {
                      setWorkspaceMode('focus');
                      setFocusDeck(id);
                      setFocusIndex(0);
                      setLastSubmission(null);
                    }
                  }}
                >
                  <span>{label}</span>
                  {count !== null && (
                    <span className="underline-tab__count num">{count.toLocaleString()}</span>
                  )}
                </button>
              );
            })}
          </ScrollStrip>
        )}

        {(isCompactMode || workspaceMode === 'focus') && (
          <div className="segmented" role="group" aria-label="判分方式">
            <button
              type="button"
              className="segmented__btn"
              aria-pressed={quizRuleMode === 'instant'}
              onClick={() => setQuizRuleMode('instant')}
            >
              即时判分
            </button>
            <button
              type="button"
              className="segmented__btn"
              aria-pressed={quizRuleMode === 'exam'}
              onClick={() => setQuizRuleMode('exam')}
            >
              模拟交卷
            </button>
          </div>
        )}
      </div>

      {isCompactMode || workspaceMode === 'focus' ? (
        <>
          {/* Row 2: Context Picker (Compact Sprint Filters OR Full-Bank Sub-Pickers) + Auto-Shuffle Switch */}
          <div className="paper-picker-bar">
            <div className="paper-picker-bar__left">
              {isCompactMode && compactDeck !== 'compose' && (
                <div className="compose-banner" role="region" aria-label="精简冲刺版筛选与说明">
                  <div className="compose-banner__top">
                    <div className="compose-banner__meta">
                      <span className="badge badge--ink">
                        {compactDeck === 'all'
                          ? `⚡ 精简冲刺总集 · 去重 ${compactBank.counts.total} 题`
                          : compactDeck === 'mcq'
                            ? `⚡ 核心单选精选 · ${compactBank.counts.mcq} 道纯单选`
                            : compactDeck === 'starredCalc'
                              ? `★ 老师勾课后必做 · ${compactBank.counts.starredCalc} 题（含 CDMA 2-16）`
                              : compactDeck === 'realBig'
                                ? `★ 广工 A 卷与全章压轴大题 · ${compactBank.counts.realBig} 题`
                                : `⚡ 精简版错题与收藏 · 专攻盲点清零`}
                      </span>
                      <span className="compose-banner__rule">
                        {compactDeck === 'mcq'
                          ? `51 道老师勾第 9 版 PPT 页码纯选 + ${compactBank.counts.realPptMcq} 道课堂原题单选 + ${compactBank.counts.classMcq} 道课堂实录纠偏 + ${compactBank.counts.tcpSeqMcq} 道 TCP 序号/确认号 + ${compactBank.counts.csmaMcq} 道 CSMA/CD + ${compactBank.counts.restoredMcq} 道第 6–9 章/4.7–4.9/CDMA 恢复单选`
                          : compactDeck === 'starredCalc'
                            ? '覆盖全部老师勾画课后计算大题（含 CDMA 2-16），每题附分步解析与教材金橙高亮定位'
                            : compactDeck === 'realBig'
                              ? '含广工期末 A 卷 10 题 + 7 道经典计算（含第 6 章全链路与 CDMA）+ 06.pptx / 补充7–9章 PPT 例题与第 9 版官方习题解答（4.7–4.9 及 T6–T9）'
                              : compactDeck === 'review'
                                ? `仅汇总精简 ${compactBank.counts.total} 题范围内的错题与收藏，方便考前快速全部清零`
                                : `合集 = ${compactBank.counts.mcq} 核心纯单选 + ${compactBank.counts.starredCalc} 老师勾课后必做 + ${compactBank.counts.realBig} 真题与全章压轴大题，零重复、全章覆盖`}
                      </span>
                    </div>
                    <div className="compose-banner__actions">
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() => handleSwitchBankEdition('full')}
                      >
                        <Layers size={12} aria-hidden="true" />
                        <span>切完整题库版 ({allQuestions.length.toLocaleString()} 题)</span>
                      </button>
                    </div>
                  </div>

                  {compactDeck === 'review' ? (
                    <div className="compose-banner__presets" role="group" aria-label="切换精简版错题或收藏">
                      <button
                        type="button"
                        className={compactReviewSub === 'wrong' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={compactReviewSub === 'wrong'}
                        onClick={() => {
                          setCompactReviewSub('wrong');
                          setFocusIndex(0);
                        }}
                      >
                        精简版错题 ({compactWrongQuestions.length})
                      </button>
                      <button
                        type="button"
                        className={compactReviewSub === 'bookmark' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={compactReviewSub === 'bookmark'}
                        onClick={() => {
                          setCompactReviewSub('bookmark');
                          setFocusIndex(0);
                        }}
                      >
                        精简版收藏 ({compactBookmarkedQuestions.length})
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="compose-banner__presets" role="group" aria-label="按章节筛选精简题库">
                        {(
                          [
                            ['all', '全书 1–6 章及扩展'],
                            ['ch1', '第 1 章'],
                            ['ch2', '第 2 章'],
                            ['ch3', '第 3 章'],
                            ['ch4', '第 4 章'],
                            ['ch5', '第 5 章'],
                            ['ch6', '第 6 章及扩展'],
                          ] as Array<[CompactChapterFilter, string]>
                        ).map(([cid, label]) => (
                          <button
                            key={cid}
                            type="button"
                            className={compactChapterFilter === cid ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                            aria-pressed={compactChapterFilter === cid}
                            onClick={() => {
                              setCompactChapterFilter(cid);
                              setFocusIndex(0);
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {compactDeck === 'all' && (
                        <div className="compose-banner__presets" role="group" aria-label="按题型筛选精简总集">
                          {(
                            [
                              ['all', `全部 (${compactBank.counts.total})`],
                              ['mcq', `仅核心单选 (${compactBank.counts.mcq})`],
                              ['big', `仅计算与简答 (${compactBank.counts.starredCalc + compactBank.counts.realBig})`],
                            ] as Array<[CompactKindFilter, string]>
                          ).map(([kid, label]) => (
                            <button
                              key={kid}
                              type="button"
                              className={compactKindFilter === kid ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                              aria-pressed={compactKindFilter === kid}
                              onClick={() => {
                                setCompactKindFilter(kid);
                                setFocusIndex(0);
                              }}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {!isCompactMode && focusDeck === 'starred' && (
                <div className="compose-banner" role="region" aria-label="老师勾的重点考察习题筛选">
                  <div className="compose-banner__top">
                    <div className="compose-banner__meta">
                      <span className="badge badge--ink">
                        ★ 老师勾的重点考察习题全集 · 第 1～5 章共 {starredQuestions.length} 题
                      </span>
                      <span className="compose-banner__rule">
                        含 34 道课后勾画原题 + 51 道第 9 版 PPT 勾画页码纯选择题 + 5 道 PPT 例题计算大题（每题配高清幻灯片原页跳转与教材金橙高亮）
                      </span>
                    </div>
                    <div className="compose-banner__actions">
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() =>
                          onOpenPdf({
                            kind: 'pdf',
                            pdfUrl: 'materials/kaodian/teacher-ppt-key-pages.pdf',
                            title: '老师勾画第9版PPT页码清单 (12条)',
                            subtitle: '老师勾画第9版PPT核心页码清单.docx',
                            pageNum: 1,
                            downloadUrl: 'materials/kaodian/teacher-ppt-key-pages.docx',
                            downloadName: '老师勾画第9版PPT核心页码清单.docx',
                            docKey: 'kaodian-9ed-docx-list',
                          })
                        }
                      >
                        <FileText size={12} aria-hidden="true" />
                        <span>勾画12条页码清单 (PDF)</span>
                      </button>
                      {onJumpToStarredProblems && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() =>
                            onJumpToStarredProblems(currentQuestion?.relatedProblemId)
                          }
                        >
                          <ClipboardCheck size={13} aria-hidden="true" />
                          <span>切换到 34 题分步精讲</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="compose-banner__presets" role="group" aria-label="按来源与章节筛选老师勾重点题">
                    {(
                      [
                        ['all', `全部勾题 (${starredQuestions.length})`],
                        [
                          'ppt9-mcq',
                          `★ PPT 页码纯选 (${starredQuestions.filter((q) => q.id.startsWith('STAR-PPT9-') && (q.type === '单选题' || q.type === '多选题')).length})`,
                        ],
                        [
                          'ppt9-all',
                          `第9版 PPT 全集 (${starredQuestions.filter((q) => q.id.startsWith('STAR-PPT9-')).length})`,
                        ],
                        [
                          'textbook',
                          `课后勾画原题 (${starredQuestions.filter((q) => !q.id.startsWith('STAR-PPT9-')).length})`,
                        ],
                      ] as const
                    ).map(([sid, label]) => (
                      <button
                        key={sid}
                        type="button"
                        className={starredSourceFilter === sid ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={starredSourceFilter === sid}
                        onClick={() => {
                          setStarredSourceFilter(sid);
                          setFocusIndex(0);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="compose-banner__presets" role="group" aria-label="按章节筛选老师勾重点题">
                    {(
                      [
                        ['all', `全部勾题 (${starredQuestions.length})`],
                        ['ch1', `第 1 章 (${starredQuestions.filter((q) => q.chapterId === 'ch1').length})`],
                        ['ch2', `第 2 章 (${starredQuestions.filter((q) => q.chapterId === 'ch2').length})`],
                        ['ch3', `第 3 章 (${starredQuestions.filter((q) => q.chapterId === 'ch3').length})`],
                        ['ch4', `第 4 章 (${starredQuestions.filter((q) => q.chapterId === 'ch4').length})`],
                        ['ch5', `第 5 章 (${starredQuestions.filter((q) => q.chapterId === 'ch5').length})`],
                      ] as const
                    ).map(([cid, label]) => (
                      <button
                        key={cid}
                        type="button"
                        className={starredChapterFilter === cid ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={starredChapterFilter === cid}
                        onClick={() => {
                          setStarredChapterFilter(cid);
                          setFocusIndex(0);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isComposeDeck && (
                <div className="compose-banner" role="region" aria-label="考场标准组卷配置">
                  <div className="compose-banner__top">
                    <div className="compose-banner__meta">
                      <span className="badge badge--ink">
                        {isCompactMode ? '⚡ 100 分精简模考（高命中精选题池）' : `考场标准组卷 · 满分 ${EXAM_TOTAL_SCORE} 分`}
                      </span>
                      <span className="compose-banner__rule num">
                        一、选择题 {composedExam.mcqCount} 题 × {EXAM_MCQ_SCORE} 分 = {composedExam.mcqCount * EXAM_MCQ_SCORE} 分
                        {' ｜ '}
                        二、计算题 {composedExam.calcCount} 题 × {EXAM_CALC_SCORE} 分 = {composedExam.calcCount * EXAM_CALC_SCORE} 分
                        {' ｜ '}
                        卷号 #{composeSeed}
                      </span>
                    </div>
                    <div className="compose-banner__actions">
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => handleRecomposeExam()}
                      >
                        <Shuffle size={14} aria-hidden="true" />
                        <span>重新随机组一套</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={handleExportComposedExam}
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>导出 100 分试卷 (.md)</span>
                      </button>
                    </div>
                  </div>
                  <div className="compose-banner__presets" role="group" aria-label="组卷策略">
                    {(
                      [
                        ['balanced', '均衡全真模考（Ch1–6+全章分层）'],
                        ['highfreq', '高频母题与 408 冲刺'],
                        ['unseen', '错题与未刷优先'],
                      ] as Array<[ComposePreset, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={composePreset === id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={composePreset === id}
                        onClick={() => handleRecomposeExam(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Knowledge-Point Cross-Paper Rotation & Coverage Telemetry */}
                  <div className="compose-diversity-panel" aria-label="跨卷知识点避重与本卷考点分布">
                    <div className="compose-diversity-panel__top">
                      <div className="badge-row">
                        <span className="badge badge--accent num">
                          智能避重第 {composedExam.diversity.rotationCount + 1} 套 · 本卷 {composedExam.diversity.uniqueSubtopicCount} 个细分考点
                        </span>
                        <span className="badge num">
                          累计覆盖 {composedExam.diversity.cumulativeSubtopicsCovered}/{composedExam.diversity.poolSubtopicTotal} 细分考点
                        </span>
                        {composedExam.diversity.vsPrev && (
                          <span className="badge badge--success num">
                            较上卷 #{composedExam.diversity.vsPrev.prevSeed}：新题 {composedExam.diversity.vsPrev.freshQuestions}/{composedExam.diversity.vsPrev.totalQuestions} · 单选新考点 {composedExam.diversity.vsPrev.freshMcqSubtopics}/{composedExam.diversity.vsPrev.totalMcqs} · 计算新考点 {composedExam.diversity.vsPrev.freshCalcSubtopics}/{composedExam.diversity.vsPrev.totalCalcs}
                          </span>
                        )}
                      </div>
                      <div className="compose-diversity-panel__ops">
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          aria-expanded={showComposeMcqTopics}
                          onClick={() => setShowComposeMcqTopics((v) => !v)}
                        >
                          <span>
                            {showComposeMcqTopics
                              ? '收起单选考点'
                              : `单选考点分布 (${composedExam.diversity.mcqTagSummary.length})`}
                          </span>
                        </button>
                        {composedExam.diversity.rotationCount > 0 && (
                          <button
                            type="button"
                            className="btn btn--ghost btn--xs"
                            title="清空跨卷轮换记录，开始新一轮完整覆盖"
                            onClick={handleResetComposeHistory}
                          >
                            <RotateCcw size={12} aria-hidden="true" />
                            <span>重置轮换</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="compose-calc-topics" role="group" aria-label="本卷 6 道计算题细分考点直达">
                      <span className="compose-calc-topics__label">本卷 6 道计算题考点：</span>
                      {composedExam.diversity.calcTags.map((tag, idx) => (
                        <button
                          key={`${composeSeed}-ctag-${tag.num}`}
                          type="button"
                          className={
                            safeFocusIndex === composedExam.mcqCount + idx
                              ? 'compose-topic-tag compose-topic-tag--active'
                              : 'compose-topic-tag'
                          }
                          title={`跳至第 ${tag.num} 题（${tag.subtopicLabel}）`}
                          onClick={() => setFocusIndex(composedExam.mcqCount + idx)}
                        >
                          <span className="num">Q{tag.num}</span>
                          <span>{tag.subtopicLabel}</span>
                          {composedExam.diversity.vsPrev && tag.isFreshVsPrev && (
                            <span className="compose-topic-tag__new">新</span>
                          )}
                        </button>
                      ))}
                    </div>

                    {showComposeMcqTopics && (
                      <div className="compose-mcq-topics" aria-label="本卷 20 道单选题细分考点">
                        <span className="compose-calc-topics__label">本卷 20 道单选覆盖考点：</span>
                        {composedExam.diversity.mcqTagSummary.map((mt) => (
                          <span
                            key={`${composeSeed}-mtag-${mt.subtopicId}`}
                            className={
                              composedExam.diversity.vsPrev && mt.isFreshVsPrev
                                ? 'compose-mcq-chip compose-mcq-chip--fresh'
                                : 'compose-mcq-chip'
                            }
                          >
                            <span>{mt.subtopicLabel}</span>
                            {mt.count > 1 && <span className="num">×{mt.count}</span>}
                            {composedExam.diversity.vsPrev && mt.isFreshVsPrev && (
                              <span className="compose-topic-tag__new">新</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {!isCompactMode && focusDeck === 'mcqtopic' && (
                <div className="compose-banner" role="region" aria-label="核心考点纯选择题特训筛选">
                  <div className="compose-banner__top">
                    <div className="compose-banner__meta">
                      <span className="badge badge--ink">
                        纯选择题特训 · {mcqIncludeMulti ? '单选 + 多选' : '纯单选题'}
                      </span>
                      <span className="compose-banner__rule">
                        {MCQ_TOPIC_DEFS.find((d) => d.id === mcqTopicFilter)?.desc}
                      </span>
                    </div>
                    <div className="compose-banner__actions">
                      <button
                        type="button"
                        className={!mcqIncludeMulti ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={!mcqIncludeMulti}
                        onClick={() => {
                          setMcqIncludeMulti(false);
                          setFocusIndex(0);
                        }}
                      >
                        仅单选题
                      </button>
                      <button
                        type="button"
                        className={mcqIncludeMulti ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={mcqIncludeMulti}
                        onClick={() => {
                          setMcqIncludeMulti(true);
                          setFocusIndex(0);
                        }}
                      >
                        单选 + 多选
                      </button>
                    </div>
                  </div>
                  <div className="archive-cat-chips" role="group" aria-label="选择核心考点纯选专题">
                    {MCQ_TOPIC_DEFS.map((def) => (
                      <button
                        key={def.id}
                        type="button"
                        className={mcqTopicFilter === def.id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={mcqTopicFilter === def.id}
                        onClick={() => {
                          setMcqTopicFilter(def.id);
                          setFocusIndex(0);
                        }}
                      >
                        {def.shortLabel} ({pureMcqTopicCounts[def.id] ?? 0})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isCompactMode && focusDeck === 'kaodian' && (
                <div className="compose-banner" role="region" aria-label="考点全14份资料抽题筛选与原件预览">
                  <div className="compose-banner__top">
                    <div className="compose-banner__meta">
                      <span className="badge badge--ink">考点文件夹全 14 份资料抽题（12份PPT + 第5章录音提纲 + 12条页码清单）</span>
                      <span className="compose-banner__rule num">
                        共 {kaodianQuestions.length} 题（纯单选{' '}
                        {kaodianQuestions.filter((q) => Boolean(q.answerKeys?.length)).length} + 计算/原图/提纲大题{' '}
                        {kaodianQuestions.filter((q) => !q.answerKeys?.length).length}）
                      </span>
                    </div>
                    <div className="compose-banner__actions">
                      <a
                        className="btn btn--primary btn--xs"
                        href={`${import.meta.env.BASE_URL}materials/kaodian/ch5-review-outline.html`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ArrowUpRight size={12} aria-hidden="true" />
                        <span>第5章录音提纲 (HTML)</span>
                      </a>
                      {(
                        [
                          ['materials/kaodian/teacher-ppt-key-pages.pdf', '勾画12条页码清单 (PDF)', '老师勾画第9版PPT核心页码清单.docx', 'kaodian-9ed-docx-list'],
                          ['materials/kaodian/ch1-9ed-kaodian.pdf', '第1章第9版 (144页)', '第1章-第9版勾画课件.pptx', 'kaodian-9ed-ch1'],
                          ['materials/kaodian/ch2-9ed-kaodian.pdf', '第2章第9版 (77页)', '第2章.pptx', 'kaodian-9ed-ch2'],
                          ['materials/kaodian/ch3-9ed-kaodian.pdf', '第3章第9版 (133页)', '第3章-第9版勾画课件.pptx', 'kaodian-9ed-ch3'],
                          ['materials/kaodian/ch4-9ed-kaodian.pdf', '第4章第9版 (385页)', '第4章-第9版勾画课件.pptx', 'kaodian-9ed-ch4'],
                          ['materials/kaodian/ch5-9ed-kaodian.pdf', '第5章第9版 (197页)', '第5章.pptx', 'kaodian-9ed-ch5'],
                          ['materials/kaodian/fuxi-2026-exercises.pdf', '2026复习习题 (18页)', '复习2026 - 习题 (1).pptx', 'kaodian-fuxi-2026-ex'],
                          ['materials/kaodian/fuxi-review.pdf', '考前总复习 (217页)', '复习.pptx', 'kaodian-fuxi-review'],
                        ] as const
                      ).map(([pdfUrl, label, fname, dkey]) => (
                        <button
                          key={dkey}
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() =>
                            onOpenPdf({
                              kind: 'pdf',
                              pdfUrl,
                              title: label,
                              subtitle: fname,
                              pageNum: 1,
                              downloadUrl: fname.endsWith('.docx') ? pdfUrl.replace('.pdf', '.docx') : pdfUrl.replace('.pdf', '.pptx'),
                              downloadName: fname,
                              docKey: dkey,
                            })
                          }
                        >
                          <FileText size={12} aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="compose-banner__presets" role="group" aria-label="按题型筛选考点抽题">
                    {(
                      [
                        ['all', `全部考点抽题 (${kaodianQuestions.length})`],
                        ['mcq', `纯单选题 (${kaodianQuestions.filter((q) => Boolean(q.answerKeys?.length)).length})`],
                        ['calc', `计算与原图大题 (${kaodianQuestions.filter((q) => !q.answerKeys?.length).length})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={kaodianSubFilter === id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        aria-pressed={kaodianSubFilter === id}
                        onClick={() => {
                          setKaodianSubFilter(id);
                          setFocusIndex(0);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isCompactMode && focusDeck === 'paper' && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="上一套试卷"
                    title="上一套试卷"
                    disabled={activePaperIndex <= 0}
                    onClick={() => {
                      const prevPaper = allPapers[Math.max(0, activePaperIndex - 1)];
                      if (prevPaper) setSelectedPaperId(prevPaper.id);
                      setFocusIndex(0);
                      setLastSubmission(null);
                    }}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                  <div className="paper-picker-bar__combo">
                    <PaperCombobox
                      papers={allPapers}
                      selectedPaperId={activePaper?.id ?? -1}
                      paperRounds={practiceState.paperRounds}
                      onSelectPaper={(id) => {
                        setSelectedPaperId(id);
                        setFocusIndex(0);
                        setLastSubmission(null);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="下一套试卷"
                    title="下一套试卷"
                    disabled={activePaperIndex >= allPapers.length - 1}
                    onClick={() => {
                      const nextPaper = allPapers[Math.min(allPapers.length - 1, activePaperIndex + 1)];
                      if (nextPaper) setSelectedPaperId(nextPaper.id);
                      setFocusIndex(0);
                      setLastSubmission(null);
                    }}
                  >
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  {activePaper && activePaper.id >= 1 && activePaper.id <= 60 && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => {
                        const pdfUrl = `materials/mock60-pdfs/paper-${String(activePaper.id).padStart(2, '0')}.pdf`;
                        onOpenPdf({
                          kind: 'pdf',
                          pdfUrl,
                          title: `${activePaper.title}（原卷 PDF 含答案）`,
                          subtitle: `计算机网络试卷${activePaper.id}.pdf`,
                          pageNum: 1,
                          downloadUrl: pdfUrl,
                          downloadName: `计算机网络试卷${activePaper.id}.pdf`,
                        });
                      }}
                    >
                      <FileText size={14} aria-hidden="true" />
                      <span>查看本套原卷 PDF</span>
                    </button>
                  )}
                </>
              )}

              {!isCompactMode && focusDeck === 'kaoyan' && (
                <ScrollStrip role="group" ariaLabel="选择 408 真题或第9版官方习题解答" className="toolbar-row__strip">
                  {(
                    [
                      ['all', `全部 (${kaoyanQuestions.length})`],
                      ['kaoyan-408-mcq', `408 历年单选 · 含2026 (${extraDataset?.summary.bankCounts['kaoyan-408-mcq'] ?? 63})`],
                      ['kaoyan-408-big', `408 综合应用大题 (${extraDataset?.summary.bankCounts['kaoyan-408-big'] ?? 9})`],
                      ['kaoyan-sol-9ed', `第9版官方重点习题解答 T1~T9 (${extraDataset?.summary.bankCounts['kaoyan-sol-9ed'] ?? 147})`],
                    ] as Array<[KaoyanDeckFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={kaoyanDeckFilter === id ? 'chip chip--active' : 'chip'}
                      aria-pressed={kaoyanDeckFilter === id}
                      onClick={() => {
                        setKaoyanDeckFilter(id);
                        setFocusIndex(0);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() =>
                      onOpenPdf({
                        kind: 'pdf',
                        pdfUrl:
                          kaoyanDeckFilter === 'kaoyan-sol-9ed'
                            ? 'materials/ninth-ed/solutions-9ed.pdf'
                            : 'materials/ninth-ed/408-past-exams-2026.pdf',
                        title:
                          kaoyanDeckFilter === 'kaoyan-sol-9ed'
                            ? '谢希仁第9版重点习题解答（18页 PDF）'
                            : '计算机 408 历年考研真题汇编（含2026 · 36页 PDF）',
                        subtitle:
                          kaoyanDeckFilter === 'kaoyan-sol-9ed'
                            ? 'solutions-9ed.pdf'
                            : '408-past-exams-2026.pdf',
                        pageNum: 1,
                        downloadUrl:
                          kaoyanDeckFilter === 'kaoyan-sol-9ed'
                            ? 'materials/ninth-ed/solutions-9ed.docx'
                            : 'materials/ninth-ed/408-past-exams-2026.pdf',
                        downloadName:
                          kaoyanDeckFilter === 'kaoyan-sol-9ed'
                            ? '谢希仁《计算机网络》（第9版）重点习题解答.docx'
                            : '谢希仁《计算机网络》（第9版）历年考研真题汇编及答案解析（计算机408统考 含2026年真题）.pdf',
                      })
                    }
                  >
                    <FileText size={14} aria-hidden="true" />
                    <span>{kaoyanDeckFilter === 'kaoyan-sol-9ed' ? '看官方解答 PDF' : '看 408 原卷 PDF'}</span>
                  </button>
                </ScrollStrip>
              )}

              {!isCompactMode && focusDeck === 'topic' && (
                <div className="archive-cat-chips" role="group" aria-label="选择 14 大考纲核心专题" style={{ width: '100%' }}>
                  {(
                    [
                      ['all', `全部 14 大专题 (${topicQuestions.length})`],
                      ['topic-tcp-seq', `★ TCP序号与确认号 (${extraDataset?.summary.bankCounts['topic-tcp-seq'] ?? 0})`],
                      ['topic-csmacd', `★ CSMA/CD冲突检测 (${extraDataset?.summary.bankCounts['topic-csmacd'] ?? 0})`],
                      ['topic-bw', `① 带宽时延/T1-13 (${extraDataset?.summary.bankCounts['topic-bw'] ?? 0})`],
                      ['topic-nyq', `② 奈氏香农/曼码 (${extraDataset?.summary.bankCounts['topic-nyq'] ?? 0})`],
                      ['topic-crc', `③ CRC 校验 (${extraDataset?.summary.bankCounts['topic-crc'] ?? 0})`],
                      ['topic-hub-sw', `④ 集线器vs交换机 (${extraDataset?.summary.bankCounts['topic-hub-sw'] ?? 0})`],
                      ['topic-ip-mac', `⑤ IP与MAC交互 (${extraDataset?.summary.bankCounts['topic-ip-mac'] ?? 0})`],
                      ['topic-ip-frag', `⑥ TTL分片/子网 (${extraDataset?.summary.bankCounts['topic-ip-frag'] ?? 0})`],
                      ['topic-route', `⑦ 路由聚合与RIP (${extraDataset?.summary.bankCounts['topic-route'] ?? 0})`],
                      ['topic-rto', `⑧ TCP停等/重传/RTO (${extraDataset?.summary.bankCounts['topic-rto'] ?? 0})`],
                      ['topic-tcp-wnd', `⑨ TCP窗口与拥塞 (${extraDataset?.summary.bankCounts['topic-tcp-wnd'] ?? 0})`],
                      ['topic-tcp-fsm', `⑩ 握手挥手/状态机 (${extraDataset?.summary.bankCounts['topic-tcp-fsm'] ?? 0})`],
                      ['topic-headers', `⑪ 各层协议首部 (${extraDataset?.summary.bankCounts['topic-headers'] ?? 0})`],
                      ['topic-t14', `⑫ 老师勾重点全集 (${extraDataset?.summary.bankCounts['topic-t14'] ?? 90})`],
                    ] as Array<[TopicDeckFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={topicDeckFilter === id ? 'chip chip--active' : 'chip'}
                      aria-pressed={topicDeckFilter === id}
                      onClick={() => {
                        setTopicDeckFilter(id);
                        setFocusIndex(0);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {!isCompactMode && focusDeck === 'ppt' && (
                <ScrollStrip role="group" ariaLabel="选择本地 PPT 课件与教材补盲" className="toolbar-row__strip">
                  {(
                    [
                      ['all', `全部 PPT 与补盲 (${pptQuestions.length})`],
                      ['ppt-gap', `教材/PPT补盲 (${extraDataset?.summary.bankCounts['ppt-gap'] ?? 0})`],
                      ['ppt-01', `01.pptx (${extraDataset?.summary.bankCounts['ppt-01'] ?? 0})`],
                      ['ppt-02', `02.pptx (${extraDataset?.summary.bankCounts['ppt-02'] ?? 0})`],
                      ['ppt-03', `03.pptx (${extraDataset?.summary.bankCounts['ppt-03'] ?? 0})`],
                      ['ppt-04', `04.pptx (${extraDataset?.summary.bankCounts['ppt-04'] ?? 0})`],
                      ['ppt-05', `05.pptx (${extraDataset?.summary.bankCounts['ppt-05'] ?? 0})`],
                      ['ppt-06', `06.pptx (${extraDataset?.summary.bankCounts['ppt-06'] ?? 0})`],
                      ['ppt-review', `复习(2) (${extraDataset?.summary.bankCounts['ppt-review'] ?? 0})`],
                      ['ppt-sup-16', `补充1–6章 (${extraDataset?.summary.bankCounts['ppt-sup-16'] ?? 0})`],
                      ['ppt-sup-79', `补充7–9章 (${extraDataset?.summary.bankCounts['ppt-sup-79'] ?? 0})`],
                    ] as Array<[PptDeckFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={pptDeckFilter === id ? 'chip chip--active' : 'chip'}
                      aria-pressed={pptDeckFilter === id}
                      onClick={() => {
                        setPptDeckFilter(id);
                        setFocusIndex(0);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </ScrollStrip>
              )}

              {!isCompactMode && focusDeck === 'extra' && (
                <ScrollStrip role="group" ariaLabel="选择扩展题库来源" className="toolbar-row__strip">
                  {(
                    [
                      ['all', `全部 4 套 (${extraQuestions.length})`],
                      ['bank1', `题库1 · 谢希仁大题 (${extraDataset?.summary.bankCounts.bank1 ?? 305})`],
                      ['bank2', `题库2 · 23章综合 (${extraDataset?.summary.bankCounts.bank2 ?? 380})`],
                      ['bank5', `题库5 · 期末模拟卷 (${extraDataset?.summary.bankCounts.bank5 ?? 52})`],
                      ['bank7', `题库7 · 30页题库 (${extraDataset?.summary.bankCounts.bank7 ?? 467})`],
                    ] as Array<[ExtraBankFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={extraBankFilter === id ? 'chip chip--active' : 'chip'}
                      aria-pressed={extraBankFilter === id}
                      onClick={() => {
                        setExtraBankFilter(id);
                        setFocusIndex(0);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </ScrollStrip>
              )}

              {!isCompactMode && focusDeck === 'chapter' && (
                <ScrollStrip role="group" ariaLabel="选择刷题章节" className="toolbar-row__strip">
                  {chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      className={chapterFilter === ch.id ? 'chip chip--active' : 'chip'}
                      aria-pressed={chapterFilter === ch.id}
                      onClick={() => {
                        setChapterFilter(ch.id);
                        setFocusIndex(0);
                      }}
                    >
                      {ch.title.startsWith('第') ? ch.title : `第 ${ch.num} 章 ${ch.title}`}
                    </button>
                  ))}
                </ScrollStrip>
              )}

              {!isCompactMode &&
                (focusDeck === 'real' ||
                  focusDeck === 'highfreq' ||
                  focusDeck === 'wrong' ||
                  focusDeck === 'bookmark') && (
                <div className="type-filter-bar" role="group" aria-label="按题型切换">
                  <span className="type-filter-bar__label">题型：</span>
                  {ALL_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={typeFilter === t.id ? 'chip chip--active' : 'chip'}
                      aria-pressed={typeFilter === t.id}
                      onClick={() => {
                        setTypeFilter(t.id);
                        setFocusIndex(0);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="paper-picker-bar__right">
              <ToggleSwitch
                id="cn-shuffle-options-switch"
                checked={shuffleOptionsEnabled}
                onChange={setShuffleOptionsEnabled}
                label="选项自动乱序"
              />
            </div>

            {!isCompactMode &&
              (focusDeck === 'paper' ||
                focusDeck === 'topic' ||
                focusDeck === 'ppt' ||
                focusDeck === 'extra' ||
                focusDeck === 'chapter') && (
              <div className="type-filter-bar" role="group" aria-label="按题型切换">
                <span className="type-filter-bar__label">题型：</span>
                {ALL_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={typeFilter === t.id ? 'chip chip--active' : 'chip'}
                    aria-pressed={typeFilter === t.id}
                    onClick={() => {
                      setTypeFilter(t.id);
                      setFocusIndex(0);
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {renderSingleQuestionStage()}
        </>
      ) : (
        /* Full-Bank Search, High-Frequency & Errata List View */
        <div className="browse-section">
          <div className="toolbar-row" style={{ marginBottom: 0 }}>
            <ScrollStrip role="group" ariaLabel="列表范围" className="toolbar-row__strip">
              {(
                [
                  ['real', `广工真题与必做 (${realQuestions.length})`],
                  ['kaoyan', `408 真题与第9版解答 (${kaoyanQuestions.length})`],
                  ['ppt', `PPT 与教材补盲 (${pptQuestions.length})`],
                  ['extra', `扩展题库4套 (${extraQuestions.length.toLocaleString()})`],
                  ['highfreq', `高频母题 (${dataset.summary.repeatedUnique})`],
                  ['search', `全库检索 (${allQuestions.length.toLocaleString()})`],
                  ['papers', `当前套卷 (${activePaper ? activePaper.title : '套卷'})`],
                ] as Array<[ListMode, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={listMode === id ? 'chip chip--active' : 'chip'}
                  aria-pressed={listMode === id}
                  onClick={() => {
                    setListMode(id);
                    setListPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </ScrollStrip>

            <div className="toolbar-row__right">
              <div className="search-field search-field--list">
                <Search size={14} className="search-field__icon" aria-hidden="true" />
                <input
                  type="search"
                  className="search-field__input"
                  aria-label="全文检索题目与答案"
                  placeholder="搜题干或答案关键词（如 OSPF、VLSM）…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setListPage(1);
                  }}
                />
                {query && (
                  <button
                    type="button"
                    className="icon-btn icon-btn--xs"
                    aria-label="清空搜索"
                    onClick={() => {
                      setQuery('');
                      setListPage(1);
                    }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="type-filter-bar" role="group" aria-label="按题型切换">
            <span className="type-filter-bar__label">题型：</span>
            {ALL_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={typeFilter === t.id ? 'chip chip--active' : 'chip'}
                aria-pressed={typeFilter === t.id}
                onClick={() => {
                  setTypeFilter(t.id);
                  setListPage(1);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="paper-picker-bar">
            {listMode !== 'papers' && (
              <ScrollStrip role="group" ariaLabel="按章节筛选" className="toolbar-row__strip">
                <button
                  type="button"
                  className={listChapter === 'all' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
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
                    className={listChapter === ch.id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                    aria-pressed={listChapter === ch.id}
                    onClick={() => {
                      setListChapter(ch.id);
                      setListPage(1);
                    }}
                  >
                    第 {ch.num} 章
                  </button>
                ))}
              </ScrollStrip>
            )}

            <div className="btn-group">
              {listMode === 'search' && (
                <button
                  type="button"
                  className={dedupeOnly ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                  aria-pressed={dedupeOnly}
                  onClick={() => {
                    setDedupeOnly((v) => !v);
                    setListPage(1);
                  }}
                >
                  去重 ({uniqueQuestions.length.toLocaleString()})
                </button>
              )}
              <button
                type="button"
                className={onlyWrong ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={onlyWrong}
                onClick={() => {
                  setOnlyWrong((v) => !v);
                  setListPage(1);
                }}
              >
                仅错题 ({wrongUniqueCount})
              </button>
              <button
                type="button"
                className={onlyErrata ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={onlyErrata}
                onClick={() => {
                  setOnlyErrata((v) => !v);
                  setListPage(1);
                }}
              >
                勘误核对 ({uniqueQuestions.filter((q) => Boolean(q.errata)).length})
              </button>
              <button
                type="button"
                className={onlyDiagram ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={onlyDiagram}
                onClick={() => {
                  setOnlyDiagram((v) => !v);
                  setListPage(1);
                }}
              >
                仅含图
              </button>
              <button
                type="button"
                className={onlyBookmarked ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={onlyBookmarked}
                onClick={() => {
                  setOnlyBookmarked((v) => !v);
                  setListPage(1);
                }}
              >
                仅收藏
              </button>
              <button
                type="button"
                className={onlyLinkedDeep ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={onlyLinkedDeep}
                onClick={() => {
                  setOnlyLinkedDeep((v) => !v);
                  setListPage(1);
                }}
              >
                直连精讲
              </button>
            </div>
          </div>

          <div className="results-summary-bar">
            <span className="badge num">
              <List size={13} aria-hidden="true" />
              匹配 {listQuestions.length} 题 · 第 {safeListPage} / {listTotalPages} 页
            </span>
            {listTotalPages > 1 && (
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={safeListPage <= 1}
                  onClick={() => setListPage((p) => Math.max(1, p - 1))}
                >
                  上一页
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={safeListPage >= listTotalPages}
                  onClick={() => setListPage((p) => Math.min(listTotalPages, p + 1))}
                >
                  下一页
                </button>
              </div>
            )}
          </div>

          {pagedListQuestions.length === 0 ? (
            <EmptyState
              icon={<Search size={22} />}
              title="没有找到匹配的题目"
              description="试试清空关键词或放宽章节、题型与标签条件。"
              action={
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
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
              }
            />
          ) : (
            <div className="result-stack">
              {pagedListQuestions.map((q) => {
                const histLen = (practiceState.attemptHistory[q.dedupeKey] ?? []).length;
                const isRev = Boolean(revealedMap[q.id]);
                const relDeep = q.relatedProblemId ? problemTitleMap[q.relatedProblemId] : null;
                return (
                  <article key={q.id} className="result-card">
                    <div className="quiz-card-head">
                      <div className="badge-row">
                        <span className="badge badge--ink">{formatPaperShortLabel(q)}</span>
                        {q.sourceLabel && <span className="badge badge--accent">{q.sourceLabel}</span>}
                        <span className="badge">
                          {q.type}（{q.score}）
                        </span>
                        <span className="badge">{chapterTitleMap[q.chapterId] ?? q.chapterId}</span>
                        {q.freq >= 2 && <span className="badge badge--warning num">高频 ×{q.freq}</span>}
                        {q.errata && (
                          <span className={q.errata.severity === 'warn' ? 'badge badge--error' : 'badge badge--success'}>
                            {q.errata.tag}
                          </span>
                        )}
                        {histLen > 0 && <span className="badge num">历史 {histLen} 次</span>}
                      </div>

                      <div className="btn-group">
                        <button
                          type="button"
                          className="btn btn--primary btn--xs"
                          onClick={() => handleJumpIntoFocus(q)}
                        >
                          <Play size={12} aria-hidden="true" />
                          <span>单题刷本题</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() => setRevealedMap((prev) => ({ ...prev, [q.id]: !isRev }))}
                        >
                          <Eye size={12} aria-hidden="true" />
                          <span>{isRev ? '收起答案' : '看答案'}</span>
                        </button>
                        <button
                          type="button"
                          className={
                            practiceState.doneKeys[q.dedupeKey] ? 'chip chip--active chip--sm' : 'chip chip--sm'
                          }
                          aria-pressed={Boolean(practiceState.doneKeys[q.dedupeKey])}
                          onClick={() => onToggleDone(q.dedupeKey)}
                        >
                          {practiceState.doneKeys[q.dedupeKey] ? '✓ 已刷' : '标已刷'}
                        </button>
                      </div>
                    </div>

                    <RichExamContent markdown={q.stemMarkdown} />
                    {q.diagramType === 'manchester' && <ManchesterDiagram />}
                    {q.diagramType === 'topology' && <TopologyDiagram />}
                    {q.diagramType === 'cwnd' && <CwndChart />}

                    {q.options.length > 0 && (
                      <div className="browse-opts">
                        {q.options.map((o) => (
                          <span key={o.key} className="browse-opt-pill">
                            <strong>{o.key}.</strong> <RichInline text={o.text} />
                          </span>
                        ))}
                      </div>
                    )}

                    {isRev && (
                      <div className="role-card role-card--answer">
                        <div className="role-card__meta">
                          <span className="badge badge--success">官方标准答案</span>
                        </div>
                        <RichExamContent markdown={q.answerMarkdown} />
                        {q.errata && (
                          <div className="callout callout--warning">
                            <AlertTriangle size={14} className="callout__icon" aria-hidden="true" />
                            <div className="callout__body">
                              <strong>【{q.errata.tag}】</strong>
                              <RichInline text={q.errata.note} />
                            </div>
                          </div>
                        )}
                        <AnswerFolioCards
                          items={buildQuestionFolioItems(
                            q,
                            curatedHighlightMap,
                            corpusMap,
                            q.relatedProblemId ? problemById.get(q.relatedProblemId) : null,
                          )}
                          scopeId={`list-${q.id}`}
                          checkedIds={checkedIds}
                          customNotes={customNotes}
                          onToggleChecked={onToggleChecked}
                          onUpdateCustomNote={onUpdateCustomNote}
                          onOpenContext={onOpenContext}
                          onCopied={onCopied ?? showToast}
                        />
                      </div>
                    )}

                    {renderAttemptHistoryPanel(q)}

                    <div className="source-chip-row">
                      <span className="source-chip-row__label">溯源：</span>
                      {q.sourcePdf && (
                        <button
                          type="button"
                          className="source-chip source-chip--muted"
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
                          <span>
                  {q.sourceBankId?.startsWith('ppt-')
                    ? `原 PPT 视图 P${q.sourcePdf.pageNum}`
                    : `原卷 PDF P${q.sourcePdf.pageNum}`}
                </span>
                        </button>
                      )}
                      {(q.pptAnchors ?? []).slice(0, 2).map((pa, idx) => (
                        <button
                          key={`${pa.pptId}-${idx}`}
                          type="button"
                          className="source-chip"
                          onClick={() => onOpenPptRef(pa.docFile, pa.slideNum, q.searchKeyword)}
                        >
                          <Presentation size={13} aria-hidden="true" />
                          <span>
                            PPT {pa.docFile}（P{pa.slideNum}）
                          </span>
                        </button>
                      ))}
                      {q.anchors.slice(0, 2).map((anc, idx) => (
                        <button
                          key={`${anc.corpusId}-${idx}`}
                          type="button"
                          className="source-chip source-chip--muted"
                          onClick={() => onOpenContext(anc.corpusId, q.searchKeyword)}
                        >
                          <BookOpen size={13} aria-hidden="true" />
                          <span>
                            教材 {anc.section || anc.chapter} {anc.page}
                          </span>
                        </button>
                      ))}
                      {relDeep && q.relatedProblemId && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() => onJumpToDeepProblem(q.relatedProblemId!)}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          <span>深度精讲 #{String(relDeep.index).padStart(2, '0')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => handleCopyPrompt(q)}
                      >
                        {copiedId === q.id ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                        <span>{copiedId === q.id ? '已复制' : '复制精讲提问词'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
