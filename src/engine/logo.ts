/**
 * 中心 Logo：几何计算、模块挖空与绘制指令。
 *
 * 可扫描性约束（重要）：
 *  - Logo 遮挡的数据依赖纠错恢复，因此有 Logo 时纠错等级强制为 H（30% 冗余）。
 *  - 面积比例上限 MAX_LOGO_SCALE，超过会抛错而不是悄悄生成一个扫不出的码。
 */
import { QRMatrix } from './encoder/types';
import { DrawCommand } from './model/drawCommand';

/** Logo 边长占二维码边长的比例上限。再大就会超出 H 级纠错的恢复能力。 */
export const MAX_LOGO_SCALE = 0.3;

/** 有 Logo 时强制使用的纠错等级 */
export const LOGO_REQUIRED_LEVEL = 'H' as const;

export interface LogoOptions {
  /** 图片地址：小程序临时文件路径 / 网络地址 / data URI */
  src: string;
  /** 边长占二维码边长的比例，0.1 ~ MAX_LOGO_SCALE，默认 0.22 */
  scale?: number;
  /** Logo 四周额外留白（模块单位），默认 1 */
  padding?: number;
  /** 是否在 Logo 下垫一块底板（默认 true），避免深色点紧贴 Logo 边缘 */
  plate?: boolean;
  /** 底板圆角比例 0~0.5，默认 0.15 */
  plateRadius?: number;
}

/** Logo 在「矩阵坐标系」中的矩形（不含 margin） */
export interface LogoArea {
  x: number;
  y: number;
  side: number;
  /** 含 padding 的挖空区域 */
  clearX: number;
  clearY: number;
  clearSide: number;
}

/** 计算 Logo 区域；scale 超限时抛错 */
export function computeLogoArea(matrix: QRMatrix, logo: LogoOptions): LogoArea {
  const scale = logo.scale ?? 0.22;
  if (!(scale > 0) || scale > MAX_LOGO_SCALE) {
    throw new Error(
      `Logo 尺寸比例需在 0 ~ ${MAX_LOGO_SCALE} 之间（当前 ${scale}）。` +
        '过大会超出纠错能力导致二维码无法识别。',
    );
  }
  const padding = Math.max(0, logo.padding ?? 1);
  const side = matrix.size * scale;
  const x = (matrix.size - side) / 2;
  const y = x;
  return {
    x,
    y,
    side,
    clearX: x - padding,
    clearY: y - padding,
    clearSide: side + padding * 2,
  };
}

/**
 * 生成「该模块是否被 Logo 遮挡」的判定函数。
 * 模块占据 [c, c+1) × [r, r+1)，与挖空矩形有交集即视为遮挡。
 */
export function makeLogoSkip(area: LogoArea): (r: number, c: number) => boolean {
  const x0 = area.clearX;
  const y0 = area.clearY;
  const x1 = area.clearX + area.clearSide;
  const y1 = area.clearY + area.clearSide;
  return (r, c) => c + 1 > x0 && c < x1 && r + 1 > y0 && r < y1;
}

/**
 * Logo 的绘制指令（底板 + 图片），需追加在数据点之后以覆盖其上。
 * @param margin 安静区，用于把矩阵坐标转成场景坐标
 * @param plateColor 底板颜色（应为不透明的背景色）
 */
export function buildLogoCommands(
  area: LogoArea,
  logo: LogoOptions,
  margin: number,
  plateColor: string,
): DrawCommand[] {
  const cmds: DrawCommand[] = [];

  if (logo.plate !== false) {
    const pr = Math.max(0, Math.min(0.5, logo.plateRadius ?? 0.15));
    cmds.push({
      kind: 'rect',
      x: margin + area.clearX,
      y: margin + area.clearY,
      w: area.clearSide,
      h: area.clearSide,
      r: pr * area.clearSide,
      fill: plateColor,
    });
  }

  cmds.push({
    kind: 'image',
    x: margin + area.x,
    y: margin + area.y,
    w: area.side,
    h: area.side,
    src: logo.src,
  });

  return cmds;
}
