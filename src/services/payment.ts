/**
 * 支付：开通会员。
 *
 * 真实模式流程：
 *   云函数下单 → 拉起微信支付 → 微信回调 pay 函数 → pay 调 membership 开通
 *   → 客户端回服务端**重新校验**会员状态（不信任任何本地写入）
 *
 * 演示模式(mockPay)：跳过真实支付，本地模拟开通，仅用于无商户号时体验流程。
 */
import Taro from '@tarojs/taro';
import { PLANS, FEATURES } from '../config/features';
import { Membership, verifyMembership, mockGrant } from './membership';
import { track } from './analytics';

/** 支付成功后，服务端开通可能略滞后于回调，做有限次重试 */
const VERIFY_RETRIES = 3;
const VERIFY_INTERVAL = 1200;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function purchase(planId: string): Promise<Membership> {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw new Error('套餐不存在');

  track('purchase_start', { planId });

  if (FEATURES.mockPay) {
    const m = mockGrant(plan.days, plan.id);
    track('purchase_success_mock', { planId });
    return m;
  }

  // 1) 云函数统一下单（金额由服务端套餐表决定，不传客户端金额）
  const order = await Taro.cloud.callFunction({
    name: 'pay',
    data: { action: 'unifiedOrder', planId },
  });
  const orderResult = order.result as { ok?: boolean; payment?: any; error?: string } | undefined;
  if (!orderResult || !orderResult.ok || !orderResult.payment) {
    throw new Error('下单失败：' + (orderResult?.error || '未知错误'));
  }

  // 2) 拉起微信支付（用户取消会 reject，交由调用方处理）
  await Taro.requestPayment(orderResult.payment);

  // 3) 支付结果以服务端为准：回查会员状态。
  //    微信回调与我方开通存在毫秒级滞后，故做几次重试。
  for (let i = 0; i < VERIFY_RETRIES; i++) {
    const m = await verifyMembership();
    if (m.active) {
      track('purchase_success', { planId });
      return m;
    }
    if (i < VERIFY_RETRIES - 1) await delay(VERIFY_INTERVAL);
  }

  // 支付可能已成功但开通滞后，明确告知用户而不是谎报失败
  track('purchase_pending', { planId });
  throw new Error('支付已提交，会员开通稍有延迟，请稍后在「我的会员」下拉刷新确认');
}
