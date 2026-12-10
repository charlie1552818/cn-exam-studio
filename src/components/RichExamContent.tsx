import { useEffect, useId, useMemo, useState } from 'react';
import { ZoomIn, X } from 'lucide-react';
import katex from 'katex';

let mermaidInitialized = false;

async function getMermaid() {
  const mod = await import('mermaid');
  const mermaid = mod.default;
  if (!mermaidInitialized) {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      themeVariables: {
        background: '#F8F6F1',
        primaryColor: '#F1EDE4',
        primaryTextColor: '#161614',
        primaryBorderColor: '#161614',
        lineColor: '#4A4944',
        secondaryColor: '#ECE6DA',
        tertiaryColor: '#F8F6F1',
        edgeLabelBackground: '#F8F6F1',
        fontFamily: 'Noto Sans SC, Microsoft YaHei, sans-serif',
        fontSize: '13px',
      },
    });
    mermaidInitialized = true;
  }
  return mermaid;
}

function MermaidDiagram({ code }: { code: string }) {
  const rawId = useId();
  const safeId = useMemo(() => `mmd_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`, [rawId]);
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [showSource, setShowSource] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSvg(null);
    setFailed(false);

    (async () => {
      try {
        const mermaid = await getMermaid();
        const result = await mermaid.render(`${safeId}_${Date.now()}`, code);
        if (!cancelled) {
          setSvg(result.svg);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, safeId]);

  return (
    <div className="mermaid-box">
      <div className="mermaid-box__head">
        <span className="mermaid-box__label">结构化拓扑 / 时序图示</span>
        <button
          type="button"
          className="btn btn--quiet btn--sm"
          onClick={() => setShowSource((v) => !v)}
        >
          {showSource ? '返回图示' : '查看源码'}
        </button>
      </div>
      {showSource || failed ? (
        <pre className="exam-code-block">
          <code>{code}</code>
        </pre>
      ) : svg ? (
        <div
          className="mermaid-box__svg"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="mermaid-box__loading">正在绘制图示…</div>
      )}
    </div>
  );
}

function renderLatexHtml(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      throwOnError: false,
      displayMode,
      strict: 'ignore',
    });
  } catch {
    return expr;
  }
}

function renderHighlightedSegment(text: string, highlight?: string) {
  const q = highlight?.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(re);
  if (parts.length <= 1) return text;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="verbatim-mark">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export function RichInline({ text, highlight }: { text: string; highlight?: string }) {
  const nodes = useMemo(() => {
    const out: Array<
      | { kind: 'text'; val: string }
      | { kind: 'bold'; val: string }
      | { kind: 'code'; val: string }
      | { kind: 'math'; val: string; display: boolean }
    > = [];
    // Match $$...$$, $...$, **...**, `...`, or bare LaTeX spans like S_{\max} = \frac{...}, \text{cwnd} = 1\text{ MSS}, or 2\tau
    const re =
      /\$\$([^$]+)\$\$|\$([^$\n]+)\$|\*\*([^*]+)\*\*|`([^`]+)`|((?:[a-zA-Z][a-zA-Z0-9]*[_^]\{(?:\\[a-zA-Z]+|[^{}])+\}|\\(?:text|sum|frac|times|le|ge|neq|approx|to|rightarrow|alpha|beta|gamma|delta|lambda|mu|sigma|omega|tau|sim|pm|circ|log|min|max|mathbf|mathrm)\b)(?:\\[a-zA-Z]+|\{(?:[^{}]|\{[^{}]*\})*\}|[0-9a-zA-Z_^()+\-*/=<>.,\s])*)/g;
    let last = 0;
    let m: RegExpExecArray | null;

    while ((m = re.exec(text)) !== null) {
      if (m.index > last) {
        out.push({ kind: 'text', val: text.slice(last, m.index) });
      }
      if (m[1] !== undefined) {
        out.push({ kind: 'math', val: m[1], display: true });
      } else if (m[2] !== undefined) {
        out.push({ kind: 'math', val: m[2], display: false });
      } else if (m[3] !== undefined) {
        out.push({ kind: 'bold', val: m[3] });
      } else if (m[4] !== undefined) {
        out.push({ kind: 'code', val: m[4] });
      } else if (m[5] !== undefined) {
        // Trim trailing punctuation/spaces and any unbalanced trailing parens from bare LaTeX match
        const raw = m[5];
        let trimmed = raw.replace(/[\s.,;:!?]+$/, '');
        while (trimmed.endsWith(')') && (trimmed.match(/\(/g)?.length ?? 0) < (trimmed.match(/\)/g)?.length ?? 0)) {
          trimmed = trimmed.slice(0, -1).replace(/[\s.,;:!?]+$/, '');
        }
        const trailing = raw.slice(trimmed.length);
        out.push({ kind: 'math', val: trimmed, display: false });
        if (trailing) {
          out.push({ kind: 'text', val: trailing });
        }
      }
      last = m.index + m[0].length;
    }
    if (last < text.length) {
      out.push({ kind: 'text', val: text.slice(last) });
    }
    return out;
  }, [text]);

  return (
    <>
      {nodes.map((node, idx) => {
        if (node.kind === 'text') {
          return <span key={idx}>{renderHighlightedSegment(node.val, highlight)}</span>;
        }
        if (node.kind === 'bold') {
          return (
            <strong key={idx}>
              <RichInline text={node.val} highlight={highlight} />
            </strong>
          );
        }
        if (node.kind === 'code') {
          return (
            <code key={idx} className="inline-code">
              {node.val}
            </code>
          );
        }
        return (
          <span
            key={idx}
            className={node.display ? 'katex-display-wrap' : 'katex-inline-wrap'}
            dangerouslySetInnerHTML={{ __html: renderLatexHtml(node.val, node.display) }}
          />
        );
      })}
    </>
  );
}

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'image'; alt: string; src: string }
  | { kind: 'mermaid'; code: string }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'list'; items: Array<{ indent: number; text: string }> }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'para'; text: string };

const IMG_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

function resolveMediaUrl(rawSrc: string): string {
  if (/^(https?:|data:|blob:|\/)/i.test(rawSrc)) {
    return rawSrc;
  }
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}${rawSrc.replace(/^\.?\//, '')}`;
}

export function ExamImageFigure({ alt, src }: { alt: string; src: string }) {
  const [zoomed, setZoomed] = useState(false);
  const resolvedSrc = useMemo(() => resolveMediaUrl(src), [src]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  return (
    <>
      <figure className="rich-exam__figure">
        <div className="rich-exam__figure-head">
          <span className="rich-exam__figure-label">{alt || '原卷图示'}</span>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={() => setZoomed(true)}
            aria-label="放大查看原图"
          >
            <ZoomIn size={13} aria-hidden="true" />
            <span>放大看图</span>
          </button>
        </div>
        <button
          type="button"
          className="rich-exam__figure-btn"
          onClick={() => setZoomed(true)}
          title="点击放大查看高清原图"
        >
          <img
            src={resolvedSrc}
            alt={alt || '原卷图示'}
            className="rich-exam__img"
            loading="lazy"
          />
        </button>
      </figure>

      {zoomed && (
        <div
          className="exam-img-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={alt || '原图放大预览'}
          onClick={() => setZoomed(false)}
        >
          <div className="exam-img-lightbox__inner" onClick={(e) => e.stopPropagation()}>
            <div className="exam-img-lightbox__bar">
              <span className="exam-img-lightbox__title">{alt || '原卷图示'}</span>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setZoomed(false)}
              >
                <X size={14} aria-hidden="true" />
                <span>关闭 (ESC)</span>
              </button>
            </div>
            <div className="exam-img-lightbox__body">
              <img src={resolvedSrc} alt={alt || '原卷图示'} className="exam-img-lightbox__img" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code / mermaid block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const code = buf.join('\n').trimEnd();
      if (lang === 'mermaid') {
        blocks.push({ kind: 'mermaid', code });
      } else {
        blocks.push({ kind: 'code', lang, code });
      }
      continue;
    }

    // Markdown image on its own line: ![alt](src)
    const imgMatch = trimmed.match(IMG_LINE_RE);
    if (imgMatch) {
      blocks.push({ kind: 'image', alt: imgMatch[1].trim(), src: imgMatch[2].trim() });
      i += 1;
      continue;
    }

    // Subheading (### or ####)
    if (/^#{2,5}\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', text: trimmed.replace(/^#{2,5}\s+/, '') });
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: Array<{ indent: number; text: string }> = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const m = lines[i].match(/^(\s*)[-*]\s+(.*)$/);
        if (m) {
          items.push({ indent: m[1].length >= 2 ? 1 : 0, text: m[2].trim() });
        }
        i += 1;
      }
      blocks.push({ kind: 'list', items });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ kind: 'quote', lines: qLines });
      continue;
    }

    // Normal paragraph (gather consecutive text lines)
    const pLines: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !IMG_LINE_RE.test(lines[i].trim()) &&
      !/^#{2,5}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('|') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>')
    ) {
      pLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ kind: 'para', text: pLines.join('\n') });
  }

  return blocks;
}

export function RichExamContent({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => parseBlocks(markdown), [markdown]);

  return (
    <div className="rich-exam">
      {blocks.map((block, idx) => {
        if (block.kind === 'heading') {
          return (
            <h4 key={idx} className="rich-exam__subhead">
              <RichInline text={block.text} />
            </h4>
          );
        }
        if (block.kind === 'image') {
          return <ExamImageFigure key={idx} alt={block.alt} src={block.src} />;
        }
        if (block.kind === 'mermaid') {
          return <MermaidDiagram key={idx} code={block.code} />;
        }
        if (block.kind === 'code') {
          return (
            <pre key={idx} className="exam-code-block">
              <code>{block.code}</code>
            </pre>
          );
        }
        if (block.kind === 'table') {
          return (
            <div key={idx} className="exam-table-scroll">
              <table className="bundle-table exam-md-table">
                <thead>
                  <tr>
                    {block.headers.map((h, hi) => (
                      <th key={hi}>
                        <RichInline text={h} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr key={ri}>
                      {block.headers.map((_, ci) => (
                        <td key={ci}>
                          <RichInline text={row[ci] ?? ''} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.kind === 'list') {
          return (
            <ul key={idx} className="rich-exam__list">
              {block.items.map((item, ii) => (
                <li
                  key={ii}
                  className={item.indent > 0 ? 'rich-exam__li rich-exam__li--nested' : 'rich-exam__li'}
                >
                  <RichInline text={item.text} />
                </li>
              ))}
            </ul>
          );
        }
        if (block.kind === 'quote') {
          return (
            <blockquote key={idx} className="rich-exam__quote">
              {block.lines.map((line, li) => (
                <div key={li}>
                  <RichInline text={line} />
                </div>
              ))}
            </blockquote>
          );
        }
        return (
          <p key={idx} className="rich-exam__para">
            {block.text.split('\n').map((seg, si, arr) => (
              <span key={si}>
                <RichInline text={seg} />
                {si < arr.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
