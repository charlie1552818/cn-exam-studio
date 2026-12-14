import type { MockQuestion } from '../types';

export type BankEdition = 'compact' | 'full';
export type CompactDeckId = 'all' | 'mcq' | 'starredCalc' | 'realBig' | 'compose' | 'review';
export type CompactChapterFilter = 'all' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';
export type CompactKindFilter = 'all' | 'mcq' | 'big';

export interface CompactExamBankData {
  /** 85 curated, deduplicated Ch1–Ch5 pure single-choice MCQs */
  mcqQuestions: MockQuestion[];
  /** 33 teacher-starred Ch1–Ch5 textbook exercises (CDMA 2-16 excluded) */
  starredCalcQuestions: MockQuestion[];
  /** 15 GDUT Real Exam A + non-overlapping high-ROI calculation classics */
  realBigQuestions: MockQuestion[];
  /** Unified deduplicated compact pool (~133 questions total) */
  allQuestions: MockQuestion[];
  /** Fast membership lookup by dedupeKey */
  dedupeKeySet: Set<string>;
  /** Breakdown counts for UI badges */
  counts: {
    total: number;
    mcq: number;
    starredCalc: number;
    realBig: number;
    ppt9Mcq: number;
    realPptMcq: number;
    classMcq: number;
    tcpSeqMcq: number;
    csmaMcq: number;
  };
}

/**
 * 5 high-ROI representative calculation problems from `studyData.json` that do NOT overlap
 * with the 33 teacher-starred textbook exercises (covers Nyquist 16-level, CSMA/CD 7-node
 * backoff, IPv4 fragmentation, CIDR block analysis, and TCP seq/ack 6 mini-questions).
 */
const EXTRA_CLASSIC_BIG_IDS = new Set<string>([
  'REAL-tb-calc-t201',
  'REAL-tb-calc-csmacd-all',
  'REAL-tb-calc-frag',
  'REAL-tb-calc-cidr10',
  'REAL-tb-calc-tcp-seq-all',
]);

/** Teacher-starred textbook exercise excluded per exam syllabus (Ch2 CDMA 码分复用) */
const EXCLUDED_SYLLABUS_IDS = new Set<string>(['STAR-09', 'REAL-tb-calc-t216']);

function isExcludedBySyllabus(q: MockQuestion): boolean {
  if (q.chapterId === 'ch6') return true;
  if (EXCLUDED_SYLLABUS_IDS.has(q.id)) return true;
  if (q.relatedProblemId === 'tb-calc-t216') return true;
  return false;
}

/**
 * Build the streamlined high-yield Compact Exam Bank (~133 unique Ch1–Ch5 questions,
 * ~96% smaller than the 3,692-question full archive) with zero duplicate dedupeKeys
 * and strict syllabus compliance (no Ch6, no 4.7/4.9, no CDMA).
 */
export function buildCompactExamBank(
  realQuestions: MockQuestion[],
  allExtraDatasetQuestions: MockQuestion[],
): CompactExamBankData {
  const seenMcq = new Set<string>();
  const mcqQuestions: MockQuestion[] = [];

  const pushUniqueMcq = (list: MockQuestion[]): number => {
    let added = 0;
    for (const q of list) {
      if (isExcludedBySyllabus(q)) continue;
      if (!q.answerKeys || q.answerKeys.length === 0) continue;
      if (q.type !== '单选题') continue;
      if (seenMcq.has(q.dedupeKey)) continue;
      seenMcq.add(q.dedupeKey);
      mcqQuestions.push(q);
      added += 1;
    }
    return added;
  };

  // 1. 51 teacher-starred 9th-edition PPT key-page MCQs
  const ppt9Mcq = pushUniqueMcq(
    allExtraDatasetQuestions.filter(
      (q) => q.paperId === -35 && q.id.startsWith('STAR-PPT9-'),
    ),
  );

  // 2. 7 classroom PPT original MCQs (unit conv, 5-layer encap, TDM, PPP IP, subnet, LPM)
  const realPptMcq = pushUniqueMcq(
    realQuestions.filter((q) => q.id.startsWith('REAL-ppt-mcq-')),
  );

  // 3. 11 live class-transcript high-yield correction MCQs (CLS-2026-*)
  const classMcq = pushUniqueMcq(
    allExtraDatasetQuestions.filter((q) => q.id.startsWith('CLS-2026-')),
  );

  // 4. 8 core TCP seq/ack mini-MCQs (TCPSEQ-01..08)
  const tcpSeqMcq = pushUniqueMcq(
    allExtraDatasetQuestions.filter((q) => /^TCPSEQ-0[1-8]$/.test(q.id)),
  );

  // 5. 8 core CSMA/CD collision & backoff MCQs (CSMACD-01..08)
  const csmaMcq = pushUniqueMcq(
    allExtraDatasetQuestions.filter((q) => /^CSMACD-0[1-8]$/.test(q.id)),
  );

  // 6. 33 teacher-starred Ch1–Ch5 textbook exercises (CDMA STAR-09 filtered out)
  const seenBig = new Set<string>(seenMcq);
  const seenRelProb = new Set<string>();
  const starredCalcQuestions: MockQuestion[] = [];
  for (const q of allExtraDatasetQuestions) {
    if (q.paperId !== -35 || q.id.startsWith('STAR-PPT9-')) continue;
    if (isExcludedBySyllabus(q)) continue;
    if (seenBig.has(q.dedupeKey)) continue;
    seenBig.add(q.dedupeKey);
    if (q.relatedProblemId) seenRelProb.add(q.relatedProblemId);
    starredCalcQuestions.push(q);
  }

  // 7. 15 GDUT Real Exam A (10) + 5 non-overlapping classic calculation problems
  const realBigQuestions: MockQuestion[] = [];
  for (const q of realQuestions) {
    if (isExcludedBySyllabus(q)) continue;
    const isExamA = q.id.startsWith('REAL-exam-a-');
    const isExtra5 = EXTRA_CLASSIC_BIG_IDS.has(q.id);
    if (!isExamA && !isExtra5) continue;
    if (seenBig.has(q.dedupeKey)) continue;
    if (q.relatedProblemId && seenRelProb.has(q.relatedProblemId)) continue;
    seenBig.add(q.dedupeKey);
    if (q.relatedProblemId) seenRelProb.add(q.relatedProblemId);
    realBigQuestions.push(q);
  }

  const allQuestions: MockQuestion[] = [
    ...mcqQuestions,
    ...starredCalcQuestions,
    ...realBigQuestions,
  ];
  const dedupeKeySet = new Set<string>(allQuestions.map((q) => q.dedupeKey));

  return {
    mcqQuestions,
    starredCalcQuestions,
    realBigQuestions,
    allQuestions,
    dedupeKeySet,
    counts: {
      total: allQuestions.length,
      mcq: mcqQuestions.length,
      starredCalc: starredCalcQuestions.length,
      realBig: realBigQuestions.length,
      ppt9Mcq,
      realPptMcq,
      classMcq,
      tcpSeqMcq,
      csmaMcq,
    },
  };
}
