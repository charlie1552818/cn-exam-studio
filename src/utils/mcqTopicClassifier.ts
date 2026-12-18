import type { MockQuestion } from '../types';

export type McqTopicId =
  | 'all'
  | 'mcq-ppt9-starred'
  | 'mcq-bw'
  | 'mcq-nyq'
  | 'mcq-crc'
  | 'mcq-csmacd'
  | 'mcq-hub-sw'
  | 'mcq-ip-mac'
  | 'mcq-ip-frag'
  | 'mcq-route'
  | 'mcq-rto'
  | 'mcq-tcp-seq'
  | 'mcq-tcp-wnd'
  | 'mcq-tcp-fsm'
  | 'mcq-headers'
  | 'mcq-ch6-ext'
  | 'mcq-kaodian';

export interface McqTopicDef {
  id: McqTopicId;
  shortLabel: string;
  title: string;
  desc: string;
}

export const MCQ_TOPIC_DEFS: McqTopicDef[] = [
  {
    id: 'all',
    shortLabel: '全部核心考点纯选',
    title: '全部强调核心考点 · 纯选择题特训总库（全书第 1–6 章及第 7–9 章扩展）',
    desc: '汇总全库（408 真题 + 考点2026课件 + 老师勾第9版PPT页码 + 14大专题 + 60套模拟卷 + 扩展题库，含第6章应用层、第7–9章安全/无线/多媒体、4.7–4.9 与 CDMA）去重纯选择题。',
  },
  {
    id: 'mcq-ppt9-starred',
    shortLabel: '★ 老师勾PPT页码纯选',
    title: '【老师勾第9版PPT页码】Ch1–Ch5 全部勾画页码纯选择题专训（51 题）',
    desc: '严格按老师勾出的第 1–5 章第 9 版 PPT 页码（Ch1 P29–31/57–58/75–78/109–115；Ch2 P9/11–14/17–18/21–22/50–59；Ch3 P12/20–25/49–54/62–67/91–95；Ch4 P20/22–31/34/38/48/50/56/95/109/140/185–186/RIP/269/272–276；Ch5 P27/37/40/64–83/88/97/107/145）逐页命制的 51 道自动判分单选题，每题支持直翻对应 PPT 原页！',
  },
  {
    id: 'mcq-kaodian',
    shortLabel: '★ 考点14份资料纯选',
    title: '【考点文件夹全14份资料】第9版1–5章勾画课件 + 讲义 + 复习.pptx + 录音提纲纯选择题',
    desc: '直接从桌面 考点 文件夹全部 14 份资料（含最新第 9 版 1–5 章 PPT 勾画核心页码、旧版讲义、总复习与第 5 章录音提纲）抽取的必考单选题，直击期末核心概念与易错点。',
  },
  {
    id: 'mcq-tcp-seq',
    shortLabel: '★ TCP序号与确认号',
    title: 'TCP 序号 (seq) 与确认号 (ack) 专项纯选择题',
    desc: '聚焦 32 位序号/确认号、ACK 标志位、SYN/FIN 消耗、累积确认、失序跃升、双向传输、SACK 与 PAWS 绕回。',
  },
  {
    id: 'mcq-csmacd',
    shortLabel: '★ CSMA/CD冲突检测',
    title: 'CSMA/CD 冲突检测、争用期、指数退避与 5-4-3 规则纯选择题',
    desc: '汇总第3章.pptx 31 页 CSMA/CD 新讲义与全库真题：2τ 争用期 51.2μs/64B、截断二进制指数退避、强化碰撞、S_max 与高速以太网演进。',
  },
  {
    id: 'mcq-bw',
    shortLabel: '① 带宽/时延/吞吐量',
    title: '带宽、发送/传播时延、时延带宽积与吞吐量纯选择题',
    desc: '涵盖电路/报文/分组交换对比、发送/传播/排队时延、RTT、吞吐量与 T1-03/05/07/11/13 同源单选。',
  },
  {
    id: 'mcq-nyq',
    shortLabel: '② 奈氏/香农/曼码',
    title: '奈奎斯特、香农公式与曼彻斯特编码（低→高=1）纯选择题',
    desc: '涵盖码元波特率、奈氏极限速率、dB 与 S/N 换算、香农容量、曼彻斯特编码（低→高=1）与复用技术。',
  },
  {
    id: 'mcq-crc',
    shortLabel: '③ CRC 与差错检测',
    title: 'CRC 循环冗余校验、生成多项式与透明传输纯选择题',
    desc: '涵盖模 2 除法余数 FCS、检错能力、“无差错接受≠可靠传输”、字节/零比特填充与 PPP。',
  },
  {
    id: 'mcq-hub-sw',
    shortLabel: '④ 集线器 vs 交换机',
    title: '集线器、以太网交换机自学习、碰撞域与 CSMA/CD 纯选择题',
    desc: '涵盖物理层集线器 vs 二层交换机、冲突域/广播域隔离、交换表自学习、最短帧长 64B 与指数退避。',
  },
  {
    id: 'mcq-ip-mac',
    shortLabel: '⑤ IP与MAC交互/ARP',
    title: 'IP 地址与硬件地址 (MAC) 逐跳交互及 ARP 协议纯选择题',
    desc: '涵盖端到端源/目的 IP 不变 vs 逐跳 MAC 改变、ARP 广播请求与单播响应、ARP 高速缓存与四种场景。',
  },
  {
    id: 'mcq-ip-frag',
    shortLabel: '⑥ TTL/分片/子网划分',
    title: 'IPv4 TTL、数据报分片片偏移与子网划分/VLSM 纯选择题',
    desc: '涵盖 TTL 减 1 与 ICMP 超时、MTU 分片 8 字节倍数、MF/DF/片偏移、分类 IP 与 CIDR 子网划分。',
  },
  {
    id: 'mcq-route',
    shortLabel: '⑦ 路由聚合/查找/RIP',
    title: '路由查找、最长前缀匹配、路由聚合合并网与 RIP/OSPF 纯选择题',
    desc: '涵盖最长前缀匹配、CIDR 路由聚合超网、默认路由、RIP 距离向量 15/16 跳与 OSPF 链路状态对比。',
  },
  {
    id: 'mcq-rto',
    shortLabel: '⑧ 停等/ARQ/重传RTO',
    title: 'TCP 停止等待、连续 ARQ、超时重传与 RTO/Karn 纯选择题',
    desc: '涵盖停止等待确认丢失/迟到、连续 ARQ、GBN vs SR、RTT_S / RTT_D / RTO 自适应与 Karn 算法。',
  },
  {
    id: 'mcq-tcp-wnd',
    shortLabel: '⑨ rwnd窗口与cwnd拥塞',
    title: 'TCP 滑动窗口 rwnd 流量控制与 cwnd 拥塞控制纯选择题',
    desc: '涵盖三指针窗口、持续计时器、min(rwnd, cwnd)、慢启动、拥塞避免、快重传与快恢复 AIMD。',
  },
  {
    id: 'mcq-tcp-fsm',
    shortLabel: '⑩ 握手/挥手/状态机',
    title: 'TCP 三次握手、四次挥手、2MSL 与有限状态机纯选择题',
    desc: '涵盖三报文握手防失效连接、SYN-SENT/SYN-RCVD、四报文挥手半关闭、TIME-WAIT 2MSL 与 11 状态变迁。',
  },
  {
    id: 'mcq-headers',
    shortLabel: '⑪ 各层协议首部',
    title: 'MAC 帧 / IPv4 / UDP / TCP 协议首部字段与单位纯选择题',
    desc: '涵盖以太网 V2 帧 18B+8B、IPv4 20B（1-4-8 单位口诀）、IPv6 40B、UDP 8B 伪首部与 TCP 20B 首部字段。',
  },
  {
    id: 'mcq-ch6-ext',
    shortLabel: '⑫ 第6章应用层与7–9章扩展',
    title: '第 6 章应用层与第 7–9 章安全 / 无线 / 多媒体扩展纯选择题',
    desc: '涵盖 DNS / HTTP / WWW / Cookie / FTP / SMTP / POP3 / DHCP / SNMP / Socket，以及网络安全（RSA/数字签名/防火墙）、802.11 CSMA/CA 无线网与音视频 QoS。',
  },
];

export function matchMcqTopic(q: MockQuestion, topicId: McqTopicId): boolean {
  const bid = q.sourceBankId ?? '';
  const hay = `${q.stemMarkdown} ${q.options.map((o) => o.text).join(' ')} ${q.searchKeyword ?? ''} ${q.sourceLabel ?? ''}`;

  switch (topicId) {
    case 'mcq-ppt9-starred':
      return q.id.startsWith('STAR-PPT9-');
    case 'mcq-kaodian':
      return bid === 'kaodian-2026' || q.id.startsWith('STAR-PPT9-');
    case 'mcq-tcp-seq':
      return (
        bid === 'topic-tcp-seq' ||
        (q.chapterId === 'ch5' &&
          /(确认号|序列号|序号\s*[=＝]|seq\s*[=＝]|ack\s*[=＝]|初始序号|ISN|累积确认|消耗.*序号|占.*序号|PAWS|绕回|期望收到.*下一个|第\s*1\s*个数据字节)/i.test(
            hay,
          ))
      );
    case 'mcq-bw':
      return (
        bid === 'topic-bw' ||
        (q.chapterId === 'ch1' &&
          /(带宽|吞吐量|吞吐率|时延|往返时间|RTT|利用率|时延带宽积|电路交换|分组交换|报文交换|速率)/i.test(
            hay,
          ))
      );
    case 'mcq-nyq':
      return (
        bid === 'topic-nyq' ||
        (q.chapterId === 'ch2' &&
          /(奈氏|奈奎斯特|香农|信噪比|dB|波特|码元|曼彻斯特|编码|频分复用|时分复用|波分复用|码分复用|码分多址|CDMA|码片|FDM|TDM|STDM|WDM|码间串扰|ADSL)/i.test(
            hay,
          ))
      );
    case 'mcq-crc':
      return (
        bid === 'topic-crc' ||
        (q.chapterId === 'ch3' &&
          /(CRC|循环冗余|生成多项式|模\s*2|FCS|帧检验|差错检测|无差错接受|透明传输|字节填充|零比特填充|PPP)/i.test(
            hay,
          ))
      );
    case 'mcq-csmacd':
      return (
        bid === 'topic-csmacd' ||
        (q.chapterId === 'ch3' &&
          /(CSMA\/CD|碰撞检测|冲突检测|争用期|截断二进制|指数退避|退避算法|最短帧长|最小帧长|51\.2|人为干扰|强化碰撞|96\s*比特|96\s*bit|5-4-3|载波延伸|分组突发|极限信道利用率)/i.test(
            hay,
          ))
      );
    case 'mcq-hub-sw':
      return (
        bid === 'topic-hub-sw' ||
        (q.chapterId === 'ch3' &&
          /(集线器|交换机|自学习|交换表|冲突域|碰撞域|广播域|CSMA\/CD|争用期|最短帧长|退避|以太网|网桥|VLAN|生成树)/i.test(
            hay,
          ))
      );
    case 'mcq-ip-mac':
      return (
        bid === 'topic-ip-mac' ||
        /(ARP|地址解析|硬件地址|物理地址.*IP|IP.*硬件地址|IP.*MAC|MAC.*IP|高速缓存.*映射|下一跳.*MAC)/i.test(
          hay,
        )
      );
    case 'mcq-ip-frag':
      return (
        bid === 'topic-ip-frag' ||
        (q.chapterId === 'ch4' &&
          /(TTL|生存时间|分片|片偏移|MTU|MF|DF|子网划分|子网掩码|VLSM|主机数|网络号|网络地址|地址块|分类.*IP|A类|B类|C类)/i.test(
            hay,
          ))
      );
    case 'mcq-route':
      return (
        bid === 'topic-route' ||
        (q.chapterId === 'ch4' &&
          /(路由表|路由查找|最长前缀|路由聚合|聚合|超网|合并网|RIP|距离向量|OSPF|链路状态|BGP|默认路由|特定主机路由|自治系统|多播|组播|IGMP|NAT|NAPT|VPN|虚拟专用网|IPv6|MPLS|SDN)/i.test(
            hay,
          ))
      );
    case 'mcq-rto':
      return (
        bid === 'topic-rto' ||
        /(停止等待|连续\s*ARQ|回退\s*N|GBN|选择重传|SR\b|超时重传|RTO|RTT_?S|RTT_?D|Karn|确认丢失|确认迟到|选择确认|SACK)/i.test(
          hay,
        )
      );
    case 'mcq-tcp-wnd':
      return (
        bid === 'topic-tcp-wnd' ||
        (q.chapterId === 'ch5' &&
          /(滑动窗口|发送窗口|接收窗口|可用窗口|rwnd|cwnd|swnd|ssthresh|慢开始|慢启动|拥塞避免|快重传|快恢复|拥塞控制|流量控制|AIMD|持续计时器|零窗口|糊涂窗口|Nagle)/i.test(
            hay,
          ))
      );
    case 'mcq-tcp-fsm':
      return (
        bid === 'topic-tcp-fsm' ||
        (q.chapterId === 'ch5' &&
          /(三次握手|三报文握手|四次挥手|四报文握手|连接建立|连接释放|2MSL|TIME[-_]WAIT|CLOSE[-_]WAIT|FIN[-_]WAIT|SYN[-_]SENT|SYN[-_]RCVD|LAST[-_]ACK|CLOSING|LISTEN|ESTABLISHED|有限状态机|半关闭)/i.test(
            hay,
          ))
      );
    case 'mcq-headers':
      return (
        bid === 'topic-headers' ||
        /(首部|协议字段|协议号|数据偏移|伪首部|校验和|检验和|前同步码|帧开始定界符|固定首部|首部长度|总长度字段|16\s*位端口|端口号|套接字)/i.test(
          hay,
        )
      );
    case 'mcq-ch6-ext':
      return q.chapterId === 'ch6' || bid === 'ppt-06' || bid === 'ppt-sup-79';
    case 'all':
    default:
      return (
        bid === 'kaodian-2026' ||
        bid.startsWith('topic-') ||
        MCQ_TOPIC_DEFS.some((d) => d.id !== 'all' && matchMcqTopic(q, d.id))
      );
  }
}

export function buildPureMcqTopicPool(
  allQuestions: MockQuestion[],
  topicId: McqTopicId,
  includeMulti: boolean,
): MockQuestion[] {
  const dedupeMap = new Map<string, MockQuestion>();

  const priorityRank = (q: MockQuestion): number => {
    const bid = q.sourceBankId ?? '';
    if (bid === 'kaodian-2026') return 0;
    if (bid === 'topic-tcp-seq' || bid === 'topic-csmacd') return 1;
    if (bid.startsWith('topic-')) return 2;
    if (bid === 'kaoyan-408-mcq') return 3;
    if (q.isRealExam) return 4;
    if (bid === 'ppt-gap' || bid.startsWith('ppt-')) return 5;
    return 6;
  };

  for (const q of allQuestions) {
    const validType = includeMulti
      ? q.type === '单选题' || q.type === '多选题'
      : q.type === '单选题';
    if (!validType) continue;
    if (!q.answerKeys || q.answerKeys.length === 0 || q.options.length < 2) continue;
    if (!matchMcqTopic(q, topicId)) continue;

    const prev = dedupeMap.get(q.dedupeKey);
    if (!prev || priorityRank(q) < priorityRank(prev)) {
      dedupeMap.set(q.dedupeKey, q);
    }
  }

  return [...dedupeMap.values()].sort(
    (a, b) =>
      priorityRank(a) - priorityRank(b) ||
      (b.freq ?? 1) - (a.freq ?? 1) ||
      a.chapterId.localeCompare(b.chapterId) ||
      a.paperId - b.paperId ||
      a.num - b.num,
  );
}
