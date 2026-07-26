import { describe, it, expect } from 'vitest';
import { encode, QREncodeError } from '../../src/engine/encoder/qrcode';
import { QRPointType } from '../../src/engine/encoder/types';
import { alignmentCenters, versionFromSize } from '../../src/engine/encoder/alignment';

describe('encoder', () => {
  it('生成方阵，边长为奇数且 >= 21', () => {
    const m = encode('https://example.com', 'M');
    expect(m.size).toBeGreaterThanOrEqual(21);
    expect(m.size % 2).toBe(1);
    expect(m.modules.length).toBe(m.size);
    expect(m.modules[0].length).toBe(m.size);
    expect(m.typeTable.length).toBe(m.size);
  });

  it('三个角上的定位点存在且完整（外框黑、内环白、中心黑）', () => {
    const m = encode('HELLO WORLD', 'H');
    const anchors: Array<[number, number]> = [
      [0, 0],
      [0, m.size - 7],
      [m.size - 7, 0],
    ];
    for (const [ar, ac] of anchors) {
      // 外框四角为黑
      expect(m.modules[ar][ac]).toBe(true);
      expect(m.modules[ar][ac + 6]).toBe(true);
      expect(m.modules[ar + 6][ac]).toBe(true);
      // 内环(距外框1圈)为白
      expect(m.modules[ar + 1][ac + 1]).toBe(false);
      // 中心 3x3 为黑
      expect(m.modules[ar + 3][ac + 3]).toBe(true);
    }
  });

  it('对齐图案位置表与真实编码结果吻合（校验标准表没抄错）', () => {
    // 覆盖多个版本：内容越长版本越高，对齐图案数量越多
    for (const len of [50, 150, 400, 900]) {
      const m = encode('A'.repeat(len), 'M');
      const centers = alignmentCenters(m.size);
      // version 1 无对齐图案；其余至少 1 个
      if (versionFromSize(m.size) === 1) {
        expect(centers.length).toBe(0);
        continue;
      }
      expect(centers.length).toBeGreaterThan(0);

      for (const [ar, ac] of centers) {
        // 对齐图案形态固定：中心黑、四周一圈白、再外一圈黑
        expect(m.modules[ar][ac]).toBe(true); // 中心
        expect(m.modules[ar - 1][ac]).toBe(false); // 内环
        expect(m.modules[ar + 1][ac]).toBe(false);
        expect(m.modules[ar][ac - 1]).toBe(false);
        expect(m.modules[ar][ac + 1]).toBe(false);
        expect(m.modules[ar - 2][ac]).toBe(true); // 外框
        expect(m.modules[ar + 2][ac]).toBe(true);
        expect(m.modules[ar][ac - 2]).toBe(true);
        expect(m.modules[ar][ac + 2]).toBe(true);
        // typeTable 也要标对
        expect(m.typeTable[ar][ac]).toBe(QRPointType.ALIGN_CENTER);
        expect(m.typeTable[ar - 2][ac]).toBe(QRPointType.ALIGN_OTHER);
      }
    }
  });

  it('typeTable 正确标注定位点中心与外框', () => {
    const m = encode('test', 'M');
    expect(m.typeTable[3][3]).toBe(QRPointType.POS_CENTER); // 左上眼中心
    expect(m.typeTable[0][0]).toBe(QRPointType.POS_OTHER); // 左上眼外框
    expect(m.typeTable[6][10]).toBe(QRPointType.TIMING); // 第6行时序线
  });

  it('中文/emoji 内容不报错并能编码', () => {
    expect(() => encode('你好，二维码 🎉', 'M')).not.toThrow();
    const m = encode('参数化二维码', 'Q');
    expect(m.size).toBeGreaterThanOrEqual(21);
  });

  it('内容越长版本越大（size 单调不减）', () => {
    const small = encode('hi', 'M').size;
    const large = encode('x'.repeat(200), 'M').size;
    expect(large).toBeGreaterThan(small);
  });

  it('空内容抛出 QREncodeError(EMPTY)', () => {
    expect(() => encode('', 'M')).toThrow(QREncodeError);
    try {
      encode('', 'M');
    } catch (e: any) {
      expect(e.code).toBe('EMPTY');
    }
  });

  it('超容量内容抛出 QREncodeError(OVERFLOW) 且带可读提示', () => {
    // 800 个汉字 = 2400 字节，远超 version 40 / level H 的容量
    const tooLong = '中'.repeat(800);
    expect(() => encode(tooLong, 'H')).toThrow(QREncodeError);
    try {
      encode(tooLong, 'H');
      throw new Error('should have thrown');
    } catch (e: any) {
      expect(e.code).toBe('OVERFLOW');
      // 底层库的异常没有 message，必须由我们补上可操作文案
      expect(e.message).toBeTruthy();
      expect(e.message).toContain('内容过长');
    }
  });
});
