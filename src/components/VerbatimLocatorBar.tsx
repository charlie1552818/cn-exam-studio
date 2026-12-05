import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, X } from 'lucide-react';
import type { TextbookLocator, VerbatimCitation } from '../types';
import { RichInline } from './RichExamContent';

export function HighlightedText({
  text,
  highlight,
  highlights,
}: {
  text: string;
  highlight?: string;
  highlights?: string[];
}) {
  const phrases = Array.from(
    new Set(
      [
        ...(highlight?.trim() ? [highlight] : []),
        ...(highlights ?? []).filter((h) => Boolean(h && h.trim())),
      ],
    ),
  );

  if (phrases.length === 0) {
    return <RichInline text={text} />;
  }

  const lowerText = text.toLowerCase();
  const rawRanges: Array<{ start: number; end: number }> = [];

  for (const phrase of phrases) {
    let idx = text.indexOf(phrase);
    if (idx !== -1) {
      rawRanges.push({ start: idx, end: idx + phrase.length });
    } else {
      const lowerPhrase = phrase.trim().toLowerCase();
      if (lowerPhrase) {
        idx = lowerText.indexOf(lowerPhrase);
        if (idx !== -1) {
          rawRanges.push({ start: idx, end: idx + lowerPhrase.length });
        }
      }
    }
  }

  if (rawRanges.length === 0) {
    return <RichInline text={text} />;
  }

  rawRanges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Array<{ start: number; end: number }> = [];
  for (const r of rawRanges) {
    const prev = merged[merged.length - 1];
    if (!prev || r.start > prev.end) {
      merged.push({ ...r });
    } else if (r.end > prev.end) {
      prev.end = r.end;
    }
  }

  const nodes: Array<{ text: string; mark: boolean }> = [];
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) {
      nodes.push({ text: text.slice(cursor, r.start), mark: false });
    }
    nodes.push({ text: text.slice(r.start, r.end), mark: true });
    cursor = r.end;
  }
  if (cursor < text.length) {
    nodes.push({ text: text.slice(cursor), mark: false });
  }

  return (
    <>
      {nodes.map((seg, i) =>
        seg.mark ? (
          <mark key={i} className="verbatim-mark">
            <RichInline text={seg.text} />
          </mark>
        ) : (
          <RichInline key={i} text={seg.text} />
        ),
      )}
    </>
  );
}

/**
 * Compact mono citation chip with a click-to-open popover showing the full file name,
 * Word Ctrl+F search prefix, and Copy / Open Textbook Context actions.
 * When `compactParaOnly` is true (consecutive quotes sharing page/section), renders `¶492` only.
 */
export function LocatorBar({
  locator,
  onOpenContext,
  compactParaOnly = false,
  onCopied,
}: {
  locator: TextbookLocator;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  compactParaOnly?: boolean;
  onCopied?: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(locator.searchPrefix);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = locator.searchPrefix;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onCopied?.('已复制段首');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const pageLabel = locator.page || (locator.sourceKind === 'ch6_ppt' ? `S${locator.paraIndex}` : '教材');
  const secLabel = locator.section || locator.chapter;
  const showSub =
    locator.subHeading &&
    locator.subHeading.trim() !== '' &&
    locator.subHeading.trim() !== secLabel.trim() &&
    locator.subHeading.trim() !== locator.chapter.trim();

  const chipText = compactParaOnly
    ? `¶${locator.paraIndex}${showSub ? ` · ${locator.subHeading}` : ''}`
    : `${pageLabel} · ${secLabel} · ¶${locator.paraIndex}`;

  const docTitle =
    locator.sourceKind === 'word_textbook'
      ? `教材 Word · 第 ${locator.paraIndex} 段`
      : `第6章课件 · 第 ${locator.paraIndex} 页`;

  return (
    <div ref={wrapRef} className="cite-chip-wrap">
      <button
        type="button"
        className="cite-chip"
        aria-expanded={open}
        title={`${locator.docFile} (${pageLabel} · ${secLabel}) — 点击查看段首与原文上下文`}
        onClick={() => setOpen((v) => !v)}
      >
        <BookOpen size={12} aria-hidden="true" />
        <span className="cite-chip__label">{chipText}</span>
        <ChevronDown size={12} aria-hidden="true" />
      </button>

      {open && (
        <div className="cite-popover" role="dialog" aria-label="教材定位详情">
          <div className="cite-popover__head">
            <span className="cite-popover__title">{docTitle}</span>
            <button
              type="button"
              className="btn-icon btn-icon--sm"
              aria-label="关闭定位气泡"
              onClick={() => setOpen(false)}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="cite-popover__meta">
            <span>{locator.chapter}</span>
            <span>{secLabel}</span>
            {showSub && <span>{locator.subHeading}</span>}
          </div>

          <div className="cite-popover__file" title={locator.docFile}>
            <span>文件：</span>
            <code className="cite-filename">{locator.docFile}</code>
          </div>

          <div className="cite-popover__prefix">
            <span className="cite-popover__prefix-lbl">
              {locator.sourceKind === 'word_textbook' ? 'Word Ctrl+F 搜索段首' : '课件搜索首句'}
            </span>
            <code className="word-prefix">{locator.searchPrefix}</code>
          </div>

          <div className="cite-popover__actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={handleCopy}>
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span>{copied ? '已复制' : '复制搜索段首'}</span>
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                setOpen(false);
                onOpenContext(locator.corpusId);
              }}
            >
              <BookOpen size={13} aria-hidden="true" />
              <span>原书上下文</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function VerbatimCitationBlock({
  citation,
  onOpenContext,
  compactParaOnly = false,
  onCopied,
}: {
  citation: VerbatimCitation;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  compactParaOnly?: boolean;
  onCopied?: (msg: string) => void;
}) {
  return (
    <div className="role-quote">
      <p className="folio-text">
        <RichInline text={`「${citation.quote}」`} />
      </p>
      <LocatorBar
        locator={citation}
        compactParaOnly={compactParaOnly}
        onCopied={onCopied}
        onOpenContext={(id) => onOpenContext(id, citation.quote)}
      />
    </div>
  );
}
