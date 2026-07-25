/**
 * 商业化配置：套餐、水印、功能开关。集中在此便于运营调整。
 */

/** 免费版水印文字（会员导出时不加） */
export const WATERMARK_TEXT = 'qrbtf 小程序生成';

export interface Plan {
  id: string;
  name: string;
  /** 价格，单位：分 */
  price: number;
  /** 有效天数 */
  days: number;
  desc: string;
}

export const PLANS: Plan[] = [
  { id: 'month', name: '月度会员', price: 990, days: 30, desc: '解锁全部风格 · 去水印' },
  { id: 'year', name: '年度会员', price: 6800, days: 365, desc: '低至每月 5.7 元 · 全部权益' },
  { id: 'forever', name: '永久会员', price: 12800, days: 36500, desc: '一次购买 · 终身可用' },
];

export interface ExportSize {
  id: string;
  label: string;
  /** 导出图片边长(px) */
  px: number;
  /** 是否会员专享 */
  premium: boolean;
}

/** 导出分辨率档位。高清档作为会员权益。 */
export const EXPORT_SIZES: ExportSize[] = [
  { id: 'std', label: '标准 720', px: 720, premium: false },
  { id: 'hd', label: '高清 1440', px: 1440, premium: true },
  { id: 'uhd', label: '超清 2160', px: 2160, premium: true },
];

export const DEFAULT_EXPORT_SIZE_ID = 'std';

export const FEATURES = {
  /**
   * 演示支付：为 true 时跳过真实微信支付、直接本地开通会员，
   * 方便在没有商户号时于开发者工具里体验完整流程。
   * 上线前务必改为 false，走云函数 + 微信支付。
   */
  mockPay: true,

  /**
   * AI 风格。当前仅有云函数骨架（cloud/functions/aiStyle），
   * 未接入任何图像生成服务，也**尚无前端界面**，故保持关闭。
   * 接入自有模型并实现前端入口后再打开。
   */
  aiStyle: false,
};

/**
 * 微信云开发环境 ID。接入真实支付（mockPay=false）时必须填写，
 * 否则 Taro.cloud.callFunction 会因未初始化而失败。
 */
export const CLOUD_ENV = '';

/** 格式化「分」为「元」展示 */
export function formatPrice(fen: number): string {
  return (fen / 100).toFixed(2);
}
