/**
 * 引擎对外总入口。
 *
 *   const scene = generate('https://example.com', { styleId: 'round' });
 *   renderCanvas2D(scene, ctx, 480);   // 画到小程序 Canvas
 *   // 或 renderSVG(scene, 480);        // 导出 SVG 字符串
 */
import { encode } from './encoder/qrcode';
import { ErrorCorrectLevel } from './encoder/types';
import { getStyle } from './styles';
import { DrawScene } from './model/drawCommand';

export interface GenerateOptions {
  /** 风格 id，默认 'normal' */
  styleId?: string;
  /** 纠错等级，默认 'M'；带 Logo 建议 'H' */
  level?: ErrorCorrectLevel;
  /** 安静区（模块单位），默认 2 */
  margin?: number;
  /** 前景色，默认 '#000000' */
  foreground?: string;
  /** 背景色，默认 '#ffffff' */
  background?: string;
  /** 风格参数，覆盖该风格的 defaultParams */
  params?: Record<string, any>;
}

/** 文本 → 可渲染的绘制场景 */
export function generate(text: string, options: GenerateOptions = {}): DrawScene {
  const {
    styleId = 'normal',
    level = 'M',
    margin = 2,
    foreground = '#000000',
    background = '#ffffff',
    params = {},
  } = options;

  const matrix = encode(text, level);
  const style = getStyle(styleId);
  const mergedParams = { ...style.defaultParams, ...params };

  const commands = style.build({
    matrix,
    margin,
    foreground,
    background,
    params: mergedParams,
  });

  return {
    logicalSize: matrix.size + margin * 2,
    background,
    commands,
  };
}

export { encode } from './encoder/qrcode';
export * from './encoder/types';
export * from './model/drawCommand';
export { listStyles, getStyle, styleRegistry } from './styles';
export type { StyleRenderer, StyleContext } from './styles/base';
export type { ParamSchema, ParamControl } from './params/schema';
