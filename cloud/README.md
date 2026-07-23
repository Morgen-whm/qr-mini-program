# 云开发 / 支付部署说明

M3 的会员支付依赖「微信云开发 + 微信支付」。没有商户号时，前端
`src/config/features.ts` 里的 `FEATURES.mockPay = true` 会跳过真实支付、
直接本地开通，方便在开发者工具里体验完整流程。**上线前务必置为 false。**

## 接入真实支付步骤

1. **开通云开发**：微信开发者工具 → 云开发 → 创建环境，记下环境 ID。
   - 在 `src/app.ts`/入口调用 `Taro.cloud.init({ env: '你的环境ID' })`（或在 `app.config` 相应位置）。
2. **申请微信支付**：注册微信支付商户号(mchid)，与本小程序 appid 绑定，
   开通「云支付」白名单（云开发内置 `cloud.cloudPay`，无需自管证书）。
3. **部署云函数**：右键 `cloud/functions/pay` → 上传并部署（云端安装依赖）。
4. **配置环境变量**：云开发控制台为 `pay` 函数配置 `WX_MCHID` 等。
5. **建数据库集合**：`orders`（订单）、`members`（会员）。
6. **配置支付回调**：云支付下单时已指定回调 `functionName: 'pay'`，
   微信会以 `action` 缺省的 `notify` 结构回调本函数（见 index.js）。
7. 将 `FEATURES.mockPay` 改为 `false`，重新编译。

## 前端调用链

`pages/mine` → `services/payment.purchase()` →
`Taro.cloud.callFunction({name:'pay', action:'unifiedOrder'})` →
`Taro.requestPayment()` → 支付成功后微信回调 `pay` 函数开通会员 →
前端 `action:'queryMembership'` 回查并缓存。
