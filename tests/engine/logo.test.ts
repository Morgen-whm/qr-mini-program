import { describe, it, expect } from 'vitest';
import { generate, effectiveLevel, MAX_LOGO_SCALE } from '../../src/engine';
import { encode } from '../../src/engine/encoder/qrcode';
import { computeLogoArea, makeLogoSkip } from '../../src/engine/logo';
import { renderSVG } from '../../src/renderers/svg';

const TEXT = 'https://github.com/Morgen-whm/qr-mini-program';
const SRC = 'https://example.com/logo.png';

describe('Logo 几何与可扫描性约束', () => {
  it('有 Logo 时纠错等级强制为 H（遮挡数据只能靠纠错恢复）', () => {
    expect(effectiveLevel({ logo: { src: SRC } })).toBe('H');
    // 即使显式指定低等级也会被提升
    expect(effectiveLevel({ level: 'L', logo: { src: SRC } })).toBe('H');
    // 无 Logo 时尊重用户选择
    expect(effectiveLevel({ level: 'L' })).toBe('L');
    expect(effectiveLevel({})).toBe('M');
  });

  it('尺寸超过上限直接抛错，而不是生成一个扫不出的码', () => {
    const m = encode(TEXT, 'H');
    expect(() => computeLogoArea(m, { src: SRC, scale: MAX_LOGO_SCALE + 0.01 })).toThrow(
      /Logo 尺寸比例/,
    );
    expect(() => computeLogoArea(m, { src: SRC, scale: 0.9 })).toThrow();
    expect(() => computeLogoArea(m, { src: SRC, scale: 0 })).toThrow();
    // 上限内正常
    expect(() => computeLogoArea(m, { src: SRC, scale: MAX_LOGO_SCALE })).not.toThrow();
  });

  it('Logo 居中：区域中心与二维码中心重合', () => {
    const m = encode(TEXT, 'H');
    const area = computeLogoArea(m, { src: SRC, scale: 0.2, padding: 1 });
    expect(area.x + area.side / 2).toBeCloseTo(m.size / 2, 6);
    expect(area.y + area.side / 2).toBeCloseTo(m.size / 2, 6);
    expect(area.side).toBeCloseTo(m.size * 0.2, 6);
  });

  it('挖空判定：区域内模块被跳过，区域外不受影响', () => {
    const m = encode(TEXT, 'H');
    const area = computeLogoArea(m, { src: SRC, scale: 0.2, padding: 1 });
    const skip = makeLogoSkip(area);
    const center = Math.floor(m.size / 2);

    expect(skip(center, center)).toBe(true);
    // 四角必定在区域外
    expect(skip(0, 0)).toBe(false);
    expect(skip(0, m.size - 1)).toBe(false);
    expect(skip(m.size - 1, 0)).toBe(false);
    expect(skip(m.size - 1, m.size - 1)).toBe(false);
  });

  it('padding 越大挖空范围越大', () => {
    const m = encode(TEXT, 'H');
    const small = makeLogoSkip(computeLogoArea(m, { src: SRC, scale: 0.2, padding: 0 }));
    const large = makeLogoSkip(computeLogoArea(m, { src: SRC, scale: 0.2, padding: 3 }));
    let smallCount = 0;
    let largeCount = 0;
    for (let r = 0; r < m.size; r++) {
      for (let c = 0; c < m.size; c++) {
        if (small(r, c)) smallCount++;
        if (large(r, c)) largeCount++;
      }
    }
    expect(largeCount).toBeGreaterThan(smallCount);
  });
});

describe('Logo 绘制指令', () => {
  it('生成 image 指令且位于最后（必须盖在数据点之上）', () => {
    const scene = generate(TEXT, { styleId: 'round', logo: { src: SRC, scale: 0.2 } });
    const images = scene.commands.filter((c) => c.kind === 'image');
    expect(images.length).toBe(1);
    expect(scene.commands[scene.commands.length - 1].kind).toBe('image');
  });

  it('默认带底板，plate:false 时不带', () => {
    const withPlate = generate(TEXT, { styleId: 'normal', logo: { src: SRC, scale: 0.2 } });
    const noPlate = generate(TEXT, {
      styleId: 'normal',
      logo: { src: SRC, scale: 0.2, plate: false },
    });
    expect(withPlate.commands.length).toBe(noPlate.commands.length + 1);
  });

  it('背景透明时底板回退为白色，否则 Logo 边缘会糊在深色点上', () => {
    const scene = generate(TEXT, {
      styleId: 'normal',
      background: 'transparent',
      logo: { src: SRC, scale: 0.2 },
    });
    const plate = scene.commands.find(
      (c) => c.kind === 'rect' && c.fill === '#ffffff' && c.w > 5,
    );
    expect(plate).toBeTruthy();
  });

  it('Logo 区域内的数据点确实没被绘制（指令数减少）', () => {
    const withoutLogo = generate(TEXT, { styleId: 'normal', level: 'H' });
    const withLogo = generate(TEXT, {
      styleId: 'normal',
      logo: { src: SRC, scale: 0.25, padding: 1, plate: false },
    });
    // 同为 H 级、同一内容，加 Logo 后：少了被遮挡的数据点，多了 1 条 image
    expect(withLogo.commands.length).toBeLessThan(withoutLogo.commands.length + 1);
  });

  it('SVG 渲染器输出 image 元素并转义 src', () => {
    const scene = generate(TEXT, {
      styleId: 'normal',
      logo: { src: 'https://x.test/a.png?a=1&b=2', scale: 0.2 },
    });
    const svg = renderSVG(scene, 480);
    expect(svg).toContain('<image');
    expect(svg).toContain('a=1&amp;b=2');
  });
});
