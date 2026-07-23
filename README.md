# qr-mini-program

参数化二维码美化引擎（面向小程序商用）。

- 完整技术方案见 [`docs/技术方案.md`](docs/技术方案.md)
- 第三方开源合规见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)

## 当前进度：M1 · 核心引擎

已实现「文本 → 点阵 → 参数化风格 → 渲染」的完整链路，框架无关、可测试。

```
src/
├── engine/                 # 纯逻辑核心（平台无关）
│   ├── encoder/            # 文本 → QRMatrix（底层复用 MIT qrcode-generator）
│   ├── model/              # DrawCommand 抽象绘制指令
│   ├── styles/             # normal / round / randRect 三种风格 + 定位点绘制
│   ├── utils/              # 确定性随机等工具
│   └── index.ts            # 对外入口 generate()
└── renderers/              # 渲染适配层
    ├── canvas2d.ts         # 小程序 Canvas 2D（主力）
    └── svg.ts              # SVG 字符串（导出 / H5 / 测试）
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

```bash
npm install
npm test          # 运行单元测试（vitest）
npm run typecheck # 类型检查
```

## 路线（详见技术方案）

- [x] **M1** 核心引擎：编码器 + 3 种风格 + Canvas/SVG 渲染 + 单测
- [ ] **M2** 可用小程序：Taro 页面、参数面板、导出保存、历史记录
- [ ] **M3** 商业化：会员、支付、开源声明页
- [ ] **M4** 增强：更多风格、AI 风格云代理、多端适配
