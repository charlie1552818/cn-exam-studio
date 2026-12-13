import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  CRAM_CATEGORIES,
  CRAM_CATEGORY_MAP,
  CRAM_CONSTANTS,
  CRAM_FORMULA_SHEET,
  CRAM_ITEMS,
  type CramCategoryId,
  type CramChapterId,
  type CramItem,
} from '../data/examCramData';
import { RichExamContent, RichInline } from './RichExamContent';
import { IpBinaryCheatSheet } from './IpBinaryCheatSheet';

const CRAM_STORAGE_KEY = 'cn-exam-studio-cram-v1';

interface Props {
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onJumpToProblem: (problemId: string) => void;
  onJumpToExtraBank: (paperId: number) => void;
  onCopied?: (msg: string) => void;
}

const CHAPTER_FILTERS: ReadonlyArray<{ id: 'all' | CramChapterId; label: string }> = [
  { id: 'all', label: '全书 1–5 章' },
  { id: 'ch1', label: '第 1 章 概述' },
  { id: 'ch2', label: '第 2 章 物理层' },
  { id: 'ch3', label: '第 3 章 链路层' },
  { id: 'ch4', label: '第 4 章 网络层' },
  { id: 'ch5', label: '第 5 章 运输层' },
];

const CHAPTER_SHORT: Record<CramChapterId, string> = {
  ch1: '第 1 章',
  ch2: '第 2 章',
  ch3: '第 3 章',
  ch4: '第 4 章',
  ch5: '第 5 章',
};

function loadMemorizedMap(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(CRAM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

async function copyPlainText(text: string): Promise<void> {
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
}

export function ExamCramHub({
  onOpenContext,
  onJumpToProblem,
  onJumpToExtraBank,
  onCopied,
}: Props) {
  const [memorizedMap, setMemorizedMap] = useState<Record<string, boolean>>(() =>
    loadMemorizedMap(),
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | CramCategoryId>('all');
  const [chapterFilter, setChapterFilter] = useState<'all' | CramChapterId>('all');
  const [onlyTopRoi, setOnlyTopRoi] = useState(false);
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [query, setQuery] = useState('');

  // Active-recall blind memorization mode
  const [blindMode, setBlindMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Quick-reference 1-page cheat sheet accordions
  const [openSheet, setOpenSheet] = useState<'none' | 'constants' | 'formulas' | 'ipbin'>('none');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CRAM_STORAGE_KEY, JSON.stringify(memorizedMap));
    } catch {
      // Ignore quota errors
    }
  }, [memorizedMap]);

  const toggleMemorized = useCallback((id: string) => {
    setMemorizedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const toggleReveal = useCallback((id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const totalCount = CRAM_ITEMS.length;
  const memorizedCount = useMemo(
    () => CRAM_ITEMS.filter((it) => memorizedMap[it.id]).length,
    [memorizedMap],
  );
  const memorizedPct = totalCount > 0 ? Math.round((memorizedCount / totalCount) * 100) : 0;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: CRAM_ITEMS.length };
    for (const c of CRAM_CATEGORIES) {
      counts[c.id] = CRAM_ITEMS.filter((it) => it.category === c.id).length;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CRAM_ITEMS.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (chapterFilter !== 'all' && item.chapterId !== chapterFilter) return false;
      if (onlyTopRoi && item.roi < 3) return false;
      if (onlyTodo && memorizedMap[item.id]) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.trigger.toLowerCase().includes(q) ||
        item.mnemonic.toLowerCase().includes(q) ||
        item.contentMarkdown.toLowerCase().includes(q) ||
        (item.pitfall ?? '').toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [categoryFilter, chapterFilter, onlyTopRoi, onlyTodo, query, memorizedMap]);

  const handleCopyCard = async (item: CramItem) => {
    const md = [
      `### [${CHAPTER_SHORT[item.chapterId]} · ${CRAM_CATEGORY_MAP[item.category].label}] ${item.title}`,
      `> 考场触发：${item.trigger}`,
      '',
      item.contentMarkdown,
      '',
      `**死记硬背口诀**：${item.mnemonic}`,
      item.pitfall ? `**防坑提醒**：${item.pitfall}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    await copyPlainText(md);
    setCopiedId(item.id);
    onCopied?.(`已复制「${item.title}」速背卡片`);
    window.setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1600);
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      '# 《计算机网络（第 9 版）》第 1–5 章考前高回报速背总清单',
      '',
      '> 考纲范围：第 1–5 章（不含第 6 章、4.7、4.9 及码分复用 CDMA）；曼彻斯特编码固定口径：低→高 = 1，高→低 = 0。',
      '',
      '## 一、考前 60 秒必背数字与常量（32 条）',
      '',
      '| 章节 | 项目 | 必背数值 | 速记要点 |',
      '| :--- | :--- | :--- | :--- |',
      ...CRAM_CONSTANTS.map((r) => `| ${r.chapter} | ${r.item} | ${r.value} | ${r.note} |`),
      '',
      '## 二、核心计算公式一页速览（18 条）',
      '',
      '| 章节 | 公式名称 | 核心公式 | 考场用法 |',
      '| :--- | :--- | :--- | :--- |',
      ...CRAM_FORMULA_SHEET.map((r) => `| ${r.chapter} | ${r.name} | ${r.formula} | ${r.usage} |`),
      '',
      '## 三、分章高回报速背卡片全集',
      '',
    ];
    for (const item of CRAM_ITEMS) {
      lines.push(
        `### ${item.roi === 3 ? '★★★ ' : '★★ '}[${CHAPTER_SHORT[item.chapterId]} · ${CRAM_CATEGORY_MAP[item.category].label}] ${item.title}`,
      );
      lines.push(`- **考场触发**：${item.trigger}`);
      lines.push('');
      lines.push(item.contentMarkdown);
      lines.push('');
      lines.push(`- **⚡ 秒杀口诀**：${item.mnemonic}`);
      if (item.pitfall) lines.push(`- **⚠ 防坑提醒**：${item.pitfall}`);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '计算机网络_Ch1-5_考前高回报速背总清单.md';
    a.click();
    URL.revokeObjectURL(url);
    onCopied?.('已导出《考前高回报速背总清单.md》');
  };

  return (
    <div className="cram-hub">
      {/* Hero Progress & Blind-Recall Control Bar */}
      <section className="cram-hero-bar" aria-label="考前速背进度与盲测控制台">
        <div className="cram-hero-bar__top">
          <div className="cram-hero-bar__info">
            <div className="badge-row">
              <span className="badge badge--ink">
                <Zap size={12} aria-hidden="true" />
                <span>考前高回报速背 · 第 1–5 章全覆盖</span>
              </span>
              <span className="badge badge--accent num">
                已背熟 {memorizedCount} / {totalCount} 张（{memorizedPct}%）
              </span>
              <span className="badge badge--xs">已剔除第 6 章 / 4.7·4.9 / CDMA</span>
            </div>
            <p className="cram-hero-bar__sub">
              集中收纳全书死记硬背回报率最高的<strong>公式、单位换算、二级结论、对比结论、计算大题满分模板与防坑口诀</strong>。点击右侧「开启遮盖盲测」可隐藏公式与模板逐张自检。
            </p>
          </div>

          <div className="cram-hero-bar__actions">
            <button
              type="button"
              className={blindMode ? 'btn btn--primary btn--sm' : 'btn btn--secondary btn--sm'}
              aria-pressed={blindMode}
              onClick={() => {
                setBlindMode((v) => !v);
                setRevealedIds({});
              }}
            >
              {blindMode ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
              <span>{blindMode ? '退出遮盖盲测' : '开启遮盖盲测模式'}</span>
            </button>

            {blindMode && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  const allOpen = filteredItems.every((it) => revealedIds[it.id]);
                  if (allOpen) {
                    setRevealedIds({});
                  } else {
                    const next: Record<string, boolean> = {};
                    for (const it of filteredItems) next[it.id] = true;
                    setRevealedIds(next);
                  }
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>
                  {filteredItems.length > 0 && filteredItems.every((it) => revealedIds[it.id])
                    ? '全部重新遮盖'
                    : '全部翻开核对'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleExportMarkdown}
            >
              <Download size={14} aria-hidden="true" />
              <span>导出速背清单 (.md)</span>
            </button>
          </div>
        </div>

        <div
          className="guide-progress-track"
          role="progressbar"
          aria-valuenow={memorizedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="考前速背掌握进度"
        >
          <div className="guide-progress-fill" style={{ width: `${memorizedPct}%` }} />
        </div>

        {/* One-Page Instant Reference Accordions */}
        <div className="cram-quick-sheets" role="region" aria-label="考前一页纸总表速览">
          <div className="cram-quick-sheets__tabs">
            <span className="type-filter-bar__label">一页纸速查：</span>
            <button
              type="button"
              className={openSheet === 'constants' ? 'chip chip--active' : 'chip'}
              aria-expanded={openSheet === 'constants'}
              onClick={() => setOpenSheet((s) => (s === 'constants' ? 'none' : 'constants'))}
            >
              <span>必背数字与常量 ({CRAM_CONSTANTS.length} 条)</span>
              {openSheet === 'constants' ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className={openSheet === 'formulas' ? 'chip chip--active' : 'chip'}
              aria-expanded={openSheet === 'formulas'}
              onClick={() => setOpenSheet((s) => (s === 'formulas' ? 'none' : 'formulas'))}
            >
              <span>全书核心公式总表 ({CRAM_FORMULA_SHEET.length} 条)</span>
              {openSheet === 'formulas' ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className={openSheet === 'ipbin' ? 'chip chip--active' : 'chip'}
              aria-expanded={openSheet === 'ipbin'}
              onClick={() => setOpenSheet((s) => (s === 'ipbin' ? 'none' : 'ipbin'))}
            >
              <span>IP 常见数字 ↔ 8 位二进制速查表</span>
              {openSheet === 'ipbin' ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
            </button>
          </div>

          {openSheet === 'constants' && (
            <div className="cram-sheet-drawer">
              <div className="table-scroll">
                <table className="bundle-table cram-ref-table">
                  <thead>
                    <tr>
                      <th>章节</th>
                      <th>高频考点</th>
                      <th>考前必背数值</th>
                      <th>易错 / 速记说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CRAM_CONSTANTS.map((row, idx) => (
                      <tr key={idx}>
                        <td className="num">
                          <strong>{row.chapter}</strong>
                        </td>
                        <td>
                          <RichInline text={row.item} />
                        </td>
                        <td>
                          <RichInline text={row.value} />
                        </td>
                        <td>
                          <RichInline text={row.note} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {openSheet === 'formulas' && (
            <div className="cram-sheet-drawer">
              <div className="table-scroll">
                <table className="bundle-table cram-ref-table">
                  <thead>
                    <tr>
                      <th>章节</th>
                      <th>公式名称</th>
                      <th>标准公式</th>
                      <th>考场用法 / 二级结论</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CRAM_FORMULA_SHEET.map((row, idx) => (
                      <tr key={idx}>
                        <td className="num">
                          <strong>{row.chapter}</strong>
                        </td>
                        <td>
                          <RichInline text={row.name} />
                        </td>
                        <td>
                          <RichInline text={row.formula} />
                        </td>
                        <td>
                          <RichInline text={row.usage} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {openSheet === 'ipbin' && (
            <div className="cram-sheet-drawer">
              <IpBinaryCheatSheet defaultOpen={true} compact={false} />
            </div>
          )}
        </div>
      </section>

      {/* Unified Category + Chapter + Search Filter Controls */}
      <section className="cram-filters" aria-label="按类型与章节筛选速背卡片">
        <div className="type-filter-bar" role="group" aria-label="按速背分类切换">
          <span className="type-filter-bar__label">分类：</span>
          <button
            type="button"
            className={categoryFilter === 'all' ? 'chip chip--active' : 'chip'}
            aria-pressed={categoryFilter === 'all'}
            onClick={() => setCategoryFilter('all')}
          >
            全部 ({categoryCounts.all})
          </button>
          {CRAM_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={categoryFilter === cat.id ? 'chip chip--active' : 'chip'}
              aria-pressed={categoryFilter === cat.id}
              title={cat.desc}
              onClick={() => setCategoryFilter(cat.id)}
            >
              {cat.label} ({categoryCounts[cat.id] ?? 0})
            </button>
          ))}
        </div>

        <div className="cram-filters__row2">
          <div className="type-filter-bar cram-filters__chapters" role="group" aria-label="按章节筛选速背卡片">
            <span className="type-filter-bar__label">章节：</span>
            {CHAPTER_FILTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={chapterFilter === ch.id ? 'chip chip--active' : 'chip'}
                aria-pressed={chapterFilter === ch.id}
                onClick={() => setChapterFilter(ch.id)}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <div className="cram-filters__tools">
            <button
              type="button"
              className={onlyTopRoi ? 'chip chip--gold chip--active' : 'chip chip--gold'}
              aria-pressed={onlyTopRoi}
              onClick={() => setOnlyTopRoi((v) => !v)}
            >
              ★★★ 仅看必背
            </button>
            <button
              type="button"
              className={onlyTodo ? 'chip chip--active' : 'chip'}
              aria-pressed={onlyTodo}
              onClick={() => setOnlyTodo((v) => !v)}
            >
              仅看未背熟 ({totalCount - memorizedCount})
            </button>
            <div className="search-field cram-search-field">
              <Search size={14} className="search-field__icon" aria-hidden="true" />
              <input
                type="search"
                className="search-field__input"
                aria-label="搜索公式、常量、模板或口诀"
                placeholder="搜公式/常量（如 CRC、224、30 dB、2MSL、RTO）…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="icon-btn icon-btn--xs"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Filtered Cram Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="state-panel">
          <p>当前筛选条件下没有匹配的速背卡片。</p>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => {
              setCategoryFilter('all');
              setChapterFilter('all');
              setOnlyTopRoi(false);
              setOnlyTodo(false);
              setQuery('');
            }}
          >
            恢复全部 {totalCount} 张速背卡片
          </button>
        </div>
      ) : (
        <div className="cram-grid" role="list" aria-label="考前速背卡片列表">
          {filteredItems.map((item) => {
            const isMemorized = Boolean(memorizedMap[item.id]);
            const isMasked = blindMode && !revealedIds[item.id];
            const catMeta = CRAM_CATEGORY_MAP[item.category];

            return (
              <article
                key={item.id}
                role="listitem"
                className={isMemorized ? 'cram-card cram-card--done' : 'cram-card'}
              >
                <header className="cram-card__head">
                  <div className="badge-row">
                    <span className="badge badge--ink">{catMeta.label}</span>
                    <span className="badge">{CHAPTER_SHORT[item.chapterId]}</span>
                    <span className={item.roi === 3 ? 'badge badge--warning' : 'badge badge--xs'}>
                      {item.roi === 3 ? '★★★ 考前必背' : '★★ 高频提分'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={isMemorized ? 'btn btn--primary btn--xs' : 'btn btn--secondary btn--xs'}
                    aria-pressed={isMemorized}
                    onClick={() => toggleMemorized(item.id)}
                  >
                    <CheckCircle2 size={13} aria-hidden="true" />
                    <span>{isMemorized ? '已背熟' : '标为背熟'}</span>
                  </button>
                </header>

                <h3 className="cram-card__title">
                  <RichInline text={item.title} />
                </h3>

                <div className="cram-trigger">
                  <Target size={14} className="cram-trigger__icon" aria-hidden="true" />
                  <div>
                    <strong>考场触发：</strong>
                    <RichInline text={item.trigger} />
                  </div>
                </div>

                {isMasked ? (
                  <button
                    type="button"
                    className="cram-veil"
                    onClick={() => toggleReveal(item.id)}
                  >
                    <Eye size={18} aria-hidden="true" />
                    <strong>先在脑中背出核心公式 / 结论 / 步骤</strong>
                    <span>点击翻开核对完整解析与秒杀口诀</span>
                  </button>
                ) : (
                  <>
                    <div className="cram-card__body">
                      <RichExamContent markdown={item.contentMarkdown} />
                    </div>

                    <div className="cram-mnemonic">
                      <span className="cram-mnemonic__badge">
                        <Sparkles size={12} aria-hidden="true" />
                        <span>死记硬背秒杀口诀</span>
                      </span>
                      <p className="cram-mnemonic__text">
                        <RichInline text={item.mnemonic} />
                      </p>
                    </div>

                    {item.pitfall && (
                      <div className="cram-pitfall">
                        <AlertTriangle size={14} className="cram-pitfall__icon" aria-hidden="true" />
                        <div>
                          <strong>防坑提醒：</strong>
                          <RichInline text={item.pitfall} />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <footer className="cram-card__foot">
                  <div className="cram-card__links">
                    {blindMode && !isMasked && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => toggleReveal(item.id)}
                      >
                        <EyeOff size={12} aria-hidden="true" />
                        <span>重新遮盖</span>
                      </button>
                    )}
                    {item.topicPaperId !== undefined && (
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() => onJumpToExtraBank(item.topicPaperId!)}
                      >
                        <Layers size={12} aria-hidden="true" />
                        <span>刷{item.topicLabel ?? '对应专题'}</span>
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </button>
                    )}
                    {item.problemId && (
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() => onJumpToProblem(item.problemId!)}
                      >
                        <span>看{item.problemLabel ?? '真题精讲'}</span>
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </button>
                    )}
                    {item.corpusId && (
                      <button
                        type="button"
                        className="btn btn--quiet btn--xs"
                        onClick={() => onOpenContext(item.corpusId!)}
                      >
                        <BookOpen size={12} aria-hidden="true" />
                        <span>翻教材</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn--ghost btn--xs"
                    onClick={() => handleCopyCard(item)}
                  >
                    {copiedId === item.id ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                    <span>{copiedId === item.id ? '已复制' : '复制'}</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
