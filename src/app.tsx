import { PropsWithChildren } from 'react';
import Taro from '@tarojs/taro';
import { FEATURES, CLOUD_ENV } from './config/features';
import './app.scss';

// 真实支付依赖云开发，必须在调用云函数前初始化一次。
// 演示支付模式不需要云环境，跳过以免在未开通云开发的项目里报错。
if (!FEATURES.mockPay) {
  if (CLOUD_ENV) {
    Taro.cloud.init({ env: CLOUD_ENV, traceUser: true });
  } else {
    console.error(
      '[配置错误] 已关闭演示支付(mockPay=false)，但未设置 CLOUD_ENV，云函数调用将失败。' +
        '请在 src/config/features.ts 填入云开发环境 ID。',
    );
  }
}

export default function App({ children }: PropsWithChildren) {
  return children;
}
