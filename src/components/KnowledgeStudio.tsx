import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  Check,
  CheckCheck,
  Compass,
  Copy,
  Highlighter,
  List,
  Presentation,
  Sparkles,
} from 'lucide-react';
import type {
  CardAnchor,
  Chapter,
  GuideJumpTarget,
  KnowledgeCard,
  Problem,
  UserAnnotationState,
} from '../types';
import { HighlightedText, LocatorBar } from './VerbatimLocatorBar';
import { RichInline } from './RichExamContent';
import { IpBinaryCheatSheet, shouldShowIpBinaryCheatSheet } from './IpBinaryCheatSheet';
import { parsePptRefChips } from '../utils/pptRefParser';
import { MobileSheet, ScrollStrip } from './UiPrimitives';

interface Props {
  chapters: Chapter[];
  cards: KnowledgeCard[];
  problems: Problem[];
  selectedChapter: string;
  selectedCardId: string;
  guideJumpTarget?: GuideJumpTarget | null;
  userState: UserAnnotationState;
  onSelectChapter: (chId: string) => void;
  onSelectCard: (cardId: string) => void;
  onToggleChecked: (key: string) => void;
  onBatchSetChecked?: (keys: string[], checked: boolean) => void;
  onUpdateCustomNote: (key: string, note: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onJumpToProblem: (problemId: string) => void;
  onCopied?: (msg: string) => void;
}

type StudyMode = 'cards' | 'book';
type StatusFilter = 'all' | 'todo' | 'done' | 'core' | 'trap';

interface OrderedAnchorEntry {
  anchor: CardAnchor;
  origIdx: number;
  noteKey: string;
  card: KnowledgeCard;
  chapterNum: number;
  docOrder: number;
}

function getDocOrder(docFile: string): number {
  if (docFile.includes('Ch1-3')) return 1;
  if (docFile.includes('Ch4')) return 2;
  if (docFile.includes('Ch5')) return 3;
  return 4;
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

export function KnowledgeStudio({
  chapters,
  cards,
  problems,
  selectedChapter,
  selectedCardId,
  guideJumpTarget,
  userState,
  onSelectChapter,
  onSelectCard,
  onToggleChecked,
  onBatchSetChecked,
  onUpdateCustomNote,
  onOpenContext,
  onOpenPptRef,
  onJumpToProblem,
  onCopied,
}: Props) {
  const [filterText, setFilterText] = useState('');
  const [studyMode, setStudyMode] = useState<StudyMode>('cards');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [mobileIndexOpen, setMobileIndexOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [bookVisibleLimit, setBookVisibleLimit] = useState<number>(60);

  const chapterNumMap = useMemo(() => {
    const m = new Map<string, number>();
    chapters.forEach((ch) => m.set(ch.id, ch.num));
    return m;
  }, [chapters]);

  const chapterMap = useMemo(() => {
    const m = new Map<string, Chapter>();
    chapters.forEach((ch) => m.set(ch.id, ch));
    return m;
  }, [chapters]);

  const problemMap = useMemo(() => {
    const m = new Map<string, Problem>();
    problems.forEach((p) => m.set(p.id, p));
    return m;
  }, [problems]);

  // All anchors in current chapter scope, strictly sorted in textbook page & paragraph order
  const scopedOrderedAnchors = useMemo<OrderedAnchorEntry[]>(() => {
    const list: OrderedAnchorEntry[] = [];
    for (const card of cards) {
      if (selectedChapter !== 'all' && card.chapterId !== selectedChapter) continue;
      const chNum = chapterNumMap.get(card.chapterId) ?? 99;
      card.anchors.forEach((anchor, origIdx) => {
        list.push({
          anchor,
          origIdx,
          noteKey: `${card.id}-a-${origIdx}`,
          card,
          chapterNum: chNum,
          docOrder: getDocOrder(anchor.docFile),
        });
      });
    }
    list.sort(
      (a, b) =>
        a.chapterNum - b.chapterNum ||
        a.docOrder - b.docOrder ||
        a.anchor.paraIndex - b.anchor.paraIndex ||
        a.origIdx - b.origIdx,
    );
    return list;
  }, [cards, selectedChapter, chapterNumMap]);

  // Global stats for current scope (all 6 chapters or selected chapter)
  const scopeStats = useMemo(() => {
    let checked = 0;
    let core = 0;
    let trap = 0;
    for (const item of scopedOrderedAnchors) {
      if (userState.checkedIds[item.noteKey]) checked += 1;
      if (item.anchor.importance === 'core') core += 1;
      if (item.anchor.importance === 'trap') trap += 1;
    }
    const total = scopedOrderedAnchors.length;
    const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
    return { total, checked, todo: total - checked, core, trap, pct };
  }, [scopedOrderedAnchors, userState.checkedIds]);

  const matchesStatusAndQuery = useCallback(
    (entry: OrderedAnchorEntry, qLower: string) => {
      const isChecked = !!userState.checkedIds[entry.noteKey];
      if (statusFilter === 'todo' && isChecked) return false;
      if (statusFilter === 'done' && !isChecked) return false;
      if (statusFilter === 'core' && entry.anchor.importance !== 'core') return false;
      if (statusFilter === 'trap' && entry.anchor.importance !== 'trap') return false;
      if (!qLower) return true;
      return (
        entry.anchor.fullText.toLowerCase().includes(qLower) ||
        entry.anchor.marginNote.toLowerCase().includes(qLower) ||
        entry.anchor.section.toLowerCase().includes(qLower) ||
        entry.anchor.page.toLowerCase().includes(qLower) ||
        entry.card.title.toLowerCase().includes(qLower) ||
        entry.card.syllabusTag.toLowerCase().includes(qLower)
      );
    },
    [statusFilter, userState.checkedIds],
  );

  // Filtered entries for "全书逐页带过" linear mode
  const filteredBookEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return scopedOrderedAnchors.filter((e) => matchesStatusAndQuery(e, q));
  }, [scopedOrderedAnchors, filterText, matchesStatusAndQuery]);

  // Cards visible in "按节精读" mode
  const visibleCards = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return cards.filter((c) => {
      if (selectedChapter !== 'all' && c.chapterId !== selectedChapter) return false;
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.syllabusTag.toLowerCase().includes(q) ||
        c.anchors.some(
          (a) =>
            a.fullText.toLowerCase().includes(q) ||
            a.marginNote.toLowerCase().includes(q) ||
            a.page.toLowerCase().includes(q) ||
            a.section.toLowerCase().includes(q),
        );
      if (!matchesQuery) return false;
      if (statusFilter === 'all') return true;
      return c.anchors.some((a, idx) => {
        const isChecked = !!userState.checkedIds[`${c.id}-a-${idx}`];
        if (statusFilter === 'todo') return !isChecked;
        if (statusFilter === 'done') return isChecked;
        if (statusFilter === 'core') return a.importance === 'core';
        if (statusFilter === 'trap') return a.importance === 'trap';
        return true;
      });
    });
  }, [cards, selectedChapter, filterText, statusFilter, userState.checkedIds]);

  const activeCard =
    visibleCards.find((c) => c.id === selectedCardId) ?? visibleCards[0] ?? null;

  const activeCardIdx = activeCard
    ? Math.max(0, visibleCards.findIndex((c) => c.id === activeCard.id))
    : 0;

  const activeChapterObj = activeCard
    ? chapterMap.get(activeCard.chapterId)
    : chapterMap.get(selectedChapter);

  // Active card's anchors sorted in true textbook page order (while preserving origIdx for localStorage keys!)
  const activeCardOrderedAnchors = useMemo(() => {
    if (!activeCard) return [];
    const chNum = chapterNumMap.get(activeCard.chapterId) ?? 99;
    const q = filterText.trim().toLowerCase();
    const list: OrderedAnchorEntry[] = activeCard.anchors.map((anchor, origIdx) => ({
      anchor,
      origIdx,
      noteKey: `${activeCard.id}-a-${origIdx}`,
      card: activeCard,
      chapterNum: chNum,
      docOrder: getDocOrder(anchor.docFile),
    }));
    list.sort(
      (a, b) =>
        a.docOrder - b.docOrder ||
        a.anchor.paraIndex - b.anchor.paraIndex ||
        a.origIdx - b.origIdx,
    );
    return list.filter((e) => {
      const isChecked = !!userState.checkedIds[e.noteKey];
      if (statusFilter === 'todo' && isChecked) return false;
      if (statusFilter === 'done' && !isChecked) return false;
      if (statusFilter === 'core' && e.anchor.importance !== 'core') return false;
      if (statusFilter === 'trap' && e.anchor.importance !== 'trap') return false;
      // In card mode, if user searched a card title, show all anchors in that card unless query directly matches passages
      if (!q) return true;
      const cardMetaHit =
        activeCard.title.toLowerCase().includes(q) ||
        activeCard.syllabusTag.toLowerCase().includes(q);
      if (cardMetaHit) return true;
      return (
        e.anchor.fullText.toLowerCase().includes(q) ||
        e.anchor.marginNote.toLowerCase().includes(q) ||
        e.anchor.page.toLowerCase().includes(q) ||
        e.anchor.section.toLowerCase().includes(q)
      );
    });
  }, [activeCard, chapterNumMap, filterText, statusFilter, userState.checkedIds]);

  const activeCardAllKeys = useMemo(
    () => (activeCard ? activeCard.anchors.map((_, idx) => `${activeCard.id}-a-${idx}`) : []),
    [activeCard],
  );
  const activeCardAllChecked =
    activeCardAllKeys.length > 0 &&
    activeCardAllKeys.every((k) => Boolean(userState.checkedIds[k]));

  // Group paginated book entries by Chapter -> Card/Section for crisp textbook walkthrough
  const visibleBookSlice = useMemo(() => {
    const cap = selectedChapter === 'all' ? bookVisibleLimit : filteredBookEntries.length;
    return filteredBookEntries.slice(0, cap);
  }, [filteredBookEntries, selectedChapter, bookVisibleLimit]);

  const bookChapterGroups = useMemo(() => {
    const groups: Array<{
      chapterId: string;
      chapterTitle: string;
      sections: Array<{
        card: KnowledgeCard;
        sectionLabel: string;
        items: OrderedAnchorEntry[];
      }>;
    }> = [];
    const chIndex = new Map<string, number>();

    for (const item of visibleBookSlice) {
      let gIdx = chIndex.get(item.card.chapterId);
      if (gIdx === undefined) {
        const chObj = chapterMap.get(item.card.chapterId);
        gIdx = groups.length;
        chIndex.set(item.card.chapterId, gIdx);
        groups.push({
          chapterId: item.card.chapterId,
          chapterTitle: chObj
            ? chObj.title.startsWith('第')
              ? chObj.title
              : `第 ${chObj.num} 章 ${chObj.title}`
            : item.anchor.chapter,
          sections: [],
        });
      }
      const grp = groups[gIdx];
      const secLabel = item.anchor.section || item.card.syllabusTag;
      const lastSec = grp.sections[grp.sections.length - 1];
      if (lastSec && lastSec.card.id === item.card.id && lastSec.sectionLabel === secLabel) {
        lastSec.items.push(item);
      } else {
        grp.sections.push({
          card: item.card,
          sectionLabel: secLabel,
          items: [item],
        });
      }
    }
    return groups;
  }, [visibleBookSlice, chapterMap]);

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

  const triggerScrollFlash = useCallback((noteKey: string) => {
    setFlashKey(noteKey);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const el = document.getElementById(`anchor-${noteKey}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 90);
    });
    window.setTimeout(() => {
      setFlashKey((cur) => (cur === noteKey ? null : cur));
    }, 2400);
  }, []);

  // Respond to precision hyperlinks from KnowledgeFramework (mind-map boxes, chapter bullets, cheatsheet rows)
  useEffect(() => {
    if (!guideJumpTarget) return;
    const nextMode: StudyMode = guideJumpTarget.mode ?? 'book';
    setStudyMode(nextMode);
    setStatusFilter('all');
    setFilterText('');

    const targetList = scopedOrderedAnchors;
    if (targetList.length === 0) return;

    let targetIdx = -1;
    if (guideJumpTarget.corpusId) {
      targetIdx = targetList.findIndex(
        (e) =>
          e.anchor.corpusId === guideJumpTarget.corpusId &&
          (!guideJumpTarget.cardId || e.card.id === guideJumpTarget.cardId),
      );
      if (targetIdx === -1) {
        targetIdx = targetList.findIndex((e) => e.anchor.corpusId === guideJumpTarget.corpusId);
      }
    }
    if (targetIdx === -1 && guideJumpTarget.cardId) {
      targetIdx = targetList.findIndex((e) => e.card.id === guideJumpTarget.cardId);
    }
    if (targetIdx === -1) {
      // Default to first unchecked passage in scope (or very first passage)
      targetIdx = targetList.findIndex((e) => !userState.checkedIds[e.noteKey]);
      if (targetIdx === -1) targetIdx = 0;
    }

    const hit = targetList[targetIdx];
    if (!hit) return;

    if (nextMode === 'book' && targetIdx >= bookVisibleLimit) {
      setBookVisibleLimit(targetIdx + 30);
    } else if (nextMode === 'cards' && hit.card.id !== selectedCardId) {
      onSelectCard(hit.card.id);
    }

    if (guideJumpTarget.corpusId || guideJumpTarget.cardId) {
      triggerScrollFlash(hit.noteKey);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setFlashKey(hit.noteKey);
      window.setTimeout(() => {
        setFlashKey((cur) => (cur === hit.noteKey ? null : cur));
      }, 2200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideJumpTarget?.nonce]);

  const handleCheckAndAdvance = useCallback(
    (entry: OrderedAnchorEntry) => {
      if (!userState.checkedIds[entry.noteKey]) {
        onToggleChecked(entry.noteKey);
      }
      const curIdx = scopedOrderedAnchors.findIndex((e) => e.noteKey === entry.noteKey);
      const nextEntry =
        curIdx >= 0 && curIdx + 1 < scopedOrderedAnchors.length
          ? scopedOrderedAnchors[curIdx + 1]
          : null;
      if (!nextEntry) {
        onCopied?.('本范围最后一处高亮已勾完！');
        return;
      }
      if (studyMode === 'cards') {
        if (nextEntry.card.id !== activeCard?.id) {
          onSelectCard(nextEntry.card.id);
        }
        triggerScrollFlash(nextEntry.noteKey);
      } else {
        const idxInFiltered = filteredBookEntries.findIndex((e) => e.noteKey === nextEntry.noteKey);
        if (idxInFiltered >= bookVisibleLimit) {
          setBookVisibleLimit(idxInFiltered + 25);
        }
        triggerScrollFlash(nextEntry.noteKey);
      }
    },
    [
      userState.checkedIds,
      onToggleChecked,
      scopedOrderedAnchors,
      onCopied,
      studyMode,
      activeCard?.id,
      onSelectCard,
      triggerScrollFlash,
      filteredBookEntries,
      bookVisibleLimit,
    ],
  );

  const handleJumpNextUnchecked = useCallback(() => {
    const nextItem = scopedOrderedAnchors.find((e) => !userState.checkedIds[e.noteKey]);
    if (!nextItem) {
      onCopied?.('当前范围全部考点已勾完！');
      return;
    }
    if (statusFilter === 'done') {
      setStatusFilter('all');
    }
    if (studyMode === 'cards') {
      if (activeCard?.id !== nextItem.card.id) {
        onSelectCard(nextItem.card.id);
      }
      triggerScrollFlash(nextItem.noteKey);
    } else {
      const idxInBook = filteredBookEntries.findIndex((e) => e.noteKey === nextItem.noteKey);
      if (idxInBook === -1) {
        setStatusFilter('all');
        setFilterText('');
        const fullIdx = scopedOrderedAnchors.findIndex((e) => e.noteKey === nextItem.noteKey);
        if (fullIdx >= bookVisibleLimit) {
          setBookVisibleLimit(fullIdx + 20);
        }
      } else if (idxInBook >= bookVisibleLimit) {
        setBookVisibleLimit(idxInBook + 20);
      }
      triggerScrollFlash(nextItem.noteKey);
    }
  }, [
    scopedOrderedAnchors,
    userState.checkedIds,
    statusFilter,
    studyMode,
    activeCard,
    onSelectCard,
    triggerScrollFlash,
    filteredBookEntries,
    bookVisibleLimit,
    onCopied,
  ]);

  const renderAnchorRow = (entry: OrderedAnchorEntry, prevEntry: OrderedAnchorEntry | null) => {
    const { anchor: anc, noteKey } = entry;
    const isChecked = !!userState.checkedIds[noteKey];
    const customNote = userState.customNotes[noteKey] ?? '';
    const isSameAsPrev =
      !!prevEntry &&
      prevEntry.anchor.page === anc.page &&
      prevEntry.anchor.section === anc.section;
    const imp = getImportanceMeta(anc.importance);
    const isFlashing = flashKey === noteKey;
    const rowCls = [
      'folio-row',
      isChecked ? 'folio-row--checked' : '',
      isFlashing ? 'folio-row--flash' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <article key={noteKey} id={`anchor-${noteKey}`} className={rowCls}>
        <div className="folio-passage">
          <div className="role-quote">
            <div>
              <div className="folio-passage__head">
                <div className="folio-passage__badges">
                  <span className="folio-page-pill">
                    {anc.page || (anc.sourceKind === 'ch6_ppt' ? `S${anc.paraIndex}` : '教材')} · ¶
                    {anc.paraIndex}
                  </span>
                  <span className={imp.cls}>{imp.label}</span>
                  {isChecked && (
                    <span className="badge badge--success" style={{ padding: '1px 6px', fontSize: '11px' }}>
                      <Check size={11} aria-hidden="true" />
                      已勾书
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="folio-quick-copy"
                  title="复制本段段首去 Word Ctrl+F 快速找页"
                  onClick={() => handleCopyPrefix(noteKey, anc.searchPrefix)}
                >
                  {copiedKey === noteKey ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  <span>{copiedKey === noteKey ? '已复制段首' : '复制段首'}</span>
                </button>
              </div>

              <p className="folio-text">
                <HighlightedText
                  text={anc.fullText}
                  highlight={anc.highlight}
                  highlights={anc.highlights}
                />
              </p>
            </div>

            <LocatorBar
              locator={anc}
              compactParaOnly={isSameAsPrev}
              onCopied={onCopied}
              onOpenContext={(id) => onOpenContext(id, anc.highlight)}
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
                onChange={() => onToggleChecked(noteKey)}
              />
              <span>{isChecked ? '已勾到书上' : '标记已勾'}</span>
            </label>
          </div>
          <p className="margin-note-body">
            <RichInline text={anc.marginNote} />
          </p>
          {shouldShowIpBinaryCheatSheet(anc.corpusId, anc.marginNote) && (
            <IpBinaryCheatSheet
              defaultOpen={
                anc.corpusId === 'Ch4_Part1-P173' ||
                anc.corpusId === 'Ch4_Part1-P205' ||
                anc.corpusId === 'Ch4_Part1-P208'
              }
              compact={true}
            />
          )}
          <label htmlFor={`note-${noteKey}`} className="visually-hidden">
            补充我的个人旁批注
          </label>
          <textarea
            id={`note-${noteKey}`}
            className="personal-note-input"
            placeholder="补充我自己的易错提醒或纸质书页码记号…"
            value={customNote}
            onChange={(e) => onUpdateCustomNote(noteKey, e.target.value)}
          />
          <div className="margin-foot-row">
            <span className="autosave-hint">输入即自动保存到本机</span>
            <button
              type="button"
              className="fw-table-link"
              title="标记本段已勾并平滑滚动到书本下一处金橙高亮"
              onClick={() => handleCheckAndAdvance(entry)}
            >
              <span>{isChecked ? '看下一处高亮' : '勾完跳下一处'}</span>
              <ArrowRight size={11} aria-hidden="true" />
            </button>
          </div>
        </aside>
      </article>
    );
  };

  const scopeLabel =
    selectedChapter === 'all'
      ? '全书第 1～6 章'
      : chapterMap.get(selectedChapter)?.title ?? '当前章节';

  return (
    <div>
      {/* Chapter filter bar */}
      <div className="toolbar-row">
        <ScrollStrip role="group" ariaLabel="按章节筛选考纲精读卡片" className="toolbar-row__strip">
          <button
            type="button"
            className={selectedChapter === 'all' ? 'chip chip--active' : 'chip'}
            aria-pressed={selectedChapter === 'all'}
            onClick={() => onSelectChapter('all')}
          >
            全部 6 章 ({cards.length} 节)
          </button>
          {chapters.map((ch) => {
            const chCards = cards.filter((c) => c.chapterId === ch.id);
            const chTotal = chCards.reduce((s, c) => s + c.anchors.length, 0);
            const chDone = chCards.reduce(
              (s, c) =>
                s + c.anchors.filter((_, idx) => Boolean(userState.checkedIds[`${c.id}-a-${idx}`])).length,
              0,
            );
            return (
              <button
                key={ch.id}
                type="button"
                className={selectedChapter === ch.id ? 'chip chip--active' : 'chip'}
                aria-pressed={selectedChapter === ch.id}
                onClick={() => onSelectChapter(ch.id)}
              >
                <span>{ch.title.startsWith('第') ? ch.title : `第 ${ch.num} 章 ${ch.title}`}</span>
                <span className="num" style={{ opacity: 0.82, fontSize: '11px' }}>
                  {chDone}/{chTotal}
                </span>
              </button>
            );
          })}
        </ScrollStrip>
        <div className="toolbar-row__right">
          {activeChapterObj && studyMode === 'cards' && (
            <span
              className="badge"
              style={{ whiteSpace: 'normal', lineHeight: 1.45, maxWidth: '100%' }}
              title={activeChapterObj.recommendedExercises}
            >
              {activeChapterObj.recommendedExercises}
            </span>
          )}
          {studyMode === 'cards' && (
            <button
              type="button"
              className="btn btn--secondary btn--sm mobile-index-toggle"
              aria-expanded={mobileIndexOpen}
              onClick={() => setMobileIndexOpen((o) => !o)}
            >
              <List size={14} aria-hidden="true" />
              {mobileIndexOpen ? '收起目录' : '目录'}
            </button>
          )}
        </div>
      </div>

      {/* Golden-Orange Guided Textbook Walkthrough Bar */}
      <section className="guide-bar" aria-label="勾教材总进度与逐页带过控制栏">
        <div className="guide-bar__top">
          <div className="guide-bar__summary">
            <span className="guide-bar__title">
              <span className="guide-bar__title-dot" aria-hidden="true" />
              <Highlighter size={15} aria-hidden="true" />
              <span>{scopeLabel} · 金橙色教材勾画清单</span>
            </span>
            <span className="guide-bar__stat num">
              已勾 {scopeStats.checked} / {scopeStats.total} 处（{scopeStats.pct}%）
            </span>
            <span className="guide-bar__sub num">
              含 ★ 必背核心 {scopeStats.core} 处 · ⚠ 易错防坑 {scopeStats.trap} 处
            </span>
          </div>

          <div className="guide-bar__controls">
            <div className="mode-switch" role="group" aria-label="切换按节精读或全书逐页带过">
              <button
                type="button"
                className="mode-switch__btn"
                aria-pressed={studyMode === 'cards'}
                onClick={() => setStudyMode('cards')}
              >
                <BookMarked size={14} aria-hidden="true" />
                <span>按节精读 ({cards.length} 节)</span>
              </button>
              <button
                type="button"
                className="mode-switch__btn"
                aria-pressed={studyMode === 'book'}
                onClick={() => setStudyMode('book')}
              >
                <Compass size={14} aria-hidden="true" />
                <span>全书逐页带过</span>
              </button>
            </div>

            <button
              type="button"
              className="btn btn--gold btn--sm"
              disabled={scopeStats.todo === 0}
              onClick={handleJumpNextUnchecked}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>
                {scopeStats.todo > 0 ? `跳至下一处未勾 (剩 ${scopeStats.todo})` : '本范围已全部勾完'}
              </span>
            </button>
          </div>
        </div>

        <div
          className="guide-progress-track"
          role="progressbar"
          aria-valuenow={scopeStats.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="教材勾画完成百分比"
        >
          <div className="guide-progress-fill" style={{ width: `${scopeStats.pct}%` }} />
        </div>

        <div className="guide-bar__filters">
          <div className="guide-filter-group" role="group" aria-label="按勾画状态与重要度筛选">
            {(
              [
                { id: 'all', label: `全部考点 (${scopeStats.total})`, gold: false },
                { id: 'todo', label: `待勾 (${scopeStats.todo})`, gold: false },
                { id: 'done', label: `已勾 (${scopeStats.checked})`, gold: false },
                { id: 'core', label: `★ 必背核心 (${scopeStats.core})`, gold: true },
                { id: 'trap', label: `⚠ 易错防坑 (${scopeStats.trap})`, gold: false },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={
                  f.gold
                    ? `chip chip--gold ${statusFilter === f.id ? 'chip--active' : ''}`
                    : statusFilter === f.id
                      ? 'chip chip--active'
                      : 'chip'
                }
                aria-pressed={statusFilter === f.id}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {studyMode === 'book' && (
            <div style={{ minWidth: '220px', flex: '0 1 280px' }}>
              <label htmlFor="book-walk-search" className="visually-hidden">
                在全书逐页带过列表中搜索考点、页码或教材原词
              </label>
              <input
                id="book-walk-search"
                type="search"
                className="text-input"
                placeholder="搜页码（如 P104）、术语或原词…"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
            </div>
          )}
        </div>
      </section>

      {/* MODE A: Section-by-Section Cards Studio */}
      {studyMode === 'cards' && (
        <>
        <MobileSheet
          open={mobileIndexOpen}
          title={`考纲精读目录（${visibleCards.length} 节）`}
          variant="drawer"
          onClose={() => setMobileIndexOpen(false)}
        >
          <div className="rail-search">
            <label htmlFor="kc-search-mobile" className="visually-hidden">
              筛选考纲知识点或关键词
            </label>
            <input
              id="kc-search-mobile"
              type="search"
              className="text-input"
              placeholder="搜考点、页码或教材原词…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
          {visibleCards.length === 0 ? (
            <div className="state-panel">
              <p>当前筛选条件下没有匹配的考纲精读卡片。</p>
            </div>
          ) : (
            <ul className="rail-list rail-list--drawer">
              {visibleCards.map((card) => {
                const doneCount = card.anchors.filter(
                  (_, idx) => userState.checkedIds[`${card.id}-a-${idx}`],
                ).length;
                const chObj = chapterMap.get(card.chapterId);
                return (
                  <li key={card.id} className="rail-item">
                    <button
                      type="button"
                      className="rail-item__btn"
                      aria-current={activeCard?.id === card.id ? 'true' : undefined}
                      onClick={() => {
                        onSelectCard(card.id);
                        setMobileIndexOpen(false);
                      }}
                    >
                      <span className="rail-item__meta">
                        <span>{chObj?.title}</span>
                        <span className={doneCount === card.anchors.length ? 'rail-item__done num' : 'num'}>
                          已勾 {doneCount}/{card.anchors.length}
                        </span>
                      </span>
                      <span className="rail-item__title">{card.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </MobileSheet>

        <div className="workbench-grid">
          <aside
            className="index-rail index-rail--desktop"
            aria-label="考纲精读目录"
          >
            <div className="rail-search">
              <label htmlFor="kc-search" className="visually-hidden">
                筛选考纲知识点或关键词
              </label>
              <input
                id="kc-search"
                type="search"
                className="text-input"
                placeholder="搜考点、页码或教材原词…"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
            </div>

            {visibleCards.length === 0 ? (
              <div className="state-panel">
                <p>当前筛选条件下没有匹配的考纲精读卡片。</p>
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => {
                    setFilterText('');
                    setStatusFilter('all');
                    onSelectChapter('all');
                  }}
                >
                  重置全部筛选条件
                </button>
              </div>
            ) : (
              <ul className="rail-list">
                {visibleCards.map((card) => {
                  const doneCount = card.anchors.filter(
                    (_, idx) => userState.checkedIds[`${card.id}-a-${idx}`],
                  ).length;
                  const pct =
                    card.anchors.length > 0
                      ? Math.round((doneCount / card.anchors.length) * 100)
                      : 0;
                  const chObj = chapterMap.get(card.chapterId);
                  return (
                    <li key={card.id} className="rail-item">
                      <button
                        type="button"
                        className="rail-item__btn"
                        aria-current={activeCard?.id === card.id ? 'true' : undefined}
                        onClick={() => {
                          onSelectCard(card.id);
                          setMobileIndexOpen(false);
                        }}
                      >
                        <span className="rail-item__meta">
                          <span>{chObj?.title}</span>
                          <span
                            className={
                              doneCount === card.anchors.length ? 'rail-item__done num' : 'num'
                            }
                          >
                            已勾 {doneCount}/{card.anchors.length}
                          </span>
                        </span>
                        <span className="rail-item__title">{card.title}</span>
                        <span className="rail-item__bar" aria-hidden="true">
                          <span className="rail-item__bar-fill" style={{ width: `${pct}%` }} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <section className="desk" aria-label="教材精读与旁批注区">
            {!activeCard ? (
              <div className="state-panel">
                <p>请从左侧列表选择一组考纲知识点开始对照教材勾画写批注。</p>
              </div>
            ) : (
              <>
                <header className="detail-card-head">
                  <div className="detail-card-head__row">
                    <div className="badge-row">
                      <span className="badge badge--accent">{activeCard.syllabusTag}</span>
                      <span className="badge num">
                        含 {activeCard.anchors.length} 处逐字原书定位（按页码顺序）
                      </span>
                    </div>
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        disabled={activeCardIdx <= 0}
                        onClick={() => {
                          if (activeCardIdx > 0) onSelectCard(visibleCards[activeCardIdx - 1].id);
                        }}
                      >
                        <ArrowLeft size={13} aria-hidden="true" />
                        <span>上一节</span>
                      </button>
                      <span className="pager-count num">
                        {activeCardIdx + 1} / {visibleCards.length}
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        disabled={activeCardIdx >= visibleCards.length - 1}
                        onClick={() => {
                          if (activeCardIdx < visibleCards.length - 1) {
                            onSelectCard(visibleCards[activeCardIdx + 1].id);
                          }
                        }}
                      >
                        <span>下一节</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <h2 className="detail-card-head__title">{activeCard.title}</h2>
                </header>

                {/* Step 1: PPT Priority Block */}
                <div className="study-block">
                  <div className="study-block__head">
                    <h3 className="study-block__title">
                      一、PPT 优先考纲要点（以赖粤老师课件口径为准）
                    </h3>
                    <div className="mock-q__anchors">
                      {parsePptRefChips(activeCard.pptPriority.source, activeCard.chapterId).map(
                        (chip) => (
                          <button
                            key={`${chip.docFile}-${chip.slideNum}`}
                            type="button"
                            className="btn btn--accent-outline btn--sm mock-anchor-btn"
                            onClick={() => onOpenPptRef(chip.docFile, chip.slideNum)}
                          >
                            <Presentation size={13} aria-hidden="true" />
                            <span>直达 PPT：{chip.label}</span>
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                  <div className="ppt-well">
                    <div className="ppt-well__source">课件核心提炼</div>
                    <ul className="ppt-list">
                      {activeCard.pptPriority.points.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                    <div className="diff-callout">
                      <strong>PPT 与教材第 9 版对照提醒：</strong>
                      {activeCard.pptPriority.diffNote}
                    </div>
                  </div>
                </div>

                {/* Step 2: Signature Split Textbook Passage & Side-Margin Annotation Ledger */}
                <div className="study-block">
                  <div className="study-block__head">
                    <h3 className="study-block__title">
                      二、带你按页码钩书本金橙色原句并写旁批注
                    </h3>
                    <div className="btn-group">
                      {onBatchSetChecked && activeCardAllKeys.length > 0 && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() =>
                            onBatchSetChecked(activeCardAllKeys, !activeCardAllChecked)
                          }
                        >
                          <CheckCheck size={14} aria-hidden="true" />
                          <span>{activeCardAllChecked ? '取消本节全勾' : '本节一键全勾'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {activeCardOrderedAnchors.length === 0 ? (
                    <div className="state-panel">
                      <p>本节在当前状态筛选下暂无匹配段落。</p>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        onClick={() => setStatusFilter('all')}
                      >
                        显示本节全部 {activeCard.anchors.length} 处原句
                      </button>
                    </div>
                  ) : (
                    <div className="folio-ledger">
                      {activeCardOrderedAnchors.map((entry, idx) =>
                        renderAnchorRow(entry, idx > 0 ? activeCardOrderedAnchors[idx - 1] : null),
                      )}
                    </div>
                  )}
                </div>

                {/* Step 3: Linked Real Exam & PPT Practice Problems */}
                {activeCard.linkedProblems.length > 0 && (
                  <div className="study-block">
                    <div className="study-block__head">
                      <h3 className="study-block__title">三、立刻结合真题与随堂例题深化理解</h3>
                    </div>
                    <div className="source-row">
                      {activeCard.linkedProblems.map((pid) => {
                        const p = problemMap.get(pid);
                        if (!p) return null;
                        const solved = !!userState.solvedProblems[p.id];
                        return (
                          <button
                            key={pid}
                            type="button"
                            className="btn btn--quiet"
                            onClick={() => onJumpToProblem(p.id)}
                          >
                            {solved && <Check size={14} aria-hidden="true" />}
                            <span>
                              {p.typeLabel}：{p.title}
                            </span>
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        </>
      )}

      {/* MODE B: Full-Book Page-by-Page Guided Walkthrough */}
      {studyMode === 'book' && (
        <section className="walkthrough-stack" aria-label="全书按页码逐段带过勾教材清单">
          {filteredBookEntries.length === 0 ? (
            <div className="state-panel">
              <p>当前筛选条件下没有需要勾画的教材段落。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setStatusFilter('all');
                  setFilterText('');
                  onSelectChapter('all');
                }}
              >
                重置全部筛选并查看全书 {cards.reduce((s, c) => s + c.anchors.length, 0)} 处考点
              </button>
            </div>
          ) : (
            <>
              {bookChapterGroups.map((grp) => {
                const chAll = scopedOrderedAnchors.filter(
                  (e) => e.card.chapterId === grp.chapterId,
                );
                const chDone = chAll.filter((e) => Boolean(userState.checkedIds[e.noteKey])).length;
                const chPct = chAll.length > 0 ? Math.round((chDone / chAll.length) * 100) : 0;
                return (
                  <div key={grp.chapterId} className="walkthrough-chapter-card">
                    <header className="walkthrough-chapter-band">
                      <h2 className="walkthrough-chapter-band__title">{grp.chapterTitle}</h2>
                      <div className="walkthrough-chapter-band__meta num">
                        <span>
                          本章已勾 {chDone} / {chAll.length} 处（{chPct}%）
                        </span>
                      </div>
                    </header>

                    {grp.sections.map((sec, sIdx) => (
                      <div key={`${sec.card.id}-${sIdx}`} className="walkthrough-sec-block">
                        <div className="walkthrough-sec-head">
                          <div className="walkthrough-sec-head__left">
                            <span className="badge badge--accent">{sec.sectionLabel}</span>
                            <h3 className="walkthrough-sec-head__title">{sec.card.title}</h3>
                          </div>
                          <button
                            type="button"
                            className="btn btn--secondary btn--xs"
                            onClick={() => {
                              onSelectCard(sec.card.id);
                              setStudyMode('cards');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                          >
                            <Presentation size={12} aria-hidden="true" />
                            <span>看本节 PPT 要点</span>
                          </button>
                        </div>

                        <div className="folio-ledger">
                          {sec.items.map((entry, idx) =>
                            renderAnchorRow(entry, idx > 0 ? sec.items[idx - 1] : null),
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}

              {visibleBookSlice.length < filteredBookEntries.length && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-3)' }}>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setBookVisibleLimit((n) => n + 60)}
                  >
                    继续展开下 60 处（剩余 {filteredBookEntries.length - visibleBookSlice.length}{' '}
                    处）
                  </button>
                  <button
                    type="button"
                    className="btn btn--gold"
                    onClick={() => setBookVisibleLimit(filteredBookEntries.length)}
                  >
                    一次展开全部 {filteredBookEntries.length} 处
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
