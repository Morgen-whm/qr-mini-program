/**
 * 编码器：文本 → 点阵矩阵（QRMatrix）。
 *
 * 底层复用 MIT 协议的 qrcode-generator（Kazuhiko Arase）完成标准二维码编码，
 * 我们只在其输出之上补充 typeTable（点位语义分类），供风格层使用。
 *
 * 这样做的原因：二维码编码涉及 Reed-Solomon 纠错、掩码、版本选择等，
 * 属于「已被反复验证的标准算法」，手写极易出错导致扫不出；
 * 而产品差异化价值在风格与渲染层，故底层直接复用成熟实现（MIT，可商用）。
 */
import qrcode from 'qrcode-generator';
import { ErrorCorrectLevel, QRMatrix, QRPointType } from './types';
import { alignmentCenters } from './alignment';

/** 编码失败的原因，便于 UI 分类提示 */
export type QREncodeErrorCode = 'EMPTY' | 'OVERFLOW';

/**
 * 编码错误。底层库超容量时抛出的异常常常没有 message，
 * 统一包装成带 code 与可读文案的错误，避免 UI 静默失败。
 */
export class QREncodeError extends Error {
  readonly code: QREncodeErrorCode;
  readonly cause?: unknown;

  constructor(code: QREncodeErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'QREncodeError';
    this.code = code;
    this.cause = cause;
  }
}

/**
 * 将字符串转为「每个字符码点 < 256」的 UTF-8 字节串，
 * 再以 Byte 模式喂给编码器——这样中文/emoji 都能正确编码，
 * 且不依赖运行环境的 TextEncoder（小程序兼容）。
 */
function toUtf8ByteString(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      out += String.fromCharCode(code);
    } else if (code < 0x800) {
      out += String.fromCharCode(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff) {
      // 代理对（emoji 等增补平面字符）
      const next = str.charCodeAt(++i);
      const cp = 0x10000 + ((code & 0x3ff) << 10) + (next & 0x3ff);
      out += String.fromCharCode(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    } else {
      out += String.fromCharCode(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return out;
}

/**
 * 基于几何位置构建 typeTable：
 * - 三个定位点固定在左上、右上、左下角（各 7×7），中心 3×3 记为 POS_CENTER，其余记为 POS_OTHER；
 * - 第 6 行、第 6 列的时序线记为 TIMING；
 * - 其余（含对齐点）记为 DATA。
 * 定位点的形状与位置由二维码规范固定，与具体内容无关，故几何判定可靠。
 */
function buildTypeTable(size: number): QRPointType[][] {
  const table: QRPointType[][] = Array.from({ length: size }, () =>
    new Array<QRPointType>(size).fill(QRPointType.DATA),
  );

  const anchors: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [ar, ac] of anchors) {
    for (let dr = 0; dr < 7; dr++) {
      for (let dc = 0; dc < 7; dc++) {
        const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        table[ar + dr][ac + dc] = isCenter
          ? QRPointType.POS_CENTER
          : QRPointType.POS_OTHER;
      }
    }
  }

  // 对齐图案：解码器靠它做透视校正，必须单独标注，否则风格化后会扫不出
  for (const [ar, ac] of alignmentCenters(size)) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const r = ar + dr;
        const c = ac + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        table[r][c] =
          dr === 0 && dc === 0 ? QRPointType.ALIGN_CENTER : QRPointType.ALIGN_OTHER;
      }
    }
  }

  for (let i = 0; i < size; i++) {
    if (table[6][i] === QRPointType.DATA) table[6][i] = QRPointType.TIMING;
    if (table[i][6] === QRPointType.DATA) table[i][6] = QRPointType.TIMING;
  }

  return table;
}

/**
 * 编码入口：文本 → QRMatrix。
 * @param text  要编码的内容（URL / 文本 / 中文均可）
 * @param level 纠错等级，默认 M；带 Logo 时建议 H
 */
export function encode(text: string, level: ErrorCorrectLevel = 'M'): QRMatrix {
  if (!text) {
    throw new QREncodeError('EMPTY', '二维码内容不能为空');
  }
  // typeNumber = 0 表示自动选择能容纳内容的最小版本
  const qr = qrcode(0, level);
  try {
    qr.addData(toUtf8ByteString(text), 'Byte');
    qr.make();
  } catch (e) {
    // 底层库超容量时抛出的错误往往没有 message，这里统一成可读、可操作的提示
    throw new QREncodeError(
      'OVERFLOW',
      '内容过长，超出二维码容量。请缩短内容，或降低纠错等级（如 H → M）。',
      e,
    );
  }

  const size = qr.getModuleCount();
  const modules: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(qr.isDark(r, c));
    }
    modules.push(row);
  }

  return { size, modules, typeTable: buildTypeTable(size) };
}
