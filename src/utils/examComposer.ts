import type { MockPracticeState, MockQuestion } from '../types';
import { classifyMcq } from './mcqReinforcementEngine';

export type ComposePreset = 'balanced' | 'highfreq' | 'unseen';

export interface QuestionTopicTag {
  /** Level-A taxonomy node id (from KNOWLEDGE_TAXONOMY_CORE, ~27 Ch1-Ch5 nodes) */
  topicId: string;
  topicLabel: string;
  /** Level-B fine-grained exam micro-topic id (~43 micro-topics across Ch1-Ch5) */
  subtopicId: string;
  subtopicLabel: string;
}

export interface ComposeHistoryEntry {
  seed: number;
  ts: number;
  questionKeys: string[];
  mcqSubtopics: string[];
  mcqTopics: string[];
  calcSubtopics: string[];
  calcTopics: string[];
}

export interface ComposeRotationHistory {
  /** Most recent composed papers first (capped to last 12 papers) */
  recentPapers: ComposeHistoryEntry[];
  /** Cumulative appearance counts across current rotation cycle */
  questionUsageCount: Record<string, number>;
  subtopicUsageCount: Record<string, number>;
  topicUsageCount: Record<string, number>;
  calcSubtopicUsageCount: Record<string, number>;
}

export interface ComposeDiversityReport {
  /** Number of distinct fine-grained micro-topics covered in this paper */
  uniqueSubtopicCount: number;
  /** Number of distinct Level-A taxonomy nodes covered in this paper */
  uniqueTopicCount: number;
  /** Total distinct micro-topics available in the source pool */
  poolSubtopicTotal: number;
  /** Cumulative distinct micro-topics covered across rotation history + this paper */
  cumulativeSubtopicsCovered: number;
  /** Comparison against the immediately preceding paper (null for the very first paper) */
  vsPrev: {
    prevSeed: number;
    freshQuestions: number;
    totalQuestions: number;
    freshMcqSubtopics: number;
    totalMcqs: number;
    freshCalcSubtopics: number;
    totalCalcs: number;
    subtopicNoveltyPct: number;
  } | null;
  /** Per-slot micro-topic tags for the 6 calculation questions */
  calcTags: Array<{
    num: number;
    chapterId: string;
    subtopicId: string;
    subtopicLabel: string;
    isFreshVsPrev: boolean;
  }>;
  /** Distinct MCQ micro-topic badges for this paper */
  mcqTagSummary: Array<{
    subtopicId: string;
    subtopicLabel: string;
    count: number;
    isFreshVsPrev: boolean;
  }>;
  /** Number of completed papers recorded in rotation memory prior to this paper */
  rotationCount: number;
}

export interface ComposedExamResult {
  questions: MockQuestion[];
  mcqCount: number;
  calcCount: number;
  mcqUnitScore: number;
  calcUnitScore: number;
  totalScore: number;
  preset: ComposePreset;
  seed: number;
  /** Per-question fine-grained knowledge point tags (parallel with `questions`) */
  questionTopics: QuestionTopicTag[];
  /** Cross-paper rotation & intra-paper knowledge-point coverage telemetry */
  diversity: ComposeDiversityReport;
}

export const EXAM_MCQ_COUNT = 20;
export const EXAM_MCQ_SCORE = 2;
export const EXAM_CALC_COUNT = 6;
export const EXAM_CALC_SCORE = 10;
export const EXAM_TOTAL_SCORE =
  EXAM_MCQ_COUNT * EXAM_MCQ_SCORE + EXAM_CALC_COUNT * EXAM_CALC_SCORE; // 100

export const COMPOSE_HISTORY_STORAGE_KEY = 'cn-exam-studio-compose-rotation-v1';
const MAX_HISTORY_PAPERS = 12;

export function createEmptyComposeHistory(): ComposeRotationHistory {
  return {
    recentPapers: [],
    questionUsageCount: {},
    subtopicUsageCount: {},
    topicUsageCount: {},
    calcSubtopicUsageCount: {},
  };
}

export function loadComposeHistoryMap(): Record<string, ComposeRotationHistory> {
  try {
    const raw = window.localStorage.getItem(COMPOSE_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ComposeRotationHistory>;
  } catch {
    return {};
  }
}

export function saveComposeHistoryMap(map: Record<string, ComposeRotationHistory>): void {
  try {
    window.localStorage.setItem(COMPOSE_HISTORY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Purely return a new ComposeRotationHistory with `exam` appended to the front
 * (deduplicated by `seed` so clicking twice or re-hydrating never double-counts).
 */
export function recordComposedPaperInHistory(
  prev: ComposeRotationHistory | undefined,
  exam: ComposedExamResult,
): ComposeRotationHistory {
  const base = prev ?? createEmptyComposeHistory();
  if (exam.questions.length === 0) return base;
  if (base.recentPapers[0]?.seed === exam.seed) return base;

  const mcqTopicsSlice = exam.questionTopics.slice(0, exam.mcqCount);
  const calcTopicsSlice = exam.questionTopics.slice(exam.mcqCount);

  const entry: ComposeHistoryEntry = {
    seed: exam.seed,
    ts: Date.now(),
    questionKeys: exam.questions.map((q) => q.dedupeKey),
    mcqSubtopics: [...new Set(mcqTopicsSlice.map((t) => t.subtopicId))],
    mcqTopics: [...new Set(mcqTopicsSlice.map((t) => t.topicId))],
    calcSubtopics: [...new Set(calcTopicsSlice.map((t) => t.subtopicId))],
    calcTopics: [...new Set(calcTopicsSlice.map((t) => t.topicId))],
  };

  const recentPapers = [entry, ...base.recentPapers.filter((p) => p.seed !== exam.seed)].slice(
    0,
    MAX_HISTORY_PAPERS,
  );

  const questionUsageCount: Record<string, number> = { ...base.questionUsageCount };
  for (const k of entry.questionKeys) {
    questionUsageCount[k] = (questionUsageCount[k] ?? 0) + 1;
  }

  const subtopicUsageCount: Record<string, number> = { ...base.subtopicUsageCount };
  for (const t of exam.questionTopics) {
    subtopicUsageCount[t.subtopicId] = (subtopicUsageCount[t.subtopicId] ?? 0) + 1;
  }

  const topicUsageCount: Record<string, number> = { ...base.topicUsageCount };
  for (const t of exam.questionTopics) {
    topicUsageCount[t.topicId] = (topicUsageCount[t.topicId] ?? 0) + 1;
  }

  const calcSubtopicUsageCount: Record<string, number> = { ...base.calcSubtopicUsageCount };
  for (const t of calcTopicsSlice) {
    calcSubtopicUsageCount[t.subtopicId] = (calcSubtopicUsageCount[t.subtopicId] ?? 0) + 1;
  }

  return {
    recentPapers,
    questionUsageCount,
    subtopicUsageCount,
    topicUsageCount,
    calcSubtopicUsageCount,
  };
}

/** Mulberry32 deterministic PRNG so each composed paper stays stable until user clicks "重新组一套" */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** All syllabus chapters & restored extensions (Ch1–Ch6, Ch7–Ch9, 4.7–4.9, CDMA) are included */
const CALC_STRONG_RE =
  /计算|试求|求出|求得|多少|几片|片偏移|子网划分|子网掩码|VLSM|CIDR|聚合|合并网|最长前缀|前缀.*匹配|IPv6|零压缩|NAT|NAPT|多播|组播|VPN|MPLS|吞吐量|发送时延|传播时延|总时延|传输效率|波特率|码元速率|带宽|信噪比|奈氏|奈奎斯特|香农|曼彻斯特|CDMA|码片|规格化内积|CRC|模\s*2|余数|生成多项式|争用期|退避|最短帧长|碰撞域|交换表|RTO|RTT|cwnd|rwnd|swnd|ssthresh|慢启动|慢开始|拥塞窗口|可用窗口|发送窗口|序号|确认号|seq|ack|路由表.*更新|RIP|分片|DNS|域名解析|URL|HTTP|非持续|流水线|FTP|Socket|系统调用|RSA|公钥|私钥|数字签名|加密|防火墙|802\.11|CSMA\/CA|T4-02|T4-07|T4-15|T4-16|T4-32|T3-14|T5-12|T1-01|3-20|3-22/i;

const PURE_CONCEPT_ONLY_RE =
  /^(【名词解释】|简述|试述|什么是|比较.*异同|解释下列名词|名词解释)/;

/** True calculation / comprehensive protocol problem detector across all chapters (Ch1–Ch6 + Ch7–9/CDMA/4.7–4.9) */
export function isCalculationQuestion(q: MockQuestion): boolean {
  if (q.type !== '问答题') return false;
  if (q.options && q.options.length > 0) return false;
  const stem = q.stemMarkdown.trim();
  if (q.chapterId !== 'ch6' && PURE_CONCEPT_ONLY_RE.test(stem) && !/\d/.test(stem)) return false;

  if (
    q.sourceBankId?.startsWith('topic-') ||
    q.sourceBankId === 'kaoyan-408-big' ||
    q.sourceBankId === 'kaodian-2026' ||
    q.sourceBankId === 'ppt-06' ||
    q.sourceBankId === 'ppt-sup-79'
  ) {
    return CALC_STRONG_RE.test(stem) || /\d/.test(stem);
  }
  if (
    q.isRealExam &&
    q.relatedProblemId &&
    /calc|t\d{3}|shannon|frag|rip|cwnd|cidr|tcpseq|comp|cdma|ch6/i.test(q.relatedProblemId)
  ) {
    return true;
  }
  if (q.sourceBankId === 'kaoyan-sol-9ed') {
    return CALC_STRONG_RE.test(stem) && (/\d/.test(stem) || q.chapterId === 'ch6');
  }
  if (q.chapterId === 'ch6') {
    return CALC_STRONG_RE.test(stem) && stem.length >= 28;
  }
  return /\d/.test(stem) && CALC_STRONG_RE.test(stem) && stem.length >= 36;
}

/**
 * Fine-grained exam micro-topics across Ch1–Ch6 & Ch7–9 extensions used to guarantee:
 *   1. Intra-paper diversity (no two questions in the same paper test the exact same micro-skill when alternatives exist);
 *   2. Cross-paper rotation (each recompose rotates aggressively into micro-topics NOT tested in the previous paper(s)).
 */
interface MicroTopicRule {
  id: string;
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6';
  label: string;
  pattern: RegExp;
}

const MICRO_TOPIC_RULES: readonly MicroTopicRule[] = [
  // Ch1 (6 micro-topics)
  {
    id: 'ch1-encap-eff',
    chapterId: 'ch1',
    label: '封装开销与效率',
    pattern: /(T1-05|封装.*效率|首部开销|有效数据率|有效载荷占比)/i,
  },
  {
    id: 'ch1-bottleneck-tput',
    chapterId: 'ch1',
    label: '串行瓶颈吞吐量',
    pattern: /(T1-13|瓶颈|串行链路|多段链路.*吞吐|吞吐量.*最小|R_?1.*R_?2)/i,
  },
  {
    id: 'ch1-unit-conv',
    chapterId: 'ch1',
    label: '速率单位换算',
    pattern: /(GBps|Kbps|Mbps.*Gbps|字节.*比特|10\^6|10\^9|换算)/i,
  },
  {
    id: 'ch1-switching',
    chapterId: 'ch1',
    label: '电路/报文/分组交换',
    pattern: /(T1-01|T1-11|电路交换|报文交换|分组交换|存储转发|流水线|建立连接.*独占)/i,
  },
  {
    id: 'ch1-delay-bdp',
    chapterId: 'ch1',
    label: '四类时延与带宽积',
    pattern: /(T1-03|T1-07|发送时延|传播时延|排队时延|处理时延|时延带宽积|往返时间|RTT|总时延|基带总线)/i,
  },
  {
    id: 'ch1-layers-pdu',
    chapterId: 'ch1',
    label: '五层体系与PDU封装',
    pattern: /(五层|OSI|沙漏|PDU|封装.*转换|解封装|报文段.*分组.*帧|协议.*三要素|语法.*语义|对等实体)/i,
  },
  {
    id: 'ch1-edge-topo',
    chapterId: 'ch1',
    label: '边缘核心与网络拓扑',
    pattern: /(边缘部分|核心部分|P2P|C\/S|星形|总线型|环形|网状|局域网.*广域网|连通性|ISP)/i,
  },

  // Ch2 (7 micro-topics)
  {
    id: 'ch2-cdma',
    chapterId: 'ch2',
    label: 'CDMA码分多址与码片内积',
    pattern: /(CDMA|码分多址|码分复用|码片|规格化内积|正交码|2-16|tb-calc-t216|tb-calc-cdma)/i,
  },
  {
    id: 'ch2-manchester',
    chapterId: 'ch2',
    label: '曼彻斯特基带编码',
    pattern: /(曼彻斯特|差分曼彻斯特|不归零|NRZ|位周期|跳变|自同步)/i,
  },
  {
    id: 'ch2-nyquist',
    chapterId: 'ch2',
    label: '奈氏准则与多进制调制',
    pattern: /(T2-01|奈氏|奈奎斯特|码间串扰|码元速率|波特|16\s*级|16-QAM|多进制|2W\s*\\?log)/i,
  },
  {
    id: 'ch2-shannon-snr',
    chapterId: 'ch2',
    label: '香农公式与信噪比dB',
    pattern: /(T2-02|T2-03|香农|信噪比|S\/N|分贝|dB|高斯白噪声|W\s*\\?log|极限信息传输速率)/i,
  },
  {
    id: 'ch2-multiplexing',
    chapterId: 'ch2',
    label: '信道复用(FDM/TDM/OFDM)',
    pattern: /(频分复用|时分复用|统计时分|同步时分|异步时分|波分复用|OFDM|FDM|TDM|STDM|WDM|时隙)/i,
  },
  {
    id: 'ch2-media',
    chapterId: 'ch2',
    label: '双绞线/光纤/ISM媒体',
    pattern: /(双绞线|绞合线|同轴电缆|光纤|多模|单模|ISM|导引型|非导引型|100\s*m|550\s*m|5000\s*m)/i,
  },
  {
    id: 'ch2-duplex-props',
    chapterId: 'ch2',
    label: '物理层四特性与双工',
    pattern: /(机械特性|电气特性|功能特性|过程特性|单工|半双工|全双工|带通调制|ASK|FSK|PSK|DTE|DCE)/i,
  },

  // Ch3 (8 micro-topics)
  {
    id: 'ch3-crc',
    chapterId: 'ch3',
    label: 'CRC模2除与差错检测',
    pattern: /(T3-01|T3-02|CRC|循环冗余|生成多项式|模\s*2|FCS|帧检验序列|余数|无差错接受)/i,
  },
  {
    id: 'ch3-switch-learn',
    chapterId: 'ch3',
    label: '交换机自学习表',
    pattern: /(T3-15|自学习|交换表|有效时间|转发表.*MAC|丢弃该帧|泛洪|广播转发)/i,
  },
  {
    id: 'ch3-hub-switch-tput',
    chapterId: 'ch3',
    label: '集线器vs交换机吞吐/域',
    pattern: /(T3-12|T3-13|T3-14|集线器|碰撞域|冲突域|广播域|最大总吞吐量|三系|学院.*以太网|VLAN|802\.1Q|直通|生成树|STP)/i,
  },
  {
    id: 'ch3-csmacd-backoff',
    chapterId: 'ch3',
    label: 'CSMA/CD退避与时空节点',
    pattern: /(T3-07|T3-08|T3-09|3-22|退避|225\s*比特|48\s*比特|人为干扰|强化碰撞|帧间最小间隔|96\s*bit|r\s*=\s*100|819)/i,
  },
  {
    id: 'ch3-csmacd-minframe',
    chapterId: 'ch3',
    label: 'CSMA/CD争用期与最短帧',
    pattern: /(T3-06|3-20|争用期|51\.2|最短有效帧|最小帧长|64\s*字节|512\s*bit|576\s*bit|5-4-3|2\\?tau)/i,
  },
  {
    id: 'ch3-highspeed-eth',
    chapterId: 'ch3',
    label: '高速以太网与极限利用率',
    pattern: /(100BASE|1000BASE|10GbE|载波延伸|分组突发|极限信道利用率|S_?\{?\\?max\}?|1\s*\/\s*\(1\s*\+\s*a\)|吉比特)/i,
  },
  {
    id: 'ch3-ppp',
    chapterId: 'ch3',
    label: 'PPP协议与拨号接入',
    pattern: /(PPP|点对点|LCP|NCP|0x7E|7E|拨号|PPPoE|零比特填充)/i,
  },
  {
    id: 'ch3-framing-mac',
    chapterId: 'ch3',
    label: '成帧透明传输与网卡MAC帧',
    pattern: /(三个基本问题|封装成帧|透明传输|SOH|EOT|ESC|字节填充|适配器|网卡|前同步码|帧开始定界符|以太网\s*V2|46.*1500)/i,
  },

  // Ch4 (13 micro-topics, ordered from most specific mechanism to general)
  {
    id: 'ch4-nat-vpn-multicast',
    chapterId: 'ch4',
    label: 'NAT/VPN、IP多播与MPLS/SDN',
    pattern: /(NAT|NAPT|网络地址转换|VPN|虚拟专用网|多播|组播|IGMP|MPLS|SDN|软件定义网络|OpenFlow|RFC1918|私用地址|专用地址)/i,
  },
  {
    id: 'ch4-ipv6',
    chapterId: 'ch4',
    label: 'IPv6首部零压缩与过渡',
    pattern: /(T4-32|IPv6|零压缩|128\s*位|双协议栈|隧道技术|40\s*字节.*首部|任播)/i,
  },
  {
    id: 'ch4-rip-dv',
    chapterId: 'ch4',
    label: 'RIP距离向量与表更新',
    pattern: /(T4-37|RIP\b|距离向量|16\s*表示不可达|坏消息|30\s*秒|180\s*秒|R6.*R4|路由器\s*B.*C)/i,
  },
  {
    id: 'ch4-ospf-bgp',
    chapterId: 'ch4',
    label: 'OSPF链路状态与BGP',
    pattern: /(OSPF|链路状态|Dijkstra|洪泛法|BGP|路径向量|自治系统|协议号\s*89|TCP\s*179)/i,
  },
  {
    id: 'ch4-ip-frag',
    chapterId: 'ch4',
    label: 'IPv4分片与片偏移',
    pattern: /(T4-24|分片|片偏移|MTU|MF\s*=|DF\s*=|1480|776|3820|4000\s*字节)/i,
  },
  {
    id: 'ch4-vlsm',
    chapterId: 'ch4',
    label: 'VLSM变长子网划分',
    pattern: /(T4-04|T4-05|T4-16|VLSM|变长子网|划分子网|222\.23\.12|30\.138\.118|14\.24\.74|192\.77\.33|办公楼.*26)/i,
  },
  {
    id: 'ch4-route-agg',
    chapterId: 'ch4',
    label: '路由聚合与构造超网',
    pattern: /(T4-02|T4-13|路由聚合|超网|合并网|公共前缀|边界聚合|连续.*地址段)/i,
  },
  {
    id: 'ch4-lpm-forward',
    chapterId: 'ch4',
    label: '最长前缀匹配与转发表',
    pattern: /(T4-07|T4-25|T4-27|最长前缀|前缀.*匹配|转发表|145\.13\.0\.0|默认路由|0\.0\.0\.0\/0|特定主机路由|按位\s*AND|分组转发算法)/i,
  },
  {
    id: 'ch4-cidr-block',
    chapterId: 'ch4',
    label: 'CIDR地址块与起止地址',
    pattern: /(T4-14|T4-15|140\.120\.84|\/27|\/20|CIDR.*地址块|起止地址|地址掩码|斜线记法|等效\s*C\s*类|子网掩码)/i,
  },
  {
    id: 'ch4-ip-mac-arp',
    chapterId: 'ch4',
    label: 'IP/MAC逐跳交互与ARP',
    pattern: /(ARP|地址解析|硬件地址|逐跳.*MAC|IP.*MAC|高速缓存|默认网关.*MAC)/i,
  },
  {
    id: 'ch4-icmp',
    chapterId: 'ch4',
    label: 'ICMP差错与ping/traceroute',
    pattern: /(ICMP|差错报告|询问报文|终点不可达|时间超过|PING|traceroute)/i,
  },
  {
    id: 'ch4-ipv4-hdr-ttl',
    chapterId: 'ch4',
    label: 'IPv4首部字段与TTL检验和',
    pattern: /(T4-19|IPv4\s*首部|IP\s*数据报.*首部|首部长度.*4|TTL|生存时间|首部检验和|协议字段)/i,
  },
  {
    id: 'ch4-campus-ipclass',
    chapterId: 'ch4',
    label: '分类IP/特殊地址与校园组网',
    pattern: /(A\s*类|B\s*类|C\s*类|D\s*类|127\.|校园网|综合拓扑|三层交换机|工作站.*网关|私用地址)/i,
  },

  // Ch5 (9 micro-topics, ordered from most specific protocol/state to general)
  {
    id: 'ch5-fsm-handshake',
    chapterId: 'ch5',
    label: '三次握手/四次挥手与状态机',
    pattern: /(T5-34|三次握手|三报文握手|四次挥手|四报文握手|连接建立|连接释放|半关闭|2MSL|TIME-WAIT|CLOSE-WAIT|SYN-RCVD|FIN-WAIT|有限状态机|已失效的连接请求)/i,
  },
  {
    id: 'ch5-rto-rtts',
    chapterId: 'ch5',
    label: 'TCP超时重传RTO与Karn',
    pattern: /(T5-12|T5-13|RTO|RTT_?S|RTT_?D|加权平均|Karn|超时重传时间|1\.5\s*s)/i,
  },
  {
    id: 'ch5-slowstart-eff',
    chapterId: 'ch5',
    label: 'TCP慢启动传输效率',
    pattern: /(T5-14|10\s*MB|慢启动.*传送|慢开始.*效率|所需\s*RTT)/i,
  },
  {
    id: 'ch5-cwnd-congestion',
    chapterId: 'ch5',
    label: 'TCP拥塞控制cwnd演化',
    pattern: /(T5-17|cwnd|ssthresh|拥塞窗口|拥塞避免|快重传|快恢复|3-ACK|三个.*重复|AIMD|拥塞控制|慢开始)/i,
  },
  {
    id: 'ch5-stopwait-arq',
    chapterId: 'ch5',
    label: '停止等待与连续ARQ',
    pattern: /(停止等待|连续\s*ARQ|GBN|回退\s*N|选择重传|SR\b|确认丢失|确认迟到)/i,
  },
  {
    id: 'ch5-udp-ports',
    chapterId: 'ch5',
    label: 'UDP特性、端口号与复用分用',
    pattern: /(UDP|用户数据报|面向报文|8\s*字节.*首部|端口号|熟知端口|套接字|socket|复用.*分用)/i,
  },
  {
    id: 'ch5-swnd-flow',
    chapterId: 'ch5',
    label: 'TCP发送/可用窗口与流量控制',
    pattern: /(T5-32|发送窗口|可用窗口|接收窗口|rwnd|swnd|滑动窗口|流量控制|零窗口|持续计时器|发送缓冲区)/i,
  },
  {
    id: 'ch5-tcp-header',
    chapterId: 'ch5',
    label: 'TCP首部字段与面向字节流',
    pattern: /(TCP\s*首部|面向字节流|数据偏移|URG|PSH|RST|MSS|窗口扩大|伪首部|65535)/i,
  },
  {
    id: 'ch5-tcp-seq-ack',
    chapterId: 'ch5',
    label: 'TCP序号seq与确认号ack',
    pattern: /(TCPSEQ|序号.*确认号|确认号.*序号|seq\s*[=＝]|ack\s*[=＝]|失序|累积确认|SACK|序号回绕|报文段序号)/i,
  },

  // Ch6 & Ch7-9 Extensions (6 micro-topics)
  {
    id: 'ch6-dns',
    chapterId: 'ch6',
    label: 'DNS域名系统与递归迭代查询',
    pattern: /(DNS|域名系统|域名服务器|根域名|顶级域名|权限域名|本地域名|递归查询|迭代查询|高速缓存.*域名)/i,
  },
  {
    id: 'ch6-http-www',
    chapterId: 'ch6',
    label: 'HTTP持续流水线、代理与Cookie',
    pattern: /(HTTP|HTTPS|WWW|万维网|URL|URI|非持续|持续连接|流水线|代理服务器|Web缓存|Cookie|Session|状态码|静态.*动态.*活动|浏览器)/i,
  },
  {
    id: 'ch6-ftp-mail-socket',
    chapterId: 'ch6',
    label: 'FTP双连接、电子邮件与Socket',
    pattern: /(FTP|TFTP|SMTP|POP3|IMAP|MIME|电子邮件|邮件|Socket|系统调用|控制连接|数据连接)/i,
  },
  {
    id: 'ch6-dhcp-snmp-p2p',
    chapterId: 'ch6',
    label: 'DHCP、SNMP网管与P2P',
    pattern: /(DHCP|动态主机配置|SNMP|网络管理|MIB|ASN\.1|Telnet|SSH|P2P|BitTorrent)/i,
  },
  {
    id: 'ch6-security',
    chapterId: 'ch6',
    label: '网络安全、密码体制与防火墙',
    pattern: /(网络安全|防火墙|对称密钥|公钥|私钥|非对称|RSA|DES|AES|数字签名|报文摘要|MD5|SHA|CA|数字证书|PKI|SSL|TLS|IPsec|PGP|DoS|DDoS|入侵检测|密钥)/i,
  },
  {
    id: 'ch6-wireless-media',
    chapterId: 'ch6',
    label: '802.11无线CSMA/CA、移动IP与多媒体QoS',
    pattern: /(802\.11|802\.15|WLAN|Wi-Fi|WiFi|CSMA\/CA|RTS|CTS|隐蔽站|暴露站|无线|蓝牙|ZigBee|蜂窝|移动IP|归属代理|外地代理|转交地址|自组网络|Ad Hoc|AP\b|BSS|ESS|多媒体|音频|视频|流媒体|RTP|RTCP|RTSP|SIP|H\.323|VoIP|QoS|服务质量|IntServ|DiffServ|漏桶|令牌桶|排队)/i,
  },
];

/** Canonical fallback mapping from Level-A taxonomy node -> canonical Level-B micro-topic */
const TAXONOMY_TO_CANONICAL_SUBTOPIC: Record<string, { id: string; label: string }> = {
  'ch1-edge-core': { id: 'ch1-edge-topo', label: '边缘核心与网络拓扑' },
  'ch1-topo-types': { id: 'ch1-edge-topo', label: '边缘核心与网络拓扑' },
  'ch1-switching': { id: 'ch1-switching', label: '电路/报文/分组交换' },
  'ch1-metrics-delay': { id: 'ch1-delay-bdp', label: '四类时延与带宽积' },
  'ch1-layers-pdu': { id: 'ch1-layers-pdu', label: '五层体系与PDU封装' },
  'ch2-channel-duplex': { id: 'ch2-duplex-props', label: '物理层四特性与双工' },
  'ch2-coding': { id: 'ch2-manchester', label: '曼彻斯特基带编码' },
  'ch2-nyquist-shannon': { id: 'ch2-shannon-snr', label: '香农公式与信噪比dB' },
  'ch2-media': { id: 'ch2-media', label: '双绞线/光纤/ISM媒体' },
  'ch2-multiplexing': { id: 'ch2-multiplexing', label: '信道复用(FDM/TDM/OFDM)' },
  'ch3-framing-transp': { id: 'ch3-framing-mac', label: '成帧透明传输与网卡MAC帧' },
  'ch3-nic-mac': { id: 'ch3-framing-mac', label: '成帧透明传输与网卡MAC帧' },
  'ch3-crc': { id: 'ch3-crc', label: 'CRC模2除与差错检测' },
  'ch3-ppp': { id: 'ch3-ppp', label: 'PPP协议与拨号接入' },
  'ch3-csmacd': { id: 'ch3-csmacd-minframe', label: 'CSMA/CD争用期与最短帧' },
  'ch3-hub-switch-vlan': { id: 'ch3-hub-switch-tput', label: '集线器vs交换机吞吐/域' },
  'ch4-ip-cidr-subnet': { id: 'ch4-cidr-block', label: 'CIDR地址块与起止地址' },
  'ch4-ip-mac-arp': { id: 'ch4-ip-mac-arp', label: 'IP/MAC逐跳交互与ARP' },
  'ch4-ipv4-hdr-frag': { id: 'ch4-ipv4-hdr-ttl', label: 'IPv4首部字段与TTL检验和' },
  'ch4-forwarding-lpm': { id: 'ch4-lpm-forward', label: '最长前缀匹配与转发表' },
  'ch4-icmp-ipv6': { id: 'ch4-icmp', label: 'ICMP差错与ping/traceroute' },
  'ch4-routing-rip-ospf-bgp': { id: 'ch4-rip-dv', label: 'RIP距离向量与表更新' },
  'ch5-udp-port-socket': { id: 'ch5-udp-ports', label: 'UDP特性、端口号与复用分用' },
  'ch5-tcp-header-seq': { id: 'ch5-tcp-header', label: 'TCP首部字段与面向字节流' },
  'ch5-tcp-arq-rto': { id: 'ch5-stopwait-arq', label: '停止等待与连续ARQ' },
  'ch5-tcp-handshake-fsm': { id: 'ch5-fsm-handshake', label: '三次握手/四次挥手与状态机' },
  'ch5-tcp-wnd-congestion': { id: 'ch5-cwnd-congestion', label: 'TCP拥塞控制cwnd演化' },
  'ch4-router-nat-vpn': { id: 'ch4-nat-vpn-multicast', label: 'NAT/VPN、IP多播与MPLS/SDN' },
  'ch6-dns-ftp': { id: 'ch6-dns', label: 'DNS域名系统与递归迭代查询' },
  'ch6-www-http': { id: 'ch6-http-www', label: 'HTTP持续流水线、代理与Cookie' },
  'ch6-mail-dhcp-snmp': { id: 'ch6-ftp-mail-socket', label: 'FTP双连接、电子邮件与Socket' },
  'ch6-security': { id: 'ch6-security', label: '网络安全、密码体制与防火墙' },
  'ch6-multimedia-qos': { id: 'ch6-wireless-media', label: '802.11无线CSMA/CA、移动IP与多媒体QoS' },
  'ch6-wireless-mobile': { id: 'ch6-wireless-media', label: '802.11无线CSMA/CA、移动IP与多媒体QoS' },
};

const CHAPTER_FALLBACK_SUBTOPIC: Record<string, { id: string; label: string }> = {
  ch1: { id: 'ch1-edge-topo', label: '边缘核心与网络拓扑' },
  ch2: { id: 'ch2-duplex-props', label: '物理层四特性与双工' },
  ch3: { id: 'ch3-framing-mac', label: '成帧透明传输与网卡MAC帧' },
  ch4: { id: 'ch4-campus-ipclass', label: '分类IP/特殊地址与校园组网' },
  ch5: { id: 'ch5-udp-ports', label: 'UDP特性、端口号与复用分用' },
  ch6: { id: 'ch6-http-www', label: 'HTTP持续流水线、代理与Cookie' },
};

/**
 * Compute a stable 2-level knowledge-point tag (Level-A taxonomy node + canonical Level-B micro-topic)
 * using stem + source metadata first (never letting distractor option keywords hijack the topic).
 */
export function getQuestionTopicTag(
  q: MockQuestion,
  cache?: Map<string, QuestionTopicTag>,
): QuestionTopicTag {
  const cached = cache?.get(q.dedupeKey);
  if (cached) return cached;

  const profile = classifyMcq(q);
  const topicId = profile.categories[0] ?? `${q.chapterId}-general`;
  const topicLabel = profile.categoryLabels[0] ?? `${q.chapterId.toUpperCase()} 综合考点`;

  // Primary probe: stem + metadata ONLY (avoids distractor options causing cross-topic noise)
  const stemProbe = [
    q.id,
    q.relatedProblemId ?? '',
    q.sourceLabel ?? '',
    q.searchKeyword ?? '',
    q.stemMarkdown,
  ].join(' ');

  let subtopicId = '';
  let subtopicLabel = '';

  // Pass 1: Same-chapter micro-topic match on stem + metadata
  for (const rule of MICRO_TOPIC_RULES) {
    if (rule.chapterId === q.chapterId && rule.pattern.test(stemProbe)) {
      subtopicId = rule.id;
      subtopicLabel = rule.label;
      break;
    }
  }

  // Pass 2: Same-chapter micro-topic match including options (for short stems like "下列说法正确的是")
  if (!subtopicId && q.options.length > 0) {
    const withOptions = `${stemProbe} ${q.options.map((o) => o.text).join(' ')}`;
    for (const rule of MICRO_TOPIC_RULES) {
      if (rule.chapterId === q.chapterId && rule.pattern.test(withOptions)) {
        subtopicId = rule.id;
        subtopicLabel = rule.label;
        break;
      }
    }
  }

  // Pass 3: Canonical taxonomy node fallback (strictly within same chapter's micro-topic namespace)
  if (!subtopicId) {
    const sameChapterMapped = topicId.startsWith(`${q.chapterId}-`)
      ? TAXONOMY_TO_CANONICAL_SUBTOPIC[topicId]
      : undefined;
    const mapped = sameChapterMapped ?? CHAPTER_FALLBACK_SUBTOPIC[q.chapterId];
    if (mapped) {
      subtopicId = mapped.id;
      subtopicLabel = mapped.label;
    } else {
      subtopicId = topicId;
      subtopicLabel = topicLabel;
    }
  }

  const tag: QuestionTopicTag = { topicId, topicLabel, subtopicId, subtopicLabel };
  cache?.set(q.dedupeKey, tag);
  return tag;
}

function getCalcPriorityTier(
  q: MockQuestion,
  preset: ComposePreset,
  practiceState: MockPracticeState,
): number {
  const isWrong = practiceState.selfRatings[q.dedupeKey] === 'missed';
  const isUnseen = !practiceState.doneKeys[q.dedupeKey];
  const isTopicOrReal =
    Boolean(q.sourceBankId?.startsWith('topic-')) ||
    q.sourceBankId === 'kaoyan-408-big' ||
    q.sourceBankId === 'kaodian-2026' ||
    Boolean(q.isRealExam);
  const isSol9 = q.sourceBankId === 'kaoyan-sol-9ed';

  if (preset === 'unseen') {
    if (isWrong) return 0;
    if (isUnseen && isTopicOrReal) return 1;
    if (isUnseen) return 2;
    return 3;
  }
  if (preset === 'highfreq') {
    if (isTopicOrReal) return 0;
    if (isSol9 || q.freq >= 2) return 1;
    return 2;
  }
  if (isTopicOrReal) return 0;
  if (isSol9) return 1;
  return 2;
}

function getMcqPriorityTier(
  q: MockQuestion,
  preset: ComposePreset,
  practiceState: MockPracticeState,
): number {
  const hist = practiceState.attemptHistory[q.dedupeKey];
  const isWrong = hist && hist.length > 0 && hist[0].isCorrect === false;
  const isUnseen = !practiceState.doneKeys[q.dedupeKey];
  const isHighYield =
    q.sourceBankId === 'kaodian-2026' ||
    q.sourceBankId === 'kaoyan-408-mcq' ||
    Boolean(q.sourceBankId?.startsWith('topic-')) ||
    q.freq >= 2 ||
    Boolean(q.isRealExam);

  if (preset === 'unseen') {
    if (isWrong) return 0;
    if (isUnseen && isHighYield) return 1;
    if (isUnseen) return 2;
    return 3;
  }
  if (preset === 'highfreq') {
    if (
      q.sourceBankId === 'kaodian-2026' ||
      q.sourceBankId === 'kaoyan-408-mcq' ||
      q.sourceBankId?.startsWith('topic-')
    ) {
      return 0;
    }
    if (q.freq >= 2 || q.isRealExam) return 1;
    return 2;
  }
  return isHighYield ? 0 : 1;
}

interface DiversityPickContext {
  kind: 'mcq' | 'calc';
  history: ComposeRotationHistory;
  topicCache: Map<string, QuestionTopicTag>;
  usedDedupe: Set<string>;
  paperSubtopicCounts: Map<string, number>;
  paperTopicCounts: Map<string, number>;
  prevPaperKeys: Set<string>;
  prev2PaperKeys: Set<string>;
  prev3PaperKeys: Set<string>;
  prevMcqSubtopics: Set<string>;
  prev2McqSubtopics: Set<string>;
  prevCalcSubtopics: Set<string>;
  prev2CalcSubtopics: Set<string>;
  prevTopics: Set<string>;
  prevCalcTopics: Set<string>;
}

/**
 * Greedy diversity-maximizing selector:
 * Picks `count` questions one by one, minimizing a composite penalty that enforces:
 *   1) Cross-paper exact question avoidance (never repeat questions from the previous paper unless exhausted);
 *   2) Cross-paper knowledge-point rotation (strongly prefers subtopics & topics absent from recent papers);
 *   3) Intra-paper spread (maximizes distinct micro-topics inside the same paper);
 *   4) Preset tier preference (balanced / highfreq / unseen) + seeded tie-break noise.
 */
function pickDiverseQuestions(
  candidates: MockQuestion[],
  count: number,
  tierFn: (q: MockQuestion) => number,
  rand: () => number,
  ctx: DiversityPickContext,
): MockQuestion[] {
  const available = candidates.filter((q) => !ctx.usedDedupe.has(q.dedupeKey));
  if (available.length === 0 || count <= 0) return [];

  // Assign stable seeded jitter once per candidate so tie-breaking is reproducible
  const jitter = new Map<string, number>();
  for (const q of available) {
    jitter.set(q.dedupeKey, rand() * 8);
  }

  const picked: MockQuestion[] = [];
  const isCalc = ctx.kind === 'calc';

  for (let step = 0; step < count; step += 1) {
    let bestQ: MockQuestion | null = null;
    let bestScore = Infinity;

    for (const q of available) {
      if (ctx.usedDedupe.has(q.dedupeKey)) continue;
      const tag = getQuestionTopicTag(q, ctx.topicCache);
      let penalty = 0;

      // 1. Exact question recency & cumulative repetition penalty
      if (ctx.prevPaperKeys.has(q.dedupeKey)) penalty += 1400;
      else if (ctx.prev2PaperKeys.has(q.dedupeKey)) penalty += 520;
      else if (ctx.prev3PaperKeys.has(q.dedupeKey)) penalty += 220;
      penalty += (ctx.history.questionUsageCount[q.dedupeKey] ?? 0) * 75;

      // 2. Cross-paper knowledge-point rotation penalty (core user requirement!)
      if (isCalc) {
        if (ctx.prevCalcSubtopics.has(tag.subtopicId)) penalty += 900;
        else if (ctx.prev2CalcSubtopics.has(tag.subtopicId)) penalty += 360;
        if (ctx.prevMcqSubtopics.has(tag.subtopicId)) penalty += 150;
        if (ctx.prevCalcTopics.has(tag.topicId)) penalty += 420;
        penalty += (ctx.history.calcSubtopicUsageCount[tag.subtopicId] ?? 0) * 120;
      } else {
        if (ctx.prevMcqSubtopics.has(tag.subtopicId)) penalty += 360;
        else if (ctx.prev2McqSubtopics.has(tag.subtopicId)) penalty += 140;
        if (ctx.prevCalcSubtopics.has(tag.subtopicId)) penalty += 140;
        if (ctx.prevTopics.has(tag.topicId)) penalty += 110;
        penalty += (ctx.history.subtopicUsageCount[tag.subtopicId] ?? 0) * 65;
        penalty += (ctx.history.topicUsageCount[tag.topicId] ?? 0) * 24;
      }

      // 3. Intra-paper knowledge-point diversity penalty
      const inPaperSub = ctx.paperSubtopicCounts.get(tag.subtopicId) ?? 0;
      const inPaperTop = ctx.paperTopicCounts.get(tag.topicId) ?? 0;
      if (isCalc) {
        // Calculations should avoid duplicating already-selected calc micro-topics (and lightly avoid MCQ subtopics)
        penalty += inPaperSub * 220;
        penalty += inPaperTop * 60;
      } else {
        penalty += inPaperSub * 560;
        penalty += inPaperTop * 165;
      }

      // 4. Preset priority tier (gentle weight so knowledge-point rotation always takes precedence)
      penalty += tierFn(q) * 32;

      // 5. Deterministic seeded tie-breaker
      penalty += jitter.get(q.dedupeKey) ?? 0;

      if (penalty < bestScore) {
        bestScore = penalty;
        bestQ = q;
      }
    }

    if (!bestQ) break;
    ctx.usedDedupe.add(bestQ.dedupeKey);
    const chosenTag = getQuestionTopicTag(bestQ, ctx.topicCache);
    ctx.paperSubtopicCounts.set(
      chosenTag.subtopicId,
      (ctx.paperSubtopicCounts.get(chosenTag.subtopicId) ?? 0) + 1,
    );
    ctx.paperTopicCounts.set(
      chosenTag.topicId,
      (ctx.paperTopicCounts.get(chosenTag.topicId) ?? 0) + 1,
    );
    picked.push(bestQ);
  }

  return picked;
}

/**
 * Compose a unified 100-point final exam paper with cross-paper knowledge-point rotation:
 *   Part I:  20 single-choice MCQs × 2 pts = 40 pts (stratified Ch1:2, Ch2:3, Ch3:3, Ch4:5, Ch5:4, Ch6+:3)
 *   Part II:  6 calculation/comprehensive problems × 10 pts = 60 pts (all 6 domains: Ch1, Ch2, Ch3, Ch4, Ch5, Ch6+)
 */
export function composeStandardExam(
  allQuestions: MockQuestion[],
  preset: ComposePreset,
  seed: number,
  practiceState: MockPracticeState,
  rotationHistory?: ComposeRotationHistory,
): ComposedExamResult {
  const rand = mulberry32(seed);
  const history = rotationHistory ?? createEmptyComposeHistory();
  const topicCache = new Map<string, QuestionTopicTag>();

  // Deduplicate source pool while preferring richer curated versions (all chapters Ch1–Ch6 & Ch7–9 included)
  const dedupeMap = new Map<string, MockQuestion>();
  for (const q of allQuestions) {
    const prev = dedupeMap.get(q.dedupeKey);
    if (!prev) {
      dedupeMap.set(q.dedupeKey, q);
    } else {
      const prevCurated =
        prev.sourceBankId?.startsWith('topic-') ||
        prev.isRealExam ||
        prev.sourceBankId?.startsWith('kaoyan-') ||
        prev.sourceBankId === 'kaodian-2026';
      const curCurated =
        q.sourceBankId?.startsWith('topic-') ||
        q.isRealExam ||
        q.sourceBankId?.startsWith('kaoyan-') ||
        q.sourceBankId === 'kaodian-2026';
      if (curCurated && !prevCurated) {
        dedupeMap.set(q.dedupeKey, q);
      }
    }
  }
  const pool = [...dedupeMap.values()];

  const prevPaper = history.recentPapers[0];
  const prev2Paper = history.recentPapers[1];
  const prev3Paper = history.recentPapers[2];

  const usedDedupe = new Set<string>();
  const paperSubtopicCounts = new Map<string, number>();
  const paperTopicCounts = new Map<string, number>();

  const baseCtx: Omit<DiversityPickContext, 'kind'> = {
    history,
    topicCache,
    usedDedupe,
    paperSubtopicCounts,
    paperTopicCounts,
    prevPaperKeys: new Set(prevPaper?.questionKeys ?? []),
    prev2PaperKeys: new Set(prev2Paper?.questionKeys ?? []),
    prev3PaperKeys: new Set(prev3Paper?.questionKeys ?? []),
    prevMcqSubtopics: new Set(prevPaper?.mcqSubtopics ?? []),
    prev2McqSubtopics: new Set(prev2Paper?.mcqSubtopics ?? []),
    prevCalcSubtopics: new Set(prevPaper?.calcSubtopics ?? []),
    prev2CalcSubtopics: new Set(prev2Paper?.calcSubtopics ?? []),
    prevTopics: new Set(prevPaper?.mcqTopics ?? []),
    prevCalcTopics: new Set(prevPaper?.calcTopics ?? []),
  };

  // 1. Part I: 20 Single-Choice MCQs (2 pts each = 40 pts) with strict intra + cross-paper topic diversity
  const allMcqs = pool.filter(
    (q) =>
      q.type === '单选题' &&
      q.answerKeys &&
      q.answerKeys.length === 1 &&
      q.options.length >= 4,
  );
  const mcqQuotas: Array<[string, number]> = [
    ['ch1', 2],
    ['ch2', 3],
    ['ch3', 3],
    ['ch4', 5],
    ['ch5', 4],
    ['ch6', 3],
  ];
  const mcqCtx: DiversityPickContext = { ...baseCtx, kind: 'mcq' };
  const pickedMcqs: MockQuestion[] = [];
  for (const [ch, need] of mcqQuotas) {
    const chPool = allMcqs.filter((q) => q.chapterId === ch);
    pickedMcqs.push(
      ...pickDiverseQuestions(
        chPool,
        need,
        (q) => getMcqPriorityTier(q, preset, practiceState),
        rand,
        mcqCtx,
      ),
    );
  }
  if (pickedMcqs.length < EXAM_MCQ_COUNT) {
    pickedMcqs.push(
      ...pickDiverseQuestions(
        allMcqs,
        EXAM_MCQ_COUNT - pickedMcqs.length,
        (q) => getMcqPriorityTier(q, preset, practiceState),
        rand,
        mcqCtx,
      ),
    );
  }
  const chOrder: Record<string, number> = { ch1: 1, ch2: 2, ch3: 3, ch4: 4, ch5: 5, ch6: 6 };
  pickedMcqs.sort((a, b) => (chOrder[a.chapterId] ?? 9) - (chOrder[b.chapterId] ?? 9));

  // 2. Part II: 6 Calculation/Comprehensive Problems (10 pts each = 60 pts) across Ch1–Ch6+ with cross-paper rotation
  const allCalcs = pool.filter(isCalculationQuestion);
  const calcCtx: DiversityPickContext = { ...baseCtx, kind: 'calc' };

  const slotFilters: Array<(q: MockQuestion) => boolean> = [
    // Q21: Ch1 Bandwidth / Delay / Pipeline / Throughput / Encapsulation
    (q) => q.chapterId === 'ch1',
    // Q22: Ch2 Nyquist / Shannon / Manchester / CDMA
    (q) => q.chapterId === 'ch2',
    // Q23: Ch3 CRC / CSMA-CD / Hub vs Switch / Self-learning
    (q) => q.chapterId === 'ch3',
    // Q24: Ch4 — IPv4 Fragmentation / Subnetting / VLSM / CIDR / Route Aggregation / RIP / IPv6 / NAT / VPN
    (q) => q.chapterId === 'ch4',
    // Q25: Ch5 — TCP Seq/Ack / rwnd / cwnd / RTO / Karn / Slow-start / FSM
    (q) => q.chapterId === 'ch5',
    // Q26: Ch6 & Extensions — DNS / HTTP / FTP / Socket / Security / Wireless / Multimedia
    (q) => q.chapterId === 'ch6',
  ];

  const pickedCalcs: MockQuestion[] = [];
  for (const pred of slotFilters) {
    const sub = allCalcs.filter(pred);
    const chosen = pickDiverseQuestions(
      sub,
      1,
      (q) => getCalcPriorityTier(q, preset, practiceState),
      rand,
      calcCtx,
    );
    if (chosen.length > 0) {
      pickedCalcs.push(chosen[0]);
    }
  }
  if (pickedCalcs.length < EXAM_CALC_COUNT) {
    pickedCalcs.push(
      ...pickDiverseQuestions(
        allCalcs,
        EXAM_CALC_COUNT - pickedCalcs.length,
        (q) => getCalcPriorityTier(q, preset, practiceState),
        rand,
        calcCtx,
      ),
    );
  }

  const slotLabels = [
    '第1章 带宽/时延/吞吐计算',
    '第2章 奈氏/香农/曼码/CDMA计算',
    '第3章 CRC/CSMA-CD/交换机计算',
    '第4章 IP分片/子网/路由/IPv6/NAT计算',
    '第5章 TCP窗口/拥塞/RTO计算',
    '第6章 应用层与安全/无线综合题',
  ];

  const finalMcqs = pickedMcqs.slice(0, EXAM_MCQ_COUNT);
  const finalCalcs = pickedCalcs.slice(0, EXAM_CALC_COUNT);

  const mcqTags = finalMcqs.map((q) => getQuestionTopicTag(q, topicCache));
  const calcTagsRaw = finalCalcs.map((q) => getQuestionTopicTag(q, topicCache));
  const questionTopics: QuestionTopicTag[] = [...mcqTags, ...calcTagsRaw];

  const composedMcqs: MockQuestion[] = finalMcqs.map((q, idx) => {
    const tag = mcqTags[idx];
    return {
      ...q,
      id: `COMP-${seed}-M${String(idx + 1).padStart(2, '0')}`,
      paperId: -500,
      num: idx + 1,
      score: `${EXAM_MCQ_SCORE}分`,
      sourceLabel: `标准组卷 · 选择第 ${idx + 1} 题 · ${tag.subtopicLabel}`,
    };
  });

  const composedCalcs: MockQuestion[] = finalCalcs.map((q, idx) => {
    const tag = calcTagsRaw[idx];
    return {
      ...q,
      id: `COMP-${seed}-C${String(idx + 1).padStart(2, '0')}`,
      paperId: -500,
      num: EXAM_MCQ_COUNT + idx + 1,
      score: `${EXAM_CALC_SCORE}分`,
      sourceLabel: `标准组卷 · 计算第 ${idx + 1} 题 · ${tag.subtopicLabel || slotLabels[idx] || '综合计算'}`,
    };
  });

  // Build transparent diversity telemetry for UI
  const poolSubtopics = new Set<string>();
  for (const q of allMcqs) poolSubtopics.add(getQuestionTopicTag(q, topicCache).subtopicId);
  for (const q of allCalcs) poolSubtopics.add(getQuestionTopicTag(q, topicCache).subtopicId);

  const curSubtopics = new Set(questionTopics.map((t) => t.subtopicId));
  const curTopics = new Set(questionTopics.map((t) => t.topicId));
  const cumulativeSubtopics = new Set<string>([
    ...Object.keys(history.subtopicUsageCount),
    ...curSubtopics,
  ]);

  const prevAllSubtopics = prevPaper
    ? new Set([...prevPaper.mcqSubtopics, ...prevPaper.calcSubtopics])
    : null;

  let vsPrev: ComposeDiversityReport['vsPrev'] = null;
  if (prevPaper) {
    const allComposed = [...composedMcqs, ...composedCalcs];
    const freshQuestions = allComposed.filter(
      (q) => !baseCtx.prevPaperKeys.has(q.dedupeKey),
    ).length;
    const freshMcqSubtopics = mcqTags.filter(
      (t) => !baseCtx.prevMcqSubtopics.has(t.subtopicId),
    ).length;
    const freshCalcSubtopics = calcTagsRaw.filter(
      (t) => !baseCtx.prevCalcSubtopics.has(t.subtopicId),
    ).length;
    const curUniqueSubs = [...curSubtopics];
    const novelUniqueSubs = prevAllSubtopics
      ? curUniqueSubs.filter((id) => !prevAllSubtopics.has(id)).length
      : curUniqueSubs.length;
    const subtopicNoveltyPct =
      curUniqueSubs.length > 0 ? Math.round((novelUniqueSubs / curUniqueSubs.length) * 100) : 100;

    vsPrev = {
      prevSeed: prevPaper.seed,
      freshQuestions,
      totalQuestions: allComposed.length,
      freshMcqSubtopics,
      totalMcqs: composedMcqs.length,
      freshCalcSubtopics,
      totalCalcs: composedCalcs.length,
      subtopicNoveltyPct,
    };
  }

  const mcqCountBySub = new Map<string, { label: string; count: number }>();
  for (const t of mcqTags) {
    const cur = mcqCountBySub.get(t.subtopicId);
    if (cur) cur.count += 1;
    else mcqCountBySub.set(t.subtopicId, { label: t.subtopicLabel, count: 1 });
  }

  const diversity: ComposeDiversityReport = {
    uniqueSubtopicCount: curSubtopics.size,
    uniqueTopicCount: curTopics.size,
    poolSubtopicTotal: poolSubtopics.size,
    cumulativeSubtopicsCovered: cumulativeSubtopics.size,
    vsPrev,
    calcTags: composedCalcs.map((q, idx) => ({
      num: EXAM_MCQ_COUNT + idx + 1,
      chapterId: q.chapterId,
      subtopicId: calcTagsRaw[idx].subtopicId,
      subtopicLabel: calcTagsRaw[idx].subtopicLabel,
      isFreshVsPrev: !prevPaper || !baseCtx.prevCalcSubtopics.has(calcTagsRaw[idx].subtopicId),
    })),
    mcqTagSummary: [...mcqCountBySub.entries()].map(([subtopicId, info]) => ({
      subtopicId,
      subtopicLabel: info.label,
      count: info.count,
      isFreshVsPrev: !prevPaper || !baseCtx.prevMcqSubtopics.has(subtopicId),
    })),
    rotationCount: history.recentPapers.length,
  };

  return {
    questions: [...composedMcqs, ...composedCalcs],
    mcqCount: composedMcqs.length,
    calcCount: composedCalcs.length,
    mcqUnitScore: EXAM_MCQ_SCORE,
    calcUnitScore: EXAM_CALC_SCORE,
    totalScore:
      composedMcqs.length * EXAM_MCQ_SCORE + composedCalcs.length * EXAM_CALC_SCORE,
    preset,
    seed,
    questionTopics,
    diversity,
  };
}

export function exportComposedExamMarkdown(result: ComposedExamResult): string {
  const presetNames: Record<ComposePreset, string> = {
    balanced: '均衡全真模考（全书第1～6章及扩展分层）',
    highfreq: '高频母题与 408 冲刺',
    unseen: '错题与未刷优先组卷',
  };
  const mcqs = result.questions.slice(0, result.mcqCount);
  const calcs = result.questions.slice(result.mcqCount);
  const calcTopicsLine = result.diversity.calcTags
    .map((t) => `第${t.num}题「${t.subtopicLabel}」`)
    .join(' · ');

  const lines: string[] = [
    `# 计算机网络考场标准模拟卷（${presetNames[result.preset]} · 卷号 #${result.seed}）`,
    '',
    `> **试卷结构**：共 **${result.questions.length} 题**，满分 **${result.totalScore} 分**（一、单项选择题 ${result.mcqCount} 题 × ${result.mcqUnitScore} 分 = ${result.mcqCount * result.mcqUnitScore} 分；二、计算与综合题 ${result.calcCount} 题 × ${result.calcUnitScore} 分 = ${result.calcCount * result.calcUnitScore} 分）。本卷覆盖 **${result.diversity.uniqueSubtopicCount} 个细分考点**；大题分布：${calcTopicsLine}。覆盖谢希仁第 9 版全书第 1～6 章及第 7–9 章、4.7–4.9 与 CDMA 扩展内容。`,
    '',
    `## 一、单项选择题（共 ${result.mcqCount} 题，每题 ${result.mcqUnitScore} 分，共 ${result.mcqCount * result.mcqUnitScore} 分）`,
    '',
  ];

  mcqs.forEach((q, idx) => {
    lines.push(`**${idx + 1}.**（${result.mcqUnitScore}分）${q.stemMarkdown}`);
    lines.push('');
    q.options.forEach((o) => {
      lines.push(`- **${o.key}.** ${o.text}`);
    });
    lines.push('');
  });

  lines.push(
    `## 二、计算题（共 ${result.calcCount} 题，每题 ${result.calcUnitScore} 分，共 ${result.calcCount * result.calcUnitScore} 分）`,
  );
  lines.push('');

  calcs.forEach((q, idx) => {
    const tag = result.diversity.calcTags[idx];
    lines.push(
      `### 计算题 ${idx + 1}（全卷第 ${result.mcqCount + idx + 1} 题 · ${result.calcUnitScore}分 · ${tag?.subtopicLabel ?? '综合计算'}）`,
    );
    lines.push('');
    lines.push(q.stemMarkdown);
    lines.push('');
  });

  lines.push('---');
  lines.push('');
  lines.push('## 参考答案与解析');
  lines.push('');
  lines.push('### 一、单项选择题答案');
  lines.push('');
  lines.push(
    mcqs
      .map((q, idx) => `${idx + 1}. **${q.answerKeys?.join('') ?? '见解析'}**`)
      .join(' ｜ '),
  );
  lines.push('');
  lines.push('### 二、计算题参考解答');
  lines.push('');
  calcs.forEach((q, idx) => {
    lines.push(
      `#### 计算题 ${idx + 1}（全卷第 ${result.mcqCount + idx + 1} 题 · ${result.calcUnitScore}分）`,
    );
    lines.push('');
    lines.push(q.answerMarkdown);
    lines.push('');
  });

  return lines.join('\n');
}
