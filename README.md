# qr-mini-program

参数化二维码美化引擎（面向小程序商用）。

- 完整技术方案见 [`docs/技术方案.md`](docs/技术方案.md)
- 第三方开源合规见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)

## 进度

- **M1 · 核心引擎**（已完成）：文本 → 点阵 → 参数化风格 → 渲染，框架无关、可测试。
- **M2 · Taro 小程序**（已完成）：生成页 / 结果页 / 历史页，实时预览、导出保存。
- **M3 · 商业化**（已完成）：会员体系、微信支付（云函数）、免费版水印/会员去水印、
  高级风格门控、开源声明页、埋点。

```
src/
├── engine/                 # 纯逻辑核心（平台无关）
│   ├── encoder/            # 文本 → QRMatrix（底层复用 MIT qrcode-generator）
│   ├── model/              # DrawCommand 抽象绘制指令
│   ├── styles/             # normal / round / randRect + 定位点绘制
│   ├── params/             # 风格参数 schema（驱动 UI 参数面板）
│   ├── utils/              # 确定性随机等工具
│   └── index.ts            # 对外入口 generate()
├── renderers/              # 渲染适配层：canvas2d（小程序）/ svg（导出·H5·测试）
├── config/                 # features（套餐/开关）/ notices（开源声明文本）
├── store/                  # qrStore（二维码配置）/ userStore（会员）
├── services/               # export / history / membership / payment / analytics
├── components/             # QRPreview / StylePicker / ParamPanel / ColorPicker
└── pages/                  # index / result / history / mine（会员）/ notices（声明）
cloud/functions/pay/        # 微信支付云函数（详见 cloud/README.md）
```

## 快速使用

```ts
import { generate } from './src/engine';
import { renderCanvas2D } from './src/renderers/canvas2d';
import { renderSVG } from './src/renderers/svg';

// 1) 生成与平台无关的绘制场景
const scene = generate('https://example.com', {
  styleId: 'round',        // normal | round | randRect
  level: 'M',              // 带 Logo 建议 'H'
  foreground: '#1a73e8',
  background: '#ffffff',
  margin: 2,
  params: { dotScale: 0.9 },
});

// 2a) 导出 SVG（H5 / 矢量）
const svg = renderSVG(scene, 480);

// 2b) 画到小程序 Canvas 2D（type="2d"）
// 详见 src/renderers/canvas2d.ts 顶部注释的完整示例
renderCanvas2D(scene, ctx, cssSize * dpr);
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
npm test              # 单元测试（vitest）18 项
npm run build:weapp   # 编译小程序到 dist/
npm run dev:weapp     # watch 模式
```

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

## 已知限制（商用前需处理）

- **会员校验目前在客户端**：`services/membership` 读本地 Storage，用户可篡改。
  正式商用必须以服务端（云函数）校验为准，客户端只做展示与快速判定。
- **演示支付默认开启**：`src/config/features.ts` 的 `FEATURES.mockPay = true` 会跳过真实
  支付直接开通。上线前置为 `false`，并填 `CLOUD_ENV`、部署 `cloud/functions/pay`。
- **历史页每条记录一个 Canvas**：条数多时（上限 50）在低端机上可能有性能压力，
  后续可改为懒渲染或缓存缩略图。
- **透明背景**：定位点内环靠背景色覆盖实现，背景透明时会自动回退为白色（否则扫不出）。

## 路线（详见技术方案）

- [x] **M1** 核心引擎：编码器 + 3 种风格 + Canvas/SVG 渲染 + 单测
- [x] **M2** 可用小程序：Taro 页面、参数面板、实时预览、导出保存、历史记录
- [x] **M3** 商业化：会员体系、微信支付（云函数）、水印/去水印、风格门控、开源声明页、埋点
- [ ] **M4** 增强：更多风格、AI 风格云代理、多端适配
