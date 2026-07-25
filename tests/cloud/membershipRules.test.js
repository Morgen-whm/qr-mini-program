/**
 * 会员规则单测。这些规则决定「谁是会员」，是付费系统的核心，必须锁死。
 */
import { describe, it, expect } from 'vitest';
import rules from '../../cloud/functions/membership/rules.js';

const { getPlan, isActive, computeExpireAt, toClientView, PLANS } = rules;

const DAY = 24 * 3600 * 1000;
const NOW = 1_800_000_000_000; // 固定时间，避免测试依赖真实时钟

describe('membership rules', () => {
  it('套餐表存在且价格为正整数（分）', () => {
    expect(Object.keys(PLANS).sort()).toEqual(['forever', 'month', 'year']);
    for (const id of Object.keys(PLANS)) {
      expect(PLANS[id].price).toBeGreaterThan(0);
      expect(Number.isInteger(PLANS[id].price)).toBe(true);
      expect(PLANS[id].days).toBeGreaterThan(0);
    }
  });

  it('getPlan 对未知套餐返回 null（不能让伪造的 planId 通过）', () => {
    expect(getPlan('month')).toBeTruthy();
    expect(getPlan('not-exist')).toBeNull();
    // 防原型链注入
    expect(getPlan('toString')).toBeNull();
    expect(getPlan('__proto__')).toBeNull();
  });

  describe('isActive', () => {
    it('无记录/无套餐一律非会员', () => {
      expect(isActive(null, NOW)).toBe(false);
      expect(isActive(undefined, NOW)).toBe(false);
      expect(isActive({}, NOW)).toBe(false);
      expect(isActive({ plan: null, expireAt: NOW + DAY }, NOW)).toBe(false);
    });

    it('未到期为会员，已到期/刚好到期不是', () => {
      expect(isActive({ plan: 'month', expireAt: NOW + 1 }, NOW)).toBe(true);
      expect(isActive({ plan: 'month', expireAt: NOW }, NOW)).toBe(false);
      expect(isActive({ plan: 'month', expireAt: NOW - 1 }, NOW)).toBe(false);
    });

    it('expireAt 非法值不能蒙混过关', () => {
      for (const bad of [undefined, null, NaN, 'soon', Infinity, {}]) {
        expect(isActive({ plan: 'month', expireAt: bad }, NOW)).toBe(false);
      }
    });
  });

  describe('computeExpireAt', () => {
    it('新用户从当前时间开始计算', () => {
      expect(computeExpireAt(null, 30, NOW)).toBe(NOW + 30 * DAY);
    });

    it('未过期时续费是叠加延长，而不是覆盖', () => {
      const record = { plan: 'month', expireAt: NOW + 10 * DAY };
      expect(computeExpireAt(record, 30, NOW)).toBe(NOW + 40 * DAY);
    });

    it('已过期时续费从当前时间重新开始（不把过去的时间算进去）', () => {
      const expired = { plan: 'month', expireAt: NOW - 100 * DAY };
      expect(computeExpireAt(expired, 30, NOW)).toBe(NOW + 30 * DAY);
    });

    it('非法天数直接抛错', () => {
      for (const bad of [0, -1, NaN, undefined, 'thirty']) {
        expect(() => computeExpireAt(null, bad, NOW)).toThrow();
      }
    });
  });

  describe('toClientView', () => {
    it('active 由服务端算出；过期用户不返回 plan', () => {
      const v = toClientView({ plan: 'year', expireAt: NOW - DAY }, NOW);
      expect(v.active).toBe(false);
      expect(v.plan).toBeNull();
      expect(v.serverTime).toBe(NOW);
    });

    it('有效会员返回 plan 与到期时间，并带服务端时间', () => {
      const v = toClientView({ plan: 'year', expireAt: NOW + 5 * DAY }, NOW);
      expect(v.active).toBe(true);
      expect(v.plan).toBe('year');
      expect(v.expireAt).toBe(NOW + 5 * DAY);
      expect(v.serverTime).toBe(NOW);
    });

    it('空记录返回安全默认值', () => {
      const v = toClientView(null, NOW);
      expect(v).toEqual({ active: false, plan: null, expireAt: 0, serverTime: NOW });
    });
  });
});
