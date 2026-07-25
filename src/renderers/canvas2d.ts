/**
 * 小程序 Canvas 2D 渲染器（主力）。
 *
 * 用法（微信小程序，type="2d"）：
 *   const q = wx.createSelectorQuery();
 *   q.select('#qr').fields({ node: true, size: true }).exec((res) => {
 *     const canvas = res[0].node;
 *     const ctx = canvas.getContext('2d');
 *     const dpr = wx.getSystemInfoSync().pixelRatio;
 *     const css = 300;                 // 逻辑显示尺寸(px)
 *     canvas.width = css * dpr;        // 物理像素，保证高清
 *     canvas.height = css * dpr;
 *     const scene = generate('https://example.com', { styleId: 'round' });
 *     await renderCanvas2D(scene, { ctx, canvas }, css * dpr);
 *   });
 *
 * 注意：绘制 Logo（image 指令）需要异步加载图片，因此本函数返回 Promise，
 * 调用方必须 await，否则可能在图片画上去之前就导出图片。
 */
import { DrawScene } from '../engine/model/drawCommand';
import {
  Canvas2DLike,
  Canvas2DTarget,
  CanvasNodeLike,
  RenderExtras,
  WATERMARK_STRIP_RATIO,
} from './types';

/** 画一个圆角矩形路径（不 fill，调用方负责 fill） */
function roundRectPath(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (radius <= 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 加载图片（Logo）。失败不抛错——Logo 画不出来也不该让整张二维码渲染失败。
 * @returns 图片对象；加载失败返回 null
 */
function loadImage(canvas: CanvasNodeLike, src: string, timeoutMs = 8000): Promise<any> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v: any) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };

    const img = canvas.createImage();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    // 兜底：某些环境下坏图既不触发 onload 也不触发 onerror
    setTimeout(() => done(null), timeoutMs);
    img.src = src;
  });
}

/**
 * 把场景渲染到 Canvas 2D 上下文。
 *
 * @param target    { ctx, canvas }；含 image 指令（Logo）时必须提供 canvas
 * @param pixelSize 画布物理边长（px）。含 dpr 时传 css*dpr。
 */
export async function renderCanvas2D(
  scene: DrawScene,
  target: Canvas2DTarget,
  pixelSize: number,
  extras: RenderExtras = {},
): Promise<void> {
  const { ctx, canvas } = target;

  // 图片需异步加载，先并行取回，再按指令顺序一次性绘制，
  // 保证绘制顺序（Logo 必须盖在数据点之上）不被异步打乱。
  const imageCmds = scene.commands.filter((c) => c.kind === 'image');
  const images = new Map<string, any>();
  if (imageCmds.length > 0 && canvas) {
    const srcs = Array.from(new Set(imageCmds.map((c) => (c as any).src as string)));
    const loaded = await Promise.all(srcs.map((src) => loadImage(canvas, src)));
    srcs.forEach((src, i) => images.set(src, loaded[i]));
  }

  // 有水印时在底部预留独立条带，二维码缩放进剩余区域，
  // 保证安静区(margin)不被文字侵占——否则会影响识别率。
  const strip = extras.watermark ? pixelSize * WATERMARK_STRIP_RATIO : 0;
  const s = (pixelSize - strip) / scene.logicalSize; // 模块单位 → 像素

  ctx.clearRect(0, 0, pixelSize, pixelSize);
  if (scene.background && scene.background !== 'transparent') {
    ctx.fillStyle = scene.background;
    ctx.fillRect(0, 0, pixelSize, pixelSize);
  }

  for (const cmd of scene.commands) {
    ctx.globalAlpha = cmd.opacity ?? 1;

    switch (cmd.kind) {
      case 'rect': {
        ctx.fillStyle = cmd.fill;
        roundRectPath(ctx, cmd.x * s, cmd.y * s, cmd.w * s, cmd.h * s, (cmd.r ?? 0) * s);
        ctx.fill();
        break;
      }
      case 'circle': {
        ctx.fillStyle = cmd.fill;
        ctx.beginPath();
        ctx.arc(cmd.cx * s, cmd.cy * s, cmd.radius * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'image': {
        const img = images.get(cmd.src);
        // 加载失败则跳过：宁可没有 Logo，也不要整张图渲染失败
        if (img) {
          ctx.drawImage(img, cmd.x * s, cmd.y * s, cmd.w * s, cmd.h * s);
        }
        break;
      }
      case 'path':
        // 现有风格不产生 path 指令；后续风格接入时在此补充。
        break;
    }
  }
  ctx.globalAlpha = 1;

  if (extras.watermark) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#8a9099';
    ctx.font = `${Math.round(strip * 0.5)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 居中于条带内，不触碰二维码区域
    ctx.fillText(extras.watermark, pixelSize / 2, pixelSize - strip / 2);
    ctx.globalAlpha = 1;
  }
}
