/**
 * 支付云函数：只负责「下单」与「接收支付结果」，不自行判定会员。
 * 支付成功后调用 membership 云函数开通，保证会员规则只有一处实现。
 *
 * 动作：
 *  - unifiedOrder：按套餐下单，返回 wx.requestPayment 所需参数
 *  - （微信回调）：支付结果通知，校验成功后开通会员
 *
 * ⚠️ 部署前置条件见 cloud/README.md：
 *  1. 微信支付商户号(mchid)并与本小程序 appid 绑定
 *  2. 云开发环境变量 WX_MCHID
 *  3. 数据库集合 orders / members
 */
const cloud = require('wx-server-sdk');
const { getPlan } = require('./rules');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const ctx = cloud.getWXContext();

  // 微信支付回调不带我们自定义的 action，用 resultCode/outTradeNo 识别
  if (!event.action && (event.resultCode || event.returnCode)) {
    return handleNotify(event);
  }

  switch (event.action) {
    case 'unifiedOrder':
      return unifiedOrder(ctx.OPENID, event.planId);
    default:
      return { ok: false, error: 'unknown_action' };
  }
};

async function unifiedOrder(openid, planId) {
  if (!openid) return { ok: false, error: 'no_openid' };

  // 价格只认服务端的套餐表，绝不使用客户端传来的金额
  const plan = getPlan(planId);
  if (!plan) return { ok: false, error: 'invalid_plan' };

  const outTradeNo = `qr_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  await db.collection('orders').add({
    data: {
      outTradeNo,
      openid,
      planId,
      fee: plan.price,
      status: 'pending',
      createdAt: Date.now(),
    },
  });

  const res = await cloud.cloudPay.unifiedOrder({
    body: `二维码美化-${planId}`,
    outTradeNo,
    spbillCreateIp: '127.0.0.1',
    subMchId: process.env.WX_MCHID,
    totalFee: plan.price,
    envId: cloud.DYNAMIC_CURRENT_ENV,
    functionName: 'pay', // 支付结果回调本函数
    tradeType: 'JSAPI',
    openid,
  });

  return { ok: true, orderId: outTradeNo, payment: res.payment };
}

/**
 * 支付结果回调。
 * 必须返回 { errcode: 0 } 微信才认为处理成功，否则会重复投递。
 */
async function handleNotify(event) {
  const { outTradeNo, resultCode } = event;
  if (resultCode !== 'SUCCESS') {
    return { errcode: 0, errmsg: 'ignored' };
  }

  const found = await db.collection('orders').where({ outTradeNo }).limit(1).get();
  const order = found.data[0];
  if (!order) {
    console.error('[pay] 回调的订单不存在:', outTradeNo);
    return { errcode: 0, errmsg: 'order not found' };
  }
  if (order.status === 'paid') {
    // 重复回调，幂等返回
    return { errcode: 0, errmsg: 'already paid' };
  }

  // 交给 membership 开通（会员规则的唯一实现处）。
  // 这是云函数间调用，membership 会校验 SOURCE 以拒绝客户端直呼 grant。
  const granted = await cloud.callFunction({
    name: 'membership',
    data: {
      action: 'grant',
      openid: order.openid,
      planId: order.planId,
      outTradeNo,
    },
  });

  if (!granted.result || !granted.result.ok) {
    console.error('[pay] 开通会员失败:', outTradeNo, granted.result);
    // 不标记为 paid，让微信重试回调
    return { errcode: -1, errmsg: 'grant failed' };
  }

  await db.collection('orders').doc(order._id).update({
    data: { status: 'paid', paidAt: Date.now() },
  });

  return { errcode: 0, errmsg: 'OK' };
}
