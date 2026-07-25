/**
 * 引擎对外总入口。
 *
 *   const scene = generate('https://example.com', { styleId: 'round' });
 *   await renderCanvas2D(scene, { ctx, canvas }, 480);  // 画到小程序 Canvas
 *   // 或 renderSVG(scene, 480);                         // 导出 SVG 字符串
 */
import { encode } from './encoder/qrcode';
import { ErrorCorrectLevel } from './encoder/types';
import { getStyle } from './styles';
import { DrawScene } from './model/drawCommand';
import {
  LogoOptions,
  LOGO_REQUIRED_LEVEL,
  computeLogoArea,
  makeLogoSkip,
  buildLogoCommands,
} from './logo';

export interface GenerateOptions {
  /** 风格 id，默认 'normal' */
  styleId?: string;
  /** 纠错等级，默认 'M'。带 Logo 时会被强制提升为 H */
  level?: ErrorCorrectLevel;
  /** 安静区（模块单位），默认 2 */
  margin?: number;
  /** 前景色，默认 '#000000' */
  foreground?: string;
  /** 背景色，默认 '#ffffff' */
  background?: string;
  /** 风格参数，覆盖该风格的 defaultParams */
  params?: Record<string, any>;
  /** 中心 Logo，不传则无 */
  logo?: LogoOptions;
}

/** 背景透明时用于挖空/底板的兜底色（透明无法遮挡，会导致扫不出） */
const OPAQUE_FALLBACK = '#ffffff';

function opaqueOr(color: string, fallback = OPAQUE_FALLBACK): string {
  const c = (color || '').trim().toLowerCase();
  return c === '' || c === 'transparent' || c === 'none' ? fallback : color;
}

/**
 * 有 Logo 时实际生效的纠错等级。
 * Logo 遮挡的数据只能靠纠错恢复，故强制 H；这只会增加冗余、不会损害用户意图。
 */
export function effectiveLevel(options: GenerateOptions = {}): ErrorCorrectLevel {
  return options.logo ? LOGO_REQUIRED_LEVEL : options.level ?? 'M';
}

/** 文本 → 可渲染的绘制场景 */
export function generate(text: string, options: GenerateOptions = {}): DrawScene {
  const {
    styleId = 'normal',
    margin = 2,
    foreground = '#000000',
    background = '#ffffff',
    params = {},
    logo,
  } = options;

  const level = effectiveLevel(options);
  const matrix = encode(text, level);
  const style = getStyle(styleId);
  const mergedParams = { ...style.defaultParams, ...params };

  // Logo 区域内的数据点不绘制，观感更干净（数据由 H 级纠错恢复）
  const area = logo ? computeLogoArea(matrix, logo) : null;

  const commands = style.build({
    matrix,
    margin,
    foreground,
    background,
    params: mergedParams,
    skip: area ? makeLogoSkip(area) : undefined,
  });

  if (logo && area) {
    commands.push(...buildLogoCommands(area, logo, margin, opaqueOr(background)));
  }

  return {
    logicalSize: matrix.size + margin * 2,
    background,
    commands,
  };
}

export { encode, QREncodeError } from './encoder/qrcode';
export * from './encoder/types';
export * from './model/drawCommand';
export { listStyles, getStyle, styleRegistry } from './styles';
export type { StyleRenderer, StyleContext } from './styles/base';
export type { ParamSchema, ParamControl } from './params/schema';
export { MAX_LOGO_SCALE, LOGO_REQUIRED_LEVEL } from './logo';
export type { LogoOptions } from './logo';
