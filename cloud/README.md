# 云开发 / 会员与支付部署说明

会员状态与支付依赖「微信云开发」。没有商户号时，前端
`src/config/features.ts` 的 `FEATURES.mockPay = true` 会跳过真实支付、
本地模拟开通，方便在开发者工具里体验完整流程。**上线前务必置为 false。**

## 云函数职责划分

| 函数 | 职责 | 谁可以调用 |
|---|---|---|
| `membership` | **会员状态的唯一权威**。`get` 查询、`grant` 开通 | `get`：客户端<br>`grant`：**仅 pay 云函数** |
| `pay` | 只管下单与接收支付回调，不自行判定会员 | 客户端（下单）、微信（回调） |

会员业务规则（是否有效、续期如何叠加、套餐价格）集中在 `rules.js`。
因云函数是独立部署单元、无法跨目录 import，`pay/rules.js` 是
`membership/rules.js` 的副本：

```bash
npm run sync:cloud-rules   # 同步副本
npm test                   # 有测试断言两份必须一致，防止价格漂移
```

## 安全模型（关键，勿改）

1. **用户身份不可伪造**：`openid` 取自 `cloud.getWXContext()`，由微信运行时注入。
   服务端**不接受**任何客户端传来的 openid / userId。
2. **只用服务端时间判定会员**：否则用户改设备时间即可延长会员。
   `active` 由服务端算好下发，客户端不自己比较到期时间。
3. **`grant` 拒绝客户端直呼**：`membership` 会校验 `ctx.SOURCE === 'wx_cloudfunction'`，
   否则任何人都能 `callFunction` 把自己变成会员。
4. **金额只认服务端套餐表**：下单时用 `rules.js` 里的价格，不使用客户端传入金额。
5. **开通幂等**：会员记录保存已开通的 `outTradeNo`，微信重复投递回调不会重复延长。
6. **客户端失败关闭**：校验失败一律按非会员处理，但 UI 区分「非会员」与「校验失败」。

> 客户端缓存（`qr_member_cache`）只用于离线展示到期时间，
> 读取时状态一律降级为未校验，**篡改缓存无法解锁权益**（有测试覆盖）。

## 接入真实支付步骤

1. **开通云开发**：微信开发者工具 → 云开发 → 创建环境，记下环境 ID，
   填入 `src/config/features.ts` 的 `CLOUD_ENV`。
2. **申请微信支付**：注册商户号(mchid)，与本小程序 appid 绑定，开通「云支付」。
3. **建数据库集合**：
   - `members`：字段 `openid` / `plan` / `expireAt` / `orders[]`
     建议给 `openid` 建索引；权限设为「仅管理端可读写」（只允许云函数访问）
   - `orders`：字段 `outTradeNo` / `openid` / `planId` / `fee` / `status`
     同样设为「仅管理端可读写」
4. **部署云函数**：分别右键 `cloud/functions/membership`、`cloud/functions/pay`
   → 上传并部署（云端安装依赖）。
5. **配置环境变量**：为 `pay` 函数配置 `WX_MCHID`。
6. **关闭演示模式**：`FEATURES.mockPay = false`，重新编译。

### 数据库权限务必收紧

`members` / `orders` 两个集合必须设为**仅管理端（云函数）可读写**。
若设成「所有用户可读写」，用户可以直接改自己的会员记录，服务端校验就形同虚设。

## 调用链

```
客户端 mine 页
  └─ purchase(planId)
       ├─ callFunction pay { action:'unifiedOrder' }   下单(金额取服务端套餐表)
       ├─ Taro.requestPayment(payment)                 拉起微信支付
       │
       │   微信 ──回调──> pay 云函数
       │                    └─ callFunction membership { action:'grant' }
       │                         （校验 SOURCE，幂等开通）
       │
       └─ verifyMembership() 重试回查   callFunction membership { action:'get' }
                                          └─ 返回服务端算好的 active
```
