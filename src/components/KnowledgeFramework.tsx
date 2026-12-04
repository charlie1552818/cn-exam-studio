import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Presentation,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  Chapter,
  ContextDrawerTarget,
  KnowledgeCard,
  MaterialsManifest,
  Problem,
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

const BANK_ID_TO_PAPER: Record<string, number> = {
  'bank1-xie-81p': -11,
  'bank2-23ch-56p': -12,
  'bank5-final-mock': -15,
  'bank7-comp-30p': -17,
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
    caption: '《计算机网络》五层协议体系与第 1–6 章核心考点全景（R 4.6.1 svglite 矢量绘制）',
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
    caption: '第 2 章：物理层四大特性、奈氏准则与香农公式、曼彻斯特编码、FDM/TDM/STDM/WDM/CDMA',
  },
  {
    id: 'ch3',
    label: '第3章 链路层',
    file: 'ch3-mindmap.svg',
    chapterId: 'ch3',
    caption: '第 3 章：成帧/透明传输/差错检测、CRC 模 2 除法、PPP、CSMA/CD 争用期 64B、交换机与 VLAN',
  },
  {
    id: 'ch4',
    label: '第4章 网络层',
    file: 'ch4-mindmap.svg',
    chapterId: 'ch4',
    caption: '第 4 章：IPv4/CIDR/VLSM、最长前缀匹配、IP 分片、ARP 四种情况、RIP/OSPF/BGP、NAT/IPv6',
  },
  {
    id: 'ch5',
    label: '第5章 运输层',
    file: 'ch5-mindmap.svg',
    chapterId: 'ch5',
    caption: '第 5 章：复用分用与 UDP、TCP 首部与 RTO 迭代、三次握手/四次挥手 2MSL、流控与拥塞控制双口径',
  },
  {
    id: 'ch6',
    label: '第6章 应用层',
    file: 'ch6-mindmap.svg',
    chapterId: 'ch6',
    caption: '第 6 章：DNS 递归与迭代查询、HTTP 与 URL 全链路、FTP 双连接、SMTP/POP3/IMAP/MIME、DHCP/Socket',
  },
];

interface ChapterBlueprint {
  chapterId: string;
  layerTag: string;
  sections: string[];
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
      '1.2 互联网组成（边缘 C/S 与 P2P、核心路由器）',
      '1.3 三种交换方式（电路 / 报文 / 分组交换）',
      '1.6 性能指标（速率、带宽、吞吐量、四类时延、时延带宽积）',
      '1.7 协议体系结构（OSI 七层、TCP/IP 四层、五层封装、协议三要素、实体与 SAP）',
    ],
    formulas: [
      '发送时延 $t_{\\text{send}} = L / C$，传播时延 $t_{\\text{prop}} = d / v$',
      '时延带宽积 $= t_{\\text{prop}} \\times \\text{带宽}$；单位防坑：$1\\text{ GBps} = 8\\text{ Gbps}$',
    ],
    examTraps: 'A 卷计算 1 审题区分“开始发送到开始收到”（仅算传播时延）与“全部收到”（发送+传播）；1 GB 磁盘容量按 2^30 还是 10^9 建议注明口径。',
    pptFile: '01.pptx',
    textbookFileId: 'tb-ch1-3',
    pptFileId: 'ppt-01',
  },
  {
    chapterId: 'ch2',
    layerTag: '第 1 层 物理层（比特流）',
    sections: [
      '2.1 物理层四大特性（机械、电气、功能、过程）',
      '2.2 信道极限容量（奈氏准则与香农公式）与基带编码（曼彻斯特 / 差分曼彻斯特）',
      '2.3 导引型与非导引型传输媒体（双绞线、同轴电缆、单/多模光纤）',
      '2.4 信道复用技术（FDM / TDM / STDM / WDM / CDMA 正交码片）',
    ],
    formulas: [
      '奈氏准则：$C = 2W\\log_2 V$；香农公式：$C = W\\log_2(1 + S/N)$',
      '信噪比换算：$\\text{dB} = 10\\lg(S/N)$（如 $30\\text{ dB} \\Rightarrow S/N = 1000$）；CDMA 规格化内积 $= \\frac{1}{m}\\mathbf{S}\\cdot\\mathbf{T}$',
    ],
    examTraps: '曼彻斯特编码存在“低→高为1”与教材“高→低为1”两种约定，作答时先声明所用约定；STDM 与 CDMA 码片计算属 PPT 高频重点。',
    pptFile: '02.pptx',
    textbookFileId: 'tb-ch1-3',
    pptFileId: 'ppt-02',
  },
  {
    chapterId: 'ch3',
    layerTag: '第 2 层 数据链路层（数据帧）',
    sections: [
      '3.1 三个基本问题（封装成帧、透明传输：字节/零比特填充、差错检测 CRC）',
      '3.2 点对点协议 PPP（不可靠无确认、LCP/NCP、动态获 IP）',
      '3.3 以太网 CSMA/CD（载波监听、碰撞检测、争用期 51.2μs、最短帧长 64B、指数退避）',
      '3.4–3.5 MAC 硬件地址、以太网交换机自学习算法、冲突域/广播域与 VLAN',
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
      '4.2 IPv4 分类、CIDR 无分类编址、VLSM 变长子网划分与最长前缀匹配（LPM）',
      '4.2 IP 数据报首部（20B）与分片计算（MTU、8B 倍数、片偏移 ÷8、MF/DF）',
      '4.2–4.3 IP 与 MAC 地址区别、ARP 四种典型情况（PPT 重点）与 ICMP（ping / traceroute）',
      '4.5–4.9 路由协议（RIP / OSPF / BGP）、NAT 专用地址、VPN 与 IPv6',
    ],
    formulas: [
      'CIDR `/n` 地址数 $= 2^{32-n}$，可用主机数 $= 2^{32-n}-2$（全 0 网络地址、全 1 广播地址保留）',
      'IP 分片单片最大数据 $= \\lfloor(\\text{MTU}-20)/8\\rfloor\\times 8$；片偏移 $= \\text{起始数据字节} / 8$',
    ],
    examTraps: 'VLSM 划分必须先求块基址并按需求降序分配；RIP 跳数 16 表示不可达，收邻表后先“跳数+1、下一跳改邻站”再按三法则更新。',
    pptFile: '04.pptx',
    textbookFileId: 'tb-ch4-1',
    pptFileId: 'ppt-04',
  },
  {
    chapterId: 'ch5',
    layerTag: '第 4 层 运输层（TCP 报文段 / UDP 用户数据报）',
    sections: [
      '5.1–5.3 进程复用分用、端口、面向连接（TCP）vs 无连接（UDP）与 12B 伪首部',
      '5.4–5.6 TCP 首部、序号/确认号字节流计算、滑动窗口与 RTO 自适应重传（Karn）',
      '5.7–5.8 流量控制（rwnd 与零窗口持续计时器）与拥塞控制（慢开始/拥塞避免/快重传/快恢复）',
      '5.9 TCP 三次握手建立连接与四次挥手释放连接（TIME-WAIT = 2MSL）',
    ],
    formulas: [
      '$\\text{RTT}_S^{\\text{新}} = 0.875\\,\\text{RTT}_S^{\\text{旧}} + 0.125\\,\\text{RTT}$；$\\text{RTT}_D^{\\text{新}} = 0.75\\,\\text{RTT}_D^{\\text{旧}} + 0.25|\\text{RTT}_S^{\\text{旧}}-\\text{RTT}|$',
      '$\\text{RTO} = \\text{RTT}_S + 4\\times\\text{RTT}_D$；发送窗口 $= \\min(\\text{rwnd},\\,\\text{cwnd})$',
    ],
    examTraps: '第 9 版明确用旧 RTTS 算 RTTD；快恢复存在 PPT 经典口径（cwnd = ssthresh）与 9 版 RFC5681（cwnd = ssthresh + 3 MSS）差异，考试优先按 PPT 或双口径注明。',
    pptFile: '05.pptx',
    textbookFileId: 'tb-ch5',
    pptFileId: 'ppt-05',
  },
  {
    chapterId: 'ch6',
    layerTag: '第 5 层 应用层（应用报文）',
    sections: [
      '6.1 DNS 域名系统（树状层次结构、UDP 53、递归查询 vs 迭代查询、高速缓存）',
      '6.2 FTP 文件传送（控制连接 21 全程保持、数据连接 20 按需建立、主进程派生架构）',
      '6.3 万维网 WWW 与 HTTP（TCP 80、URL、非持续/持续流水线连接、Cookie/Session、代理缓存）',
      '6.4–6.7 电子邮件（SMTP 25 / POP3 110 / IMAP 143 / MIME）、DHCP、SNMP 与 Socket 调用',
    ],
    formulas: [
      'HTTP/1.0 非持续连接每对象耗 $2\\,\\text{RTT}$（1 TCP + 1 HTTP）；HTTP/1.1 持续流水线可复用 TCP 并发请求',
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
    pdu: '报文（Message）',
    protocols: 'HTTP、DNS、FTP、SMTP、POP3、IMAP、DHCP、SNMP',
    device: '网关 / 应用代理',
    domain: '面向具体网络应用进程',
  },
  {
    layer: '4. 运输层',
    pdu: 'TCP 报文段 / UDP 用户数据报',
    protocols: 'TCP（可靠面向连接）、UDP（无连接高效）',
    device: '端系统内核协议栈',
    domain: '端到端进程间通信（端口号）',
  },
  {
    layer: '3. 网络层',
    pdu: 'IP 数据报 / 分组（Packet）',
    protocols: 'IPv4/IPv6、ARP、ICMP、IGMP、RIP、OSPF、BGP、NAT',
    device: '路由器、三层交换机',
    domain: '既隔离冲突域，又隔离广播域',
  },
  {
    layer: '2. 数据链路层',
    pdu: '数据帧（Frame）',
    protocols: 'PPP、CSMA/CD（802.3）、802.11、VLAN（802.1Q）',
    device: '以太网交换机、网桥、网卡',
    domain: '隔离冲突域，不隔离广播域（VLAN 除外）',
  },
  {
    layer: '1. 物理层',
    pdu: '比特流（Bit）',
    protocols: '曼彻斯特编码、FDM/TDM/STDM/WDM/CDMA、双绞线/光纤',
    device: '中继器、集线器（Hub）',
    domain: '既不隔离冲突域，也不隔离广播域',
  },
];

const PORT_TABLE_ROWS = [
  { proto: 'FTP（控制 / 数据）', transport: 'TCP', port: '21 / 20', role: '带外双连接文件传送' },
  { proto: 'SSH / Telnet', transport: 'TCP', port: '22 / 23', role: '加密远程登录 / 明文远程终端' },
  { proto: 'SMTP', transport: 'TCP', port: '25', role: '邮件推送发送（7 位 ASCII + MIME）' },
  { proto: 'DNS', transport: 'UDP（区域传送用 TCP）', port: '53', role: '域名与 IP 地址层次解析' },
  { proto: 'DHCP', transport: 'UDP', port: '67（服）/ 68（客）', role: '广播动态分配 IP/掩码/网关/DNS' },
  { proto: 'TFTP', transport: 'UDP', port: '69', role: '简单文件传送（小而轻量）' },
  { proto: 'HTTP / HTTPS', transport: 'TCP', port: '80 / 443', role: '万维网超文本传输（无状态 + Cookie）' },
  { proto: 'POP3 / IMAP', transport: 'TCP', port: '110 / 143', role: '从邮件服务器拉取/同步邮件' },
  { proto: 'SNMP', transport: 'UDP', port: '161 / 162', role: '网络设备管理（162 用于 Trap 告警）' },
  { proto: 'BGP / RIP', transport: 'TCP / UDP', port: '179 / 520', role: 'AS 间路径向量 / AS 内距离向量路由' },
];

interface KnowledgeFrameworkProps {
  chapters: Chapter[];
  cards: KnowledgeCard[];
  problems: Problem[];
  manifest: MaterialsManifest | null;
  manifestLoading: boolean;
  manifestError: string | null;
  onRetryManifest: () => void;
  onJumpToChapterCards: (chapterId: string) => void;
  onJumpToChapterProblems: (chapterId: string) => void;
  onJumpToChapterQuiz: (chapterId: string) => void;
  onJumpToExtraBank: (paperId: number) => void;
  onJumpToReaderDoc: (docFile: string, isPpt: boolean) => void;
  onJumpToNotesSearch: () => void;
  onOpenContext: (corpusId: string, highlight?: string) => void;
  onOpenPptRef: (docFile: string, slideNum: number, highlight?: string) => void;
  onOpenPdf: (target: PdfOpenTarget) => void;
}

export function KnowledgeFramework({
  chapters,
  cards,
  problems,
  manifest,
  manifestLoading,
  manifestError,
  onRetryManifest,
  onJumpToChapterCards,
  onJumpToChapterProblems,
  onJumpToChapterQuiz,
  onJumpToExtraBank,
  onJumpToReaderDoc,
  onJumpToNotesSearch,
  onOpenContext,
  onOpenPptRef,
  onOpenPdf,
}: KnowledgeFrameworkProps) {
  const [activeMapId, setActiveMapId] = useState<string>('overview');
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [materialCategory, setMaterialCategory] = useState<string>('all');
  const [materialSearch, setMaterialSearch] = useState<string>('');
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

  const categories = useMemo(() => {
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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!manifest) return counts;
    for (const f of manifest.files) {
      counts[f.category] = (counts[f.category] ?? 0) + 1;
    }
    return counts;
  }, [manifest]);

  const filteredFiles = useMemo(() => {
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
            按五层体系结构梳理赖粤班 PPT 考纲与谢希仁第 9 版全书主线，内置 7 幅 R 矢量思维导图、64 页高清手写图谱与{' '}
            {manifest ? manifest.totalFiles : 47} 份课程原件。
          </p>
        </div>
        <div className="exam-stats" aria-label="知识框架与资料库统计">
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest?.atlasPagesTotal ?? 64} 页</span>
            <span className="exam-stat__label">手写图谱</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? manifest.totalFiles : 47} 份</span>
            <span className="exam-stat__label">课程原件</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? manifest.pptSlidesIndexed.toLocaleString() : '4,753'}</span>
            <span className="exam-stat__label">PPT 索引页</span>
          </div>
          <div className="exam-stat">
            <span className="exam-stat__val">{manifest ? `${manifest.totalSizeMB} MB` : '219 MB'}</span>
            <span className="exam-stat__label">原件总容量</span>
          </div>
        </div>
      </div>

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
                onClick={() => setZoomPct((z) => Math.max(75, z - 25))}
                disabled={zoomPct <= 75}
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

          <div className="mindmap-viewport" style={{ minHeight: '62vh' }}>
            <div className="mindmap-canvas" style={{ width: `${zoomPct}%` }}>
              <img
                src={`${baseUrl}mindmaps/${activeMap.file}`}
                alt={activeMap.caption}
                className="mindmap-img"
              />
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
          <button type="button" className="btn btn--tertiary btn--sm" onClick={onJumpToNotesSearch}>
            <Search size={13} aria-hidden="true" />
            全文搜笔记与讲义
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
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className="layer-stack__row"
              onClick={() => {
                document.getElementById(`fw-chapter-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                <span className={`layer-badge layer-badge--${item.id}`}>{item.layer}</span>
                <strong>{item.chapter}</strong>
              </span>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>{item.summary}</span>
            </button>
          ))}
          <div className="layer-stack__caption">
            <span>第 1 章 体系结构总纲（性能指标与五层模型基础）</span>
            <button
              type="button"
              className="btn btn--tertiary btn--sm"
              onClick={() => {
                document.getElementById('fw-chapter-ch1')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              跳到第 1 章
            </button>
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
                    <div className="fw-col__label">教材与 PPT 章节主线</div>
                    <ul className="fw-bullets">
                      {bp.sections.map((sec, idx) => (
                        <li key={idx}>{sec}</li>
                      ))}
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
                        {bp.examTraps}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="fw-chapter-actions">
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
                    精读考纲卡 ({chCards.length})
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
              五层设备隔离域与熟知端口，选择、填空与综合拓扑题考前速扫保底。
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="exam-table-scroll">
          <table className="bundle-table exam-md-table">
            <thead>
              <tr>
                <th>应用层 / 路由协议</th>
                <th>底层运输协议</th>
                <th>熟知端口号</th>
                <th>考场核心辨析要点</th>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Uploaded Local Course Materials Archive */}
      <section className="fw-section" aria-labelledby="materials-archive-heading">
        <div className="fw-section__head">
          <div>
            <h2 id="materials-archive-heading" className="fw-section__title">
              四、课程本地原始资料库
            </h2>
            <p className="fw-section__sub">
              共 {manifest ? manifest.totalFiles : 47} 份课程原件（教材 Word、全套 23 份 PPT、手写图谱、笔记讲义与题库），支持站内预览、全文检索或下载。
            </p>
          </div>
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
            <button type="button" className="btn btn--primary btn--sm" onClick={onRetryManifest}>
              重试加载
            </button>
          </div>
        )}

        {!manifestLoading && !manifestError && manifest && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-sm)', marginBottom: 'var(--space-sm)' }}>
              <div className="chip-scroll-row" role="group" aria-label="按资料分类筛选" style={{ flex: '1 1 420px' }}>
                <button
                  type="button"
                  className="chapter-chip"
                  aria-pressed={materialCategory === 'all'}
                  onClick={() => setMaterialCategory('all')}
                >
                  全部原件 ({manifest.totalFiles})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className="chapter-chip"
                    aria-pressed={materialCategory === cat}
                    onClick={() => setMaterialCategory(cat)}
                  >
                    {cat} ({categoryCounts[cat] ?? 0})
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="search-input"
                placeholder="筛选文件名或说明..."
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                aria-label="筛选本地资料"
                style={{ width: 'min(260px, 100%)', minHeight: '36px' }}
              />
            </div>

            <div className="exam-table-scroll">
              <table className="bundle-table exam-md-table">
                <thead>
                  <tr>
                    <th>文件名称与说明</th>
                    <th>格式</th>
                    <th>大小</th>
                    <th>索引</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((f) => {
                    const href = `${baseUrl}${f.urlPath}`;
                    const isPdfFile = f.ext === 'pdf';
                    const isPptDeck = f.ext === 'pptx' || f.ext === 'ppt';
                    const canPreview = isPdfFile || f.ext === 'md';
                    const isPptOrSyl = isPptDeck || f.fileName === '复习大纲.doc';
                    const isWordBook = f.category.includes('教材 Word');
                    const extraBankPaper = BANK_ID_TO_PAPER[f.id];
                    const noteDocKey =
                      f.id === 'notes-kaoyan-92p' || f.id === 'notes-handout-20p' ? f.id : undefined;
                    return (
                      <tr key={f.id}>
                        <td>
                          <div className="mat-title">{f.title}</div>
                          <div className="mat-sub">
                            <code className="inline-code" title={f.fileName} style={{ maxWidth: '28ch', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'inline-block', verticalAlign: 'bottom' }}>
                              {f.fileName}
                            </code>
                            <span>{f.note}</span>
                          </div>
                        </td>
                        <td>
                          <span className="tag">{f.ext.toUpperCase()}</span>
                        </td>
                        <td className="mat-size" style={{ whiteSpace: 'nowrap' }}>{f.sizeLabel}</td>
                        <td>
                          {f.indexed ? (
                            <span title="已入库定位" style={{ color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center' }}>
                              <Check size={15} aria-label="已入库定位" />
                            </span>
                          ) : (
                            <span className="tag">扫描原件</span>
                          )}
                        </td>
                        <td>
                          <div className="mat-actions">
                            <a className="btn btn--secondary btn--sm" href={href} download={f.fileName}>
                              <Download size={12} aria-hidden="true" />
                              下载
                            </a>
                            {isPptDeck && (
                              <button
                                type="button"
                                className="btn btn--accent-outline btn--sm"
                                onClick={() => onOpenPptRef(f.fileName, 1)}
                              >
                                <Presentation size={12} aria-hidden="true" />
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
                                <FileText size={12} aria-hidden="true" />
                                预览
                              </button>
                            )}
                            {extraBankPaper !== undefined && (
                              <button
                                type="button"
                                className="btn btn--accent-outline btn--sm"
                                onClick={() => onJumpToExtraBank(extraBankPaper)}
                              >
                                <Layers size={12} aria-hidden="true" />
                                刷题
                              </button>
                            )}
                            {canPreview && (
                              <a
                                className="btn btn--quiet btn--sm"
                                href={href}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink size={12} aria-hidden="true" />
                                新窗口
                              </a>
                            )}
                            {isPptOrSyl && (
                              <button
                                type="button"
                                className="btn btn--quiet btn--sm"
                                onClick={() => onJumpToReaderDoc(f.fileName, true)}
                              >
                                <ArrowUpRight size={12} aria-hidden="true" />
                                搜正文
                              </button>
                            )}
                            {isWordBook && f.id !== 'tb-full' && (
                              <button
                                type="button"
                                className="btn btn--quiet btn--sm"
                                onClick={() => onJumpToReaderDoc(f.fileName, false)}
                              >
                                <ArrowUpRight size={12} aria-hidden="true" />
                                搜原文
                              </button>
                            )}
                            {noteDocKey && (
                              <button
                                type="button"
                                className="btn btn--quiet btn--sm"
                                onClick={onJumpToNotesSearch}
                              >
                                <ArrowUpRight size={12} aria-hidden="true" />
                                搜笔记
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
