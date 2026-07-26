/**
 * 随机块风格：数据点尺寸在 [minScale, maxScale] 间随机（seed 可复现），
 * 产生手绘/像素跳动的质感。
 */
import { StyleRenderer, forEachDataModule } from './base';
import { buildFunctionPatterns } from './patterns';
import { DrawCommand } from '../model/drawCommand';
import { mulberry32, clamp } from '../utils/rng';

export const randRectStyle: StyleRenderer = {
  id: 'randRect',
  name: '随机块',
  premium: true,
  defaultParams: {
    /** 随机种子，改变它得到不同排布 */
    seed: 1,
    /** 最小缩放 0.3~1 */
    minScale: 0.5,
    /** 最大缩放 0.3~1 */
    maxScale: 1,
    /** 数据点圆角比例 0~0.5 */
    radius: 0.1,
    /** 定位点圆角比例 0~0.5 */
    eyeRadius: 0.2,
  },
  paramsSchema: [
    { key: 'seed', type: 'seed', label: '随机种子' },
    { key: 'minScale', type: 'range', label: '最小尺寸', min: 0.3, max: 1, step: 0.05 },
    { key: 'maxScale', type: 'range', label: '最大尺寸', min: 0.3, max: 1, step: 0.05 },
    { key: 'radius', type: 'range', label: '点圆角', min: 0, max: 0.5, step: 0.05 },
    { key: 'eyeRadius', type: 'range', label: '定位点圆角', min: 0, max: 0.5, step: 0.05 },
  ],
  build(ctx) {
    const { margin, foreground, params } = ctx;
    const min = clamp(params.minScale ?? 0.5, 0.3, 1);
    const max = clamp(Math.max(params.maxScale ?? 1, min), 0.3, 1);
    const radius = clamp(params.radius ?? 0.1, 0, 0.5);
    const rng = mulberry32(params.seed ?? 1);

    const cmds: DrawCommand[] = [];
    forEachDataModule(ctx, (r, c) => {
      const s = min + rng() * (max - min);
      const off = (1 - s) / 2;
      cmds.push({
        kind: 'rect',
        x: margin + c + off,
        y: margin + r + off,
        w: s,
        h: s,
        r: radius * s,
        fill: foreground,
      });
    });
    cmds.push(...buildFunctionPatterns(ctx, clamp(params.eyeRadius ?? 0.2, 0, 0.5)));
    return cmds;
  },
};
