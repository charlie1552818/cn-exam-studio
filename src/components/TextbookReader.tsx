import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Presentation,
} from 'lucide-react';
import type {
  ContextDrawerTarget,
  CorpusRecord,
  CuratedCorpusHighlight,
  KnowledgeCard,
  MaterialsManifest,
  NotesCorpusRecord,
  PptCorpusRecord,
  Problem,
  UserAnnotationState,
} from '../types';
import { RichInline } from './RichExamContent';
import { HighlightedText } from './VerbatimLocatorBar';
import { ScrollStrip } from './UiPrimitives';

type ReaderSubTab = 'search' | 'ppt' | 'notesPdf' | 'archive' | 'notes';
type PdfOpenTarget = Extract<ContextDrawerTarget, { kind: 'pdf' }>;

const BANK_ID_TO_PAPER: Record<string, number> = {
  'bank1-xie-81p': -11,
  'bank2-23ch-56p': -12,
  'bank5-final-mock': -15,
  'bank7-comp-30p': -17,
};

interface Props {
  corpus: CorpusRecord[] | null;
  loading: boolean;
  error: string | null;
  pptCorpus: PptCorpusRecord[] | null;
  pptLoading: boolean;
  pptError: string | null;
  notesCorpus: NotesCorpusRecord[] | null;
  notesLoading: boolean;
  notesError: string | null;
  cards: KnowledgeCard[];
  problems: Problem[];
  userState: UserAnnotationState;
  curatedHighlightMap?: Record<string, CuratedCorpusHighlight>;
  manifest?: MaterialsManifest | null;
  manifestLoading?: boolean;
  manifestError?: string | null;
  onRetryManifest?: () => void;
  initialQuery?: string;
  initialSubTab?: ReaderSubTab;
  initialDocFilter?: string;
  initialJumpNonce?: number;
  onRetryLoad: () => void;
  onRetryPptLoad: () => void;
  onRetryNotesLoad: () => void;
  onToggleChecked: (key: string) => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onOpenPdf: (target: PdfOpenTarget) => void;
  onJumpToExtraBank?: (paperId: number) => void;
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

const PPT_DECK_GROUPS: Array<{
  label: string;
  items: Array<{ key: string; label: string }>;
}> = [
  {
    label: '赖粤班主课件（7份）',
    items: [
      { key: 'all', label: '全部课件与大纲（23份PPT）' },
      { key: '复习大纲.doc', label: '复习大纲' },
      { key: '复习(2).pptx', label: '期末总复习 PPT' },
      { key: '01.pptx', label: '01.pptx' },
      { key: '02.pptx', label: '02.pptx' },
      { key: '03.pptx', label: '03.pptx' },
      { key: '04.pptx', label: '04.pptx' },
      { key: '05.pptx', label: '05.pptx' },
      { key: '06.pptx', label: '06.pptx' },
    ],
  },
  {
    label: '分章补充课件（9份）',
    items: [
      { key: '第1章.pptx', label: '第1章.pptx' },
      { key: '第2章.pptx', label: '第2章.pptx' },
      { key: '第3章.pptx', label: '第3章.pptx' },
      { key: '第4章.pptx', label: '第4章.pptx' },
      { key: '第5章.pptx', label: '第5章.pptx' },
      { key: '第6章.pptx', label: '第6章.pptx' },
      { key: '第7章.pptx', label: '第7章.pptx' },
      { key: '第8章.pptx', label: '第8章.pptx' },
      { key: '第9章.pptx', label: '第9章.pptx' },
    ],
  },
  {
    label: '谢希仁 6/8 版（7份）',
    items: [
      { key: 'CH1-6ed 概述.ppt', label: 'CH1-6ed 概述.ppt' },
      { key: 'CH2-6ed 物理层.ppt', label: 'CH2-6ed 物理层.ppt' },
      { key: 'CH3-6ed 数据链路层.ppt', label: 'CH3-6ed 数据链路层.ppt' },
      { key: 'CH4-6ed 网络层.ppt', label: 'CH4-6ed 网络层.ppt' },
      { key: 'CH5-6ed 运输层.ppt', label: 'CH5-6ed 运输层.ppt' },
      { key: 'CH6-6ed 应用层.ppt', label: 'CH6-6ed 应用层.ppt' },
      { key: '计算机网络第8版课件-第4章-网络层.pptx', label: '第8版 第4章 网络层.pptx' },
    ],
  },
];

export function TextbookReader({
  corpus,
  loading,
  error,
  pptCorpus,
  pptLoading,
  pptError,
  notesCorpus,
  notesLoading,
  notesError,
  cards,
  problems,
  userState,
  curatedHighlightMap,
  manifest,
  manifestLoading,
  manifestError,
  onRetryManifest,
  initialQuery,
  initialSubTab,
  initialDocFilter,
  initialJumpNonce,
  onRetryLoad,
  onRetryPptLoad,
  onRetryNotesLoad,
  onToggleChecked,
  onOpenContext,
  onOpenPptRef,
  onOpenPdf,
  onJumpToExtraBank,
}: Props) {
  const [subTab, setSubTab] = useState<ReaderSubTab>(initialSubTab ?? 'search');
  const [query, setQuery] = useState(initialQuery ?? '');
  const [docFilter, setDocFilter] = useState<string>(
    initialSubTab === 'search' && initialDocFilter ? initialDocFilter : 'all',
  );
  const [pptQuery, setPptQuery] = useState('');
  const [pptDocFilter, setPptDocFilter] = useState<string>(
    initialSubTab === 'ppt' && initialDocFilter ? initialDocFilter : 'all',
  );
  const [notesPdfQuery, setNotesPdfQuery] = useState('');
  const [notesPdfDocFilter, setNotesPdfDocFilter] = useState<string>('all');
  const [notesPdfChapter, setNotesPdfChapter] = useState<string>('all');
  const [noteStatusFilter, setNoteStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [onlyCurated, setOnlyCurated] = useState(false);
  const [materialCategory, setMaterialCategory] = useState<string>('all');
  const [materialSearch, setMaterialSearch] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchLimit, setSearchLimit] = useState(60);
  const [pptLimit, setPptLimit] = useState(60);
  const [notesLimit, setNotesLimit] = useState(60);

  useEffect(() => {
    setSearchLimit(60);
  }, [query, docFilter, onlyCurated]);

  useEffect(() => {
    setPptLimit(60);
  }, [pptQuery, pptDocFilter]);

  useEffect(() => {
    setNotesLimit(60);
  }, [notesPdfQuery, notesPdfDocFilter, notesPdfChapter]);

  const baseUrl = import.meta.env.BASE_URL;

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setSubTab('search');
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      if (initialSubTab === 'ppt' && initialDocFilter) {
        setPptDocFilter(initialDocFilter);
      } else if (initialSubTab === 'search' && initialDocFilter) {
        setDocFilter(initialDocFilter);
      }
    }
  }, [initialSubTab, initialDocFilter, initialJumpNonce]);

  const archiveCategories = useMemo(() => {
    if (!manifest) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const f of manifest.files) {
      if (!seen.has(f.category)) {
        seen.add(f.category);
        list.push(f.category);
      }
    }
    return list;
  }, [manifest]);

  const archiveCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!manifest) return counts;
    for (const f of manifest.files) {
      counts[f.category] = (counts[f.category] ?? 0) + 1;
    }
    return counts;
  }, [manifest]);

  const filteredArchiveFiles = useMemo(() => {
    if (!manifest) return [];
    const byCat =
      materialCategory === 'all'
        ? manifest.files
        : manifest.files.filter((f) => f.category === materialCategory);
    const q = materialSearch.trim().toLowerCase();
    if (!q) return byCat;
    return byCat.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.fileName.toLowerCase().includes(q) ||
        f.note.toLowerCase().includes(q),
    );
  }, [manifest, materialCategory, materialSearch]);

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

  const curatedCountInDoc = useMemo(() => {
    if (!corpus || !curatedHighlightMap) return 0;
    return corpus.filter(
      (r) => (docFilter === 'all' || r.docFile === docFilter) && Boolean(curatedHighlightMap[r.id]),
    ).length;
  }, [corpus, curatedHighlightMap, docFilter]);

  const allSearchMatches = useMemo(() => {
    if (!corpus) return [];
    const q = query.trim().toLowerCase();
    return corpus.filter((r) => {
      if (docFilter !== 'all' && r.docFile !== docFilter) return false;
      if (onlyCurated && !curatedHighlightMap?.[r.id]) return false;
      if (!q) return true;
      return (
        r.text.toLowerCase().includes(q) ||
        r.section.toLowerCase().includes(q) ||
        r.subHeading.toLowerCase().includes(q) ||
        (curatedHighlightMap?.[r.id]?.marginNote.toLowerCase().includes(q) ?? false)
      );
    });
  }, [corpus, query, docFilter, onlyCurated, curatedHighlightMap]);

  const searchResults = useMemo(
    () => allSearchMatches.slice(0, searchLimit),
    [allSearchMatches, searchLimit],
  );

  const allPptMatches = useMemo(() => {
    if (!pptCorpus) return [];
    const q = pptQuery.trim().toLowerCase();
    return pptCorpus.filter((r) => {
      if (pptDocFilter !== 'all' && r.docFile !== pptDocFilter) return false;
      if (!q) return true;
      return (
        r.text.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.chapter.toLowerCase().includes(q)
      );
    });
  }, [pptCorpus, pptQuery, pptDocFilter]);

  const pptResults = useMemo(
    () => allPptMatches.slice(0, pptLimit),
    [allPptMatches, pptLimit],
  );

  const allNotesMatches = useMemo(() => {
    if (!notesCorpus) return [];
    const q = notesPdfQuery.trim().toLowerCase();
    return notesCorpus.filter((r) => {
      if (notesPdfDocFilter !== 'all' && r.docKey !== notesPdfDocFilter) return false;
      if (notesPdfChapter !== 'all' && r.chapterId !== notesPdfChapter) return false;
      if (!q) return true;
      return (
        r.text.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.chapter.toLowerCase().includes(q)
      );
    });
  }, [notesCorpus, notesPdfQuery, notesPdfDocFilter, notesPdfChapter]);

  const notesPdfResults = useMemo(
    () => allNotesMatches.slice(0, notesLimit),
    [allNotesMatches, notesLimit],
  );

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div className="subtabs-bar">
        <ScrollStrip role="tablist" ariaLabel="教材、PPT 与批注本切换" className="underline-tabs-strip">
          <button
            type="button"
            role="tab"
            className="underline-tab"
            aria-selected={subTab === 'search'}
            onClick={() => setSubTab('search')}
          >
            <span>教材 Word</span>
            <span className="underline-tab__count num">4,775</span>
          </button>
          <button
            type="button"
            role="tab"
            className="underline-tab"
            aria-selected={subTab === 'ppt'}
            onClick={() => setSubTab('ppt')}
          >
            <span>23 份 PPT 与大纲</span>
            <span className="underline-tab__count num">
              {pptCorpus ? pptCorpus.length.toLocaleString() : '4,816'}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            className="underline-tab"
            aria-selected={subTab === 'notesPdf'}
            onClick={() => setSubTab('notesPdf')}
          >
            <span>考研笔记与讲义</span>
            <span className="underline-tab__count num">
              {notesCorpus ? notesCorpus.length : 112}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            className="underline-tab"
            aria-selected={subTab === 'archive'}
            onClick={() => setSubTab('archive')}
          >
            <span>课程原始资料库</span>
            <span className="underline-tab__count num">
              {manifest ? manifest.totalFiles : 47}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            className="underline-tab"
            aria-selected={subTab === 'notes'}
            onClick={() => setSubTab('notes')}
          >
            <span>我的旁批注本</span>
            <span className="underline-tab__count num">{allNotes.length}</span>
          </button>
        </ScrollStrip>

        {subTab === 'archive' && (
        <div>
          <div className="archive-filter-panel">
            <div className="archive-filter-panel__top">
              <div>
                <h2 className="study-block__title" style={{ margin: 0 }}>
                  课程本地原始资料库（{manifest ? manifest.totalFiles : 47} 份原件）
                </h2>
                <p className="diagram-caption" style={{ marginTop: '4px' }}>
                  完整收录教材 Word、全套 23 份 PPT、手写思维图谱、考研笔记讲义、历年真题与 60 套模拟试卷原件，支持站内预览、全文检索与原件下载。
                </p>
              </div>
              <div style={{ width: 'min(300px, 100%)', flexShrink: 0 }}>
                <label htmlFor="archive-search-input" className="visually-hidden">
                  筛选本地课程原件文件名或说明
                </label>
                <input
                  id="archive-search-input"
                  type="search"
                  className="text-input search-input"
                  placeholder="筛选文件名或说明…"
                  value={materialSearch}
                  onChange={(e) => setMaterialSearch(e.target.value)}
                />
              </div>
            </div>

            {manifest && (
              <div className="archive-cat-chips" role="group" aria-label="按课程原件分类筛选">
                <button
                  type="button"
                  className="chapter-chip"
                  aria-pressed={materialCategory === 'all'}
                  onClick={() => setMaterialCategory('all')}
                >
                  全部原件 ({manifest.totalFiles})
                </button>
                {archiveCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className="chapter-chip"
                    aria-pressed={materialCategory === cat}
                    onClick={() => setMaterialCategory(cat)}
                  >
                    {cat} ({archiveCategoryCounts[cat] ?? 0})
                  </button>
                ))}
              </div>
            )}
          </div>

          {manifestLoading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '60%' }} />
              <div className="skeleton-line" style={{ width: '85%' }} />
            </div>
          )}

          {!manifestLoading && manifestError && (
            <div className="state-panel state-panel--error" role="alert">
              <p>资料清单加载失败（{manifestError}）。</p>
              {onRetryManifest && (
                <button type="button" className="btn btn--primary btn--sm" onClick={onRetryManifest}>
                  重试加载
                </button>
              )}
            </div>
          )}

          {!manifestLoading && !manifestError && manifest && filteredArchiveFiles.length === 0 && (
            <div className="state-panel">
              <p>当前筛选条件下未找到匹配的本地原件。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setMaterialCategory('all');
                  setMaterialSearch('');
                }}
              >
                重置分类与关键词筛选
              </button>
            </div>
          )}

          {!manifestLoading && !manifestError && manifest && filteredArchiveFiles.length > 0 && (
            <div className="materials-grid">
              {filteredArchiveFiles.map((f) => {
                const href = `${baseUrl}${f.urlPath}`;
                const isPdfFile = f.ext === 'pdf';
                const isPptDeck = f.ext === 'pptx' || f.ext === 'ppt';
                const canPreview = isPdfFile || f.ext === 'md';
                const isPptOrSyl = isPptDeck || f.fileName === '复习大纲.doc';
                const isWordBook = f.category.includes('教材 Word');
                const extraBankPaper = BANK_ID_TO_PAPER[f.id];
                const noteDocKey =
                  f.id === 'notes-kaoyan-92p' || f.id === 'notes-handout-20p' ? f.id : undefined;
                const ftClass = isPdfFile
                  ? 'file-type-badge--pdf'
                  : isPptDeck
                    ? 'file-type-badge--ppt'
                    : f.ext === 'doc' || f.ext === 'docx'
                      ? 'file-type-badge--docx'
                      : 'file-type-badge--img';

                return (
                  <article key={f.id} className="material-card">
                    <div className="material-card__head">
                      <span className={`file-type-badge ${ftClass}`}>{f.ext.toUpperCase()}</span>
                      <div className="material-card__meta">
                        <h3 className="material-card__title">{f.title}</h3>
                        <div className="material-card__sub">
                          <code className="inline-code" title={f.fileName}>
                            {f.fileName}
                          </code>
                          <span className="num">{f.sizeLabel}</span>
                          {f.indexed ? (
                            <span
                              title="已入库定位"
                              style={{
                                color: 'var(--color-success)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>已索引</span>
                            </span>
                          ) : (
                            <span className="tag">扫描原件</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {f.note && <p className="material-card__note">{f.note}</p>}

                    <div className="material-card__actions">
                      <a className="btn btn--secondary btn--sm" href={href} download={f.fileName}>
                        <Download size={13} aria-hidden="true" />
                        下载
                      </a>
                      {isPptDeck && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() => onOpenPptRef(f.fileName, 1)}
                        >
                          <Presentation size={13} aria-hidden="true" />
                          幻灯片
                        </button>
                      )}
                      {isPdfFile && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() =>
                            onOpenPdf({
                              kind: 'pdf',
                              pdfUrl: f.urlPath,
                              title: f.title,
                              subtitle: f.fileName,
                              pageNum: 1,
                              downloadUrl: f.urlPath,
                              downloadName: f.fileName,
                              docKey: noteDocKey,
                            })
                          }
                        >
                          <FileText size={13} aria-hidden="true" />
                          预览
                        </button>
                      )}
                      {extraBankPaper !== undefined && onJumpToExtraBank && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() => onJumpToExtraBank(extraBankPaper)}
                        >
                          <Layers size={13} aria-hidden="true" />
                          刷题
                        </button>
                      )}
                      {canPreview && (
                        <a className="btn btn--quiet btn--sm" href={href} target="_blank" rel="noreferrer">
                          <ExternalLink size={13} aria-hidden="true" />
                          新窗口
                        </a>
                      )}
                      {isPptOrSyl && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setPptDocFilter(f.fileName);
                            setSubTab('ppt');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜正文
                        </button>
                      )}
                      {isWordBook && f.id !== 'tb-full' && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setDocFilter(f.fileName);
                            setSubTab('search');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜原文
                        </button>
                      )}
                      {noteDocKey && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setNotesPdfDocFilter(noteDocKey);
                            setSubTab('notesPdf');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜笔记
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'notes' && (
          <button type="button" className="btn btn--primary btn--sm" onClick={handleExportMarkdown}>
            <Download size={14} aria-hidden="true" />
            <span>导出 Markdown 批注笔记</span>
          </button>
        )}
      </div>

      {subTab === 'search' && (
        <div>
          <div className="reader-toolbar">
            <div>
              <label htmlFor="corpus-search-input" className="visually-hidden">
                在教材 Word 正文和第 6 章课件中全文搜索
              </label>
              <input
                id="corpus-search-input"
                type="search"
                className="text-input search-input"
                placeholder="搜教材原词或术语（如：无差错接受、最长前缀匹配、Karn）"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="chip-scroll-row" role="group" aria-label="按教材源文件筛选">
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
              {curatedHighlightMap && (
                <button
                  type="button"
                  className={onlyCurated ? 'chapter-chip chip--gold chip--active' : 'chapter-chip chip--gold'}
                  aria-pressed={onlyCurated}
                  onClick={() => setOnlyCurated((v) => !v)}
                >
                  ★ 仅看必勾考点段 ({curatedCountInDoc})
                </button>
              )}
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
                  ? `共命中 ${allSearchMatches.length.toLocaleString()} 条相关段落，当前显示前 ${searchResults.length} 条。点击「复制段首」可直接去 Word Ctrl+F 精准跳页。`
                  : `当前展示文件前 ${searchResults.length} / ${allSearchMatches.length.toLocaleString()} 段预览，输入任意关键词即可全书秒搜定位。`}
              </p>

              {!query.trim() ? (
                <div className="reader-card" style={{ padding: 'var(--space-lg)', border: 'var(--rule-hair) solid var(--color-rule)' }}>
                  {searchResults.map((rec) => {
                    const isFigureDesc = /^[（(].*[）)]$/.test(rec.text.trim());
                    const curated = curatedHighlightMap?.[rec.id];
                    const isChecked = curated ? Boolean(userState.checkedIds[curated.checkKey]) : false;
                    return (
                      <div
                        key={rec.id}
                        className={[
                          isFigureDesc ? 'reader-figure-note' : 'reader-book-para',
                          curated ? 'reader-curated-para' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'var(--space-md)' }}>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-sm)', minWidth: 0, flex: 1 }}>
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--color-muted)', flexShrink: 0, minWidth: '72px' }}>
                              {rec.page || '—'} · ¶{rec.paraIndex}
                            </span>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <p style={{ margin: 0, fontFamily: isFigureDesc ? 'var(--font-sans)' : 'var(--font-serif)', fontSize: isFigureDesc ? 'var(--text-xs)' : 'var(--text-md)', lineHeight: 1.85 }}>
                                {curated ? (
                                  <HighlightedText
                                    text={rec.text}
                                    highlight={curated.highlight}
                                    highlights={curated.highlights}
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
                                    <span>{curated.marginNote}</span>
                                  </div>
                                  <button
                                    type="button"
                                    className={isChecked ? 'btn btn--secondary btn--xs' : 'btn btn--gold btn--xs'}
                                    onClick={() => onToggleChecked(curated.checkKey)}
                                  >
                                    {isChecked ? <Check size={12} aria-hidden="true" /> : null}
                                    <span>{isChecked ? '已勾到书上' : '标记已勾'}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2xs)', flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn--tertiary btn--sm"
                              onClick={() => handleCopyPrefix(rec.id, rec.searchPrefix)}
                              title="复制段首"
                            >
                              {copiedId === rec.id ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                              <span>{copiedId === rec.id ? '已复制' : '复制段首'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--sm"
                              onClick={() => onOpenContext(rec.id, curated?.highlight)}
                            >
                              <BookOpen size={13} aria-hidden="true" />
                              <span>上下文</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                searchResults.map((rec) => {
                  const isFigureDesc = /^[（(].*[）)]$/.test(rec.text.trim());
                  const curated = curatedHighlightMap?.[rec.id];
                  const isChecked = curated ? Boolean(userState.checkedIds[curated.checkKey]) : false;
                  const mergedHighlights = curated
                    ? [curated.highlight, ...(curated.highlights ?? [])]
                    : undefined;
                  return (
                    <article
                      key={rec.id}
                      className={curated ? 'reader-result role-quote reader-curated-para' : 'reader-result role-quote'}
                    >
                      <p className={isFigureDesc ? 'reader-figure-note' : 'folio-text'}>
                        <HighlightedText
                          text={rec.text}
                          highlight={query.trim()}
                          highlights={mergedHighlights}
                        />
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
                            <span>{curated.marginNote}</span>
                          </div>
                          <button
                            type="button"
                            className={isChecked ? 'btn btn--secondary btn--xs' : 'btn btn--gold btn--xs'}
                            onClick={() => onToggleChecked(curated.checkKey)}
                          >
                            {isChecked ? <Check size={12} aria-hidden="true" /> : null}
                            <span>{isChecked ? '已勾到书上' : '标记已勾'}</span>
                          </button>
                        </div>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-xs)', marginTop: 'var(--space-xs)' }}>
                        <span className="cite-chip" style={{ cursor: 'default' }}>
                          {rec.chapter} · {rec.section || '本章导言'} · {rec.page || '—'} · ¶{rec.paraIndex}
                        </span>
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
                            onClick={() => onOpenContext(rec.id, query.trim() || curated?.highlight)}
                          >
                            <BookOpen size={14} aria-hidden="true" />
                            <span>看上下文</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              {searchResults.length < allSearchMatches.length && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-md)' }}>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setSearchLimit((n) => n + 60)}
                  >
                    加载更多（剩余 {(allSearchMatches.length - searchResults.length).toLocaleString()} 条）
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'ppt' && (
        <div>
          <div className="reader-toolbar">
            <div>
              <label htmlFor="ppt-search-input" className="visually-hidden">
                在全部 23 份 PPT 课件与复习大纲中全文搜索
              </label>
              <input
                id="ppt-search-input"
                type="search"
                className="text-input"
                placeholder="跨 23 份 PPT 与大纲搜任意页（如：快恢复、STDM、ARP、网络安全、无线局域网）"
                value={pptQuery}
                onChange={(e) => setPptQuery(e.target.value)}
              />
            </div>

            {pptDocFilter !== 'all' && pptDocFilter !== '复习大纲.doc' && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onOpenPptRef(pptDocFilter, 1, pptQuery.trim() || undefined)}
              >
                <Presentation size={14} aria-hidden="true" />
                <span>直接翻看《{pptDocFilter}》第 1 页</span>
              </button>
            )}
          </div>

          <div className="ppt-deck-groups" role="group" aria-label="按全部 23 份 PPT 课件筛选">
            {PPT_DECK_GROUPS.map((grp) => (
              <div key={grp.label} className="ppt-deck-group">
                <span className="ppt-deck-group__label">{grp.label}</span>
                {grp.items.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className="chapter-chip"
                    aria-pressed={pptDocFilter === opt.key}
                    onClick={() => setPptDocFilter(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {pptLoading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '48%' }} />
              <div className="skeleton-line" style={{ width: '86%' }} />
              <div className="skeleton-line" style={{ width: '72%' }} />
            </div>
          )}

          {!pptLoading && pptError && (
            <div className="state-panel state-panel--error">
              <p>PPT 全文索引加载失败：{pptError}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryPptLoad}>
                重新加载 PPT 索引
              </button>
            </div>
          )}

          {!pptLoading && !pptError && pptResults.length === 0 && (
            <div className="state-panel">
              <p>未在当前所选课件中找到包含「{pptQuery}」的幻灯片。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setPptQuery('');
                  setPptDocFilter('all');
                }}
              >
                清空条件查看全部课件
              </button>
            </div>
          )}

          {!pptLoading && !pptError && pptResults.length > 0 && (
            <div>
              <p className="diagram-caption" style={{ marginBottom: 'var(--space-sm)' }}>
                {pptQuery.trim()
                  ? `在全部 23 份 PPT 与大纲中共命中 ${allPptMatches.length.toLocaleString()} 页，当前显示前 ${pptResults.length} 页。点击「查看原版幻灯片」可直接在站内渲染高清原页并翻页。`
                  : `当前展示前 ${pptResults.length} / ${allPptMatches.length.toLocaleString()} 页课件预览，支持在全部 23 份 PPT 中精准检索与站内翻页。`}
              </p>

              {pptResults.map((rec) => (
                <article key={rec.id} className="reader-result">
                  <div className="ppt-result__head">
                    <span className="tag tag--ink">{rec.docFile}</span>
                    <span className="tag">
                      {rec.sourceKind === 'syllabus' ? `大纲第 ${rec.slideNum} 条` : `第 ${rec.slideNum} 页`}
                    </span>
                    <span className="tag">{rec.chapter}</span>
                    {rec.sourceKind === 'ppt' && (
                      <button
                        type="button"
                        className="btn btn--accent-outline btn--sm"
                        onClick={() =>
                          onOpenPptRef(rec.docFile, rec.slideNum, pptQuery.trim() || undefined)
                        }
                      >
                        <Presentation size={12} aria-hidden="true" />
                        查看原版幻灯片
                      </button>
                    )}
                    <a
                      className="btn btn--quiet btn--sm"
                      href={`${baseUrl}${rec.materialUrl}`}
                      download={rec.docFile}
                    >
                      <Download size={12} aria-hidden="true" />
                      下载原件
                    </a>
                  </div>
                  <p className="reader-result__text ppt-result__body">
                    <RichInline text={rec.text} highlight={pptQuery.trim() || undefined} />
                  </p>
                </article>
              ))}

              {pptResults.length < allPptMatches.length && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-md)' }}>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setPptLimit((n) => n + 60)}
                  >
                    加载更多（剩余 {(allPptMatches.length - pptResults.length).toLocaleString()} 页）
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'notesPdf' && (
        <div>
          <div className="reader-toolbar">
            <div>
              <label htmlFor="notes-pdf-search-input" className="visually-hidden">
                在 92 页考研笔记与 20 页核心讲义中全文搜索
              </label>
              <input
                id="notes-pdf-search-input"
                type="search"
                className="text-input"
                placeholder="搜考研笔记或20页讲义（如：奈氏准则、滑动窗口、OSPF、拥塞避免、DNS）"
                value={notesPdfQuery}
                onChange={(e) => setNotesPdfQuery(e.target.value)}
              />
            </div>

            <div className="chapter-tabs" role="group" aria-label="按笔记或讲义筛选">
              {[
                { key: 'all', label: '全部（112页）' },
                { key: 'notes-kaoyan-92p', label: '考研笔记（92页）' },
                { key: 'notes-handout-20p', label: '核心讲义（20页）' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className="chapter-chip"
                  aria-pressed={notesPdfDocFilter === opt.key}
                  onClick={() => setNotesPdfDocFilter(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="chapter-tabs" role="group" aria-label="按章节筛选笔记讲义" style={{ marginBottom: 'var(--space-md)' }}>
            {[
              { key: 'all', label: '全书章节' },
              { key: 'ch1', label: '第1章 概述' },
              { key: 'ch2', label: '第2章 物理层' },
              { key: 'ch3', label: '第3章 链路层' },
              { key: 'ch4', label: '第4章 网络层' },
              { key: 'ch5', label: '第5章 传输层' },
              { key: 'ch6', label: '第6章 应用层' },
            ].map((ch) => (
              <button
                key={ch.key}
                type="button"
                className="chapter-chip"
                aria-pressed={notesPdfChapter === ch.key}
                onClick={() => setNotesPdfChapter(ch.key)}
              >
                {ch.label}
              </button>
            ))}
          </div>

          {notesLoading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '48%' }} />
              <div className="skeleton-line" style={{ width: '86%' }} />
              <div className="skeleton-line" style={{ width: '72%' }} />
            </div>
          )}

          {!notesLoading && notesError && (
            <div className="state-panel state-panel--error">
              <p>考研笔记与讲义索引加载失败：{notesError}</p>
              <button type="button" className="btn btn--quiet btn--sm" onClick={onRetryNotesLoad}>
                重新加载索引
              </button>
            </div>
          )}

          {!notesLoading && !notesError && notesPdfResults.length === 0 && (
            <div className="state-panel">
              <p>未在当前筛选范围内找到包含「{notesPdfQuery}」的笔记或讲义页面。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setNotesPdfQuery('');
                  setNotesPdfDocFilter('all');
                  setNotesPdfChapter('all');
                }}
              >
                清空条件查看全部 112 页
              </button>
            </div>
          )}

          {!notesLoading && !notesError && notesPdfResults.length > 0 && (
            <div>
              <p className="diagram-caption" style={{ marginBottom: 'var(--space-sm)' }}>
                {notesPdfQuery.trim()
                  ? `共命中 ${allNotesMatches.length.toLocaleString()} 页笔记/讲义，当前显示前 ${notesPdfResults.length} 页。点击「查看原版该页」可直接打开高清 PDF 页面与配图。`
                  : `当前展示前 ${notesPdfResults.length} / ${allNotesMatches.length.toLocaleString()} 页笔记与讲义索引，支持按关键词或章节秒搜并直达原版 PDF 该页。`}
              </p>

              {notesPdfResults.map((rec) => (
                <article key={rec.id} className="reader-result">
                  <div className="ppt-result__head">
                    <span className="tag tag--ink">{rec.docLabel}</span>
                    <span className="tag">
                      第 {rec.pageNum} / {rec.totalPages} 页
                    </span>
                    <span className="tag">{rec.chapter}</span>
                    <button
                      type="button"
                      className="btn btn--accent-outline btn--sm"
                      onClick={() =>
                        onOpenPdf({
                          kind: 'pdf',
                          pdfUrl: rec.pdfUrl,
                          title: rec.docLabel,
                          subtitle: `${rec.chapter} ${rec.title}`,
                          pageNum: rec.pageNum,
                          totalPages: rec.totalPages,
                          downloadUrl: rec.pdfUrl,
                          downloadName: rec.docFile,
                          docKey: rec.docKey,
                          highlight: notesPdfQuery.trim() || undefined,
                        })
                      }
                    >
                      <FileText size={12} aria-hidden="true" />
                      查看原版该页
                    </button>
                    <a
                      className="btn btn--quiet btn--sm"
                      href={`${baseUrl}${rec.pdfUrl}`}
                      download={rec.docFile}
                    >
                      <Download size={12} aria-hidden="true" />
                      下载原件
                    </a>
                  </div>
                  <p className="reader-result__text ppt-result__body">
                    <RichInline
                      text={`${rec.text.slice(0, 420)}${rec.text.length > 420 ? '……' : ''}`}
                      highlight={notesPdfQuery.trim() || undefined}
                    />
                  </p>
                </article>
              ))}

              {notesPdfResults.length < allNotesMatches.length && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-md)' }}>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setNotesLimit((n) => n + 60)}
                  >
                    加载更多（剩余 {(allNotesMatches.length - notesPdfResults.length).toLocaleString()} 页）
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'archive' && (
        <div>
          <div className="archive-filter-panel">
            <div className="archive-filter-panel__top">
              <div>
                <h2 className="study-block__title" style={{ margin: 0 }}>
                  课程本地原始资料库（{manifest ? manifest.totalFiles : 47} 份原件）
                </h2>
                <p className="diagram-caption" style={{ marginTop: '4px' }}>
                  完整收录教材 Word、全套 23 份 PPT、手写思维图谱、考研笔记讲义、历年真题与 60 套模拟试卷原件，支持站内预览、全文检索与原件下载。
                </p>
              </div>
              <div style={{ width: 'min(300px, 100%)', flexShrink: 0 }}>
                <label htmlFor="archive-search-input" className="visually-hidden">
                  筛选本地课程原件文件名或说明
                </label>
                <input
                  id="archive-search-input"
                  type="search"
                  className="text-input search-input"
                  placeholder="筛选文件名或说明…"
                  value={materialSearch}
                  onChange={(e) => setMaterialSearch(e.target.value)}
                />
              </div>
            </div>

            {manifest && (
              <div className="archive-cat-chips" role="group" aria-label="按课程原件分类筛选">
                <button
                  type="button"
                  className="chapter-chip"
                  aria-pressed={materialCategory === 'all'}
                  onClick={() => setMaterialCategory('all')}
                >
                  全部原件 ({manifest.totalFiles})
                </button>
                {archiveCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className="chapter-chip"
                    aria-pressed={materialCategory === cat}
                    onClick={() => setMaterialCategory(cat)}
                  >
                    {cat} ({archiveCategoryCounts[cat] ?? 0})
                  </button>
                ))}
              </div>
            )}
          </div>

          {manifestLoading && (
            <div className="skeleton-stack" aria-busy="true">
              <div className="skeleton-line" style={{ width: '60%' }} />
              <div className="skeleton-line" style={{ width: '85%' }} />
            </div>
          )}

          {!manifestLoading && manifestError && (
            <div className="state-panel state-panel--error" role="alert">
              <p>资料清单加载失败（{manifestError}）。</p>
              {onRetryManifest && (
                <button type="button" className="btn btn--primary btn--sm" onClick={onRetryManifest}>
                  重试加载
                </button>
              )}
            </div>
          )}

          {!manifestLoading && !manifestError && manifest && filteredArchiveFiles.length === 0 && (
            <div className="state-panel">
              <p>当前筛选条件下未找到匹配的本地原件。</p>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setMaterialCategory('all');
                  setMaterialSearch('');
                }}
              >
                重置分类与关键词筛选
              </button>
            </div>
          )}

          {!manifestLoading && !manifestError && manifest && filteredArchiveFiles.length > 0 && (
            <div className="materials-grid">
              {filteredArchiveFiles.map((f) => {
                const href = `${baseUrl}${f.urlPath}`;
                const isPdfFile = f.ext === 'pdf';
                const isPptDeck = f.ext === 'pptx' || f.ext === 'ppt';
                const canPreview = isPdfFile || f.ext === 'md';
                const isPptOrSyl = isPptDeck || f.fileName === '复习大纲.doc';
                const isWordBook = f.category.includes('教材 Word');
                const extraBankPaper = BANK_ID_TO_PAPER[f.id];
                const noteDocKey =
                  f.id === 'notes-kaoyan-92p' || f.id === 'notes-handout-20p' ? f.id : undefined;
                const ftClass = isPdfFile
                  ? 'file-type-badge--pdf'
                  : isPptDeck
                    ? 'file-type-badge--ppt'
                    : f.ext === 'doc' || f.ext === 'docx'
                      ? 'file-type-badge--docx'
                      : 'file-type-badge--img';

                return (
                  <article key={f.id} className="material-card">
                    <div className="material-card__head">
                      <span className={`file-type-badge ${ftClass}`}>{f.ext.toUpperCase()}</span>
                      <div className="material-card__meta">
                        <h3 className="material-card__title">{f.title}</h3>
                        <div className="material-card__sub">
                          <code className="inline-code" title={f.fileName}>
                            {f.fileName}
                          </code>
                          <span className="num">{f.sizeLabel}</span>
                          {f.indexed ? (
                            <span
                              title="已入库定位"
                              style={{
                                color: 'var(--color-success)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>已索引</span>
                            </span>
                          ) : (
                            <span className="tag">扫描原件</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {f.note && <p className="material-card__note">{f.note}</p>}

                    <div className="material-card__actions">
                      <a className="btn btn--secondary btn--sm" href={href} download={f.fileName}>
                        <Download size={13} aria-hidden="true" />
                        下载
                      </a>
                      {isPptDeck && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() => onOpenPptRef(f.fileName, 1)}
                        >
                          <Presentation size={13} aria-hidden="true" />
                          幻灯片
                        </button>
                      )}
                      {isPdfFile && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() =>
                            onOpenPdf({
                              kind: 'pdf',
                              pdfUrl: f.urlPath,
                              title: f.title,
                              subtitle: f.fileName,
                              pageNum: 1,
                              downloadUrl: f.urlPath,
                              downloadName: f.fileName,
                              docKey: noteDocKey,
                            })
                          }
                        >
                          <FileText size={13} aria-hidden="true" />
                          预览
                        </button>
                      )}
                      {extraBankPaper !== undefined && onJumpToExtraBank && (
                        <button
                          type="button"
                          className="btn btn--accent-outline btn--sm"
                          onClick={() => onJumpToExtraBank(extraBankPaper)}
                        >
                          <Layers size={13} aria-hidden="true" />
                          刷题
                        </button>
                      )}
                      {canPreview && (
                        <a className="btn btn--quiet btn--sm" href={href} target="_blank" rel="noreferrer">
                          <ExternalLink size={13} aria-hidden="true" />
                          新窗口
                        </a>
                      )}
                      {isPptOrSyl && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setPptDocFilter(f.fileName);
                            setSubTab('ppt');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜正文
                        </button>
                      )}
                      {isWordBook && f.id !== 'tb-full' && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setDocFilter(f.fileName);
                            setSubTab('search');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜原文
                        </button>
                      )}
                      {noteDocKey && (
                        <button
                          type="button"
                          className="btn btn--quiet btn--sm"
                          onClick={() => {
                            setNotesPdfDocFilter(noteDocKey);
                            setSubTab('notesPdf');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <ArrowUpRight size={13} aria-hidden="true" />
                          搜笔记
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'notes' && (
        <div>
          <div className="filter-bar" style={{ paddingTop: 0 }}>
            <div className="chip-scroll-row" role="group" aria-label="按抄录状态筛选批注">
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'all'}
                onClick={() => setNoteStatusFilter('all')}
              >
                全部批注 ({allNotes.length})
              </button>
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'todo'}
                onClick={() => setNoteStatusFilter('todo')}
              >
                尚未抄到书上 ({allNotes.filter((n) => !n.checked).length})
              </button>
              <button
                type="button"
                className="chapter-chip"
                aria-pressed={noteStatusFilter === 'done'}
                onClick={() => setNoteStatusFilter('done')}
              >
                已抄到书上 ({allNotes.filter((n) => n.checked).length})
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
                      <div
                        style={{
                          fontSize: 'var(--text-xs)',
                          color: 'var(--color-muted)',
                          marginTop: 'var(--space-3xs)',
                        }}
                      >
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
