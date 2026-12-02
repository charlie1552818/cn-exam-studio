import { useState } from 'react';
import { BookOpen, Check, Copy } from 'lucide-react';
import type { TextbookLocator, VerbatimCitation } from '../types';

export function HighlightedText({
  text,
  highlight,
}: {
  text: string;
  highlight?: string;
}) {
  if (!highlight) {
    return <>{text}</>;
  }
  const idx = text.indexOf(highlight);
  if (idx === -1) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, idx)}
      <mark className="verbatim-mark">{highlight}</mark>
      {text.slice(idx + highlight.length)}
    </>
  );
}

export function LocatorBar({
  locator,
  onOpenContext,
}: {
  locator: TextbookLocator;
  onOpenContext: (corpusId: string, highlight?: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(locator.searchPrefix);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-HTTPS clipboard
      const ta = document.createElement('textarea');
      ta.value = locator.searchPrefix;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const docBadge =
    locator.sourceKind === 'word_textbook'
      ? `Word 正文 ${locator.docFile} 第 ${locator.paraIndex} 段`
      : `课件原文 ${locator.docFile} 第 ${locator.paraIndex} 页`;

  return (
    <div className="locator-bar">
      <div className="locator-bar__coords">
        <span className="locator-coord">{locator.chapter}</span>
        <span className="locator-coord">{locator.section}</span>
        <span className="locator-coord">小标题：{locator.subHeading}</span>
        <span className="locator-coord">{locator.page}</span>
        <span className="locator-coord">{docBadge}</span>
      </div>
      <div className="locator-bar__search">
        <div>
          <span>
            {locator.sourceKind === 'word_textbook'
              ? 'Word 可直接搜索段首：'
              : '课件可搜索首句：'}
          </span>
          <code className="word-prefix">{locator.searchPrefix}</code>
        </div>
        <div className="locator-actions">
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={handleCopy}
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span>{copied ? '已复制段首' : '复制搜索段首'}</span>
          </button>
          <button
            type="button"
            className="btn btn--accent-outline btn--sm"
            onClick={() => onOpenContext(locator.corpusId)}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>原书上下文</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function VerbatimCitationBlock({
  citation,
  onOpenContext,
}: {
  citation: VerbatimCitation;
  onOpenContext: (corpusId: string, highlight?: string) => void;
}) {
  return (
    <div className="verbatim-cite-block">
      <strong className="verbatim-cite-quote">「{citation.quote}」</strong>
      <LocatorBar
        locator={citation}
        onOpenContext={(id) => onOpenContext(id, citation.quote)}
      />
    </div>
  );
}
