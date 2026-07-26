/**
 * 功能图案（定位点 + 对齐图案）的绘制。
 *
 * 为什么这些图案不做风格化：
 *   解码器靠定位点找到二维码、靠对齐图案做透视校正与网格定位。
 *   一旦把它们缩小成小圆点，解码器就找不到基准——实测中「小点风格」
 *   正是因为对齐图案被风格化而完全无法识别。
 *   所以这里一律按规范的实心几何绘制，只允许调圆角。
 *
 * 画法：外框实心 → 内环用背景色挖空 → 中心实心。
 */
import { StyleContext } from './base';
import { DrawCommand } from '../model/drawCommand';
import { alignmentCenters } from '../encoder/alignment';

/** 三个定位点左上角的锚点坐标 [row, col]（矩阵坐标，不含 margin） */
export function eyeAnchors(size: number): Array<[number, number]> {
  return [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
}

/** 判断颜色是否不透明（可用于挖空）。排除 transparent / none / 空值 / 全透明色值 */
export function isOpaque(color: string): boolean {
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

/** 挖空用的颜色：背景透明时回退白色，否则内环挖不出来会导致扫不出 */
function punchColor(background: string): string {
  return isOpaque(background) ? background : '#ffffff';
}

/**
 * 三个定位点（回字形）。
 * @param radiusFrac 圆角比例 0~0.5，0 为直角方眼，0.5 接近圆形
 */
export function buildEyes(ctx: StyleContext, radiusFrac = 0): DrawCommand[] {
  const { matrix, margin, foreground, background } = ctx;
  const cmds: DrawCommand[] = [];
  const r = Math.max(0, Math.min(0.5, radiusFrac));
  const punch = punchColor(background);

  for (const [ar, ac] of eyeAnchors(matrix.size)) {
    const x = margin + ac;
    const y = margin + ar;
    cmds.push({ kind: 'rect', x, y, w: 7, h: 7, r: r * 7, fill: foreground });
    cmds.push({ kind: 'rect', x: x + 1, y: y + 1, w: 5, h: 5, r: r * 5, fill: punch });
    cmds.push({ kind: 'rect', x: x + 2, y: y + 2, w: 3, h: 3, r: r * 3, fill: foreground });
  }
  return cmds;
}

/**
 * 对齐图案：5×5 实心 → 3×3 挖空 → 中心 1×1 实心。
 * 版本 1（21×21）没有对齐图案，返回空数组。
 */
export function buildAlignments(ctx: StyleContext, radiusFrac = 0): DrawCommand[] {
  const { matrix, margin, foreground, background } = ctx;
  const cmds: DrawCommand[] = [];
  const r = Math.max(0, Math.min(0.5, radiusFrac));
  const punch = punchColor(background);

  for (const [ar, ac] of alignmentCenters(matrix.size)) {
    // 中心坐标 → 左上角
    const x = margin + ac - 2;
    const y = margin + ar - 2;
    cmds.push({ kind: 'rect', x, y, w: 5, h: 5, r: r * 5, fill: foreground });
    cmds.push({ kind: 'rect', x: x + 1, y: y + 1, w: 3, h: 3, r: r * 3, fill: punch });
    cmds.push({ kind: 'rect', x: x + 2, y: y + 2, w: 1, h: 1, r: r, fill: foreground });
  }
  return cmds;
}

/**
 * 所有功能图案。风格只需调用这一个函数，避免漏画对齐图案导致扫不出。
 * @param eyeRadius   定位点圆角比例
 * @param alignRadius 对齐图案圆角比例，默认跟随定位点
 */
export function buildFunctionPatterns(
  ctx: StyleContext,
  eyeRadius = 0,
  alignRadius = eyeRadius,
): DrawCommand[] {
  return [...buildEyes(ctx, eyeRadius), ...buildAlignments(ctx, alignRadius)];
}
