/**
 * 可扫描性回归测试（这是本项目最关键的一类测试）。
 *
 * 做法：把引擎产出的绘制指令用一个极简软件光栅化器渲染成真实像素，
 * 再用 jsQR 解码，断言能还原出原始文本。
 * 这样「美化过度导致扫不出」会在 CI 阶段就被发现，而不是等用户投诉。
 */
import { describe, it, expect } from 'vitest';
import jsQR from 'jsqr';
import { generate, GenerateOptions } from '../../src/engine';
import { DrawScene, DrawCommand } from '../../src/engine/model/drawCommand';

/** #rgb / #rrggbb → [r,g,b]；解析失败按黑色处理 */
function parseColor(c: string): [number, number, number] {
  const s = (c || '').trim();
  const m3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
  if (m3) {
    return [
      parseInt(m3[1] + m3[1], 16),
      parseInt(m3[2] + m3[2], 16),
      parseInt(m3[3] + m3[3], 16),
    ];
  }
  const m6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s);
  if (m6) {
    return [parseInt(m6[1], 16), parseInt(m6[2], 16), parseInt(m6[3], 16)];
  }
  return [0, 0, 0];
}

/** 点是否落在圆角矩形内 */
function inRoundRect(
  px: number,
  py: number,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): boolean {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  if (rad <= 0) return true;
  // 中间十字区域直接命中
  if (px >= x + rad && px <= x + w - rad) return true;
  if (py >= y + rad && py <= y + h - rad) return true;
  // 四角按圆心距离判断
  const cx = px < x + rad ? x + rad : x + w - rad;
  const cy = py < y + rad ? y + rad : y + h - rad;
  return (px - cx) ** 2 + (py - cy) ** 2 <= rad * rad;
}

/**
 * 极简软件光栅化器：DrawScene → RGBA 像素。
 * 只需支持 rect / circle / image（Logo 按最不利情况填成纯黑）。
 */
function rasterize(scene: DrawScene, pixels: number): Uint8ClampedArray {
  const s = pixels / scene.logicalSize;
  const data = new Uint8ClampedArray(pixels * pixels * 4);

  const [br, bg, bb] = parseColor(
    scene.background && scene.background !== 'transparent' ? scene.background : '#ffffff',
  );
  for (let i = 0; i < pixels * pixels; i++) {
    data[i * 4] = br;
    data[i * 4 + 1] = bg;
    data[i * 4 + 2] = bb;
    data[i * 4 + 3] = 255;
  }

  const put = (px: number, py: number, rgb: [number, number, number]) => {
    if (px < 0 || py < 0 || px >= pixels || py >= pixels) return;
    const i = (py * pixels + px) * 4;
    data[i] = rgb[0];
    data[i + 1] = rgb[1];
    data[i + 2] = rgb[2];
    data[i + 3] = 255;
  };

  const drawCmd = (cmd: DrawCommand) => {
    if (cmd.kind === 'rect') {
      const rgb = parseColor(cmd.fill);
      const x = cmd.x * s;
      const y = cmd.y * s;
      const w = cmd.w * s;
      const h = cmd.h * s;
      const r = (cmd.r ?? 0) * s;
      for (let py = Math.floor(y); py <= Math.ceil(y + h); py++) {
        for (let px = Math.floor(x); px <= Math.ceil(x + w); px++) {
          if (inRoundRect(px + 0.5, py + 0.5, x, y, w, h, r)) put(px, py, rgb);
        }
      }
    } else if (cmd.kind === 'circle') {
      const rgb = parseColor(cmd.fill);
      const cx = cmd.cx * s;
      const cy = cmd.cy * s;
      const rad = cmd.radius * s;
      for (let py = Math.floor(cy - rad); py <= Math.ceil(cy + rad); py++) {
        for (let px = Math.floor(cx - rad); px <= Math.ceil(cx + rad); px++) {
          const dx = px + 0.5 - cx;
          const dy = py + 0.5 - cy;
          if (dx * dx + dy * dy <= rad * rad) put(px, py, rgb);
        }
      }
    } else if (cmd.kind === 'image') {
      // Logo 按最不利情况处理：整块纯黑，考验纠错恢复能力
      const x = cmd.x * s;
      const y = cmd.y * s;
      for (let py = Math.floor(y); py <= Math.ceil(y + cmd.h * s); py++) {
        for (let px = Math.floor(x); px <= Math.ceil(x + cmd.w * s); px++) {
          put(px, py, [0, 0, 0]);
        }
      }
    }
  };

  scene.commands.forEach(drawCmd);
  return data;
}

/** 生成 → 光栅化 → 解码，返回解出的文本（失败为 null） */
function roundtrip(text: string, options: GenerateOptions = {}, pixels = 600): string | null {
  const scene = generate(text, options);
  const data = rasterize(scene, pixels);
  const res = jsQR(data, pixels, pixels, { inversionAttempts: 'dontInvert' });
  return res ? res.data : null;
}

const URL = 'https://github.com/Morgen-whm/qr-mini-program';

describe('可扫描性：各风格生成的码都能被解码回原文', () => {
  const styles = ['normal', 'round', 'line', 'randRect', 'dsj'];

  for (const styleId of styles) {
    it(`${styleId} 风格默认参数可解码`, () => {
      expect(roundtrip(URL, { styleId })).toBe(URL);
    });
  }

  it('线条风格纵向也可解码', () => {
    expect(roundtrip(URL, { styleId: 'line', params: { direction: 'v' } })).toBe(URL);
  });

  it('中文内容可解码', () => {
    const text = '你好，参数化二维码 🎉';
    expect(roundtrip(text, { styleId: 'round' })).toBe(text);
  });

  it('各纠错等级均可解码', () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      expect(roundtrip(URL, { styleId: 'normal', level })).toBe(URL);
    }
  });
});

describe('可扫描性：极端参数', () => {
  it('圆点缩到最小(0.3)仍可解码', () => {
    expect(roundtrip(URL, { styleId: 'round', params: { dotScale: 0.3 } })).toBe(URL);
  });

  it('随机块最小尺寸仍可解码', () => {
    expect(
      roundtrip(URL, { styleId: 'randRect', params: { minScale: 0.3, maxScale: 0.5 } }),
    ).toBe(URL);
  });

  it('电路风格最细走线仍可解码', () => {
    expect(
      roundtrip(URL, { styleId: 'dsj', params: { nodeSize: 0.3, bridge: 0.1 } }),
    ).toBe(URL);
  });

  it('彩色前景（非纯黑）仍可解码', () => {
    expect(roundtrip(URL, { styleId: 'round', foreground: '#1a73e8' })).toBe(URL);
  });
});

describe('可扫描性：Logo 遮挡（按纯黑最不利情况）', () => {
  const LOGO = 'logo.png';

  it('默认比例 0.22 的 Logo 遮挡后仍可解码', () => {
    expect(roundtrip(URL, { styleId: 'normal', logo: { src: LOGO, scale: 0.22 } })).toBe(URL);
  });

  it('上限比例 0.3 的 Logo 遮挡后仍可解码（这是我们允许的最大值）', () => {
    expect(roundtrip(URL, { styleId: 'normal', logo: { src: LOGO, scale: 0.3 } })).toBe(URL);
  });

  it('圆点风格 + Logo 仍可解码', () => {
    expect(roundtrip(URL, { styleId: 'round', logo: { src: LOGO, scale: 0.25 } })).toBe(URL);
  });
});

describe('可扫描性：导入-重生成闭环', () => {
  it('长内容（接近容量上限）可解码', () => {
    const long = 'https://example.com/?q=' + 'a'.repeat(300);
    expect(roundtrip(long, { styleId: 'round' })).toBe(long);
  });

  it('短内容（最小版本）可解码', () => {
    expect(roundtrip('hi', { styleId: 'round' })).toBe('hi');
  });
});
