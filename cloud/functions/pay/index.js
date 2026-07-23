/**
 * 支付云函数（微信云开发）。
 *
 * 动作：
 *  - unifiedOrder：按套餐下单，返回 wx.requestPayment 所需参数
 *  - notify      ：微信支付结果回调（校验后给用户开通会员）
 *  - queryMembership：回查当前用户会员状态
 *
 * ⚠️ 需要先具备：
 *  1. 微信支付「商户号 mchid」并与本小程序 appid 绑定
 *  2. 在云开发环境变量里配置：WX_MCHID、WX_PAY_KEY(APIv3密钥) 等
 *  3. 使用云开发「云支付」能力（cloud.cloudPay.unifiedOrder）或自建下单
 *
 * 下面用云开发内置 cloudPay 作为示例（最省事，无需自管证书）。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 与前端 config/features.ts 的 PLANS 保持一致（价格单位：分）
const PLANS = {
  month: { price: 990, days: 30 },
  year: { price: 6800, days: 365 },
  forever: { price: 12800, days: 36500 },
};

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  switch (event.action) {
    case 'unifiedOrder':
      return unifiedOrder(OPENID, event.planId);
    case 'notify':
      return handleNotify(event);
    case 'queryMembership':
      return { membership: await getMembership(OPENID) };
    default:
      return { error: 'unknown action' };
  }
};

async function unifiedOrder(openid, planId) {
  const plan = PLANS[planId];
  if (!plan) return { error: 'invalid plan' };

  const outTradeNo = `qr_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

  // 记录订单（待支付）
  await db.collection('orders').add({
    data: { outTradeNo, openid, planId, fee: plan.price, status: 'pending', createdAt: Date.now() },
  });

  // 云开发云支付统一下单（回调走本函数的 notify 分支）
  const res = await cloud.cloudPay.unifiedOrder({
    body: `二维码美化-${planId}`,
    outTradeNo,
    spbillCreateIp: '127.0.0.1',
    subMchId: process.env.WX_MCHID, // TODO: 配置商户号
    totalFee: plan.price,
    envId: cloud.DYNAMIC_CURRENT_ENV,
    functionName: 'pay', // 回调调用本函数
    tradeType: 'JSAPI',
    openid,
  });

  // res.payment 即前端 requestPayment 所需参数
  return { orderId: outTradeNo, payment: res.payment };
}

/** 支付结果回调：校验成功后为用户开通/续费会员 */
async function handleNotify(event) {
  const { outTradeNo, resultCode } = event;
  if (resultCode !== 'SUCCESS') return { errcode: 0 };

  const order = (await db.collection('orders').where({ outTradeNo }).get()).data[0];
  if (!order || order.status === 'paid') return { errcode: 0 };

  const plan = PLANS[order.planId];
  await grantMembership(order.openid, order.planId, plan.days);
  await db.collection('orders').doc(order._id).update({ data: { status: 'paid', paidAt: Date.now() } });

  // 必须返回该结构，微信才认为回调处理成功
  return { errcode: 0, errmsg: 'OK' };
}

async function getMembership(openid) {
  const r = await db.collection('members').where({ openid }).get();
  return r.data[0] || { openid, plan: null, expireAt: 0 };
}

async function grantMembership(openid, planId, days) {
  const cur = await getMembership(openid);
  const base = Math.max(Date.now(), cur.expireAt > Date.now() ? cur.expireAt : 0);
  const expireAt = base + days * 24 * 3600 * 1000;
  if (cur._id) {
    await db.collection('members').doc(cur._id).update({ data: { plan: planId, expireAt } });
  } else {
    await db.collection('members').add({ data: { openid, plan: planId, expireAt } });
  }
  return { openid, plan: planId, expireAt };
}
