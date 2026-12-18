import type { MockQuestion } from '../types';

export type BankEdition = 'compact' | 'full';
export type CompactDeckId = 'all' | 'mcq' | 'starredCalc' | 'realBig' | 'compose' | 'review';
export type CompactChapterFilter = 'all' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6';
export type CompactKindFilter = 'all' | 'mcq' | 'big';

export interface CompactExamBankData {
  /** Curated, deduplicated Ch1–Ch6+ (incl. Ch7–9, 4.7–4.9, CDMA) pure single-choice MCQs */
  mcqQuestions: MockQuestion[];
  /** All 34 teacher-starred textbook exercises (including Ch2 CDMA 2-16) */
  starredCalcQuestions: MockQuestion[];
  /** GDUT Real Exam A + classic calculation + restored Ch6–9 / 4.7–4.9 / CDMA big problems */
  realBigQuestions: MockQuestion[];
  /** Unified deduplicated compact pool covering all chapters and restored topics */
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
    restoredMcq: number;
  };
}

/**
 * Representative calculation & comprehensive problems from `studyData.json` that do NOT overlap
 * with the 34 teacher-starred textbook exercises (covers Nyquist 16-level, CDMA 4-station decoding,
 * CSMA/CD 7-node backoff, IPv4 fragmentation, CIDR block analysis, TCP seq/ack 6 mini-questions,
 * and Ch6 DNS/HTTP/FTP/Socket full chain).
 */
const EXTRA_CLASSIC_BIG_IDS = new Set<string>([
  'REAL-tb-calc-t201',
  'REAL-tb-calc-cdma',
  'REAL-tb-calc-csmacd-all',
  'REAL-tb-calc-frag',
  'REAL-tb-calc-cidr10',
  'REAL-tb-calc-tcp-seq-all',
  'REAL-tb-calc-ch6',
]);

const RESTORED_EXT_MCQ_RE =
  /CDMA|码分|码片|ADSL|IPv6|多播|组播|IGMP|VPN|虚拟专用网|NAT|NAPT|MPLS|SDN|任播|私有.*地址|RFC1918/i;

/**
 * Build the streamlined high-yield Compact Exam Bank with zero duplicate dedupeKeys
 * covering ALL chapters (Ch1–Ch6, Ch7–Ch9 security/media/wireless, Ch4 4.7–4.9, Ch2 CDMA).
 */
export function buildCompactExamBank(
  realQuestions: MockQuestion[],
  allExtraDatasetQuestions: MockQuestion[],
  mockQuestions: MockQuestion[] = [],
): CompactExamBankData {
  const seenMcq = new Set<string>();
  const mcqQuestions: MockQuestion[] = [];

  const pushUniqueMcq = (list: MockQuestion[]): number => {
    let added = 0;
    for (const q of list) {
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

  // 6. All restored Ch6–Ch9, 4.7–4.9, and CDMA unique single-choice MCQs (408 + PPT gap + extra banks + 60 mock papers)
  let restoredMcq = 0;
  restoredMcq += pushUniqueMcq(
    allExtraDatasetQuestions.filter(
      (q) =>
        q.sourceBankId === 'kaoyan-408-mcq' &&
        (q.chapterId === 'ch6' || RESTORED_EXT_MCQ_RE.test(q.stemMarkdown)),
    ),
  );
  restoredMcq += pushUniqueMcq(
    allExtraDatasetQuestions.filter(
      (q) =>
        q.sourceBankId === 'ppt-gap' &&
        (q.chapterId === 'ch6' || RESTORED_EXT_MCQ_RE.test(q.stemMarkdown)),
    ),
  );
  restoredMcq += pushUniqueMcq(
    allExtraDatasetQuestions.filter(
      (q) => q.chapterId === 'ch6' || RESTORED_EXT_MCQ_RE.test(q.stemMarkdown),
    ),
  );
  restoredMcq += pushUniqueMcq(
    mockQuestions.filter(
      (q) => q.chapterId === 'ch6' || RESTORED_EXT_MCQ_RE.test(q.stemMarkdown),
    ),
  );

  // 7. All 34 teacher-starred textbook exercises (CDMA STAR-09 included)
  const seenBig = new Set<string>(seenMcq);
  const seenRelProb = new Set<string>();
  const starredCalcQuestions: MockQuestion[] = [];
  for (const q of allExtraDatasetQuestions) {
    if (q.paperId !== -35 || q.id.startsWith('STAR-PPT9-')) continue;
    if (seenBig.has(q.dedupeKey)) continue;
    seenBig.add(q.dedupeKey);
    if (q.relatedProblemId) seenRelProb.add(q.relatedProblemId);
    starredCalcQuestions.push(q);
  }

  // 8. GDUT Real Exam A (10) + 7 classic calculation problems (incl. Ch6 full chain & CDMA)
  //    + restored Ch6 PPT (ppt-06), Ch7–9 PPT (ppt-sup-79), and 9th-ed T4(4.7–4.9)/T6–T9 official solutions
  const realBigQuestions: MockQuestion[] = [];
  const pushBig = (q: MockQuestion) => {
    if (seenBig.has(q.dedupeKey)) return;
    if (q.relatedProblemId && seenRelProb.has(q.relatedProblemId)) return;
    seenBig.add(q.dedupeKey);
    if (q.relatedProblemId) seenRelProb.add(q.relatedProblemId);
    realBigQuestions.push(q);
  };

  for (const q of realQuestions) {
    const isExamA = q.id.startsWith('REAL-exam-a-');
    const isExtraClassic = EXTRA_CLASSIC_BIG_IDS.has(q.id);
    if (!isExamA && !isExtraClassic) continue;
    pushBig(q);
  }
  for (const q of allExtraDatasetQuestions) {
    const isRestoredBig =
      q.sourceBankId === 'ppt-06' ||
      q.sourceBankId === 'ppt-sup-79' ||
      (q.sourceBankId === 'kaoyan-sol-9ed' &&
        (q.chapterId === 'ch6' || /^SOL9-T4-4[0-5]$/.test(q.id)));
    if (!isRestoredBig) continue;
    pushBig(q);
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
      restoredMcq,
    },
  };
}
