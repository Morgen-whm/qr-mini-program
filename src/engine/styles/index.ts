/**
 * 风格注册表。新增风格：实现 StyleRenderer 后在此登记即可。
 */
import { StyleRenderer } from './base';
import { normalStyle } from './normal';
import { roundStyle } from './round';
import { randRectStyle } from './randRect';

export const styleRegistry: Record<string, StyleRenderer> = {
  [normalStyle.id]: normalStyle,
  [roundStyle.id]: roundStyle,
  [randRectStyle.id]: randRectStyle,
};

export type StyleId = keyof typeof styleRegistry;

/** 所有风格（供 UI 列表展示） */
export function listStyles(): StyleRenderer[] {
  return Object.values(styleRegistry);
}

/** 按 id 取风格，找不到回退到基础风格 */
export function getStyle(id: string): StyleRenderer {
  return styleRegistry[id] ?? normalStyle;
}

export { normalStyle, roundStyle, randRectStyle };
export * from './base';
