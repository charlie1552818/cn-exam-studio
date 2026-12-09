import type { MockPracticeState, MockQuestion } from '../types';

export type ComposePreset = 'balanced' | 'highfreq' | 'unseen';

export interface ComposedExamResult {
  questions: MockQuestion[];
  mcqCount: number;
  calcCount: number;
  mcqUnitScore: number;
  calcUnitScore: number;
  totalScore: number;
  preset: ComposePreset;
  seed: number;
}

export const EXAM_MCQ_COUNT = 20;
export const EXAM_MCQ_SCORE = 2;
export const EXAM_CALC_COUNT = 6;
export const EXAM_CALC_SCORE = 10;
export const EXAM_TOTAL_SCORE = EXAM_MCQ_COUNT * EXAM_MCQ_SCORE + EXAM_CALC_COUNT * EXAM_CALC_SCORE; // 100

/** Mulberry32 deterministic PRNG so each composed paper stays stable until user clicks "重新组一套" */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const CALC_STRONG_RE =
  /计算|试求|求出|求得|多少|几片|片偏移|子网划分|子网掩码|VLSM|CIDR|聚合|合并网|最长前缀|前缀.*匹配|IPv6|零压缩|吞吐量|发送时延|传播时延|总时延|传输效率|波特率|码元速率|带宽|信噪比|奈氏|奈奎斯特|香农|曼彻斯特|码分|CDMA|码片|内积|CRC|模\s*2|余数|生成多项式|争用期|退避|最短帧长|碰撞域|交换表|RTO|RTT|cwnd|rwnd|swnd|ssthresh|慢启动|慢开始|拥塞窗口|可用窗口|发送窗口|序号|确认号|seq|ack|路由表.*更新|RIP|分片|T4-02|T4-07|T4-15|T4-16|T4-32|T3-14|T5-12|T1-01|3-20|3-22|2-16/i;

const PURE_CONCEPT_ONLY_RE =
  /^(【名词解释】|简述|试述|什么是|比较.*异同|解释下列名词|名词解释)/;

/** True calculation question detector (Ch1-Ch5 only, excluding pure essay / concept-only questions) */
export function isCalculationQuestion(q: MockQuestion): boolean {
  if (q.chapterId === 'ch6') return false;
  if (q.type !== '问答题') return false;
  if (q.options && q.options.length > 0) return false;
  const stem = q.stemMarkdown.trim();
  if (PURE_CONCEPT_ONLY_RE.test(stem) && !/\d/.test(stem)) return false;

  // Curated real/topic/408/kaodian calculation questions are top tier
  if (q.sourceBankId?.startsWith('topic-') || q.sourceBankId === 'kaoyan-408-big' || q.sourceBankId === 'kaodian-2026') {
    return CALC_STRONG_RE.test(stem) || /\d/.test(stem);
  }
  if (q.isRealExam && q.relatedProblemId && /calc|t\d{3}|shannon|frag|rip|cwnd|cidr|tcpseq|comp/i.test(q.relatedProblemId)) {
    return true;
  }
  if (q.sourceBankId === 'kaoyan-sol-9ed') {
    return CALC_STRONG_RE.test(stem) && /\d/.test(stem);
  }
  // General pool must have both numerical digits and calculation verbs/terms
  return /\d/.test(stem) && CALC_STRONG_RE.test(stem) && stem.length >= 36;
}

function getCalcPriorityTier(q: MockQuestion, preset: ComposePreset, practiceState: MockPracticeState): number {
  const isWrong = practiceState.selfRatings[q.dedupeKey] === 'missed';
  const isUnseen = !practiceState.doneKeys[q.dedupeKey];
  const isTopicOrReal =
    Boolean(q.sourceBankId?.startsWith('topic-')) ||
    q.sourceBankId === 'kaoyan-408-big' ||
    q.sourceBankId === 'kaodian-2026' ||
    Boolean(q.isRealExam);
  const isSol9 = q.sourceBankId === 'kaoyan-sol-9ed';

  if (preset === 'unseen') {
    if (isWrong) return 0;
    if (isUnseen && isTopicOrReal) return 1;
    if (isUnseen) return 2;
    return 3;
  }
  if (preset === 'highfreq') {
    if (isTopicOrReal) return 0;
    if (isSol9 || q.freq >= 2) return 1;
    return 2;
  }
  // balanced: prefer curated topic/real/408/sol9 calculation problems, with full variety across rounds
  if (isTopicOrReal) return 0;
  if (isSol9) return 1;
  return 2;
}

function getMcqPriorityTier(q: MockQuestion, preset: ComposePreset, practiceState: MockPracticeState): number {
  const hist = practiceState.attemptHistory[q.dedupeKey];
  const isWrong = hist && hist.length > 0 && hist[0].isCorrect === false;
  const isUnseen = !practiceState.doneKeys[q.dedupeKey];
  const isHighYield =
    q.sourceBankId === 'kaodian-2026' ||
    q.sourceBankId === 'kaoyan-408-mcq' ||
    Boolean(q.sourceBankId?.startsWith('topic-')) ||
    q.freq >= 2 ||
    Boolean(q.isRealExam);

  if (preset === 'unseen') {
    if (isWrong) return 0;
    if (isUnseen && isHighYield) return 1;
    if (isUnseen) return 2;
    return 3;
  }
  if (preset === 'highfreq') {
    if (q.sourceBankId === 'kaodian-2026' || q.sourceBankId === 'kaoyan-408-mcq' || q.sourceBankId?.startsWith('topic-')) return 0;
    if (q.freq >= 2 || q.isRealExam) return 1;
    return 2;
  }
  // balanced
  return isHighYield ? 0 : 1;
}

function pickFromTieredPool(
  candidates: MockQuestion[],
  count: number,
  tierFn: (q: MockQuestion) => number,
  rand: () => number,
  usedDedupe: Set<string>,
): MockQuestion[] {
  const tiers = new Map<number, MockQuestion[]>();
  for (const q of candidates) {
    if (usedDedupe.has(q.dedupeKey)) continue;
    const t = tierFn(q);
    const list = tiers.get(t);
    if (list) list.push(q);
    else tiers.set(t, [q]);
  }
  const picked: MockQuestion[] = [];
  for (const t of [...tiers.keys()].sort((a, b) => a - b)) {
    const shuffled = seededShuffle(tiers.get(t) ?? [], rand);
    for (const q of shuffled) {
      if (picked.length >= count) break;
      if (!usedDedupe.has(q.dedupeKey)) {
        usedDedupe.add(q.dedupeKey);
        picked.push(q);
      }
    }
    if (picked.length >= count) break;
  }
  return picked;
}

/**
 * Compose a unified 100-point final exam paper:
 *   Part I:  20 single-choice MCQs × 2 pts = 40 pts (stratified Ch1:3, Ch2:3, Ch3:4, Ch4:6, Ch5:4)
 *   Part II:  6 calculation problems × 10 pts = 60 pts (6 core domains: Ch1, Ch2, Ch3, Ch4-subnet/frag, Ch4-route/RIP, Ch5-TCP)
 */
export function composeStandardExam(
  allQuestions: MockQuestion[],
  preset: ComposePreset,
  seed: number,
  practiceState: MockPracticeState,
): ComposedExamResult {
  const rand = mulberry32(seed);

  // Deduplicate source pool while preferring richer curated versions (topic/real/408/sol9 first)
  const dedupeMap = new Map<string, MockQuestion>();
  for (const q of allQuestions) {
    if (q.chapterId === 'ch6') continue;
    const prev = dedupeMap.get(q.dedupeKey);
    if (!prev) {
      dedupeMap.set(q.dedupeKey, q);
    } else {
      const prevCurated = prev.sourceBankId?.startsWith('topic-') || prev.isRealExam || prev.sourceBankId?.startsWith('kaoyan-') || prev.sourceBankId === 'kaodian-2026';
      const curCurated = q.sourceBankId?.startsWith('topic-') || q.isRealExam || q.sourceBankId?.startsWith('kaoyan-') || q.sourceBankId === 'kaodian-2026';
      if (curCurated && !prevCurated) {
        dedupeMap.set(q.dedupeKey, q);
      }
    }
  }
  const pool = [...dedupeMap.values()];

  // 1. Part I: 20 Single-Choice MCQs (2 pts each = 40 pts)
  const allMcqs = pool.filter(
    (q) => q.type === '单选题' && q.answerKeys && q.answerKeys.length === 1 && q.options.length >= 4,
  );
  const usedMcq = new Set<string>();
  const mcqQuotas: Array<[string, number]> = [
    ['ch1', 3],
    ['ch2', 3],
    ['ch3', 4],
    ['ch4', 6],
    ['ch5', 4],
  ];
  const pickedMcqs: MockQuestion[] = [];
  for (const [ch, need] of mcqQuotas) {
    const chPool = allMcqs.filter((q) => q.chapterId === ch);
    pickedMcqs.push(
      ...pickFromTieredPool(
        chPool,
        need,
        (q) => getMcqPriorityTier(q, preset, practiceState),
        rand,
        usedMcq,
      ),
    );
  }
  if (pickedMcqs.length < EXAM_MCQ_COUNT) {
    pickedMcqs.push(
      ...pickFromTieredPool(
        allMcqs,
        EXAM_MCQ_COUNT - pickedMcqs.length,
        (q) => getMcqPriorityTier(q, preset, practiceState),
        rand,
        usedMcq,
      ),
    );
  }
  // Keep MCQs ordered smoothly by chapter (Ch1 -> Ch5) like a real exam paper
  const chOrder: Record<string, number> = { ch1: 1, ch2: 2, ch3: 3, ch4: 4, ch5: 5 };
  pickedMcqs.sort((a, b) => (chOrder[a.chapterId] ?? 9) - (chOrder[b.chapterId] ?? 9));

  // 2. Part II: 6 Calculation Problems (10 pts each = 60 pts)
  const allCalcs = pool.filter(isCalculationQuestion);
  const usedCalc = new Set<string>();

  const slotFilters: Array<(q: MockQuestion) => boolean> = [
    // Q21: Ch1 Bandwidth / Delay / Pipeline / Throughput
    (q) => q.chapterId === 'ch1',
    // Q22: Ch2 Nyquist / Shannon / Manchester
    (q) => q.chapterId === 'ch2',
    // Q23: Ch3 CRC / CSMA-CD / Hub vs Switch / Self-learning
    (q) => q.chapterId === 'ch3',
    // Q24: Ch4 Part A — IPv4 Fragmentation / TTL / Subnetting / VLSM / IPv6
    (q) =>
      q.chapterId === 'ch4' &&
      /分片|片偏移|MTU|TTL|子网|VLSM|掩码|局域网.*地址块|IPv6|零压缩|T4-04|T4-05|T4-13|T4-14|T4-15|T4-16|T4-32/i.test(
        `${q.stemMarkdown} ${q.sourceLabel ?? ''}`,
      ),
    // Q25: Ch4 Part B — Longest-prefix / Prefix Matching / Route Aggregation / RIP
    (q) =>
      q.chapterId === 'ch4' &&
      /路由表|最长前缀|前缀.*匹配|聚合|合并网|RIP|距离向量|下一跳|T4-02|T4-07|T4-27|T4-37/i.test(
        `${q.stemMarkdown} ${q.sourceLabel ?? ''}`,
      ),
    // Q26: Ch5 — TCP Seq/Ack / rwnd / cwnd / RTO / Karn / 408 TCP
    (q) => q.chapterId === 'ch5',
  ];

  const pickedCalcs: MockQuestion[] = [];
  for (const pred of slotFilters) {
    const sub = allCalcs.filter(pred);
    const chosen = pickFromTieredPool(
      sub,
      1,
      (q) => getCalcPriorityTier(q, preset, practiceState),
      rand,
      usedCalc,
    );
    if (chosen.length > 0) {
      pickedCalcs.push(chosen[0]);
    }
  }
  // Backfill if any slot had no match
  if (pickedCalcs.length < EXAM_CALC_COUNT) {
    pickedCalcs.push(
      ...pickFromTieredPool(
        allCalcs,
        EXAM_CALC_COUNT - pickedCalcs.length,
        (q) => getCalcPriorityTier(q, preset, practiceState),
        rand,
        usedCalc,
      ),
    );
  }

  const slotLabels = [
    '第1章 带宽/时延/吞吐计算',
    '第2章 奈氏/香农/曼码计算',
    '第3章 CRC/CSMA-CD/交换机计算',
    '第4章 分片/TTL/子网划分计算',
    '第4章 路由查找/聚合/RIP计算',
    '第5章 TCP窗口/拥塞/RTO计算',
  ];

  const composedMcqs: MockQuestion[] = pickedMcqs.slice(0, EXAM_MCQ_COUNT).map((q, idx) => ({
    ...q,
    id: `COMP-${seed}-M${String(idx + 1).padStart(2, '0')}`,
    paperId: -500,
    num: idx + 1,
    score: `${EXAM_MCQ_SCORE}分`,
    sourceLabel: `标准组卷 · 选择第 ${idx + 1} 题（原源：${q.sourceLabel ?? `试卷${q.paperId}`}）`,
  }));

  const composedCalcs: MockQuestion[] = pickedCalcs.slice(0, EXAM_CALC_COUNT).map((q, idx) => ({
    ...q,
    id: `COMP-${seed}-C${String(idx + 1).padStart(2, '0')}`,
    paperId: -500,
    num: EXAM_MCQ_COUNT + idx + 1,
    score: `${EXAM_CALC_SCORE}分`,
    sourceLabel: `标准组卷 · 计算第 ${idx + 1} 题 · ${slotLabels[idx] ?? '综合计算'}`,
  }));

  return {
    questions: [...composedMcqs, ...composedCalcs],
    mcqCount: composedMcqs.length,
    calcCount: composedCalcs.length,
    mcqUnitScore: EXAM_MCQ_SCORE,
    calcUnitScore: EXAM_CALC_SCORE,
    totalScore: composedMcqs.length * EXAM_MCQ_SCORE + composedCalcs.length * EXAM_CALC_SCORE,
    preset,
    seed,
  };
}

export function exportComposedExamMarkdown(result: ComposedExamResult): string {
  const presetNames: Record<ComposePreset, string> = {
    balanced: '均衡全真模考（第1～5章考纲）',
    highfreq: '高频母题与 408 冲刺',
    unseen: '错题与未刷优先组卷',
  };
  const mcqs = result.questions.slice(0, result.mcqCount);
  const calcs = result.questions.slice(result.mcqCount);
  const lines: string[] = [
    `# 计算机网络考场标准模拟卷（${presetNames[result.preset]} · 卷号 #${result.seed}）`,
    '',
    `> **试卷结构**：共 **${result.questions.length} 题**，满分 **${result.totalScore} 分**（一、单项选择题 ${result.mcqCount} 题 × ${result.mcqUnitScore} 分 = ${result.mcqCount * result.mcqUnitScore} 分；二、计算题 ${result.calcCount} 题 × ${result.calcUnitScore} 分 = ${result.calcCount * result.calcUnitScore} 分）。范围严格限定谢希仁第 9 版第 1～5 章考纲（不含 4.7～4.9 与码分复用）。`,
    '',
    `## 一、单项选择题（共 ${result.mcqCount} 题，每题 ${result.mcqUnitScore} 分，共 ${result.mcqCount * result.mcqUnitScore} 分）`,
    '',
  ];

  mcqs.forEach((q, idx) => {
    lines.push(`**${idx + 1}.**（${result.mcqUnitScore}分）${q.stemMarkdown}`);
    lines.push('');
    q.options.forEach((o) => {
      lines.push(`- **${o.key}.** ${o.text}`);
    });
    lines.push('');
  });

  lines.push(`## 二、计算题（共 ${result.calcCount} 题，每题 ${result.calcUnitScore} 分，共 ${result.calcCount * result.calcUnitScore} 分）`);
  lines.push('');

  calcs.forEach((q, idx) => {
    lines.push(`### 计算题 ${idx + 1}（全卷第 ${result.mcqCount + idx + 1} 题 · ${result.calcUnitScore}分）`);
    lines.push('');
    lines.push(q.stemMarkdown);
    lines.push('');
  });

  lines.push('---');
  lines.push('');
  lines.push('## 参考答案与解析');
  lines.push('');
  lines.push('### 一、单项选择题答案');
  lines.push('');
  lines.push(
    mcqs
      .map((q, idx) => `${idx + 1}. **${q.answerKeys?.join('') ?? '见解析'}**`)
      .join(' ｜ '),
  );
  lines.push('');
  lines.push('### 二、计算题参考解答');
  lines.push('');
  calcs.forEach((q, idx) => {
    lines.push(`#### 计算题 ${idx + 1}（全卷第 ${result.mcqCount + idx + 1} 题 · ${result.calcUnitScore}分）`);
    lines.push('');
    lines.push(q.answerMarkdown);
    lines.push('');
  });

  return lines.join('\n');
}
