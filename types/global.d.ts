/// <reference types="@tarojs/taro" />

declare const defineAppConfig: (config: any) => any;
declare const definePageConfig: (config: any) => any;

declare namespace NodeJS {
  interface ProcessEnv {
    TARO_ENV:
      | 'weapp'
      | 'swan'
      | 'alipay'
      | 'h5'
      | 'rn'
      | 'tt'
      | 'quickapp'
      | 'qq'
      | 'jd';
  }
}
