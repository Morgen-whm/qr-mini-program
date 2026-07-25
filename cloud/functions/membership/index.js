/**
 * 会员云函数：会员状态的唯一权威来源。
 *
 * 安全设计（这几点是整套付费体系的根基）：
 *  1. 用户身份取自 cloud.getWXContext().OPENID —— 由微信运行时注入，
 *     客户端无法伪造，因此不接受任何客户端传来的 openid/userId。
 *  2. 判定会员一律用服务端时间(Date.now() on cloud)，绝不用客户端时间，
 *     否则用户改设备时间就能延长会员。
 *  3. active 由服务端算好后下发，客户端不再自己比较到期时间。
 *  4. grant（真正开通会员）只允许「云函数间调用」，拒绝客户端直呼，
 *     否则任何人都能调用它把自己变成会员。
 *
 * 动作：
 *  - get   ：查询当前用户会员状态（客户端可调）
 *  - grant ：为用户开通/续费（仅 pay 函数在支付成功后调用）
 */
const cloud = require('wx-server-sdk');
const { getPlan, computeExpireAt, toClientView } = require('./rules');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const COLLECTION = 'members';

exports.main = async (event) => {
  const ctx = cloud.getWXContext();
  const openid = ctx.OPENID;

  switch (event && event.action) {
    case 'get':
      return handleGet(openid);
    case 'grant':
      return handleGrant(ctx, event);
    default:
      return { ok: false, error: 'unknown_action' };
  }
};

/** 查询会员状态。未登录(拿不到 openid)时按非会员返回，不报错，便于游客浏览。 */
async function handleGet(openid) {
  const now = Date.now();
  if (!openid) {
    return { ok: true, membership: toClientView(null, now) };
  }
  const record = await findMember(openid);
  return { ok: true, membership: toClientView(record, now) };
}

/**
 * 开通/续费会员。
 * 仅接受云函数间调用（pay 支付成功后触发）；客户端直接调用会被拒绝。
 */
async function handleGrant(ctx, event) {
  // SOURCE 为 'wx_client' 表示来自客户端 —— 必须拒绝，
  // 否则用户可以自己 callFunction 白拿会员。
  if (ctx.SOURCE !== 'wx_cloudfunction') {
    console.warn('[membership] 拒绝非云函数来源的 grant 调用, SOURCE=', ctx.SOURCE);
    return { ok: false, error: 'forbidden' };
  }

  const { openid, planId, outTradeNo } = event;
  if (!openid || !outTradeNo) {
    return { ok: false, error: 'missing_params' };
  }
  const plan = getPlan(planId);
  if (!plan) {
    return { ok: false, error: 'invalid_plan' };
  }

  const now = Date.now();
  const record = await findMember(openid);

  // 幂等：同一笔订单只能开通一次（微信支付回调可能重复投递）
  if (record && Array.isArray(record.orders) && record.orders.includes(outTradeNo)) {
    return { ok: true, idempotent: true, membership: toClientView(record, now) };
  }

  const expireAt = computeExpireAt(record, plan.days, now);
  const orders = ((record && record.orders) || []).concat(outTradeNo).slice(-100);

  if (record && record._id) {
    await db.collection(COLLECTION).doc(record._id).update({
      data: { plan: planId, expireAt, orders, updatedAt: now },
    });
  } else {
    await db.collection(COLLECTION).add({
      data: { openid, plan: planId, expireAt, orders, createdAt: now, updatedAt: now },
    });
  }

  return {
    ok: true,
    membership: toClientView({ plan: planId, expireAt }, now),
  };
}

async function findMember(openid) {
  const res = await db.collection(COLLECTION).where({ openid }).limit(1).get();
  return res.data[0] || null;
}
