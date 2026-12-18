import type { MockQuestion } from '../types';

export interface KnowledgeCategoryNode {
  id: string;
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6';
  label: string;
  patterns: RegExp[];
  coreKeywords: string[];
  sectionHints: string[];
  pptSlideWindows?: Array<{ docMatch: RegExp; min: number; max: number }>;
}

/**
 * ============================================================================
 * 分类核心（四维归类体系：34 个全书第 1–6 章及第 7–9 章扩展精细知识点节点）
 * 用于：
 *   1. 精确给每道选择题打上可解释的知识点分类标签；
 *   2. 结合「知识点分类 + 教材逐字溯源(corpusId/section) + PPT页码溯源 + 关键词语义」
 *      定位全库所有同考点/同溯源/交叉关联选择题；
 *   3. 错题触发时将 3 遍原题与全部关联题按防连续三重复调度算法交错追加至答题卡末尾。
 * ============================================================================
 */
export const KNOWLEDGE_TAXONOMY_CORE: readonly KnowledgeCategoryNode[] = [
  // ---------------- 第 1 章 概述（5 类） ----------------
  {
    id: 'ch1-edge-core',
    chapterId: 'ch1',
    label: '互联网边缘与核心部分',
    patterns: [/(边缘部分|核心部分|端系统|C\/S|客户[-/]?服务器|P2P|对等连接|对等网络|ISP|主干网|连通性和共享|三网融合|通信子网|资源子网|分布式系统|ARPANET|世界上第一个.*网络|互联网.*组成|资源共享|自治的计算机|计算机网络.*本质)/i],
    coreKeywords: ['边缘部分', '核心部分', '端系统', 'P2P', '连通性', '共享'],
    sectionHints: ['1.1', '1.2', '1.3'],
    pptSlideWindows: [{ docMatch: /ch1-9ed|01\.pptx|01--jiang/i, min: 25, max: 45 }],
  },
  {
    id: 'ch1-switching',
    chapterId: 'ch1',
    label: '电路/报文/分组交换',
    patterns: [/(电路交换|报文交换|分组交换|存储转发|突发数据|建立连接.*独占|流水线|虚电路|数据报服务|点[-—]点通信信道)/i],
    coreKeywords: ['电路交换', '报文交换', '分组交换', '存储转发'],
    sectionHints: ['1.3.2'],
    pptSlideWindows: [{ docMatch: /ch1-9ed|01\.pptx|01--jiang/i, min: 46, max: 64 }],
  },
  {
    id: 'ch1-metrics-delay',
    chapterId: 'ch1',
    label: '速率/带宽/吞吐量与四时延',
    patterns: [/(发送时延|传播时延|处理时延|排队时延|吞吐量|吞吐率|时延带宽积|往返时间|GBps|Kbps|Mbps|Gbps|带宽.*速率|信道利用率|误码率|2\.3\s*[×x]\s*10|2\.0\s*[×x]\s*10)/i],
    coreKeywords: ['吞吐量', '发送时延', '传播时延', '排队时延', '时延带宽积', '速率', '带宽'],
    sectionHints: ['1.6'],
    pptSlideWindows: [{ docMatch: /ch1-9ed|01\.pptx|01--jiang/i, min: 68, max: 92 }],
  },
  {
    id: 'ch1-layers-pdu',
    chapterId: 'ch1',
    label: '五层/OSI体系结构与封装PDU',
    patterns: [/(五层|OSI|TCP\/IP.*体系|沙漏|Everything over IP|网络体系结构|协议数据单元|PDU|封装.*转换|解封装|报文段.*分组.*帧|数据段.*数据包.*数据帧|协议.*三要素|语法.*语义.*同步|协议是.*规则|对等实体|对等层|服务访问点)/i],
    coreKeywords: ['五层', 'OSI', '封装', '解封装', '报文', '报文段', '协议三要素'],
    sectionHints: ['1.7'],
    pptSlideWindows: [{ docMatch: /ch1-9ed|01\.pptx|01--jiang/i, min: 100, max: 135 }],
  },
  {
    id: 'ch1-topo-types',
    chapterId: 'ch1',
    label: '网络拓扑结构与分类',
    patterns: [/(星形拓扑|总线型|环形拓扑|网状拓扑|树形拓扑|局域网.*城域网.*广域网|LAN[-—]LAN|LAN[-—]WAN|LAN.*MAN.*WAN|术语\s*LAN|点到点网络|关于局域网)/i],
    coreKeywords: ['拓扑', '星形', '总线', '环形', '广域网', '局域网'],
    sectionHints: ['1.5'],
  },

  // ---------------- 第 2 章 物理层（5 类） ----------------
  {
    id: 'ch2-channel-duplex',
    chapterId: 'ch2',
    label: '物理层特性与单/半/全双工',
    patterns: [/(机械特性|电气特性|功能特性|过程特性|单工|半双工|全双工|单向通信|双向交替|双向同时|基带调制|带通调制|调幅|调频|调相|ASK|FSK|PSK|QAM|通信系统.*三.*要素|DTE|DCE|源或宿|ISDN|ADSL|不对称.*调制|模拟信号|数字信号|基带信号)/i],
    coreKeywords: ['单工', '半双工', '全双工', '机械特性', '电气特性', '带通调制'],
    sectionHints: ['2.1', '2.2.1', '2.2.2'],
    pptSlideWindows: [{ docMatch: /ch2-9ed|02\.pptx|02--jiang/i, min: 1, max: 10 }],
  },
  {
    id: 'ch2-coding',
    chapterId: 'ch2',
    label: '基带编码与曼彻斯特编码',
    patterns: [/(曼彻斯特|差分曼彻斯特|不归零|归零制|NRZ|位周期中心|跳变|自同步|波特率.*比特率)/i],
    coreKeywords: ['曼彻斯特', '差分曼彻斯特', '不归零', '自同步', '跳变'],
    sectionHints: ['2.2.2'],
    pptSlideWindows: [{ docMatch: /ch2-9ed|02\.pptx|02--jiang/i, min: 11, max: 16 }],
  },
  {
    id: 'ch2-nyquist-shannon',
    chapterId: 'ch2',
    label: '奈氏准则与香农公式',
    patterns: [/(奈氏|奈奎斯特|香农|信噪比|S\/N|分贝|dB|码间串扰|极限容量|极限信息传输速率|码元速率|2W\s*\\?log|W\s*\\?log)/i],
    coreKeywords: ['奈氏准则', '香农公式', '信噪比', '码间串扰', '极限容量', '波特'],
    sectionHints: ['2.2.3'],
    pptSlideWindows: [{ docMatch: /ch2-9ed|02\.pptx|02--jiang/i, min: 17, max: 26 }],
  },
  {
    id: 'ch2-media',
    chapterId: 'ch2',
    label: '传输媒体（双绞线/光纤/无线ISM）',
    patterns: [/(双绞线|绞合线|UTP|STP|同轴电缆|多模光纤|单模光纤|光纤.*抗雷电|100\s*m.*双绞线|550\s*m|5000\s*m|ISM\s*频段|导引型|非导引型|布线系统)/i],
    coreKeywords: ['双绞线', '光纤', '多模', '单模', 'ISM', '传输媒体'],
    sectionHints: ['2.3'],
    pptSlideWindows: [{ docMatch: /ch2-9ed|02\.pptx|02--jiang/i, min: 27, max: 50 }],
  },
  {
    id: 'ch2-multiplexing',
    chapterId: 'ch2',
    label: '信道复用与多址（FDM/TDM/OFDM/WDM/CDM）',
    patterns: [/(频分复用|时分复用|统计时分复用|同步时分复用|异步时分复用|波分复用|码分复用|正交频分|FDM|TDM|STDM|WDM|OFDM|OFDMA|CDM|CDMA|FDMA|TDMA|固定.*时隙)/i],
    coreKeywords: ['频分复用', '时分复用', '统计时分复用', '波分复用', 'OFDM', '码分复用', '时隙'],
    sectionHints: ['2.4'],
    pptSlideWindows: [{ docMatch: /ch2-9ed|02\.pptx|02--jiang/i, min: 51, max: 66 }],
  },

  // ---------------- 第 3 章 数据链路层（6 类） ----------------
  {
    id: 'ch3-framing-transp',
    chapterId: 'ch3',
    label: '链路层三基本问题与透明传输',
    patterns: [/(三个基本问题|封装成帧|透明传输|帧定界|SOH|EOT|ESC|字节填充|字符填充|零比特填充|5\s*个连续.*1)/i],
    coreKeywords: ['封装成帧', '透明传输', '差错检测', '字节填充', '零比特填充'],
    sectionHints: ['3.1.2'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|03\.pptx|ch3-kaodian/i, min: 10, max: 19 }],
  },
  {
    id: 'ch3-crc',
    chapterId: 'ch3',
    label: 'CRC循环冗余校验与差错检测',
    patterns: [/(CRC|循环冗余|生成多项式|模\s*2\s*除|模\s*2\s*运算|帧检验序列|FCS|余数\s*R\s*=\s*0|无差错接受|可靠传输)/i],
    coreKeywords: ['CRC', '循环冗余', '生成多项式', '模2除法', 'FCS', '余数'],
    sectionHints: ['3.1.2'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|03\.pptx|ch3-kaodian/i, min: 20, max: 32 }],
  },
  {
    id: 'ch3-ppp',
    chapterId: 'ch3',
    label: '点对点协议 PPP 与拨号接入',
    patterns: [/(PPP\s*协议|点对点协议|PPP\s*拨号|LCP|NCP|0x7E|7E\s*标志|临时.*IP\s*地址|PPPoE)/i],
    coreKeywords: ['PPP', 'LCP', 'NCP', '0x7E', '拨号'],
    sectionHints: ['3.2'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|03\.pptx|ch3-kaodian/i, min: 33, max: 46 }],
  },
  {
    id: 'ch3-nic-mac',
    chapterId: 'ch3',
    label: '网卡适配器与以太网 MAC 帧格式',
    patterns: [/(适配器|网卡.*ROM|串行.*并行|不使用.*CPU|前同步码|帧开始定界符|10101011|48\s*位.*MAC|以太网\s*V2|46\s*[～~-]\s*1500|最小帧长.*64|576\s*bit)/i],
    coreKeywords: ['适配器', '网卡', 'ROM', '前同步码', 'MAC帧', '定界符'],
    sectionHints: ['3.3.1', '3.3.4', '3.3.5'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|03\.pptx|ch3-kaodian/i, min: 48, max: 58 }],
  },
  {
    id: 'ch3-csmacd',
    chapterId: 'ch3',
    label: 'CSMA/CD冲突检测、退避与高速以太网',
    patterns: [/(CSMA\/CD|冲突检测|碰撞检测|争用期|51\.2|截断二进制|指数退避|强化碰撞|人为干扰|帧间最小间隔|9\.6|96\s*bit|5-4-3|载波延伸|分组突发|100BASE|1000BASE|10GbE|S_?\{?\\?max\}?|1\s*\/\s*\(1\s*\+\s*a\)|IEEE\s*802\.3|IEEE\s*802\.4|IEEE\s*802\.5|无冲突协议|FDDI|令牌环|令牌总线|2\.5\s*km)/i],
    coreKeywords: ['CSMA/CD', '争用期', '指数退避', '强化碰撞', '帧间最小间隔', '载波延伸', '100BASE-T'],
    sectionHints: ['3.3.2', '3.3.3', '3.5'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|03\.pptx|ch3-kaodian/i, min: 59, max: 82 }],
  },
  {
    id: 'ch3-hub-switch-vlan',
    chapterId: 'ch3',
    label: '集线器、交换机自学习与 VLAN',
    patterns: [/(集线器|以太网交换机|二层交换机|交换表|自学习|碰撞域|冲突域|广播域|存储转发.*直通|cut-through|直通方式|生成树|STP|VLAN|虚拟局域网|802\.1Q|三层交换机|第\s*3\s*层交换机|交换式局域网|网桥|中继器|转发器|网络互联设备|互连中继设备|局域网.*广域网.*互联)/i],
    coreKeywords: ['集线器', '交换机', '自学习', '碰撞域', '广播域', '直通', 'VLAN', '网桥', '中继器'],
    sectionHints: ['3.4'],
    pptSlideWindows: [{ docMatch: /ch3-9ed|ch3-kaodian|03\.pptx/i, min: 88, max: 125 }],
  },

  // ---------------- 第 4 章 网络层（7 类） ----------------
  {
    id: 'ch4-ip-cidr-subnet',
    chapterId: 'ch4',
    label: 'IP分类/特殊地址、CIDR与子网划分',
    patterns: [/(分类.*IP|A\s*类|B\s*类|C\s*类|D\s*类|E\s*类|属于.*类地址|特殊.*IP|127\.\d|0\.0\.0\.0.*源地址|CIDR|无分类|斜线记法|地址掩码|子网掩码|掩码为|子网划分|VLSM|路由聚合|超网|合并网|地址块|255\.255\.|IP\s*地址.*分配|IP\s*地址.*组成|网络号.*主机号)/i],
    coreKeywords: ['CIDR', '子网掩码', '子网划分', '路由聚合', '地址块', '特殊IP', 'A类', 'C类'],
    sectionHints: ['4.1.4'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 19, max: 45 }],
  },
  {
    id: 'ch4-ip-mac-arp',
    chapterId: 'ch4',
    label: 'IP与MAC逐跳交互及 ARP 协议',
    patterns: [/(IP\s*地址.*MAC\s*地址|IP\s*地址.*硬件地址|硬件地址.*IP\s*地址|ARP|地址解析|高速缓存|默认网关.*MAC|逐跳.*MAC|广播.*ARP|单播.*ARP)/i],
    coreKeywords: ['ARP', '硬件地址', 'MAC地址', '逐跳', '默认网关', '地址解析'],
    sectionHints: ['4.1.5', '4.1.6'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 47, max: 70 }],
  },
  {
    id: 'ch4-ipv4-hdr-frag',
    chapterId: 'ch4',
    label: 'IPv4首部格式、TTL与分片片偏移',
    patterns: [/(IP\s*数据报.*首部|IPv4\s*首部|首部长度.*4\s*字节|总长度.*1\s*字节|片偏移|分片|MTU|MF\s*=|DF\s*=|TTL|生存时间|首部检验和|协议字段)/i],
    coreKeywords: ['IP分片', '片偏移', 'MTU', 'MF', 'TTL', '首部长度', '总长度'],
    sectionHints: ['4.1.7'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 72, max: 88 }],
  },
  {
    id: 'ch4-forwarding-lpm',
    chapterId: 'ch4',
    label: '转发表查找与最长前缀匹配',
    patterns: [/(最长前缀匹配|转发表|直接交付|间接交付|特定主机路由|主机路由.*\/32|默认路由|0\.0\.0\.0\/0|按位\s*AND|逐比特\s*AND)/i],
    coreKeywords: ['最长前缀匹配', '转发表', '默认路由', '特定主机路由', '直接交付', '按位AND'],
    sectionHints: ['4.2'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 89, max: 105 }],
  },
  {
    id: 'ch4-icmp-ipv6',
    chapterId: 'ch4',
    label: 'ICMP报文与 IPv6 零压缩/过渡',
    patterns: [/(ICMP|差错报告报文|询问报文|终点不可达|时间超过|参数问题|重定向|PING|traceroute|IPv6|零压缩|双协议栈|协议隧道|协议转换|128\s*位)/i],
    coreKeywords: ['ICMP', '差错报告', '询问报文', 'IPv6', '零压缩', '双协议栈', '隧道'],
    sectionHints: ['4.3', '4.5'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 107, max: 192 }],
  },
  {
    id: 'ch4-routing-rip-ospf-bgp',
    chapterId: 'ch4',
    label: '路由选择协议（RIP/OSPF/BGP）',
    patterns: [/(RIP|距离向量|距离为\s*16|16\s*表示不可达|3\s*分钟|坏消息传播得慢|OSPF|链路状态|Dijkstra|洪泛|BGP|路径向量|自治系统|AS\b|IGP|EGP)/i],
    coreKeywords: ['RIP', '距离向量', '16不可达', 'OSPF', '链路状态', 'BGP', '自治系统'],
    sectionHints: ['4.4', '4.6'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 195, max: 265 }],
  },
  {
    id: 'ch4-router-nat-vpn',
    chapterId: 'ch4',
    label: '路由器结构/排队丢包与 NAT/VPN',
    patterns: [/(路由器.*结构|控制平面|数据平面|交换结构|输入端口|输出端口|排队.*溢出|下三层.*5\s*层|NAT|NAPT|地址转换|私用地址|专用地址|192\.168\.0\.0\/16|10\.0\.0\.0\/8|172\.16|VPN|虚拟专用网)/i],
    coreKeywords: ['路由器结构', '控制平面', '数据平面', '输入端口', '输出端口', 'NAT', '私用地址'],
    sectionHints: ['4.7', '4.9'],
    pptSlideWindows: [{ docMatch: /ch4-9ed|04\.pptx|ch4-kaodian/i, min: 266, max: 310 }],
  },

  // ---------------- 第 5 章 传输层（5 类） ----------------
  {
    id: 'ch5-udp-port-socket',
    chapterId: 'ch5',
    label: '运输层复用分用、套接字与 UDP',
    patterns: [/(UDP|用户数据报|面向报文|8\s*字节.*首部|复用.*分用|熟知端口|端口号|套接字|socket|53000|一对多.*多对多|端[-—]端通信)/i],
    coreKeywords: ['UDP', '面向报文', '端口号', '套接字', '复用分用', '伪首部'],
    sectionHints: ['5.1', '5.2', '5.3'],
    pptSlideWindows: [{ docMatch: /ch5-9ed|05\.pptx|05--jiang/i, min: 1, max: 45 }],
  },
  {
    id: 'ch5-tcp-header-seq',
    chapterId: 'ch5',
    label: 'TCP字节流、首部字段与序号/确认号',
    patterns: [/(TCP\s*首部|面向字节流|序号\s*[=＝]|确认号|seq\s*[=＝]|ack\s*[=＝]|数据偏移|URG|PSH|RST|紧急指针|窗口扩大|移位值|65535|MSS|伪首部.*12\s*字节|累积确认|SACK|PAWS)/i],
    coreKeywords: ['TCP首部', '序号', '确认号', '数据偏移', '控制位', 'MSS', '窗口扩大', '面向字节流'],
    sectionHints: ['5.3', '5.5'],
    pptSlideWindows: [{ docMatch: /ch5-9ed|05\.pptx|05--jiang/i, min: 35, max: 85 }],
  },
  {
    id: 'ch5-tcp-arq-rto',
    chapterId: 'ch5',
    label: '可靠传输、ARQ 与超时重传 RTO',
    patterns: [/(停止等待|连续\s*ARQ|回退\s*N|GBN|选择重传|SR\b|超时重传|RTO|RTT_?S|RTT_?D|加权平均|Karn|确认丢失|确认迟到)/i],
    coreKeywords: ['停止等待', '连续ARQ', '超时重传', 'RTO', 'RTT_S', 'Karn'],
    sectionHints: ['5.4', '5.7'],
    pptSlideWindows: [{ docMatch: /ch5-9ed|05\.pptx|05--jiang/i, min: 46, max: 63 }],
  },
  {
    id: 'ch5-tcp-handshake-fsm',
    chapterId: 'ch5',
    label: 'TCP三次握手、四次挥手与状态机',
    patterns: [/(三报文握手|三次握手|四报文握手|四次挥手|连接建立|连接释放|半关闭|half-close|CLOSE-WAIT|FIN-WAIT|TIME-WAIT|2MSL|SYN-RCVD|ESTABLISHED|有限状态机|已失效的连接请求)/i],
    coreKeywords: ['三次握手', '四次挥手', '半关闭', 'CLOSE-WAIT', 'TIME-WAIT', '2MSL', '有限状态机'],
    sectionHints: ['5.6', '5.10'],
    pptSlideWindows: [{ docMatch: /ch5-9ed|05\.pptx|05--jiang/i, min: 86, max: 105 }],
  },
  {
    id: 'ch5-tcp-wnd-congestion',
    chapterId: 'ch5',
    label: 'TCP滑动窗口流量控制与拥塞控制',
    patterns: [/(发送缓冲区|发送窗口|接收窗口|滑动窗口|可用窗口|rwnd|cwnd|swnd|ssthresh|流量控制|零窗口|持续计时器|拥塞控制|慢启动|慢开始|拥塞避免|快重传|快恢复|3-ACK|三个.*重复|AIMD|RED|AQM)/i],
    coreKeywords: ['发送窗口', '流量控制', 'rwnd', 'cwnd', '拥塞控制', '慢启动', '拥塞避免', '快恢复', '持续计时器'],
    sectionHints: ['5.7', '5.8', '5.9'],
    pptSlideWindows: [{ docMatch: /ch5-9ed|05\.pptx|05--jiang/i, min: 106, max: 175 }],
  },

  // ---------------- 第 6 章 应用层与第 7–9 章扩展（6 类） ----------------
  {
    id: 'ch6-dns-ftp',
    chapterId: 'ch6',
    label: 'DNS域名解析与 FTP 双连接',
    patterns: [/(DNS|域名系统|域名服务器|根域名|顶级域名|权限域名|本地域名|递归查询|迭代查询|高速缓存.*域名|FTP|TFTP|控制连接.*21|数据连接.*20|主进程.*从属进程|主动模式|被动模式)/i],
    coreKeywords: ['DNS', '域名解析', '递归查询', '迭代查询', 'FTP', 'TFTP', '21端口', '20端口'],
    sectionHints: ['6.1', '6.2'],
    pptSlideWindows: [{ docMatch: /06\.pptx|ch6/i, min: 1, max: 55 }],
  },
  {
    id: 'ch6-www-http',
    chapterId: 'ch6',
    label: '万维网 WWW、URL、HTTP 与代理/Cookie',
    patterns: [/(万维网|WWW|URL|URI|HTTP\/1\.0|HTTP\/1\.1|HTTP|HTTPS|非持续连接|持续连接|流水线|代理服务器|Web缓存|Cookie|Session|状态码|GET|POST|静态文档|动态文档|活动文档|浏览器)/i],
    coreKeywords: ['HTTP', 'WWW', 'URL', '持续连接', '代理服务器', 'Cookie', '状态码'],
    sectionHints: ['6.4'],
    pptSlideWindows: [{ docMatch: /06\.pptx|ch6/i, min: 56, max: 130 }],
  },
  {
    id: 'ch6-mail-dhcp-snmp',
    chapterId: 'ch6',
    label: '电子邮件、DHCP、SNMP、P2P 与 Socket',
    patterns: [/(电子邮件|SMTP|POP3|IMAP|MIME|用户代理|邮件服务器|DHCP|动态主机配置|中继代理|SNMP|网络管理|MIB|SMI|ASN\.1|Telnet|SSH|P2P|BitTorrent|Socket|系统调用|listen|accept|bind)/i],
    coreKeywords: ['SMTP', 'POP3', 'IMAP', 'MIME', 'DHCP', 'SNMP', 'P2P', 'Socket'],
    sectionHints: ['6.3', '6.5', '6.6', '6.7', '6.8'],
    pptSlideWindows: [{ docMatch: /06\.pptx|ch6/i, min: 131, max: 260 }],
  },
  {
    id: 'ch6-security',
    chapterId: 'ch6',
    label: '网络安全（密码体制/数字签名/防火墙/SSL/IPsec）',
    patterns: [/(网络安全|防火墙|分组过滤|对称密钥|公钥密码|非对称|RSA|DES|AES|数字签名|报文鉴别|报文摘要|MD5|SHA|散列函数|CA|数字证书|PKI|SSL|TLS|IPsec|PGP|Kerberos|DoS|DDoS|入侵检测|窃听|篡改|重放攻击)/i],
    coreKeywords: ['防火墙', '公钥密码', '对称密钥', 'RSA', '数字签名', 'MD5', 'SSL', 'IPsec'],
    sectionHints: ['7.1', '7.2', '7.3', '7.4', '7.5', '7.6'],
  },
  {
    id: 'ch6-multimedia-qos',
    chapterId: 'ch6',
    label: '音视频多媒体通信与 QoS（RTP/IntServ/DiffServ）',
    patterns: [/(多媒体|音频|视频|流媒体|RTP|RTCP|RTSP|SIP|H\.323|VoIP|IP电话|服务质量|QoS|综合服务|IntServ|区分服务|DiffServ|RSVP|漏桶|令牌桶|公平排队|WFQ|FIFO)/i],
    coreKeywords: ['多媒体', '流媒体', 'RTP', 'QoS', 'IntServ', 'DiffServ', '漏桶', '令牌桶'],
    sectionHints: ['8.1', '8.2', '8.3', '8.4'],
  },
  {
    id: 'ch6-wireless-mobile',
    chapterId: 'ch6',
    label: '无线局域网 802.11 / CSMA-CA 与移动 IP',
    patterns: [/(无线局域网|WLAN|802\.11|Wi-Fi|WiFi|CSMA\/CA|RTS|CTS|隐蔽站|暴露站|AP|BSS|ESS|SSID|蓝牙|802\.15|ZigBee|蜂窝|移动IP|归属代理|外地代理|转交地址|自组网络|Ad Hoc)/i],
    coreKeywords: ['802.11', 'WLAN', 'CSMA/CA', 'RTS/CTS', '隐蔽站', '移动IP', 'AP'],
    sectionHints: ['9.1', '9.2', '9.3', '9.4'],
  },
] as const;

const CATEGORY_BY_ID: Record<string, KnowledgeCategoryNode> = Object.fromEntries(
  KNOWLEDGE_TAXONOMY_CORE.map((c) => [c.id, c]),
);

export interface McqClassificationProfile {
  categories: string[];
  categoryLabels: string[];
  corpusIds: Set<string>;
  sections: Set<string>;
  pptRefs: Array<{ docFile: string; slideNum: number }>;
  keywords: Set<string>;
}

const STOP_KEYWORDS = new Set([
  '计算', '选择题', '单选题', '多选题', '判断题', '概念', '原理', '基础', '例题', '教材', '定义', '特点', '应用', '问题', '方法', '过程', '协议', '网络', '数据', '计算机',
]);

function extractNormalizedTokens(text: string): Set<string> {
  const out = new Set<string>();
  const parts = text
    .split(/[\s/、，,：:；;·\-()（）【】《》「」+=*]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_KEYWORDS.has(t) && !/^\d+$/.test(t));
  for (const p of parts) {
    out.add(p.toLowerCase());
  }
  return out;
}

function normalizeSectionPrefix(sec?: string): string | null {
  if (!sec) return null;
  const m = sec.match(/(\d+\.\d+(?:\.\d+)?)/);
  return m ? m[1] : null;
}

/**
 * Classify any MCQ into our 4-dimensional taxonomy & provenance profile.
 */
export function classifyMcq(q: MockQuestion): McqClassificationProfile {
  const hay = [
    q.stemMarkdown,
    q.options.map((o) => o.text).join(' '),
    q.searchKeyword ?? '',
    q.sourceLabel ?? '',
    q.answerMarkdown.slice(0, 320),
  ].join(' ');

  const corpusIds = new Set<string>();
  const sections = new Set<string>();
  for (const a of q.anchors ?? []) {
    if (a.corpusId) corpusIds.add(a.corpusId);
    const sp = normalizeSectionPrefix(a.section);
    if (sp) sections.add(sp);
  }

  const pptRefs = (q.pptAnchors ?? []).map((p) => ({
    docFile: p.docFile,
    slideNum: p.slideNum,
  }));

  const scoredCats: Array<{ id: string; score: number }> = [];
  for (const node of KNOWLEDGE_TAXONOMY_CORE) {
    let sc = 0;
    for (const pat of node.patterns) {
      if (pat.test(hay)) sc += 3;
    }
    if (q.chapterId === node.chapterId && sc > 0) {
      sc += 2;
    }
    for (const sh of node.sectionHints) {
      for (const sec of sections) {
        if (sec === sh || sec.startsWith(`${sh}.`) || sh.startsWith(`${sec}.`)) {
          sc += 2;
          break;
        }
      }
    }
    if (node.pptSlideWindows) {
      for (const pr of pptRefs) {
        for (const win of node.pptSlideWindows) {
          if (win.docMatch.test(pr.docFile) && pr.slideNum >= win.min && pr.slideNum <= win.max) {
            sc += 4;
          }
        }
      }
    }
    if (sc >= 3) {
      scoredCats.push({ id: node.id, score: sc });
    }
  }

  scoredCats.sort((a, b) => b.score - a.score);
  // Keep top 1-3 crisp categories so broad cross-chapter questions retain exact focus
  const topScore = scoredCats[0]?.score ?? 0;
  const categories = scoredCats
    .filter((c, i) => i === 0 || (i < 3 && c.score >= Math.max(4, topScore - 2)))
    .map((c) => c.id);

  const keywords = extractNormalizedTokens(`${q.searchKeyword ?? ''} ${q.sourceLabel ?? ''}`);
  for (const cid of categories) {
    const node = CATEGORY_BY_ID[cid];
    if (node) {
      for (const kw of node.coreKeywords) {
        if (hay.toLowerCase().includes(kw.toLowerCase())) {
          keywords.add(kw.toLowerCase());
        }
      }
    }
  }

  return {
    categories,
    categoryLabels: categories.map((id) => CATEGORY_BY_ID[id]?.label ?? id),
    corpusIds,
    sections,
    pptRefs,
    keywords,
  };
}

export const REINF_STORAGE_KEY = 'cn-exam-studio-reinf-v2';

export interface RelatedMcqMatch {
  question: MockQuestion;
  score: number;
  reasons: string[];
}

export interface ReinforcementMeta {
  kind: 'repeat' | 'related';
  /** Original question id (for lossless localStorage rehydration) */
  baseId?: string;
  /** The base dedupeKey of the underlying question (used to enforce anti-clustering across repeats) */
  baseDedupeKey: string;
  /** The missed question that triggered this appended item */
  triggerDedupeKey: string;
  /** 1..3 for repeat clones */
  repeatIndex?: number;
  repeatTotal?: number;
  /** Human-readable provenance & classification match reasons */
  reasons: string[];
  /** Classification labels of the trigger question */
  triggerCategories: string[];
}

export type ReinforcedMockQuestion = MockQuestion & {
  reinforcementMeta?: ReinforcementMeta;
};

export interface StoredReinforcementItem {
  id: string;
  dedupeKey: string;
  baseId: string;
  baseDedupeKey: string;
  reinforcementMeta: ReinforcementMeta;
}

export interface StoredDeckReinforcement {
  cleared?: boolean;
  seq: number;
  items: StoredReinforcementItem[];
  notice?: {
    categories: string[];
    addedRepeats: number;
    addedRelated: number;
  };
}

export type StoredReinforcementMap = Record<string, StoredDeckReinforcement>;

export function isObjectiveReinforceable(q: MockQuestion): boolean {
  return (
    Boolean(q.answerKeys && q.answerKeys.length > 0) &&
    (q.type === '单选题' || q.type === '多选题' || q.type === '判断题')
  );
}

export function loadStoredReinforcementMap(): StoredReinforcementMap {
  try {
    const raw = window.localStorage.getItem(REINF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as StoredReinforcementMap;
  } catch {
    return {};
  }
}

export function saveStoredReinforcementMap(map: StoredReinforcementMap): void {
  try {
    window.localStorage.setItem(REINF_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function collectActiveReinfDedupeKeys(): Set<string> {
  const keys = new Set<string>();
  const map = loadStoredReinforcementMap();
  for (const entry of Object.values(map)) {
    if (!entry || entry.cleared || !Array.isArray(entry.items)) continue;
    for (const item of entry.items) {
      if (item?.dedupeKey) keys.add(item.dedupeKey);
    }
  }
  return keys;
}

export function serializeReinforcementTail(
  tail: ReinforcedMockQuestion[],
): StoredReinforcementItem[] {
  const out: StoredReinforcementItem[] = [];
  for (const item of tail) {
    if (!item.reinforcementMeta) continue;
    const baseId =
      item.reinforcementMeta.baseId ?? item.id.replace(/__(?:rep\d+|rel)_\d+$/, '');
    out.push({
      id: item.id,
      dedupeKey: item.dedupeKey,
      baseId,
      baseDedupeKey: item.reinforcementMeta.baseDedupeKey,
      reinforcementMeta: { ...item.reinforcementMeta, baseId },
    });
  }
  return out;
}

export function hydrateReinforcementTail(
  items: StoredReinforcementItem[],
  questionById: Map<string, MockQuestion>,
  questionByDedupeKey: Map<string, MockQuestion>,
): ReinforcedMockQuestion[] {
  const out: ReinforcedMockQuestion[] = [];
  for (const it of items) {
    const base = questionById.get(it.baseId) ?? questionByDedupeKey.get(it.baseDedupeKey);
    if (!base) continue;
    out.push({
      ...base,
      id: it.id,
      dedupeKey: it.dedupeKey,
      reinforcementMeta: it.reinforcementMeta,
    });
  }
  return out;
}

/**
 * Locate ALL related MCQs across the full corpus matching on:
 *   1) Shared fine-grained knowledge taxonomy category
 *   2) Shared textbook verbatim corpusId or section provenance
 *   3) Shared PPT slide window provenance
 *   4) Technical keyword semantic overlap
 */
export function findRelatedMcqsForMiss(
  missed: MockQuestion,
  allMcqs: MockQuestion[],
  excludeBaseDedupeKeys: Set<string>,
  profileCache?: Map<string, McqClassificationProfile>,
): { triggerProfile: McqClassificationProfile; matches: RelatedMcqMatch[] } {
  const getProfile = (q: MockQuestion) => {
    const baseKey = (q as ReinforcedMockQuestion).reinforcementMeta?.baseDedupeKey ?? q.dedupeKey;
    const cached = profileCache?.get(baseKey);
    if (cached) return cached;
    const p = classifyMcq(q);
    profileCache?.set(baseKey, p);
    return p;
  };

  const triggerProfile = getProfile(missed);
  const triggerCatSet = new Set(triggerProfile.categories);
  const missedIsObjective = isObjectiveReinforceable(missed);
  const seenBase = new Set<string>(excludeBaseDedupeKeys);
  const missedBase = (missed as ReinforcedMockQuestion).reinforcementMeta?.baseDedupeKey ?? missed.dedupeKey;
  seenBase.add(missedBase);

  const matches: RelatedMcqMatch[] = [];

  for (const cand of allMcqs) {
    // For objective misses (单选题 / 多选题 / 判断题), match ALL related objective questions.
    // For subjective/calculation misses (问答题 / 填空题), match top related questions across full corpus.
    if (missedIsObjective && !isObjectiveReinforceable(cand)) continue;
    const candBase = (cand as ReinforcedMockQuestion).reinforcementMeta?.baseDedupeKey ?? cand.dedupeKey;
    if (seenBase.has(candBase)) continue;

    const cp = getProfile(cand);
    let score = 0;
    const reasons: string[] = [];

    // 1. Shared fine-grained knowledge taxonomy category
    const sharedCats = cp.categories.filter((c) => triggerCatSet.has(c));
    if (sharedCats.length > 0) {
      score += 42 * sharedCats.length;
      reasons.push(`同知识点：${sharedCats.map((id) => CATEGORY_BY_ID[id]?.label ?? id).join(' / ')}`);
    }

    // 2. Exact shared textbook verbatim anchor corpusId
    const sharedCorpus: string[] = [];
    for (const cid of cp.corpusIds) {
      if (triggerProfile.corpusIds.has(cid)) sharedCorpus.push(cid);
    }
    if (sharedCorpus.length > 0) {
      score += 36 * Math.min(3, sharedCorpus.length);
      reasons.push(`同教材溯源 (${sharedCorpus.length} 处锚点交集)`);
    } else {
      // Shared textbook subsection
      const sharedSecs: string[] = [];
      for (const s of cp.sections) {
        if (triggerProfile.sections.has(s)) sharedSecs.push(s);
      }
      if (sharedSecs.length > 0) {
        score += 18 * Math.min(2, sharedSecs.length);
        reasons.push(`同教材小节 (${sharedSecs.slice(0, 2).join(' / ')})`);
      }
    }

    // 3. Shared PPT slide provenance (same deck within +-8 slides)
    let pptHit = false;
    for (const pr1 of triggerProfile.pptRefs) {
      for (const pr2 of cp.pptRefs) {
        if (pr1.docFile === pr2.docFile && Math.abs(pr1.slideNum - pr2.slideNum) <= 8) {
          score += 34;
          reasons.push(`同 PPT 溯源 (${pr1.docFile} P${pr2.slideNum})`);
          pptHit = true;
          break;
        }
      }
      if (pptHit) break;
    }

    // 4. Keyword semantic overlap
    const sharedKws: string[] = [];
    for (const kw of cp.keywords) {
      if (triggerProfile.keywords.has(kw)) sharedKws.push(kw);
    }
    if (sharedKws.length > 0) {
      score += Math.min(24, sharedKws.length * 8);
      if (reasons.length === 0 || sharedKws.length >= 2) {
        reasons.push(`关键词交叉：${sharedKws.slice(0, 3).join(' / ')}`);
      }
    }

    // Include ALL genuinely related MCQs (uncapped); for subjective misses, keep high-precision matches
    if (score >= 34) {
      seenBase.add(candBase);
      const sortBonus = !missedIsObjective && !isObjectiveReinforceable(cand) ? 10 : 0;
      matches.push({ question: cand, score: score + sortBonus, reasons });
    }
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const sameChA = a.question.chapterId === missed.chapterId ? 1 : 0;
    const sameChB = b.question.chapterId === missed.chapterId ? 1 : 0;
    if (sameChB !== sameChA) return sameChB - sameChA;
    return (b.question.pptAnchors?.length ?? 0) - (a.question.pptAnchors?.length ?? 0);
  });

  const finalMatches = missedIsObjective ? matches : matches.slice(0, 12);
  return { triggerProfile, matches: finalMatches };
}

/**
 * Interleave a pool of pending reinforcement questions (repeats + related MCQs)
 * while STRICTLY enforcing:
 *   1. Repeat copies of the same base question preserve order (1/3 -> 2/3 -> 3/3)
 *   2. Repeats are spread evenly across related MCQs whenever related MCQs exist
 *   3. HARD INVARIANT: NO 3 consecutive questions share the same baseDedupeKey
 *      UNLESS all other distinct pending questions have already been placed!
 */
export function interleaveReinforcementPending(
  items: ReinforcedMockQuestion[],
  prevTailBaseKey?: string,
  prevTailRunLen = 0,
): ReinforcedMockQuestion[] {
  if (items.length <= 1) return items;

  // Group into ordered FIFO buckets keyed by baseDedupeKey
  interface Bucket {
    baseKey: string;
    isRepeat: boolean;
    items: ReinforcedMockQuestion[];
    totalCount: number;
    lastPlacedAt: number;
    priority: number;
  }

  const bucketMap = new Map<string, Bucket>();
  items.forEach((item, idx) => {
    const baseKey = item.reinforcementMeta?.baseDedupeKey ?? item.dedupeKey;
    const isRepeat = item.reinforcementMeta?.kind === 'repeat';
    let b = bucketMap.get(baseKey);
    if (!b) {
      b = {
        baseKey,
        isRepeat,
        items: [],
        totalCount: 0,
        lastPlacedAt: -1000,
        priority: idx,
      };
      bucketMap.set(baseKey, b);
    }
    b.items.push(item);
    b.totalCount += 1;
    if (isRepeat) b.isRepeat = true;
  });

  // Sort repeat buckets internally by repeatIndex ascending
  for (const b of bucketMap.values()) {
    if (b.items.length > 1) {
      b.items.sort(
        (a, c) =>
          (a.reinforcementMeta?.repeatIndex ?? 0) - (c.reinforcementMeta?.repeatIndex ?? 0),
      );
    }
  }

  const buckets = Array.from(bucketMap.values());
  const totalOut = items.length;
  const result: ReinforcedMockQuestion[] = [];
  let lastKey = prevTailBaseKey ?? '';
  let runLen = prevTailRunLen;

  for (let step = 0; step < totalOut; step++) {
    const remainingTotal = totalOut - step;
    const nonEmpty = buckets.filter((b) => b.items.length > 0);
    if (nonEmpty.length === 0) break;

    // Candidate buckets that will NOT create a 3-in-a-row (and prefer != lastKey to maximize spacing)
    const diffFromLast = nonEmpty.filter((b) => b.baseKey !== lastKey);
    const safeFromTriple = nonEmpty.filter((b) => !(b.baseKey === lastKey && runLen >= 2));

    let chosen: Bucket;
    const pool = diffFromLast.length > 0 ? diffFromLast : safeFromTriple.length > 0 ? safeFromTriple : nonEmpty;

    // Decide whether a repeat bucket is due at this evenly-spaced slot vs a related bucket:
    // Spread k remaining repeats across remainingTotal slots -> ideal gap = remainingTotal / k.
    // Pick the bucket with highest urgency:
    //   - Multi-copy repeat bucket: urgent if (step - lastPlacedAt) >= idealGap OR its remaining copies >= ceil(remainingTotal / 2)
    //   - Single-copy related bucket: keep high-relevance related items flowing between repeats
    const dueRepeats = pool.filter((b) => {
      if (b.items.length <= 1 && !b.isRepeat) return false;
      const k = b.items.length;
      if (k >= Math.ceil(remainingTotal / 2)) return true; // must emit now to avoid clustering at the very end!
      const idealGap = Math.max(2, Math.floor(remainingTotal / (k + 1)));
      // Place 1st repeat after at least 1 related item (when related items exist)
      if (b.lastPlacedAt < 0) {
        const hasSingleRelated = pool.some((x) => !x.isRepeat && x.items.length === 1);
        return !hasSingleRelated || step >= Math.min(2, idealGap);
      }
      return step - b.lastPlacedAt >= idealGap;
    });

    if (dueRepeats.length > 0) {
      dueRepeats.sort((a, b) => b.items.length - a.items.length || a.lastPlacedAt - b.lastPlacedAt);
      chosen = dueRepeats[0];
    } else {
      const relatedPool = pool.filter((b) => !b.isRepeat);
      if (relatedPool.length > 0) {
        relatedPool.sort((a, b) => a.priority - b.priority);
        chosen = relatedPool[0];
      } else {
        pool.sort((a, b) => b.items.length - a.items.length || a.lastPlacedAt - b.lastPlacedAt);
        chosen = pool[0];
      }
    }

    const nextItem = chosen.items.shift()!;
    chosen.lastPlacedAt = step;
    result.push(nextItem);
    if (chosen.baseKey === lastKey) {
      runLen += 1;
    } else {
      lastKey = chosen.baseKey;
      runLen = 1;
    }
  }

  return result;
}

/**
 * Build an updated reinforcement tail after a user misses an MCQ:
 *   - Freezes every item up through `pinnedTailIndex` (so the question the user is
 *     currently viewing/just answered NEVER moves or disappears from `safeFocusIndex`!)
 *   - Explicitly treats `missed.dedupeKey` as answered even before async React state commits
 *   - Keeps already-answered reinforcement items after the frozen prefix in place
 *   - Appends 3 fresh repeat clones of `missed` + ALL newly located related MCQs
 *   - Re-interleaves ONLY the strictly future unanswered pending items so NO 3 consecutive
 *     repeats ever occur unless all other similar questions have been exhausted.
 */
export function appendWrongMcqReinforcement(opts: {
  missed: MockQuestion;
  existingTail: ReinforcedMockQuestion[];
  answeredKeys: Set<string>;
  allMcqs: MockQuestion[];
  baseDeckDedupeKeys: Set<string>;
  seqStart: number;
  /** Current 0-based index inside `existingTail` that must stay pinned in place */
  pinnedTailIndex?: number;
  profileCache?: Map<string, McqClassificationProfile>;
}): {
  nextTail: ReinforcedMockQuestion[];
  nextSeq: number;
  addedRepeats: number;
  addedRelated: number;
  triggerCategories: string[];
} {
  const {
    missed,
    existingTail,
    answeredKeys,
    allMcqs,
    baseDeckDedupeKeys,
    pinnedTailIndex,
    profileCache,
  } = opts;
  let seq = opts.seqStart;

  // Always treat the triggering missed question as already answered (React setState may still be pending)
  const effectiveAnswered = new Set<string>(answeredKeys);
  effectiveAnswered.add(missed.dedupeKey);

  // Determine immutable prefix boundary: NEVER move any item at index <= pinnedTailIndex or <= missed's tail index
  const missedTailIdx = existingTail.findIndex((it) => it.dedupeKey === missed.dedupeKey);
  const maxPinnedIdx = Math.max(
    pinnedTailIndex !== undefined && pinnedTailIndex >= 0 ? pinnedTailIndex : -1,
    missedTailIdx,
  );
  const frozenCount =
    maxPinnedIdx >= 0 ? Math.min(existingTail.length, maxPinnedIdx + 1) : 0;

  const frozenPrefix: ReinforcedMockQuestion[] = existingTail.slice(0, frozenCount);
  const lockedAfterPrefix: ReinforcedMockQuestion[] = [];
  const pending: ReinforcedMockQuestion[] = [];
  for (let i = frozenCount; i < existingTail.length; i += 1) {
    const item = existingTail[i];
    if (effectiveAnswered.has(item.dedupeKey)) {
      lockedAfterPrefix.push(item);
    } else {
      pending.push(item);
    }
  }
  const locked: ReinforcedMockQuestion[] = [...frozenPrefix, ...lockedAfterPrefix];

  // Determine the base question & avoid duplicating related MCQs already pending in tail or already answered in tail
  const missedBase = (missed as ReinforcedMockQuestion).reinforcementMeta?.baseDedupeKey ?? missed.dedupeKey;
  const excludeForRelated = new Set<string>(baseDeckDedupeKeys);
  for (const item of existingTail) {
    excludeForRelated.add(item.reinforcementMeta?.baseDedupeKey ?? item.dedupeKey);
  }
  excludeForRelated.add(missedBase);

  const { triggerProfile, matches } = findRelatedMcqsForMiss(
    missed,
    allMcqs,
    excludeForRelated,
    profileCache,
  );

  // Strip any previous reinforcementMeta on the missed clone so it points cleanly to the original question
  const missedBaseId =
    (missed as ReinforcedMockQuestion).reinforcementMeta?.baseId ??
    missed.id.replace(/__(?:rep\d+|rel)_\d+$/, '');
  const cleanMissed: MockQuestion = { ...missed, id: missedBaseId };
  delete (cleanMissed as ReinforcedMockQuestion).reinforcementMeta;
  const missedIsObj = isObjectiveReinforceable(cleanMissed);

  // Create 3 fresh independent repeat copies of the exact missed question
  const newRepeats: ReinforcedMockQuestion[] = [1, 2, 3].map((repIdx) => {
    seq += 1;
    return {
      ...cleanMissed,
      id: `${missedBaseId}__rep${repIdx}_${seq}`,
      dedupeKey: `${missedBase}::reinf_rep${repIdx}_${seq}`,
      reinforcementMeta: {
        kind: 'repeat',
        baseId: missedBaseId,
        baseDedupeKey: missedBase,
        triggerDedupeKey: missed.dedupeKey,
        repeatIndex: repIdx,
        repeatTotal: 3,
        reasons: [
          missedIsObj
            ? `错题原题重练（第 ${repIdx} / 3 遍）`
            : `不会原题重练（第 ${repIdx} / 3 遍）`,
        ],
        triggerCategories: triggerProfile.categoryLabels,
      },
    };
  });

  // Create fresh reinforcement cards for located related questions
  const newRelated: ReinforcedMockQuestion[] = matches.map((m) => {
    seq += 1;
    const relBase = m.question.dedupeKey;
    return {
      ...m.question,
      id: `${m.question.id}__rel_${seq}`,
      dedupeKey: `${relBase}::reinf_rel_${seq}`,
      reinforcementMeta: {
        kind: 'related',
        baseId: m.question.id,
        baseDedupeKey: relBase,
        triggerDedupeKey: missed.dedupeKey,
        reasons: m.reasons,
        triggerCategories: triggerProfile.categoryLabels,
      },
    };
  });

  // Compute tail-end run of locked items so interleaving also respects boundary across locked -> pending
  let prevKey = '';
  let prevRun = 0;
  for (const it of locked) {
    const bk = it.reinforcementMeta?.baseDedupeKey ?? it.dedupeKey;
    if (bk === prevKey) prevRun += 1;
    else {
      prevKey = bk;
      prevRun = 1;
    }
  }

  const interleavedPending = interleaveReinforcementPending(
    [...pending, ...newRepeats, ...newRelated],
    prevKey,
    prevRun,
  );

  return {
    nextTail: [...locked, ...interleavedPending],
    nextSeq: seq,
    addedRepeats: newRepeats.length,
    addedRelated: newRelated.length,
    triggerCategories: triggerProfile.categoryLabels,
  };
}
