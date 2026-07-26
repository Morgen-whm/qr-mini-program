/**
 * 断线 / 电路风格：数据点画成小方块，并在与右侧、下侧相邻黑点之间架一根细连接桥，
 * 孤立的点保持断开，整体呈现电路板的走线质感。
 */
import { StyleRenderer, isDataModule } from './base';
import { buildFunctionPatterns } from './patterns';
import { DrawCommand } from '../model/drawCommand';
import { clamp } from '../utils/rng';

export const dsjStyle: StyleRenderer = {
  id: 'dsj',
  name: '电路',
  premium: true,
  defaultParams: {
    /** 节点方块大小 0.3~1 */
    nodeSize: 0.55,
    /** 连接桥粗细 0.1~0.6 */
    bridge: 0.25,
    /** 节点圆角比例 0~0.5 */
    radius: 0.3,
    /** 定位点圆角比例 0~0.5 */
    eyeRadius: 0.3,
  },
  paramsSchema: [
    { key: 'nodeSize', type: 'range', label: '节点大小', min: 0.3, max: 1, step: 0.05 },
    { key: 'bridge', type: 'range', label: '走线粗细', min: 0.1, max: 0.6, step: 0.05 },
    { key: 'radius', type: 'range', label: '节点圆角', min: 0, max: 0.5, step: 0.05 },
    { key: 'eyeRadius', type: 'range', label: '定位点圆角', min: 0, max: 0.5, step: 0.05 },
  ],
  build(ctx) {
    const { matrix, margin, foreground, params } = ctx;
    const node = clamp(params.nodeSize ?? 0.55, 0.3, 1);
    const bridge = clamp(params.bridge ?? 0.25, 0.1, 0.6);
    const radius = clamp(params.radius ?? 0.3, 0, 0.5);
    const nodeOff = (1 - node) / 2;
    const bridgeOff = (1 - bridge) / 2;

    const cmds: DrawCommand[] = [];

    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (!isDataModule(ctx, r, c)) continue;

        // 节点本体
        cmds.push({
          kind: 'rect',
          x: margin + c + nodeOff,
          y: margin + r + nodeOff,
          w: node,
          h: node,
          r: radius * node,
          fill: foreground,
        });

        // 与右侧相邻点之间的走线：从本格中心跨到右格中心
        if (isDataModule(ctx, r, c + 1)) {
          cmds.push({
            kind: 'rect',
            x: margin + c + 0.5,
            y: margin + r + bridgeOff,
            w: 1,
            h: bridge,
            fill: foreground,
          });
        }

        // 与下方相邻点之间的走线
        if (isDataModule(ctx, r + 1, c)) {
          cmds.push({
            kind: 'rect',
            x: margin + c + bridgeOff,
            y: margin + r + 0.5,
            w: bridge,
            h: 1,
            fill: foreground,
          });
        }
      }
    }

    cmds.push(...buildFunctionPatterns(ctx, clamp(params.eyeRadius ?? 0.3, 0, 0.5)));
    return cmds;
  },
};
