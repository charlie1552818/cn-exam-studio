export interface ParsedPptChip {
  docFile: string;
  slideNum: number;
  label: string;
}

const DECK_MAP: Record<string, string> = {
  '01.pptx': '01.pptx',
  '02.pptx': '02.pptx',
  '03.pptx': '03.pptx',
  '04.pptx': '04.pptx',
  '05.pptx': '05.pptx',
  '06.pptx': '06.pptx',
  '复习(2).pptx': '复习(2).pptx',
};

const CHAPTER_TO_DECK: Record<string, string> = {
  ch1: '01.pptx',
  ch2: '02.pptx',
  ch3: '03.pptx',
  ch4: '04.pptx',
  ch5: '05.pptx',
  ch6: '06.pptx',
};

/**
 * Parse strings like:
 *   "复习(2).pptx S245–S251 · 05.pptx S150–S166"
 *   "04.pptx S164 · 复习(2).pptx S130–S135"
 *   "02.pptx 传输媒体 · 03.pptx 交换机 · 04.pptx IP/NAT/子网"
 * into concrete clickable PPT slide locators.
 */
export function parsePptRefChips(refText: string, chapterId: string): ParsedPptChip[] {
  const chips: ParsedPptChip[] = [];
  const seen = new Set<string>();

  // Match deck filename followed by optional S<num>
  const re = /(复习\(2\)\.pptx|0[1-6]\.pptx)(?:\s*S(\d+)(?:[–-](?:S)?(\d+))?)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(refText)) !== null) {
    const docFile = DECK_MAP[m[1]];
    if (!docFile) continue;
    const slideNum = m[2] ? parseInt(m[2], 10) : 1;
    const rangeEnd = m[3] ? `~${parseInt(m[3], 10)}` : '';
    const key = `${docFile}:${slideNum}`;
    if (seen.has(key)) continue;
    seen.add(key);
    chips.push({
      docFile,
      slideNum,
      label: m[2] ? `${docFile} 第${slideNum}${rangeEnd}页` : `${docFile} 首页`,
    });
  }

  if (chips.length === 0) {
    const fallbackDeck = CHAPTER_TO_DECK[chapterId] ?? '复习(2).pptx';
    chips.push({
      docFile: fallbackDeck,
      slideNum: 1,
      label: `${fallbackDeck} 第1页`,
    });
  }

  return chips.slice(0, 3);
}
