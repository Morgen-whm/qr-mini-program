/**
 * 轻量埋点。开发期打印，线上可对接微信「自定义分析」(wx.reportAnalytics) 或自建后端。
 */
import Taro from '@tarojs/taro';

export function track(event: string, params: Record<string, any> = {}): void {
  try {
    // 开发期可见
    // eslint-disable-next-line no-console
    console.log('[track]', event, params);
    // 微信自定义分析：需先在小程序后台配置事件，再打开下面一行
    // Taro.reportAnalytics?.(event, params);
  } catch {
    /* 埋点失败不影响主流程 */
  }
  void Taro; // 保留引用，便于后续切换到真实上报
}
