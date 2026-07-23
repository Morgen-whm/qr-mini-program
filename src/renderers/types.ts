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
  fillRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(cx: number, cy: number, r: number, start: number, end: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  fill(): void;
}

export type { DrawScene };
