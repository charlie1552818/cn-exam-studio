import katex from 'katex';

export type InlineToken =
  | { kind: 'text'; val: string }
  | { kind: 'bold'; val: string }
  | { kind: 'code'; val: string }
  | { kind: 'math'; val: string; display: boolean; isFormula: boolean };

const LATEX_HTML_CACHE = new Map<string, string>();
const MAX_CACHE_SIZE = 16000;

const CJK_RE = /[\u4e00-\u9fff]/;
const CJK_CONTEXT_RE = /[\u4e00-\u9fff，。；：！？、（）【】《》「」“”‘’—·～]/;

const GREEK_MAP: Record<string, string> = {
  τ: '\\tau',
  μ: '\\mu',
  α: '\\alpha',
  β: '\\beta',
  γ: '\\gamma',
  δ: '\\delta',
  ε: '\\varepsilon',
  η: '\\eta',
  θ: '\\theta',
  λ: '\\lambda',
  ν: '\\nu',
  π: '\\pi',
  ρ: '\\rho',
  σ: '\\sigma',
  φ: '\\varphi',
  ω: '\\omega',
  Δ: '\\Delta',
  Σ: '\\Sigma',
  Ω: '\\Omega',
};

const KNOWN_TEXT_VARS = new Set([
  'RTT',
  'RTO',
  'MSS',
  'MTU',
  'TTL',
  'BER',
  'SNR',
  'cwnd',
  'rwnd',
  'awnd',
  'ssthresh',
  'seq',
  'ack',
  'SYN',
  'ACK',
  'FIN',
  'RST',
  'Baud',
  'bit',
  'Byte',
  'bytes',
  'Kbps',
  'Mbps',
  'Gbps',
  'GBps',
  'MBps',
  'KBps',
  'kbps',
  'bps',
  'Mbit',
  'Gbit',
  'kbit',
  'Kbit',
  'GHz',
  'MHz',
  'kHz',
  'KHz',
  'Hz',
  'GB',
  'MB',
  'KB',
  'TB',
  'ms',
  'ns',
  'us',
  'km',
  'dB',
]);

/**
 * Normalize Unicode math symbols and bare CJK runs inside an explicit or auto-generated LaTeX string
 * so KaTeX renders uniform Computer Modern symbols and crisp PingFang CJK inside \text{...}.
 */
export function normalizeTexInput(raw: string): string {
  let s = raw.trim();
  if (!s) return s;

  s = s
    .replace(/×/g, ' \\times ')
    .replace(/÷/g, ' \\div ')
    .replace(/≤/g, ' \\le ')
    .replace(/≥/g, ' \\ge ')
    .replace(/≠/g, ' \\neq ')
    .replace(/≈/g, ' \\approx ')
    .replace(/±/g, ' \\pm ')
    .replace(/∈/g, ' \\in ')
    .replace(/⇒/g, ' \\Rightarrow ')
    .replace(/→/g, ' \\to ')
    .replace(/←/g, ' \\leftarrow ')
    .replace(/…/g, ' \\dots ')
    .replace(/·/g, ' \\cdot ')
    .replace(/−/g, '-')
    .replace(/∞/g, ' \\infty ');

  s = s.replace(/[τμαβγδεηθλνπρσωφΔΣΩ]/g, (ch) => {
    const cmd = GREEK_MAP[ch];
    return cmd ? `${cmd} ` : ch;
  });

  // Wrap bare CJK runs (not already inside \text{...} / \mbox{...} / \textrm{...}) in \text{...}
  if (CJK_RE.test(s)) {
    let out = '';
    let i = 0;
    let inTextDepth = 0;
    const braceStack: boolean[] = [];

    while (i < s.length) {
      if (
        s.startsWith('\\text{', i) ||
        s.startsWith('\\mbox{', i) ||
        s.startsWith('\\textrm{', i)
      ) {
        const openIdx = s.indexOf('{', i);
        out += s.slice(i, openIdx + 1);
        braceStack.push(true);
        inTextDepth += 1;
        i = openIdx + 1;
        continue;
      }
      const ch = s[i];
      if (ch === '\\' && i + 1 < s.length) {
        out += s.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === '{') {
        braceStack.push(false);
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '}') {
        const wasText = braceStack.pop();
        if (wasText) inTextDepth = Math.max(0, inTextDepth - 1);
        out += ch;
        i += 1;
        continue;
      }
      if (inTextDepth === 0 && CJK_RE.test(ch)) {
        let j = i + 1;
        while (j < s.length && (CJK_RE.test(s[j]) || s[j] === '、' || s[j] === '·')) {
          j += 1;
        }
        out += `\\text{${s.slice(i, j)}}`;
        i = j;
        continue;
      }
      out += ch;
      i += 1;
    }
    s = out;
  }

  return s.replace(/\s{2,}/g, ' ').trim();
}

export function renderLatexHtml(expr: string, displayMode: boolean): string {
  const normalized = normalizeTexInput(expr);
  if (!normalized) return '';
  const cacheKey = `${displayMode ? 'D' : 'I'}:${normalized}`;
  const cached = LATEX_HTML_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  let html: string;
  try {
    html = katex.renderToString(normalized, {
      throwOnError: false,
      displayMode,
      strict: 'ignore',
    });
  } catch {
    html = expr;
  }

  if (LATEX_HTML_CACHE.size >= MAX_CACHE_SIZE) {
    LATEX_HTML_CACHE.clear();
  }
  LATEX_HTML_CACHE.set(cacheKey, html);
  return html;
}

/**
 * Distinguish multi-token formulas (gets subtle readability emphasis)
 * from simple standalone numbers / single variables / simple number+unit atoms.
 */
export function isMultiTermFormula(tex: string): boolean {
  const clean = tex.trim();
  if (/^-?\d+(?:\.\d+)?$/.test(clean)) return false;
  if (/^\d{1,3}(?:\\,\d{3})+$/.test(clean)) return false;
  if (/^(?:\\mathrm\{[A-Za-z]\}|[A-Za-z])$/.test(clean)) return false;
  if (/^\\(?:tau|mu|alpha|beta|gamma|delta|varepsilon|eta|theta|lambda|nu|pi|rho|sigma|varphi|omega|Delta|Sigma|Omega)$/.test(clean)) {
    return false;
  }
  if (/^\d+(?:\.\d+)?(?:\\,)?(?:\\mu)?(?:\\mathrm\{[A-Za-z/]+\}|\\%)$/.test(clean)) {
    return false;
  }
  if (/^[A-Za-z](?:_(?:\{[^}]+\}|[A-Za-z0-9]))?$/.test(clean)) {
    return false;
  }
  return true;
}

function unitToTex(unit: string): string {
  const u = unit.trim();
  if (u === '%') return '\\%';
  if (u === 'μs' || u === 'us') return '\\,\\mu\\mathrm{s}';
  return `\\,\\mathrm{${u}}`;
}

const FORMULA_IDENT_RE =
  /\b(RTT_S|RTT_D|S_max|L_min|B_max|T_0|RTT|RTO|MSS|MTU|TTL|cwnd|rwnd|awnd|ssthresh|seq|ack|Baud|Gbit\/s|Mbit\/s|kbit\/s|Kbit\/s|bit\/s|GBps|MBps|KBps|Gbps|Mbps|Kbps|kbps|bps|GHz|MHz|kHz|KHz|Hz|GB|MB|KB|TB|Byte\/s|Byte|bytes|bit|ms|ns|km|dB)\b/g;

function plainFormulaToTex(raw: string): string {
  let s = raw.trim();

  if (s.startsWith('{') && s.endsWith('}') && !s.startsWith('\\{')) {
    s = `\\{${s.slice(1, -1)}\\}`;
  }

  s = s.replace(/\.{2,3}/g, '\\dots ');
  s = s.replace(/(?<!\\)%/g, '\\%');

  // Function names
  s = s
    .replace(/\b(?:Min|min)\s*(?=[(\[])/g, '\\min')
    .replace(/\b(?:Max|max)\s*(?=[(\[])/g, '\\max')
    .replace(/\blog_?2\b/g, '\\log_2 ')
    .replace(/\blog_?10\b/g, '\\log_{10} ')
    .replace(/\bln\b/g, '\\ln ')
    .replace(/\bmod\b/g, '\\bmod ');

  // Single-pass identifier & unit replacement (zero double-wrapping!)
  s = s.replace(FORMULA_IDENT_RE, (tok) => {
    switch (tok) {
      case 'RTT_S':
        return '\\mathrm{RTT}_S';
      case 'RTT_D':
        return '\\mathrm{RTT}_D';
      case 'S_max':
        return 'S_{\\max}';
      case 'L_min':
        return 'L_{\\min}';
      case 'B_max':
        return 'B_{\\max}';
      case 'T_0':
        return 'T_0';
      default:
        return `\\mathrm{${tok}}`;
    }
  });

  // Thin-space between numbers and units inside formulas
  s = s
    .replace(/(\d+(?:\.\d+)?)\s*μs(?![A-Za-z0-9_])/g, '$1\\,\\mu\\mathrm{s}')
    .replace(/(\d+(?:\.\d+)?)\s*\\mathrm\{(Gbit\/s|Mbit\/s|kbit\/s|Kbit\/s|bit\/s|GBps|MBps|KBps|Gbps|Mbps|Kbps|kbps|bps|GHz|MHz|kHz|KHz|Hz|GB|MB|KB|TB|Byte\/s|Byte|bytes|bit|ms|ns|km|dB|Baud|MSS|MTU)\}/g, '$1\\,\\mathrm{$2}')
    .replace(/(\d+(?:\.\d+)?)\s*([Bms])(?![A-Za-z0-9_])/g, '$1\\,\\mathrm{$2}');

  // Multi-char exponents/subscripts without braces
  s = s.replace(/\^(-?[A-Za-z0-9]{2,})/g, '^{$1}');
  s = s.replace(/(?<![\\])_([A-Za-z0-9]{2,})/g, '_{$1}');

  return normalizeTexInput(s);
}

const NUM = '\\d+(?:\\.\\d+)?';
const UNIT =
  '(?:Gbit\\/s|Mbit\\/s|kbit\\/s|Kbit\\/s|bit\\/s|GBps|MBps|KBps|Gbps|Mbps|Kbps|kbps|bps|GHz|MHz|kHz|KHz|Hz|GB|MB|KB|TB|Byte\\/s|Byte|bytes|bit|μs|ms|ns|km|m\\/s|dB|Baud|MSS|MTU|%)';
// Strictly NO leading/trailing \s* inside MATH_ATOM, and single letters use (?![A-Za-z]) so they never split words like "min"
const MATH_IDENT =
  '(?:RTT_S|RTT_D|S_max|L_min|B_max|T_0|RTT|RTO|MSS|MTU|TTL|cwnd|rwnd|awnd|ssthresh|seq|ack|S\\/N|[A-Za-z](?:_[A-Za-z0-9]+|\\^(?:\\{[^}]+\\}|-?[A-Za-z0-9]+))?(?![A-Za-z]))';
const MATH_ATOM = `(?:${NUM}(?:\\s*(?:${UNIT}|[Bms](?![A-Za-z0-9_]))|[τμαβγδεηθλνπρσωΔΣΩ]|\\^(?:\\{[^}]+\\}|-?[A-Za-z0-9]+))?|${MATH_IDENT}(?:\\(\\d+\\))?|[τμαβγδεηθλνπρσωΔΣΩ])`;

const PROTECTED_PATTERNS = [
  'https?:\\/\\/[^\\s)）\\]】]+',
  '[\\w.-]+\\.(?:pdf|pptx?|docx?|xlsx?|png|jpe?g|webp|svg|json|html?|css|tsx?|mjs|txt)\\b',
  '\\b(?:\\d{1,3}|x)(?:\\.(?:\\d{1,3}|x)){3}(?:\\/\\d{1,2})?(?:[～~-](?:\\d{1,3}\\.){0,3}\\d{1,3})?(?!\\w)',
  '(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}(?:\\/\\d{1,3})?',
  '::(?:[0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{1,4}(?:\\/\\d{1,3})?',
  '\\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\\b',
  '(?<![0-9A-Za-z])\\.\\d{1,3}(?:[～~-]\\.\\d{1,3})?(?![0-9A-Za-z])',
  '(?<![0-9A-Za-z])\\/\\d{1,2}(?:[～~-]\\/\\d{1,2})?(?![0-9A-Za-z])',
  '\\b0[xX][0-9a-fA-F]+\\b',
  '\\b(?:T\\d+-\\d+[A-Za-z]?|EXT-[A-Za-z0-9.-]+|M\\d+-Q\\d+|STAR-\\d+|K408-[A-Za-z0-9-]+|RFC\\s*\\d+|IEEE\\s*802(?:\\.\\d+[A-Za-z0-9]*)?|802\\.\\d+[A-Za-z0-9]*)\\b',
  '¶\\d+',
  '\\bP\\d+(?:[～~-]\\d+)?\\b',
  '\\bCh\\d+(?:-\\d+)?\\b',
  '(?:表|图|例|式|题)\\s*(?:\\(\\s*\\d+-\\d+\\s*\\)|\\d+-\\d+)',
  '\\b\\d+\\.\\d+\\.\\d+(?:\\.\\d+)*\\b',
  '\\b\\d+-\\d+-\\d+\\b',
  '(?<![A-Za-z0-9_])(?:\\(\\d{1,2}\\)|（\\d{1,2}）)(?!\\s*[=+\\-*/×÷^≤≥<>])',
  '(?:^|(?<=[\\s；;]))[A-F]\\.\\s',
  '\\b[A-F]-[A-F]\\b',
  '\\b\\d+(?:BASE-[A-Za-z0-9]+|GbE|GE|FE)\\b',
  '\\b(?:IPv[46]|TCP\\/IP|CSMA\\/C[DA]|HTTP\\/[\\d.]+|POP3|BGP-?4|OSPFv[23]|RIPv[12]|Cat\\s*\\d+[A-Za-z]?|5E|L[23](?:\\/L[23])?|Router\\d+|Switch\\d+|Host\\d+|Server\\d+|Hub\\d+|Bridge\\d+|PC\\d+|LAN\\d+|WAN\\d+|VLAN\\s*\\d+|AS\\d+|Ctrl\\+[A-Z]|Alt\\+[A-Z])\\b',
].join('|');

const PLAIN_TOKEN_RE = new RegExp(
  [
    // 1: Bare LaTeX set \{...\}
    '(\\\\\\{[^{}\\n]{1,100}\\\\\\})',
    // 2: Bare LaTeX thin-spaced number 4\,294\,967\,296
    '(\\b\\d{1,3}(?:\\\\,\\d{3})+\\b)',
    // 3: Bare LaTeX braced script (supporting 1-level nested braces like t_{\text{out}}) or bare \cmd span
    '((?:[A-Za-z0-9]+[_^]\\{(?:[^{}]|\\{[^{}]*\\})+\\}|\\\\(?:text|mathrm|mathbf|operatorname|dfrac|frac|sqrt|sum|prod|lim|log|ln|min|max|times|cdot|div|pm|le|leq|ge|geq|neq|ne|approx|sim|to|rightarrow|Rightarrow|in|dots|cdots|ldots|alpha|beta|gamma|delta|eta|lambda|mu|pi|sigma|tau|omega|Delta|Sigma|Omega|circ|infty|ll|gg)\\b)(?:\\\\[A-Za-z,;:!]+|\\{(?:[^{}]|\\{[^{}]*\\})*\\}|[0-9_^()+\\-*/=<>.,]|\\s+(?![a-z]{3,}\\b)|\\b[A-Za-z]{1,2}\\b)*)',
    // 4: Protected non-math tokens
    `(${PROTECTED_PATTERNS})`,
    // 5: Min/Max function equations (k = min(重传次数, 10), k = Min[重传次数, 10])
    '((?:[A-Za-z](?:_[A-Za-z0-9]+)?\\s*=\\s*)?(?:min|max|Min|Max)\\s*(?:\\([^()\\n]{1,48}\\)|\\[[^\\[\\]\\n]{1,48}\\]))',
    // 6: Math sets & intervals ({0, 1, ..., 2^k - 1}, [0, 2^k - 1], [0, 2^{32} - 1], {0..1023})
    '(\\{(?=[^{}\\n]*(?:,|\\.{2,}|…|\\^))[0-9A-Za-z^_{}()+\\-*/·×τ\\s,.…]+\\}|\\[(?=[^\\[\\]\\n]*,)\\s*-?[0-9A-Za-z^_{}()+\\-*/·×τ\\s]+,\\s*-?[0-9A-Za-z^_{}()+\\-*/·×τ\\s]+\\])',
    // 7: Log / Shannon / Nyquist formulas (C = W log2(1 + S/N) bit/s, 10 log10(S/N), 2W log2(M) bit/s)
    `((?:[A-Za-z](?:_[A-Za-z0-9]+)?\\s*=\\s*)?(?:\\d*(?:\\.\\d+)?\\s*[A-Za-z]?\\s*)?(?:log_?2|log_?10|log2|log10|ln)\\s*(?:\\([^()\\n]{1,42}\\)|[A-Za-z0-9]+)(?:\\s*${UNIT})?)`,
    // 8: Plain-text equations & binary-op expressions (tight / for fractions like RTT(1)/2 or 1/10; NEVER space-padded " / " separator!)
    `(${MATH_ATOM}(?:(?:\\s*(?:=|≠|≤|≥|≈|±|∈|×|÷|·|\\+|\\s-\\s|\\bmod\\b|<|>)\\s*|\\/)${MATH_ATOM})+(?:\\s*(?:${UNIT}|[Bms](?![A-Za-z0-9_])))?)`,
    // 9: Number + unit (51.2 μs, 64 B, 10 Mbit/s, 100 m, 100%, 512 bit)
    `((?<![A-Za-z0-9_.])(?:${NUM})(?:\\s*${UNIT}|\\s*[Bms](?![A-Za-z0-9_]))(?![A-Za-z0-9_]))`,
    // 10: Single exponent or math subscript (2^k, 2^32, 10^-6, RTT_S, S_max, T_0, r_A)
    '((?<![A-Za-z0-9])(?:[A-Za-z0-9]+\\^(?:\\{[^}]+\\}|-?[A-Za-z0-9]+)|(?:RTT|RTO|S|T|L|B|P|H|R|K|r|t|d|v|c|w|g|x|y|n|k|a|b|p)_(?:\\{[^}]+\\}|[A-Za-z0-9]+))(?![A-Za-z0-9]))',
    // 11: Greek math symbol with optional numeric coefficient (2τ, τ, α, δ, η, μ)
    `((?<![A-Za-z0-9])(?:${NUM})?[τμαβγδεηθλνπρσωΔΣΩ])`,
    // 12: S/N ratio
    '(\\bS\\/N\\b)',
    // 13: Normal multi-letter English words & numbered labels (Internet, Ethernet, H1, R1)
    '(\\b[A-Za-z]{2,}(?:[0-9]*)(?:-[A-Za-z0-9]+)*\\b|\\b[A-Za-z]\\d+\\b)',
    // 14: Standalone numbers (16, 512, 0.125)
    `((?<![A-Za-z0-9_.\\-/])${NUM}(?![A-Za-z0-9_.\\-/]))`,
    // 15: Standalone single Latin letter (validated in loop for CJK/math context)
    '((?<![A-Za-z0-9_\'/.-])[A-Za-z](?![A-Za-z0-9_\'.-]))',
  ].join('|'),
  'g',
);

const UPRIGHT_NODE_LETTERS = new Set(['A', 'B', 'C', 'D', 'E', 'F']);
const UPRIGHT_FOLLOW_RE = /^[类卷楼站端口项组网机区层点框]/;
const UPRIGHT_PRECEDE_RE = /(?:主机|工作站|路由器|交换机|节点|站点|选项|选|为|与|和|、|到|向|给|从|发|在|将|把|称)$/;

function isCleanEquationMatch(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/[=≠≤≥≈±∈×÷·+<>^_τμαβγδεηθλνπρσωΔΣΩ]/.test(trimmed) && !/\s-\s/.test(trimmed) && !/\bmod\b/.test(trimmed)) {
    if (/^\d+(?:\.\d+)?\/\d+(?:\.\d+)?$/.test(trimmed)) return true;
    return false;
  }
  const open = (trimmed.match(/\(/g) ?? []).length;
  const close = (trimmed.match(/\)/g) ?? []).length;
  if (open !== close) return false;
  const words = trimmed.match(/[A-Za-z]{2,}/g) ?? [];
  for (const w of words) {
    if (
      !KNOWN_TEXT_VARS.has(w) &&
      !/^(?:min|max|Min|Max|log|ln|mod|bit|Mbit|Gbit|kbit|Kbit|Bps|bps|Kbps|Mbps|Gbps|GBps)$/.test(w)
    ) {
      return false;
    }
  }
  return true;
}

function pushText(out: InlineToken[], text: string) {
  if (!text) return;
  const prev = out[out.length - 1];
  if (prev && prev.kind === 'text') {
    prev.val += text;
  } else {
    out.push({ kind: 'text', val: text });
  }
}

export function tokenizePlainSegmentAutoLatex(segment: string): InlineToken[] {
  if (!segment) return [];
  const out: InlineToken[] = [];
  PLAIN_TOKEN_RE.lastIndex = 0;
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = PLAIN_TOKEN_RE.exec(segment)) !== null) {
    if (m.index > last) {
      pushText(out, segment.slice(last, m.index));
    }

    const full = m[0];

    if (m[1] !== undefined) {
      out.push({ kind: 'math', val: m[1], display: false, isFormula: true });
    } else if (m[2] !== undefined) {
      out.push({ kind: 'math', val: m[2], display: false, isFormula: false });
    } else if (m[3] !== undefined) {
      let trimmed = m[3].replace(/[\s.,;:!?]+$/, '');
      while (
        trimmed.endsWith(')') &&
        (trimmed.match(/\(/g)?.length ?? 0) < (trimmed.match(/\)/g)?.length ?? 0)
      ) {
        trimmed = trimmed.slice(0, -1).replace(/[\s.,;:!?]+$/, '');
      }
      const trailing = m[3].slice(trimmed.length);
      if (trimmed) {
        out.push({
          kind: 'math',
          val: trimmed,
          display: false,
          isFormula: isMultiTermFormula(trimmed),
        });
      }
      if (trailing) pushText(out, trailing);
    } else if (m[4] !== undefined) {
      pushText(out, m[4]);
    } else if (m[5] !== undefined) {
      const tex = plainFormulaToTex(m[5]);
      out.push({ kind: 'math', val: tex, display: false, isFormula: true });
    } else if (m[6] !== undefined) {
      const tex = plainFormulaToTex(m[6]);
      out.push({ kind: 'math', val: tex, display: false, isFormula: true });
    } else if (m[7] !== undefined) {
      const tex = plainFormulaToTex(m[7]);
      out.push({ kind: 'math', val: tex, display: false, isFormula: true });
    } else if (m[8] !== undefined) {
      const rawEq = m[8];
      const leadSp = rawEq.match(/^\s*/)?.[0] ?? '';
      const trailSp = rawEq.match(/\s*$/)?.[0] ?? '';
      const coreEq = rawEq.trim();
      if (isCleanEquationMatch(coreEq)) {
        if (leadSp) pushText(out, leadSp);
        const tex = plainFormulaToTex(coreEq);
        out.push({ kind: 'math', val: tex, display: false, isFormula: isMultiTermFormula(tex) });
        if (trailSp) pushText(out, trailSp);
      } else {
        pushText(out, rawEq);
      }
    } else if (m[9] !== undefined) {
      const um = m[9].match(/^(\d+(?:\.\d+)?)\s*(.+)$/);
      if (um) {
        const tex = `${um[1]}${unitToTex(um[2])}`;
        out.push({ kind: 'math', val: tex, display: false, isFormula: false });
      } else {
        pushText(out, m[9]);
      }
    } else if (m[10] !== undefined) {
      const tex = plainFormulaToTex(m[10]);
      out.push({ kind: 'math', val: tex, display: false, isFormula: isMultiTermFormula(tex) });
    } else if (m[11] !== undefined) {
      const tex = plainFormulaToTex(m[11]);
      out.push({ kind: 'math', val: tex, display: false, isFormula: isMultiTermFormula(tex) });
    } else if (m[12] !== undefined) {
      out.push({ kind: 'math', val: 'S/N', display: false, isFormula: true });
    } else if (m[13] !== undefined) {
      pushText(out, m[13]);
    } else if (m[14] !== undefined) {
      out.push({ kind: 'math', val: m[14], display: false, isFormula: false });
    } else if (m[15] !== undefined) {
      const ch = m[15];
      const before = segment.slice(Math.max(0, m.index - 6), m.index).trimEnd();
      const after = segment.slice(m.index + 1, Math.min(segment.length, m.index + 7)).trimStart();
      const leftChar = before.slice(-1);
      const rightChar = after.slice(0, 1);

      const inEnglishProse =
        (/[A-Za-z]/.test(leftChar) && /[A-Za-z]/.test(rightChar)) ||
        (ch === 'a' && /^[A-Za-z]/.test(after)) ||
        (ch === 'A' && /^[a-z]/.test(after)) ||
        (ch === 'I' && /^[a-z]/.test(after));

      const hasCjkOrMathContext =
        CJK_CONTEXT_RE.test(leftChar) ||
        CJK_CONTEXT_RE.test(rightChar) ||
        (before === '' && CJK_CONTEXT_RE.test(rightChar)) ||
        (after === '' && CJK_CONTEXT_RE.test(leftChar));

      if (!inEnglishProse && hasCjkOrMathContext) {
        const useUpright =
          UPRIGHT_NODE_LETTERS.has(ch) &&
          (UPRIGHT_FOLLOW_RE.test(after) || UPRIGHT_PRECEDE_RE.test(before));
        out.push({
          kind: 'math',
          val: useUpright ? `\\mathrm{${ch}}` : ch,
          display: false,
          isFormula: false,
        });
      } else {
        pushText(out, ch);
      }
    } else {
      pushText(out, full);
    }

    last = m.index + full.length;
  }

  if (last < segment.length) {
    pushText(out, segment.slice(last));
  }

  return out;
}

const DELIMITED_RE = /\$\$([^$]+)\$\$|\$([^$\n]+)\$|\*\*([^*]+)\*\*|`([^`]+)`/g;

export function tokenizeRichInline(text: string, enableAutoLatex = true): InlineToken[] {
  if (!text) return [];
  const out: InlineToken[] = [];
  DELIMITED_RE.lastIndex = 0;
  let last = 0;
  let m: RegExpExecArray | null;

  const emitPlain = (plain: string) => {
    if (!plain) return;
    if (!enableAutoLatex) {
      pushText(out, plain);
      return;
    }
    for (const tok of tokenizePlainSegmentAutoLatex(plain)) {
      if (tok.kind === 'text') {
        pushText(out, tok.val);
      } else {
        out.push(tok);
      }
    }
  };

  while ((m = DELIMITED_RE.exec(text)) !== null) {
    if (m.index > last) {
      emitPlain(text.slice(last, m.index));
    }
    if (m[1] !== undefined) {
      out.push({ kind: 'math', val: m[1], display: true, isFormula: true });
    } else if (m[2] !== undefined) {
      out.push({
        kind: 'math',
        val: m[2],
        display: false,
        isFormula: isMultiTermFormula(m[2]),
      });
    } else if (m[3] !== undefined) {
      out.push({ kind: 'bold', val: m[3] });
    } else if (m[4] !== undefined) {
      out.push({ kind: 'code', val: m[4] });
    }
    last = m.index + m[0].length;
  }

  if (last < text.length) {
    emitPlain(text.slice(last));
  }

  return out;
}
