/**
 * 风格注册表。新增风格：实现 StyleRenderer 后在此登记即可。
 */
import { StyleRenderer } from './base';
import { normalStyle } from './normal';
import { roundStyle } from './round';
import { randRectStyle } from './randRect';
import { lineStyle } from './line';
import { dsjStyle } from './dsj';

/** 注册顺序即 UI 展示顺序：免费风格在前，会员风格在后 */
const allStyles: StyleRenderer[] = [
  normalStyle,
  roundStyle,
  lineStyle,
  randRectStyle,
  dsjStyle,
];

export const styleRegistry: Record<string, StyleRenderer> = allStyles.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<string, StyleRenderer>,
);

export type StyleId = keyof typeof styleRegistry;

/** 所有风格（供 UI 列表展示，保持注册顺序） */
export function listStyles(): StyleRenderer[] {
  return allStyles.slice();
}

/** 按 id 取风格，找不到回退到基础风格 */
export function getStyle(id: string): StyleRenderer {
  return styleRegistry[id] ?? normalStyle;
}

export { normalStyle, roundStyle, randRectStyle, lineStyle, dsjStyle };
export * from './base';
