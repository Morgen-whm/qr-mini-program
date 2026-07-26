# 第三方开源声明 (Third-Party Notices)

本项目使用了以下开源组件。按其许可证要求保留版权与许可声明。
请在小程序「关于 / 开源声明」页面展示本文件内容。

---

## qrcode-generator

- 用途：底层二维码点阵编码（Reed-Solomon 纠错、掩码、版本选择等）
- 作者：Kazuhiko Arase
- 许可：MIT License
- 主页：https://github.com/kazuhikoarase/qrcode-generator

```
The MIT License (MIT)

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## jsQR

- 用途：识别用户上传的二维码图片（本地解码）
- 作者：Cosmo Wolfe
- 许可：**Apache License 2.0**
- 主页：https://github.com/cozmo/jsQR

Apache-2.0 允许闭源商用，但要求：保留版权与许可声明、保留 NOTICE（若有）、
并在修改文件时注明改动。本项目仅调用其 API，未修改其源码。

```
Copyright 2018 Cosmo Wolfe

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

---

## 设计参考：react-qrbtf

本项目的参数化风格思路参考了 react-qrbtf（MIT License，作者 CPunisher / latentcat），
但渲染层为面向小程序 Canvas 的自研实现，未直接复制其源码。

- 主页：https://github.com/CPunisher/react-qrbtf
- 许可：MIT License

> 注意：qrbtf 主站仓库 (latentcat/qrbtf) 为 GPL-3.0，本项目**未**使用其任何代码。

---

## 商标声明

"QR Code" 是 DENSO WAVE INCORPORATED 的注册商标。本项目仅按规范生成二维码，
不将 "QR Code" 用作产品品牌名。
