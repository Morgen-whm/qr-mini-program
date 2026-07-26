/**
 * 线条风格：把同一行（或同一列）连续的黑点合并成一整条圆头线段，
 * 得到简洁的条纹质感。相邻点越多，线条越长。
 */
import { StyleRenderer, collectRuns } from './base';
import { buildFunctionPatterns } from './patterns';
import { DrawCommand } from '../model/drawCommand';
import { clamp } from '../utils/rng';

export const lineStyle: StyleRenderer = {
  id: 'line',
  name: '线条',
  defaultParams: {
    /** 'h' 横向 / 'v' 纵向 */
    direction: 'h',
    /** 线条粗细占模块比例 0.3~1 */
    thickness: 0.75,
    /** 线头圆角比例 0~0.5（0.5 为全圆头） */
    cap: 0.5,
    /** 定位点圆角比例 0~0.5 */
    eyeRadius: 0.25,
  },
  paramsSchema: [
    {
      key: 'direction',
      type: 'select',
      label: '方向',
      options: [
        { label: '横向', value: 'h' },
        { label: '纵向', value: 'v' },
      ],
    },
    { key: 'thickness', type: 'range', label: '线条粗细', min: 0.3, max: 1, step: 0.05 },
    { key: 'cap', type: 'range', label: '线头圆角', min: 0, max: 0.5, step: 0.05 },
    { key: 'eyeRadius', type: 'range', label: '定位点圆角', min: 0, max: 0.5, step: 0.05 },
  ],
  build(ctx) {
    const { margin, foreground, params } = ctx;
    const dir: 'h' | 'v' = params.direction === 'v' ? 'v' : 'h';
    const thickness = clamp(params.thickness ?? 0.75, 0.3, 1);
    const cap = clamp(params.cap ?? 0.5, 0, 0.5);
    const off = (1 - thickness) / 2;

    const cmds: DrawCommand[] = [];
    for (const run of collectRuns(ctx, dir)) {
      // 横向：沿列方向延伸；纵向：沿行方向延伸
      const x = dir === 'h' ? margin + run.start : margin + run.fixed + off;
      const y = dir === 'h' ? margin + run.fixed + off : margin + run.start;
      const w = dir === 'h' ? run.length : thickness;
      const h = dir === 'h' ? thickness : run.length;
      cmds.push({
        kind: 'rect',
        x,
        y,
        w,
        h,
        // 圆角以线宽为基准，避免长线段被过度圆化
        r: cap * thickness,
        fill: foreground,
      });
    }
    cmds.push(...buildFunctionPatterns(ctx, clamp(params.eyeRadius ?? 0.25, 0, 0.5)));
    return cmds;
  },
};
