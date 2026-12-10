import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Copy, Highlighter } from 'lucide-react';
import type {
  CorpusRecord,
  CuratedCorpusHighlight,
  MockQuestion,
  Problem,
  TextbookLocator,
} from '../types';
import { HighlightedText, LocatorBar } from './VerbatimLocatorBar';
import { RichInline } from './RichExamContent';

export interface AnswerFolioItem {
  corpusId: string;
  noteKey: string;
  locator: TextbookLocator;
  fullText: string;
  highlight: string;
  highlights?: string[];
  marginNote: string;
  importance?: 'core' | 'high' | 'trap';
  isCurated: boolean;
}

function getImportanceMeta(imp?: 'core' | 'high' | 'trap') {
  if (imp === 'core') {
    return { label: '★ 必背核心', cls: 'imp-pill imp-pill--core' };
  }
  if (imp === 'trap') {
    return { label: '⚠ 易错防坑', cls: 'imp-pill imp-pill--trap' };
  }
  return { label: '高频考点', cls: 'imp-pill imp-pill--high' };
}

function inferHighlightSentence(fullText: string, keyword?: string): string {
  const clean = fullText.trim();
  if (!clean) return '';
  const sentences = clean
    .split(/(?<=[。！？；;])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
  if (sentences.length === 0) {
    return clean.slice(0, Math.min(68, clean.length));
  }
  const kw = (keyword ?? '').trim();
  if (kw) {
    const tokens = kw
      .split(/[\s/、，,：:·\-()（）]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    let best = '';
    let bestScore = 0;
    for (const sent of sentences) {
      let sc = 0;
      const low = sent.toLowerCase();
      for (const tok of tokens) {
        if (low.includes(tok.toLowerCase())) sc += tok.length;
      }
      if (sc > bestScore) {
        bestScore = sc;
        best = sent;
      }
    }
    if (best) return best;
  }
  // Pick the first substantive sentence (prefer 16..90 chars)
  const mid = sentences.find((s) => s.length >= 14 && s.length <= 96);
  return mid ?? sentences[0].slice(0, 96);
}

function fromCurated(cur: CuratedCorpusHighlight): AnswerFolioItem {
  return {
    corpusId: cur.corpusId,
    noteKey: cur.checkKey,
    locator: {
      corpusId: cur.corpusId,
      sourceKind: cur.sourceKind,
      docFile: cur.docFile,
      paraIndex: cur.paraIndex,
      chapter: cur.chapter,
      section: cur.section,
      subHeading: cur.subHeading,
      page: cur.page,
      searchPrefix: cur.searchPrefix,
    },
    fullText: cur.fullText,
    highlight: cur.highlight,
    highlights: cur.highlights,
    marginNote: cur.marginNote,
    importance: cur.importance,
    isCurated: true,
  };
}

export function buildQuestionFolioItems(
  q: MockQuestion,
  curatedHighlightMap: Record<string, CuratedCorpusHighlight>,
  corpusMap: Map<string, CorpusRecord>,
  relatedProblem?: Problem | null,
): AnswerFolioItem[] {
  const items: AnswerFolioItem[] = [];
  const seen = new Set<string>();

  const pushCorpusId = (
    cid: string,
    fallbackNote?: string,
    fallbackQuote?: string,
  ) => {
    if (!cid || seen.has(cid)) return;
    const cur = curatedHighlightMap[cid];
    if (cur) {
      seen.add(cid);
      items.push(fromCurated(cur));
      return;
    }
    const rec = corpusMap.get(cid);
    if (!rec) return;
    seen.add(cid);
    const hl =
      fallbackQuote && rec.text.includes(fallbackQuote)
        ? fallbackQuote
        : inferHighlightSentence(rec.text, q.searchKeyword);
    const note =
      fallbackNote?.trim() ||
      `【考点书旁批注 · ${rec.section || rec.chapter}】紧扣本题核心「${q.searchKeyword || '教材定义'}」，核对本段加亮原句与得分关键词，考前可直接对照书页快速背诵。`;
    items.push({
      corpusId: cid,
      noteKey: `q-folio-${cid}`,
      locator: {
        corpusId: rec.id,
        sourceKind: rec.sourceKind,
        docFile: rec.docFile,
        paraIndex: rec.paraIndex,
        chapter: rec.chapter,
        section: rec.section,
        subHeading: rec.subHeading,
        page: rec.page,
        searchPrefix: rec.searchPrefix,
      },
      fullText: rec.text,
      highlight: hl,
      marginNote: note,
      importance: 'high',
      isCurated: false,
    });
  };

  // 1. Primary & secondary anchors attached to the question (enriched to 100% curated at anchors[0])
  for (const anc of q.anchors ?? []) {
    pushCorpusId(anc.corpusId);
    if (items.length >= 2) break;
  }

  // 2. If linked to a deep Problem walkthrough, enrich with its hand-written annotationBundle if space remains
  if (relatedProblem && items.length < 2) {
    for (const ab of relatedProblem.annotationBundle ?? []) {
      if (ab.corpusId) {
        pushCorpusId(ab.corpusId, ab.note);
        if (items.length >= 2) break;
      }
    }
    if (items.length === 0) {
      for (const trig of relatedProblem.triggers ?? []) {
        if (trig.locator?.corpusId) {
          pushCorpusId(trig.locator.corpusId, `【读题触发点】${trig.knowledgePoint}：${trig.why}`);
          if (items.length >= 2) break;
        }
      }
    }
  }

  // 3. Final instant fallback via relatedProblem citations when corpus is still loading
  if (items.length === 0 && relatedProblem) {
    return buildProblemFolioItems(relatedProblem, curatedHighlightMap, corpusMap);
  }

  return items;
}

export function buildProblemFolioItems(
  prob: Problem,
  curatedHighlightMap: Record<string, CuratedCorpusHighlight>,
  corpusMap: Map<string, CorpusRecord>,
): AnswerFolioItem[] {
  const items: AnswerFolioItem[] = [];
  const seen = new Set<string>();

  const quoteByCid = new Map<string, string>();
  const citationByCid = new Map<string, { fullText: string; locator: TextbookLocator; quote: string }>();
  for (const step of prob.steps ?? []) {
    for (const ct of step.citations ?? []) {
      if (ct.corpusId && !citationByCid.has(ct.corpusId)) {
        citationByCid.set(ct.corpusId, {
          fullText: ct.fullText,
          quote: ct.quote,
          locator: {
            corpusId: ct.corpusId,
            sourceKind: ct.sourceKind,
            docFile: ct.docFile,
            paraIndex: ct.paraIndex,
            chapter: ct.chapter,
            section: ct.section,
            subHeading: ct.subHeading,
            page: ct.page,
            searchPrefix: ct.searchPrefix,
          },
        });
        quoteByCid.set(ct.corpusId, ct.quote);
      }
    }
  }

  const pushProblemCid = (
    cid: string,
    bundleNote?: string,
    bundleKey?: string,
    triggerFallback?: { locator: TextbookLocator; note: string },
  ) => {
    if (!cid || seen.has(cid)) return;
    const cur = curatedHighlightMap[cid];
    if (cur) {
      seen.add(cid);
      const base = fromCurated(cur);
      // If problem has a specific exam-tailored bundle note, combine concisely if distinct
      items.push(base);
      return;
    }
    const cit = citationByCid.get(cid);
    const rec = corpusMap.get(cid);
    const fullText = cit?.fullText ?? rec?.text;
    const locator: TextbookLocator | undefined =
      cit?.locator ??
      (rec
        ? {
            corpusId: rec.id,
            sourceKind: rec.sourceKind,
            docFile: rec.docFile,
            paraIndex: rec.paraIndex,
            chapter: rec.chapter,
            section: rec.section,
            subHeading: rec.subHeading,
            page: rec.page,
            searchPrefix: rec.searchPrefix,
          }
        : triggerFallback?.locator);

    if (!fullText || !locator) return;
    seen.add(cid);
    const rawQuote = quoteByCid.get(cid);
    const hl =
      rawQuote && rawQuote.length < fullText.length && fullText.includes(rawQuote)
        ? rawQuote
        : inferHighlightSentence(fullText, prob.triggers[0]?.knowledgePoint || prob.title);
    const note =
      bundleNote?.trim() ||
      triggerFallback?.note ||
      `【真题教材对照】${prob.closingRecap.oneSentenceCore}`;

    items.push({
      corpusId: cid,
      noteKey: bundleKey || `prob-folio-${prob.id}-${cid}`,
      locator,
      fullText,
      highlight: hl,
      marginNote: note,
      importance: 'core',
      isCurated: false,
    });
  };

  // Prioritize curated triggers/citations first, then annotationBundle, then any remaining citations
  const curatedCandidates: Array<{ cid: string; note?: string; key?: string }> = [];
  const otherCandidates: Array<{
    cid: string;
    note?: string;
    key?: string;
    trig?: { locator: TextbookLocator; note: string };
  }> = [];

  for (const ab of prob.annotationBundle ?? []) {
    if (!ab.corpusId) continue;
    if (curatedHighlightMap[ab.corpusId]) {
      curatedCandidates.push({ cid: ab.corpusId, note: ab.note, key: ab.id });
    } else {
      otherCandidates.push({ cid: ab.corpusId, note: ab.note, key: ab.id });
    }
  }
  for (const trig of prob.triggers ?? []) {
    const cid = trig.locator?.corpusId;
    if (!cid) continue;
    const note = `【读题触发】${trig.knowledgePoint} —— ${trig.why}`;
    if (curatedHighlightMap[cid]) {
      curatedCandidates.push({ cid, note });
    } else {
      otherCandidates.push({ cid, note, trig: { locator: trig.locator, note } });
    }
  }
  for (const [cid] of citationByCid) {
    if (curatedHighlightMap[cid]) {
      curatedCandidates.push({ cid });
    } else {
      otherCandidates.push({ cid });
    }
  }

  for (const c of curatedCandidates) {
    pushProblemCid(c.cid, c.note, c.key);
    if (items.length >= 2) break;
  }
  for (const c of otherCandidates) {
    if (items.length >= 2) break;
    pushProblemCid(c.cid, c.note, c.key, c.trig);
  }

  // 3. Final instant fallback via relatedProblem citations when corpus is still loading
  if (items.length === 0 && relatedProblem) {
    return buildProblemFolioItems(relatedProblem, curatedHighlightMap, corpusMap);
  }

  return items;
}

interface AnswerFolioCardsProps {
  items: AnswerFolioItem[];
  scopeId: string;
  checkedIds: Record<string, boolean>;
  customNotes: Record<string, string>;
  onToggleChecked: (key: string) => void;
  onUpdateCustomNote: (key: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onCopied?: (msg: string) => void;
  onNextQuestion?: () => void;
  defaultExpandedCount?: number;
}

export function AnswerFolioCards({
  items,
  scopeId,
  checkedIds,
  customNotes,
  onToggleChecked,
  onUpdateCustomNote,
  onOpenContext,
  onCopied,
  onNextQuestion,
  defaultExpandedCount = 1,
}: AnswerFolioCardsProps) {
  const [showAll, setShowAll] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setShowAll(false);
  }, [scopeId]);

  const checkedCount = useMemo(
    () => items.filter((it) => Boolean(checkedIds[it.noteKey])).length,
    [items, checkedIds],
  );

  const visibleItems = showAll ? items : items.slice(0, defaultExpandedCount);
  const hiddenCount = Math.max(0, items.length - visibleItems.length);

  const handleCopyPrefix = useCallback(
    async (noteKey: string, prefix: string) => {
      try {
        await navigator.clipboard.writeText(prefix);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = prefix;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedKey(noteKey);
      onCopied?.('已复制段首，去教材 Word Ctrl+F 即可秒定位');
      window.setTimeout(() => setCopiedKey(null), 1600);
    },
    [onCopied],
  );

  const handleCheckAndAdvance = useCallback(
    (item: AnswerFolioItem, idx: number) => {
      if (!checkedIds[item.noteKey]) {
        onToggleChecked(item.noteKey);
      }
      if (idx + 1 < items.length) {
        if (!showAll && idx + 1 >= defaultExpandedCount) {
          setShowAll(true);
        }
        const nextId = `ans-folio-${scopeId}-${idx + 1}`;
        window.requestAnimationFrame(() => {
          document.getElementById(nextId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      } else if (onNextQuestion) {
        onCopied?.('已勾书，进入下一题');
        onNextQuestion();
      } else {
        onOpenContext(item.corpusId, item.highlight);
      }
    },
    [
      checkedIds,
      onToggleChecked,
      items.length,
      showAll,
      defaultExpandedCount,
      scopeId,
      onNextQuestion,
      onCopied,
      onOpenContext,
    ],
  );

  if (items.length === 0) return null;

  return (
    <section className="answer-folio-wrap" aria-label="本题对应的教材金橙色原句与书旁批注">
      <div className="answer-folio-head">
        <div className="answer-folio-head__title">
          <Highlighter size={14} aria-hidden="true" />
          <strong>本题对应教材金橙色原句与书旁批注</strong>
          <span className="badge badge--accent num" style={{ padding: '1px 7px', fontSize: '11px' }}>
            已勾书 {checkedCount}/{items.length}
          </span>
        </div>
        <span className="answer-folio-head__hint">勾选与个人笔记与「考纲精读」实时同步</span>
      </div>

      <div className="answer-folio-list">
        {visibleItems.map((item, idx) => {
          const isChecked = Boolean(checkedIds[item.noteKey]);
          const customNote = customNotes[item.noteKey] ?? '';
          const imp = getImportanceMeta(item.importance);
          const hasNextCard = idx + 1 < items.length;
          const nextBtnLabel = hasNextCard
            ? isChecked
              ? '看下一处高亮'
              : '勾完跳下一处'
            : onNextQuestion
              ? isChecked
                ? '去下一题'
                : '勾完去下一题'
              : isChecked
                ? '看教材上下文'
                : '勾完看上下文';

          return (
            <article
              key={`${scopeId}-${item.corpusId}`}
              id={`ans-folio-${scopeId}-${idx}`}
              className={isChecked ? 'folio-row folio-row--checked folio-row--answer' : 'folio-row folio-row--answer'}
            >
              <div className="folio-passage">
                <div className="role-quote">
                  <div>
                    <div className="folio-passage__head">
                      <div className="folio-passage__badges">
                        <span className="folio-page-pill">
                          {item.locator.page || '教材'} · ¶{item.locator.paraIndex}
                        </span>
                        <span className={imp.cls}>{imp.label}</span>
                        {isChecked && (
                          <span
                            className="badge badge--success"
                            style={{ padding: '1px 6px', fontSize: '11px' }}
                          >
                            <Check size={11} aria-hidden="true" />
                            已勾书
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="folio-quick-copy"
                        title="复制本段段首去 Word Ctrl+F 快速找页"
                        onClick={() => handleCopyPrefix(item.noteKey, item.locator.searchPrefix)}
                      >
                        {copiedKey === item.noteKey ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <Copy size={12} aria-hidden="true" />
                        )}
                        <span>{copiedKey === item.noteKey ? '已复制段首' : '复制段首'}</span>
                      </button>
                    </div>

                    <p className="folio-text">
                      <HighlightedText
                        text={item.fullText}
                        highlight={item.highlight}
                        highlights={item.highlights}
                      />
                    </p>
                  </div>

                  <LocatorBar
                    locator={item.locator}
                    onCopied={onCopied}
                    onOpenContext={(cid) => onOpenContext(cid, item.highlight)}
                  />
                </div>
              </div>

              <aside className="folio-margin" aria-label="教材旁批注">
                <div className="margin-head">
                  <span className="margin-label">
                    <span className="margin-badge-char" aria-hidden="true">
                      批
                    </span>
                    <span>建议写在该段书旁</span>
                  </span>
                  <label className="check-toggle">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleChecked(item.noteKey)}
                    />
                    <span>{isChecked ? '已勾到书上' : '标记已勾'}</span>
                  </label>
                </div>

                <p className="margin-note-body">
                  <RichInline text={item.marginNote} />
                </p>

                <label htmlFor={`ans-note-${scopeId}-${idx}`} className="visually-hidden">
                  补充我的个人旁批注
                </label>
                <textarea
                  id={`ans-note-${scopeId}-${idx}`}
                  className="personal-note-input"
                  placeholder="补充我自己的易错提醒或纸质书页码记号…"
                  value={customNote}
                  onChange={(e) => onUpdateCustomNote(item.noteKey, e.target.value)}
                />

                <div className="margin-foot-row">
                  <span className="autosave-hint">输入即自动保存到本机</span>
                  <button
                    type="button"
                    className="fw-table-link"
                    onClick={() => handleCheckAndAdvance(item, idx)}
                  >
                    <span>{nextBtnLabel}</span>
                    <ArrowRight size={11} aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </article>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          className="btn btn--quiet btn--xs answer-folio-more"
          onClick={() => setShowAll(true)}
        >
          <ChevronDown size={13} aria-hidden="true" />
          <span>展开其余 {hiddenCount} 处关联教材金橙原句</span>
        </button>
      )}
      {showAll && items.length > defaultExpandedCount && (
        <button
          type="button"
          className="btn btn--quiet btn--xs answer-folio-more"
          onClick={() => setShowAll(false)}
        >
          <ChevronUp size={13} aria-hidden="true" />
          <span>收起次要关联段落</span>
        </button>
      )}
    </section>
  );
}
