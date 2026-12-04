import { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

/** Compact circular progress ring for top bar & status widgets */
export function ProgressRing({
  value,
  max,
  size = 22,
  strokeWidth = 2.6,
  ariaLabel,
}: {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  ariaLabel?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="progress-ring"
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
      aria-hidden={ariaLabel ? undefined : true}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-border-strong)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

/** Shared content-role legend + usage tip popover */
export function UsageTipPopover({
  label = '图例与说明',
  summary,
  showRoleLegend = true,
}: {
  label?: string;
  summary: string;
  showRoleLegend?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="tip-popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="btn btn--quiet btn--sm"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <HelpCircle size={15} aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && (
        <div className="tip-popover" role="dialog" aria-label={label}>
          <div className="tip-popover__head">
            <strong>快速上手</strong>
            <button
              type="button"
              className="btn-icon"
              aria-label="关闭使用说明"
              onClick={() => setOpen(false)}
              style={{ width: '28px', height: '28px' }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="tip-popover__body">{summary}</p>
          {showRoleLegend && (
            <div className="role-legend" aria-label="内容区块样式图例">
              <div className="role-legend__title">全站统一色块图例</div>
              <div className="role-legend__grid">
                <span className="role-swatch role-swatch--question">原题 / 题干：白底强边框卡片</span>
                <span className="role-swatch role-swatch--textbook">教材原文：暖黄底 + 宋体 + 高亮词</span>
                <span className="role-swatch role-swatch--derive">老师带做 / 推导起点：靛蓝竖线</span>
                <span className="role-swatch role-swatch--answer">标准答案：绿色成功卡片</span>
                <span className="role-swatch role-swatch--warn">防坑 / 易错：琥珀色提示条</span>
                <span className="role-swatch role-swatch--info">对照提醒：蓝色信息提示条</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
