/**
 * SVG 字符串渲染器。
 * 用途：① 矢量导出；② H5 端复用；③ 无 canvas 环境下（如单测）验证渲染结果。
 */
import { DrawScene } from '../engine/model/drawCommand';
import { RenderExtras, WATERMARK_STRIP_RATIO } from './types';

/** 保留 3 位小数，避免浮点数把 SVG 属性写得又长又脏 */
function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function opacityAttr(o?: number): string {
  return o != null && o !== 1 ? ` fill-opacity="${o}"` : '';
}

/**
 * 渲染成 SVG 字符串。
 * @param pixelSize 输出的像素边长（viewBox 使用逻辑单位，宽高用像素）
 */
export function renderSVG(
  scene: DrawScene,
  pixelSize = 480,
  extras: RenderExtras = {},
): string {
  const L = scene.logicalSize;
  // 与 canvas 渲染器保持一致：有水印时在底部预留条带（逻辑单位），
  // 二维码本身仍占 L×L，安静区不被侵占。
  const strip = extras.watermark ? L * (WATERMARK_STRIP_RATIO / (1 - WATERMARK_STRIP_RATIO)) : 0;
  const totalH = L + strip;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${L} ${round(totalH)}">`,
  );
  if (scene.background && scene.background !== 'transparent') {
    parts.push(
      `<rect x="0" y="0" width="${L}" height="${round(totalH)}" fill="${esc(scene.background)}"/>`,
    );
  }

  for (const cmd of scene.commands) {
    switch (cmd.kind) {
      case 'rect': {
        const r = cmd.r ? ` rx="${cmd.r}" ry="${cmd.r}"` : '';
        parts.push(
          `<rect x="${cmd.x}" y="${cmd.y}" width="${cmd.w}" height="${cmd.h}"${r} fill="${esc(cmd.fill)}"${opacityAttr(cmd.opacity)}/>`,
        );
        break;
      }
      case 'circle':
        parts.push(
          `<circle cx="${cmd.cx}" cy="${cmd.cy}" r="${cmd.radius}" fill="${esc(cmd.fill)}"${opacityAttr(cmd.opacity)}/>`,
        );
        break;
      case 'path':
        parts.push(`<path d="${esc(cmd.d)}" fill="${esc(cmd.fill)}"${opacityAttr(cmd.opacity)}/>`);
        break;
      case 'image':
        parts.push(
          `<image x="${cmd.x}" y="${cmd.y}" width="${cmd.w}" height="${cmd.h}" href="${esc(cmd.src)}"${opacityAttr(cmd.opacity)}/>`,
        );
        break;
    }
  }

  if (extras.watermark) {
    const fs = round(strip * 0.5);
    parts.push(
      `<text x="${L / 2}" y="${round(L + strip / 2)}" font-size="${fs}" fill="#8a9099" fill-opacity="0.55" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif">${esc(extras.watermark)}</text>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
