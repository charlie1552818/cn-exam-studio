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
