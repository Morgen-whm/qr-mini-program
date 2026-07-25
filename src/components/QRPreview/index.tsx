/**
 * 二维码预览组件：封装小程序 Canvas 2D，随 props 变化防抖重绘。
 * 通过 onReady 把 canvas 节点暴露出去，供结果页导出图片。
 */
import { Canvas } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useEffect, useRef } from 'react';
import { generate, GenerateOptions } from '../../engine';
import { renderCanvas2D } from '../../renderers/canvas2d';

interface Props {
  text: string;
  options: GenerateOptions;
  /** CSS 显示边长(px)，默认 260 */
  size?: number;
  /**
   * 直接指定画布物理边长(px)，忽略 size×dpr 的推算。
   * 用于「高清导出」：显示尺寸小、但画布按导出分辨率绘制。
   */
  pixelSizeOverride?: number;
  /** 画布 id，一页多个预览时需保证唯一 */
  canvasId?: string;
  /** 底部水印文字（免费版传入，会员不传） */
  watermark?: string;
  /** 绘制完成回调，返回 canvas 节点与物理像素尺寸(用于导出) */
  onReady?: (canvas: any, pixelSize: number) => void;
  /**
   * 生成失败回调（如内容超出二维码容量）。
   * 不提供时组件会自行 toast，避免静默失败让用户以为"点了没反应"。
   */
  onError?: (message: string) => void;
}

export default function QRPreview({
  text,
  options,
  size = 260,
  pixelSizeOverride,
  canvasId = 'qrcanvas',
  watermark,
  onReady,
  onError,
}: Props) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 上一次提示过的错误，避免防抖重绘时反复弹同一个 toast */
  const lastError = useRef<string | null>(null);
  /**
   * 当前绘制批次号。绘制含 Logo 时是异步的，
   * 用它丢弃过期结果，避免慢的旧图覆盖新图。
   */
  const drawSeq = useRef(0);

  const draw = () => {
    const seq = ++drawSeq.current;
    const query = Taro.createSelectorQuery();
    query
      .select(`#${canvasId}`)
      .fields({ node: true, size: true })
      .exec(async (res) => {
        if (!res || !res[0] || !res[0].node) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        const dpr = Taro.getSystemInfoSync().pixelRatio || 2;
        const pixelSize = pixelSizeOverride ?? size * dpr;
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        try {
          const scene = generate(text, options);
          await renderCanvas2D(scene, { ctx, canvas }, pixelSize, { watermark });
          // 已有更新的绘制在进行，丢弃本次结果
          if (seq !== drawSeq.current) return;
          lastError.current = null;
          onReady && onReady(canvas, pixelSize);
        } catch (e: any) {
          if (seq !== drawSeq.current) return;
          // 内容为空是输入过程中的正常中间态，静默即可；
          // 其余错误（典型是超出容量）必须让用户看到，否则表现为"点了没反应"。
          if (e?.code === 'EMPTY') return;
          const msg = e?.message || '二维码生成失败';
          if (lastError.current === msg) return;
          lastError.current = msg;
          if (onError) onError(msg);
          else Taro.showToast({ title: msg, icon: 'none', duration: 2500 });
        }
      });
  };

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    // 防抖 120ms，同时给 canvas 节点挂载留出时间
    timer.current = setTimeout(draw, 120);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, JSON.stringify(options), size, pixelSizeOverride, watermark]);

  return (
    <Canvas
      type="2d"
      id={canvasId}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
