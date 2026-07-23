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

## 开发

### 引擎（可在本机直接验证）

```bash
npm install
npm test          # 运行单元测试（vitest）12 项
npm run typecheck # 引擎/渲染层类型检查（tsconfig.engine.json）
```

### 小程序（需微信开发者工具）

```bash
npm install
npm run dev:weapp     # 编译到 dist/，watch 模式
# 然后用「微信开发者工具」导入本项目根目录（会读取 dist/ 与 project.config.json）
# appid 暂用 touristappid（体验），正式发布替换为你的 AppID
```

> 说明：小程序端的实机验证需在微信开发者工具中进行；本仓库 CI/本机仅验证与平台无关的
> 引擎层（encoder / styles / renderers），Taro 页面层依赖微信运行时。

保存到相册需要用户授权 `scope.writePhotosAlbum`（代码已处理拒绝后引导到设置页）。

## 路线（详见技术方案）

- [x] **M1** 核心引擎：编码器 + 3 种风格 + Canvas/SVG 渲染 + 单测
- [x] **M2** 可用小程序：Taro 页面、参数面板、实时预览、导出保存、历史记录
- [x] **M3** 商业化：会员体系、微信支付（云函数）、水印/去水印、风格门控、开源声明页、埋点
- [ ] **M4** 增强：更多风格、AI 风格云代理、多端适配
