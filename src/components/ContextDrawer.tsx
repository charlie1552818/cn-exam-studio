import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { CorpusRecord } from '../types';
import { HighlightedText } from './VerbatimLocatorBar';

interface Props {
  targetCorpusId: string | null;
  highlightQuote?: string;
  corpus: CorpusRecord[] | null;
  loading: boolean;
  error: string | null;
  onRetryLoad: () => void;
  onClose: () => void;
}

export function ContextDrawer({
  targetCorpusId,
  highlightQuote,
  corpus,
  loading,
  error,
  onRetryLoad,
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!targetCorpusId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetCorpusId, onClose]);

  const contextSlice = useMemo(() => {
    if (!targetCorpusId || !corpus) return null;
    const idx = corpus.findIndex((r) => r.id === targetCorpusId);
    if (idx === -1) return null;
    const target = corpus[idx];
    const start = Math.max(0, idx - 4);
    const end = Math.min(corpus.length, idx + 5);
    const neighbors = corpus
      .slice(start, end)
      .filter((r) => r.docFile === target.docFile);
    return { target, neighbors };
  }, [targetCorpusId, corpus]);

  if (!targetCorpusId) return null;

  const handleCopyPrefix = async (prefix: string) => {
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
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="教材 Word 原文上下文定位"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <header className="drawer-header">
          <div>
            <h2 className="study-block__title">教材原文上下文定位</h2>
            {contextSlice && (
              <div className="locator-bar__coords" style={{ marginTop: 'var(--space-2xs)', fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                <span className="locator-coord">{contextSlice.target.docFile}</span>
                <span className="locator-coord">{contextSlice.target.chapter}</span>
                <span className="locator-coord">{contextSlice.target.section}</span>
                <span className="locator-coord">{contextSlice.target.page}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={onClose}
            aria-label="关闭上下文面板"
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
              <p>无法加载教材原文语料：{error}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryLoad}>
                重新加载语料
              </button>
            </div>
          )}

          {!loading && !error && !contextSlice && (
            <div className="state-panel">
              <p>未在当前语料库中找到标识为 {targetCorpusId} 的段落。</p>
            </div>
          )}

          {!loading && !error && contextSlice && (
            <>
              <div
                className="locator-bar"
                style={{ marginTop: 0, marginBottom: 'var(--space-md)' }}
              >
                <div className="locator-bar__search">
                  <div>
                    <span>
                      {contextSlice.target.sourceKind === 'word_textbook'
                        ? '在 Word 中 Ctrl+F 直接搜索段首：'
                        : '在课件中直接搜索首句：'}
                    </span>
                    <code className="word-prefix">{contextSlice.target.searchPrefix}</code>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => handleCopyPrefix(contextSlice.target.searchPrefix)}
                  >
                    {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    <span>{copied ? '已复制段首' : '复制 Word 搜索段首'}</span>
                  </button>
                </div>
              </div>

              {contextSlice.neighbors.map((rec) => {
                const isTarget = rec.id === contextSlice.target.id;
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
                        <HighlightedText text={rec.text} highlight={highlightQuote} />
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
