import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  X,
} from 'lucide-react';
import type {
  ContextDrawerTarget,
  CorpusRecord,
  CuratedCorpusHighlight,
  NotesCorpusRecord,
  PptCorpusRecord,
} from '../types';
import { HighlightedText } from './VerbatimLocatorBar';
import { RichInline } from './RichExamContent';
import { PdfSlideCanvas } from './PdfSlideCanvas';

interface Props {
  target: ContextDrawerTarget | null;
  corpus: CorpusRecord[] | null;
  corpusLoading: boolean;
  corpusError: string | null;
  onRetryCorpus: () => void;
  pptCorpus: PptCorpusRecord[] | null;
  pptLoading: boolean;
  pptError: string | null;
  onRetryPpt: () => void;
  notesCorpus: NotesCorpusRecord[] | null;
  curatedHighlightMap?: Record<string, CuratedCorpusHighlight>;
  checkedIds?: Record<string, boolean>;
  onToggleChecked?: (key: string) => void;
  onCopied?: (msg: string) => void;
  onClose: () => void;
}

const PPT_PDF_MAP: Record<string, { pdfUrl: string; materialUrl: string; totalSlides: number }> = {
  '01.pptx': { pdfUrl: 'materials/ppt-pdf/01.pdf', materialUrl: 'materials/ppt/01.pptx', totalSlides: 188 },
  '02.pptx': { pdfUrl: 'materials/ppt-pdf/02.pdf', materialUrl: 'materials/ppt/02.pptx', totalSlides: 99 },
  '03.pptx': { pdfUrl: 'materials/ppt-pdf/03.pdf', materialUrl: 'materials/ppt/03.pptx', totalSlides: 196 },
  '04.pptx': { pdfUrl: 'materials/ppt-pdf/04.pdf', materialUrl: 'materials/ppt/04.pptx', totalSlides: 416 },
  '05.pptx': { pdfUrl: 'materials/ppt-pdf/05.pdf', materialUrl: 'materials/ppt/05.pptx', totalSlides: 199 },
  '06.pptx': { pdfUrl: 'materials/ppt-pdf/06.pdf', materialUrl: 'materials/ppt/06.pptx', totalSlides: 309 },
  '复习(2).pptx': { pdfUrl: 'materials/ppt-pdf/review.pdf', materialUrl: 'materials/ppt/复习(2).pptx', totalSlides: 282 },
  '第1章.pptx': { pdfUrl: 'materials/ppt-pdf/ch1-v2.pdf', materialUrl: 'materials/ppt/ch1-v2.pptx', totalSlides: 144 },
  '第2章.pptx': { pdfUrl: 'materials/ppt-pdf/ch2-v2.pdf', materialUrl: 'materials/ppt/ch2-v2.pptx', totalSlides: 77 },
  '第3章.pptx': { pdfUrl: 'materials/ppt-pdf/ch3-v2.pdf', materialUrl: 'materials/ppt/ch3-v2.pptx', totalSlides: 135 },
  '第4章.pptx': { pdfUrl: 'materials/ppt-pdf/ch4-v2.pdf', materialUrl: 'materials/ppt/ch4-v2.pptx', totalSlides: 385 },
  '第5章.pptx': { pdfUrl: 'materials/ppt-pdf/ch5-v2.pdf', materialUrl: 'materials/ppt/ch5-v2.pptx', totalSlides: 195 },
  '第6章.pptx': { pdfUrl: 'materials/ppt-pdf/ch6-v2.pdf', materialUrl: 'materials/ppt/ch6-v2.pptx', totalSlides: 316 },
  '第7章.pptx': { pdfUrl: 'materials/ppt-pdf/ch7-v2.pdf', materialUrl: 'materials/ppt/ch7-v2.pptx', totalSlides: 133 },
  '第8章.pptx': { pdfUrl: 'materials/ppt-pdf/ch8-v2.pdf', materialUrl: 'materials/ppt/ch8-v2.pptx', totalSlides: 175 },
  '第9章.pptx': { pdfUrl: 'materials/ppt-pdf/ch9-v2.pdf', materialUrl: 'materials/ppt/ch9-v2.pptx', totalSlides: 106 },
  'CH1-6ed 概述.ppt': { pdfUrl: 'materials/ppt-pdf/ch1-6ed.pdf', materialUrl: 'materials/ppt/ch1-6ed.ppt', totalSlides: 149 },
  'CH2-6ed 物理层.ppt': { pdfUrl: 'materials/ppt-pdf/ch2-6ed.pdf', materialUrl: 'materials/ppt/ch2-6ed.ppt', totalSlides: 61 },
  'CH3-6ed 数据链路层.ppt': { pdfUrl: 'materials/ppt-pdf/ch3-6ed.pdf', materialUrl: 'materials/ppt/ch3-6ed.ppt', totalSlides: 136 },
  'CH4-6ed 网络层.ppt': { pdfUrl: 'materials/ppt-pdf/ch4-6ed.pdf', materialUrl: 'materials/ppt/ch4-6ed.ppt', totalSlides: 269 },
  'CH5-6ed 运输层.ppt': { pdfUrl: 'materials/ppt-pdf/ch5-6ed.pdf', materialUrl: 'materials/ppt/ch5-6ed.ppt', totalSlides: 233 },
  'CH6-6ed 应用层.ppt': { pdfUrl: 'materials/ppt-pdf/ch6-6ed.pdf', materialUrl: 'materials/ppt/ch6-6ed.ppt', totalSlides: 246 },
  '计算机网络第8版课件-第4章-网络层.pptx': {
    pdfUrl: 'materials/ppt-pdf/ch4-8ed.pdf',
    materialUrl: 'materials/ppt/ch4-8ed.pptx',
    totalSlides: 348,
  },
  // 考点文件夹：第 9 版 1–5 章勾画课件 + Word 页码清单 + 讲义/总复习
  'ch1-9ed-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch1-9ed-kaodian.pdf', materialUrl: 'materials/kaodian/ch1-9ed-kaodian.pptx', totalSlides: 144 },
  'ch2-9ed-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch2-9ed-kaodian.pdf', materialUrl: 'materials/kaodian/ch2-9ed-kaodian.pptx', totalSlides: 77 },
  'ch3-9ed-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch3-9ed-kaodian.pdf', materialUrl: 'materials/kaodian/ch3-9ed-kaodian.pptx', totalSlides: 133 },
  'ch4-9ed-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch4-9ed-kaodian.pdf', materialUrl: 'materials/kaodian/ch4-9ed-kaodian.pptx', totalSlides: 385 },
  'ch5-9ed-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch5-9ed-kaodian.pdf', materialUrl: 'materials/kaodian/ch5-9ed-kaodian.pptx', totalSlides: 197 },
  'teacher-ppt-key-pages.docx': { pdfUrl: 'materials/kaodian/teacher-ppt-key-pages.pdf', materialUrl: 'materials/kaodian/teacher-ppt-key-pages.docx', totalSlides: 2 },
  '01--jiang.pptx': { pdfUrl: 'materials/kaodian/ch1-jiang.pdf', materialUrl: 'materials/kaodian/ch1-jiang.pptx', totalSlides: 146 },
  '02--jiang.pptx': { pdfUrl: 'materials/kaodian/ch2-jiang.pdf', materialUrl: 'materials/kaodian/ch2-jiang.pptx', totalSlides: 96 },
  'ch3-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch3-kaodian.pdf', materialUrl: 'materials/kaodian/ch3-kaodian.pptx', totalSlides: 154 },
  'ch4-kaodian.pptx': { pdfUrl: 'materials/kaodian/ch4-kaodian.pdf', materialUrl: 'materials/kaodian/ch4-kaodian.pptx', totalSlides: 389 },
  '05--jiang.pptx': { pdfUrl: 'materials/kaodian/ch5-jiang.pdf', materialUrl: 'materials/kaodian/ch5-jiang.pptx', totalSlides: 172 },
  '复习.pptx': { pdfUrl: 'materials/kaodian/fuxi-review.pdf', materialUrl: 'materials/kaodian/fuxi-review.pptx', totalSlides: 217 },
  '复习2026 - 习题 (1).pptx': { pdfUrl: 'materials/kaodian/fuxi-2026-exercises.pdf', materialUrl: 'materials/kaodian/fuxi-2026-exercises.pptx', totalSlides: 18 },
};

function resolveTextbookDownloadUrl(docFile: string, baseUrl: string): string {
  if (docFile.endsWith('.pptx') || docFile.endsWith('.doc')) {
    return `${baseUrl}materials/ppt/${docFile}`;
  }
  return `${baseUrl}materials/textbook/${docFile}`;
}

export function ContextDrawer({
  target,
  corpus,
  corpusLoading,
  corpusError,
  onRetryCorpus,
  pptCorpus,
  pptLoading,
  pptError,
  onRetryPpt,
  notesCorpus,
  curatedHighlightMap,
  checkedIds,
  onToggleChecked,
  onCopied,
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [stepOffset, setStepOffset] = useState(0);
  const [activeSlideNum, setActiveSlideNum] = useState<number>(1);
  const [loadedPdfPages, setLoadedPdfPages] = useState<number | null>(null);
  const [slideJumpInput, setSlideJumpInput] = useState<string>('1');
  const [pdfZoom, setPdfZoom] = useState<number>(1);
  const [textSideOpen, setTextSideOpen] = useState<boolean>(true);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const baseUrl = import.meta.env.BASE_URL;

  // Resolve initial PPT deck & exact slide number (1-to-1 with PDF page)
  const resolvedPptBase = useMemo(() => {
    if (!target || target.kind !== 'ppt') return null;
    if (target.docFile && target.slideNum !== undefined) {
      return {
        docFile: target.docFile,
        slideNum: target.slideNum,
        materialUrl: PPT_PDF_MAP[target.docFile]?.materialUrl ?? `materials/ppt/${target.docFile}`,
      };
    }
    if (target.pptId && pptCorpus) {
      const rec = pptCorpus.find((r) => r.id === target.pptId);
      if (rec) {
        return {
          docFile: rec.docFile,
          slideNum: rec.slideNum,
          materialUrl: PPT_PDF_MAP[rec.docFile]?.materialUrl ?? rec.materialUrl,
        };
      }
    }
    if (target.docFile) {
      return {
        docFile: target.docFile,
        slideNum: target.slideNum ?? 1,
        materialUrl: PPT_PDF_MAP[target.docFile]?.materialUrl ?? `materials/ppt/${target.docFile}`,
      };
    }
    return null;
  }, [target, pptCorpus]);

  // Reset stepping whenever target changes
  useEffect(() => {
    setStepOffset(0);
    setCopied(false);
    setLoadedPdfPages(null);
    setPdfZoom(1);
    if (resolvedPptBase) {
      setActiveSlideNum(resolvedPptBase.slideNum);
      setSlideJumpInput(String(resolvedPptBase.slideNum));
    } else if (target && target.kind === 'pdf') {
      setActiveSlideNum(target.pageNum);
      setSlideJumpInput(String(target.pageNum));
    }
  }, [target, resolvedPptBase?.docFile, resolvedPptBase?.slideNum]);

  const isTextbook = target?.kind === 'textbook';
  const isPpt = target?.kind === 'ppt';
  const isPdf = target?.kind === 'pdf';
  const pptPdfInfo = resolvedPptBase ? PPT_PDF_MAP[resolvedPptBase.docFile] : undefined;
  const totalSlides = isPdf
    ? loadedPdfPages ?? target.totalPages ?? 1
    : loadedPdfPages ?? pptPdfInfo?.totalSlides ?? 1;

  const setSlideSafe = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalSlides, nextPage));
    setActiveSlideNum(clamped);
    setSlideJumpInput(String(clamped));
  };

  const textbookSlice = useMemo(() => {
    if (!target || target.kind !== 'textbook' || !corpus) return null;
    const baseIdx = corpus.findIndex((r) => r.id === target.corpusId);
    if (baseIdx < 0) return null;
    const curIdx = Math.max(0, Math.min(corpus.length - 1, baseIdx + stepOffset));
    const current = corpus[curIdx];
    const start = Math.max(0, curIdx - 3);
    const end = Math.min(corpus.length, curIdx + 4);
    const neighbors = corpus.slice(start, end);
    return {
      current,
      neighbors,
      canPrev: curIdx > 0,
      canNext: curIdx < corpus.length - 1,
    };
  }, [target, corpus, stepOffset]);

  const activeSlideTextRec = useMemo(() => {
    if (!isPpt || !pptCorpus || !resolvedPptBase) return null;
    return (
      pptCorpus.find(
        (r) => r.docFile === resolvedPptBase.docFile && r.slideNum === activeSlideNum,
      ) ?? null
    );
  }, [isPpt, pptCorpus, resolvedPptBase, activeSlideNum]);

  const activeNotePageRec = useMemo(() => {
    if (!isPdf || !notesCorpus || !target.docKey) return null;
    return (
      notesCorpus.find(
        (r) => r.docKey === target.docKey && r.pageNum === activeSlideNum,
      ) ?? null
    );
  }, [isPdf, notesCorpus, target, activeSlideNum]);

  useEffect(() => {
    if (!target) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Move initial focus inside modal cleanly
    window.requestAnimationFrame(() => {
      const closeBtn = panel?.querySelector<HTMLElement>('[data-drawer-close]');
      closeBtn?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      // Focus trap for Tab
      if (e.key === 'Tab' && panel) {
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
      // ArrowLeft / ArrowRight for PPT/PDF paging
      const ae = document.activeElement as HTMLElement | null;
      const inInput =
        ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
      if (!inInput && (isPpt || isPdf)) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActiveSlideNum((p) => {
            const np = Math.max(1, p - 1);
            setSlideJumpInput(String(np));
            return np;
          });
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActiveSlideNum((p) => {
            const np = Math.min(totalSlides, p + 1);
            setSlideJumpInput(String(np));
            return np;
          });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.();
    };
  }, [target, isPpt, isPdf, totalSlides, onClose]);

  if (!target) return null;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    onCopied?.('已复制本页文字');
    window.setTimeout(() => setCopied(false), 1800);
  };

  // For Ch6 citations inside textbook-corpus.json that come from 06.pptx, allow viewing the visual slide too!
  const tbIsCh6Ppt =
    isTextbook && textbookSlice?.current.docFile === '06.pptx' ? textbookSlice.current : null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={
        isPpt
          ? 'PPT 原版幻灯片直达与翻页'
          : isPdf
            ? `${target.title} 高清预览`
            : '教材 Word 原文上下文定位'
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={
          (isPpt || isPdf) && textSideOpen && (activeSlideTextRec || activeNotePageRec)
            ? 'drawer-panel drawer-panel--xl'
            : 'drawer-panel drawer-panel--wide'
        }
      >
        <header className="drawer-header">
          <div className="drawer-header__main">
            <h2 className="study-block__title drawer-title-row">
              {isPpt ? (
                <>
                  <Presentation size={16} aria-hidden="true" />
                  <span>PPT 原版幻灯片</span>
                </>
              ) : isPdf ? (
                <>
                  <FileText size={16} aria-hidden="true" />
                  <span>{target.title}</span>
                </>
              ) : (
                <>
                  <BookOpen size={16} aria-hidden="true" />
                  <span>教材原文上下文</span>
                </>
              )}
            </h2>

            {isTextbook && textbookSlice && (
              <div className="drawer-submeta">
                <span className="cite-filename" title={textbookSlice.current.docFile}>
                  {textbookSlice.current.docFile}
                </span>
                <span>{textbookSlice.current.section || textbookSlice.current.chapter}</span>
                <span className="num">{textbookSlice.current.page}</span>
              </div>
            )}

            {isPpt && resolvedPptBase && (
              <div className="drawer-submeta">
                <span className="cite-filename" title={resolvedPptBase.docFile}>
                  {resolvedPptBase.docFile}
                </span>
                <span className="num">
                  第 {activeSlideNum} / {totalSlides} 页
                </span>
                {activeSlideTextRec && <span>{activeSlideTextRec.chapter}</span>}
              </div>
            )}

            {isPdf && (
              <div className="drawer-submeta">
                {target.subtitle && (
                  <span className="cite-filename" title={target.subtitle}>
                    {target.subtitle}
                  </span>
                )}
                <span className="num">
                  第 {activeSlideNum} / {totalSlides} 页
                </span>
                {activeNotePageRec && <span>{activeNotePageRec.chapter}</span>}
              </div>
            )}
          </div>

          <div className="drawer-header__btns">
            {(isPpt || isPdf) && (activeSlideTextRec || activeNotePageRec) && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                aria-expanded={textSideOpen}
                onClick={() => setTextSideOpen((v) => !v)}
              >
                {textSideOpen ? <PanelRightClose size={14} aria-hidden="true" /> : <PanelRightOpen size={14} aria-hidden="true" />}
                <span>{textSideOpen ? '收起文字栏' : '本页文字'}</span>
              </button>
            )}
            <button
              type="button"
              data-drawer-close
              className="btn btn--secondary btn--sm"
              onClick={onClose}
              aria-label="关闭定位面板"
            >
              <X size={15} aria-hidden="true" />
              <span>关闭</span>
            </button>
          </div>
        </header>

        <div className="drawer-body">
          {/* Mode A: Textbook Word Context */}
          {isTextbook && corpusLoading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '48%' }} />
              <div className="skeleton-line" style={{ width: '92%' }} />
              <div className="skeleton-line" style={{ width: '84%' }} />
            </div>
          )}

          {isTextbook && !corpusLoading && corpusError && (
            <div className="state-panel state-panel--error">
              <p>无法加载教材原文语料：{corpusError}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryCorpus}>
                重新加载
              </button>
            </div>
          )}

          {isTextbook && !corpusLoading && !corpusError && !textbookSlice && (
            <div className="state-panel">
              <p>未在教材语料库中找到定位标识 {target.corpusId}。</p>
            </div>
          )}

          {isTextbook && !corpusLoading && !corpusError && textbookSlice && (
            <>
              <div className="drawer-action-strip">
                <div className="mock-pager">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={!textbookSlice.canPrev}
                    onClick={() => setStepOffset((s) => s - 3)}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    向上翻段
                  </button>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={!textbookSlice.canNext}
                    onClick={() => setStepOffset((s) => s + 3)}
                  >
                    向下翻段
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                  {stepOffset !== 0 && (
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setStepOffset(0)}
                    >
                      回到原定位段
                    </button>
                  )}
                </div>

                <a
                  className="btn btn--primary btn--sm"
                  href={resolveTextbookDownloadUrl(textbookSlice.current.docFile, baseUrl)}
                  download={textbookSlice.current.docFile}
                >
                  <Download size={13} aria-hidden="true" />
                  下载 {textbookSlice.current.docFile}
                </a>
              </div>

              {tbIsCh6Ppt && (
                <div className="drawer-visual-slide">
                  <PdfSlideCanvas
                    pdfUrl={`${baseUrl}materials/ppt-pdf/06.pdf`}
                    pageNum={tbIsCh6Ppt.paraIndex}
                  />
                </div>
              )}

              <div
                className="locator-bar"
                style={{ marginTop: 0, marginBottom: 'var(--space-md)' }}
              >
                <div className="locator-bar__search">
                  <div>
                    <span>
                      {textbookSlice.current.sourceKind === 'word_textbook'
                        ? '在 Word 中 Ctrl+F 搜索段首：'
                        : '在课件中搜索首句：'}
                    </span>
                    <code className="word-prefix">{textbookSlice.current.searchPrefix}</code>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleCopy(textbookSlice.current.searchPrefix)}
                  >
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    <span>{copied ? '已复制段首' : '复制搜索段首'}</span>
                  </button>
                </div>
              </div>

              {textbookSlice.neighbors.map((rec) => {
                const isTarget = rec.id === textbookSlice.current.id;
                const curated = curatedHighlightMap?.[rec.id];
                const isChecked = curated ? Boolean(checkedIds?.[curated.checkKey]) : false;
                const curatedPhrases = curated
                  ? [curated.highlight, ...(curated.highlights ?? [])]
                  : undefined;
                return (
                  <div
                    key={rec.id}
                    className={[
                      'context-para',
                      isTarget ? 'context-para--target' : '',
                      curated ? 'context-para--curated' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="context-para__meta">
                      {rec.sourceKind === 'word_textbook'
                        ? `第 ${rec.paraIndex} 段`
                        : `第 ${rec.paraIndex} 页`}{' '}
                      | {rec.page} | {rec.section || rec.chapter}
                      {isTarget ? ' [当前定位段落]' : ''}
                      {curated ? ' · ★ 必勾考点' : ''}
                    </div>
                    <p style={{ maxWidth: 'none' }}>
                      {isTarget || curated ? (
                        <HighlightedText
                          text={rec.text}
                          highlight={isTarget ? target.highlight : curated?.highlight}
                          highlights={curatedPhrases}
                        />
                      ) : (
                        <RichInline text={rec.text} />
                      )}
                    </p>
                    {curated && (
                      <div className="reader-margin-strip">
                        <div className="reader-margin-strip__text">
                          <span className="reader-margin-strip__badge">
                            {curated.importance === 'core'
                              ? '★ 必背核心'
                              : curated.importance === 'trap'
                                ? '⚠ 易错防坑'
                                : '高频考点'}
                          </span>
                          <span>
                            <RichInline text={curated.marginNote} />
                          </span>
                        </div>
                        {onToggleChecked && (
                          <button
                            type="button"
                            className={isChecked ? 'btn btn--secondary btn--xs' : 'btn btn--gold btn--xs'}
                            onClick={() => onToggleChecked(curated.checkKey)}
                          >
                            {isChecked ? <Check size={12} aria-hidden="true" /> : null}
                            <span>{isChecked ? '已勾到书上' : '标记已勾'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {/* Mode B: Real Visual PPT Slide Viewer (PDF page === PPT slide 1-to-1) */}
          {isPpt && pptLoading && !resolvedPptBase && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '48%' }} />
              <div className="skeleton-line" style={{ width: '92%' }} />
            </div>
          )}

          {isPpt && !pptLoading && pptError && !resolvedPptBase && (
            <div className="state-panel state-panel--error">
              <p>无法加载 PPT 定位索引：{pptError}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryPpt}>
                重新加载
              </button>
            </div>
          )}

          {isPpt && resolvedPptBase && (
            <>
              <div className="drawer-action-strip">
                <div className="mock-pager">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={activeSlideNum <= 1}
                    onClick={() => setSlideSafe(activeSlideNum - 1)}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    上一页
                  </button>
                  <form
                    className="slide-jump-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseInt(slideJumpInput, 10);
                      if (!Number.isNaN(n)) setSlideSafe(n);
                    }}
                  >
                    <input
                      type="number"
                      min={1}
                      max={totalSlides}
                      className="slide-jump-input"
                      aria-label="输入 PPT 页码跳转"
                      value={slideJumpInput}
                      onChange={(e) => setSlideJumpInput(e.target.value)}
                    />
                    <span className="slide-jump-total">/ {totalSlides} 页</span>
                  </form>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={activeSlideNum >= totalSlides}
                    onClick={() => setSlideSafe(activeSlideNum + 1)}
                  >
                    下一页
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                  {activeSlideNum !== resolvedPptBase.slideNum && (
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setSlideSafe(resolvedPptBase.slideNum)}
                    >
                      回第 {resolvedPptBase.slideNum} 页
                    </button>
                  )}
                </div>

                <div className="mock-pager">
                  {pptPdfInfo &&
                    [1, 1.5, 2].map((z) => (
                      <button
                        key={z}
                        type="button"
                        className={pdfZoom === z ? 'btn btn--accent-outline btn--sm' : 'btn btn--quiet btn--sm'}
                        aria-pressed={pdfZoom === z}
                        onClick={() => setPdfZoom(z)}
                      >
                        {z === 1 ? '适宽' : `${z}×`}
                      </button>
                    ))}
                  {pptPdfInfo && (
                    <a
                      className="btn btn--quiet btn--sm"
                      href={`${baseUrl}${pptPdfInfo.pdfUrl}#page=${activeSlideNum}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      新窗口看 PDF 该页
                    </a>
                  )}
                  <a
                    className="btn btn--primary btn--sm"
                    href={`${baseUrl}${resolvedPptBase.materialUrl}`}
                    download={resolvedPptBase.docFile}
                  >
                    <Download size={13} aria-hidden="true" />
                    下载 {resolvedPptBase.docFile}
                  </a>
                </div>
              </div>

              {/* REAL VISUAL POWERPOINT SLIDE CANVAS + COLLAPSIBLE TEXT SIDE PANEL */}
              <div
                className={
                  textSideOpen && activeSlideTextRec
                    ? 'drawer-split drawer-split--with-aside'
                    : 'drawer-split'
                }
              >
                <div className="drawer-split__canvas">
                  {pptPdfInfo ? (
                    <div className="drawer-visual-slide">
                      <PdfSlideCanvas
                        pdfUrl={`${baseUrl}${pptPdfInfo.pdfUrl}`}
                        pageNum={activeSlideNum}
                        zoom={pdfZoom}
                        onLoadedPageCount={setLoadedPdfPages}
                      />
                    </div>
                  ) : (
                    <div className="state-panel">
                      <p>当前文件（{resolvedPptBase.docFile}）为文本文档，请查看右侧提取原文或下载原件。</p>
                    </div>
                  )}
                </div>

                {activeSlideTextRec && textSideOpen && (
                  <aside className="drawer-text-aside" aria-label="本页可复制文字">
                    <div className="drawer-text-head">
                      <span>
                        本页可复制文字（第 {activeSlideTextRec.slideNum} 页）
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => handleCopy(activeSlideTextRec.text)}
                      >
                        {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copied ? '已复制' : '复制文字'}</span>
                      </button>
                    </div>
                    <p className="drawer-slide-text">
                      <HighlightedText text={activeSlideTextRec.text} highlight={target.highlight} />
                    </p>
                  </aside>
                )}
              </div>
            </>
          )}

          {/* Mode C: High-Res PDF Viewer (Mind-Map Atlases, Study Notes 92p, Handout 20p, Question Bank PDFs) */}
          {isPdf && (
            <>
              <div className="drawer-action-strip">
                <div className="mock-pager">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={activeSlideNum <= 1}
                    onClick={() => setSlideSafe(activeSlideNum - 1)}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    上一页
                  </button>
                  <form
                    className="slide-jump-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseInt(slideJumpInput, 10);
                      if (!Number.isNaN(n)) setSlideSafe(n);
                    }}
                  >
                    <input
                      type="number"
                      min={1}
                      max={totalSlides}
                      className="slide-jump-input"
                      aria-label="输入 PDF 页码跳转"
                      value={slideJumpInput}
                      onChange={(e) => setSlideJumpInput(e.target.value)}
                    />
                    <span className="slide-jump-total">/ {totalSlides} 页</span>
                  </form>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={activeSlideNum >= totalSlides}
                    onClick={() => setSlideSafe(activeSlideNum + 1)}
                  >
                    下一页
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                  {activeSlideNum !== target.pageNum && (
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setSlideSafe(target.pageNum)}
                    >
                      回第 {target.pageNum} 页
                    </button>
                  )}
                </div>

                <div className="mock-pager">
                  {[1, 1.5, 2].map((z) => (
                    <button
                      key={z}
                      type="button"
                      className={pdfZoom === z ? 'btn btn--accent-outline btn--sm' : 'btn btn--quiet btn--sm'}
                      aria-pressed={pdfZoom === z}
                      onClick={() => setPdfZoom(z)}
                    >
                      {z === 1 ? '适宽' : `${z}×`}
                    </button>
                  ))}
                  <a
                    className="btn btn--quiet btn--sm"
                    href={`${baseUrl}${target.pdfUrl}#page=${activeSlideNum}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                    新窗口看原 PDF
                  </a>
                  <a
                    className="btn btn--primary btn--sm"
                    href={`${baseUrl}${target.downloadUrl ?? target.pdfUrl}`}
                    download={target.downloadName ?? `${target.title}.pdf`}
                  >
                    <Download size={13} aria-hidden="true" />
                    下载原件
                  </a>
                </div>
              </div>

              <div
                className={
                  textSideOpen && activeNotePageRec && activeNotePageRec.text
                    ? 'drawer-split drawer-split--with-aside'
                    : 'drawer-split'
                }
              >
                <div className="drawer-split__canvas">
                  <div className="drawer-visual-slide">
                    <PdfSlideCanvas
                      pdfUrl={`${baseUrl}${target.pdfUrl}`}
                      pageNum={activeSlideNum}
                      zoom={pdfZoom}
                      onLoadedPageCount={setLoadedPdfPages}
                    />
                  </div>
                </div>

                {activeNotePageRec && activeNotePageRec.text && textSideOpen && (
                  <aside className="drawer-text-aside" aria-label="本页可复制文字">
                    <div className="drawer-text-head">
                      <span>
                        本页可复制文字（第 {activeNotePageRec.pageNum} 页）
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => handleCopy(activeNotePageRec.text)}
                      >
                        {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                        <span>{copied ? '已复制' : '复制文字'}</span>
                      </button>
                    </div>
                    <p className="drawer-slide-text">
                      <HighlightedText text={activeNotePageRec.text} highlight={target.highlight} />
                    </p>
                  </aside>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
