/**
 * 云函数是独立部署单元，无法跨目录 import，因此 rules.js 在 membership 与 pay
 * 各有一份。这里断言两份完全一致——价格/天数一旦漂移，会导致「收了年费只开通月度」
 * 这类真实资损，必须在测试阶段就拦住。
 *
 * 规范源：cloud/functions/membership/rules.js
 * 同步方式：npm run sync:cloud-rules
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const canonical = resolve(root, 'cloud/functions/membership/rules.js');
const copy = resolve(root, 'cloud/functions/pay/rules.js');

describe('cloud rules 同步', () => {
  it('pay/rules.js 与 membership/rules.js 内容完全一致', () => {
    const a = readFileSync(canonical, 'utf8');
    const b = readFileSync(copy, 'utf8');
    expect(b).toBe(a);
  });

  it('两侧加载出的套餐表一致（价格与天数不能漂移）', async () => {
    const m = (await import('../../cloud/functions/membership/rules.js')).default;
    const p = (await import('../../cloud/functions/pay/rules.js')).default;
    expect(p.PLANS).toEqual(m.PLANS);
  });
});
