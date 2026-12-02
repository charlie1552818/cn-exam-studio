import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Presentation,
  X,
} from 'lucide-react';
import type { ContextDrawerTarget, CorpusRecord, PptCorpusRecord } from '../types';
import { HighlightedText } from './VerbatimLocatorBar';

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
  onClose: () => void;
}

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
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [stepOffset, setStepOffset] = useState(0);
  const baseUrl = import.meta.env.BASE_URL;

  // Reset manual stepping whenever target changes
  useEffect(() => {
    setStepOffset(0);
    setCopied(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  // Textbook Word context slice with paragraph stepping
  const textbookSlice = useMemo(() => {
    if (!target || target.kind !== 'textbook' || !corpus) return null;
    const baseIdx = corpus.findIndex((r) => r.id === target.corpusId);
    if (baseIdx === -1) return null;
    const baseDoc = corpus[baseIdx].docFile;
    const docRecords = corpus.filter((r) => r.docFile === baseDoc);
    const baseLocalIdx = docRecords.findIndex((r) => r.id === target.corpusId);
    if (baseLocalIdx === -1) return null;

    const curIdx = Math.max(0, Math.min(docRecords.length - 1, baseLocalIdx + stepOffset));
    const current = docRecords[curIdx];
    const start = Math.max(0, curIdx - 4);
    const end = Math.min(docRecords.length, curIdx + 5);
    return {
      current,
      neighbors: docRecords.slice(start, end),
      canPrev: curIdx > 0,
      canNext: curIdx < docRecords.length - 1,
      posLabel: `${curIdx + 1} / ${docRecords.length}`,
    };
  }, [target, corpus, stepOffset]);

  // PPT slide context slice with slide-by-slide flipping
  const pptSlice = useMemo(() => {
    if (!target || target.kind !== 'ppt' || !pptCorpus) return null;
    let baseRec: PptCorpusRecord | undefined;
    if (target.pptId) {
      baseRec = pptCorpus.find((r) => r.id === target.pptId);
    }
    if (!baseRec && target.docFile) {
      const sameDeck = pptCorpus.filter((r) => r.docFile === target.docFile);
      if (sameDeck.length > 0) {
        if (target.slideNum !== undefined) {
          // Exact slide or nearest slide in deck
          baseRec =
            sameDeck.find((r) => r.slideNum === target.slideNum) ??
            sameDeck.reduce((best, cur) =>
              Math.abs(cur.slideNum - target.slideNum!) < Math.abs(best.slideNum - target.slideNum!)
                ? cur
                : best,
            );
        } else {
          baseRec = sameDeck[0];
        }
      }
    }
    if (!baseRec) return null;

    const deckRecords = pptCorpus.filter((r) => r.docFile === baseRec!.docFile);
    const baseLocalIdx = deckRecords.findIndex((r) => r.id === baseRec!.id);
    if (baseLocalIdx === -1) return null;

    const curIdx = Math.max(0, Math.min(deckRecords.length - 1, baseLocalIdx + stepOffset));
    const current = deckRecords[curIdx];
    const start = Math.max(0, curIdx - 2);
    const end = Math.min(deckRecords.length, curIdx + 3);
    return {
      current,
      neighbors: deckRecords.slice(start, end),
      canPrev: curIdx > 0,
      canNext: curIdx < deckRecords.length - 1,
      posLabel: `${curIdx + 1} / ${deckRecords.length}`,
    };
  }, [target, pptCorpus, stepOffset]);

  if (!target) return null;

  const isPpt = target.kind === 'ppt';
  const loading = isPpt ? pptLoading : corpusLoading;
  const error = isPpt ? pptError : corpusError;
  const onRetry = isPpt ? onRetryPpt : onRetryCorpus;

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
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isPpt ? 'PPT 课件逐页定位与翻阅' : '教材 Word 原文上下文定位'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <header className="drawer-header">
          <div>
            <h2 className="study-block__title drawer-title-row">
              {isPpt ? (
                <>
                  <Presentation size={16} aria-hidden="true" />
                  <span>PPT 课件逐页定位与翻阅</span>
                </>
              ) : (
                <>
                  <BookOpen size={16} aria-hidden="true" />
                  <span>教材原文上下文定位</span>
                </>
              )}
            </h2>

            {!isPpt && textbookSlice && (
              <div className="drawer-submeta">
                <span>{textbookSlice.current.docFile}</span>
                <span>{textbookSlice.current.chapter}</span>
                <span>{textbookSlice.current.section}</span>
                <span>{textbookSlice.current.page}</span>
              </div>
            )}

            {isPpt && pptSlice && (
              <div className="drawer-submeta">
                <span>{pptSlice.current.docFile}</span>
                <span>
                  {pptSlice.current.sourceKind === 'syllabus'
                    ? `大纲第 ${pptSlice.current.slideNum} 条`
                    : `第 ${pptSlice.current.slideNum} 页`}
                </span>
                <span>{pptSlice.current.chapter}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={onClose}
            aria-label="关闭定位面板"
          >
            <X size={16} aria-hidden="true" />
            <span>关闭</span>
          </button>
        </header>

        <div className="drawer-body">
          {loading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '48%' }} />
              <div className="skeleton-line" style={{ width: '92%' }} />
              <div className="skeleton-line" style={{ width: '84%' }} />
              <div className="skeleton-line" style={{ width: '78%' }} />
            </div>
          )}

          {!loading && error && (
            <div className="state-panel state-panel--error">
              <p>无法加载{isPpt ? ' PPT 课件' : '教材原文'}语料：{error}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetry}>
                重新加载
              </button>
            </div>
          )}

          {/* Mode A: Textbook Word Context */}
          {!isPpt && !loading && !error && !textbookSlice && (
            <div className="state-panel">
              <p>未在教材语料库中找到定位标识 {target.corpusId}。</p>
            </div>
          )}

          {!isPpt && !loading && !error && textbookSlice && (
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
                  className="btn btn--quiet btn--sm"
                  href={resolveTextbookDownloadUrl(textbookSlice.current.docFile, baseUrl)}
                  download={textbookSlice.current.docFile}
                >
                  <Download size={13} aria-hidden="true" />
                  下载原件
                </a>
              </div>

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
                return (
                  <div
                    key={rec.id}
                    className={
                      isTarget ? 'context-para context-para--target' : 'context-para'
                    }
                  >
                    <div className="context-para__meta">
                      {rec.sourceKind === 'word_textbook'
                        ? `第 ${rec.paraIndex} 段`
                        : `第 ${rec.paraIndex} 页`}{' '}
                      | {rec.page} | {rec.section || rec.chapter}
                      {isTarget ? ' [当前定位段落]' : ''}
                    </div>
                    <p style={{ maxWidth: 'none' }}>
                      {isTarget ? (
                        <HighlightedText text={rec.text} highlight={target.highlight} />
                      ) : (
                        rec.text
                      )}
                    </p>
                  </div>
                );
              })}
            </>
          )}

          {/* Mode B: PPT Slide Context */}
          {isPpt && !loading && !error && !pptSlice && (
            <div className="state-panel">
              <p>未在 PPT 语料库中找到对应幻灯片。</p>
            </div>
          )}

          {isPpt && !loading && !error && pptSlice && (
            <>
              <div className="drawer-action-strip">
                <div className="mock-pager">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={!pptSlice.canPrev}
                    onClick={() => setStepOffset((s) => s - 1)}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    上一页
                  </button>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    disabled={!pptSlice.canNext}
                    onClick={() => setStepOffset((s) => s + 1)}
                  >
                    下一页
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                  {stepOffset !== 0 && (
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => setStepOffset(0)}
                    >
                      回原定位页
                    </button>
                  )}
                </div>

                <div className="mock-pager">
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => handleCopy(pptSlice.current.title)}
                  >
                    {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    <span>{copied ? '已复制页题' : '复制页标题'}</span>
                  </button>
                  <a
                    className="btn btn--primary btn--sm"
                    href={`${baseUrl}${pptSlice.current.materialUrl}`}
                    download={pptSlice.current.docFile}
                  >
                    <Download size={13} aria-hidden="true" />
                    下载 {pptSlice.current.docFile}
                  </a>
                </div>
              </div>

              {pptSlice.neighbors.map((rec) => {
                const isTarget = rec.id === pptSlice.current.id;
                return (
                  <div
                    key={rec.id}
                    className={
                      isTarget ? 'context-para context-para--target' : 'context-para'
                    }
                  >
                    <div className="context-para__meta">
                      {rec.docFile} |{' '}
                      {rec.sourceKind === 'syllabus'
                        ? `大纲第 ${rec.slideNum} 条`
                        : `第 ${rec.slideNum} 页`}{' '}
                      | {rec.chapter}
                      {isTarget ? ' [当前定位幻灯片]' : ''}
                    </div>
                    <p className="drawer-slide-text">
                      {isTarget ? (
                        <HighlightedText text={rec.text} highlight={target.highlight} />
                      ) : (
                        rec.text
                      )}
                    </p>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
