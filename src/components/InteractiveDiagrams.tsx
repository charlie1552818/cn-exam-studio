import { useState } from 'react';
import { ExamImageFigure } from './RichExamContent';

/**
 * 1. Original GDUT 2022-2023 Paper A Calc Q2 Manchester Waveform (cropped directly from Page 2 PDF)
 */
export function ManchesterDiagram() {
  const [convention, setConvention] = useState<'xie' | 'ieee'>('xie');

  const bitStr = convention === 'xie' ? '010011001011' : '101100110100';
  const remainder = convention === 'xie' ? '00111' : '10101';

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">原卷波形图（广工 2022~2023 A 卷第 2 页 · 计算题 2，12 位周期）</span>
        <div className="seg-group" role="group" aria-label="曼彻斯特编码约定切换">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={convention === 'xie'}
            onClick={() => setConvention('xie')}
          >
            教材默认（向上=0 向下=1）
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={convention === 'ieee'}
            onClick={() => setConvention('ieee')}
          >
            反定义（向上=1 向下=0）
          </button>
        </div>
      </div>

      <ExamImageFigure
        alt="原卷图示：广工 2022~2023 A 卷第 2 页 曼彻斯特编码 12 位周期原卷波形"
        src="materials/exam-figs/gdut-a-manchester.webp"
      />

      <p className="diagram-caption">
        12 位中点跳变依次为：↑ ↓ ↑ ↑ ↓ ↓ ↑ ↑ ↓ ↑ ↓ ↓；当前约定译码比特串：
        <strong className="num">{bitStr}</strong>，模 2 除以生成多项式除数{' '}
        <strong className="num">P = 101001</strong>（G(x) = x^5 + x^3 + 1），余数{' '}
        <strong className="num">R = {remainder} ≠ 0</strong>，判定传输存在比特差错。
      </p>
    </div>
  );
}

/**
 * 2. Original GDUT 2022-2023 Paper A Comprehensive Q1 Figure 3-1 (cropped directly from Page 3 PDF)
 */
export function TopologyDiagram() {
  const [showSolution, setShowSolution] = useState(false);

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">原卷图 3-1 校园网拓扑结构（广工 2022~2023 A 卷第 3 页原图）</span>
        <button
          type="button"
          className="btn btn--accent-outline btn--sm"
          onClick={() => setShowSolution((v) => !v)}
        >
          {showSolution ? '收起参考选型速览' : '展开 (1)~(9) 参考选型速览'}
        </button>
      </div>

      <ExamImageFigure
        alt="原卷图示：广工 2022~2023 A 卷第 3 页 图 3-1 校园网拓扑结构（A/B/C 三楼互联，楼距约 300 m）"
        src="materials/exam-figs/gdut-a-fig3-1.webp"
      />

      {showSolution && (
        <div
          className="diagram-caption"
          style={{
            marginTop: 'var(--space-xs)',
            padding: 'var(--space-xs) var(--space-sm)',
            background: 'var(--color-paper-2)',
            border: '1px solid var(--color-rule)',
          }}
        >
          <strong>参考选型速览：</strong>
          设备：(1) Router1 路由器 · (2) Switch2 二层交换机 · (3) Switch1 三层核心交换机 · (4)(5) Switch2 二层楼层交换机；
          介质：(6)(9) 跨楼 300 m 必选 <strong>C 千兆光纤</strong> · (7)(8) A 楼内千兆干线选 <strong>B 千兆双绞线</strong>；
          C 楼外口 <strong>IP(a) = 211.103.110.2/24</strong>（同 211.103.110.0/24 网段，避开 B 楼 .1）。
        </div>
      )}

      <p className="diagram-caption">
        提示：两栋教学楼内口均为私有网段 192.168.0.254/24（启用 NAT 综合网关互不冲突）；B/C 楼距 A 楼 300 m 超出双绞线 100 m 上限，跨楼干线 (6)(9) 必选千兆光纤。点击原图可全屏放大核对每一处 IP 与编号。
      </p>
    </div>
  );
}

/**
 * 3. Original TCP Congestion Control cwnd-RTT Figures (Textbook Fig 5-25 Reno & 9th-ed Official PPT RFC 5681)
 */
export function CwndChart() {
  const [edition, setEdition] = useState<'ppt' | 'ed9'>('ppt');

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">原教材 / 课件图：TCP 拥塞窗口 cwnd–RTT 演化曲线</span>
        <div className="seg-group" role="group" aria-label="快恢复口径切换">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={edition === 'ppt'}
            onClick={() => setEdition('ppt')}
          >
            教材原图（图 5-25 · 经典 Reno: cwnd=8）
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={edition === 'ed9'}
            onClick={() => setEdition('ed9')}
          >
            第 9 版官方课件原图（RFC 5681: cwnd=11）
          </button>
        </div>
      </div>

      {edition === 'ppt' ? (
        <ExamImageFigure
          alt="原教材图示：谢希仁教材图 5-25 TCP 拥塞窗口 cwnd 在拥塞控制时的变化情况（经典 TCP Reno）"
          src="materials/exam-figs/xie-fig5-25-reno.webp"
        />
      ) : (
        <ExamImageFigure
          alt="原课件图示：谢希仁第 9 版第 5 章官方课件 P158 慢启动与拥塞避免实现举例（RFC 5681 快恢复 cwnd=11）"
          src="materials/exam-figs/ppt9-ch5-cwnd-rfc5681.webp"
        />
      )}

      <p className="diagram-caption">
        {edition === 'ppt'
          ? '教材图 5-25 / 赖粤班 05.pptx 经典 TCP Reno 口径：RTT=12 超时（cwnd=24）→ ssthresh=12、cwnd=1；RTT=21 收到 3-ACK（cwnd=16）→ ssthresh=8、cwnd 直接设为 8 并进入拥塞避免。'
          : '谢希仁第 9 版官方课件（RFC 5681）口径：RTT=21 收到 3-ACK（cwnd=16）→ ssthresh=8，快恢复起始 cwnd = ssthresh + 3 = 11，收到新确认后再回落至 ssthresh=8 进入拥塞避免。'}
      </p>
    </div>
  );
}
