/**
 * Canvas 渲染器测试（此前完全没有覆盖）。
 * 用一个记录调用的假 ctx，验证缩放、水印条带、Logo 异步绘制与绘制顺序。
 */
import { describe, it, expect } from 'vitest';
import { generate } from '../../src/engine';
import { renderCanvas2D } from '../../src/renderers/canvas2d';
import { WATERMARK_STRIP_RATIO } from '../../src/renderers/types';

const TEXT = 'https://example.com/canvas-renderer-test';

interface Call {
  op: string;
  args: any[];
}

/** 记录所有绘制调用的假 Canvas 2D 上下文 */
function makeFakeCtx() {
  const calls: Call[] = [];
  const rec = (op: string) => (...args: any[]) => void calls.push({ op, args });
  return {
    calls,
    ctx: {
      fillStyle: '',
      globalAlpha: 1,
      font: '',
      textAlign: 'left' as CanvasTextAlign,
      textBaseline: 'alphabetic' as CanvasTextBaseline,
      fillRect: rec('fillRect'),
      clearRect: rec('clearRect'),
      beginPath: rec('beginPath'),
      closePath: rec('closePath'),
      moveTo: rec('moveTo'),
      lineTo: rec('lineTo'),
      arc: rec('arc'),
      arcTo: rec('arcTo'),
      fill: rec('fill'),
      fillText: rec('fillText'),
      drawImage: rec('drawImage'),
      save: rec('save'),
      restore: rec('restore'),
    },
  };
}

/** 假 canvas 节点：createImage 立即成功回调 */
function makeFakeCanvas(behavior: 'ok' | 'error' | 'silent' = 'ok') {
  return {
    createImage() {
      const img: any = { onload: null, onerror: null, _src: '' };
      Object.defineProperty(img, 'src', {
        get: () => img._src,
        set: (v: string) => {
          img._src = v;
          // 模拟异步加载
          setTimeout(() => {
            if (behavior === 'ok') img.onload && img.onload();
            else if (behavior === 'error') img.onerror && img.onerror();
            // silent：两个回调都不触发，验证超时兜底
          }, 0);
        },
      });
      return img;
    },
  };
}

describe('renderCanvas2D 基础绘制', () => {
  it('先清屏再铺背景，且铺满整个画布', async () => {
    const { ctx, calls } = makeFakeCtx();
    const scene = generate(TEXT, { styleId: 'normal', background: '#ffffff' });
    await renderCanvas2D(scene, { ctx }, 400);

    expect(calls[0].op).toBe('clearRect');
    expect(calls[0].args).toEqual([0, 0, 400, 400]);
    const bg = calls[1];
    expect(bg.op).toBe('fillRect');
    expect(bg.args).toEqual([0, 0, 400, 400]);
  });

  it('背景透明时不铺底色', async () => {
    const { ctx, calls } = makeFakeCtx();
    const scene = generate(TEXT, { styleId: 'normal', background: 'transparent' });
    await renderCanvas2D(scene, { ctx }, 400);
    expect(calls[0].op).toBe('clearRect');
    expect(calls[1].op).not.toBe('fillRect');
  });

  it('圆点风格使用 arc 绘制，绘制内容落在画布范围内', async () => {
    const { ctx, calls } = makeFakeCtx();
    const scene = generate(TEXT, { styleId: 'round' });
    const size = 400;
    await renderCanvas2D(scene, { ctx }, size);

    const arcs = calls.filter((c) => c.op === 'arc');
    expect(arcs.length).toBeGreaterThan(10);
    for (const a of arcs) {
      const [cx, cy, r] = a.args;
      expect(cx - r).toBeGreaterThanOrEqual(-0.001);
      expect(cy - r).toBeGreaterThanOrEqual(-0.001);
      expect(cx + r).toBeLessThanOrEqual(size + 0.001);
      expect(cy + r).toBeLessThanOrEqual(size + 0.001);
    }
  });
});

describe('renderCanvas2D 水印', () => {
  it('无水印时不写文字', async () => {
    const { ctx, calls } = makeFakeCtx();
    const scene = generate(TEXT, { styleId: 'normal' });
    await renderCanvas2D(scene, { ctx }, 400);
    expect(calls.some((c) => c.op === 'fillText')).toBe(false);
  });

  it('水印画在底部条带内，且二维码被压缩进上方区域', async () => {
    const size = 400;
    const scene = generate(TEXT, { styleId: 'round' });

    const withWm = makeFakeCtx();
    await renderCanvas2D(scene, { ctx: withWm.ctx }, size, { watermark: 'demo' });

    const strip = size * WATERMARK_STRIP_RATIO;
    const qrBottom = size - strip;

    // 文字位于条带中部
    const text = withWm.calls.find((c) => c.op === 'fillText');
    expect(text).toBeTruthy();
    expect(text!.args[0]).toBe('demo');
    expect(text!.args[2]).toBeGreaterThan(qrBottom);

    // 所有二维码图形都不越过条带上边界
    for (const a of withWm.calls.filter((c) => c.op === 'arc')) {
      const [, cy, r] = a.args;
      expect(cy + r).toBeLessThanOrEqual(qrBottom + 0.001);
    }
  });
});

describe('renderCanvas2D Logo（异步图片）', () => {
  const logoScene = () =>
    generate(TEXT, { styleId: 'normal', logo: { src: 'logo.png', scale: 0.2 } });

  it('图片加载成功时调用 drawImage，且是最后一次绘制（盖在数据点上）', async () => {
    const { ctx, calls } = makeFakeCtx();
    await renderCanvas2D(logoScene(), { ctx, canvas: makeFakeCanvas('ok') }, 400);

    const draws = calls.filter((c) => c.op === 'drawImage');
    expect(draws.length).toBe(1);
    const lastPaint = calls.filter((c) => c.op === 'drawImage' || c.op === 'fill').pop();
    expect(lastPaint!.op).toBe('drawImage');
  });

  it('图片加载失败时跳过 Logo，但二维码照常画完（不整体失败）', async () => {
    const { ctx, calls } = makeFakeCtx();
    await renderCanvas2D(logoScene(), { ctx, canvas: makeFakeCanvas('error') }, 400);

    expect(calls.filter((c) => c.op === 'drawImage').length).toBe(0);
    expect(calls.filter((c) => c.op === 'fill').length).toBeGreaterThan(10);
  });

  it('未提供 canvas 节点时不崩溃，只是没有 Logo', async () => {
    const { ctx, calls } = makeFakeCtx();
    await expect(renderCanvas2D(logoScene(), { ctx }, 400)).resolves.toBeUndefined();
    expect(calls.filter((c) => c.op === 'drawImage').length).toBe(0);
  });

  it('相同 src 只加载一次（去重）', async () => {
    const { ctx } = makeFakeCtx();
    let created = 0;
    const canvas = {
      createImage() {
        created++;
        return makeFakeCanvas('ok').createImage();
      },
    };
    const scene = generate(TEXT, { styleId: 'normal', logo: { src: 'same.png', scale: 0.2 } });
    // 人为再追加一条同 src 的 image 指令
    scene.commands.push({ kind: 'image', x: 0, y: 0, w: 1, h: 1, src: 'same.png' });
    await renderCanvas2D(scene, { ctx, canvas }, 400);
    expect(created).toBe(1);
  });
});
