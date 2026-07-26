/**
 * 编码器输出的数据结构（框架/平台无关）。
 * 风格算法只依赖这里的 QRMatrix，不关心底层用什么库编码。
 */

/** 纠错等级：L(7%) < M(15%) < Q(25%) < H(30%)，越高越抗遮挡但容量越小 */
export type ErrorCorrectLevel = 'L' | 'M' | 'Q' | 'H';

/** 每个点在二维码里的语义角色，供风格算法区分处理（如把定位点画成特殊眼睛） */
export enum QRPointType {
  /** 普通数据点，可自由风格化 */
  DATA = 0,
  /** 三个定位点(回字形)的中心 3×3 实心块 */
  POS_CENTER = 1,
  /** 三个定位点的外框部分 */
  POS_OTHER = 2,
  /** 时序点（第 6 行 / 第 6 列的黑白相间线） */
  TIMING = 3,
  /** 对齐图案的中心点 */
  ALIGN_CENTER = 4,
  /** 对齐图案的其余部分（5×5 范围内） */
  ALIGN_OTHER = 5,
}

/** 二维码点阵矩阵 */
export interface QRMatrix {
  /** 边长（模块数），n×n，一定是奇数 */
  size: number;
  /** modules[row][col] === true 表示该点是黑点 */
  modules: boolean[][];
  /** 与 modules 同形状，标注每个点的语义角色 */
  typeTable: QRPointType[][];
}
