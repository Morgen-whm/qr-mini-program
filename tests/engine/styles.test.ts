import { describe, it, expect } from 'vitest';
import { generate, listStyles } from '../../src/engine';
import { renderSVG } from '../../src/renderers/svg';

describe('styles & generate', () => {
  it('注册了 normal / round / randRect 三种风格', () => {
    const ids = listStyles().map((s) => s.id).sort();
    expect(ids).toEqual(['normal', 'randRect', 'round']);
  });

  it('generate 返回合理的场景：logicalSize = 矩阵边长 + 2*margin', () => {
    const scene = generate('https://example.com', { styleId: 'normal', margin: 2 });
    expect(scene.logicalSize % 1).toBe(0);
    expect(scene.commands.length).toBeGreaterThan(0);
    // 每个定位点 3 条 rect 指令，共 3 眼 → 至少 9 条
    const rects = scene.commands.filter((c) => c.kind === 'rect');
    expect(rects.length).toBeGreaterThanOrEqual(9);
  });

  it('round 风格数据点用 circle，仍含 9 条定位点 rect', () => {
    const scene = generate('hello', { styleId: 'round' });
    const circles = scene.commands.filter((c) => c.kind === 'circle');
    const rects = scene.commands.filter((c) => c.kind === 'rect');
    expect(circles.length).toBeGreaterThan(0);
    expect(rects.length).toBeGreaterThanOrEqual(9);
  });

  it('randRect 同 seed 结果可复现，不同 seed 结果不同', () => {
    const a = generate('repro', { styleId: 'randRect', params: { seed: 42 } });
    const b = generate('repro', { styleId: 'randRect', params: { seed: 42 } });
    const c = generate('repro', { styleId: 'randRect', params: { seed: 7 } });
    expect(JSON.stringify(a.commands)).toBe(JSON.stringify(b.commands));
    expect(JSON.stringify(a.commands)).not.toBe(JSON.stringify(c.commands));
  });

  it('未知风格回退到基础风格，不抛错', () => {
    expect(() => generate('x', { styleId: 'not-exist' })).not.toThrow();
  });

  it('renderSVG 产出合法的 svg 字符串', () => {
    const scene = generate('https://example.com', { styleId: 'round', foreground: '#1a73e8' });
    const svg = renderSVG(scene, 480);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain('#1a73e8');
    expect(svg).toContain('viewBox="0 0 ' + scene.logicalSize + ' ' + scene.logicalSize + '"');
  });

  it('水印：传 watermark 时 SVG 含 text，不传则无', () => {
    const scene = generate('https://example.com', { styleId: 'normal' });
    expect(renderSVG(scene, 480, { watermark: 'qrbtf.demo' })).toContain('<text');
    expect(renderSVG(scene, 480, { watermark: 'qrbtf.demo' })).toContain('qrbtf.demo');
    expect(renderSVG(scene, 480)).not.toContain('<text');
  });

  it('水印占独立条带：viewBox 高度增加，文字不侵入二维码区域(y > logicalSize)', () => {
    const scene = generate('https://example.com', { styleId: 'normal' });
    const L = scene.logicalSize;
    const svg = renderSVG(scene, 480, { watermark: 'qrbtf 小程序生成' });

    // viewBox 高度必须大于 L（为水印预留条带），宽度仍为 L
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    expect(vb).toBeTruthy();
    expect(Number(vb![1])).toBe(L);
    expect(Number(vb![2])).toBeGreaterThan(L);

    // 水印文字基线必须落在二维码区域之下，保证安静区完好
    const ty = /<text[^>]*\sy="([\d.]+)"/.exec(svg);
    expect(ty).toBeTruthy();
    expect(Number(ty![1])).toBeGreaterThan(L);

    // 无水印时 viewBox 应为正方形
    const vb2 = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(renderSVG(scene, 480));
    expect(Number(vb2![1])).toBe(Number(vb2![2]));
  });

  it('背景透明时定位点挖空回退为白色，避免 7×7 变实心块导致扫不出', () => {
    for (const bg of ['transparent', 'none', 'rgba(0,0,0,0)', '#00000000']) {
      const scene = generate('https://example.com', { styleId: 'normal', background: bg });
      // 不能有任何用透明色去"挖空"的指令
      const transparentFills = scene.commands.filter(
        (c) => c.kind !== 'image' && /^(transparent|none|rgba\(0,0,0,0\)|#00000000)$/.test(c.fill),
      );
      expect(transparentFills.length).toBe(0);
      // 定位点内环应为白色
      const white = scene.commands.filter(
        (c) => c.kind === 'rect' && c.fill === '#ffffff' && c.w === 5,
      );
      expect(white.length).toBe(3);
    }
  });

  it('背景为正常颜色时，定位点内环仍使用该背景色', () => {
    const scene = generate('https://example.com', { styleId: 'normal', background: '#fff8e6' });
    const inner = scene.commands.filter(
      (c) => c.kind === 'rect' && c.fill === '#fff8e6' && c.w === 5,
    );
    expect(inner.length).toBe(3);
  });

  it('randRect 标记为会员专享(premium)，normal/round 为免费', () => {
    const byId = Object.fromEntries(listStyles().map((s) => [s.id, s]));
    expect(byId.randRect.premium).toBe(true);
    expect(!!byId.normal.premium).toBe(false);
    expect(!!byId.round.premium).toBe(false);
  });
});
