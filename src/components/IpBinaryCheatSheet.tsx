import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface IpBinEntry {
  dec: string;
  bin: string;
  tag: string;
}

/**
 * 常见 IPv4 十进制 ↔ 8 位二进制速查表（按 4 位分组，考场子网/掩码/CIDR/聚合/LPM 秒算用）
 */
export const IP_MASK_LADDER: readonly IpBinEntry[] = [
  { dec: '0', bin: '0000 0000', tag: '+0位 (/0·/8·/16·/24)' },
  { dec: '128', bin: '1000 0000', tag: '+1位 (/9·/17·/25)' },
  { dec: '192', bin: '1100 0000', tag: '+2位 (/10·/18·/26)' },
  { dec: '224', bin: '1110 0000', tag: '+3位 (/11·/19·/27)' },
  { dec: '240', bin: '1111 0000', tag: '+4位 (/12·/20·/28)' },
  { dec: '248', bin: '1111 1000', tag: '+5位 (/13·/21·/29)' },
  { dec: '252', bin: '1111 1100', tag: '+6位 (/14·/22·/30)' },
  { dec: '254', bin: '1111 1110', tag: '+7位 (/15·/23·/31)' },
  { dec: '255', bin: '1111 1111', tag: '+8位 (/8·/16·/24·/32)' },
];

export const IP_POW2_WEIGHTS: readonly IpBinEntry[] = [
  { dec: '128', bin: '1000 0000', tag: '2^7' },
  { dec: '64', bin: '0100 0000', tag: '2^6' },
  { dec: '32', bin: '0010 0000', tag: '2^5' },
  { dec: '16', bin: '0001 0000', tag: '2^4' },
  { dec: '8', bin: '0000 1000', tag: '2^3' },
  { dec: '4', bin: '0000 0100', tag: '2^2' },
  { dec: '2', bin: '0000 0010', tag: '2^1' },
  { dec: '1', bin: '0000 0001', tag: '2^0' },
];

export const IP_SUBNET_STEPS: readonly IpBinEntry[] = [
  { dec: '16', bin: '0001 0000', tag: '/28 步长' },
  { dec: '32', bin: '0010 0000', tag: '/27 步长' },
  { dec: '48', bin: '0011 0000', tag: '3×16' },
  { dec: '64', bin: '0100 0000', tag: '/26 步长' },
  { dec: '80', bin: '0101 0000', tag: '5×16' },
  { dec: '96', bin: '0110 0000', tag: '3×32' },
  { dec: '112', bin: '0111 0000', tag: '7×16' },
  { dec: '128', bin: '1000 0000', tag: '/25 步长' },
  { dec: '144', bin: '1001 0000', tag: '9×16' },
  { dec: '160', bin: '1010 0000', tag: '5×32' },
  { dec: '176', bin: '1011 0000', tag: '11×16' },
  { dec: '192', bin: '1100 0000', tag: '3×64' },
  { dec: '208', bin: '1101 0000', tag: '13×16' },
  { dec: '224', bin: '1110 0000', tag: '7×32' },
  { dec: '240', bin: '1111 0000', tag: '15×16' },
];

export const IP_BROADCAST_TAIL: readonly IpBinEntry[] = [
  { dec: '3', bin: '0000 0011', tag: '2^2-1 (/30尾)' },
  { dec: '7', bin: '0000 0111', tag: '2^3-1 (/29尾)' },
  { dec: '15', bin: '0000 1111', tag: '2^4-1 (/28尾)' },
  { dec: '31', bin: '0001 1111', tag: '2^5-1 (/27尾)' },
  { dec: '63', bin: '0011 1111', tag: '2^6-1 (/26尾)' },
  { dec: '127', bin: '0111 1111', tag: '2^7-1 (/25尾·环回)' },
  { dec: '191', bin: '1011 1111', tag: 'B类末字节' },
  { dec: '223', bin: '1101 1111', tag: 'C类末字节' },
  { dec: '239', bin: '1110 1111', tag: 'D类末字节' },
  { dec: '255', bin: '1111 1111', tag: '全1广播' },
];

export const IP_CLASS_AND_EXAM_BYTES: readonly IpBinEntry[] = [
  { dec: '10', bin: '0000 1010', tag: 'A类私网' },
  { dec: '35', bin: '0010 0011', tag: '例128.14.35.7' },
  { dec: '68', bin: '0100 0100', tag: '例206.0.68.0' },
  { dec: '71', bin: '0100 0111', tag: '例206.0.71.x' },
  { dec: '72', bin: '0100 1000', tag: '例141.14.72.24' },
  { dec: '100', bin: '0110 0100', tag: '高频字节' },
  { dec: '126', bin: '0111 1110', tag: 'A类最大首字节' },
  { dec: '129', bin: '1000 0001', tag: 'B类例129.x' },
  { dec: '130', bin: '1000 0010', tag: '例128.30.33.130' },
  { dec: '138', bin: '1000 1010', tag: '例128.30.33.138' },
  { dec: '141', bin: '1000 1101', tag: '例141.14.x' },
  { dec: '145', bin: '1001 0001', tag: '例145.13.x' },
  { dec: '153', bin: '1001 1001', tag: '例192.4.153.x' },
  { dec: '168', bin: '1010 1000', tag: 'C类私网192.168' },
  { dec: '172', bin: '1010 1100', tag: 'B类私网172.16–31' },
  { dec: '193', bin: '1100 0001', tag: 'C类高频' },
  { dec: '202', bin: '1100 1010', tag: '常见公网202.x' },
  { dec: '206', bin: '1100 1110', tag: '教材CIDR例206.0' },
  { dec: '211', bin: '1101 0011', tag: '校园网例211.103' },
  { dec: '222', bin: '1101 1110', tag: 'C类例222.1.x' },
  { dec: '254', bin: '1111 1110', tag: '常用网关.254' },
];

const IP_BINARY_CORPUS_IDS = new Set([
  'Ch4_Part1-P132',
  'Ch4_Part1-P149',
  'Ch4_Part1-P158',
  'Ch4_Part1-P173',
  'Ch4_Part1-P179',
  'Ch4_Part1-P185',
  'Ch4_Part1-P205',
  'Ch4_Part1-P206',
  'Ch4_Part1-P207',
  'Ch4_Part1-P208',
  'Ch4_Part1-P210',
  'Ch4_Part1-P234',
  'Ch4_Part1-P249',
  'Ch4_Part1-P434',
  'Ch4_Part1-P508',
  'Ch4_Part1-P515',
  'Ch4_Part1-P517',
  'Ch4_Part1-P1747',
  'Ch4_Part1-P1748',
  'Ch4_Part1-P1749',
]);

const IP_BINARY_TEXT_RE =
  /(子网掩码|地址掩码|子网划分|CIDR|VLSM|路由聚合|合并网|超网|最长前缀匹配|网络地址|表\s*4-3|分类\s*IP|按位\s*AND|255\.255\.|\/2[0-9]|\/1[6-9]|\/30|128\.|192\.|224\.|240\.|248\.|252\.)/i;

export function shouldShowIpBinaryCheatSheet(corpusId: string | null | undefined, text: string): boolean {
  if (corpusId && IP_BINARY_CORPUS_IDS.has(corpusId)) return true;
  return IP_BINARY_TEXT_RE.test(text);
}

interface IpBinaryCheatSheetProps {
  defaultOpen?: boolean;
  compact?: boolean;
}

export function IpBinaryCheatSheet({ defaultOpen = true, compact = false }: IpBinaryCheatSheetProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [showExtra, setShowExtra] = useState(!compact);

  return (
    <div className="ip-bin-sheet" role="region" aria-label="常见 IP 十进制与 8 位二进制对照表">
      <button
        type="button"
        className="ip-bin-sheet__toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ip-bin-sheet__title">
          <strong>IP 常见数字 ↔ 8 位二进制速查表</strong>
          <span className="ip-bin-sheet__hint">（含 9 档掩码 · 位权 · 步长边界 · 满尾 · 分类/真题高频数）</span>
        </span>
        {open ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
      </button>

      {open && (
        <div className="ip-bin-sheet__body">
          <div className="ip-bin-sheet__group">
            <div className="ip-bin-sheet__label">① 子网掩码常规 9 档（连续 1 字节，必背）</div>
            <div className="ip-bin-grid">
              {IP_MASK_LADDER.map((e) => (
                <div key={`m-${e.dec}`} className="ip-bin-cell ip-bin-cell--mask">
                  <span className="ip-bin-cell__dec num">{e.dec}</span>
                  <code className="ip-bin-cell__bin">{e.bin}</code>
                  <span className="ip-bin-cell__tag">{e.tag}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="ip-bin-sheet__group">
            <div className="ip-bin-sheet__label">② 8 位 2 的幂次位权（拆任意字节秒转）</div>
            <div className="ip-bin-grid ip-bin-grid--compact">
              {IP_POW2_WEIGHTS.map((e) => (
                <div key={`p-${e.dec}`} className="ip-bin-cell">
                  <span className="ip-bin-cell__dec num">{e.dec}</span>
                  <code className="ip-bin-cell__bin">{e.bin}</code>
                  <span className="ip-bin-cell__tag">{e.tag}</span>
                </div>
              ))}
            </div>
          </div>

          {!showExtra ? (
            <button
              type="button"
              className="btn btn--ghost btn--xs ip-bin-sheet__more"
              onClick={() => setShowExtra(true)}
            >
              <ChevronDown size={12} aria-hidden="true" />
              <span>展开全部子网步长（16/32/64 边界）、满尾（2^k-1）与分类/真题高频字节</span>
            </button>
          ) : (
            <>
              <div className="ip-bin-sheet__group">
                <div className="ip-bin-sheet__label">③ 子网块步长边界（/25·/26·/27·/28 常用网络号起止）</div>
                <div className="ip-bin-grid ip-bin-grid--compact">
                  {IP_SUBNET_STEPS.map((e) => (
                    <div key={`s-${e.dec}`} className="ip-bin-cell">
                      <span className="ip-bin-cell__dec num">{e.dec}</span>
                      <code className="ip-bin-cell__bin">{e.bin}</code>
                      <span className="ip-bin-cell__tag">{e.tag}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ip-bin-sheet__group">
                <div className="ip-bin-sheet__label">④ 广播满尾（2^k - 1）与 A–E 类边界</div>
                <div className="ip-bin-grid ip-bin-grid--compact">
                  {IP_BROADCAST_TAIL.map((e) => (
                    <div key={`b-${e.dec}`} className="ip-bin-cell">
                      <span className="ip-bin-cell__dec num">{e.dec}</span>
                      <code className="ip-bin-cell__bin">{e.bin}</code>
                      <span className="ip-bin-cell__tag">{e.tag}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ip-bin-sheet__group">
                <div className="ip-bin-sheet__label">⑤ 分类首字节、私网段与教材/真题高频数字</div>
                <div className="ip-bin-grid ip-bin-grid--compact">
                  {IP_CLASS_AND_EXAM_BYTES.map((e) => (
                    <div key={`c-${e.dec}`} className="ip-bin-cell">
                      <span className="ip-bin-cell__dec num">{e.dec}</span>
                      <code className="ip-bin-cell__bin">{e.bin}</code>
                      <span className="ip-bin-cell__tag">{e.tag}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
