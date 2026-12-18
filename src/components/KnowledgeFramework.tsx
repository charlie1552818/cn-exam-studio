import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Highlighter,
  Layers,
  Presentation,
  Search,
  Shuffle,
  Star,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  TEACHER_STARRED_CHAPTER_GROUPS,
  TEACHER_STARRED_EXERCISES,
  TEACHER_STARRED_PPT9_GROUPS,
  TEACHER_STARRED_PPT9_ITEMS,
  TEACHER_STARRED_PPT9_MCQ_COUNT,
  TEACHER_STARRED_TOTAL_COUNT,
} from '../data/teacherStarred';
import type {
  Chapter,
  ContextDrawerTarget,
  KnowledgeCard,
  MaterialsManifest,
  Problem,
  UserAnnotationState,
} from '../types';
import { RichInline } from './RichExamContent';

type PdfOpenTarget = Extract<ContextDrawerTarget, { kind: 'pdf' }>;

const ATLAS_FALLBACK: Record<string, { title: string; fileName: string; pdfUrl: string; pages: number }> = {
  ch1: {
    title: '第 1 章 计算机网络体系结构 高清手写思维图谱',
    fileName: '思维图片-第一章-计算机网络体系结构.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch1.pdf',
    pages: 1,
  },
  ch2: {
    title: '第 2 章 物理层 高清手写思维图谱',
    fileName: '思维图谱-第二章-物理层.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch2.pdf',
    pages: 6,
  },
  ch3: {
    title: '第 3 章 数据链路层 高清手写思维图谱',
    fileName: '思维图谱-第三章-数据链路层.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch3.pdf',
    pages: 19,
  },
  ch4: {
    title: '第 4 章 网络层 高清手写思维图谱',
    fileName: '思维图谱-第四章-网络层.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch4.pdf',
    pages: 17,
  },
  ch5: {
    title: '第 5 章 传输层 高清手写思维图谱',
    fileName: '思维图谱-第五章-传输层.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch5.pdf',
    pages: 8,
  },
  ch6: {
    title: '第 6 章 应用层 高清手写思维图谱',
    fileName: '思维图片-第六章-应用层.pdf',
    pdfUrl: 'materials/mindmap-pdf/ch6.pdf',
    pages: 13,
  },
};

const KAOYAN_START_PAGE: Record<string, number> = {
  ch1: 1,
  ch2: 7,
  ch3: 15,
  ch4: 45,
  ch5: 73,
  ch6: 83,
};

const HANDOUT_START_PAGE: Record<string, number> = {
  ch1: 1,
  ch2: 2,
  ch3: 7,
  ch4: 12,
  ch5: 16,
  ch6: 19,
};

interface MindMapItem {
  id: string;
  label: string;
  file: string;
  chapterId: string;
  caption: string;
}

const MIND_MAPS: MindMapItem[] = [
  {
    id: 'overview',
    label: '全书总纲',
    file: 'overview-mindmap.svg',
    chapterId: 'all',
    caption: '《计算机网络》五层协议体系与第 1–6 章全书核心全景（R 4.6.1 svglite 矢量绘制）',
  },
  {
    id: 'ch1',
    label: '第1章 概述',
    file: 'ch1-mindmap.svg',
    chapterId: 'ch1',
    caption: '第 1 章：网络构成、三种交换方式、性能指标与时延计算、五层体系结构与实体/SAP',
  },
  {
    id: 'ch2',
    label: '第2章 物理层',
    file: 'ch2-mindmap.svg',
    chapterId: 'ch2',
    caption: '第 2 章：物理层四大特性、奈氏准则与香农公式、曼彻斯特编码、FDM/TDM/STDM/WDM/OFDM',
  },
  {
    id: 'ch3',
    label: '第3章 链路层',
    file: 'ch3-mindmap.svg',
    chapterId: 'ch3',
    caption: '第 3 章：封装成帧 / 透明传输 / 差错检测、CRC 模 2 除法、PPP、CSMA/CD 争用期 64 字节、以太网交换机与 VLAN',
  },
  {
    id: 'ch4',
    label: '第4章 网络层',
    file: 'ch4-mindmap.svg',
    chapterId: 'ch4',
    caption: '第 4 章：IPv4/CIDR/VLSM、最长前缀匹配、IP 分片、ARP 四种情况、RIP/OSPF/BGP、IPv6',
  },
  {
    id: 'ch5',
    label: '第5章 运输层',
    file: 'ch5-mindmap.svg',
    chapterId: 'ch5',
    caption: '第 5 章：复用分用与 UDP、TCP 首部与 RTO 迭代、三次握手 / 四次挥手 2MSL、流量控制与拥塞控制（含双口径对照）',
  },
  {
    id: 'ch6',
    label: '第6章 应用层',
    file: 'ch6-mindmap.svg',
    chapterId: 'ch6',
    caption: '第 6 章：DNS 域名解析（递归/迭代）、FTP 双连接、万维网 WWW/HTTP/Cookie、电子邮件 SMTP/POP3/MIME、DHCP 与 SNMP',
  },
];

interface SectionLinkSpec {
  label: string;
  cardId: string;
  corpusId: string;
}

interface ChapterBlueprint {
  chapterId: string;
  layerTag: string;
  sections: SectionLinkSpec[];
  formulas: string[];
  examTraps: string;
  pptFile: string;
  textbookFileId: string;
  pptFileId: string;
}

const CHAPTER_BLUEPRINTS: ChapterBlueprint[] = [
  {
    chapterId: 'ch1',
    layerTag: '全书总纲与体系结构',
    sections: [
      {
        label: '1.1–1.2 互联网基本特点（连通性/共享）、internet vs Internet 与三级 ISP/IXP',
        cardId: 'kc-ch1-internet',
        corpusId: 'Ch1-3-P25',
      },
      {
        label: '1.3 边缘部分（C/S 与 P2P）与三种交换方式（电路 / 报文 / 分组交换）',
        cardId: 'kc-ch1-switching',
        corpusId: 'Ch1-3-P149',
      },
      {
        label: '1.5 网络分类（PAN/LAN/MAN/WAN/接入网 AN）与 6 种拓扑形状对比',
        cardId: 'kc-ch1-metrics',
        corpusId: 'Ch1-3-P316',
      },
      {
        label: '1.6 性能指标（速率、带宽、吞吐量、四类时延、RTT、利用率公式与时延带宽积）',
        cardId: 'kc-ch1-metrics',
        corpusId: 'Ch1-3-P336',
      },
      {
        label: '1.7 协议体系结构（OSI 七层、TCP/IP 四层、五层封装、协议三要素、实体与 SAP）',
        cardId: 'kc-ch1-arch',
        corpusId: 'Ch1-3-P466',
      },
    ],
    formulas: [
      '发送时延 $t_{\\text{send}} = L / C$，传播时延 $t_{\\text{prop}} = d / v$',
      '时延带宽积 $= t_{\\text{prop}} \\times \\text{带宽}$；单位防坑：$1\\text{ GBps} = 8\\text{ Gbps}$',
      '电路 vs 分组交换（T1-01）：$t_{\\text{电路}} = s + \\frac{x}{b} + kd$，$t_{\\text{分组}} = \\frac{x}{b} + (k-1)\\frac{p}{b} + kd$；分组更快 $\\iff (k-1)\\frac{p}{b} < s$',
    ],
    examTraps: 'A 卷计算 1 审题区分“开始发送到开始收到”（仅算传播时延）与“全部收到”（发送时延加传播时延）；1 GB 容量按 $2^{30}$ 还是 $10^9$ 建议注明口径。',
    pptFile: '01.pptx',
    textbookFileId: 'tb-ch1-3',
    pptFileId: 'ppt-01',
  },
  {
    chapterId: 'ch2',
    layerTag: '第 1 层 物理层（比特流）',
    sections: [
      {
        label: '2.1 物理层四大特性（机械、电气、功能、过程）',
        cardId: 'kc-ch2-concepts-media',
        corpusId: 'Ch1-3-P711',
      },
      {
        label: '2.2 信道极限容量（奈氏准则与香农公式）与基带/带通调制（曼彻斯特 / AM·FM·PM）',
        cardId: 'kc-ch2-coding-capacity',
        corpusId: 'Ch1-3-P762',
      },
      {
        label: '2.3 导引型与非导引型传输媒体（双绞线、同轴电缆、单/多模光纤、同步卫星）',
        cardId: 'kc-ch2-concepts-media',
        corpusId: 'Ch1-3-P814',
      },
      {
        label: '2.4 信道复用技术（FDM / TDM / 统计时分复用 STDM / WDM / OFDM）',
        cardId: 'kc-ch2-multiplexing',
        corpusId: 'Ch1-3-P921',
      },
      {
        label: '2.6 宽带接入技术（FTTx / 无源光网络 PON · ADSL DMT · HFC 有线电视网）',
        cardId: 'kc-ch2-access',
        corpusId: 'Ch1-3-P971',
      },
    ],
    formulas: [
      '奈氏准则：$C = 2W\\log_2 V$；香农公式：$C = W\\log_2(1 + S/N)$',
      '信噪比换算：$\\text{dB} = 10\\lg(S/N)$（如 $30\\text{ dB} \\Rightarrow S/N = 1000$）；码分复用 CDMA 按码片向量规格化内积解码',
    ],
    examTraps: '课程统一固定曼彻斯特编码约定为“位周期中点低电平到高电平表示 1，高电平到低电平表示 0”；统计时分复用（STDM）属 PPT 高频重点。',
    pptFile: '02.pptx',
    textbookFileId: 'tb-ch1-3',
    pptFileId: 'ppt-02',
  },
  {
    chapterId: 'ch3',
    layerTag: '第 2 层 数据链路层（数据帧）',
    sections: [
      {
        label: '3.1 三个基本问题（封装成帧、透明传输：字节/零比特填充、差错检测 CRC）',
        cardId: 'kc-ch3-basics',
        corpusId: 'Ch1-3-P1096',
      },
      {
        label: '3.2 点对点协议 PPP（不可靠无确认、MTU 定义、LCP/NCP、0x7E 填充）',
        cardId: 'kc-ch3-ppp-eth',
        corpusId: 'Ch1-3-P1231',
      },
      {
        label: '3.3 以太网 CSMA/CD（载波监听、碰撞检测、争用期 51.2 μs、最短帧长 64 字节、截断二进制指数退避）',
        cardId: 'kc-ch3-ppp-eth',
        corpusId: 'Ch1-3-P1382',
      },
      {
        label: '3.3.4–3.4 MAC 帧格式、集线器 vs 交换机自学习、STP 生成树与 VLAN 802.1Q',
        cardId: 'kc-ch3-mac-switch',
        corpusId: 'Ch1-3-P1461',
      },
      {
        label: '3.5 高速以太网（100BASE-T、吉比特载波延伸与分组突发、10GbE 全双工）',
        cardId: 'kc-ch3-highspeed',
        corpusId: 'Ch1-3-P1662',
      },
    ],
    formulas: [
      'CRC：生成多项式阶数 $n \\Rightarrow$ 数据补 $n$ 个 $0$ 做模 2 除法（异或）$\\Rightarrow$ $n$ 位余数即 FCS',
      'CSMA/CD 最短帧长 $= 2\\tau \\times C = 51.2\\,\\mu\\text{s} \\times 10\\text{ Mbit/s} = 512\\text{ bit} = 64\\text{ B}$',
    ],
    examTraps: 'CRC 只实现“无差错接受”（凡收到的均无比特错），不等于“可靠传输”（不防丢帧、重复、失序）；交换机隔离冲突域但不隔离广播域。',
    pptFile: '03.pptx',
    textbookFileId: 'tb-ch1-3',
    pptFileId: 'ppt-03',
  },
  {
    chapterId: 'ch4',
    layerTag: '第 3 层 网络层（IP 数据报 / 分组）',
    sections: [
      {
        label: '4.1 虚拟互连网络、分类 IP 与特殊地址、IP 与 MAC 区别、ARP 高速缓存四种情况',
        cardId: 'kc-ch4-ip-mac-arp',
        corpusId: 'Ch4_Part1-P92',
      },
      {
        label: '4.1.4–4.2 CIDR/VLSM 子网划分、IP 固定首部（20 字节）与分片、路由器最长前缀匹配转发',
        cardId: 'kc-ch4-cidr-forwarding',
        corpusId: 'Ch4_Part1-P173',
      },
      {
        label: '4.3–4.4 ICMP（PING 回送 / Traceroute TTL）与 DHCP 四报文租约（T1/T2）',
        cardId: 'kc-ch4-icmp-dhcp',
        corpusId: 'Ch4_Part1-P545',
      },
      {
        label: '4.5–4.6 IPv6 零压缩/双栈隧道 与 路由协议（RIP 15 跳 / OSPF 区域 / BGP 路径向量）',
        cardId: 'kc-ch4-routing-ipv6',
        corpusId: 'Ch4_Part1-P1163',
      },
      {
        label: '4.7–4.9 路由器控制/数据平面与三种交换结构、IP 多播与 RFC1918 私网/VPN/NAPT',
        cardId: 'kc-ch4-router-nat',
        corpusId: 'Ch4_Part1-P1542',
      },
    ],
    formulas: [
      'CIDR `/n` 地址数 $= 2^{32-n}$，可用主机数 $= 2^{32-n}-2$（全 0 网络地址、全 1 广播地址保留）',
      '常用掩码块大小（$256 - \\text{掩码字节}$）：`.0`(256) / `.128`(128) / `.192`(64) / `.224`(32) / `.240`(16)；划 $M$ 个子网借 $k$ 位满足 $2^k \\ge M$',
      'IP 分片单片最大数据 $= \\lfloor(\\text{MTU}-20)/8\\rfloor\\times 8$；片偏移 $= \\text{起始数据字节} / 8$',
    ],
    examTraps: 'VLSM 划分先求块基址并按需求降序分配；三层四表勿混（IP 路由表≠MAC 地址表≠ARP 缓存≠端口）；RIP（UDP 520、16 跳不可达）与 OSPF（IP 直接封装、链路状态、收敛快）必辨析。',
    pptFile: '04.pptx',
    textbookFileId: 'tb-ch4-1',
    pptFileId: 'ppt-04',
  },
  {
    chapterId: 'ch5',
    layerTag: '第 4 层 运输层（TCP 报文段 / UDP 用户数据报）',
    sections: [
      {
        label: '5.1–5.4 进程复用分用、熟知端口、UDP（8 字节首部 + 12 字节伪首部）vs TCP 五大特点与面向字节流',
        cardId: 'kc-ch5-udp-tcp-basics',
        corpusId: 'Ch5-P91',
      },
      {
        label: '5.5–5.6 TCP 固定首部（20 字节）、三报文握手防旧 SYN 与四报文释放（TIME-WAIT = 2MSL / 保活计时器）',
        cardId: 'kc-ch5-tcp-conn',
        corpusId: 'Ch5-P407',
      },
      {
        label: '5.5–5.8 【专项深挖】TCP 序号 (seq) 与确认号 (ack) 全考点（SYN/FIN消耗、累积跃升、SACK与PAWS）',
        cardId: 'kc-ch5-tcp-seq-ack',
        corpusId: 'Ch5-P410',
      },
      {
        label: '5.7 停止等待 ARQ、以字节为单位滑动窗口、RTO 自适应重传（9版口径）与 SACK/Karn',
        cardId: 'kc-ch5-arq-rto-sack',
        corpusId: 'Ch5-P401',
      },
      {
        label: '5.8–5.9 流量控制（rwnd/Nagle/糊涂窗口）与拥塞控制（慢启动/拥塞避免/快重传/快恢复）',
        cardId: 'kc-ch5-flow-congestion',
        corpusId: 'Ch5-P741',
      },
    ],
    formulas: [
      '$\\text{RTT}_S^{\\text{新}} = 0.875\\,\\text{RTT}_S^{\\text{旧}} + 0.125\\,\\text{RTT}$；$\\text{RTT}_D^{\\text{新}} = 0.75\\,\\text{RTT}_D^{\\text{旧}} + 0.25|\\text{RTT}_S^{\\text{旧}}-\\text{RTT}|$',
      '$\\text{RTO} = \\text{RTT}_S + 4\\times\\text{RTT}_D$；发送窗口 $= \\min(\\text{rwnd},\\,\\text{cwnd})$',
    ],
    examTraps: '第 9 版明确使用更新前的旧 $\\text{RTT}_S$ 计算 $\\text{RTT}_D$；快恢复存在 PPT 经典口径（$\\text{cwnd} = \\text{ssthresh}$）与第 9 版 RFC 5681（$\\text{cwnd} = \\text{ssthresh} + 3\\text{ MSS}$）差异，考试建议按授课口径作答并注明对照。',
    pptFile: '05.pptx',
    textbookFileId: 'tb-ch5',
    pptFileId: 'ppt-05',
  },
  {
    chapterId: 'ch6',
    layerTag: '第 5 层 应用层（应用报文）',
    sections: [
      {
        label: '6.1–6.2 DNS 域名树/区/13 根服务器/递归与迭代查询、FTP 双连接(21/20)与 TFTP(UDP 69)',
        cardId: 'kc-ch6-dns-ftp-http',
        corpusId: '06-S6',
      },
      {
        label: '6.4 万维网 URL、HTTP/1.1 持续流水线连接、Web 代理缓存、Cookie 与活动文档',
        cardId: 'kc-ch6-www-mail',
        corpusId: '06-S52',
      },
      {
        label: '6.5 电子邮件（SMTP 25 推送、POP3 110 / IMAP 143 联机拉取、MIME 扩充与邮箱格式）',
        cardId: 'kc-ch6-www-mail',
        corpusId: '06-S134',
      },
      {
        label: '6.6–6.9 DHCP 中继代理、SNMP(UDP 161/162)、TCP Socket 调用顺序与 P2P 比特洪流',
        cardId: 'kc-ch6-dhcp-snmp-socket',
        corpusId: '06-S162',
      },
    ],
    formulas: [
      'HTTP/1.0 非持续连接每对象耗 $2\\,\\text{RTT}$（1 TCP + 1 HTTP）；HTTP/1.1 持续流水线可复用 TCP 并发请求',
      'URL 格式 `<协议>://<主机>:<端口>/<路径>`（非默认端口如 `:8080` 不可省略）；E-mail 格式 `用户名@邮件服务器域名`',
      '访问 URL 全链路：$\\text{DHCP} \\to \\text{ARP} \\to \\text{DNS} \\to \\text{TCP 三次握手} \\to \\text{HTTP}$',
    ],
    examTraps: '原课程包无第 6 章 Word 正文，全部以 06.pptx 与复习(2).pptx 为准；重点背熟 URL 访问全过程涉及的各层协议及 TCP Socket 服务端/客户端系统调用顺序。',
    pptFile: '06.pptx',
    textbookFileId: 'tb-full',
    pptFileId: 'ppt-06',
  },
];

const LAYER_COMPARE_ROWS = [
  {
    layer: '5. 应用层',
    chapterId: 'ch6',
    cardId: 'kc-ch6-dns-ftp-http',
    corpusId: '06-S6',
    pdu: '报文（Message）',
    protocols: 'HTTP、DNS、FTP、SMTP、POP3、IMAP、DHCP、SNMP',
    device: '网关 / 应用代理',
    domain: '面向具体网络应用进程',
  },
  {
    layer: '4. 运输层',
    chapterId: 'ch5',
    cardId: 'kc-ch5-udp-tcp-basics',
    corpusId: 'Ch5-P91',
    pdu: 'TCP 报文段 / UDP 用户数据报',
    protocols: 'TCP（可靠面向连接）、UDP（无连接高效）',
    device: '端系统内核协议栈',
    domain: '端到端进程间通信（端口号）',
  },
  {
    layer: '3. 网络层',
    chapterId: 'ch4',
    cardId: 'kc-ch4-ip-mac-arp',
    corpusId: 'Ch4_Part1-P92',
    pdu: 'IP 数据报 / 分组（Packet）',
    protocols: 'IPv4/IPv6、ARP、ICMP、IGMP、RIP、OSPF、BGP、NAT',
    device: '路由器、三层交换机',
    domain: '既隔离冲突域，又隔离广播域',
  },
  {
    layer: '2. 数据链路层',
    chapterId: 'ch3',
    cardId: 'kc-ch3-mac-switch',
    corpusId: 'Ch1-3-P1548',
    pdu: '数据帧（Frame）',
    protocols: 'PPP、CSMA/CD（802.3）、802.11、VLAN（802.1Q）',
    device: '以太网交换机、网桥、网卡',
    domain: '隔离冲突域，不隔离广播域（VLAN 除外）',
  },
  {
    layer: '1. 物理层',
    chapterId: 'ch2',
    cardId: 'kc-ch2-concepts-media',
    corpusId: 'Ch1-3-P711',
    pdu: '比特流（Bit）',
    protocols: '曼彻斯特编码、FDM/TDM/STDM/WDM/CDMA、双绞线/光纤',
    device: '中继器、集线器（Hub）',
    domain: '既不隔离冲突域，也不隔离广播域',
  },
];

const PORT_TABLE_ROWS = [
  { proto: 'FTP（控制 / 数据）', transport: 'TCP', port: '21 / 20', role: '带外双连接文件传送', chapterId: 'ch6', cardId: 'kc-ch6-dns-ftp-http', corpusId: '06-S34' },
  { proto: 'SSH / Telnet', transport: 'TCP', port: '22 / 23', role: '加密远程登录 / 明文远程终端', chapterId: 'ch5', cardId: 'kc-ch5-udp-tcp-basics', corpusId: 'Ch5-P103' },
  { proto: 'SMTP', transport: 'TCP', port: '25', role: '邮件推送发送（7 位 ASCII + MIME）', chapterId: 'ch6', cardId: 'kc-ch6-www-mail', corpusId: '06-S134' },
  { proto: 'DNS', transport: 'UDP（区域传送用 TCP）', port: '53', role: '域名与 IP 地址层次解析', chapterId: 'ch6', cardId: 'kc-ch6-dns-ftp-http', corpusId: '06-S6' },
  { proto: 'DHCP', transport: 'UDP', port: '67（服务器端）/ 68（客户端）', role: '广播动态分配 IP 地址、子网掩码、默认网关与 DNS', chapterId: 'ch4', cardId: 'kc-ch4-icmp-dhcp', corpusId: 'Ch4_Part1-P672' },
  { proto: 'TFTP', transport: 'UDP', port: '69', role: '简单文件传送（小而轻量）', chapterId: 'ch6', cardId: 'kc-ch6-dns-ftp-http', corpusId: '06-S39' },
  { proto: 'HTTP / HTTPS', transport: 'TCP', port: '80 / 443', role: '万维网超文本传输（无状态 + Cookie）', chapterId: 'ch6', cardId: 'kc-ch6-www-mail', corpusId: '06-S72' },
  { proto: 'POP3 / IMAP', transport: 'TCP', port: '110 / 143', role: '从邮件服务器拉取/同步邮件', chapterId: 'ch6', cardId: 'kc-ch6-www-mail', corpusId: '06-S147' },
  { proto: 'SNMP', transport: 'UDP', port: '161 / 162', role: '网络设备管理（162 用于 Trap 告警）', chapterId: 'ch6', cardId: 'kc-ch6-dhcp-snmp-socket', corpusId: '06-S207' },
  { proto: 'BGP / RIP', transport: 'TCP / UDP', port: '179 / 520', role: 'AS 间路径向量 / AS 内距离向量路由', chapterId: 'ch4', cardId: 'kc-ch4-routing-ipv6', corpusId: 'Ch4_Part1-P1163' },
];

const THREE_LAYER_TABLES_ROWS = [
  {
    name: 'IP 路由表（转发表）',
    layerDevice: '网络层 · 路由器',
    mapping: '目的网络（前缀） → 下一跳 & 输出接口',
    pitfall: '网络层转发分组的核心依据（教材 4.7.1 说明讨论原理时转发表与路由表通称“路由表”）',
    chapterId: 'ch4',
    cardId: 'kc-ch4-cidr-forwarding',
    corpusId: 'Ch4_Part1-P430',
  },
  {
    name: 'MAC 地址表（帧交换表）',
    layerDevice: '数据链路层 · 以太网交换机',
    mapping: '目的 MAC 地址 → 交换机输出端口',
    pitfall: '交换机通过自学习算法动态建立，仅用于局域网内按 MAC 帧转发，不是网络层选路表',
    chapterId: 'ch3',
    cardId: 'kc-ch3-mac-switch',
    corpusId: 'Ch1-3-P1561',
  },
  {
    name: 'ARP 高速缓存',
    layerDevice: '网络层辅助 · 主机 / 路由器',
    mapping: '本局域网 IP 地址 → MAC 硬件地址',
    pitfall: '仅用于封装链路层帧时查目的 MAC 地址，表项有生存时间，不决定跨网路由下一跳',
    chapterId: 'ch4',
    cardId: 'kc-ch4-ip-mac-arp',
    corpusId: 'Ch4_Part1-P310',
  },
  {
    name: '传输层端口 / 端口号',
    layerDevice: '运输层 · 端系统内核协议栈',
    mapping: '16 位端口号 → 本机应用层进程',
    pitfall: '实现应用进程间复用与分用（0~1023 为熟知端口），不参与路由器转发数据包',
    chapterId: 'ch5',
    cardId: 'kc-ch5-udp-tcp-basics',
    corpusId: 'Ch5-P103',
  },
];

const ROUTING_AND_FORMAT_ROWS = [
  {
    topic: 'RIP vs OSPF（协议算法与承载）',
    rule: 'RIP：距离向量（UDP 520）；OSPF：链路状态 Dijkstra（直接封装在 IP 数据报，协议号 89）',
    keyPoint: 'RIP 仅与相邻路由器交换整个路由表，最大跳数 15（16 不可达）；OSPF 洪泛发送相邻链路状态，收敛快、无“坏消息传得慢”',
    pitfall: '勿误选“RIP 收敛更快”“OSPF 使用 UDP/TCP 封装”或把二者当成 AS 间外部网关协议（均为 AS 内 IGP）',
    chapterId: 'ch4',
    cardId: 'kc-ch4-routing-ipv6',
    corpusId: 'Ch4_Part1-P1293',
  },
  {
    topic: '合法公网主机 IP 四步排雷',
    rule: '4 段十进制、每段 0~255、非保留/非私网段、主机号非全 0 且非全 1',
    keyPoint: '排除 0.0.0.0/8（本网络）、127.0.0.0/8（环回测试）、224.0.0.0～255.255.255.255（多播与保留）以及私用地址块（10.0.0.0/8、172.16.0.0/12、192.168.0.0/16）',
    pitfall: '常见干扰项：单段 >255（如 809/309）、5 段格式、默认掩码下 .255 广播地址、或把 192.168.x.x 当公网主机 IP',
    chapterId: 'ch4',
    cardId: 'kc-ch4-ip-mac-arp',
    corpusId: 'Ch4_Part1-P158',
  },
  {
    topic: 'URL 写法与非默认端口',
    rule: '<协议>://<主机>:<端口>/<路径>（例：http://www.abc.com:8080/index.html）',
    keyPoint: 'HTTP 默认 80、HTTPS 默认 443 可省；非默认端口（如 :8080）必须显式写出，分隔符须用正斜杠 /',
    pitfall: '勿省略非默认端口 :8080、勿把 // 写成 \\\\、勿漏写协议与主机间的双斜杠',
    chapterId: 'ch6',
    cardId: 'kc-ch6-www-mail',
    corpusId: '06-S52',
  },
  {
    topic: '通用顶级域名（gTLD）、电子邮件格式与网络管理协议辨析',
    rule: '教育 .edu · 商业 .com · 政府 .gov · 非营利组织 .org · 网络服务 .net；电子邮件：用户名@邮箱所在主机的域名',
    keyPoint: '域名自右向左级别递增；电子邮件格式为 用户名@邮件服务器域名（如 leedy168@126.com）；远程管理网络设备使用 SNMP（UDP 161/162）',
    pitfall: '勿把用户名与域名顺序写反或漏 @；勿将 SNMP（简单网络管理协议）与 SMTP（简单邮件传送协议 TCP 25）混淆',
    chapterId: 'ch6',
    cardId: 'kc-ch6-www-mail',
    corpusId: '06-S141',
  },
];

const TOPOLOGY_COMPARE_ROWS = [
  {
    shape: '星形拓扑（Star）',
    feature: '所有站点经独立点对点链路连至中央节点（交换机 / 集线器）',
    pros: '结构简单、增删节点方便、单条链路或终端故障不影响其他站点',
    cons: '中央节点存在单点故障风险（中心宕机则全网瘫痪），线缆总用量较大',
    examples: '现代交换式以太网、校园/办公接入局域网（01.pptx P31/34、教材 P65）',
    chapterId: 'ch3',
    cardId: 'kc-ch3-mac-switch',
    corpusId: 'Ch1-3-P1535',
  },
  {
    shape: '总线形拓扑（Bus）',
    feature: '所有站点共享一条公共传输干线，总线两端须接终端匹配器吸收信号反射',
    pros: '所需电缆最少、安装扩充简便、成本低',
    cons: '干线任一点断路会导致全网瘫痪；多站共享信道易碰撞（需 CSMA/CD）',
    examples: '早期粗/细同轴电缆以太网 10BASE5 / 10BASE2（01.pptx P31–33、教材 P53）',
    chapterId: 'ch3',
    cardId: 'kc-ch3-ppp-eth',
    corpusId: 'Ch1-3-P1382',
  },
  {
    shape: '环形拓扑（Ring）',
    feature: '各节点通过点对点链路首尾相连构成闭合单向或双向环路',
    pros: '路径固定无路由开销、配合令牌传递可实现无碰撞公平发送',
    cons: '单环任一节点或链路故障将中断全网（双环可自愈）；增删节点复杂',
    examples: '令牌环网（IEEE 802.5）、FDDI 双环光纤骨干网（01.pptx P31/36、教材 P53）',
    chapterId: 'ch1',
    cardId: 'kc-ch1-switching',
    corpusId: 'Ch1-3-P182',
  },
  {
    shape: '树形拓扑（Tree）',
    feature: '多级星形层级互连（根节点 → 汇聚节点 → 接入叶节点），呈层次分叉',
    pros: '易于按层次平滑扩展、集中管理，叶节点故障隔离在局部支路',
    cons: '越高层节点（尤其是根节点）对全网影响越大，高层链路易成瓶颈',
    examples: '大型校园网 / 企业网的核心层—汇聚层—接入层三级架构（01.pptx P38–39）',
    chapterId: 'ch2',
    cardId: 'kc-ch2-access',
    corpusId: 'Ch1-3-P1022',
  },
  {
    shape: '网状拓扑（Mesh）',
    feature: '节点间存在多条冗余链路（n 节点全网状需 n(n−1)/2 条链路，广域网多用部分网状）',
    pros: '可靠性与容错能力最高，单链路故障可动态绕行，多路径分担流量防拥塞',
    cons: '链路建设成本高、布线与路由协议控制最复杂',
    examples: '互联网核心骨干网 / 广域网路由器互联（01.pptx P31/40、教材 P14）',
    chapterId: 'ch1',
    cardId: 'kc-ch1-switching',
    corpusId: 'Ch1-3-P182',
  },
  {
    shape: '混合型拓扑（Hybrid）',
    feature: '按业务与地理需求将星形、总线形、环形、树形或网状组合互联',
    pros: '兼顾核心骨干的高可靠性与边缘接入的低成本和易扩展性',
    cons: '网络规划、异构设备互联与跨网段排错复杂度高于单一拓扑',
    examples: '现代大型企业网 / 城域网（骨干网状 + 汇聚树形 + 接入星形）',
    chapterId: 'ch1',
    cardId: 'kc-ch1-internet',
    corpusId: 'Ch1-3-P25',
  },
];

interface KnowledgeFrameworkProps {
  chapters: Chapter[];
  cards: KnowledgeCard[];
  problems: Problem[];
  userState: UserAnnotationState;
  manifest: MaterialsManifest | null;
  onJumpToChapterCards: (chapterId: string) => void;
  onJumpToHighlightGuide: (opts: {
    chapterId: string;
    cardId?: string;
    corpusId?: string;
    mode?: 'cards' | 'book';
  }) => void;
  onJumpToChapterProblems: (chapterId: string) => void;
  onJumpToProblem?: (problemId: string) => void;
  onJumpToStarredProblems?: (problemId?: string) => void;
  onJumpToChapterQuiz: (chapterId: string) => void;
  onJumpToExtraBank: (paperId: number, targetQuestionId?: string) => void;
  onJumpToReaderDoc: (docFile: string, isPpt: boolean) => void;
  onJumpToNotesSearch: () => void;
  onJumpToMaterialsArchive: () => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPdf: (target: PdfOpenTarget) => void;
}

export function KnowledgeFramework({
  chapters,
  cards,
  problems,
  userState,
  manifest,
  onJumpToChapterCards,
  onJumpToHighlightGuide,
  onJumpToChapterProblems,
  onJumpToProblem,
  onJumpToStarredProblems,
  onJumpToChapterQuiz,
  onJumpToExtraBank,
  onJumpToReaderDoc,
  onJumpToNotesSearch,
  onJumpToMaterialsArchive,
  onOpenContext,
  onOpenPdf,
}: KnowledgeFrameworkProps) {
  const [activeMapId, setActiveMapId] = useState<string>('overview');
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [mindmapError, setMindmapError] = useState<boolean>(false);
  const [mindmapRetry, setMindmapRetry] = useState<number>(0);
  const [openMoreMenuId, setOpenMoreMenuId] = useState<string | null>(null);

  const baseUrl = import.meta.env.BASE_URL;
  const activeMap = useMemo(
    () => MIND_MAPS.find((m) => m.id === activeMapId) ?? MIND_MAPS[0],
    [activeMapId],
  );

  const fileById = useMemo(() => {
    const m: Record<string, { urlPath: string; fileName: string }> = {};
    if (manifest) {
      for (const f of manifest.files) {
        m[f.id] = { urlPath: f.urlPath, fileName: f.fileName };
      }
    }
    return m;
  }, [manifest]);

  const cardById = useMemo(() => {
    const m: Record<string, KnowledgeCard> = {};
    for (const c of cards) m[c.id] = c;
    return m;
  }, [cards]);

  const cardProgress = useMemo(() => {
    const m: Record<string, { done: number; total: number }> = {};
    for (const c of cards) {
      const done = c.anchors.filter((_, idx) => Boolean(userState.checkedIds[`${c.id}-a-${idx}`])).length;
      m[c.id] = { done, total: c.anchors.length };
    }
    return m;
  }, [cards, userState.checkedIds]);

  const chapterProgress = useMemo(() => {
    const m: Record<string, { done: number; total: number }> = {};
    for (const ch of chapters) {
      const chCards = cards.filter((c) => c.chapterId === ch.id);
      const total = chCards.reduce((s, c) => s + c.anchors.length, 0);
      const done = chCards.reduce((s, c) => s + (cardProgress[c.id]?.done ?? 0), 0);
      m[ch.id] = { done, total };
    }
    return m;
  }, [chapters, cards, cardProgress]);

  const totalBookAnchors = useMemo(
    () => cards.reduce((s, c) => s + c.anchors.length, 0),
    [cards],
  );
  const totalBookDone = useMemo(
    () => Object.values(cardProgress).reduce((s, p) => s + p.done, 0),
    [cardProgress],
  );

  const starredSolvedCount = useMemo(
    () =>
      TEACHER_STARRED_EXERCISES.filter((item) => Boolean(userState.solvedProblems[item.problemId]))
        .length,
    [userState.solvedProblems],
  );

  const chapterMap = useMemo(() => {
    const m: Record<string, Chapter> = {};
    for (const c of chapters) m[c.id] = c;
    return m;
  }, [chapters]);

  return (
    <section aria-label="计算机网络知识框架与本地资料库">
      <div className="ledger-strip">
        <div>
          <h1 className="ledger-strip__title">计算机网络知识框架</h1>
          <p className="ledger-strip__desc">
            按五层体系结构梳理赖粤班 PPT 考纲与谢希仁第 9 版全书主线，内置 6 幅 R 矢量思维导图、64 页高清手写图谱与{' '}
            {manifest ? manifest.totalFiles : 112} 份课程原件（含第 9 版教案/大纲/习题解答与 408 历年真题）。
          </p>
        </div>
        <div className="exam-stats" aria-label="知识框架与资料库统计">
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest?.atlasPagesTotal ?? 64} 页</span>
            <span className="exam-stat__label">手写图谱</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? manifest.totalFiles : 112} 份</span>
            <span className="exam-stat__label">课程原件</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? manifest.pptSlidesIndexed.toLocaleString() : '4,753'}</span>
            <span className="exam-stat__label">PPT 索引页</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? `${manifest.totalSizeMB} MB` : '276.7 MB'}</span>
            <span className="exam-stat__label">原件总容量</span>
          </div>
        </div>
      </div>

      {/* Master Hub: ALL 27 Teacher-Starred Key Exercises Grouped Together (Ch1–Ch5) */}
      <section className="starred-hub" aria-labelledby="starred-hub-heading">
        <div className="starred-hub__head">
          <div className="starred-hub__title-wrap">
            <div className="starred-hub__badges">
              <span className="badge badge--ink">
                <Star size={12} aria-hidden="true" />
                <span>老师勾重点全集 · 共 {TEACHER_STARRED_TOTAL_COUNT} 题（{TEACHER_STARRED_EXERCISES.length} 课后题 + {TEACHER_STARRED_PPT9_MCQ_COUNT} PPT纯选 + 5 PPT大题）</span>
              </span>
              <span className="badge badge--accent num">
                课后题已掌握 {starredSolvedCount} / {TEACHER_STARRED_EXERCISES.length} 题
              </span>
            </div>
            <h2 id="starred-hub-heading" className="starred-hub__title">
              老师勾的重点考察习题与第 9 版 PPT 页码总入口（全部 {TEACHER_STARRED_TOTAL_COUNT} 题归拢）
            </h2>
            <p className="starred-hub__sub">
              上方 <strong>{TEACHER_STARRED_EXERCISES.length} 道课后重点习题</strong>点题号直达分步精讲；下方 <strong>{TEACHER_STARRED_PPT9_ITEMS.length} 组第 9 版 PPT 勾画页码</strong>（已配齐 <strong>{TEACHER_STARRED_PPT9_MCQ_COUNT} 道专属纯选择题</strong> + 5 道经典计算大题），点页码直达对应题，点右侧「翻原页」直开该页 PPT 原图。
            </p>
          </div>
          <div className="starred-hub__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onJumpToExtraBank(-511)}
            >
              <Shuffle size={14} aria-hidden="true" />
              <span>专刷老师勾 PPT 页码纯选择题 ({TEACHER_STARRED_PPT9_MCQ_COUNT} 题)</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onJumpToExtraBank(-35)}
            >
              <Layers size={14} aria-hidden="true" />
              <span>一键连刷全部 {TEACHER_STARRED_TOTAL_COUNT} 题</span>
            </button>
            {onJumpToStarredProblems && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => onJumpToStarredProblems()}
              >
                <ClipboardCheck size={14} aria-hidden="true" />
                <span>{TEACHER_STARRED_EXERCISES.length} 题分步精讲合集</span>
              </button>
            )}
            <a
              className="btn btn--accent-outline btn--sm"
              href={`${baseUrl}materials/kaodian/teacher-ppt-key-pages.pdf`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>勾画12条页码清单 (PDF)</span>
            </a>
            <a
              className="btn btn--accent-outline btn--sm"
              href={`${baseUrl}materials/kaodian/ch5-review-outline.html`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>第5章录音复习提纲 (HTML)</span>
            </a>
          </div>
        </div>

        <div className="starred-hub__rows">
          {TEACHER_STARRED_CHAPTER_GROUPS.map((grp) => (
            <div key={grp.chapterId} className="starred-hub__row">
              <div className="starred-hub__ch">
                <strong>{grp.label}</strong>
                <span className="num">{grp.items.length} 题</span>
              </div>
              <div className="starred-hub__pills">
                {grp.items.map((item) => {
                  const solved = Boolean(userState.solvedProblems[item.problemId]);
                  return (
                    <button
                      key={item.problemId}
                      type="button"
                      className={solved ? 'starred-pill starred-pill--solved' : 'starred-pill'}
                      title={`${item.code}${item.alias ? `（${item.alias}）` : ''} · ${item.shortTopic}（点击直达分步精讲）`}
                      onClick={() =>
                        onJumpToStarredProblems
                          ? onJumpToStarredProblems(item.problemId)
                          : onJumpToProblem?.(item.problemId)
                      }
                    >
                      <span className="starred-pill__code num">
                        {solved && <Check size={11} aria-hidden="true" />}
                        {item.code}
                        {item.alias && <span className="starred-pill__alias">/{item.alias}</span>}
                      </span>
                      <span className="starred-pill__topic">{item.shortTopic}</span>
                      {item.isNew && <span className="starred-pill__new">新</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="starred-hub__rows" style={{ marginTop: 'var(--space-3)', paddingTop: 'var(--space-3)', borderTop: '1px dashed var(--color-border-strong)' }}>
          {TEACHER_STARRED_PPT9_GROUPS.map((grp) => (
            <div key={grp.chapterId} className="starred-hub__row">
              <div className="starred-hub__ch">
                <strong>{grp.label}</strong>
                <span className="num">{grp.items.length} 组</span>
              </div>
              <div className="starred-hub__pills">
                {grp.items.map((item) => {
                  const pdfPath = `materials/kaodian/${item.docFile.replace('.pptx', '.pdf')}`;
                  const pptPath = `materials/kaodian/${item.docFile}`;
                  return (
                    <span key={item.questionId} className="starred-pill-split">
                      <button
                        type="button"
                        className="starred-pill-split__main"
                        title={`${grp.label} ${item.pages} · ${item.shortTopic}（点击直达对应刷题）`}
                        onClick={() => onJumpToExtraBank(-35, item.questionId)}
                      >
                        <span className="starred-pill__code num">{item.pages}</span>
                        <span className="starred-pill__topic">{item.shortTopic}</span>
                      </button>
                      <button
                        type="button"
                        className="starred-pill-split__ppt"
                        title={`直接翻开 ${grp.label} 第 ${item.slideNum} 页 PDF 原图`}
                        onClick={() =>
                          onOpenPdf({
                            kind: 'pdf',
                            pdfUrl: pdfPath,
                            title: `${grp.label} · ${item.pages} ${item.shortTopic}`,
                            subtitle: `${item.docFile}（第 ${item.slideNum} 页）`,
                            pageNum: item.slideNum,
                            downloadUrl: pptPath,
                            downloadName: item.docFile,
                            docKey: `kaodian-9ed-${item.chapterId}`,
                          })
                        }
                      >
                        <Presentation size={11} aria-hidden="true" />
                        <span>翻原页</span>
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 0. Fourteen Core Exam Special Topic Sprint Cards (Ch1-Ch5 Exam Scope + PPT Figures + Kaodian 7 Decks) */}
      <section className="fw-section" aria-labelledby="calc-topics-heading">
        <div className="fw-section__head">
          <div>
            <h2 id="calc-topics-heading" className="fw-section__title">
              14 大核心专题特训 + 考点全 14 份资料与课堂实录抽题（全书题库完整版）
            </h2>
            <p className="fw-section__sub">
              已完整恢复第 6–10 章（应用层 / 网络安全 / 多媒体 / 无线移动）、4.7–4.9 与码分复用 CDMA 全部历史题目；统一曼彻斯特编码为「低→高(↑)=1，高→低(↓)=0」；同步考点全 14 份资料与 4 次课堂实录整理笔记（共 95 题）、TCP 序号与确认号全源专题（49 题）、CSMA/CD 冲突检测特训（46 题）及核心考点纯选择题特训。
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-xs)', flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onJumpToExtraBank(-500)}
            >
              <Shuffle size={14} aria-hidden="true" />
              <span>一键标准组卷（20选×2分 + 6算×10分）</span>
            </button>
            <button
              type="button"
              className="btn btn--accent-outline btn--sm"
              onClick={() => onJumpToExtraBank(-510)}
            >
              <ClipboardCheck size={14} aria-hidden="true" />
              <span>核心考点纯选择题特训</span>
            </button>
          </div>
        </div>

        <div className="topic-sprint-grid">
          {[
            {
              paperId: -48,
              pid: 'tb-calc-t517',
              tag: '考点+课堂 · 95 题',
              title: '考前考点全 14 份资料 + 课堂实录抽题（12份PPT + 4次课堂笔记 + 12条页码清单）',
              meta: '59 纯单选 + 35 计算/订正',
              desc: '全量收纳考点文件夹 14 份资料与 10-03～11-09 全部课堂记录（含交换机自学习订正、全0/全1子网、VLSM、RIP/OSPF/BGP 封装与新版第9版 1–5 章课件）。',
            },
            {
              paperId: -47,
              pid: 'tb-calc-tcp-seq-all',
              tag: '新增深挖 · 49 题',
              title: 'TCP 序号 (seq) 与确认号 (ack) 全考点专项（小题 + 全源汇总）',
              meta: '20 选择 + 28 计算/小题',
              desc: '深挖教材 12 处高亮并汇总全部 PDF/PPT/408/60 套真题：32 位序号回绕 PAWS、SYN/FIN 消耗、双向传输、失序缓存累积跃升、SACK 边界与半关闭。',
            },
            {
              paperId: -49,
              pid: 'tb-calc-csmacd-all',
              tag: '新增深挖 · 46 题',
              title: 'CSMA/CD 冲突检测全考点特训（第3章31页新讲义 + 全源汇总）',
              meta: '34 客观 + 12 时空计算',
              desc: '全量提炼第3章 31 页 CSMA/CD 讲义与真题：2τ=51.2μs/64B、5-4-3 规则、截断二进制指数退避、576bit 与 T3-09 7 节点时空图、S_max 与载波延伸。',
            },
            {
              paperId: -31,
              pid: 'tb-calc-t113',
              tag: '专题一 · 18 题',
              title: '带宽、时延与吞吐量（含 T1-03/05/07/11/13）',
              meta: '计算大题 + 选择判断',
              desc: '覆盖 T1-03 发送/传播时延对比、T1-05 封装效率、T1-07 反求带宽、T1-11 分组流水线时延与 T1-13 串行瓶颈吞吐量。',
            },
            {
              paperId: -32,
              pid: 'exam-a-calc2',
              tag: '专题二 · 17 题',
              title: '奈奎斯特、香农与曼彻斯特编码（低→高=1）',
              meta: '含 T2-01/02/03 · 统一约定',
              desc: '固定统一曼彻斯特编码「低→高(↑)=1，高→低(↓)=0」，覆盖 2W·log2(V)、dB↔S/N 换算、香农增量 T2-03 与波特率计算。',
            },
            {
              paperId: -33,
              pid: 'tb-calc-t301',
              tag: '专题三 · 16 题',
              title: 'CRC 循环冗余校验与差错检测',
              meta: '含 T3-01/02 + 03.pptx 勘误',
              desc: '覆盖逐位模 2 异或除法、多项式缺项补 0、03.pptx 第 30 页除数多项式防坑、1/2 位翻转检错与“无差错接受 ≠ 可靠传输”。',
            },
            {
              paperId: -36,
              pid: 'tb-calc-t312',
              tag: '专题四 · 8 题',
              title: '集线器 vs 交换机（自学习/碰撞域/吞吐量）',
              meta: '含 T3-12/13/15 + PPT原图',
              desc: '对比物理层集线器共享带宽与二层交换机独享带宽、碰撞域/广播域隔离、源学目的转自学习表与学院网最大吞吐量。',
            },
            {
              paperId: -37,
              pid: 'exam-a-comp1',
              tag: '专题五 · 8 题',
              title: 'IP 地址与硬件地址 (MAC) 逐跳交互与 ARP',
              meta: '含 04.pptx 新增第82页原图',
              desc: '掌握端到端源/目的 IP 不变 vs 逐跳源/目的 MAC 改写、ARP 广播请求网关/主机 MAC 与单播响应及四种典型解析场景。',
            },
            {
              paperId: -38,
              pid: 'tb-calc-t404',
              tag: '专题六 · 10 题',
              title: 'IPv4 TTL、分片片偏移与子网划分/VLSM',
              meta: '含 T4-04/05/13/14 + 04.pptx 第130页',
              desc: '攻克 TTL 逐跳减 1 与 ICMP 超时、分片载荷必为 8B 倍数与片偏移计算、30.138.118/23 变长子网划分二叉树与三级编址透明性。',
            },
            {
              paperId: -39,
              pid: 'tb-calc-t437',
              tag: '专题七 · 8 题',
              title: '路由查找、最长前缀、合并网聚合与 RIP',
              meta: '含 T4-02/27/37 + PPT原图',
              desc: '精算路由器 CIDR 合并网/路由聚合（防路由黑洞）、最长前缀逐位匹配、默认路由兜底与 RIP 距离向量表更新。',
            },
            {
              paperId: -34,
              pid: 'tb-calc-t513',
              tag: '专题八 · 19 题',
              title: 'TCP 停止等待、超时重传、连续 ARQ 与 RTO',
              meta: '含 T5-12/13 + PPT原图',
              desc: '涵盖停止等待确认丢失/迟到与信道利用率、连续 ARQ 累积确认、T5-13 RTT_S 递推平滑、RFC 6298 RTO 与 Karn 退避。',
            },
            {
              paperId: -44,
              pid: 'tb-calc-t517',
              tag: '专题九 · 8 题',
              title: 'TCP 序号/确认号、rwnd 滑动窗口与 cwnd 拥塞',
              meta: '含 T5-14/17/32 + PPT原图',
              desc: '吃透字节序号与 ack 精算、T5-32 窗口 8 步演化（忽略迟到 ACK）、swnd=min(rwnd,cwnd)、T5-14 慢启动与 T5-17 快恢复。',
            },
            {
              paperId: -45,
              pid: 'tb-calc-t534',
              tag: '专题十 · 8 题',
              title: 'TCP 三次握手、四次挥手与有限状态机',
              meta: '含 T5-34 + 完整状态机原图',
              desc: '内嵌 PPT 三报文握手、四报文挥手与 11 状态有限状态机全图，深挖 SYN/FIN 序号消耗、2MSL 与 SYN-RCVD→CLOSING。',
            },
            {
              paperId: -46,
              pid: 'tb-calc-t105',
              tag: '专题十一 · 8 题',
              title: '各层协议首部全景（MAC / IPv4 / UDP / TCP）',
              meta: '1-4-8 单位口诀 + 四层首部原图',
              desc: '一网打尽以太网 MAC 帧、IPv4 20B、UDP 8B+伪首部与 TCP 20B 首部字段位数、计量单位、协议号与校验和范围对比。',
            },
            {
              paperId: -35,
              pid: 'tb-calc-t101',
              tag: '老师勾全集 · 90 题',
              title: '老师勾重点考察全集（34 课后题 + 51 PPT 纯选 + 5 PPT 大题）',
              meta: '第 1～5 章全归拢 90 题',
              desc: '集齐 34 道勾画课后习题 + 51 道第 9 版 PPT 勾画页码纯选择题 + 5 道经典计算大题（每题配高清原图与直翻 PPT 页码）！',
            },
          ].map((tp) => (
            <article key={tp.paperId} className="topic-sprint-card">
              <div className="topic-sprint-card__head">
                <span className="tag tag--ink">{tp.tag}</span>
                <span className="topic-sprint-card__meta num">{tp.meta}</span>
              </div>
              <h3 className="topic-sprint-card__title">{tp.title}</h3>
              <p className="topic-sprint-card__desc">{tp.desc}</p>
              <div className="topic-sprint-card__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onJumpToExtraBank(tp.paperId)}
                >
                  <Layers size={13} aria-hidden="true" />
                  <span>进入专题刷题</span>
                </button>
                {onJumpToProblem && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onJumpToProblem(tp.pid)}
                  >
                    <ClipboardCheck size={13} aria-hidden="true" />
                    <span>看分步精讲</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 1. R Vector Mind Map Studio */}
      <section className="fw-section" aria-labelledby="mindmap-studio-heading">
        <div className="fw-section__head">
          <div>
            <h2 id="mindmap-studio-heading" className="fw-section__title">
              一、矢量思维导图
            </h2>
            <p className="fw-section__sub">{activeMap.caption}</p>
          </div>
        </div>

        <div className="fw-card" style={{ padding: 'var(--space-md)', border: 'var(--rule-hair) solid var(--color-rule)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-sm)', marginBottom: 'var(--space-sm)' }}>
            <div className="chip-scroll-row" role="tablist" aria-label="选择思维导图章节">
              {MIND_MAPS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  className="chapter-chip"
                  aria-selected={activeMapId === m.id}
                  onClick={() => {
                    setActiveMapId(m.id);
                    setZoomPct(100);
                    setMindmapError(false);
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="fw-zoom-bar">
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setZoomPct((z) => Math.max(50, z - 25))}
                disabled={zoomPct <= 50}
                aria-label="缩小思维导图"
              >
                <ZoomOut size={14} aria-hidden="true" />
              </button>
              <span className="fw-zoom-val">{zoomPct}%</span>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setZoomPct((z) => Math.min(200, z + 25))}
                disabled={zoomPct >= 200}
                aria-label="放大思维导图"
              >
                <ZoomIn size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => setZoomPct(100)}
              >
                适应宽度
              </button>
              <a
                className="btn btn--quiet btn--sm"
                href={`${baseUrl}mindmaps/${activeMap.file}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={13} aria-hidden="true" />
                新窗口看大图
              </a>
              <a
                className="btn btn--secondary btn--sm"
                href={`${baseUrl}mindmaps/${activeMap.file}`}
                download={activeMap.file}
              >
                <Download size={13} aria-hidden="true" />
                下载 SVG 原图
              </a>
            </div>
          </div>

          <div className="mindmap-viewport">
            {mindmapError ? (
              <div className="state-panel state-panel--error" style={{ margin: 'var(--space-md) 0' }}>
                <p>矢量思维导图（{activeMap.file}）加载受阻，请点击重试或新窗口打开原图。</p>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => {
                    setMindmapError(false);
                    setMindmapRetry((n) => n + 1);
                  }}
                >
                  重新加载导图
                </button>
              </div>
            ) : (
              <div className="mindmap-canvas" style={{ width: `${zoomPct}%` }}>
                <img
                  key={`${activeMap.file}-${mindmapRetry}`}
                  src={`${baseUrl}mindmaps/${activeMap.file}${mindmapRetry > 0 ? `?r=${mindmapRetry}` : ''}`}
                  alt={activeMap.caption}
                  className="mindmap-img"
                  loading="eager"
                  decoding="sync"
                  onLoad={() => setMindmapError(false)}
                  onError={() => setMindmapError(true)}
                />
              </div>
            )}
          </div>

          {/* Clickable Framework Nodes -> Direct Golden-Orange Guided Textbook Walkthrough */}
          <div className="fw-node-strip" aria-label="本图可点击节点直达书上金橙高亮批注">
            <div className="fw-node-strip__head">
              <span className="fw-node-strip__title">
                <Highlighter size={14} aria-hidden="true" />
                <span>
                  {activeMap.chapterId === 'all'
                    ? '点选任意章框，直接进入「全书逐页带过」过完书上金橙色高亮批注'
                    : '点选本图任意知识模块框，直达书上对应金橙色高亮段落并顺着带过全章'}
                </span>
              </span>
              <button
                type="button"
                className="btn btn--gold btn--xs"
                onClick={() =>
                  onJumpToHighlightGuide({
                    chapterId: activeMap.chapterId,
                    mode: 'book',
                  })
                }
              >
                <Highlighter size={12} aria-hidden="true" />
                <span>
                  {activeMap.chapterId === 'all'
                    ? `一键带过全书 ${totalBookAnchors} 处高亮 (${totalBookDone}/${totalBookAnchors})`
                    : `从头带过本章全部高亮 (${chapterProgress[activeMap.chapterId]?.done ?? 0}/${chapterProgress[activeMap.chapterId]?.total ?? 0})`}
                </span>
              </button>
            </div>

            <div className="fw-node-box-grid">
              {activeMap.chapterId === 'all'
                ? chapters.map((ch) => {
                    const prog = chapterProgress[ch.id] ?? { done: 0, total: 0 };
                    const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className="fw-node-box"
                        onClick={() =>
                          onJumpToHighlightGuide({
                            chapterId: ch.id,
                            mode: 'book',
                          })
                        }
                      >
                        <span className="fw-node-box__top">
                          <strong>
                            {ch.title.startsWith('第') ? ch.title : `第 ${ch.num} 章 ${ch.title}`}
                          </strong>
                          <span className="fw-node-box__arrow" aria-hidden="true">
                            直达勾书 <ArrowRight size={12} />
                          </span>
                        </span>
                        <span className="fw-node-box__meta num">
                          已勾 {prog.done} / {prog.total} 处金橙高亮（{pct}%）
                        </span>
                        <span className="rail-item__bar" aria-hidden="true">
                          <span className="rail-item__bar-fill" style={{ width: `${pct}%` }} />
                        </span>
                      </button>
                    );
                  })
                : cards
                    .filter((c) => c.chapterId === activeMap.chapterId)
                    .map((card) => {
                      const prog = cardProgress[card.id] ?? { done: 0, total: card.anchors.length };
                      const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
                      const firstCid = card.anchors[0]?.corpusId;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          className="fw-node-box"
                          onClick={() =>
                            onJumpToHighlightGuide({
                              chapterId: card.chapterId,
                              cardId: card.id,
                              corpusId: firstCid,
                              mode: 'book',
                            })
                          }
                        >
                          <span className="fw-node-box__top">
                            <strong>{card.title}</strong>
                            <span className="fw-node-box__arrow" aria-hidden="true">
                              带过高亮 <ArrowRight size={12} />
                            </span>
                          </span>
                          <span className="fw-node-box__meta num">
                            {card.syllabusTag} · 已勾 {prog.done}/{prog.total} 处
                          </span>
                          <span className="rail-item__bar" aria-hidden="true">
                            <span className="rail-item__bar-fill" style={{ width: `${pct}%` }} />
                          </span>
                        </button>
                      );
                    })}
            </div>
          </div>
        </div>

        {/* High-Res Handwritten Mind-Map Atlases (64 pages) + Study Notes & Handout Direct Launch Strip */}
        <div className="direct-locate-bar" style={{ marginTop: 'var(--space-md)', flexWrap: 'wrap', gap: 'var(--space-xs)' }}>
          <span className="direct-locate-bar__label">手写图谱与笔记直看：</span>
          {(['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6'] as const).map((cid, idx) => {
            const atlas = manifest?.atlases?.[cid] ?? ATLAS_FALLBACK[cid];
            return (
              <button
                key={cid}
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() =>
                  onOpenPdf({
                    kind: 'pdf',
                    pdfUrl: atlas.pdfUrl,
                    title: atlas.title,
                    subtitle: atlas.fileName,
                    pageNum: 1,
                    totalPages: atlas.pages,
                    downloadUrl: atlas.pdfUrl,
                    downloadName: atlas.fileName,
                  })
                }
              >
                <FileText size={13} aria-hidden="true" />
                第{idx + 1}章图谱 ({atlas.pages}页)
              </button>
            );
          })}
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/notes/kaoyan-notes-92p.pdf',
                title: '计算机网络考研笔记（92页）',
                subtitle: '含王道图文讲解与全文检索',
                pageNum: 1,
                totalPages: 92,
                downloadUrl: 'materials/notes/kaoyan-notes-92p.pdf',
                downloadName: '计算机网络考研笔记【92页】.pdf',
                docKey: 'notes-kaoyan-92p',
              })
            }
          >
            <BookOpen size={13} aria-hidden="true" />
            考研笔记 (92页)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/notes/lecture-handout-20p.pdf',
                title: '计算机网络核心讲义（20页）',
                subtitle: '8学时速记讲义与全文检索',
                pageNum: 1,
                totalPages: 20,
                downloadUrl: 'materials/notes/lecture-handout-20p.pdf',
                downloadName: '计算机网络讲义【20页】.pdf',
                docKey: 'notes-handout-20p',
              })
            }
          >
            <BookOpen size={13} aria-hidden="true" />
            核心讲义 (20页)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onJumpToExtraBank(-41)}
          >
            <Layers size={13} aria-hidden="true" />
            408 考研真题含2026 (65题)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onJumpToExtraBank(-43)}
          >
            <BookOpen size={13} aria-hidden="true" />
            第9版重点习题解答 T1~T5 (109题)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/ninth-ed/lesson-plan-9ed.pdf',
                title: '谢希仁《计算机网络》（第9版）官方完整教案（273页）',
                subtitle: '教案-计算机网络（46+10）.doc',
                pageNum: 1,
                totalPages: 273,
                downloadUrl: 'materials/ninth-ed/lesson-plan-9ed.doc',
                downloadName: '谢希仁《计算机网络》（第9版）教案-计算机网络（46+10）.doc',
                docKey: 'lesson-plan-9ed',
              })
            }
          >
            <FileText size={13} aria-hidden="true" />
            第9版教案 (273页)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/ninth-ed/syllabus-9ed.pdf',
                title: '谢希仁《计算机网络》（第9版）教学大纲（52+12）',
                subtitle: '教学大纲-计算机网络（52+12）.doc',
                pageNum: 1,
                totalPages: 7,
                downloadUrl: 'materials/ninth-ed/syllabus-9ed.doc',
                downloadName: '谢希仁《计算机网络》（第9版）教学大纲-计算机网络（52+12）.doc',
                docKey: 'syllabus-9ed',
              })
            }
          >
            <FileText size={13} aria-hidden="true" />
            第9版大纲 (7页)
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onJumpToNotesSearch}>
            <Search size={13} aria-hidden="true" />
            全文搜讲义、教案与笔记 (1,662页)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/kaodian/fuxi-2026-exercises.pdf',
                title: '2026 期末复习重点习题精讲（18页 PDF）',
                subtitle: '复习2026 - 习题 (1).pptx',
                pageNum: 1,
                totalPages: 18,
                downloadUrl: 'materials/kaodian/fuxi-2026-exercises.pptx',
                downloadName: '复习2026 - 习题 (1).pptx',
                docKey: 'kaodian-fuxi-2026-ex',
              })
            }
          >
            <FileText size={13} aria-hidden="true" />
            2026复习习题 (18页)
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              onOpenPdf({
                kind: 'pdf',
                pdfUrl: 'materials/kaodian/fuxi-review.pdf',
                title: '考前总复习完整课件（217页 PDF）',
                subtitle: '复习.pptx',
                pageNum: 1,
                totalPages: 217,
                downloadUrl: 'materials/kaodian/fuxi-review.pptx',
                downloadName: '复习.pptx',
                docKey: 'kaodian-fuxi-review',
              })
            }
          >
            <FileText size={13} aria-hidden="true" />
            考前总复习 (217页)
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={onJumpToMaterialsArchive}>
            <FolderOpen size={13} aria-hidden="true" />
            {manifest ? manifest.totalFiles : 119} 份原始资料库
          </button>
        </div>
      </section>

      {/* 2. Ch1-Ch6 Structured Framework & Formulas */}
      <section className="fw-section" aria-labelledby="chapter-blueprint-heading">
        <div className="fw-section__head">
          <div>
            <h2 id="chapter-blueprint-heading" className="fw-section__title">
              二、五层模型与第 1-6 章框架
            </h2>
            <p className="fw-section__sub">
              点击五层协议栈任意一层，直接定位至对应章节考纲主线、必背公式与刷题入口。
            </p>
          </div>
        </div>

        <div className="layer-stack" aria-label="五层协议栈快速导航">
          {[
            { id: 'ch6', layer: '应用层', chapter: '第 6 章', summary: 'DNS / HTTP / SMTP / FTP 端口与报文交互' },
            { id: 'ch5', layer: '运输层', chapter: '第 5 章', summary: 'UDP / TCP 三次握手 / 可靠传输 / 拥塞控制' },
            { id: 'ch4', layer: '网络层', chapter: '第 4 章', summary: 'IPv4 划分子网与 CIDR / ARP / RIP / OSPF / BGP' },
            { id: 'ch3', layer: '数据链路层', chapter: '第 3 章', summary: 'CRC 检错 / CSMA/CD / 透明传输 / 交换机自学习' },
            { id: 'ch2', layer: '物理层', chapter: '第 2 章', summary: '奈氏准则 / 香农公式 / 编码与复用' },
          ].map((item) => {
            const prog = chapterProgress[item.id] ?? { done: 0, total: 0 };
            return (
              <div key={item.id} className="layer-stack__row-wrap">
                <button
                  type="button"
                  className="layer-stack__row"
                  onClick={() => {
                    document.getElementById(`fw-chapter-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  <span className="layer-stack__head">
                    <span className={`layer-badge layer-badge--${item.id}`}>{item.layer}</span>
                    <strong className="layer-stack__ch">{item.chapter}</strong>
                  </span>
                  <span className="layer-stack__summary">{item.summary}</span>
                </button>
                <button
                  type="button"
                  className="fw-table-link"
                  title={`进入${item.chapter}全书金橙色高亮批注带过`}
                  onClick={() =>
                    onJumpToHighlightGuide({
                      chapterId: item.id,
                      mode: 'book',
                    })
                  }
                >
                  <Highlighter size={12} aria-hidden="true" />
                  <span className="num">
                    带过高亮 {prog.done}/{prog.total}
                  </span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <div className="layer-stack__caption">
            <span>第 1 章 体系结构总纲（性能指标、三种交换与 6 种拓扑基础）</span>
            <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 'var(--space-xs)' }}>
              <button
                type="button"
                className="btn btn--tertiary btn--sm"
                onClick={() => {
                  document.getElementById('fw-chapter-ch1')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                跳到第 1 章框
              </button>
              <button
                type="button"
                className="fw-table-link"
                onClick={() =>
                  onJumpToHighlightGuide({
                    chapterId: 'ch1',
                    mode: 'book',
                  })
                }
              >
                <Highlighter size={12} aria-hidden="true" />
                <span className="num">
                  带过第 1 章高亮 {chapterProgress.ch1?.done ?? 0}/{chapterProgress.ch1?.total ?? 0}
                </span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="fw-chapter-list">
          {CHAPTER_BLUEPRINTS.map((bp) => {
            const ch = chapterMap[bp.chapterId];
            const chCards = cards.filter((c) => c.chapterId === bp.chapterId);
            const chProblems = problems.filter((p) => p.chapterId === bp.chapterId);
            const firstAnchor = chCards[0]?.anchors[0];
            const tbFile = fileById[bp.textbookFileId];
            const pptFileObj = fileById[bp.pptFileId];
            const cleanChapterTitle = ch ? ch.title.replace(/^第\s*\d+\s*章\s*/, '') : '';
            const atlas = manifest?.atlases?.[bp.chapterId] ?? ATLAS_FALLBACK[bp.chapterId];
            const kyPage = KAOYAN_START_PAGE[bp.chapterId] ?? 1;
            const hoPage = HANDOUT_START_PAGE[bp.chapterId] ?? 1;
            const isMoreOpen = openMoreMenuId === bp.chapterId;

            return (
              <article key={bp.chapterId} id={`fw-chapter-${bp.chapterId}`} className="fw-chapter-card">
                <header className="fw-chapter-card__head">
                  <div className="fw-chapter-card__title-row">
                    <span className={`layer-badge ${bp.chapterId !== 'ch1' ? `layer-badge--${bp.chapterId}` : ''}`}>
                      {bp.layerTag}
                    </span>
                    <h3 className="fw-chapter-card__title">
                      {ch ? `第 ${ch.num} 章 ${cleanChapterTitle}` : bp.chapterId}
                    </h3>
                  </div>
                  <div className="fw-chapter-card__counts">
                    <span className="tag">{chCards.length} 张考纲卡</span>
                    <span className="tag">{chProblems.length} 道精讲</span>
                    <span className="tag tag--accent">{bp.pptFile}</span>
                  </div>
                </header>

                <div className="fw-chapter-grid">
                  <div className="fw-col">
                    <div className="fw-col__label">
                      教材与 PPT 章节主线（点任意一条直达书上金橙色高亮批注带过）
                    </div>
                    <ul className="fw-bullets fw-bullets--linked">
                      {bp.sections.map((sec, idx) => {
                        const cProg = cardProgress[sec.cardId];
                        const cardObj = cardById[sec.cardId];
                        return (
                          <li key={idx}>
                            <button
                              type="button"
                              className="fw-bullet-link"
                              title={`点击直达「${cardObj?.title ?? sec.label}」对应的教材金橙色高亮段落`}
                              onClick={() =>
                                onJumpToHighlightGuide({
                                  chapterId: bp.chapterId,
                                  cardId: sec.cardId,
                                  corpusId: sec.corpusId,
                                  mode: 'book',
                                })
                              }
                            >
                              <Highlighter size={13} className="fw-bullet-link__icon" aria-hidden="true" />
                              <span className="fw-bullet-link__text">{sec.label}</span>
                              {cProg && (
                                <span className="fw-bullet-link__badge num">
                                  {cProg.done}/{cProg.total} 处
                                  <ArrowRight size={11} aria-hidden="true" />
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="fw-col">
                    <div className="fw-col__label">必背公式与考场防坑</div>
                    <div className="fw-formulas role-derive">
                      {bp.formulas.map((f, idx) => (
                        <div key={idx} className="fw-formula-row">
                          <RichInline text={f} />
                        </div>
                      ))}
                    </div>
                    <div className="fw-trap-note role-warn" style={{ marginTop: 'var(--space-xs)' }}>
                      <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px', color: 'var(--color-warn-ink)' }} />
                      <p style={{ margin: 0, fontSize: 'var(--text-xs)' }}>
                        <strong>高频易错：</strong>
                        <RichInline text={bp.examTraps} />
                      </p>
                    </div>
                  </div>
                </div>

                <div className="fw-chapter-actions">
                  <button
                    type="button"
                    className="btn btn--gold btn--sm"
                    onClick={() =>
                      onJumpToHighlightGuide({
                        chapterId: bp.chapterId,
                        mode: 'book',
                      })
                    }
                  >
                    <Highlighter size={13} aria-hidden="true" />
                    <span>
                      带过本章金橙高亮 ({chapterProgress[bp.chapterId]?.done ?? 0}/
                      {chapterProgress[bp.chapterId]?.total ?? 0})
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onJumpToChapterQuiz(bp.chapterId)}
                  >
                    <Layers size={13} aria-hidden="true" />
                    按本章单题刷题
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onJumpToChapterCards(bp.chapterId)}
                  >
                    <BookOpen size={13} aria-hidden="true" />
                    按节精读 ({chCards.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onJumpToChapterProblems(bp.chapterId)}
                  >
                    <ClipboardCheck size={13} aria-hidden="true" />
                    看本章精讲 ({chProblems.length})
                  </button>

                  <div className="more-menu-wrap">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      aria-expanded={isMoreOpen}
                      onClick={() => setOpenMoreMenuId(isMoreOpen ? null : bp.chapterId)}
                    >
                      更多资料
                      <ChevronDown size={13} aria-hidden="true" />
                    </button>
                    {isMoreOpen && (
                      <div className="more-menu-popover" role="menu">
                        {atlas && (
                          <button
                            type="button"
                            className="more-menu-item"
                            role="menuitem"
                            onClick={() => {
                              setOpenMoreMenuId(null);
                              onOpenPdf({
                                kind: 'pdf',
                                pdfUrl: atlas.pdfUrl,
                                title: atlas.title,
                                subtitle: atlas.fileName,
                                pageNum: 1,
                                totalPages: atlas.pages,
                                downloadUrl: atlas.pdfUrl,
                                downloadName: atlas.fileName,
                              });
                            }}
                          >
                            <span>高清手写图谱</span>
                            <span style={{ color: 'var(--color-muted)' }}>{atlas.pages}页</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="more-menu-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenMoreMenuId(null);
                            onOpenPdf({
                              kind: 'pdf',
                              pdfUrl: 'materials/notes/kaoyan-notes-92p.pdf',
                              title: '计算机网络考研笔记（92页）',
                              subtitle: `定位至第 ${ch?.num ?? ''} 章起点`,
                              pageNum: kyPage,
                              totalPages: 92,
                              downloadUrl: 'materials/notes/kaoyan-notes-92p.pdf',
                              downloadName: '计算机网络考研笔记【92页】.pdf',
                              docKey: 'notes-kaoyan-92p',
                            });
                          }}
                        >
                          <span>考研笔记</span>
                          <span style={{ color: 'var(--color-muted)' }}>P{kyPage}</span>
                        </button>
                        <button
                          type="button"
                          className="more-menu-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenMoreMenuId(null);
                            onOpenPdf({
                              kind: 'pdf',
                              pdfUrl: 'materials/notes/lecture-handout-20p.pdf',
                              title: '计算机网络核心讲义（20页）',
                              subtitle: `定位至第 ${ch?.num ?? ''} 章学时`,
                              pageNum: hoPage,
                              totalPages: 20,
                              downloadUrl: 'materials/notes/lecture-handout-20p.pdf',
                              downloadName: '计算机网络讲义【20页】.pdf',
                              docKey: 'notes-handout-20p',
                            });
                          }}
                        >
                          <span>核心讲义</span>
                          <span style={{ color: 'var(--color-muted)' }}>P{hoPage}</span>
                        </button>
                        <button
                          type="button"
                          className="more-menu-item"
                          role="menuitem"
                          onClick={() => {
                            setOpenMoreMenuId(null);
                            onJumpToReaderDoc(bp.pptFile, true);
                          }}
                        >
                          <span>检索 {bp.pptFile} 全文</span>
                        </button>
                        {firstAnchor && (
                          <button
                            type="button"
                            className="more-menu-item"
                            role="menuitem"
                            onClick={() => {
                              setOpenMoreMenuId(null);
                              onOpenContext(firstAnchor.corpusId, firstAnchor.highlight);
                            }}
                          >
                            <span>翻看本章教材原文</span>
                          </button>
                        )}
                        {pptFileObj && (
                          <a
                            className="more-menu-item"
                            role="menuitem"
                            href={`${baseUrl}${pptFileObj.urlPath}`}
                            download={pptFileObj.fileName}
                            onClick={() => setOpenMoreMenuId(null)}
                          >
                            <span>下载 {bp.pptFile}</span>
                            <Download size={12} aria-hidden="true" />
                          </a>
                        )}
                        {tbFile && (
                          <a
                            className="more-menu-item"
                            role="menuitem"
                            href={`${baseUrl}${tbFile.urlPath}`}
                            download={tbFile.fileName}
                            onClick={() => setOpenMoreMenuId(null)}
                          >
                            <span>下载教材 Word</span>
                            <Download size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Cross-Chapter Exam Comparison Cheatsheets */}
      <section className="fw-section" aria-labelledby="cheatsheet-heading">
        <div className="fw-section__head">
          <div>
            <h2 id="cheatsheet-heading" className="fw-section__title">
              三、跨章高频对照速查表
            </h2>
            <p className="fw-section__sub">
              五层设备隔离域、熟知端口、三层四表防混、RIP/OSPF 格式防坑与 6 种网络拓扑结构全对照，选择、填空与综合拓扑题考前速扫保底。
            </p>
          </div>
        </div>

        <div className="exam-table-scroll fw-table-gap">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>五层体系层次</th>
                <th>传输数据单元（PDU）</th>
                <th>核心协议</th>
                <th>典型互连设备</th>
                <th>冲突域 / 广播域与核心职责</th>
                <th>书上高亮</th>
              </tr>
            </thead>
            <tbody>
              {LAYER_COMPARE_ROWS.map((row, rIdx) => {
                const badgeCls = ['layer-badge--ch2', 'layer-badge--ch3', 'layer-badge--ch4', 'layer-badge--ch5', 'layer-badge--ch6'][rIdx] ?? '';
                return (
                  <tr key={row.layer}>
                    <td>
                      <span className={`layer-badge ${badgeCls}`}>{row.layer}</span>
                    </td>
                    <td>{row.pdu}</td>
                    <td>{row.protocols}</td>
                    <td>{row.device}</td>
                    <td>{row.domain}</td>
                    <td>
                      <button
                        type="button"
                        className="fw-table-link"
                        onClick={() =>
                          onJumpToHighlightGuide({
                            chapterId: row.chapterId,
                            cardId: row.cardId,
                            corpusId: row.corpusId,
                            mode: 'book',
                          })
                        }
                      >
                        <span>高亮</span>
                        <ArrowRight size={11} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="exam-table-scroll fw-table-gap">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>应用层 / 路由协议</th>
                <th>底层运输协议</th>
                <th>熟知端口号</th>
                <th>考场核心辨析要点</th>
                <th>书上高亮</th>
              </tr>
            </thead>
            <tbody>
              {PORT_TABLE_ROWS.map((row) => (
                <tr key={row.proto}>
                  <td>
                    <strong>{row.proto}</strong>
                  </td>
                  <td>{row.transport}</td>
                  <td>
                    <span className="port-pill">{row.port}</span>
                  </td>
                  <td>{row.role}</td>
                  <td>
                    <button
                      type="button"
                      className="fw-table-link"
                      onClick={() =>
                        onJumpToHighlightGuide({
                          chapterId: row.chapterId,
                          cardId: row.cardId,
                          corpusId: row.corpusId,
                          mode: 'book',
                        })
                      }
                    >
                      <span>高亮</span>
                      <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="exam-table-scroll fw-table-gap">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>三层四表防混对照</th>
                <th>所在层次与设备</th>
                <th>核心映射关系</th>
                <th>考场防混排雷</th>
                <th>书上高亮</th>
              </tr>
            </thead>
            <tbody>
              {THREE_LAYER_TABLES_ROWS.map((row) => (
                <tr key={row.name}>
                  <td>
                    <strong>{row.name}</strong>
                  </td>
                  <td>
                    <RichInline text={row.layerDevice} />
                  </td>
                  <td>
                    <RichInline text={row.mapping} />
                  </td>
                  <td>
                    <RichInline text={row.pitfall} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="fw-table-link"
                      onClick={() =>
                        onJumpToHighlightGuide({
                          chapterId: row.chapterId,
                          cardId: row.cardId,
                          corpusId: row.corpusId,
                          mode: 'book',
                        })
                      }
                    >
                      <span>高亮</span>
                      <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="exam-table-scroll fw-table-gap">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>高频路由与格式防坑</th>
                <th>正确口径 / 规范格式</th>
                <th>核心特征与原理依据</th>
                <th>高频陷阱排雷</th>
                <th>书上高亮</th>
              </tr>
            </thead>
            <tbody>
              {ROUTING_AND_FORMAT_ROWS.map((row) => (
                <tr key={row.topic}>
                  <td>
                    <strong>{row.topic}</strong>
                  </td>
                  <td>
                    <RichInline text={row.rule} />
                  </td>
                  <td>
                    <RichInline text={row.keyPoint} />
                  </td>
                  <td>
                    <RichInline text={row.pitfall} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="fw-table-link"
                      onClick={() =>
                        onJumpToHighlightGuide({
                          chapterId: row.chapterId,
                          cardId: row.cardId,
                          corpusId: row.corpusId,
                          mode: 'book',
                        })
                      }
                    >
                      <span>高亮</span>
                      <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="exam-table-scroll">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>网络拓扑形状（6 种）</th>
                <th>物理 / 逻辑结构特征</th>
                <th>核心优点</th>
                <th>主要缺点 / 风险</th>
                <th>典型实例与课件定位</th>
                <th>书上高亮</th>
              </tr>
            </thead>
            <tbody>
              {TOPOLOGY_COMPARE_ROWS.map((row) => (
                <tr key={row.shape}>
                  <td>
                    <strong>{row.shape}</strong>
                  </td>
                  <td>{row.feature}</td>
                  <td>{row.pros}</td>
                  <td>{row.cons}</td>
                  <td>{row.examples}</td>
                  <td>
                    <button
                      type="button"
                      className="fw-table-link"
                      onClick={() =>
                        onJumpToHighlightGuide({
                          chapterId: row.chapterId,
                          cardId: row.cardId,
                          corpusId: row.corpusId,
                          mode: 'book',
                        })
                      }
                    >
                      <span>高亮</span>
                      <ArrowRight size={11} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
