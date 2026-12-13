export interface ShuffledOption<T> {
  displayKey: string;
  origKey: string;
  item: T;
  wasShuffled: boolean;
}

const DISPLAY_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const CROSS_REF_RE = /(?:[A-E]\s*[、和与及/]\s*[A-E]|选\s*[A-E]|仅\s*[A-E]|除\s*[A-E]|同\s*[A-E])/;
const PIN_LAST_RE = /^(?:以上|上述|全[都部]?(?:对|错|正确|不对|选)|均(?:对|错|正确|不对|不是|是))/;

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function permuteIndices(length: number, seedStr: string): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  const rand = mulberry32(hashString(seedStr));
  for (let i = length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function sameOrder(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Deterministically shuffles options per (sessionSeed, questionKey, attemptNumber),
 * guaranteeing a non-identity order and a different order from the previous attempt
 * whenever >= 3 shuffleable choices exist.
 *
 * - Skips True/False (<= 2 options or `isTrueFalse`).
 * - Skips questions whose options explicitly cross-reference letters (e.g. "A和B").
 * - Pins "以上都对/以上都不对" catch-all options at the end while shuffling preceding choices.
 */
export function buildShuffledOptions<T>(
  options: T[],
  getOrigKey: (opt: T) => string,
  getText: (opt: T) => string,
  opts: {
    enabled: boolean;
    isTrueFalse?: boolean;
    sessionSeed: number;
    questionKey: string;
    attemptNo: number;
  },
): ShuffledOption<T>[] {
  const identity = (): ShuffledOption<T>[] =>
    options.map((item, idx) => ({
      displayKey: getOrigKey(item) || DISPLAY_LETTERS[idx] || String(idx + 1),
      origKey: getOrigKey(item),
      item,
      wasShuffled: false,
    }));

  if (!opts.enabled || opts.isTrueFalse || options.length < 3) {
    return identity();
  }

  // Skip if any option explicitly cross-references option letters like "A和B"
  for (const item of options) {
    if (CROSS_REF_RE.test(getText(item))) {
      return identity();
    }
  }

  // Detect trailing "以上..." catch-all option(s) to pin at the bottom
  let shuffleCount = options.length;
  while (shuffleCount > 0 && PIN_LAST_RE.test(getText(options[shuffleCount - 1]).trim())) {
    shuffleCount -= 1;
  }
  if (shuffleCount < 2) {
    return identity();
  }

  const identityIdx = Array.from({ length: shuffleCount }, (_, i) => i);
  const baseKey = `${opts.sessionSeed}::${opts.questionKey}`;

  const computeForAttempt = (attempt: number, prevOrder?: number[]): number[] => {
    for (let salt = 0; salt < 12; salt += 1) {
      const candidate = permuteIndices(
        shuffleCount,
        `${baseKey}::a${attempt}${salt > 0 ? `::s${salt}` : ''}`,
      );
      if (sameOrder(candidate, identityIdx)) continue;
      if (prevOrder && shuffleCount >= 3 && sameOrder(candidate, prevOrder)) continue;
      return candidate;
    }
    // Fallback deterministic cyclic rotation guaranteeing change
    const shift = ((attempt % (shuffleCount - 1)) + 1) % shuffleCount;
    return identityIdx.map((_, i) => (i + shift) % shuffleCount);
  };

  let prevOrder: number[] | undefined;
  if (opts.attemptNo > 0) {
    prevOrder = computeForAttempt(opts.attemptNo - 1);
  }
  const chosen = computeForAttempt(opts.attemptNo, prevOrder);

  const fullIndices = [
    ...chosen,
    ...Array.from({ length: options.length - shuffleCount }, (_, i) => shuffleCount + i),
  ];

  const changed = !sameOrder(
    fullIndices,
    Array.from({ length: options.length }, (_, i) => i),
  );

  return fullIndices.map((origIdx, visualIdx) => {
    const item = options[origIdx];
    return {
      displayKey: DISPLAY_LETTERS[visualIdx] || getOrigKey(item),
      origKey: getOrigKey(item),
      item,
      wasShuffled: changed,
    };
  });
}

export function mapOrigKeysToDisplay<T>(
  origKeys: string[] | undefined,
  shuffled: ShuffledOption<T>[],
): string[] {
  if (!origKeys || origKeys.length === 0) return [];
  const origSet = new Set(origKeys);
  return shuffled
    .filter((s) => origSet.has(s.origKey))
    .map((s) => s.displayKey);
}

/**
 * Format a compact human-readable mapping summary when options are shuffled,
 * e.g. "当前 A←原C · B←原A · C←原D · D←原B".
 */
export function formatShuffleMappingSummary<T>(shuffled: ShuffledOption<T>[]): string {
  if (!shuffled.some((s) => s.wasShuffled)) return '';
  return shuffled.map((s) => `${s.displayKey}←原${s.origKey}`).join(' · ');
}

function remapLettersInToken(
  token: string,
  origToDisplay: Map<string, string>,
  sortPureCombo = false,
): string {
  const lettersOnly = token.replace(/[^A-H]/g, '');
  if (!lettersOnly) return token;
  // Require every uppercase letter in this candidate token to be a valid option key
  for (const ch of lettersOnly) {
    if (!origToDisplay.has(ch)) return token;
  }
  // Pure contiguous multi-choice combo (e.g. "ABD", "ABCD") -> map & sort alphabetically
  if (sortPureCombo && /^[A-H]{2,6}$/.test(token)) {
    return Array.from(token)
      .map((ch) => origToDisplay.get(ch) ?? ch)
      .sort()
      .join('');
  }
  return token.replace(/[A-H]/g, (ch) => origToDisplay.get(ch) ?? ch);
}

function remapSingleProseSegment(
  segment: string,
  origToDisplay: Map<string, string>,
): string {
  // Single-pass simultaneous alternation prevents double-swaps (e.g. A->B then B->C)
  // and ONLY touches explicit option-referring contexts (protecting C类, C/S, 主机A/B, 64 B, C=W log2(...)).
  const optionRe = new RegExp(
    [
      // 1. Checkmark / cross bracketed answer tags: ✅【ABCD】, ✅【A + B + C】, ✅【全选 ABCD】, ❌【C】, ✅【A（...）+ B（...）】
      String.raw`(?<bracketTag>[✅❌]\s*(?:\*\*)?\s*【[^】\n]+】)`,
      // 2. Answer label + key(s): 参考答案：**C**, **标准答案**：**A**, 答案：B, 正确答案：A, 答案为 C
      String.raw`(?<ansPre>(?:参考答案|标准答案|正确答案|官方答案|原题答案|标答|答案)\s*(?:\*\*|\*)?\s*(?:[：:]|为|是)\s*(?:\*\*|\*|\x60)?)(?<ansKeys>[A-H](?:(?:\s*[、，,和与及/+]\s*|[A-H])*[A-H])?)(?![A-Za-z0-9_]|(?:\s*(?:类|站|端|机)))`,
      // 3. Selection / exclusion verbs + key(s): 选 **B**, 故选 C, 必然选择 C, 全选 ABCD, 排除 A/C/D, 故含 C
      String.raw`(?<verbPre>(?:因此选|所以选|故选|应选|全选|单选|多选|故含|不选|漏选|误选|排除|选择|选)\s*(?:\*\*|\*|\x60)?)(?<verbKeys>[A-H](?:\s*[、，,和与及/+]\s*[A-H]|[A-H])*)(?!\s*/\s*S\b)(?![A-Za-z0-9_]|(?:\s*(?:类|站|端|机|向|到|把|发|收)))`,
      // 4. Explicit noun before key(s): 选项 C, 匹配项 A、B、C, 干扰项 A/B, 选项 C/D/E
      String.raw`(?<optPre>(?:选项|匹配项|干扰项|候选项)\s*(?:\*\*|\*|\x60)?)(?<optKeys>[A-H](?:\s*[、，,和与及/+]\s*[A-H])*)(?![A-Za-z0-9_]|(?:\s*类))`,
      // 5. Explicit noun after key(s): C 项, A、B、D 项, A 选项
      String.raw`(?<![A-Za-z0-9_类机站端])(?<postKeys>(?:\*\*|\*|\x60)?[A-H](?:\*\*|\*|\x60)?(?:\s*[、，,和与及/+]\s*(?:\*\*|\*|\x60)?[A-H](?:\*\*|\*|\x60)?)*)(?<postSuf>\s*(?:选项|项))`,
      // 6. Per-option line/bullet starter: "• A（0.0.0.0/0）：", "- B 正确：", "- A、B、C 均...", "A: 1111...", "A 错误："
      String.raw`(?<lineStart>(?:^|\n)[ \t]*(?:(?:[-*•·]|[①②③④⑤])\s*)?(?:\*\*|\*|\x60)?)(?<lineKeys>[A-H](?:\s*[、，,和与及/+]\s*[A-H])*)(?<lineBold>(?:\*\*|\*|\x60)?)(?=\s*(?:[：:.、)）]|（(?![^）\n]*(?:Byte|字节|比特|类))|正确|错误|不对|是对|错[：:，,。；;]|对[：:，,。；;]|均|准确|混入|说法|描述|属于|符合|不符|是\s))`,
      // 6b. Inline enumerated option with parenthetical description: "与 C（HFC...）", "前缀最长的 C（8.1.0.0/16）", "、F（Ethernet SNAP）"
      String.raw`(?<midPre>(?:[、，,；;与和及的]|选择|选|为|是)\s*)(?<midKey>[A-H])(?=\s*（(?![^）\n]*(?:Byte|字节|比特|类)))`,
      // 7. Inline verdict clauses: "故 B、D 错", "故 B 落败", "C 说反了", "A 正确", "B 错误", "A、B、C 准确无误", "C 混入了 BGP", "D 是 CDMA"
      String.raw`(?<![A-Za-z0-9_类机站端])(?<verBold1>(?:\*\*|\*)?)(?<verKeys>[A-H](?:\s*[、，,/]\s*[A-H])*)(?<verBold2>(?:\*\*|\*)?)(?=\s*(?:正确|错误|不对|是对的|错[，,。：:；;）)]|对[，,。：:；;）)]|说反了|落败|淘汰|入选|胜出|当选|均完全|准确无误|混入了|说法错误|说法正确|是\s*(?:FDM|TDM|STDM|WDM|CDMA|OFDM|TCP|UDP|RIP|OSPF|BGP)))`,
      // 7b. Parenthesized single option reference: "MAC 地址（C）", "UDP 520（C）" (protecting 字节（B）/ 主机（A）)
      String.raw`(?<!字节|比特|主机|站点|路由器|工作站|节点|原卷)(?<parenPre>[（(]\s*)(?<parenKey>[A-H])(?<parenPost>\s*[）)])`,
      // 8. Slash-separated >=2 option keys (e.g. A/B/C/E, excluding C/S, A/D, D/A)
      String.raw`(?<![A-Za-z0-9_/])(?<slashKeys>[A-H](?:/[A-H]){1,5})(?![A-Za-z0-9_/])`,
      // 9. Standalone answer-only line (e.g. "\nC" or "\nABCD")
      String.raw`(?<soloPre>(?:^|\n)[ \t]*(?:\*\*|\*|\x60)?)(?<soloKeys>[A-H]{1,5})(?<soloPost>(?:\*\*|\*|\x60)?)(?=[ \t]*(?:\n|$))`,
    ].join('|'),
    'g',
  );

  return segment.replace(optionRe, (...args) => {
    const full = args[0] as string;
    const groups = args[args.length - 1] as Record<string, string | undefined>;

    if (groups.bracketTag) {
      const inner = groups.bracketTag;
      // Remap pure option-letter bracket blocks like ✅【ABCD】, ✅【A + B + C】, ✅【全选 ABCD】, ❌【C】
      if (/^[✅❌]\s*(?:\*\*)?\s*【\s*(?:全选\s*)?[A-H](?:\s*[+、，,/]\s*[A-H]|[A-H])*\s*】$/.test(inner)) {
        return inner.replace(
          /(【\s*(?:全选\s*)?)([A-H](?:\s*[+、，,/]\s*[A-H]|[A-H])*)(?=\s*】)/,
          (_, pre: string, keys: string) =>
            `${pre}${remapLettersInToken(keys, origToDisplay, true)}`,
        );
      }
      // Remap structured option-letter+explanation blocks like ✅【A（确保最后ACK...）+ B（清空...）】
      if (/^[✅❌]\s*(?:\*\*)?\s*【\s*[A-H]\s*[（(]/.test(inner)) {
        return inner.replace(
          /(【\s*|\+\s*)([A-H])(?=\s*[（(])/g,
          (_, pre: string, ch: string) => `${pre}${origToDisplay.get(ch) ?? ch}`,
        );
      }
      return full;
    }

    if (groups.ansKeys) {
      return `${groups.ansPre ?? ''}${remapLettersInToken(groups.ansKeys, origToDisplay, true)}`;
    }
    if (groups.verbKeys) {
      return `${groups.verbPre ?? ''}${remapLettersInToken(groups.verbKeys, origToDisplay, true)}`;
    }
    if (groups.optKeys) {
      return `${groups.optPre ?? ''}${remapLettersInToken(groups.optKeys, origToDisplay, true)}`;
    }
    if (groups.postKeys) {
      return `${remapLettersInToken(groups.postKeys, origToDisplay, false)}${groups.postSuf ?? ''}`;
    }
    if (groups.lineKeys) {
      return `${groups.lineStart ?? ''}${remapLettersInToken(groups.lineKeys, origToDisplay, false)}${groups.lineBold ?? ''}`;
    }
    if (groups.midKey) {
      return `${groups.midPre ?? ''}${origToDisplay.get(groups.midKey) ?? groups.midKey}`;
    }
    if (groups.verKeys) {
      return `${groups.verBold1 ?? ''}${remapLettersInToken(groups.verKeys, origToDisplay, false)}${groups.verBold2 ?? ''}`;
    }
    if (groups.parenKey) {
      return `${groups.parenPre ?? ''}${origToDisplay.get(groups.parenKey) ?? groups.parenKey}${groups.parenPost ?? ''}`;
    }
    if (groups.slashKeys) {
      if (groups.slashKeys === 'A/D' || groups.slashKeys === 'D/A') return full;
      return remapLettersInToken(groups.slashKeys, origToDisplay, false);
    }
    if (groups.soloKeys) {
      return `${groups.soloPre ?? ''}${remapLettersInToken(groups.soloKeys, origToDisplay, true)}${groups.soloPost ?? ''}`;
    }
    return full;
  });
}

/**
 * Reorder consecutive single-option explanation bullet/list lines into displayed A -> B -> C -> D order
 * after letters have been remapped, so per-option breakdowns match the visual option cards top-to-bottom.
 */
function reorderPerOptionLines(
  markdown: string,
  validDisplayKeys: Set<string>,
): string {
  const lines = markdown.split('\n');
  const getLeadingOptionKey = (line: string): string | null => {
    // Matches lines like "• C（0.0.0.0/0）：...", "- ❌【D】：...", "- B 正确：...", "C: 1111..."
    const m = line.match(
      /^[ \t]*(?:[-*•·]\s*)?(?:[✅❌]\s*(?:\*\*)?\s*【\s*)?(?:\*\*|\*|\x60)?([A-H])(?:\*\*|\*|\x60)?(?:\s*】)?(?=\s*(?:[：:.、)）]|（(?![^）\n]*(?:Byte|字节|比特|类))|正确|错误|不对|是对|错[：:，,。；;]|对[：:，,。；;]|混入|是\s))/,
    );
    if (!m) return null;
    const key = m[1];
    if (!validDisplayKeys.has(key)) return null;
    // Do not treat multi-option lines like "- A、B、C 均..." as single-option sortable items
    if (/^[ \t]*(?:[-*•·]\s*)?(?:\*\*|\*)?[A-H]\s*[、，,和与及/+]\s*[A-H]/.test(line)) {
      return null;
    }
    return key;
  };

  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const firstKey = getLeadingOptionKey(lines[i]);
    if (!firstKey) {
      out.push(lines[i]);
      i += 1;
      continue;
    }
    const run: Array<{ key: string; line: string }> = [{ key: firstKey, line: lines[i] }];
    const seen = new Set<string>([firstKey]);
    let j = i + 1;
    while (j < lines.length) {
      const k = getLeadingOptionKey(lines[j]);
      if (!k || seen.has(k)) break;
      seen.add(k);
      run.push({ key: k, line: lines[j] });
      j += 1;
    }
    if (run.length >= 2) {
      run.sort((a, b) => a.key.localeCompare(b.key));
      for (const item of run) out.push(item.line);
    } else {
      out.push(lines[i]);
    }
    i = j;
  }
  return out.join('\n');
}

/**
 * Context-safely remap option letters inside answer explanations / walkthrough markdown
 * so that all option references match the currently shuffled option display keys
 * without corrupting LaTeX formulas, code spans, "原卷选项" notes, or networking terms
 * (C类地址, C/S, 主机A/B, 64 B, C = W log2(1+S/N)).
 */
export function remapOptionLettersInMarkdown<T>(
  markdown: string,
  shuffled: ShuffledOption<T>[],
): string {
  if (!markdown || !shuffled.some((s) => s.wasShuffled)) {
    return markdown;
  }

  const origToDisplay = new Map<string, string>();
  const validDisplayKeys = new Set<string>();
  for (const s of shuffled) {
    const o = s.origKey.trim().toUpperCase();
    const d = s.displayKey.trim().toUpperCase();
    if (o && d) {
      origToDisplay.set(o, d);
      validDisplayKeys.add(d);
    }
  }
  if (origToDisplay.size < 2) return markdown;

  // Split markdown into protected spans (fenced code, math, explicit "原卷..." archival references, inline code)
  // vs normal prose segments.
  const protectedRe =
    /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\$[^$\n]+?\$|[（(]?\s*原卷(?:选项|标答|答案)?\s*[：:]?\s*(?:\*\*|\*|\x60)?[A-H]{1,5}(?:\*\*|\*|\x60)?\s*[）)]?|\x60[^\x60\n]+\x60)/g;

  const parts: string[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = protectedRe.exec(markdown)) !== null) {
    if (m.index > lastIdx) {
      parts.push(remapSingleProseSegment(markdown.slice(lastIdx, m.index), origToDisplay));
    }
    parts.push(m[0]);
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < markdown.length) {
    parts.push(remapSingleProseSegment(markdown.slice(lastIdx), origToDisplay));
  }

  const remapped = parts.join('');
  return reorderPerOptionLines(remapped, validDisplayKeys);
}
