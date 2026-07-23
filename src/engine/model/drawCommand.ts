/**
 * 抽象绘制指令（DrawCommand IR）——承上启下的关键中间层。
 *
 * 风格算法只负责「产出一批与平台无关的图形指令」，
 * 具体画到小程序 Canvas 还是导出成 SVG，由 renderers/ 决定。
 *
 * 坐标系约定：所有坐标以「模块」为单位（1 模块 = 1 单位），
 * 原点在左上角，包含 margin（安静区）。渲染器再按目标像素尺寸整体缩放。
 */

export interface CommonStyle {
  /** 填充色，如 '#000000' */
  fill: string;
  /** 不透明度 0~1，缺省 1 */
  opacity?: number;
}

/** 矩形（可圆角），r 为圆角半径（模块单位） */
export interface RectCommand extends CommonStyle {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}

/** 圆形 */
export interface CircleCommand extends CommonStyle {
  kind: 'circle';
  cx: number;
  cy: number;
  radius: number;
}

/** SVG path（d 使用模块单位坐标）——预留给线条/断线等高级风格 */
export interface PathCommand extends CommonStyle {
  kind: 'path';
  d: string;
}

/** 位图（src 为图片地址或临时文件路径）——预留给图片融合风格 */
export interface ImageCommand {
  kind: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  src: string;
  opacity?: number;
}

export type DrawCommand =
  | RectCommand
  | CircleCommand
  | PathCommand
  | ImageCommand;

/** 一次完整绘制的场景描述，是 engine 对外产物、renderer 的输入 */
export interface DrawScene {
  /** 逻辑边长（模块单位）= 矩阵边长 + 2×margin */
  logicalSize: number;
  /** 背景色（用于填充画布 & 定位点挖空），透明传 'transparent' 但会影响定位点效果 */
  background: string;
  /** 绘制指令列表，按数组顺序绘制（后画的在上层） */
  commands: DrawCommand[];
}
