/**
 * 三个定位点（回字形眼睛）的绘制。
 * 定位点形状与位置由二维码规范固定，所以直接按几何画，稳定可扫。
 *
 * 画法：外层 7×7 实心 → 中间 5×5 用背景色挖空 → 中心 3×3 实心。
 * 注意：挖空依赖不透明背景；若需透明背景，后续可改用 evenodd path。
 */
import { StyleContext } from './base';
import { DrawCommand } from '../model/drawCommand';

/** 三个定位点左上角的锚点坐标 [row, col]（矩阵坐标，不含 margin） */
export function eyeAnchors(size: number): Array<[number, number]> {
  return [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
}

/**
 * @param radiusFrac 圆角比例 0~0.5，0 为直角方眼，0.5 接近圆形
 */
export function buildEyes(ctx: StyleContext, radiusFrac = 0): DrawCommand[] {
  const { matrix, margin, foreground, background } = ctx;
  const cmds: DrawCommand[] = [];
  const r = Math.max(0, Math.min(0.5, radiusFrac));
  // 内环是「用背景色覆盖」实现的挖空，必须不透明；
  // 若背景透明会导致 7×7 变成实心块、二维码直接扫不出，故回退为白色。
  const punch = isOpaque(background) ? background : '#ffffff';

  for (const [ar, ac] of eyeAnchors(matrix.size)) {
    const x = margin + ac;
    const y = margin + ar;
    cmds.push({ kind: 'rect', x, y, w: 7, h: 7, r: r * 7, fill: foreground });
    cmds.push({ kind: 'rect', x: x + 1, y: y + 1, w: 5, h: 5, r: r * 5, fill: punch });
    cmds.push({ kind: 'rect', x: x + 2, y: y + 2, w: 3, h: 3, r: r * 3, fill: foreground });
  }
  return cmds;
}

/** 判断颜色是否不透明（可用于挖空）。排除 transparent / none / 空值 / 8位十六进制全透明 */
function isOpaque(color: string): boolean {
  if (!color) return false;
  const c = color.trim().toLowerCase();
  if (c === 'transparent' || c === 'none') return false;
  // #RRGGBBAA / #RGBA 且 alpha 为 0
  if (/^#([0-9a-f]{4}|[0-9a-f]{8})$/.test(c)) {
    const alpha = c.length === 5 ? c.slice(4) : c.slice(7);
    if (parseInt(alpha.length === 1 ? alpha + alpha : alpha, 16) === 0) return false;
  }
  // rgba(...,0) / hsla(...,0)
  if (/^(rgba|hsla)\(/.test(c) && /,\s*0*(\.0+)?\s*\)$/.test(c)) return false;
  return true;
}
