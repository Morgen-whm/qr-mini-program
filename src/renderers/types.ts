/**
 * 渲染器接口。渲染器把与平台无关的 DrawScene 落到具体画布。
 */
import { DrawScene } from '../engine/model/drawCommand';

/**
 * 与 CanvasRenderingContext2D 兼容的最小子集。
 * 小程序 Canvas 2D（wx.createSelectorQuery 拿到的 ctx）、
 * 浏览器 canvas、node-canvas 都满足这个形状。
 */
export interface Canvas2DLike {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  fillRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(cx: number, cy: number, r: number, start: number, end: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  fill(): void;
  fillText(text: string, x: number, y: number): void;
  drawImage(image: any, x: number, y: number, w: number, h: number): void;
  save(): void;
  restore(): void;
}

/** 与小程序 Canvas 2D 节点兼容的最小子集（用于加载图片） */
export interface CanvasNodeLike {
  /** 小程序：canvas.createImage()；H5 可传 () => new Image() */
  createImage(): {
    onload: (() => void) | null;
    onerror: ((e?: any) => void) | null;
    src: string;
  };
}

/** 渲染目标：上下文 + （绘制 Logo 时需要的）canvas 节点 */
export interface Canvas2DTarget {
  ctx: Canvas2DLike;
  /** 有 image 指令（如 Logo）时必需，用于创建图片对象 */
  canvas?: CanvasNodeLike;
}

/** 渲染附加项：水印等（免费版加、会员去） */
export interface RenderExtras {
  /** 底部水印文字，不传则不加 */
  watermark?: string;
}

/**
 * 水印条带占输出边长的比例。
 * 有水印时二维码缩放到剩余区域，条带专用于文字，
 * 从而完整保留二维码的安静区，避免影响扫描。
 */
export const WATERMARK_STRIP_RATIO = 0.08;

export type { DrawScene };
