/**
 * 会员业务规则（纯函数，无副作用、不依赖云环境）。
 *
 * 抽成独立文件的原因：
 *  1. 会员是否有效、续期怎么叠加，属于必须唯一且可测试的业务规则；
 *  2. 纯函数可以在本地用 vitest 覆盖，不必部署到云端才能验证。
 *
 * ⚠️ 这里的 now 一律由调用方传入「服务端时间」。
 *    绝不能用客户端时间判定会员，否则用户改系统时间就能一直是会员。
 */

/** 套餐定义。价格单位：分。必须与前端 src/config/features.ts 的 PLANS 保持一致。 */
const PLANS = {
  month: { price: 990, days: 30 },
  year: { price: 6800, days: 365 },
  forever: { price: 12800, days: 36500 },
};

/** 取套餐，不存在返回 null */
function getPlan(planId) {
  return Object.prototype.hasOwnProperty.call(PLANS, planId) ? PLANS[planId] : null;
}

/**
 * 会员当前是否有效。
 * @param {{plan?: string|null, expireAt?: number}|null|undefined} record 会员记录
 * @param {number} now 服务端当前时间(ms)
 */
function isActive(record, now) {
  if (!record || !record.plan) return false;
  const expireAt = Number(record.expireAt);
  if (!Number.isFinite(expireAt)) return false;
  return expireAt > now;
}

/**
 * 计算开通/续费后的新到期时间。
 * 规则：在「现有到期时间」与「当前时间」中取较大者作为基准叠加，
 * 这样未过期时续费是延长，已过期时续费是从现在重新开始。
 *
 * @param {{plan?: string|null, expireAt?: number}|null|undefined} record 现有记录
 * @param {number} days 增加天数
 * @param {number} now 服务端当前时间(ms)
 * @returns {number} 新的到期时间(ms)
 */
function computeExpireAt(record, days, now) {
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('invalid days');
  }
  const current = record && Number(record.expireAt);
  const base = isActive(record, now) && Number.isFinite(current) ? current : now;
  return base + days * 24 * 3600 * 1000;
}

/**
 * 构造返回给客户端的会员视图。
 * active 由服务端算好，客户端直接用，不再自己比时间。
 */
function toClientView(record, now) {
  const active = isActive(record, now);
  return {
    active,
    plan: active && record ? record.plan : null,
    expireAt: record && Number.isFinite(Number(record.expireAt)) ? Number(record.expireAt) : 0,
    serverTime: now,
  };
}

module.exports = { PLANS, getPlan, isActive, computeExpireAt, toClientView };
