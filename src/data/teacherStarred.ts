export interface TeacherStarredItem {
  order: number;
  code: string;
  alias?: string;
  problemId: string;
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';
  shortTopic: string;
  isNew?: boolean;
}

/**
 * Single source of truth for ALL 34 teacher-starred key exam exercises (Ch1–Ch5),
 * strictly ordered by chapter & exercise number.
 */
export const TEACHER_STARRED_EXERCISES: readonly TeacherStarredItem[] = [
  // 第 1 章（6 题）
  { order: 1, code: 'T1-01', problemId: 'tb-calc-t101', chapterId: 'ch1', shortTopic: '电路 vs 分组交换时延', isNew: true },
  { order: 2, code: 'T1-03', problemId: 'tb-calc-t103', chapterId: 'ch1', shortTopic: '发送/传播时延对比' },
  { order: 3, code: 'T1-05', problemId: 'tb-calc-t105', chapterId: 'ch1', shortTopic: '五层封装传输效率' },
  { order: 4, code: 'T1-07', problemId: 'tb-calc-t107', chapterId: 'ch1', shortTopic: '等时延反求带宽' },
  { order: 5, code: 'T1-11', problemId: 'tb-calc-t111', chapterId: 'ch1', shortTopic: '报文 vs 分组流水线' },
  { order: 6, code: 'T1-13', problemId: 'tb-calc-t113', chapterId: 'ch1', shortTopic: '串行链路瓶颈吞吐' },

  // 第 2 章（3 题）
  { order: 7, code: 'T2-02', problemId: 'tb-calc-t202', chapterId: 'ch2', shortTopic: '香农反求信噪比(dB)' },
  { order: 8, code: 'T2-03', problemId: 'tb-calc-shannon', chapterId: 'ch2', shortTopic: '香农速率增幅判定' },
  { order: 9, code: '2-16', alias: '旧2-16', problemId: 'tb-calc-t216', chapterId: 'ch2', shortTopic: 'CDMA 四站码片内积' },

  // 第 3 章（8 题）
  { order: 10, code: 'T3-01', problemId: 'tb-calc-t301', chapterId: 'ch3', shortTopic: 'CRC 模 2 除法与检错' },
  { order: 11, code: '3-20', alias: 'T3-06', problemId: 'tb-calc-t306', chapterId: 'ch3', shortTopic: '1km/1G 最短帧长' },
  { order: 12, code: '3-22', alias: 'T3-07', problemId: 'tb-calc-t307', chapterId: 'ch3', shortTopic: '退避 r=100 等待时间' },
  { order: 13, code: 'T3-08', problemId: 'tb-calc-t308', chapterId: 'ch3', shortTopic: '225比特碰撞检测' },
  { order: 14, code: 'T3-12', problemId: 'tb-calc-t312', chapterId: 'ch3', shortTopic: '全交换机学院网吞吐' },
  { order: 15, code: 'T3-13', problemId: 'tb-calc-t313', chapterId: 'ch3', shortTopic: '三系换集线器吞吐' },
  { order: 16, code: 'T3-14', problemId: 'tb-calc-t314', chapterId: 'ch3', shortTopic: '全换集线器最大吞吐', isNew: true },
  { order: 17, code: 'T3-15', problemId: 'tb-calc-t315', chapterId: 'ch3', shortTopic: '6端口交换机自学习表' },

  // 第 4 章（11 题）
  { order: 18, code: 'T4-02', problemId: 'tb-calc-t402', chapterId: 'ch4', shortTopic: '4个/24 路由聚合', isNew: true },
  { order: 19, code: 'T4-04', problemId: 'tb-calc-t404', chapterId: 'ch4', shortTopic: '5局域网 VLSM 划分' },
  { order: 20, code: 'T4-05', problemId: 'tb-calc-t405', chapterId: 'ch4', shortTopic: '大公司 /24 VLSM' },
  { order: 21, code: 'T4-07', problemId: 'tb-calc-t407', chapterId: 'ch4', shortTopic: 'CIDR 前缀匹配判定' },
  { order: 22, code: 'T4-13', problemId: 'tb-calc-t413', chapterId: 'ch4', shortTopic: '连续 IP 数与边界聚合' },
  { order: 23, code: 'T4-14', problemId: 'tb-calc-t414', chapterId: 'ch4', shortTopic: '/27 掩码与起止地址' },
  { order: 24, code: 'T4-15', problemId: 'tb-calc-t415', chapterId: 'ch4', shortTopic: '/27 地址数与首末地址', isNew: true },
  { order: 25, code: 'T4-16', problemId: 'tb-calc-t416', chapterId: 'ch4', shortTopic: '14.24.74/24 三子网VLSM', isNew: true },
  { order: 26, code: 'T4-27', problemId: 'tb-calc-t427', chapterId: 'ch4', shortTopic: '划 4 子网与路由转发' },
  { order: 27, code: 'T4-32', problemId: 'tb-calc-t432', chapterId: 'ch4', shortTopic: 'IPv6 零压缩简洁形式', isNew: true },
  { order: 28, code: 'T4-37', problemId: 'tb-calc-t437', chapterId: 'ch4', shortTopic: 'RIP 距离向量表更新' },

  // 第 5 章（6 题）
  { order: 29, code: 'T5-12', problemId: 'tb-calc-t512', chapterId: 'ch5', shortTopic: 'TCP RTO 双轮迭代', isNew: true },
  { order: 30, code: 'T5-13', problemId: 'tb-calc-t513', chapterId: 'ch5', shortTopic: 'TCP RTT_S 递推平滑' },
  { order: 31, code: 'T5-14', problemId: 'tb-calc-t514', chapterId: 'ch5', shortTopic: '慢启动传 10MB 效率' },
  { order: 32, code: 'T5-17', problemId: 'tb-calc-t517', chapterId: 'ch5', shortTopic: 'cwnd-RTT 演化快恢复' },
  { order: 33, code: 'T5-32', problemId: 'tb-calc-t532', chapterId: 'ch5', shortTopic: '发送/可用窗口 8 步' },
  { order: 34, code: 'T5-34', problemId: 'tb-calc-t534', chapterId: 'ch5', shortTopic: 'TCP 有限状态机变迁' },
] as const;

export const TEACHER_STARRED_ID_SET = new Set<string>(
  TEACHER_STARRED_EXERCISES.map((item) => item.problemId),
);

export const TEACHER_STARRED_BY_PID: Record<string, TeacherStarredItem> = Object.fromEntries(
  TEACHER_STARRED_EXERCISES.map((item) => [item.problemId, item]),
);

export const TEACHER_STARRED_CHAPTER_GROUPS: Array<{
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';
  label: string;
  items: TeacherStarredItem[];
}> = [
  { chapterId: 'ch1', label: '第 1 章 概述', items: TEACHER_STARRED_EXERCISES.filter((x) => x.chapterId === 'ch1') },
  { chapterId: 'ch2', label: '第 2 章 物理层', items: TEACHER_STARRED_EXERCISES.filter((x) => x.chapterId === 'ch2') },
  { chapterId: 'ch3', label: '第 3 章 链路层', items: TEACHER_STARRED_EXERCISES.filter((x) => x.chapterId === 'ch3') },
  { chapterId: 'ch4', label: '第 4 章 网络层', items: TEACHER_STARRED_EXERCISES.filter((x) => x.chapterId === 'ch4') },
  { chapterId: 'ch5', label: '第 5 章 运输层', items: TEACHER_STARRED_EXERCISES.filter((x) => x.chapterId === 'ch5') },
];

export interface TeacherStarredPpt9Item {
  questionId: string;
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';
  pages: string;
  shortTopic: string;
  docFile: string;
  slideNum: number;
}

/**
 * ALL 29 newly starred 9th-edition PPT key page groups (Ch1–Ch5) + 12-item Word checklist,
 * backed by 51 auto-gradable pure MCQs + 5 worked-example questions inside extra-banks paperId=-35.
 */
export const TEACHER_STARRED_PPT9_ITEMS: readonly TeacherStarredPpt9Item[] = [
  // 第 1 章（4 组）
  { questionId: 'STAR-PPT9-CH1-01', chapterId: 'ch1', pages: 'P29–31', shortTopic: '边缘/核心部分', docFile: 'ch1-9ed-kaodian.pptx', slideNum: 29 },
  { questionId: 'STAR-PPT9-CH1-02', chapterId: 'ch1', pages: 'P57–58', shortTopic: '三种交换对比', docFile: 'ch1-9ed-kaodian.pptx', slideNum: 57 },
  { questionId: 'STAR-PPT9-CH1-03', chapterId: 'ch1', pages: 'P75–78', shortTopic: '吞吐量与四时延', docFile: 'ch1-9ed-kaodian.pptx', slideNum: 75 },
  { questionId: 'STAR-PPT9-CH1-04', chapterId: 'ch1', pages: 'P109–115', shortTopic: '五层体系与PDU', docFile: 'ch1-9ed-kaodian.pptx', slideNum: 109 },

  // 第 2 章（4 组）
  { questionId: 'STAR-PPT9-CH2-01', chapterId: 'ch2', pages: 'P9', shortTopic: '信道单/半/全双工', docFile: 'ch2-9ed-kaodian.pptx', slideNum: 9 },
  { questionId: 'STAR-PPT9-CH2-02', chapterId: 'ch2', pages: 'P11–14', shortTopic: '曼彻斯特基带编码', docFile: 'ch2-9ed-kaodian.pptx', slideNum: 11 },
  { questionId: 'STAR-PPT9-CH2-03', chapterId: 'ch2', pages: 'P17–18/21–22', shortTopic: '极限容量与香农', docFile: 'ch2-9ed-kaodian.pptx', slideNum: 17 },
  { questionId: 'STAR-PPT9-CH2-04', chapterId: 'ch2', pages: 'P50–59', shortTopic: 'ISM与复用全景', docFile: 'ch2-9ed-kaodian.pptx', slideNum: 50 },

  // 第 3 章（5 组）
  { questionId: 'STAR-PPT9-CH3-01', chapterId: 'ch3', pages: 'P12', shortTopic: '链路层三基本问题', docFile: 'ch3-9ed-kaodian.pptx', slideNum: 12 },
  { questionId: 'STAR-PPT9-CH3-02', chapterId: 'ch3', pages: 'P20–25', shortTopic: 'CRC模2除原例', docFile: 'ch3-9ed-kaodian.pptx', slideNum: 20 },
  { questionId: 'STAR-PPT9-CH3-03', chapterId: 'ch3', pages: 'P49–54', shortTopic: '网卡适配器作用', docFile: 'ch3-9ed-kaodian.pptx', slideNum: 49 },
  { questionId: 'STAR-PPT9-CH3-04', chapterId: 'ch3', pages: 'P62–67', shortTopic: 'CSMA/CD退避流程', docFile: 'ch3-9ed-kaodian.pptx', slideNum: 62 },
  { questionId: 'STAR-PPT9-CH3-05', chapterId: 'ch3', pages: 'P91–95', shortTopic: '集线器vs交换机', docFile: 'ch3-9ed-kaodian.pptx', slideNum: 91 },

  // 第 4 章（9 组）
  { questionId: 'STAR-PPT9-CH4-01', chapterId: 'ch4', pages: 'P20/22–31/34', shortTopic: 'IP分类/特殊/CIDR', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 20 },
  { questionId: 'STAR-PPT9-CH4-02', chapterId: 'ch4', pages: 'P36–38', shortTopic: '路由聚合与划分', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 36 },
  { questionId: 'STAR-PPT9-CH4-03', chapterId: 'ch4', pages: 'P48/50–53/56', shortTopic: 'IP/MAC逐跳与ARP', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 48 },
  { questionId: 'STAR-PPT9-CH4-04', chapterId: 'ch4', pages: 'P76–80', shortTopic: 'IPv4首部与分片', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 76 },
  { questionId: 'STAR-PPT9-CH4-05', chapterId: 'ch4', pages: 'P91–95/97/99', shortTopic: '查表与最长前缀', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 91 },
  { questionId: 'STAR-PPT9-CH4-06', chapterId: 'ch4', pages: 'P109', shortTopic: 'ICMP差错/询问', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 109 },
  { questionId: 'STAR-PPT9-CH4-07', chapterId: 'ch4', pages: 'P140/185–186', shortTopic: 'IPv6零压缩与双栈', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 140 },
  { questionId: 'STAR-PPT9-CH4-08', chapterId: 'ch4', pages: 'RIP P207–212', shortTopic: 'RIP四步+R6更新', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 207 },
  { questionId: 'STAR-PPT9-CH4-09', chapterId: 'ch4', pages: 'P269/272–276', shortTopic: '路由器结构与排队', docFile: 'ch4-9ed-kaodian.pptx', slideNum: 269 },

  // 第 5 章（7 组）
  { questionId: 'STAR-PPT9-CH5-01', chapterId: 'ch5', pages: 'P27', shortTopic: 'UDP六大特点', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 27 },
  { questionId: 'STAR-PPT9-CH5-02', chapterId: 'ch5', pages: 'P37/40', shortTopic: '字节流与套接字', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 37 },
  { questionId: 'STAR-PPT9-CH5-03', chapterId: 'ch5', pages: 'P64–67/79–83', shortTopic: 'TCP首部与扩大项', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 64 },
  { questionId: 'STAR-PPT9-CH5-03B', chapterId: 'ch5', pages: 'P68–78', shortTopic: '六大控制位/偏移', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 71 },
  { questionId: 'STAR-PPT9-CH5-04', chapterId: 'ch5', pages: 'P88/97', shortTopic: '三握手与四挥手', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 88 },
  { questionId: 'STAR-PPT9-CH5-05', chapterId: 'ch5', pages: 'P107/127', shortTopic: '发送窗口与流控', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 107 },
  { questionId: 'STAR-PPT9-CH5-06', chapterId: 'ch5', pages: 'P145/148–159', shortTopic: '拥塞控制P159图', docFile: 'ch5-9ed-kaodian.pptx', slideNum: 145 },
] as const;

export const TEACHER_STARRED_PPT9_GROUPS: Array<{
  chapterId: 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';
  label: string;
  items: TeacherStarredPpt9Item[];
}> = [
  { chapterId: 'ch1', label: '第 1 章 PPT', items: TEACHER_STARRED_PPT9_ITEMS.filter((x) => x.chapterId === 'ch1') },
  { chapterId: 'ch2', label: '第 2 章 PPT', items: TEACHER_STARRED_PPT9_ITEMS.filter((x) => x.chapterId === 'ch2') },
  { chapterId: 'ch3', label: '第 3 章 PPT', items: TEACHER_STARRED_PPT9_ITEMS.filter((x) => x.chapterId === 'ch3') },
  { chapterId: 'ch4', label: '第 4 章 PPT', items: TEACHER_STARRED_PPT9_ITEMS.filter((x) => x.chapterId === 'ch4') },
  { chapterId: 'ch5', label: '第 5 章 PPT', items: TEACHER_STARRED_PPT9_ITEMS.filter((x) => x.chapterId === 'ch5') },
];

export const TEACHER_STARRED_PPT9_MCQ_COUNT = 51;
export const TEACHER_STARRED_TOTAL_COUNT = 90;
