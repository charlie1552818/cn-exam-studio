import { useState } from 'react';

/**
 * 1. Exact pixel-verified 12-bit Manchester waveform from GDUT 2022-2023 Paper A Calc Q2
 * Transitions: L->H, H->L, L->H, L->H, H->L, H->L, L->H, L->H, H->L, L->H, H->L, H->L
 */
const MANCHESTER_BITS: Array<'up' | 'down'> = [
  'up',
  'down',
  'up',
  'up',
  'down',
  'down',
  'up',
  'up',
  'down',
  'up',
  'down',
  'down',
];

export function ManchesterDiagram() {
  const [convention, setConvention] = useState<'xie' | 'ieee'>('xie');

  const bitW = 54;
  const startX = 24;
  const yHi = 36;
  const yLo = 96;
  const totalW = startX * 2 + bitW * MANCHESTER_BITS.length;

  // Build exact polyline points
  const pts: string[] = [];
  MANCHESTER_BITS.forEach((dir, idx) => {
    const x0 = startX + idx * bitW;
    const xm = x0 + bitW / 2;
    const x1 = x0 + bitW;
    const yFirst = dir === 'up' ? yLo : yHi;
    const ySecond = dir === 'up' ? yHi : yLo;
    pts.push(`${x0},${yFirst}`, `${xm},${yFirst}`, `${xm},${ySecond}`, `${x1},${ySecond}`);
  });

  const decoded = MANCHESTER_BITS.map((d) =>
    convention === 'xie' ? (d === 'up' ? '0' : '1') : d === 'up' ? '1' : '0'
  );
  const bitStr = decoded.join('');
  const remainder = convention === 'xie' ? '00111' : '10101';

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">原卷波形交互解码器（A 卷计算题 2，12 位周期）</span>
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

      <svg
        className="diagram-svg"
        viewBox={`0 0 ${totalW} 152`}
        role="img"
        aria-label="广工 A 卷计算题 2 曼彻斯特编码 12 位周期波形与逐位译码图"
      >
        {/* Dashed vertical bit boundaries */}
        {Array.from({ length: MANCHESTER_BITS.length + 1 }).map((_, i) => {
          const x = startX + i * bitW;
          return (
            <line
              key={i}
              x1={x}
              y1={20}
              x2={x}
              y2={112}
              stroke="var(--color-rule-2)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          );
        })}

        {/* Waveform */}
        <polyline
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2.2"
          points={pts.join(' ')}
        />

        {/* Midpoint transition arrows and decoded bit values */}
        {MANCHESTER_BITS.map((dir, i) => {
          const xm = startX + i * bitW + bitW / 2;
          return (
            <g key={i}>
              <circle
                cx={xm}
                cy={(yHi + yLo) / 2}
                r="3.2"
                fill="var(--color-accent)"
              />
              <text
                x={xm}
                y={14}
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-muted)"
                fontFamily="var(--font-outlier)"
              >
                {dir === 'up' ? '↑' : '↓'}
              </text>
              <text
                x={xm}
                y={134}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="var(--color-accent)"
                fontFamily="var(--font-outlier)"
              >
                {decoded[i]}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="diagram-caption">
        当前译码比特串：<strong className="num">{bitStr}</strong>，直接模 2 除以生成多项式除数{' '}
        <strong className="num">P = 101001</strong>（G(x) = x^5 + x^3 + 1），余数{' '}
        <strong className="num">R = {remainder} ≠ 0</strong>，判定传输存在比特差错。
      </p>
    </div>
  );
}

/**
 * 2. Interactive Campus Network Topology Diagram for GDUT Paper A Comprehensive Q1 (Figure 3-1)
 */
export function TopologyDiagram() {
  const [showSolution, setShowSolution] = useState(false);

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">原卷图 3-1 校园网拓扑结构（A/B/C 三楼互联，楼距约 300 m）</span>
        <button
          type="button"
          className="btn btn--accent-outline btn--sm"
          onClick={() => setShowSolution((v) => !v)}
        >
          {showSolution ? '隐藏设备与介质答案标注' : '在图上叠加显示参考选型'}
        </button>
      </div>

      <svg
        className="diagram-svg"
        viewBox="0 0 820 390"
        role="img"
        aria-label="广工 A 卷综合题图 3-1 校园网拓扑图，包含 A 楼网管中心与 B、C 两栋教学楼设备及 IP 标注"
      >
        {/* Building A boundary */}
        <rect
          x="110"
          y="16"
          width="310"
          height="212"
          fill="var(--color-paper-2)"
          stroke="var(--color-rule-2)"
          strokeDasharray="5 4"
        />
        <text x="122" y="34" fontSize="13" fontWeight="600" fill="var(--color-ink)">
          A 楼（网管中心）
        </text>

        {/* Building B boundary */}
        <rect
          x="456"
          y="16"
          width="348"
          height="172"
          fill="var(--color-paper-2)"
          stroke="var(--color-rule-2)"
          strokeDasharray="5 4"
        />
        <text x="468" y="34" fontSize="13" fontWeight="600" fill="var(--color-ink)">
          B 楼（距 A 楼约 300 m）
        </text>

        {/* Building C boundary */}
        <rect
          x="456"
          y="206"
          width="348"
          height="170"
          fill="var(--color-paper-2)"
          stroke="var(--color-rule-2)"
          strokeDasharray="5 4"
        />
        <text x="468" y="224" fontSize="13" fontWeight="600" fill="var(--color-ink)">
          C 楼（距 A 楼约 300 m）
        </text>

        {/* Internet Node */}
        <rect x="14" y="150" width="76" height="36" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="52" y="173" textAnchor="middle" fontSize="12" fill="var(--color-ink)">
          Internet
        </text>

        {/* Links */}
        <line x1="90" y1="168" x2="132" y2="168" stroke="var(--color-ink)" strokeWidth="1.6" />
        <line x1="214" y1="168" x2="244" y2="168" stroke="var(--color-ink)" strokeWidth="1.6" />
        <line x1="296" y1="168" x2="328" y2="168" stroke="var(--color-ink)" strokeWidth="1.6" />
        {/* (3) to (2) via (7) */}
        <line x1="364" y1="150" x2="364" y2="112" stroke="var(--color-ink)" strokeWidth="1.6" />
        <line x1="294" y1="96" x2="326" y2="96" stroke="var(--color-ink)" strokeWidth="1.6" />
        <line x1="258" y1="78" x2="210" y2="58" stroke="var(--color-ink)" strokeWidth="1.2" />
        <line x1="258" y1="78" x2="308" y2="58" stroke="var(--color-ink)" strokeWidth="1.2" />

        {/* (3) to B楼 (4) via (6) 300m */}
        <polyline
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          points="402,168 438,168 438,142 478,142"
        />
        {/* (3) to C楼 (5) via (9) 300m */}
        <polyline
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2"
          points="382,188 382,332 478,332"
        />

        {/* Building A Devices */}
        {/* (1) */}
        <rect x="132" y="150" width="82" height="36" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="173" y="172" textAnchor="middle" fontSize="12" fill="var(--color-ink)">
          {showSolution ? '(1) Router1' : '(1) 边界设备'}
        </text>
        {/* Firewall */}
        <rect x="244" y="150" width="52" height="36" fill="var(--color-derive-well)" stroke="var(--color-derive-ink)" />
        <text x="270" y="172" textAnchor="middle" fontSize="11" fill="var(--color-derive-ink)">
          防火墙
        </text>
        {/* (3) Core */}
        <rect x="328" y="150" width="74" height="36" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="365" y="172" textAnchor="middle" fontSize="12" fill="var(--color-ink)">
          {showSolution ? '(3) Switch1' : '(3) 核心设备'}
        </text>
        {/* (2) Server Switch */}
        <rect x="220" y="78" width="74" height="34" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="257" y="99" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          {showSolution ? '(2) Switch2' : '(2) 接入设备'}
        </text>
        {/* DNS + Server cluster */}
        <rect x="122" y="42" width="136" height="24" fill="var(--color-paper)" stroke="var(--color-rule-2)" />
        <text x="190" y="58" textAnchor="middle" fontSize="11" fontFamily="var(--font-outlier)" fill="var(--color-ink)">
          DNS 211.103.108.151
        </text>
        <rect x="274" y="42" width="86" height="24" fill="var(--color-paper)" stroke="var(--color-rule-2)" />
        <text x="317" y="58" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          服务器群
        </text>

        {/* Link labels in A */}
        <text x="312" y="144" textAnchor="middle" fontSize="11" fill="var(--color-accent)">
          {showSolution ? '(8)千兆双绞线' : '(8)'}
        </text>
        <text x="394" y="128" textAnchor="middle" fontSize="11" fill="var(--color-accent)">
          {showSolution ? '(7)千兆双绞线' : '(7)'}
        </text>
        <text x="438" y="128" textAnchor="middle" fontSize="11" fill="var(--color-accent)" fontWeight="600">
          {showSolution ? '(6)千兆光纤' : '(6)'}
        </text>
        <text x="418" y="324" textAnchor="middle" fontSize="11" fill="var(--color-accent)" fontWeight="600">
          {showSolution ? '(9)千兆光纤' : '(9)'}
        </text>

        {/* Building B internals */}
        <rect x="478" y="124" width="76" height="34" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="516" y="145" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          {showSolution ? '(4) 二层交换' : '(4) 楼层交换'}
        </text>
        <line x1="554" y1="142" x2="586" y2="90" stroke="var(--color-ink)" strokeWidth="1.5" />
        <rect x="576" y="70" width="78" height="34" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="615" y="91" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          路由器 A
        </text>
        <text x="530" y="62" fontSize="11" fontFamily="var(--font-outlier)" fill="var(--color-ink-2)">
          211.103.110.1/24
        </text>
        <text x="668" y="62" fontSize="11" fontFamily="var(--font-outlier)" fill="var(--color-accent)">
          192.168.0.254/24
        </text>
        <line x1="654" y1="87" x2="704" y2="87" stroke="var(--color-ink)" strokeWidth="1.5" />
        <line x1="680" y1="87" x2="680" y2="146" stroke="var(--color-ink)" strokeWidth="1.2" />
        <line x1="680" y1="146" x2="704" y2="146" stroke="var(--color-ink)" strokeWidth="1.2" />
        <rect x="704" y="72" width="84" height="28" fill="var(--color-paper)" stroke="var(--color-rule-2)" />
        <text x="746" y="90" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          其他工作站
        </text>
        <rect x="704" y="132" width="84" height="30" fill="var(--color-accent-well)" stroke="var(--color-accent)" />
        <text x="746" y="151" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-accent)">
          工作站 A
        </text>

        {/* Building C internals */}
        <rect x="478" y="314" width="76" height="34" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="516" y="335" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          {showSolution ? '(5) 二层交换' : '(5) 楼层交换'}
        </text>
        <line x1="554" y1="332" x2="586" y2="278" stroke="var(--color-ink)" strokeWidth="1.5" />
        <rect x="576" y="258" width="78" height="34" fill="var(--color-paper)" stroke="var(--color-ink)" />
        <text x="615" y="279" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          路由器 B
        </text>
        <text x="520" y="250" fontSize="11" fontFamily="var(--font-outlier)" fill="var(--color-derive-ink)" fontWeight="600">
          {showSolution ? '211.103.110.2/24' : 'IP (a)'}
        </text>
        <text x="668" y="250" fontSize="11" fontFamily="var(--font-outlier)" fill="var(--color-accent)">
          192.168.0.254/24
        </text>
        <line x1="654" y1="275" x2="704" y2="275" stroke="var(--color-ink)" strokeWidth="1.5" />
        <line x1="680" y1="275" x2="680" y2="334" stroke="var(--color-ink)" strokeWidth="1.2" />
        <line x1="680" y1="334" x2="704" y2="334" stroke="var(--color-ink)" strokeWidth="1.2" />
        <rect x="704" y="260" width="84" height="28" fill="var(--color-paper)" stroke="var(--color-rule-2)" />
        <text x="746" y="278" textAnchor="middle" fontSize="11" fill="var(--color-ink)">
          其他工作站
        </text>
        <rect x="704" y="320" width="84" height="30" fill="var(--color-accent-well)" stroke="var(--color-accent)" />
        <text x="746" y="339" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-accent)">
          工作站 B
        </text>
      </svg>

      <p className="diagram-caption">
        提示：两栋教学楼内口均为私有网段 192.168.0.254/24（启用 NAT 综合网关互不冲突）；距 A 楼 300 m 超出双绞线 100 m 上限，跨楼干线 (6)(9) 必选千兆光纤。
      </p>
    </div>
  );
}

/**
 * 3. Interactive TCP Congestion Control cwnd vs RTT Chart (T5-17 / Exam Syllabus 5-39)
 */
const CWND_DATA = [
  1, 2, 4, 8, 16, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 26, 21, 22, 23, 24, 1, 2, 4, 8, 16,
];

function getPhase(rtt: number): string {
  if (rtt <= 5) return '慢启动（指数倍增，至初始 ssthresh = 32）';
  if (rtt <= 15) return '拥塞避免（每 RTT 线性 +1）';
  if (rtt === 16) return '快重传与快恢复（3-ACK，ssthresh = 42/2 = 21，RFC 5681 膨胀至 26）';
  if (rtt <= 20) return '收到新 ACK 回落至 ssthresh = 21，进入拥塞避免';
  return '超时重传（ssthresh = 24/2 = 12，cwnd 骤降至 1 重启慢启动）';
}

export function CwndChart() {
  const [selectedRtt, setSelectedRtt] = useState<number>(6);

  const padL = 44;
  const padR = 20;
  const padT = 24;
  const padB = 34;
  const w = 780;
  const h = 270;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xOf = (rtt: number) => padL + (rtt / 25) * plotW;
  const yOf = (val: number) => padT + plotH - (val / 45) * plotH;

  const linePts = CWND_DATA.map((v, rtt) => `${xOf(rtt).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');

  // Compute cumulative segments up to selectedRtt
  let prevTotal = 0;
  for (let i = 0; i < selectedRtt; i++) {
    prevTotal += CWND_DATA[i];
  }
  const curStart = prevTotal + 1;
  const curEnd = prevTotal + CWND_DATA[selectedRtt];

  return (
    <div className="diagram-frame">
      <div className="diagram-head">
        <span className="step-title">TCP 拥塞窗口 cwnd-RTT 演化交互图（点击任意轮次点核对累计报文段数）</span>
        <span className="tag tag--accent num">
          RTT = {selectedRtt}：cwnd = {CWND_DATA[selectedRtt]} MSS（本轮发送第 {curStart}～{curEnd} 个报文段）
        </span>
      </div>

      <svg
        className="diagram-svg"
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="教材习题 T5-17 TCP 拥塞窗口 cwnd 随传输轮次 RTT 变化折线图"
      >
        {/* Horizontal grid lines & ssthresh reference lines */}
        {[0, 10, 20, 30, 40].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yOf(tick)}
              x2={w - padR}
              y2={yOf(tick)}
              stroke="var(--color-rule)"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={yOf(tick) + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--color-muted)"
              fontFamily="var(--font-outlier)"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* ssthresh dashed guides */}
        <line
          x1={xOf(0)}
          y1={yOf(32)}
          x2={xOf(15)}
          y2={yOf(32)}
          stroke="var(--color-guide)"
          strokeDasharray="4 4"
        />
        <text x={xOf(0) + 4} y={yOf(32) - 5} fontSize="10" fill="var(--color-accent)" fontFamily="var(--font-outlier)">
          ssthresh=32
        </text>
        <line
          x1={xOf(16)}
          y1={yOf(21)}
          x2={xOf(20)}
          y2={yOf(21)}
          stroke="var(--color-guide)"
          strokeDasharray="4 4"
        />
        <text x={xOf(16) + 8} y={yOf(21) + 16} fontSize="10" fill="var(--color-accent)" fontFamily="var(--font-outlier)">
          ssthresh=21
        </text>
        <line
          x1={xOf(21)}
          y1={yOf(12)}
          x2={xOf(25)}
          y2={yOf(12)}
          stroke="var(--color-derive-ink)"
          strokeDasharray="4 4"
        />
        <text x={xOf(21) + 4} y={yOf(12) - 6} fontSize="10" fill="var(--color-derive-ink)" fontFamily="var(--font-outlier)">
          ssthresh=12
        </text>

        {/* Main curve */}
        <polyline fill="none" stroke="var(--color-ink)" strokeWidth="2" points={linePts} />

        {/* X axis ticks */}
        {[0, 5, 10, 15, 16, 17, 20, 21, 25].map((rtt) => (
          <text
            key={rtt}
            x={xOf(rtt)}
            y={h - 10}
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-muted)"
            fontFamily="var(--font-outlier)"
          >
            {rtt}
          </text>
        ))}

        {/* Interactive nodes */}
        {CWND_DATA.map((val, rtt) => {
          const isSel = rtt === selectedRtt;
          return (
            <g key={rtt}>
              <circle
                cx={xOf(rtt)}
                cy={yOf(val)}
                r={isSel ? 6 : 3.8}
                fill={isSel ? 'var(--color-accent)' : 'var(--color-paper)'}
                stroke={isSel ? 'var(--color-accent)' : 'var(--color-ink)'}
                strokeWidth="1.6"
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedRtt(rtt)}
              />
            </g>
          );
        })}
      </svg>

      <p className="diagram-caption">
        选中点阶段判别：<strong>{getPhase(selectedRtt)}</strong>
        {selectedRtt === 6 ? '（第 70 个报文段恰好落在本轮 64～96 区间内！）' : ''}
      </p>
    </div>
  );
}
