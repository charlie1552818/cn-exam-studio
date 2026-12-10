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
import { IpBinaryCheatSheet, shouldShowIpBinaryCheatSheet } from './IpBinaryCheatSheet';

export interface AnswerFolioItem {
  corpusId: string;
  noteKey: string;
  locator: TextbookLocator;
  fullText: string;
  highlight: string;
  highlights?: string[];
  marginNote: string;
  examTip?: string;
  sourceTag?: string;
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

function fromCurated(
  cur: CuratedCorpusHighlight,
  examTip?: string,
  sourceTag?: string,
): AnswerFolioItem {
  const cleanTip = examTip?.trim();
  const distinctTip =
    cleanTip && cleanTip !== cur.marginNote.trim() ? cleanTip : undefined;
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
    examTip: distinctTip,
    sourceTag: sourceTag?.trim() || undefined,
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
    sourceTag?: string,
    fallbackQuote?: string,
  ) => {
    if (!cid || seen.has(cid)) return;
    const cur = curatedHighlightMap[cid];
    if (cur) {
      seen.add(cid);
      items.push(fromCurated(cur, fallbackNote, sourceTag));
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
      sourceTag: sourceTag?.trim() || undefined,
      importance: 'high',
      isCurated: false,
    });
  };

  // 1. If linked to a deep hand-verified Problem walkthrough, emit ALL of its tailored annotationBundle cards first (zero truncation)
  if (relatedProblem && (relatedProblem.annotationBundle?.length ?? 0) > 0) {
    for (const ab of relatedProblem.annotationBundle) {
      if (ab.corpusId) {
        pushCorpusId(ab.corpusId, ab.note, ab.sourceTag);
      }
    }
  }

  // 2. Include ALL multi-concept anchors attached to the question (zero truncation)
  for (const anc of q.anchors ?? []) {
    pushCorpusId(anc.corpusId);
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
    sourceTag?: string,
    triggerFallback?: { locator: TextbookLocator; note: string },
  ) => {
    if (!cid || seen.has(cid)) return;
    const cur = curatedHighlightMap[cid];
    if (cur) {
      seen.add(cid);
      items.push(fromCurated(cur, bundleNote, sourceTag));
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
      sourceTag: sourceTag?.trim() || undefined,
      importance: 'core',
      isCurated: false,
    });
  };

  // Emit ALL hand-verified annotationBundle items in exact textbook/pedagogical order (NO truncation!)
  if ((prob.annotationBundle?.length ?? 0) > 0) {
    for (const ab of prob.annotationBundle) {
      if (ab.corpusId) {
        pushProblemCid(ab.corpusId, ab.note, ab.id, ab.sourceTag);
      }
    }
  } else {
    // Fallback if a problem has no annotationBundle: emit ALL triggers + step citations (NO truncation!)
    for (const trig of prob.triggers ?? []) {
      const cid = trig.locator?.corpusId;
      if (!cid) continue;
      const note = `【读题触发】${trig.knowledgePoint} —— ${trig.why}`;
      pushProblemCid(cid, note, undefined, trig.knowledgePoint, { locator: trig.locator, note });
    }
    for (const [cid] of citationByCid) {
      pushProblemCid(cid);
    }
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
  defaultExpandedCount = 99,
}: AnswerFolioCardsProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setCollapsed(false);
  }, [scopeId]);

  const checkedCount = useMemo(
    () => items.filter((it) => Boolean(checkedIds[it.noteKey])).length,
    [items, checkedIds],
  );

  const visibleItems = collapsed ? items.slice(0, Math.min(2, defaultExpandedCount)) : items.slice(0, defaultExpandedCount);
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
        if (collapsed) {
          setCollapsed(false);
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
      collapsed,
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
          <strong>本题全考点教材金橙色原句与书旁批注</strong>
          <span className="badge badge--accent num" style={{ padding: '1px 7px', fontSize: '11px' }}>
            共 {items.length} 处 · 已勾书 {checkedCount}/{items.length}
          </span>
        </div>
        <div className="answer-folio-head__actions">
          <span className="answer-folio-head__hint">勾选与个人笔记与「考纲精读」实时同步</span>
          {items.length >= 4 && (
            <button
              type="button"
              className="btn btn--quiet btn--xs"
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? (
                <>
                  <ChevronDown size={12} aria-hidden="true" />
                  <span>展开全部 {items.length} 处</span>
                </>
              ) : (
                <>
                  <ChevronUp size={12} aria-hidden="true" />
                  <span>收起部分</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="answer-folio-list">
        {(() => {
          let ipSheetShownOnce = false;
          return visibleItems.map((item, idx) => {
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
            const showIpSheet = shouldShowIpBinaryCheatSheet(
              item.corpusId,
              `${item.examTip ?? ''} ${item.marginNote} ${item.sourceTag ?? ''}`,
            );
            const openIpByDefault = showIpSheet && !ipSheetShownOnce;
            if (showIpSheet) ipSheetShownOnce = true;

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
                          {items.length > 1 && (
                            <span className="folio-index-pill num">
                              考点 {idx + 1}/{items.length}
                            </span>
                          )}
                          <span className="folio-page-pill">
                            {item.locator.page || '教材'} · ¶{item.locator.paraIndex}
                          </span>
                          <span className={imp.cls}>{imp.label}</span>
                          {item.sourceTag && (
                            <span className="folio-source-tag">
                              <RichInline text={item.sourceTag} />
                            </span>
                          )}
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
                      <span>{item.examTip ? '本题针对性书旁批注' : '建议写在该段书旁'}</span>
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
                    <RichInline text={item.examTip ?? item.marginNote} />
                  </p>

                  {item.examTip && item.marginNote && (
                    <p className="margin-generic-note">
                      <strong>教材通则：</strong>
                      <RichInline text={item.marginNote} />
                    </p>
                  )}

                  {showIpSheet && (
                    <IpBinaryCheatSheet defaultOpen={openIpByDefault} compact={!openIpByDefault} />
                  )}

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
          });
        })()}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          className="btn btn--quiet btn--xs answer-folio-more"
          onClick={() => setCollapsed(false)}
        >
          <ChevronDown size={13} aria-hidden="true" />
          <span>展开其余 {hiddenCount} 处本题考点教材金橙原句</span>
        </button>
      )}
    </section>
  );
}
