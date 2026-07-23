/**
 * 支付：开通会员。
 * - mockPay=true：跳过真实支付，本地开通（无商户号时体验用）。
 * - mockPay=false：云函数下单 → 拉起微信支付 → 以服务端回查为准。
 */
import Taro from '@tarojs/taro';
import { PLANS, FEATURES } from '../config/features';
import { grant, saveMembership, Membership } from './membership';
import { track } from './analytics';

export async function purchase(planId: string): Promise<Membership> {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw new Error('套餐不存在');

  track('purchase_start', { planId });

  if (FEATURES.mockPay) {
    // —— 演示模式：直接本地开通 ——
    const m = grant(plan.days, plan.id);
    track('purchase_success_mock', { planId });
    return m;
  }

  // —— 真实模式：需已开通云开发 + 微信支付商户号，并部署 cloud/functions/pay ——
  // 1) 云函数统一下单，返回 wx.requestPayment 所需参数
  const order = await Taro.cloud.callFunction({
    name: 'pay',
    data: { action: 'unifiedOrder', planId },
  });
  const payment = (order.result as any)?.payment;
  if (!payment) throw new Error('下单失败');

  // 2) 拉起微信支付
  await Taro.requestPayment(payment);

  // 3) 支付结果以服务端回调为准，这里回查最新会员状态
  const res = await Taro.cloud.callFunction({
    name: 'pay',
    data: { action: 'queryMembership' },
  });
  const membership = (res.result as any)?.membership as Membership;
  if (!membership) throw new Error('会员状态查询失败');
  saveMembership(membership);
  track('purchase_success', { planId });
  return membership;
}
