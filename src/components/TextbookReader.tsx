import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download } from 'lucide-react';
import type {
  CorpusRecord,
  KnowledgeCard,
  Problem,
  UserAnnotationState,
} from '../types';

interface Props {
  corpus: CorpusRecord[] | null;
  loading: boolean;
  error: string | null;
  cards: KnowledgeCard[];
  problems: Problem[];
  userState: UserAnnotationState;
  initialQuery?: string;
  onRetryLoad: () => void;
  onToggleChecked: (key: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
}

interface UnifiedNote {
  key: string;
  chapterId: string;
  origin: string;
  location: string;
  corpusId: string | null;
  searchPrefix: string | null;
  teacherNote: string;
  customNote: string;
  checked: boolean;
}

export function TextbookReader({
  corpus,
  loading,
  error,
  cards,
  problems,
  userState,
  initialQuery,
  onRetryLoad,
  onToggleChecked,
  onOpenContext,
}: Props) {
  const [subTab, setSubTab] = useState<'search' | 'notes'>('search');
  const [query, setQuery] = useState(initialQuery ?? '');
  const [docFilter, setDocFilter] = useState<string>('all');
  const [noteStatusFilter, setNoteStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setSubTab('search');
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  // Assemble all teacher & personal annotations across cards + problems
  const allNotes = useMemo<UnifiedNote[]>(() => {
    const list: UnifiedNote[] = [];
    cards.forEach((c) => {
      c.anchors.forEach((a, idx) => {
        const key = `${c.id}-a-${idx}`;
        list.push({
          key,
          chapterId: c.chapterId,
          origin: `考纲精读：${c.title}`,
          location: `${a.chapter} ${a.section} ${a.page}（${a.docFile} 第${a.paraIndex}段）`,
          corpusId: a.corpusId,
          searchPrefix: a.searchPrefix,
          teacherNote: a.marginNote,
          customNote: userState.customNotes[key] ?? '',
          checked: !!userState.checkedIds[key],
        });
      });
    });
    problems.forEach((p) => {
      p.annotationBundle.forEach((b) => {
        list.push({
          key: b.id,
          chapterId: p.chapterId,
          origin: `真题精讲：${p.title}`,
          location: b.locationLabel,
          corpusId: b.corpusId,
          searchPrefix: b.searchPrefix,
          teacherNote: b.note,
          customNote: userState.customNotes[b.id] ?? '',
          checked: !!userState.checkedIds[b.id],
        });
      });
    });
    return list;
  }, [cards, problems, userState]);

  const filteredNotes = useMemo(() => {
    return allNotes.filter((n) => {
      if (noteStatusFilter === 'todo' && n.checked) return false;
      if (noteStatusFilter === 'done' && !n.checked) return false;
      return true;
    });
  }, [allNotes, noteStatusFilter]);

  const searchResults = useMemo(() => {
    if (!corpus) return [];
    const q = query.trim().toLowerCase();
    const filtered = corpus.filter((r) => {
      if (docFilter !== 'all' && r.docFile !== docFilter) return false;
      if (!q) return true;
      return (
        r.text.toLowerCase().includes(q) ||
        r.section.toLowerCase().includes(q) ||
        r.subHeading.toLowerCase().includes(q)
      );
    });
    return filtered.slice(0, 60);
  }, [corpus, query, docFilter]);

  const handleCopyPrefix = async (id: string, prefix: string) => {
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
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleExportMarkdown = () => {
    const lines = [
      '# 计算机网络期末复习：教材逐字定位与旁批注汇总本',
      '',
      `总计批注：${allNotes.length} 条（已抄到书上 ${allNotes.filter((n) => n.checked).length} 条）`,
      '',
    ];
    allNotes.forEach((n, idx) => {
      lines.push(`## ${idx + 1}. ${n.origin}`);
      lines.push(`- 书本定位：${n.location}`);
      if (n.searchPrefix) {
        lines.push(`- Word Ctrl+F 搜索段首：\`${n.searchPrefix}\``);
      }
      lines.push(`- 抄录状态：${n.checked ? '已抄到书上' : '待抄录'}`);
      lines.push(`- 建议旁批注：${n.teacherNote}`);
      if (n.customNote.trim()) {
        lines.push(`- 我的补充批注：${n.customNote.trim()}`);
      }
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '计算机网络-教材旁批注汇总本.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="filter-bar">
        <div className="seg-group" role="group" aria-label="教材原文与批注本切换">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={subTab === 'search'}
            onClick={() => setSubTab('search')}
          >
            教材 Word 全文检索（4,775 段）
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={subTab === 'notes'}
            onClick={() => setSubTab('notes')}
          >
            我的全书旁批注汇总本（{allNotes.length} 条）
          </button>
        </div>

        {subTab === 'notes' && (
          <button type="button" className="btn btn--primary btn--sm" onClick={handleExportMarkdown}>
            <Download size={14} aria-hidden="true" />
            <span>导出 Markdown 批注笔记</span>
          </button>
        )}
      </div>

      {subTab === 'search' ? (
        <div>
          <div className="reader-toolbar">
            <div>
              <label htmlFor="corpus-search-input" className="visually-hidden">
                在教材 Word 正文和第 6 章课件中全文搜索
              </label>
              <input
                id="corpus-search-input"
                type="search"
                className="text-input"
                placeholder="搜教材原词或术语（如：无差错接受、最长前缀匹配、Karn）"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="chapter-tabs" role="group" aria-label="按教材源文件筛选">
              {[
                { key: 'all', label: '全部文件' },
                { key: 'Computer_Network_Textbook_Ch1-3.docx', label: '第 1–3 章 Word' },
                { key: 'Computer_Network_Textbook_Ch4_Part1.docx', label: '第 4 章 Word' },
                { key: 'Computer_Network_Textbook_Ch5.docx', label: '第 5 章 Word' },
                { key: '06.pptx', label: '第 6 章 06.pptx' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className="chapter-chip"
                  aria-pressed={docFilter === opt.key}
                  onClick={() => setDocFilter(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '40%' }} />
              <div className="skeleton-line" style={{ width: '90%' }} />
              <div className="skeleton-line" style={{ width: '82%' }} />
              <div className="skeleton-line" style={{ width: '75%' }} />
            </div>
          )}

          {!loading && error && (
            <div className="state-panel state-panel--error">
              <p>教材原文索引加载失败：{error}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryLoad}>
                重新加载教材语料
              </button>
            </div>
          )}

          {!loading && !error && searchResults.length === 0 && (
            <div className="state-panel">
              <p>未在当前所选文件中找到包含「{query}」的原文段落。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setQuery('');
                  setDocFilter('all');
                }}
              >
                清空检索词并查看全部文件
              </button>
            </div>
          )}

          {!loading && !error && searchResults.length > 0 && (
            <div>
              <p className="diagram-caption" style={{ marginBottom: 'var(--space-sm)' }}>
                {query.trim()
                  ? `找到相关段落（最多展示前 60 条，当前显示 ${searchResults.length} 条）。点击「复制段首」可直接去 Word Ctrl+F 精准跳页。`
                  : '当前展示文件前 60 段预览，输入任意关键词即可全书秒搜定位。'}
              </p>

              {searchResults.map((rec) => (
                <article key={rec.id} className="reader-result">
                  <p className="reader-result__text">{rec.text}</p>
                  <div className="locator-bar">
                    <div className="locator-bar__coords">
                      <span className="locator-coord">{rec.chapter}</span>
                      <span className="locator-coord">{rec.section || '本章导言'}</span>
                      <span className="locator-coord">{rec.page || '—'}</span>
                      <span className="locator-coord">
                        {rec.docFile} 第 {rec.paraIndex}{' '}
                        {rec.sourceKind === 'word_textbook' ? '段' : '页'}
                      </span>
                    </div>
                    <div className="locator-bar__search">
                      <div>
                        <span>段首：</span>
                        <code className="word-prefix">{rec.searchPrefix}</code>
                      </div>
                      <div className="locator-actions">
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => handleCopyPrefix(rec.id, rec.searchPrefix)}
                        >
                          {copiedId === rec.id ? (
                            <Check size={14} aria-hidden="true" />
                          ) : (
                            <Copy size={14} aria-hidden="true" />
                          )}
                          <span>{copiedId === rec.id ? '已复制' : '复制段首'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() => onOpenContext(rec.id, query.trim() || undefined)}
                        >
                          <BookOpen size={14} aria-hidden="true" />
                          <span>看上下文</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="filter-bar" style={{ paddingTop: 0 }}>
            <div className="chapter-tabs" role="group" aria-label="按抄录状态筛选批注">
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'all'}
                onClick={() => setNoteStatusFilter('all')}
              >
                全部批注（{allNotes.length}）
              </button>
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'todo'}
                onClick={() => setNoteStatusFilter('todo')}
              >
                尚未抄到书上（{allNotes.filter((n) => !n.checked).length}）
              </button>
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'done'}
                onClick={() => setNoteStatusFilter('done')}
              >
                已抄到书上（{allNotes.filter((n) => n.checked).length}）
              </button>
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="state-panel">
              <p>当前状态下暂无批注条目。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setNoteStatusFilter('all')}
              >
                查看全部批注
              </button>
            </div>
          ) : (
            <table className="bundle-table">
              <thead>
                <tr>
                  <th>抄录进度</th>
                  <th>所属考点与教材位置</th>
                  <th>教材旁批注与个人补充</th>
                </tr>
              </thead>
              <tbody>
                {filteredNotes.map((n) => (
                  <tr key={n.key}>
                    <td>
                      <label className="check-toggle">
                        <input
                          type="checkbox"
                          checked={n.checked}
                          onChange={() => onToggleChecked(n.key)}
                        />
                        <span>{n.checked ? '已抄' : '待抄'}</span>
                      </label>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{n.origin}</div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)', marginTop: 'var(--space-3xs)' }}>
                        {n.location}
                      </div>
                      {n.corpusId && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          style={{ marginTop: 'var(--space-xs)' }}
                          onClick={() => onOpenContext(n.corpusId!)}
                        >
                          打开原书该段
                        </button>
                      )}
                    </td>
                    <td>
                      <div>{n.teacherNote}</div>
                      {n.customNote.trim() && (
                        <div className="diff-callout" style={{ marginTop: 'var(--space-xs)' }}>
                          <strong>我的补充：</strong>
                          {n.customNote}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
