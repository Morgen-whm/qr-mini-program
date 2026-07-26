# qr-mini-program

参数化二维码美化引擎（面向小程序商用）。

- 完整技术方案见 [`docs/技术方案.md`](docs/技术方案.md)
- 第三方开源合规见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)

## 进度

- **M1 · 核心引擎**（已完成）：文本 → 点阵 → 参数化风格 → 渲染，框架无关、可测试。
- **M2 · Taro 小程序**（已完成）：生成页 / 结果页 / 历史页，实时预览、导出保存。
- **M3 · 商业化**（已完成）：会员体系（服务端校验）、微信支付（云函数）、
  免费版水印/会员去水印、高级风格门控、开源声明页、埋点。
- **M4 · 增强**（已完成）：新增线条/电路风格（共 5 种）、中心 Logo、
  会员高清导出（720/1440/2160）、多端编译（微信/支付宝/抖音）、AI 风格云函数骨架。

```
src/
├── engine/                 # 纯逻辑核心（平台无关）
│   ├── encoder/            # 文本 → QRMatrix（底层复用 MIT qrcode-generator）
│   ├── model/              # DrawCommand 抽象绘制指令
│   ├── styles/             # normal / round / line / randRect / dsj + 定位点绘制
│   ├── logo.ts             # 中心 Logo 几何、挖空判定与可扫描性约束
│   ├── params/             # 风格参数 schema（驱动 UI 参数面板）
│   ├── utils/              # 确定性随机等工具
│   └── index.ts            # 对外入口 generate()
├── renderers/              # 渲染适配层：canvas2d（小程序）/ svg（导出·H5·测试）
├── config/                 # features（套餐/开关）/ notices（开源声明文本）
├── store/                  # qrStore（二维码配置）/ userStore（会员）
├── services/               # export / history / membership / payment / analytics
├── components/             # QRPreview / StylePicker / ParamPanel / ColorPicker / LogoUploader
└── pages/                  # index / result / history / mine（会员）/ notices（声明）
cloud/functions/
├── membership/             # 会员状态权威（rules.js 为业务规则唯一实现）
├── pay/                    # 下单 + 支付回调（开通委托给 membership）
└── aiStyle/                # AI 风格代理骨架（未接模型，默认关闭）
tests/
├── engine/                 # 编码器/风格/Logo
├── renderers/              # Canvas 渲染器（假 ctx 验证缩放·水印·Logo 异步）
├── cloud/                  # 会员规则 + 两份 rules.js 一致性
└── client/                 # 权益判定（含篡改缓存无法解锁的用例）
```

## 快速使用

```ts
import { generate } from './src/engine';
import { renderCanvas2D } from './src/renderers/canvas2d';
import { renderSVG } from './src/renderers/svg';

// 1) 生成与平台无关的绘制场景
const scene = generate('https://example.com', {
  styleId: 'round',        // normal | round | line | randRect | dsj
  level: 'M',              // 有 logo 时会被强制提升为 H
  foreground: '#1a73e8',
  background: '#ffffff',
  margin: 2,
  params: { dotScale: 0.9 },
  logo: { src: '/tmp/logo.png', scale: 0.22 },  // 可选，比例上限 0.3
});

// 2a) 导出 SVG（矢量 / 测试）
const svg = renderSVG(scene, 480, { watermark: '免费版水印' });

// 2b) 画到小程序 Canvas 2D（type="2d"）
// 含 Logo 时需异步加载图片，务必 await；canvas 节点用于 createImage
await renderCanvas2D(scene, { ctx, canvas }, cssSize * dpr);
```

## 开发与验证

```bash
npm install
npm run verify        # 一条命令跑全量：引擎类型 + 应用类型 + 单测 + 小程序编译
```

分开跑：

```bash
npm run typecheck     # 引擎/渲染层类型检查（tsconfig.engine.json）
npm run typecheck:app # Taro 应用层类型检查（页面/组件/服务）
npm test              # 单元测试（vitest）68 项
npm run build:weapp   # 编译微信小程序到 dist/
npm run dev:weapp     # watch 模式
npm run build:alipay  # 支付宝小程序
npm run build:tt      # 抖音小程序
```

### 多端支持的真实边界

微信 / 支付宝 / 抖音三端均已验证**可编译通过**。但能编译不等于功能等价：

| 能力 | 微信 | 支付宝 / 抖音 |
|---|---|---|
| 引擎 + Canvas 渲染 + 导出保存 | ✅ | ✅ 预期可用（API 同名） |
| 会员校验 / 支付 | ✅ 云开发 + 微信支付 | ❌ 需换平台方案 |

`Taro.cloud`（云开发）与 `requestPayment` 是微信专有，支付宝/抖音需各自的
云服务与支付接口。**多端目前只适合发布免费功能**，付费能力要按平台补适配层。

### 在微信开发者工具里跑

```bash
npm run dev:weapp
# 用「微信开发者工具」导入本项目根目录（读取 dist/ 与 project.config.json）
# appid 暂用 touristappid（体验），正式发布替换为你的 AppID
```

> `npm run verify` 覆盖到「能否编译、类型是否正确、引擎逻辑是否正确」。
> 真机交互（授权保存相册、支付弹窗）仍需在微信开发者工具/真机验证。

保存到相册需要用户授权 `scope.writePhotosAlbum`（代码已处理拒绝后引导到设置页）。

## 工程注意事项

- **webpack 版本被锁定**（`package.json` 的 `overrides`）：webpack ≥5.99 在
  `ProgressPlugin.apply()` 里二次校验 options，而 Taro 继承的 webpackbar 会把自己的
  选项写回 `this.options`，导致编译直接崩溃。锁定 `5.91.0` 规避，升级 Taro 时可重新评估。
- **根 package.json 不能加 `"type": "module"`**：Taro 工具链（`babel.config.js` 等）按
  CommonJS 加载，加了会导致构建失败。

## 导入已有二维码

用户可以上传自己的二维码图片，识别出内容后再用艺术风格重新生成：

- **导入二维码图片**：相册选图 → jsQR 本地识别（离线，无需摄像头授权）
- **扫码**：微信原生扫码，对拍歪/模糊/带背景的照片更鲁棒；相册识别失败时会引导改用它

> 设计取舍：识别出内容后是**重新生成**，而不是去美化用户那张图的像素。
> 直接改像素无法保证纠错结构完整，很容易做出扫不出的码；重新生成则能让
> 全部风格、Logo、纠错等级正常工作，可扫描性可控。

## 可扫描性是被自动化验证的

`tests/scannability/` 把绘制指令用软件光栅化成真实像素，再用 jsQR 解码，
断言能还原出原文。覆盖 5 种风格、极端参数、各纠错等级、中文、
以及 Logo 按纯黑最不利情况遮挡。**「美化过度导致扫不出」会在 CI 阶段暴露。**

这套测试上线当天就抓到一个严重缺陷：对齐图案（alignment pattern）被当成
普通数据点做了风格化，导致所有小点风格（电路/随机块/小圆点）**完全无法识别**。
解码器依赖对齐图案做透视校正，现已与定位点一样按规范实心绘制。

## 会员与支付的安全模型

会员状态以**服务端（云函数）为唯一权威**，客户端缓存只用于离线展示，
篡改缓存无法解锁权益（有测试覆盖）。要点：

- `openid` 取自微信运行时注入的 `cloud.getWXContext()`，不接受客户端传入的身份
- 是否会员由服务端用**服务端时间**算好后下发，客户端不自己比较到期时间
  （否则改设备时间即可延长会员）
- 开通会员的 `grant` 只允许云函数间调用，拒绝客户端直呼
- 下单金额只认服务端套餐表；开通按订单号幂等
- 客户端**失败关闭**：校验失败按非会员处理，但 UI 区分「非会员」与「校验失败」，
  不会把付费用户当白嫖用户

详见 [`cloud/README.md`](cloud/README.md)（含部署步骤与数据库权限要求）。

## 已知限制（商用前需处理）

- **演示支付默认开启**：`src/config/features.ts` 的 `FEATURES.mockPay = true` 会跳过真实
  支付、本地模拟开通。上线前置为 `false`，填 `CLOUD_ENV`，
  并部署 `membership` / `pay` 两个云函数。
- **数据库权限必须收紧**：`members` / `orders` 集合要设为「仅管理端可读写」，
  否则用户能直接改自己的会员记录，服务端校验形同虚设。
- **权益在客户端渲染**：去水印/高级风格最终由客户端绘制。服务端校验封堵了
  「改本地存储白拿会员」这类现实攻击，但无法防止有人重打包客户端——
  对小程序而言代码由微信分发签名，这一风险很低，不必过度设计。
- **历史页每条记录一个 Canvas**：条数多时（上限 50）在低端机上可能有性能压力，
  后续可改为懒渲染或缓存缩略图。
- **透明背景**：定位点内环靠背景色覆盖实现，背景透明时会自动回退为白色（否则扫不出）。

## 路线（详见技术方案）

- [x] **M1** 核心引擎：编码器 + 3 种风格 + Canvas/SVG 渲染 + 单测
- [x] **M2** 可用小程序：Taro 页面、参数面板、实时预览、导出保存、历史记录
- [x] **M3** 商业化：会员体系（服务端校验）、微信支付、水印/去水印、风格门控、开源声明页、埋点
- [x] **M4** 增强：线条/电路风格、中心 Logo、会员高清导出、多端编译、AI 云函数骨架

### AI 风格的真实状态

qrbtf 的 AI 部分**不开源**，模型无法获取，因此本项目只提供
`cloud/functions/aiStyle` 这个**服务端代理骨架**（作用是把第三方密钥留在服务端）。
未接入模型时它会明确返回 `not_configured`，不会假装成功；
前端也**尚无 AI 界面**，`FEATURES.aiStyle` 保持关闭。
要做 AI 风格需自建 ControlNet 类服务或接第三方 API，并对生成结果做扫码回验。
