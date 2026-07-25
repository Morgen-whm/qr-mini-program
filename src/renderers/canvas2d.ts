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
 *     renderCanvas2D(scene, ctx, css * dpr);
 *   });
 */
import { DrawScene } from '../engine/model/drawCommand';
import { Canvas2DLike, RenderExtras, WATERMARK_STRIP_RATIO } from './types';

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
 * 把场景渲染到 Canvas 2D 上下文。
 * @param pixelSize 画布物理边长（px）。含 dpr 时传 css*dpr。
 */
export function renderCanvas2D(
  scene: DrawScene,
  ctx: Canvas2DLike,
  pixelSize: number,
  extras: RenderExtras = {},
): void {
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
      case 'path':
      case 'image':
        // M1 的三种风格不产生 path/image 指令；后续风格接入时在此补充。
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
