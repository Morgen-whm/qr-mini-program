/**
 * 轻量埋点。
 *
 * 默认只在开发期打印。接入微信「自定义分析」时：
 * 先在小程序后台配置同名事件，再把 reportToWeixin 置为 true。
 */
import Taro from '@tarojs/taro';

/** 是否上报到微信自定义分析（需先在小程序后台配置事件） */
const reportToWeixin = false;

export function track(event: string, params: Record<string, any> = {}): void {
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.log('[track]', event, params);
  }

  if (!reportToWeixin) return;

  try {
    Taro.reportAnalytics(event, params);
  } catch {
    // 埋点失败不应影响主流程
  }
}
