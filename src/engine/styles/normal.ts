/**
 * 基础风格：每个数据点画成方块，支持缩放与圆角。
 * radius=0 & size=1 时即标准二维码外观。
 */
import { StyleRenderer } from './base';
import { forEachDataModule } from './base';
import { buildFunctionPatterns } from './patterns';
import { DrawCommand } from '../model/drawCommand';
import { clamp } from '../utils/rng';

export const normalStyle: StyleRenderer = {
  id: 'normal',
  name: '基础',
  defaultParams: {
    /** 数据点缩放 0.3~1 */
    size: 1,
    /** 数据点圆角比例 0~0.5 */
    radius: 0,
    /** 定位点圆角比例 0~0.5 */
    eyeRadius: 0,
  },
  paramsSchema: [
    { key: 'size', type: 'range', label: '点大小', min: 0.3, max: 1, step: 0.05 },
    { key: 'radius', type: 'range', label: '点圆角', min: 0, max: 0.5, step: 0.05 },
    { key: 'eyeRadius', type: 'range', label: '定位点圆角', min: 0, max: 0.5, step: 0.05 },
  ],
  build(ctx) {
    const { margin, foreground, params } = ctx;
    const size = clamp(params.size ?? 1, 0.3, 1);
    const radius = clamp(params.radius ?? 0, 0, 0.5);
    const off = (1 - size) / 2;

    const cmds: DrawCommand[] = [];
    forEachDataModule(ctx, (r, c) => {
      cmds.push({
        kind: 'rect',
        x: margin + c + off,
        y: margin + r + off,
        w: size,
        h: size,
        r: radius * size,
        fill: foreground,
      });
    });
    cmds.push(...buildFunctionPatterns(ctx, clamp(params.eyeRadius ?? 0, 0, 0.5)));
    return cmds;
  },
};
