export type CramCategoryId =
  | 'formula'
  | 'conversion'
  | 'corollary'
  | 'fact'
  | 'template'
  | 'trap';

export type CramChapterId = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';

export interface CramCategoryMeta {
  id: CramCategoryId;
  label: string;
  shortLabel: string;
  desc: string;
}

export const CRAM_CATEGORIES: readonly CramCategoryMeta[] = [
  { id: 'formula', label: '核心公式', shortLabel: '公式', desc: '直接代数的必考计算公式' },
  { id: 'conversion', label: '单位与换算', shortLabel: '换算', desc: '速率/容量/dB/掩码/字节常量' },
  { id: 'corollary', label: '二级结论', shortLabel: '二级结论', desc: '背下来直接跳步秒杀的推导结论' },
  { id: 'fact', label: '必背结论与对比', shortLabel: '结论对比', desc: '选择与简答高频定性结论' },
  { id: 'template', label: '计算与大题模板', shortLabel: '大题模板', desc: '按步骤照抄拿满分的固定套路' },
  { id: 'trap', label: '防坑口诀与套路', shortLabel: '防坑套路', desc: '广工与 408 头号易错排雷清单' },
];

export const CRAM_CATEGORY_MAP: Record<CramCategoryId, CramCategoryMeta> = Object.fromEntries(
  CRAM_CATEGORIES.map((c) => [c.id, c]),
) as Record<CramCategoryId, CramCategoryMeta>;

export interface CramItem {
  id: string;
  chapterId: CramChapterId;
  category: CramCategoryId;
  /** 3 = 考前必背最高回报, 2 = 高频常考 */
  roi: 3 | 2;
  title: string;
  /** 读到什么题干关键词立刻调用本卡片 */
  trigger: string;
  /** 主背诵区（支持 Markdown + LaTeX + 表格；开启遮盖背诵模式时隐藏并支持点击翻开） */
  contentMarkdown: string;
  /** 金橙色江西拙楷死记硬背秒杀口诀 */
  mnemonic: string;
  /** 可选高频丢分坑提醒 */
  pitfall?: string;
  keywords: string[];
  corpusId?: string;
  topicPaperId?: number;
  topicLabel?: string;
  problemId?: string;
  problemLabel?: string;
}

export interface CramConstantRow {
  chapter: string;
  item: string;
  value: string;
  note: string;
}

export interface CramFormulaRow {
  chapter: string;
  name: string;
  formula: string;
  usage: string;
}

/** 一页纸考前 60 秒扫盲：全书第 1–5 章必背高频数字与常量（32 条） */
export const CRAM_CONSTANTS: readonly CramConstantRow[] = [
  { chapter: '第1章', item: '字节与比特换算', value: '$1\\text{ B} = 8\\text{ bit}$', note: '大写 B 是字节，小写 b 是比特；$1\\text{ GBps} = 8\\text{ Gbps}$' },
  { chapter: '第1章', item: '速率进率 vs 容量进率', value: '速率 $10^3$；容量 $2^{10}=1024$', note: '网络传输率用十进制 $10^3/10^6/10^9$' },
  { chapter: '第1章', item: '铜线信号传播速度', value: '$2.3\\times 10^8\\text{ m/s}$', note: '同轴电缆 / 双绞线常见口径（题干给 $2.0\\times 10^8$ 则按题干）' },
  { chapter: '第1章', item: '光纤信号传播速度', value: '$2.0\\times 10^8\\text{ m/s}$', note: '自由空间电磁波为 $3.0\\times 10^8\\text{ m/s}$' },
  { chapter: '第2章', item: '30 dB 信噪比', value: '$S/N = 1000$，$\\log_2(1001)\\approx 10$', note: '$0\\text{ dB}\\to 1$，$3\\text{ dB}\\to 2$，$10\\text{ dB}\\to 10$，$20\\text{ dB}\\to 100$' },
  { chapter: '第2章', item: '曼彻斯特编码（固定口径）', value: '低→高 = $1$，高→低 = $0$', note: '波特率 $= 2\\times$ 比特率，自带时钟同步' },
  { chapter: '第2章', item: '双绞线最大传输距离', value: '$100\\text{ m}$', note: '超 $100\\text{ m}$（如 300 m 跨楼）必选光纤！' },
  { chapter: '第2章', item: '千兆光纤标准距离', value: '多模 SX $550\\text{ m}$ / 单模 LX $5000\\text{ m}$', note: '表 3-2 校园网拓扑介质选型必背' },
  { chapter: '第2章', item: '地球同步卫星时延', value: '单程 $\\approx 0.12\\text{ s}$ / 往返 $\\approx 0.24\\sim 0.27\\text{ s}$', note: '卫星距地面约 $36000\\text{ km}$，经卫星一跳往返 $72000\\text{ km}$' },
  { chapter: '第3章', item: '零比特填充规则', value: '逢 $5$ 个连续 $1$ 立即插 $1$ 个 $0$', note: '接收端逢 5 个连续 1 删除其后的 0；PPP 帧定界符 `0x7E`' },
  { chapter: '第3章', item: '10M 以太网争用期 $2\\tau$', value: '$51.2\\ \\mu\\text{s} = 512\\text{ bit} = 64\\text{ B}$', note: '最短有效 MAC 帧长为 **64 B**（线路实际传输加 8 B = **576 bit**）' },
  { chapter: '第3章', item: '强化碰撞人为干扰信号', value: '$32\\text{ bit}$ 或 **$48\\text{ bit}$**', note: 'T3-09 时空题一律按 $+48\\text{ bit}$ 计算' },
  { chapter: '第3章', item: '以太网帧间最小间隔', value: '$9.6\\ \\mu\\text{s} = 96\\text{ bit}$', note: '100BASE-T 缩为 $1/10$：争用期 $5.12\\ \\mu\\text{s}$，帧间隙 $0.96\\ \\mu\\text{s}$' },
  { chapter: '第3章', item: '二进制指数退避上限', value: '截断 $k\\le 10$，最多重传 **$16$ 次**', note: '重传达 16 次仍失败则丢弃帧并向上报错' },
  { chapter: '第3章', item: '5-4-3 规则', value: '最多 $5$ 网段、$4$ 中继器、$3$ 网段连主机', note: '保证 10M 共享总线碰撞域往返时延 $\\le 51.2\\ \\mu\\text{s}$' },
  { chapter: '第3章', item: '以太网 MAC 帧字节数', value: '首部 $14\\text{ B}$ + 数据 $46\\sim 1500\\text{ B}$ + FCS $4\\text{ B}$', note: '有效帧总长 **$64\\sim 1518\\text{ B}$**（目的MAC 6 + 源MAC 6 + 类型 2）' },
  { chapter: '第3章', item: '半双工 1GbE 争用期', value: '扩为 **$512\\text{ B}$**，分组突发 **$1500\\text{ B}$**', note: '保 100 m 与 64 B 最短帧；10GbE 仅全双工、弃用 CSMA/CD' },
  { chapter: '第4章', item: 'IPv4 固定首部与最大首部', value: '固定 **$20\\text{ B}$**，最大 **$60\\text{ B}$**', note: 'IHL 单位 **4 B**（填 5→20 B）；总长度单位 **1 B**；片偏移单位 **8 B**' },
  { chapter: '第4章', item: '以太网 MTU 与单片最大 IP 载荷', value: 'MTU $= 1500\\text{ B}$，载荷 $1480\\text{ B}$', note: '通用公式：$D_{\\max}=\\lfloor(\\text{MTU}-20)/8\\rfloor\\times 8$' },
  { chapter: '第4章', item: 'IPv4 分类首字节范围', value: 'A:$1\\sim126$ / B:$128\\sim191$ / C:$192\\sim223$', note: '$127.x$ 环回；D:$224\\sim239$ 多播；E:$240\\sim255$ 保留' },
  { chapter: '第4章', item: '常用 CIDR 掩码最后字节', value: '`/25=.128` `/26=.192` `/27=.224` `/28=.240`', note: '`/29=.248` `/30=.252` `/31=.254` `/32=.255`；块大小 $=256-$该字节' },
  { chapter: '第4章', item: 'RIP 不可达跳数与周期', value: '最大 $15$ 跳，**$16$ 不可达**；每 **$30\\text{ s}$** 交换', note: '封装在 **UDP 端口 520**，仅与相邻路由器交换整个路由表' },
  { chapter: '第4章', item: 'OSPF 与 BGP 封装', value: 'OSPF 直接 IP（协议号 **89**）；BGP 用 **TCP 179**', note: 'ICMP 直接 IP（协议号 **1**）；ARP 直接封装在以太网帧内' },
  { chapter: '第4章', item: 'IPv6 长度与基本首部', value: '地址 **$128\\text{ bit}$**，固定首部 **$40\\text{ B}$**', note: '无首部检验和、路由器不分片、取消广播、零压缩 `::` 最多用一次' },
  { chapter: '第5章', item: 'UDP 首部长度与伪首部', value: '固定 **$8\\text{ B}$**（4 字段各 2 B）；伪首部 $12\\text{ B}$', note: '协议号 UDP $= 17$，TCP $= 6$；伪首部仅算检验和不传输' },
  { chapter: '第5章', item: 'TCP 首部长度与默认 MSS', value: '固定 **$20\\text{ B}$**（最大 60 B）；MSS $= 1460\\text{ B}$', note: '数据偏移单位 **4 B**；$1500 - 20(\\text{IP}) - 20(\\text{TCP}) = 1460\\text{ B}$' },
  { chapter: '第5章', item: 'ARQ 窗口上限（$n$ 位序号）', value: 'GBN: $2^n-1$；SR: $W_T=W_R\\le 2^{n-1}$', note: '停止等待 $W_T=W_R=1$；GBN 接收窗口恒为 $1$' },
  { chapter: '第5章', item: 'TCP RTO 迭代标准系数', value: '$\\alpha = 1/8 = 0.125$，$\\beta = 1/4 = 0.25$', note: '首次 $\\text{RTT}_S=\\text{RTT}_1$，$\\text{RTT}_D=\\text{RTT}_1/2$；$\\text{RTO}=\\text{RTT}_S+4\\text{RTT}_D$' },
  { chapter: '第5章', item: 'TCP 消耗序号的控制位', value: '`SYN=1` 耗 $1$，`FIN=1` 耗 $1$', note: '纯 `ACK` 不带数据时**不消耗序号**' },
  { chapter: '第5章', item: 'TCP 拥塞控制触发门限', value: '快重传：**3 个冗余 ACK**；超时 `cwnd = 1`', note: '快恢复 `ssthresh = cwnd/2, cwnd = ssthresh`；超时 `cwnd = 1`' },
  { chapter: '第5章', item: '四次挥手 TIME-WAIT 时长', value: '**$2\\text{MSL}$**（最长报文段寿命的 2 倍）', note: '防末个 ACK 丢失重传 FIN + 清空旧连接残留报文段' },
  { chapter: '第5章', item: '实际发送窗口铁律', value: '$\\text{swnd} = \\min(\\text{rwnd},\\ \\text{cwnd})$', note: '流量控制靠 `rwnd`（端到端），拥塞控制靠 `cwnd`（全网）' },
];

/** 全书 18 条核心考场公式一页速览 */
export const CRAM_FORMULA_SHEET: readonly CramFormulaRow[] = [
  { chapter: '第1章', name: '发送时延与传播时延', formula: '$t_{\\text{发}} = \\dfrac{L}{C},\\quad t_{\\text{传}} = \\dfrac{d}{v}$', usage: '开始收到仅算 $t_{\\text{传}}$；全部收到算 $t_{\\text{发}}+t_{\\text{传}}$' },
  { chapter: '第1章', name: '时延带宽积与利用率', formula: '$\\text{积} = t_{\\text{传}}\\times C,\\quad D = \\dfrac{D_0}{1 - U}$', usage: '链路管道中可容纳的比特数；$U\\to 1$ 时延暴涨' },
  { chapter: '第1章', name: '电路 vs 分组交换总时延', formula: '$t_{\\text{电}} = s + \\dfrac{x}{b} + kd,\\quad t_{\\text{分}} = \\dfrac{x}{b} + (k-1)\\dfrac{p}{b} + kd$', usage: '分组更快 $\\iff (k-1)\\dfrac{p}{b} < s$（T1-01）' },
  { chapter: '第1章', name: '含首部最优分组净荷', formula: '$p_{\\text{opt}} = \\sqrt{\\dfrac{x\\,h}{k - 1}}$', usage: '总时延含 $(x/p)h/b$ 项求导极小值二级结论' },
  { chapter: '第2章', name: '奈奎斯特定理（无噪声）', formula: '$C_{\\max} = 2W\\log_2 V\\ (\\text{bit/s})$', usage: '理想低通信道最高码元率 $2W\\text{ Baud}$，$V$ 进制' },
  { chapter: '第2章', name: '香农公式（有噪声）', formula: '$C_{\\max} = W\\log_2\\!\\left(1 + \\dfrac{S}{N}\\right)\\ (\\text{bit/s})$', usage: '高斯白噪声信道极限无差错速率' },
  { chapter: '第2章', name: '分贝与信噪比换算', formula: '$\\text{dB} = 10\\lg\\!\\left(\\dfrac{S}{N}\\right) \\iff \\dfrac{S}{N} = 10^{\\text{dB}/10}$', usage: '先化比值再代入香农公式（$30\\text{ dB}\\Rightarrow 1000$）' },
  { chapter: '第3章', name: 'CSMA/CD 最短有效帧长', formula: '$L_{\\min} = 2\\tau\\cdot R = \\dfrac{2d}{v}\\cdot R$', usage: '争用期内发不完就能检测到最晚碰撞' },
  { chapter: '第3章', name: '以太网极限信道利用率', formula: '$a = \\dfrac{\\tau}{T_0},\\quad S_{\\max} = \\dfrac{T_0}{T_0 + \\tau} = \\dfrac{1}{1 + a}$', usage: '必须 $a\\ll 1$ 利用率才接近 100%' },
  { chapter: '第3章', name: '指数退避推迟时间', formula: '$k = \\min(\\text{重传次数}, 10),\\quad t_{\\text{退}} = r\\cdot 2\\tau$', usage: '$r\\in\\{0,1,\\dots,2^k-1\\}$，16 次失败丢弃' },
  { chapter: '第4章', name: 'CIDR 地址数与可用主机数', formula: '$N_{\\text{总}} = 2^{32-p},\\quad N_{\\text{可用}} = 2^{32-p} - 2$', usage: '扣除主机号全 0（网络号）与全 1（广播地址）' },
  { chapter: '第4章', name: '子网块大小速算', formula: '$\\text{Block} = 256 - \\text{掩码变化字节}$', usage: '如 `.224` $\\Rightarrow 256-224=32$，网段按 32 步进' },
  { chapter: '第4章', name: 'IP 分片单片最大数据载荷', formula: '$D_{\\max} = \\left\\lfloor\\dfrac{\\text{MTU}-20}{8}\\right\\rfloor \\times 8$', usage: '片偏移 $= \\text{首字节序号}/8$，非末片必为 8 字节倍数' },
  { chapter: '第5章', name: 'ARQ 连续发送信道利用率', formula: '$U = \\min\\!\\left(1,\\ \\dfrac{W\\cdot T_D}{T_D + \\text{RTT} + T_A}\\right)$', usage: '停止等待取 $W=1$；忽略确认发送时延则 $T_A=0$' },
  { chapter: '第5章', name: 'TCP 累积确认号', formula: '$\\text{ack} = \\text{seq} + L_{\\text{数据}}$', usage: '期待对方下一字节编号；`SYN/FIN` 各占 1 序号' },
  { chapter: '第5章', name: 'TCP 加权平均 $\\text{RTT}_S$', formula: '$\\text{RTT}_{S,\\text{新}} = (1-\\alpha)\\text{RTT}_{S,\\text{旧}} + \\alpha\\cdot\\text{RTT}_{\\text{新}}$', usage: 'RFC 6298 取 $\\alpha = 1/8 = 0.125$' },
  { chapter: '第5章', name: 'TCP 偏差与超时时间 RTO', formula: '$\\text{RTT}_{D,\\text{新}} = (1-\\beta)\\text{RTT}_{D,\\text{旧}} + \\beta|\\text{RTT}_{S,\\text{新}}-\\text{RTT}_{\\text{新}}|$', usage: '$\\beta = 1/4 = 0.25$；$\\text{RTO} = \\text{RTT}_S + 4\\,\\text{RTT}_D$' },
  { chapter: '第5章', name: 'TCP 实际发送窗口', formula: '$\\text{swnd} = \\min(\\text{rwnd},\\ \\text{cwnd})$', usage: '可用窗口 $= \\text{swnd} - (\\text{已发未确认字节数})$' },
];

/** 36 张高回报考前速背核心卡片（严格限定第 1–5 章考纲，不含第 6 章、4.7/4.9、CDMA） */
export const CRAM_ITEMS: readonly CramItem[] = [
  // ===================== 第 1 章 概述 =====================
  {
    id: 'cram-ch1-delay-formula',
    chapterId: 'ch1',
    category: 'formula',
    roi: 3,
    title: '五类时延、RTT、时延带宽积与排队利用率',
    trigger: '题目求“发送时延 / 传播时延 / 总时延 / 往返时间 / 链路可容纳比特数 / 信道利用率”',
    contentMarkdown: `$$t_{\\text{发送}} = \\frac{\\text{数据帧长度 } L\\ (\\text{bit})}{\\text{发送速率 } C\\ (\\text{bit/s})}, \\qquad t_{\\text{传播}} = \\frac{\\text{信道长度 } d\\ (\\text{m})}{\\text{信号传播速率 } v\\ (\\text{m/s})}$$

$$\\text{总时延} = t_{\\text{发送}} + t_{\\text{传播}} + t_{\\text{处理}} + t_{\\text{排队}}, \\qquad \\text{RTT} = 2\\,t_{\\text{传播}}$$

$$\\text{时延带宽积} = t_{\\text{传播}} \\times \\text{带宽 } C\\ (\\text{bit}), \\qquad D = \\frac{D_0}{1 - U}$$

- **关键区分**：提高链路带宽（$C$）**只能减小发送时延**，**不能减小传播时延**（传播时延只由距离 $d$ 和介质波速 $v$ 决定）！
- **常见波速**：铜线 $2.3\\times 10^8\\text{ m/s}$、光纤 $2.0\\times 10^8\\text{ m/s}$、无线自由空间 $3.0\\times 10^8\\text{ m/s}$。`,
    mnemonic: '发送看带宽（L/C），传播看距离（d/v）；加带宽只缩发送不缩传播，利用率超 50% 时延起飞！',
    pitfall: '切勿把 $L$ 的字节数（B）直接除以 bit/s 速率——必须先 $\\times 8$ 化成比特！',
    keywords: ['发送时延', '传播时延', 'RTT', '时延带宽积', '信道利用率', '带宽', '波速'],
    corpusId: 'Ch1-3-P336',
    topicPaperId: -31,
    topicLabel: '带宽时延专题',
    problemId: 'exam-a-calc1',
    problemLabel: 'A卷计算1',
  },
  {
    id: 'cram-ch1-unit-conv',
    chapterId: 'ch1',
    category: 'conversion',
    roi: 3,
    title: '传输速率 vs 存储容量单位换算铁律（B/b 8 倍防坑）',
    trigger: '题目混排 `GBps / Gbps / Mbps / Kbps` 或给文件大小 `MB / GB` 求发送时间',
    contentMarkdown: `| 对比维度 | 传输速率（通信领域） | 文件/存储容量（计算机领域） |
| :--- | :--- | :--- |
| **进率进制** | **十进制 $10^3$**（$1\\text{ k}=10^3,\\ 1\\text{ M}=10^6,\\ 1\\text{ G}=10^9$） | **二进制 $2^{10}=1024$**（$1\\text{ KB}=2^{10}\\text{ B},\\ 1\\text{ MB}=2^{20}\\text{ B}$） |
| **大小写差异** | 大写 **B = Byte（字节）**，小写 **b = bit（比特）** | **$1\\text{ Byte} = 8\\text{ bit}$** |

- **必背秒算链**：
$$1\\text{ GBps} = 8\\text{ Gbps} = 8\\times 10^3\\text{ Mbps} = 8\\times 10^6\\text{ Kbps} = 8\\times 10^9\\text{ bps}$$
- **跨级步数口诀**：\`G → M\` 乘 $10^3$，\`G → K\` 乘 **$10^6$**，\`G → 基本单位\` 乘 $10^9$；遇到大写 \`B\` 先乘 **8**！`,
    mnemonic: '先看大小写（大写 B 必乘 8），再数跨几级（通信速率三级十进制：G→M 乘千、G→K 乘百万）！',
    pitfall: '真题经典坑：`1 GBps` 选成 `1×10^3 Mbps`（忘乘 8）或 `8×10^9 Kbps`（G 到 K 错按 $10^9$ 算）！',
    keywords: ['GBps', 'Kbps', 'Mbps', 'Gbps', '字节', '比特', '单位换算', '1024'],
    corpusId: 'Ch1-3-P336',
    topicPaperId: -31,
    topicLabel: '带宽时延专题',
    problemId: 'ppt-mcq-01',
    problemLabel: 'PPT单选1',
  },
  {
    id: 'cram-ch1-switch-corollary',
    chapterId: 'ch1',
    category: 'corollary',
    roi: 3,
    title: '二级结论：电路交换 vs 分组交换总时延 & 最优分组长度',
    trigger: '题目给报文长 $x$、分组净荷 $p$、首部 $h$、链路跳数 $k$、速率 $b$、建链时间 $s$ 比较谁更快或求最优 $p$',
    contentMarkdown: `设报文长度 $x$、分组净荷 $p$、每段链路速率 $b$、每段传播时延 $d$、共经过 $k$ 段链路（$k-1$ 个交换节点）、电路建立时间 $s$：

1. **电路交换总时延**：
$$t_{\\text{电路}} = s + \\frac{x}{b} + k\\,d$$

2. **分组交换（忽略首部 $h=0$）总时延**（流水线并行转发）：
$$t_{\\text{分组}} = \\frac{x}{b} + (k - 1)\\frac{p}{b} + k\\,d$$
- **分组交换更快的充要条件**（T1-01 必背二级结论）：
$$(k - 1)\\frac{p}{b} < s$$

3. **含分组首部 $h$ 时的总时延与最优分组净荷 $p_{\\text{opt}}$**（微积分求极值二级结论）：
$$t_{\\text{总}}(p) = \\frac{x}{p}\\cdot\\frac{p+h}{b} + (k-1)\\frac{p+h}{b} + kd \\implies p_{\\text{opt}} = \\sqrt{\\frac{x\\,h}{k - 1}}$$

4. **报文交换总时延**（整个报文不分段，每跳存转一次）：$t_{\\text{报文}} = k\\dfrac{x}{b} + k\\,d$（相当于 $p=x$）。`,
    mnemonic: '电路「建链 s + 整发 x/b + kd」，分组「整发 x/b + (k-1) 个小包 p/b + kd」；含首部最优分组直接背 √(xh/(k-1))！',
    pitfall: '注意 $k$ 是**链路数（跳数）**而非交换机台数！若有 $m$ 台交换机/路由器，则链路数 $k = m + 1$，存储转发次数 $= m = k - 1$！',
    keywords: ['电路交换', '分组交换', '报文交换', '最优分组', 'T1-01', 'T1-11', '流水线'],
    corpusId: 'Ch1-3-P149',
    topicPaperId: -31,
    topicLabel: '带宽时延专题',
    problemId: 'tb-calc-t101',
    problemLabel: 'T1-01 精讲',
  },
  {
    id: 'cram-ch1-bottleneck-corollary',
    chapterId: 'ch1',
    category: 'corollary',
    roi: 2,
    title: '二级结论：串行瓶颈吞吐量与「发送 = 传播」反求带宽',
    trigger: '题目给多段不同速率串联链路（如 $R_1, R_2, R_3$）求吞吐量，或问“速率达到多少时发送时延等于传播时延”',
    contentMarkdown: `1. **串行链路木桶效应**（T1-13）：$N$ 段速率分别为 $R_1, R_2, \\dots, R_N$ 的链路串联传送大文件时，无其他干扰下的最大端到端吞吐量等于**最慢那段瓶颈链路**：
$$\\text{Throughput}_{\\max} = \\min(R_1, R_2, \\dots, R_N), \\qquad T_{\\text{传送}} \\approx \\frac{\\text{文件大小}}{\\min(R_i)}$$
2. **发送时延等于传播时延反求临界带宽**（T1-07）：
$$\\frac{L}{C} = \\frac{d}{v} \\implies C = \\frac{L\\cdot v}{d}$$
- 若 $C$ 很大且 $L$ 很小 $\\Rightarrow t_{\\text{传播}} \\gg t_{\\text{发送}}$（高速短包看传播）；若 $C$ 很小且 $L$ 很大 $\\Rightarrow t_{\\text{发送}} \\gg t_{\\text{传播}}$（低速大包看发送）。`,
    mnemonic: '多段串行看最慢（min Ri）；发送等于传播反求带宽直接代 C = L·v / d！',
    keywords: ['吞吐量', '瓶颈链路', '木桶效应', 'T1-07', 'T1-13', 'T1-03'],
    corpusId: 'Ch1-3-P336',
    topicPaperId: -31,
    topicLabel: '带宽时延专题',
    problemId: 'tb-calc-t113',
    problemLabel: 'T1-13 精讲',
  },
  {
    id: 'cram-ch1-layers-fact',
    chapterId: 'ch1',
    category: 'fact',
    roi: 3,
    title: '五层体系结构 PDU 封装链、协议三要素与设备分层',
    trigger: '选择/简答考“封装顺序、各层数据单元 PDU、协议三要素、服务与协议区别、各层中间设备”',
    contentMarkdown: `| 层次 | PDU 名称 | 典型协议 | 中间设备 | 核心职责 |
| :--- | :--- | :--- | :--- | :--- |
| **5 应用层** | 报文 / 数据 | HTTP、DNS、SMTP、FTP | 网关 | 应用进程间通信 |
| **4 运输层** | TCP **报文段** / UDP **用户数据报** | TCP、UDP | — | 进程到进程（端到端复用分用） |
| **3 网络层** | **分组 / IP 数据报**（包） | IP、ARP、ICMP、RIP、OSPF、BGP | **路由器** / 三层交换机 | 路由选择与分组转发 |
| **2 数据链路层** | **帧（Frame）** | PPP、CSMA/CD、以太网 | **交换机** / 网桥 | 相邻节点间成帧、透明传输、差错检测 |
| **1 物理层** | **比特流（Bit）** | 曼彻斯特编码、双绞线/光纤 | **集线器** / 转发器 | 透明传输比特流 |

- **封装（发送方，自顶向下）**：\`数据 → 数据段 → 数据包 → 数据帧 → 比特\`（只有链路层同时加首部和尾部！）。
- **协议三要素**：**语法**（格式结构）、**语义**（控制信息含义与动作）、**同步**（事件先后顺序与速度匹配）。
- **协议 vs 服务**：**协议是水平的**（控制对等实体通信，对上层透明），**服务是垂直的**（下层通过 **SAP 服务访问点**向上层提供）。`,
    mnemonic: '发封装「数→段→包→帧→特」，收解封装倒着来；协议水平三要素（语法语义同步），服务垂直靠 SAP！',
    pitfall: '审题看清问的是**服务器发送（封装，自上而下）**还是**客户机接收（解封装，自下而上）**！',
    keywords: ['五层体系', 'PDU', '封装', '解封装', '协议三要素', 'SAP', '设备分层'],
    corpusId: 'Ch1-3-P466',
    problemId: 'exam-a-sa1',
    problemLabel: 'A卷简答1',
  },
  {
    id: 'cram-ch1-delay-template',
    chapterId: 'ch1',
    category: 'template',
    roi: 3,
    title: '广工时延计算大题「双口径」满分书写模板',
    trigger: '计算题问“从开始发送到收到为止需要多长时间”（A 卷计算 1 高频原型）',
    contentMarkdown: `**考场标准 4 步满分写法**：
1. **统一单位**：先写明 $L = \\text{字节数} \\times 8\\ (\\text{bit})$，$C$ 统一为 $\\text{bit/s}$，$d$ 统一为 $\\text{m}$。
2. **分别算两时延**：
   - 发送时延 $t_{\\text{发}} = L / C$
   - 传播时延 $t_{\\text{传}} = d / v$（标明所用介质波速 $v$）
3. **审题双口径防扣分**：
   - 若问“**开始发送到开始收到**（第 1 比特到达）”：$t = t_{\\text{传}}$；
   - 若问“**开始发送到全部收到**（最后 1 比特到达）”：$t = t_{\\text{发}} + t_{\\text{传}}$。
4. **若涉及多跳存储转发**：每多经过 1 台路由器/交换机（存储转发），总时间再加 1 次发送时延 $+t_{\\text{发}}$（若有不同速率链路则按各段分别计算）。`,
    mnemonic: '先×8统一单位，分步列出 t发 与 t传；看清「开始收到只算传，全部收到发加传」！',
    keywords: ['A卷计算1', '开始收到', '全部收到', '时延模板', '双口径'],
    corpusId: 'Ch1-3-P336',
    topicPaperId: -31,
    topicLabel: '带宽时延专题',
    problemId: 'exam-a-calc1',
    problemLabel: 'A卷计算1',
  },

  // ===================== 第 2 章 物理层 =====================
  {
    id: 'cram-ch2-nyquist-shannon',
    chapterId: 'ch2',
    category: 'formula',
    roi: 3,
    title: '奈奎斯特定理（无噪声）与香农公式（有噪声）双核公式',
    trigger: '题目出现“带宽 $W$（Hz）、无噪声/码元状态数 $V$、信噪比 $S/N$ 或 dB、最高信息传输速率”',
    contentMarkdown: `1. **奈奎斯特定理（理想低通无噪声信道）**：
$$\\text{最高码元传输速率} = 2W\\ (\\text{Baud}), \\qquad C_{\\max} = 2W\\log_2 V\\ (\\text{bit/s})$$
   - $W$ 为信道带宽（$\\text{Hz}$），$V$ 为每个码元离散电平/状态个数（每个码元携带 $\\log_2 V$ 比特）。
   - 若为**理想带通信道**：最高码元速率为 $W\\text{ Baud}$。

2. **香农公式（高斯白噪声受限信道）**：
$$C_{\\max} = W\\log_2\\!\\left(1 + \\frac{S}{N}\\right)\\ (\\text{bit/s})$$
   - 只要实际信息速率 $R < C_{\\max}$，理论上总存在编码方法实现**无差错传输**。
   - **限制传输速率的两大因素**（简答必背）：① 信道频带宽度 $W$（码间串扰）；② 信噪比 $S/N$（噪声干扰）。`,
    mnemonic: '无噪奈氏「2W log₂ V」，有噪香农「W log₂(1 + S/N)」；带宽只限码元率，信噪比卡死比特率！',
    pitfall: '奈氏公式括号外有系数 **2**，香农公式括号外**没有 2** 且括号内必须 **+ 1**！',
    keywords: ['奈奎斯特', '香农公式', '波特率', '码元', '带宽', '信噪比'],
    corpusId: 'Ch1-3-P762',
    topicPaperId: -32,
    topicLabel: '奈氏香农专题',
    problemId: 'tb-calc-shannon',
    problemLabel: '香农反求精讲',
  },
  {
    id: 'cram-ch2-db-pow2',
    chapterId: 'ch2',
    category: 'conversion',
    roi: 3,
    title: '分贝 dB ↔ 信噪比 S/N 与 $2^n / \\log_2$ 秒算速查表',
    trigger: '香农公式给 `30 dB / 20 dB / 10 dB` 或子网/ARQ/奈氏需要心算 $2^n$ 与 $\\log_2$',
    contentMarkdown: `**一、分贝 $\\text{dB} = 10\\lg(S/N)$ 必背速算表**：

| 分贝（dB） | $S/N$ 比值 | $1 + S/N$ | $\\log_2(1+S/N)$ 考场近似 |
| :--- | :--- | :--- | :--- |
| $0\\text{ dB}$ | $1$ | $2$ | **$1$** |
| $3\\text{ dB}$ | $\\approx 2$ | $3$ | $\\approx 1.585$ |
| $10\\text{ dB}$ | **$10$** | $11$ | $\\approx 3.459$ |
| $20\\text{ dB}$ | **$100$** | $101$ | $\\approx 6.658$ |
| **$30\\text{ dB}$** | **$1000$** | **$1001$** | **$\\approx 9.967 \\approx 10$**（考场头号高频！） |
| $40\\text{ dB}$ | $10000$ | $10001$ | $\\approx 13.288$ |

**二、$2^n$ 必背表（子网划分 / 奈氏 / ARQ 秒用）**：
- $2^1=2,\\ 2^2=4,\\ 2^3=8,\\ 2^4=16,\\ 2^5=32,\\ 2^6=64,\\ 2^7=128,\\ 2^8=256$
- $2^9=512,\\ 2^{10}=1024,\\ 2^{11}=2048,\\ 2^{12}=4096,\\ 2^{16}=65536$
- 换底公式：$\\log_2 x = \\dfrac{\\lg x}{\\lg 2} \\approx \\dfrac{\\lg x}{0.3010}$。`,
    mnemonic: '每加 10 dB 信噪比乘 10，30 dB 就是 1000 倍、log₂(1001) 几乎正好等于 10！',
    pitfall: '千万不要把 `30 dB` 直接代入 $\\log_2(1+30)$！必须先转比值 $S/N = 10^{30/10} = 1000$！',
    keywords: ['dB', '分贝', '信噪比', '30 dB', '1000', '2的n次方', 'log2'],
    corpusId: 'Ch1-3-P762',
    topicPaperId: -32,
    topicLabel: '奈氏香农专题',
    problemId: 'tb-calc-t202',
    problemLabel: 'T2-02 精讲',
  },
  {
    id: 'cram-ch2-media-const',
    chapterId: 'ch2',
    category: 'conversion',
    roi: 2,
    title: '传输媒体硬核参数与校园网介质选型铁律',
    trigger: '校园网拓扑图（A 卷压轴综合题）要求在“百兆双绞线 / 千兆双绞线 / 千兆光纤”中选型',
    contentMarkdown: `| 介质 / 以太网标准 | 最大网段距离 | 特点与考场选型铁律 |
| :--- | :--- | :--- |
| **百兆双绞线（100BASE-TX）** | **$100\\text{ m}$** | 机房/楼内 $<100\\text{ m}$ 且**单台网管/低流量终端**（最省成本） |
| **千兆双绞线（1000BASE-T）** | **$100\\text{ m}$** | 机房/楼内 $<100\\text{ m}$ 且**服务器群高并发大流量** |
| **千兆多模光纤（1000BASE-SX）** | **$550\\text{ m}$** | **跨楼 $>100\\text{ m}$（如 300 m）或室外主干防雷抗电磁干扰** |
| **千兆单模光纤（1000BASE-LX）** | **$5000\\text{ m}$** | 远距离主干（损耗极小、无色散） |
| **地球同步卫星链路** | 轨高 $36000\\text{ km}$ | 通信覆盖广但传播时延极大（单程 $\\approx 0.12\\text{ s}$，往返 $\\approx 0.24\\sim0.27\\text{ s}$） |`,
    mnemonic: '双绞铜缆死线 100 米！跨楼超百米必选光纤，楼内服务器选千兆铜缆、单台网管选百兆铜缆！',
    keywords: ['双绞线', '100m', '光纤', '550m', '5000m', '介质选型', '卫星时延'],
    corpusId: 'Ch1-3-P814',
    problemId: 'exam-a-comp1',
    problemLabel: 'A卷综合拓扑',
  },
  {
    id: 'cram-ch2-nyquist-shannon-corollary',
    chapterId: 'ch2',
    category: 'corollary',
    roi: 3,
    title: '二级结论：香农 + 奈氏联立反推最少电平数 $V$ 与最小信噪比',
    trigger: '题目同时给带宽 $W$ 与信噪比问“至少需要多少种信号状态 $V$”，或给目标速率 $C$ 反求 $S/N$',
    contentMarkdown: `1. **由带宽 $W$ 与目标速率 $C$ 反求最小信噪比（香农反求）**：
$$\\frac{S}{N} = 2^{C/W} - 1, \\qquad \\text{dB} = 10\\lg\\!\\left(2^{C/W} - 1\\right)$$
2. **由有噪信道达到香农极限反求最少码元状态数 $V$（双公式联立）**：
$$2W\\log_2 V \\ge W\\log_2\\!\\left(1 + \\frac{S}{N}\\right) \\implies V \\ge \\sqrt{1 + \\frac{S}{N}}$$
   - 取满足不等式的最小**整数（常取 2 的幂次）**即可！
3. **提速极限判断二级结论**：若题干说“保持带宽 $W$ 不变，想让速率再提高 $\\Delta C$”，每提高 $W$ bit/s，$(1+S/N)$ 需翻倍（即约增 $3\\text{ dB}$）；若 $S/N$ 再增大一倍，$C$ 仅增加约 $W\\text{ bit/s}$，**绝不会翻倍**！`,
    mnemonic: '反求信噪比用 2^(C/W)-1；双公式联立求电平数直接背 V ≥ √(1 + S/N)；信噪比翻倍速率只加 W 绝不翻倍！',
    keywords: ['反求信噪比', '双公式联立', '最少电平数', 'T2-01', 'T2-02', '香农反求'],
    corpusId: 'Ch1-3-P762',
    topicPaperId: -32,
    topicLabel: '奈氏香农专题',
    problemId: 'tb-calc-shannon',
    problemLabel: '香农反求精讲',
  },
  {
    id: 'cram-ch2-coding-mux-fact',
    chapterId: 'ch2',
    category: 'fact',
    roi: 3,
    title: '物理层四大特性、曼彻斯特编码（固定口径）与信道复用对比',
    trigger: '简答/选择考“物理层特性、曼彻斯特波形画法与解码、同步 TDM vs 统计时分复用 STDM”',
    contentMarkdown: `- **物理层四大特性**：**机械特性**（接口形状尺寸引脚）、**电气特性**（电压范围）、**功能特性**（某电平代表何意义）、**过程特性**（事件出现顺序）。
- **曼彻斯特编码（本课程固定统一口径！）**：
  - 每个比特周期正中必有一次跳变：**低电平 → 高电平表示 \`1\`，高电平 → 低电平表示 \`0\`**。
  - **优点**：自带时钟同步信号；**缺点**：码元速率（波特率）$= 2\\times$ 比特率，所需频带宽度加倍。
  - **差分曼彻斯特**：位中间跳变仅作时钟同步；**位边界有跳变表示 \`0\`，无跳变表示 \`1\`**。
- **信道复用对比（注意：本课程不考码分复用 CDMA）**：
  - **FDM（频分复用）**：按不同**子频带**区分用户，所有用户同时占用不同频带。
  - **同步 TDM（普通时分复用）**：每帧中各用户占**固定序号时隙**，靠时间位置直接识别身份，**不需要额外地址/信息头**（空闲时浪费时隙）。
  - **统计时分复用 STDM（异步 TDM）**：按需动态分配时隙，位置不固定，**必须加地址/控制信息头**标志身份，大幅提高线路利用率！
  - **WDM（波分复用）**：即光的频分复用；**OFDM（正交频分复用）**：子载波正交重叠，频谱利用率高（Wi-Fi / 4G / 5G）。`,
    mnemonic: '特性「机电功过」；曼码死记「低到高是 1，高到低是 0」；同步 TDM 固定时隙无地址头，统计 STDM 动态抢座必带地址头！',
    pitfall: '画曼彻斯特波形先竖线切出每个比特的**中点**，再只看中点跳变方向（边界跳变只为衔接下一位，不算编码值）！',
    keywords: ['四大特性', '曼彻斯特', '低到高1', 'FDM', 'TDM', 'STDM', 'WDM', 'OFDM'],
    corpusId: 'Ch1-3-P921',
    topicPaperId: -32,
    topicLabel: '奈氏香农/曼码专题',
    problemId: 'exam-a-sa2',
    problemLabel: 'A卷简答2',
  },

  // ===================== 第 3 章 数据链路层 =====================
  {
    id: 'cram-ch3-csmacd-formula',
    chapterId: 'ch3',
    category: 'formula',
    roi: 3,
    title: 'CSMA/CD 争用期、最短有效帧长与极限信道利用率公式',
    trigger: '题目求“最短帧长 $L_{\\min}$、最大电缆长度 $d_{\\max}$、退避时间、极限信道利用率 $S_{\\max}$”',
    contentMarkdown: `1. **争用期（碰撞窗口）与最短有效帧长公式**：
$$\\text{争用期} = 2\\tau = \\frac{2d}{v}, \\qquad L_{\\min} = 2\\tau\\cdot R = \\frac{2d}{v}\\cdot R$$
   - 对传统 $10\\text{ Mbit/s}$ 以太网：$2\\tau = 51.2\\ \\mu\\text{s} \\implies L_{\\min} = 512\\text{ bit} = 64\\text{ B}$。
   - **反求最大网段距离**：$d_{\\max} = \\dfrac{L_{\\min}\\cdot v}{2R}$。
   - 凡长度 **$< 64\\text{ B}$** 的帧均因碰撞异常中止，接收端一律丢弃！

2. **截断二进制指数退避算法**：
$$k = \\min(\\text{重传次数},\\ 10), \\quad r \\in \\{0, 1, \\dots, 2^k - 1\\}, \\quad t_{\\text{退避}} = r \\times 2\\tau$$
   - 连续重传达 **16 次**仍不成功则丢弃该帧并向上层报错。

3. **以太网极限信道利用率 $S_{\\max}$**：
$$a = \\frac{\\tau}{T_0}, \\qquad S_{\\max} = \\frac{T_0}{T_0 + \\tau} = \\frac{1}{1 + a}$$
   - 要使 $S_{\\max} \\to 100\\%$，必须让 **$a \\ll 1$**（电缆不能太长 $\\tau$ 小，且帧长不能太短 $T_0$ 大）。`,
    mnemonic: '最短帧长必背 Lmin = 2τ·R = 2dR/v；10M 网死记 51.2μs / 64B / 576bit；退避截断 10 次、16 次丢弃；极限利用率 1/(1+a)！',
    pitfall: '最短 MAC 帧是 **64 B = 512 bit**，但物理层在帧前还插 **8 B**（7 B 前同步码 + 1 B SFD），所以线路实际传输最短帧 $= \\mathbf{576\\text{ bit}}$！',
    keywords: ['CSMA/CD', '争用期', '最短帧长', '64字节', '576', '指数退避', 'Smax', 'a=τ/T0'],
    corpusId: 'Ch1-3-P1231',
    topicPaperId: -49,
    topicLabel: 'CSMA/CD 冲突检测专题',
    problemId: 'tb-calc-csmacd-all',
    problemLabel: 'CSMA/CD 全考点精讲',
  },
  {
    id: 'cram-ch3-hub-sw-corollary',
    chapterId: 'ch3',
    category: 'corollary',
    roi: 3,
    title: '二级结论：集线器 vs 交换机 vs 路由器（冲突域/广播域/总吞吐量）',
    trigger: '题目给含集线器/交换机/路由器的拓扑，问“有几个冲突域、几个广播域”或“最大总吞吐量”（T3-12/13/14/20/22）',
    contentMarkdown: `| 设备 | 工作层次 | 冲突域（碰撞域） | 广播域 | $N$ 口 $B$ 带宽总吞吐量（单口 $B$） |
| :--- | :--- | :--- | :--- | :--- |
| **集线器（Hub）** | 第 1 层 物理层 | **不隔离**（整台 1 个冲突域） | **不隔离**（1 个广播域） | 共享总线：总容量仍为 **$B$**（平均 $B/N$） |
| **二层交换机** | 第 2 层 链路层 | **每端口独立 1 个冲突域** | **不隔离**（未划 VLAN 仍 1 个广播域） | 并行转发：半双工 $\\dfrac{N}{2}B$ / 全双工最高 **$N\\cdot B$**（看流向并发对数！） |
| **VLAN** | 第 2 层逻辑划分 | 每端口独立 | **按 VLAN 隔离广播域** | 跨 VLAN 需三层交换机或路由器 |
| **路由器** | 第 3 层 网络层 | **每端口独立** | **每端口独立 1 个广播域** | 隔离广播风暴，按 IP 路由转发 |

- **T3-12 / T3-13 / T3-14 学院网总吞吐量秒算二级结论**（9 主机 + 2 服务器，链路全 $100\\text{ M}$）：
  - **全用交换机**（T3-12）：每台主机独占链路，但出口汇聚到 2 台服务器（每台服务器链路仅 100 M），若统计全网任意主机并发通信则按瓶颈链路累加；若问「向 2 台服务器最大汇聚吞吐」则受限于服务器端口总带宽 $2\\times 100\\text{ M}$（审清题干是否允许系内互发！）。
  - **三系换成集线器**（T3-13）：每个系内变共享冲突域，每系最大只出 $100\\text{ M}$。
  - **全部换成集线器**（T3-14）：全院合为 1 个大冲突域，总吞吐量直接塌陷为 **$100\\text{ M}$**！`,
    mnemonic: '物理层（集线器）全不隔，链路层（交换机）只隔冲突不隔广播，网络层（路由器）冲突广播全隔离！',
    pitfall: '算全双工/半双工总吞吐时务必数清**瓶颈链路**（例如 10 台机连交换机但全访同一台百兆服务器时，瓶颈是服务器那根 100 M 线！）。',
    keywords: ['集线器', '交换机', '路由器', '冲突域', '广播域', '总吞吐量', 'T3-12', 'T3-13', 'T3-14'],
    corpusId: 'Ch1-3-P1461',
    topicPaperId: -36,
    topicLabel: '集线器 vs 交换机专题',
    problemId: 'tb-calc-t312',
    problemLabel: 'T3-12 精讲',
  },
  {
    id: 'cram-ch3-highspeed-corollary',
    chapterId: 'ch3',
    category: 'corollary',
    roi: 2,
    title: '二级结论：百兆 / 千兆 / 万兆以太网对 CSMA/CD 的演进',
    trigger: '选择/简答考“100BASE-T、半双工吉比特以太网载波延伸与分组突发、10GbE 为什么不用 CSMA/CD”',
    contentMarkdown: `核心主线：速率 $R$ 提升 10/100/1000 倍时，为防止 $a = \\tau R / L_{\\min}$ 暴涨导致利用率崩盘：

| 以太网世代 | 工作模式 | 是否用 CSMA/CD | 关键演进策略与参数 |
| :--- | :--- | :--- | :--- |
| **10M 传统以太网** | 半双工 | 用 | 5-4-3 规则；最短帧 **64 B**；争用期 **$51.2\\ \\mu\\text{s}$**；帧间隙 **$9.6\\ \\mu\\text{s}$** |
| **100BASE-T（快速）** | 半/全双工 | 半双工用、全双工不用 | 保 64 B 最短帧、把铜缆最大长度缩至 **$100\\text{ m}$**；争用期 **$5.12\\ \\mu\\text{s}$**、帧间隙 **$0.96\\ \\mu\\text{s}$**（皆缩为 $1/10$） |
| **1GbE（吉比特）** | 半/全双工 | 半双工用、全双工不用 | 保 100 m + 保 64 B 最短帧，**争用期扩为 512 B**；引入**载波延伸**（短帧尾填至 512 B）+ **分组突发**（仅首帧填充，后续短帧连发至约 **1500 B**） |
| **10GbE（万兆及更快）** | **仅全双工** | **彻底废弃！** | 仍保留传统以太网帧格式与最小/最大帧长，不再受争用期距离限制，广泛用于城域/广域网 |`,
    mnemonic: '百兆缩距离（100m，时间全除 10），千兆半双工扩争用期（512B + 载波延伸 + 分组突发 1500B），万兆只跑全双工彻底甩掉 CSMA/CD！',
    keywords: ['100BASE-T', '1GbE', '10GbE', '载波延伸', '分组突发', '512字节'],
    corpusId: 'Ch1-3-P1662',
    topicPaperId: -49,
    topicLabel: 'CSMA/CD 冲突检测专题',
    problemId: 'tb-calc-csmacd-all',
    problemLabel: 'CSMA/CD 全考点精讲',
  },
  {
    id: 'cram-ch3-basics-ppp-mac-fact',
    chapterId: 'ch3',
    category: 'fact',
    roi: 3,
    title: '链路层三基本问题、PPP 协议要点与 MAC 帧格式',
    trigger: '简答/选择考“链路层三个基本问题、透明传输字节/零比特填充、PPP 特点与拨号 IP、MAC 帧长度范围”',
    contentMarkdown: `1. **数据链路层三个基本问题**（A 卷简答 3 原题）：
   - **封装成帧**：在 IP 数据报前后加首部和尾部，界定帧的起止（帧定界）。
   - **透明传输**：无论数据中出现何种比特组合都能原样通过不被误判为帧定界符：
     - 异步字节流：**字节填充**（出现 \`SOH/EOT/ESC\` 或 \`0x7E/0x7D\` 前插转义符）；
     - 同步比特流：**零比特填充**（发送端**逢 5 个连续 \`1\` 立刻插 1 个 \`0\`**，接收端逢 5 个连续 \`1\` 删掉其后的 \`0\`）。
   - **差错检测**：用 **CRC** 检出比特差错（保证**无差错接受**，但丢弃错帧不重传，**不是可靠传输**！）。

2. **PPP 协议必背 4 点**：
   - 仅支持**点对点全双工**链路，**不可靠**（无编号、无确认、无纠错、无流量控制）。
   - 帧定界符 \`0x7E\`，默认最大传送单元 **MTU = 1500 B**。
   - 三组成部分：封装成帧方法 + **LCP**（链路控制协议，建链与身份鉴别）+ **NCP**（网络控制协议，动态分配一个**独立、临时**的 IP 地址，下线即收回！）。

3. **以太网 MAC 帧（DIX Ethernet V2）**：
   - 组成：\`目的地址(6B) + 源地址(6B) + 类型(2B) + 数据(46~1500B) + FCS(4B)\`。
   - 合法 MAC 帧总长度：**$64\\sim 1518\\text{ B}$**（数据不足 46 B 必填充至 46 B；超过 1500 B 须由网络层 IP 分片）。`,
    mnemonic: '链路三问题「成帧、透明、检错」；零比特「逢五1插一0」；PPP 不可靠、NCP 分临时独立 IP；MAC 帧 6+6+2+数据(46~1500)+4 = 64~1518 B！',
    keywords: ['封装成帧', '透明传输', '零比特填充', 'PPP', 'NCP', 'MAC帧', '64-1518'],
    corpusId: 'Ch1-3-P1096',
    topicPaperId: -46,
    topicLabel: '各层协议首部专题',
    problemId: 'exam-a-sa3',
    problemLabel: 'A卷简答3',
  },
  {
    id: 'cram-ch3-crc-template',
    chapterId: 'ch3',
    category: 'template',
    roi: 3,
    title: 'CRC 循环冗余校验模 2 除法 4 步满分模板',
    trigger: '题目给待发数据 $M$ 和生成多项式 $P(x)$（如 $x^4+x+1$），求冗余码 FCS / 实际发送帧 / 接收端检验结果',
    contentMarkdown: `**考场标准 4 步拿满分（T3-01 / A 卷计算 2）**：
1. **写除数并数位数**：把 $P(x)$ 写成二进制除数（缺幂次的位置补 \`0\`！），记最高次幂为 **$n$**（除数共 $n+1$ 位）。
   - 例：$P(x) = x^4 + x + 1 \\Rightarrow$ 除数 \`10011\`（最高次 $n=4$，共 5 位）。
2. **被除数尾部补 $n$ 个 \`0\`**：在原数据 $M$ 后面补恰好 **$n$ 个 \`0\`**，得到 $M \\cdot 2^n$。
3. **模 2 除法（按位异或 XOR，不借位不进位！）**：
   - 每次只看当前最左边一位：**首位为 \`1\` 就商 \`1\` 并与除数按位异或；首位为 \`0\` 就商 \`0\` 并与全 \`0\` 异或**（即直接删掉前导 0 拉下一位）。
   - 算到拉完最后一位为止，留下的余数**强制凑齐恰好 $n$ 位**（前面不足 $n$ 位要补前导 \`0\`！），这就是 **FCS（帧检验序列）**。
4. **拼接与接收端验算**：
   - 实际发送比特串 $= M$ 拼接 $n$ 位余数 FCS；
   - 接收端把收到比特串同除以 $P(x)$：余数全 \`0\` $\\Rightarrow$ 判定无差错接受；余数非 \`0\` $\\Rightarrow$ 判定出错直接丢弃。`,
    mnemonic: '多项式最高次是 n 就补 n 个 0；模 2 除就是按位异或，首位是 1 商 1、是 0 商 0；余数凑够 n 位拼末尾！',
    pitfall: '头号易错：① 漏补多项式缺项的 `0`（如 $x^4+x+1$ 错写成 `111` 而不是 `10011`）；② 余数位数不够 $n$ 位忘记补前导 `0`！',
    keywords: ['CRC', '模2除法', 'FCS', '生成多项式', '异或', 'T3-01', 'A卷计算2'],
    corpusId: 'Ch1-3-P1096',
    topicPaperId: -33,
    topicLabel: 'CRC 校验专题',
    problemId: 'exam-a-calc2',
    problemLabel: 'A卷计算2',
  },
  {
    id: 'cram-ch3-csmacd-7nodes-template',
    chapterId: 'ch3',
    category: 'template',
    roi: 3,
    title: 'CSMA/CD 最晚碰撞 & T3-09 退避全 7 时间节点推演模板',
    trigger: '题目给单程时延 $\\tau$（如 225 比特时间）、$48\\text{ bit}$ 干扰信号、退避 $r_A=0, r_B=1$ 推演重传与二次碰撞时刻',
    contentMarkdown: `**一、最晚碰撞 4 节点模板**（A 发最短帧 $576\\text{ bit}$，单程 $\\tau$）：
- $t=0$：A 开始发送；$t=\\tau^-$：B 听空闲开始发；$t=\\tau$：B 处碰撞；$t=2\\tau$：A 最晚检测到碰撞。
- 只要 $2\\tau < 576$（且 $<512$），A 在发完前必能检测到碰撞！

**二、T3-09 同时发送退避全 7 时间节点模板（以 $\\tau = 225$ 比特时间为例）**：

| 节点 | 算式模板 | 代入 $\\tau=225$ | 物理事件 |
| :--- | :--- | :--- | :--- |
| 1 | $t_1 = 0$ | $0$ | A、B 同时监听空闲开始发帧 |
| 2 | $t_2 = \\tau$ | $225$ | A、B 同时检测到碰撞，停发数据、开始发 $48\\text{ bit}$ 干扰信号 |
| 3 | $t_3 = \\tau + 48$ | $273$ | A、B 发完干扰信号进入退避（A 退 $0$，B 退 $512$ 到 $t=785$） |
| 4 | **$t_4 = t_3 + \\tau$** | **$498$** | **关键防漏！对方干扰信号最后 1 比特到达本站，信道才真正空闲** |
| 5 | **$t_5 = t_4 + 96$** | **$594$** | A 等满 $96\\text{ bit}$ 帧间最小间隔，**A 开始重传** |
| 6 | $t_6 = t_3 + 512$ | $785$ | B 退避到期（此时信道已空闲 $287>96$ 且 A 帧未到），**B 开始重传** |
| 7 | $t_7 = t_5 + \\tau$ | $819$ | A 重传第 1 比特到达 B，因 $t_6 < t_7$，**A、B 再次碰撞！** |`,
    mnemonic: '发完干扰（+48）绝不是信道空闲！必须再加一个 τ 等对方尾比特流过，再加 96 帧间隙才重传！',
    pitfall: '90% 同学漏掉节点 4（$+\\tau$）和节点 5（$+96$），直接从 $273$ 算重传导致全盘算错！',
    keywords: ['T3-09', '225', '498', '594', '785', '819', '干扰信号', '帧间最小间隔'],
    corpusId: 'Ch1-3-P1231',
    topicPaperId: -49,
    topicLabel: 'CSMA/CD 冲突检测专题',
    problemId: 'tb-calc-csmacd-all',
    problemLabel: 'CSMA/CD 全考点精讲',
  },
  {
    id: 'cram-ch3-switch-learn-template',
    chapterId: 'ch3',
    category: 'template',
    roi: 2,
    title: '以太网交换机自学习表逐帧填写 3 步满分模板',
    trigger: '题目给多端口交换机拓扑及一连串主机发帧顺序（如 A→D、D→A…），要求填交换表并说明转发端口（T3-15）',
    contentMarkdown: `每收到一帧（源 MAC = $S$，目的 MAC = $D$，入端口 = $P_{\\text{in}}$），严格按以下 **3 步**填写：
1. **看源地址登记进表**：将 \`(源 MAC = S, 接口 = P_in)\` 写入（或刷新有效时间到）转发表。
2. **查目的地址决定动作**：
   - 表中**查不到 $D$** $\\Rightarrow$ 向**除入端口 $P_{\\text{in}}$ 以外的所有其他端口泛洪（广播）**；
   - 表中**查到 $D$ 且对应接口 $P_{\\text{out}} \\ne P_{\\text{in}}$** $\\Rightarrow$ **明确单播转发**到接口 $P_{\\text{out}}$；
   - 表中**查到 $D$ 且对应接口 $P_{\\text{out}} = P_{\\text{in}}$** $\\Rightarrow$ 说明 $S$ 与 $D$ 在同一侧共享网段，**直接丢弃（过滤）**！
3. **有效时间**：交换表每条记录都有老化时间（超时自动删除以适应拓扑变动）。`,
    mnemonic: '自学习口诀：「看源 MAC 记进表，查目 MAC 定去向——无则除入全泛洪，同口丢弃异口单播」！',
    pitfall: '多台交换机级联时，只有帧**实际经过**的那台交换机才会学到该源 MAC；若目的主机同侧已被过滤，另一台交换机根本收不到该帧！',
    keywords: ['交换机自学习', '转发表', '泛洪', '丢弃', 'T3-15'],
    corpusId: 'Ch1-3-P1461',
    topicPaperId: -36,
    topicLabel: '集线器 vs 交换机专题',
    problemId: 'tb-calc-t315',
    problemLabel: 'T3-15 精讲',
  },

  // ===================== 第 4 章 网络层 =====================
  {
    id: 'cram-ch4-cidr-formula',
    chapterId: 'ch4',
    category: 'formula',
    roi: 3,
    title: 'CIDR 地址块、掩码、主机数与块大小核心公式',
    trigger: '任何涉及 `/n` 前缀、子网掩码、地址总数、可用主机数、起止 IP / 广播地址的题目',
    contentMarkdown: `设 CIDR 网络前缀长为 $p$ 位，则主机号占 $h = 32 - p$ 位：
- **地址总数**：$2^h = 2^{32-p}$
- **可指派主机数**：$2^h - 2$（扣除主机号**全 0 的网络地址**与**全 1 的直接广播地址**）
- **划分 $k$ 位子网数**：现行 CIDR 标准允许全 0 / 全 1 子网，可划 **$2^k$** 个子网（若老题注明“扣除全 0 全 1 子网”则为 $2^k - 2$）
- **子网地址速算（按位 AND）**：$\\text{网络地址} = \\text{IP} \\mathbin{\\&} \\text{子网掩码}$
- **块大小速算口诀**（比转 32 位二进制快 5 倍！）：
$$\\text{块大小 Block} = 256 - \\text{掩码中非 0 非 255 的那个字节}$$
  - 例：掩码 \`255.255.255.224\` $\\Rightarrow \\text{Block} = 256 - 224 = 32$，网段起点必为 $32$ 的倍数：\`0, 32, 64, 96, 128, 160, 192, 224\`！`,
    mnemonic: '主机位 h = 32 - 前缀 p，可用主机 2^h - 2；块大小直接用 256 减掩码变化字节，网络号必是块大小的整数倍！',
    pitfall: '问「可容纳主机数」必须减 2；问「包含多少个 IP 地址」或「地址块大小」不减 2；问「工作站可配 IP」还要再避开已占用的网关 IP（如 `.254`）！',
    keywords: ['CIDR', '子网掩码', '块大小', '可用主机数', '网络地址', '广播地址'],
    corpusId: 'Ch4_Part1-P173',
    topicPaperId: -38,
    topicLabel: 'TTL分片与子网专题',
    problemId: 'tb-calc-cidr10',
    problemLabel: 'CIDR地址块精讲',
  },
  {
    id: 'cram-ch4-ip-mask-table',
    chapterId: 'ch4',
    category: 'conversion',
    roi: 3,
    title: 'IPv4 9 档子网掩码 ↔ 8 位二进制 ↔ 块大小秒查表',
    trigger: '看到 `.128 / .192 / .224 / .240 / .248 / .252` 或需要把十进制快速拆成二进制做按位 AND',
    contentMarkdown: `| 前缀（C类） | 前缀（B类） | 掩码变化字节 | 8 位二进制 | 块大小（地址数） | 可用主机数（C类） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| \`/24\` | \`/16\` | **\`.0\`** | \`0000 0000\` | $256$ | $254$ |
| \`/25\` | \`/17\` | **\`.128\`** | \`1000 0000\` | $128$ | $126$ |
| \`/26\` | \`/18\` | **\`.192\`** | \`1100 0000\` | $64$ | $62$ |
| \`/27\` | \`/19\` | **\`.224\`** | \`1110 0000\` | $32$ | $30$ |
| \`/28\` | \`/20\` | **\`.240\`** | \`1111 0000\` | $16$ | $14$ |
| \`/29\` | \`/21\` | **\`.248\`** | \`1111 1000\` | $8$ | $6$ |
| \`/30\` | \`/22\` | **\`.252\`** | \`1111 1100\` | $4$ | $2$（点对点专线最常用！） |
| \`/31\` | \`/23\` | **\`.254\`** | \`1111 1110\` | $2$ | — |
| \`/32\` | \`/24\` | **\`.255\`** | \`1111 1111\` | $1$ | 单主机特定路由 |

- **8 位位权秒凑法**：\`128 | 64 | 32 | 16 | 8 | 4 | 2 | 1\`（见页面顶部可展开的完整 **IP 常见数字 ↔ 二进制速查表**）。`,
    mnemonic: '掩码九档张嘴就来：128(1个1)、192(2)、224(3)、240(4)、248(5)、252(6)、254(7)、255(8)！',
    keywords: ['224', '192', '240', '248', '252', '128', '二进制', '子网掩码'],
    corpusId: 'Ch4_Part1-P173',
    topicPaperId: -38,
    topicLabel: 'TTL分片与子网专题',
    problemId: 'ppt-mcq-05',
    problemLabel: 'PPT单选5',
  },
  {
    id: 'cram-ch4-frag-formula',
    chapterId: 'ch4',
    category: 'formula',
    roi: 3,
    title: 'IPv4 首部三大长度单位 & IP 分片载荷公式',
    trigger: '题目给原 IP 数据报总长度（如 3820 B / 4000 B）和链路 MTU（如 1500 / 1420 / 800 B）要求计算分片',
    contentMarkdown: `**一、IPv4 首部三大长度单位铁律（头号选择题考点！）**：
- **首部长度（IHL，4 bit）**：单位 = **4 字节**（固定 20 B 填 \`5\`，最大 \`15×4 = 60 B\`）
- **总长度（16 bit）**：单位 = **1 字节**（最大 $2^{16}-1 = 65535\\text{ B}$）
- **片偏移（13 bit）**：单位 = **8 字节**（因此除最后一片外，每片**数据载荷长度必须是 8 的整数倍**！）

**二、分片速算公式（无选项固定 20 B 首部）**：
$$D_{\\max} = \\left\\lfloor\\frac{\\text{MTU} - 20}{8}\\right\\rfloor \\times 8, \\qquad \\text{分片数} = \\left\\lceil\\frac{\\text{原数据总长 } (L_{\\text{原}} - 20)}{D_{\\max}}\\right\\rceil$$
- **考场 3 个秒背常数**：
  - $\\text{MTU} = 1500\\text{ B} \\implies D_{\\max} = \\mathbf{1480\\text{ B}}$（偏移步长 $= 185$）
  - $\\text{MTU} = 1420\\text{ B} \\implies D_{\\max} = \\mathbf{1400\\text{ B}}$（偏移步长 $= 175$）
  - $\\text{MTU} = 800\\text{ B} \\implies D_{\\max} = \\mathbf{776\\text{ B}}$（注意 $780$ 不能被 8 整除，必须向下取 $776$，偏移步长 $= 97$！）`,
    mnemonic: '首部 4、总长 1、偏移 8（四一八口诀）！非末片数据必为 8 倍数，MTU=800 时载荷是 776 不是 780！',
    pitfall: '计算总数据载荷时，先看清题干给的是“**总长度**（要减 20 B 首部）”还是“**数据字段长度**（直接用，不要再减 20）”！',
    keywords: ['IP分片', '片偏移', 'MTU', '1480', '776', '首部长度', 'MF', 'DF'],
    corpusId: 'Ch4_Part1-P173',
    topicPaperId: -38,
    topicLabel: 'TTL分片与子网专题',
    problemId: 'tb-calc-frag',
    problemLabel: 'IP分片精讲',
  },
  {
    id: 'cram-ch4-supernet-corollary',
    chapterId: 'ch4',
    category: 'corollary',
    roi: 3,
    title: '二级结论：路由聚合（构造超网 / 合并网）三条铁律',
    trigger: '题目给多个 `/24` 或 `/21` 网段要求“聚合成最大/最短前缀”或“路由器合并网计算”（T4-02 / T4-13）',
    contentMarkdown: `1. **通用二进制秒杀法**：把所有要聚合的网络地址在**变化字节**处展开成 8 位二进制，从左到右找到**全部地址完全相同的最长公共前缀**（共 $p$ 位），其余低位全补 \`0\`，即得聚合超网 \`/p\`！
2. **连续等大网段合并二级结论**：
   - 将 **$2^m$ 个连续且等大**的 \`/k\` 地址块合为一个超网，聚合后前缀直接变为 **\`/(k - m)\`**（如 4 个连续 \`/24\` $\\to$ \`/22\`），**前提必须满足边界对齐**：起始网络号能被新块大小整除！
   - 若给定地址段不是 $2^m$ 个或不对齐（如 T4-13），聚合后必须检查是否把**外部不属于本公司的地址**也误包进去了！
3. **聚合路由防环口诀**：聚合后前缀变短（数字变小），若同时存在更具体的子网路由，靠**最长前缀匹配**优先走更长前缀！`,
    mnemonic: '路由聚合看二进制「最长公共前缀」，2^m 个连续对齐 `/k` 合并直接变 `/(k-m)`，写完必查别多包外来地址！',
    keywords: ['路由聚合', '超网', '合并网', '最长公共前缀', 'T4-02', 'T4-13'],
    corpusId: 'Ch4_Part1-P173',
    topicPaperId: -39,
    topicLabel: '路由聚合与 RIP 专题',
    problemId: 'tb-calc-t402',
    problemLabel: 'T4-02 精讲',
  },
  {
    id: 'cram-ch4-ip-mac-arp-icmp-fact',
    chapterId: 'ch4',
    category: 'fact',
    roi: 3,
    title: 'IP vs MAC 逐跳交互铁律、ARP 4 种情况与 ICMP 必背',
    trigger: '简答/选择考“IP 与 MAC 地址区别与变化规律、ARP 广播/单播流程、ICMP 差错与 ping/traceroute”',
    contentMarkdown: `1. **IP 地址 vs 硬件 MAC 地址逐跳变化铁律**（A 卷简答 4 原题）：
   - **网络层源 IP / 目的 IP**：从源主机到目的主机**全程保持不变**（屏蔽底层异构网络）。
   - **链路层源 MAC / 目的 MAC**：**每经过一台路由器都全部改写**（源 MAC = 当前出接口 MAC，目的 MAC = 下一跳入接口 MAC）。
   - **经过二层交换机/集线器**：源/目的 IP 与源/目的 MAC **都不变**！

2. **ARP 地址解析协议（IP → MAC）**：
   - 封装位置：直接封装在**以太网 MAC 帧**中。
   - 报文方式：**ARP 请求 = 链路层广播**（目的 MAC \`FF-FF-FF-FF-FF-FF\`），**ARP 响应 = 单播**。
   - **跨网铁律**：目的主机不在本局域网时，源主机**绝不 ARP 目的主机 IP**，而是 ARP 查询**本网默认网关（路由器接口）的 MAC 地址**！

3. **ICMP 协议（直接封装在 IP 数据报中，协议号 1）**：
   - **4 种差错报告报文**：终点不可达（类型 3）、**时间超过**（类型 11，TTL 减至 0 触发）、参数问题（类型 12）、改变路由/重定向（类型 5）。
   - **不发送 ICMP 差错的 4 种情况**：对 ICMP 差错报文自身、对除第 1 分片外的后续分片、对多播地址、对特殊地址（\`127.0.0.0\` / \`0.0.0.0\`）。
   - **应用**：\`ping\` 用 ICMP **回送请求/回送回答**（直接走网络层，不经过 TCP/UDP！）；\`traceroute\` 靠逐次递增 \`TTL=1,2,3…\` 诱发沿途路由器回送 **ICMP 时间超过**报文！`,
    mnemonic: 'IP 全程不变、MAC 每跳必换；跨网 ARP 只找网关绝不跨网广播；ICMP 藏在 IP 里，ping 靠回送、traceroute 靠 TTL 超时！',
    keywords: ['IP地址', 'MAC地址', 'ARP', '广播请求', '单播响应', 'ICMP', 'ping', 'traceroute'],
    corpusId: 'Ch4_Part1-P92',
    topicPaperId: -37,
    topicLabel: 'IP 与 MAC 交互专题',
    problemId: 'exam-a-sa4',
    problemLabel: 'A卷简答4',
  },
  {
    id: 'cram-ch4-routing-ipv6-fact',
    chapterId: 'ch4',
    category: 'fact',
    roi: 3,
    title: 'RIP / OSPF / BGP 三大路由协议对比 & IPv6 必背结论',
    trigger: '选择/填空考“RIP/OSPF/BGP 所属层、协议号/端口、交换内容、算法类型、IPv6 零压缩”',
    contentMarkdown: `| 对比项 | RIP（内部网关 IGP） | OSPF（内部网关 IGP） | BGP（外部网关 EGP） |
| :--- | :--- | :--- | :--- |
| **路由算法** | **距离向量**（Bellman-Ford） | **链路状态**（Dijkstra 最短路径） | **路径向量**（找“较好”而非最短） |
| **封装载体** | 应用层 → **UDP 端口 520** | 网络层 → **直接 IP（协议号 89）** | 应用层 → **TCP 端口 179** |
| **与谁交换** | 仅与**相邻路由器** | 洪泛法向本 AS **所有路由器** | 自治系统边界 BGP 发言人之间 |
| **交换什么** | 自己的**整个路由表** | 仅**与本路由器相邻的链路状态** | 到达各网络的可达路径向量 |
| **何时交换** | 固定每 **30 s** 周期交换 | 仅当**链路状态发生变化**时洪泛 | 首次交换全表，后续仅发变化部分 |
| **核心限制** | 最大 **15 跳**，**16 = 不可达**；坏消息传得慢 | 分层区域（主干区 \`0.0.0.0\`），收敛快、无环 | 政策驱动、防 AS 环路 |

- **IPv6 必背 5 点**（T4-32）：① 地址 **128 bit**（冒号十六进制）；② 基本首部固定 **40 B**（取消首部检验和与路由器分片，加快转发）；③ 取消广播，只有**单播 / 多播 / 任播（Anycast）**；④ **零压缩规则**：每段前导 0 可省，连续全 0 段可缩为 \`::\`，但整个地址中 **\`::\` 最多只能出现一次**！`,
    mnemonic: 'RIP(UDP520/邻全表/30秒/16不可达)，OSPF(IP89/全网洪泛邻链路/快收敛)，BGP(TCP179/AS间找较好)；IPv6 固定40B、零压缩::只能用一次！',
    keywords: ['RIP', 'OSPF', 'BGP', 'UDP 520', '协议号 89', 'TCP 179', 'IPv6', '零压缩'],
    corpusId: 'Ch4_Part1-P551',
    topicPaperId: -39,
    topicLabel: '路由聚合与 RIP 专题',
    problemId: 'tb-calc-t432',
    problemLabel: 'T4-32 IPv6精讲',
  },
  {
    id: 'cram-ch4-vlsm-lpm-template',
    chapterId: 'ch4',
    category: 'template',
    roi: 3,
    title: 'VLSM 变长子网划分 & 最长前缀匹配（LPM）4 步满分模板',
    trigger: '大题给大地址块（如 `/22` 或 `/24`）要求分给若干部门不同主机数，或给路由表查目的 IP 下一跳',
    contentMarkdown: `**一、VLSM 变长子网划分 4 步满分套路（A 卷计算 4 / T4-04 / T4-05 / T4-16）**：
1. **从大到小排需求**：先把各子网/部门所需主机数**按降序排列**（绝对不要从小到大划，否则必然碎片撞号！）。
2. **定主机位与前缀**：对每个部门找最小整数 $h$ 满足 $2^h - 2 \\ge \\text{所需主机数}$（若含路由器网关口则按总接口数），得出前缀 $p = 32 - h$、掩码、块大小 $2^h$。
3. **边界对齐切块**：每个子网起始地址必须是其块大小 $2^h$ 的整数倍；顺次紧接切出后写明：
   - 网络前缀（\`x.x.x.x/p\`）｜子网掩码｜首可用 IP（网络号+1）｜末可用 IP（广播号-1）｜广播地址（下一块起点-1）。
4. **验算总地址数**：确认所有子网块大小之和 $\\le$ 原地址块总地址数，且互不重叠。

**二、最长前缀匹配（LPM）3 步秒杀套路（PPT 单选 6/7）**：
1. 拿目的 IP **逐条**与路由表各表项的子网掩码做**按位 AND**；
2. 筛出结果等于该表项目的网络的**所有匹配项**（**没匹配的先划掉！**）；
3. 在所有匹配项中选**前缀 \`/n\` 数值最大（最具体）**的一条；若全不匹配则走默认路由 \`0.0.0.0/0\`！`,
    mnemonic: 'VLSM 必先「从大到小排」再「对齐块大小切」；LPM 必先「逐条 AND 验匹配」再「挑 /n 最长」，切勿不匹配就乱选最长！',
    pitfall: 'PPT 变式坑：`/24` 虽最长，但与目的 IP 做 AND 后不相等就**绝对不能选**，应退而求其次选匹配项或默认路由 `0.0.0.0/0`！',
    keywords: ['VLSM', '变长子网划分', '最长前缀匹配', 'LPM', '默认路由', 'A卷计算4'],
    corpusId: 'Ch4_Part1-P173',
    topicPaperId: -38,
    topicLabel: 'TTL分片与子网专题',
    problemId: 'exam-a-calc4',
    problemLabel: 'A卷计算4',
  },
  {
    id: 'cram-ch4-frag-rip-template',
    chapterId: 'ch4',
    category: 'template',
    roi: 3,
    title: 'IP 分片 5 列填表 & RIP 距离向量三步更新满分模板',
    trigger: '大题要求“写出各分片的标识、总长度、DF、MF、片偏移”或“路由器收到邻居 RIP 报文后更新路由表”',
    contentMarkdown: `**一、IPv4 分片 5 列填表满分模板**（设原数据载荷 $D$，单片最大载荷 $D_{\\max}=\\lfloor(\\text{MTU}-20)/8\\rfloor\\times 8$）：
- 每片固定 5 列检查清单：
  1. **总长度** $= \\text{本片数据长度} + 20$
  2. **标识（Identification）**：所有分片与原数据报**完全相同**
  3. **DF（禁止分片）**：分片后一律填 **\`0\`**
  4. **MF（更多分片）**：前面所有分片填 **\`1\`**，**最后一片填 \`0\`**
  5. **片偏移** $= \\text{本片首字节在原数据中的偏移量} \\div 8$（第 1 片恒为 \`0\`，后续依次加 $D_{\\max}/8$）

**二、RIP 距离向量三步更新满分模板（T4-37 / \`tb-calc-rip\`）**：
收到邻居路由器 $X$ 发来的距离向量表后：
- **第 0 步（预处理）**：把 $X$ 发来的每一项**距离全部 $+1$**（若已达 16 则保持 16）、**下一跳全部改写为 $X$**。
- **逐项比对原路由表（三条铁律）**：
  1. 原表**没有**该目的网络 $\\implies$ **直接添加**；
  2. 原表**已有**且原下一跳**就是 $X$** $\\implies$ **无条件更新**（哪怕新距离变大甚至变成 16 不可达也要更新！）；
  3. 原表**已有**但原下一跳**不是 $X$** $\\implies$ **仅当新距离严格小于原距离时才更新**（相等或更大均保持不变！）。`,
    mnemonic: '分片五列「总长+20、标识不变、DF=0、末片MF=0、偏移除8」；RIP 三步「邻居表先+1改下一跳：无则加、同下一跳必改、异下一跳更小才改」！',
    pitfall: 'RIP 最常错：原表下一跳**就是该邻居 $X$** 且距离变大时，很多同学误以为“变大就不更新”——错！因为那条路就是经 $X$ 走的，必须如实更新！',
    keywords: ['IP分片填表', 'MF', 'DF', '片偏移', 'RIP更新', '距离向量', 'T4-37'],
    corpusId: 'Ch4_Part1-P551',
    topicPaperId: -39,
    topicLabel: '路由聚合与 RIP 专题',
    problemId: 'tb-calc-t437',
    problemLabel: 'T4-37 RIP精讲',
  },

  // ===================== 第 5 章 运输层 =====================
  {
    id: 'cram-ch5-arq-formula',
    chapterId: 'ch5',
    category: 'formula',
    roi: 3,
    title: '停止等待 / GBN / SR 窗口上限与信道利用率公式',
    trigger: '题目给序号比特数 $n$ 求最大发送/接收窗口，或给帧发送时间 $T_D$、RTT、窗口 $W$ 求信道利用率',
    contentMarkdown: `1. **滑动窗口协议窗口上限（序号占 $n$ bit，编号空间 $2^n$）**：

| 协议 | 发送窗口 $W_T$ 上限 | 接收窗口 $W_R$ | 确认方式与重传行为 |
| :--- | :--- | :--- | :--- |
| **停止等待 ARQ** | $W_T = 1$ | $W_R = 1$ | 发 1 帧等 1 确认 |
| **后退 N 帧（GBN）** | **$1 \\le W_T \\le 2^n - 1$** | **$W_R = 1$** | **累积确认**；超时重传窗口内所有未确认帧 |
| **选择重传（SR）** | **$W_T + W_R \\le 2^n$ 且 $W_R \\le W_T$** | **$W_{R,\\max} = 2^{n-1}$** | 逐帧确认；仅重传出错/超时的单个帧 |

2. **流水线连续 ARQ 信道利用率公式**：
$$U = \\min\\!\\left(1,\\ \\frac{W\\cdot T_D}{T_D + \\text{RTT} + T_A}\\right)$$
   - 停止等待取 $W=1$；若题干忽略确认帧发送时间则取 $T_A = 0$。
   - **达到 $100\\%$ 利用率所需最小发送窗口**：$W_{\\min} = \\left\\lceil\\dfrac{T_D + \\text{RTT} + T_A}{T_D}\\right\\rceil$，进而确定所需最少序号位数 $n$（GBN 需 $2^n-1 \\ge W_{\\min}$，SR 需 $2^{n-1} \\ge W_{\\min}$）！`,
    mnemonic: '窗口上限背死：GBN 发 2^n-1 收 1，SR 发+收 ≤ 2^n、最大各占 2^(n-1)；利用率就是 W·TD / (TD + RTT + TA) 封顶 100%！',
    pitfall: '算满载所需序号位数 $n$ 时，切勿把 $W_{\\min}$ 直接拿去取 $\\log_2$，要看清协议是 GBN（$2^n-1\\ge W$）还是 SR（$2^{n-1}\\ge W$）！',
    keywords: ['停止等待', 'GBN', '选择重传', 'SR', '窗口上限', '信道利用率', 'ARQ'],
    corpusId: 'Ch5-P401',
    topicPaperId: -34,
    topicLabel: 'TCP停等/重传/RTO专题',
    problemId: 'tb-calc-t514',
    problemLabel: 'T5-14 精讲',
  },
  {
    id: 'cram-ch5-rto-formula',
    chapterId: 'ch5',
    category: 'formula',
    roi: 3,
    title: 'TCP 超时重传时间 RTO（RFC 6298 + Karn 算法）核心公式',
    trigger: '题目给若干轮实测 RTT 样本（如 1.5s, 2.0s, 3.0s…）求 $\\text{RTT}_S$、$\\text{RTT}_D$ 和 RTO（A 卷计算 3 / T5-12/13）',
    contentMarkdown: `1. **首次测量到第 1 个样本 $\\text{RTT}_1$（初始化）**：
$$\\text{RTT}_S = \\text{RTT}_1, \\qquad \\text{RTT}_D = \\frac{1}{2}\\,\\text{RTT}_1, \\qquad \\text{RTO} = \\text{RTT}_S + 4\\,\\text{RTT}_D$$
   - *(注：若题干已直接给出初始 $\\text{RTT}_S$ 与 $\\text{RTT}_D$，则直接从下方迭代式开始！)*

2. **后续每测得新样本 $\\text{RTT}_{\\text{新}}$（RFC 6298 推荐 $\\alpha = 1/8 = 0.125,\\ \\beta = 1/4 = 0.25$）**：
$$\\text{RTT}_{S,\\text{新}} = (1 - \\alpha)\\,\\text{RTT}_{S,\\text{旧}} + \\alpha\\cdot\\text{RTT}_{\\text{新}}$$
$$\\text{RTT}_{D,\\text{新}} = (1 - \\beta)\\,\\text{RTT}_{D,\\text{旧}} + \\beta\\cdot\\left|\\text{RTT}_{S,\\text{新}} - \\text{RTT}_{\\text{新}}\\right|$$
$$\\text{RTO} = \\text{RTT}_S + 4\\,\\text{RTT}_D$$

3. **Karn 算法（防二义性铁律）**：
   - 只要报文段**发生了超时重传**，其确认报文测出的 RTT **一律不用于更新 $\\text{RTT}_S$**；
   - 报文段每重传一次，直接把超时时间加倍：$\\text{RTO}_{\\text{新}} = 2\\times \\text{RTO}_{\\text{旧}}$！`,
    mnemonic: '首测 S=RTT1、D=一半；后续 α=1/8、β=1/4，先算新 S 再拿新 S 减样本算新 D，最后 RTO = S + 4D；重传不采样、RTO 直接翻倍！',
    pitfall: '计算 $\\text{RTT}_{D,\\text{新}}$ 时，绝对值里用的是**刚算出来的 $\\text{RTT}_{S,\\text{新}}$**（少数教材旧版用旧 $\\text{RTT}_S$，按第 9 版公式优先用新值并在卷面写清公式）！',
    keywords: ['RTO', 'RTT_S', 'RTT_D', 'RFC 6298', 'Karn', '0.125', '0.25', 'A卷计算3'],
    corpusId: 'Ch5-P401',
    topicPaperId: -34,
    topicLabel: 'TCP停等/重传/RTO专题',
    problemId: 'exam-a-calc3',
    problemLabel: 'A卷计算3',
  },
  {
    id: 'cram-ch5-headers-ports-conv',
    chapterId: 'ch5',
    category: 'conversion',
    roi: 3,
    title: '各层协议首部长度、MTU/MSS 与必背端口号/协议号总表',
    trigger: '选择/填空/分片/TCP 序号题涉及首部字节数、MSS、封装开销效率或知名端口',
    contentMarkdown: `**一、协议首部字节数与载荷边界**：

| 协议 / 层次 | 固定首部 | 最大首部 | 长度字段单位 | 关键数值 |
| :--- | :--- | :--- | :--- | :--- |
| **以太网 MAC 帧** | $14\\text{ B}$ + 尾 $4\\text{ B}$ | $18\\text{ B}$ | — | 帧长 $64\\sim 1518\\text{ B}$，物理层另加 $8\\text{ B}$ 前导 |
| **IPv4 首部** | **$20\\text{ B}$** | $60\\text{ B}$ | IHL **4 B** / 总长 **1 B** / 偏移 **8 B** | 以太网 $\\text{MTU}=1500\\text{ B}$ |
| **IPv6 基本首部** | **$40\\text{ B}$** | 扩展首部链式 | — | 固定 8 字段，无检验和 |
| **UDP 首部** | **$8\\text{ B}$** | $8\\text{ B}$ | 长度含首部+数据（1 B） | 伪首部 12 B（协议号 **17**） |
| **TCP 首部** | **$20\\text{ B}$** | $60\\text{ B}$ | 数据偏移 **4 B** | 伪首部 12 B（协议号 **6**）；**$\\text{MSS} = 1460\\text{ B}$** |

**二、考纲高频知名端口 & IP 协议号**：
- **IPv4 协议字段**：ICMP = **1** ｜ TCP = **6** ｜ UDP = **17** ｜ OSPF = **89**
- **高频端口**：FTP 控制 **21** / 数据 **20** ｜ Telnet **23** ｜ SMTP **25** ｜ DNS **53**（UDP/TCP）｜ DHCP **67/68**（UDP）｜ HTTP **80** ｜ HTTPS **443** ｜ BGP **179**（TCP）｜ RIP **520**（UDP）`,
    mnemonic: '首部「MAC 14+4、IP 20、IPv6 40、UDP 8、TCP 20」，MSS = 1500-20-20 = 1460 B；IP协议号「1 ICMP、6 TCP、17 UDP、89 OSPF」！',
    keywords: ['首部长度', 'MSS', '1460', 'UDP 8B', 'TCP 20B', '协议号', '端口号'],
    corpusId: 'Ch5-P91',
    topicPaperId: -46,
    topicLabel: '各层协议首部专题',
    problemId: 'tb-calc-t105',
    problemLabel: 'T1-05 封装开销',
  },
  {
    id: 'cram-ch5-seq-ack-corollary',
    chapterId: 'ch5',
    category: 'corollary',
    roi: 3,
    title: '二级结论：TCP 序号 `seq`、确认号 `ack` 与失序跃升铁律',
    trigger: '任何给定报文段序号、数据字节数或丢包/乱序场景，要求计算下一段 `seq` 与接收方回送 `ack`',
    contentMarkdown: `1. **三大编号黄金公式**：
   - \`seq\` = 本报文段**数据部分第 1 个字节的序号**；
   - 携带 $L$ 字节数据时，本段字节范围 $= [\\text{seq},\\ \\text{seq} + L - 1]$；
   - **累积确认号** $\\text{ack} = \\text{seq} + L$ = **期望收到对方下一个报文段第 1 个字节的序号**！

2. **失序/丢包时的 \`ack\` 行为（必考！）**：
   - 若先收到 \`70~99\`（30 B），丢了 \`100~199\`（100 B），又收到乱序的 \`200~299\`（100 B）：
     - 收到 \`200~299\` 时，接收方将其缓存但**仍只能回复 \`ack = 100\`**（重复 ACK！）；
     - 一旦补传的 \`100~199\` 到达，接收方立即把 \`100~299\` 合并交付，**确认号一步跃升为 \`ack = 300\`**！

3. **特殊控制位消耗序号铁律**：
   - \`SYN = 1\`（即使数据长 0）**消耗 1 个序号**；
   - \`FIN = 1\`（即使数据长 0）**消耗 1 个序号**；
   - 纯 \`ACK = 1\` 且无数据时**不消耗序号**（发完之后自己下一段 \`seq\` 不变！）。`,
    mnemonic: 'seq 是首字节号，ack 是「下一次盼望的字节号 = seq + 数据长」；丢中间就卡在缺口发重复 ACK，补齐瞬间跃升；只有 SYN 和 FIN 无数据也占 1 号！',
    pitfall: '问「第二个报文段携带多少字节数据」直接用 $\\text{seq}_3 - \\text{seq}_2$（注意不要加 1 或减 1！）！',
    keywords: ['seq', 'ack', '序号', '确认号', '累积确认', '失序', 'SYN', 'FIN'],
    corpusId: 'Ch5-P410',
    topicPaperId: -47,
    topicLabel: 'TCP 序号与确认号专题',
    problemId: 'tb-calc-tcp-seq-all',
    problemLabel: 'TCP seq/ack 6大题型',
  },
  {
    id: 'cram-ch5-udp-tcp-handshake-fact',
    chapterId: 'ch5',
    category: 'fact',
    roi: 3,
    title: 'UDP vs TCP、三次握手、四次挥手与 2MSL 必背简答结论',
    trigger: '简答/选择考“面向连接 vs 无连接、三次握手为何不能两次、四次挥手状态机、为什么必须等 2MSL”',
    contentMarkdown: `1. **三次握手（建立连接）**：
   - ① 客户：\`SYN=1, seq=x\`（进入 \`SYN-SENT\`，耗 1 序号）
   - ② 服务：\`SYN=1, ACK=1, seq=y, ack=x+1\`（进入 \`SYN-RCVD\`，耗 1 序号）
   - ③ 客户：\`ACK=1, seq=x+1, ack=y+1\`（**可携带数据**；双方进入 \`ESTABLISHED\`）
   - **为什么必须三次而不是两次？**：防止**已失效的连接请求报文段**（因网络滞留迟到）突然传到服务器，造成服务器误建连接白白浪费资源！

2. **四次挥手（释放连接）**：
   - ① 主动方：\`FIN=1, seq=u\` $\\to$ \`FIN-WAIT-1\`
   - ② 被动方：\`ACK=1, seq=v, ack=u+1\` $\\to$ 被动方进 \`CLOSE-WAIT\`（**半关闭**：被动方仍可继续发剩余数据！），主动方收后进 \`FIN-WAIT-2\`
   - ③ 被动方发完数据：\`FIN=1, ACK=1, seq=w, ack=u+1\` $\\to$ \`LAST-ACK\`
   - ④ 主动方：\`ACK=1, seq=u+1, ack=w+1\` $\\to$ 进入 **\`TIME-WAIT\` 等待 \`2MSL\`** 后才 \`CLOSED\`！

3. **为什么必须等待 \`2MSL\`？（简答满分 2 条理由）**：
   - ① **保证最后一个 \`ACK\` 到达被动方**（若该 \`ACK\` 丢失，被动方超时重传 \`FIN+ACK\`，主动方在 \`2MSL\` 内可收到并重发 \`ACK\` 并重启计时器）；
   - ② **使本连接持续时间内产生的所有报文段从网络中彻底消失**，防止旧连接的已失效请求报文段串入下一次新连接！`,
    mnemonic: '三次握手防「失效连接请求」，四次挥手因「半关闭要等对方发完」；TIME-WAIT 等 2MSL 背两条：「①保末个ACK重传应对，②清空旧连接残留报文」！',
    keywords: ['三次握手', '四次挥手', '2MSL', 'TIME-WAIT', 'CLOSE-WAIT', '半关闭', '有限状态机'],
    corpusId: 'Ch5-P407',
    topicPaperId: -45,
    topicLabel: '握手挥手与状态机专题',
    problemId: 'exam-a-sa5',
    problemLabel: 'A卷简答5',
  },
  {
    id: 'cram-ch5-rto-cwnd-template',
    chapterId: 'ch5',
    category: 'template',
    roi: 3,
    title: 'TCP 拥塞控制 `cwnd` 演化 & RTO 三轮迭代满分模板',
    trigger: '大题给拥塞窗口演化曲线 / 轮次表（慢开始、超时、3 个冗余 ACK）或 RTO 三轮样本迭代计算',
    contentMarkdown: `**一、TCP 拥塞控制 \`cwnd\` 逐轮推演满分模板（T5-17 / T5-32 / \`tb-calc-cwnd\`）**：
- **初始**：\`cwnd = 1 MSS\`，给定初始慢开始门限 \`ssthresh\`（如 16 MSS）。
- **每过 1 个 RTT 的 4 条铁律**：
  1. **慢开始阶段**（\`cwnd < ssthresh\`）：每 RTT **\`cwnd × 2\`**（指数翻倍；若翻倍会超过 \`ssthresh\`，则本轮直接截断停在 \`ssthresh\`！）。
  2. **拥塞避免阶段**（\`cwnd >= ssthresh\`）：每 RTT **\`cwnd + 1\`**（线性加法增大）。
  3. **发生超时（Timeout）**：
     - \`ssthresh = max(⌊cwnd / 2⌋, 2)\`
     - **\`cwnd = 1\`**（瞬间归 1，重新慢开始！）
  4. **收到 3 个冗余 ACK（快重传 + 快恢复）**：
     - 立即重传丢失报文段；
     - \`ssthresh = ⌊cwnd / 2⌋\`
     - **\`cwnd = ssthresh\`**（教科书经典 Reno 口径，直接进入拥塞避免线性 \`+1\`！*注：RFC 5681 另含 \`+3 MSS\` 膨胀口径，按题干图线确认*）。

**二、实际发送窗口联动（T5-32）**：
- 每一步必须同时检查接收方通告的 \`rwnd\`：**$\\text{swnd} = \\min(\\text{rwnd},\\ \\text{cwnd})$**；
- 收到 \`rwnd = 0\` 时启动**持续计时器**，到期发零窗口探测报文防止死锁！`,
    mnemonic: '没到门限翻倍涨（过门限卡门限），到了门限逐轮 +1；超时门限减半 cwnd 归 1，三冗余 ACK 门限减半 cwnd 直接等于新门限！',
    pitfall: '翻倍跨越 `ssthresh` 时（例如 `cwnd=8, ssthresh=12`），下一轮直接等于 **`12`** 而不是 `16`！',
    keywords: ['拥塞控制', 'cwnd', 'ssthresh', '慢开始', '拥塞避免', '快重传', '快恢复', 'rwnd', 'T5-17', 'T5-32'],
    corpusId: 'Ch5-P802',
    topicPaperId: -44,
    topicLabel: 'TCP 窗口与拥塞专题',
    problemId: 'tb-calc-cwnd',
    problemLabel: 'cwnd 演化全解',
  },

  // ===================== 四大章节高回报防坑口诀 =====================
  {
    id: 'cram-trap-ch1-ch2',
    chapterId: 'ch1',
    category: 'trap',
    roi: 3,
    title: '防坑总汇（第 1–2 章）：单位、时延、波特率与曼码 5 大雷区',
    trigger: '做 Ch1–Ch2 选择题或计算题交卷前 10 秒自检',
    contentMarkdown: `1. **大小写 \`B\` 与 \`b\` 混淆**：速率题见到 \`GBps / MBps / KBps\` 立刻先 $\\times 8$ 变 \`bps\`！
2. **传播时延与带宽无关**：提速/扩带宽只能降低**发送时延**，传播时延由距离 $d$ 和波速 $v$ 唯一决定。
3. **波特率 vs 比特率**：波特率（Baud）= 码元/秒，比特率 = 波特率 $\\times \\log_2 V$；曼彻斯特编码 1 bit 用 2 码元 $\\Rightarrow$ 波特率 $= 2\\times$ 比特率。
4. **分贝 dB 错直代香农**：\`30 dB\` 必须先换算为 $S/N = 10^{30/10} = 1000$，绝不能代 \`30\`！
5. **曼彻斯特编码方向**：本课程已统一固定为**中点低→高 = \`1\`，高→低 = \`0\`**，切勿与另一套反向约定混用！`,
    mnemonic: '一查 B/b 乘没乘 8，二查分贝化没化比值，三查传播别受带宽骗，四查曼码低→高为 1！',
    keywords: ['防坑', 'B和b', '波特率', '分贝', '曼彻斯特'],
    topicPaperId: -510,
    topicLabel: '核心考点纯选特训',
  },
  {
    id: 'cram-trap-ch3',
    chapterId: 'ch3',
    category: 'trap',
    roi: 3,
    title: '防坑总汇（第 3 章）：CRC、PPP、576 bit 与退避 5 大雷区',
    trigger: '做 Ch3 选择题或 CSMA/CD / CRC / 交换机大题前排雷',
    contentMarkdown: `1. **CRC ≠ 可靠传输**：CRC 只能实现“**无差错接受**”（检出错帧直接丢弃），**不能**纠正错误、**不能**保证不丢帧/不重复/不失序！
2. **PPP 不提供可靠传输**：PPP 无编号、无确认、无流量控制，只做 CRC 检错丢弃。
3. **512 bit vs 576 bit**：最短有效 MAC 帧 $= 64\\text{ B} = 512\\text{ bit}$；物理层前插 8 B 前同步码/SFD 后，在线路上实际传输的最短帧 $= \\mathbf{576\\text{ bit}}$！
4. **退避时间别漏对方干扰传播 $\\tau$ 与 $96\\text{ bit}$ 帧间隙**：发完 $48\\text{ bit}$ 干扰信号后，还要等对方干扰尾比特走完 $\\tau$ 信道才空闲，再等 $96\\text{ bit}$ 才能发帧！
5. **二层交换机不隔广播域**：默认所有端口同属 **1 个广播域**；只有 **VLAN** 或 **路由器** 才能隔离广播域！`,
    mnemonic: 'CRC/PPP 皆不可靠，线路最短帧是 576 bit，退避莫漏「+τ 和 +96」，交换机只隔冲突不隔广播！',
    keywords: ['防坑', 'CRC不可靠', 'PPP', '576', '交换机广播域'],
    topicPaperId: -49,
    topicLabel: 'CSMA/CD 冲突检测专题',
  },
  {
    id: 'cram-trap-ch4',
    chapterId: 'ch4',
    category: 'trap',
    roi: 3,
    title: '防坑总汇（第 4 章）：分片 8 字节、LPM 先 AND、ARP 与 RIP 5 大雷区',
    trigger: '做 Ch4 IP 分片 / 子网划分 / 路由查找 / RIP 大题前排雷',
    contentMarkdown: `1. **分片载荷必须是 8 字节整数倍**：如 $\\text{MTU}=800$ 时，$800-20=780$ 不能被 8 整除，单片最大数据必须向下取 **$776\\text{ B}$**！
2. **最长前缀匹配切勿只看 \`/24\` 最长就秒选**：必须先拿目的 IP 与掩码按位 **AND**，**不匹配的直接淘汰**，只在匹配项中比谁最长！
3. **VLSM 忘记从大到小排序**：必须先分最大部门再分小部门，并严格遵守块大小边界对齐。
4. **跨网通信误用目的主机 MAC**：主机与目的主机不在同网时，帧的目的 MAC 填**默认网关路由器接口 MAC**，目的 IP 仍填最终目的主机 IP！
5. **RIP 同下一跳距离变大也必须更新**：只要原表下一跳就是发来通告的那个邻居，无论距离变小、变大还是变 16，都必须覆盖更新！`,
    mnemonic: '分片载荷 8 整除，LPM 先 AND 再比长，VLSM 先大后小对齐切，跨网 MAC 填网关，RIP 同邻必更新！',
    keywords: ['防坑', '776', 'LPM', 'VLSM', '网关MAC', 'RIP同下一跳'],
    topicPaperId: -38,
    topicLabel: 'TTL分片与子网专题',
  },
  {
    id: 'cram-trap-ch5',
    chapterId: 'ch5',
    category: 'trap',
    roi: 3,
    title: '防坑总汇（第 5 章）：窗口取小、超时 vs 快恢复、Karn 与序号 5 大雷区',
    trigger: '做 Ch5 TCP 序号/RTO/拥塞控制/挥手大题前排雷',
    contentMarkdown: `1. **发送窗口忘取 $\\min(\\text{rwnd},\\ \\text{cwnd})$**：哪怕 \`cwnd\` 涨到 32 KB，只要接收方 \`rwnd = 10 KB\`，发送窗口就被死死卡在 **10 KB**！
2. **混淆超时与 3 个冗余 ACK**：**超时**让 \`cwnd\` 直接跌回 **1 MSS**（重回慢开始）；**3 个冗余 ACK** 走快恢复，\`cwnd = ssthresh\`（直接进入拥塞避免 \`+1\`）！
3. **慢开始翻倍穿门限忘截断**：若当前 \`cwnd = 8\`、\`ssthresh = 12\`，下一轮直接到 **12**，绝不是 \`16\`！
4. **Karn 算法误把重传样本代回 $\\text{RTT}_S$**：发生过超时重传的报文段，其 RTT 样本严禁参与加权平均，直接把 RTO 加倍！
5. **纯 ACK 错加序号**：第三次握手纯 \`ACK\`（不带数据）不消耗序号；只有 \`SYN=1\`、\`FIN=1\` 或携带数据的报文段才推进序号！`,
    mnemonic: '发送窗口必取 min(rwnd,cwnd)，超时归 1、三 ACK 落门限，翻倍撞门限即截断，重传不采样，纯 ACK 不耗号！',
    keywords: ['防坑', 'min(rwnd,cwnd)', '超时归1', '快恢复', 'Karn', '纯ACK'],
    topicPaperId: -44,
    topicLabel: 'TCP 窗口与拥塞专题',
  },
];
