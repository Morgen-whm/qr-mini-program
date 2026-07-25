/**
 * 客户端权益判定测试。
 * canUsePremium 是「能否使用会员权益」的唯一入口，必须确保：
 * 篡改本地缓存、伪造状态、过期结果都无法解锁。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// membership.ts 依赖 @tarojs/taro（小程序运行时），单测里替换为最小假实现
const storage = new Map<string, any>();
vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: (k: string) => (storage.has(k) ? storage.get(k) : ''),
    setStorageSync: (k: string, v: any) => void storage.set(k, v),
    removeStorageSync: (k: string) => void storage.delete(k),
  },
}));

import {
  canUsePremium,
  needsVerify,
  loadCache,
  EMPTY_MEMBERSHIP,
  VERIFY_TTL,
  Membership,
} from '../../src/services/membership';

const base: Membership = {
  status: 'verified',
  active: true,
  plan: 'year',
  expireAt: Date.now() + 30 * 86400_000,
  checkedAt: Date.now(),
};

beforeEach(() => storage.clear());

describe('canUsePremium（防白嫖的核心判定）', () => {
  it('服务端校验通过且未过期 → 可用', () => {
    expect(canUsePremium(base)).toBe(true);
  });

  it('未经服务端校验（unknown）即使 active 为真也不可用', () => {
    expect(canUsePremium({ ...base, status: 'unknown' })).toBe(false);
  });

  it('校验失败（error）不可用 —— 失败关闭', () => {
    expect(canUsePremium({ ...base, status: 'error', error: '网络异常' })).toBe(false);
  });

  it('校验中不可用', () => {
    expect(canUsePremium({ ...base, status: 'verifying' })).toBe(false);
  });

  it('服务端说 active=false 时不可用（客户端不自行用 expireAt 反推）', () => {
    expect(canUsePremium({ ...base, active: false })).toBe(false);
  });

  it('校验结果超过 TTL 后失效，需重新校验', () => {
    const stale = { ...base, checkedAt: Date.now() - VERIFY_TTL - 1 };
    expect(canUsePremium(stale)).toBe(false);
    expect(needsVerify(stale)).toBe(true);
  });

  it('空状态不可用', () => {
    expect(canUsePremium(EMPTY_MEMBERSHIP)).toBe(false);
  });
});

describe('loadCache（缓存不能成为解锁途径）', () => {
  it('篡改本地缓存伪造会员，也拿不到解锁能力', () => {
    // 模拟攻击者写入一个"我是永久会员"的缓存
    storage.set('qr_member_cache', {
      plan: 'forever',
      expireAt: Date.now() + 99 * 365 * 86400_000,
      // 即便试图注入这些字段
      status: 'verified',
      active: true,
      checkedAt: Date.now(),
    });

    const m = loadCache();
    // 缓存只能带出展示信息，状态一律降级
    expect(m.status).toBe('unknown');
    expect(m.active).toBe(false);
    expect(canUsePremium(m)).toBe(false);
    // 展示信息可以保留（用于离线显示到期时间）
    expect(m.plan).toBe('forever');
  });

  it('无缓存时返回安全默认值', () => {
    const m = loadCache();
    expect(m.status).toBe('unknown');
    expect(m.active).toBe(false);
    expect(canUsePremium(m)).toBe(false);
  });

  it('缓存结构损坏时不抛错，按空状态处理', () => {
    storage.set('qr_member_cache', { garbage: true });
    const m = loadCache();
    expect(m.active).toBe(false);
    expect(canUsePremium(m)).toBe(false);
  });
});

describe('needsVerify', () => {
  it('unknown / error 需要校验，verifying 不重复发起', () => {
    expect(needsVerify({ ...base, status: 'unknown' })).toBe(true);
    expect(needsVerify({ ...base, status: 'error' })).toBe(true);
    expect(needsVerify({ ...base, status: 'verifying' })).toBe(false);
  });

  it('刚校验过则不需要重复校验', () => {
    expect(needsVerify(base)).toBe(false);
  });
});
