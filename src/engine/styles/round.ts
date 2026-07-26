/**
 * 圆点风格：数据点画成圆点，定位点默认带圆角，观感更柔和。
 */
import { StyleRenderer, forEachDataModule } from './base';
import { buildFunctionPatterns } from './patterns';
import { DrawCommand } from '../model/drawCommand';
import { clamp } from '../utils/rng';

export const roundStyle: StyleRenderer = {
  id: 'round',
  name: '圆点',
  defaultParams: {
    /** 圆点直径相对模块的比例 0.3~1 */
    dotScale: 1,
    /** 定位点圆角比例 0~0.5 */
    eyeRadius: 0.5,
  },
  paramsSchema: [
    { key: 'dotScale', type: 'range', label: '圆点大小', min: 0.3, max: 1, step: 0.05 },
    { key: 'eyeRadius', type: 'range', label: '定位点圆角', min: 0, max: 0.5, step: 0.05 },
  ],
  build(ctx) {
    const { margin, foreground, params } = ctx;
    const scale = clamp(params.dotScale ?? 1, 0.3, 1);

    const cmds: DrawCommand[] = [];
    forEachDataModule(ctx, (r, c) => {
      cmds.push({
        kind: 'circle',
        cx: margin + c + 0.5,
        cy: margin + r + 0.5,
        radius: 0.5 * scale,
        fill: foreground,
      });
    });
    cmds.push(...buildFunctionPatterns(ctx, clamp(params.eyeRadius ?? 0.5, 0, 0.5)));
    return cmds;
  },
};
