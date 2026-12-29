# PDF 隐私处理工具（pdf-privacy-tool）

[![CI](https://github.com/BilikoX/pdf-privacy-tool/actions/workflows/ci.yml/badge.svg)](https://github.com/BilikoX/pdf-privacy-tool/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/BilikoX/pdf-privacy-tool/actions/workflows/deploy.yml/badge.svg)](https://github.com/BilikoX/pdf-privacy-tool/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/BilikoX/pdf-privacy-tool)](https://github.com/BilikoX/pdf-privacy-tool/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

> 拖入 PDF，一键生成清空元数据、去除文字层的干净副本。**所有运算都在本机浏览器内完成，文件不上传、不联网。**

- 🌐 在线使用：<https://bilikox.github.io/pdf-privacy-tool/>
- 📦 离线单文件版：到 [Releases](https://github.com/BilikoX/pdf-privacy-tool/releases/latest) 下载 `pdf-privacy-tool-vX.Y.Z.html`（附 SHA256 校验文件），断网双击即可使用；也可从本地 `npm run build` 生成的 `dist/index.html` 获取。

## 功能特性

- **清空 PDF 所有元数据**：清除 `/Info`、XMP、页面与对象级元数据、结构树，并去除 `/ID` 文件指纹。
- **作为图像打印重新保存**：用 pdf.js 逐页栅格化为位图后，由内置的极简 PDF 生成器重新封装，输出不含文字层、矢量、链接、注释、表单与书签。
- **两种模式可独立或组合使用**：默认同时启用，输出「纯图像 + 零元数据」PDF；也可以只清元数据，保留可搜索的文字层。
- **零上传、完全离线**：pdf.js、pdf.js Worker、13 个中文 CMap、JBIG2 / JPEG 2000 WASM 解码器与 pdf-lib 全部内联，运行时无任何外部请求。
- **单文件产物**：`npm run build` 只产出一个 `dist/index.html`（约 2.7 MB），可直接双击、邮件发送或放到任意静态托管。
- **批量处理**：支持多选与拖放，逐文件自动下载结果，并在页面内输出自检日志。
- **可选自定义标题 / 作者**：默认留空即完全零元数据；填写后仅写入 Title / Author（支持中文），不写入 Producer、日期、`/ID` 或 XMP。

## 使用方法

### 在线版 / 离线单文件

1. 打开在线页面，或双击本地 `dist/index.html`。
2. 按需勾选处理功能（默认两项同时生效），设置 DPI、图像格式与 JPEG 质量。
3. 点击或拖放 PDF 到虚线区域，点击「开始处理」，浏览器会自动下载处理后的文件：
   - 图像模式输出 `原名_image.pdf`
   - 仅清元数据输出 `原名_nometa.pdf`

### 从源码构建

环境要求：Node.js ≥ 22.13（见 `.nvmrc`）。

```bash
npm install
npm run dev      # 启动开发服务器
npm run build    # 产出单文件 dist/index.html
npm test         # 运行单元测试（Vitest）
npm run lint     # ESLint 检查
```

## 两种处理模式

| | 模式 A：作为图像打印 | 模式 B：仅清空元数据 |
| --- | --- | --- |
| 输出内容 | 每页一张位图（JPEG / PNG） | 原始页面内容（文字、矢量保留） |
| 文字可搜索 | ❌ | ✅ |
| 元数据 | 全新生成的最小 PDF，不继承任何原文档对象 | 清空 `/Info`、页面级元数据、`/ID`，重建新文档 |
| 注释 / 链接 / 表单 / 书签 / 附件 | 不进入输出 | 可一键移除（默认开启） |
| 特别适合 | 需要彻底脱敏、对外分发 | 需要保留可检索文字的内部流转 |

### 隐私实现细节

- **模式 A** 的 PDF 由 `src/core/image-pdf.js` 从零拼装，只包含 `Catalog / Pages / Page / Image XObject / Contents` 五类对象；trailer 默认只有 `/Size` 与 `/Root`，不写 `/Info`、`/ID` 与 XMP。
- **模式 B** 会先把源页面的 `Annots / AA / Metadata / PieceInfo / LastModified` 等键**在复制之前**删除，再逐页复制到新文档。这样注释对象、XMP 元数据流不会被 `copyPages` 一并复制后残留为孤立对象（孤立对象虽不可见，但仍留在文件字节里，属于真实泄漏）。新文档只含页面树，天然不继承原 Catalog 的书签、表单与附件；这一点有专门的单元测试守护。
- 两类输出都会做字节级自检，日志中会给出图像页数量以及是否仍检测到字体 / 注释 / 元数据对象。

## 工程结构

```text
.
├── index.html                       页面模板（无内联脚本，构建时注入）
├── src/
│   ├── main.js                      入口：初始化 pdf.js Worker、挂载界面
│   ├── app.js                       界面交互：选项联动、文件列表、批量处理、下载
│   ├── styles.css                   页面样式
│   └── core/
│       ├── binary-data-factory.js   pdf.js 二进制资源工厂（内联 CMap / WASM）
│       ├── bytes.js                 字节拼接、base64 解码、UTF-8 编码
│       ├── format.js                文件体积与文件名处理
│       ├── image-codec.js           Canvas → JPEG / FlateDecode(RGB) 编码
│       ├── image-pdf.js             极简图像 PDF 生成器（纯函数）
│       ├── inspect.js               输出 PDF 自检
│       ├── metadata-strip.js        模式 B：基于 pdf-lib 清空元数据
│       ├── pdf-strings.js           UTF-16BE 十六进制 PDF 字符串
│       ├── pdfjs.js                 pdf.js 引入与内联 Worker 初始化
│       ├── render.js                模式 A：逐页栅格化并重新封装
│       └── worker-source.js         ESM Worker → 经典 Worker 的等价转换
├── scripts/
│   ├── vite-plugin-inline-pdfjs-assets.js  构建期内联 .bcmap 与 .wasm 资源
│   └── inline-single-file.mjs              构建后把 JS / CSS 内联回单个 HTML
├── tests/                           Vitest 单元测试（30 个用例）
├── .github/workflows/
│   ├── ci.yml                       Lint + 测试 + 构建 + 上传单文件产物
│   └── deploy.yml                   部署到 GitHub Pages
├── vite.config.js
├── vitest.config.js
├── eslint.config.js
└── package.json
```

## 构建原理

本项目使用 Vite 8，并通过三个小机制保证「单文件离线」：

1. **Worker 内联**：`import workerSource from 'pdfjs-dist/build/pdf.worker.min.mjs?raw'` 把 Worker 源码作为字符串打进主包；运行时转成经典 Worker（见 `src/core/worker-source.js`）并用 `workerPort` 交给 pdf.js。
   - pdf.js 6 的 Worker 是 ES Module，但 Chromium 在 `file://`（不透明源）下会拒绝加载模块 Worker；`import.meta.url` 与末尾的 `export` 只在 WASM 胶水与模块导出中使用，等价改写后即可用经典 Worker 运行。
   - 不使用 `workerSrc` 的原因是 pdf.js 在 `file://` 下会把 Blob URL 误判为跨源再包一层动态 `import()`，同样会被浏览器拒绝；直接传入 `workerPort` 可同时兼容 `file://` 与 https 部署。
2. **资源内联**：自定义 Vite 插件在构建期读取 `pdfjs-dist/cmaps/*.bcmap` 与 `pdfjs-dist/wasm/*.wasm`，转为 base64 后通过虚拟模块 `virtual:inline-pdfjs-assets` 提供给 `InlineBinaryDataFactory`。
   - 默认内联 13 个简体中文相关 CMap，以及 JBIG2、JPEG 2000 两个图像解码 WASM；如需繁体 / 日文 / 韩文，可在 `scripts/vite-plugin-inline-pdfjs-assets.js` 的 `DEFAULT_CMAPS` 中追加。
3. **产物合并**：`vite build` 之后由 `scripts/inline-single-file.mjs` 把独立 JS / CSS 内联回 `dist/index.html`（并转义脚本中的 `</script`），删除 `assets/`，最终只留一个 HTML 文件。

依赖版本固定为 `pdfjs-dist@6.5.438` 与 `pdf-lib@1.17.1`（`npm audit` 无已知漏洞）。

## 测试

单元测试覆盖以下纯逻辑与文档级行为：

- `pdfTextString`：ASCII、中文、emoji 代理对的 UTF-16BE 编码。
- `buildImagePdf`：对象结构、xref 偏移、多页页码、`/Info` 与 `/ID` 的有无、自定义标题 / 作者，以及生成结果能被 pdf-lib 独立解析。
- `stripMetadataOnly`：`/Info` 字段、页面级元数据、注释、XMP 流、书签 / 表单外壳的清除，以及「移除附加内容」开关与自定义标题 / 作者。
- `rgbaToRgb` / `deflateZlib`：透明像素合成与 zlib 往返解压。
- `inspectPdfOutput`：纯图像 PDF 与含敏感对象 PDF 的判定。
- `InlineBinaryDataFactory`：CMap 名称解析、WASM 魔数与未内联资源的报错。
- `toClassicWorkerSource`：经典 Worker 转换规则，并针对当前安装的 `pdf.worker.min.mjs` 做真实源码校验。

```bash
npm test
```

## 部署到 GitHub Pages

仓库已包含 `.github/workflows/deploy.yml`，推送到 `main` 后会自动执行 Lint → 测试 → 构建 → 部署。

首次使用需由仓库管理员完成一次设置（`GITHUB_TOKEN` 无权自动创建 Pages 站点）：

1. 打开仓库 **Settings → Pages**；
2. 将 **Build and deployment → Source** 设为 **GitHub Actions**；
3. 重新运行（或重新推送触发）`Deploy to GitHub Pages` 工作流，站点即发布在 `https://<用户名>.github.io/pdf-privacy-tool/`。

## 发版

发布流程由 `.github/workflows/release.yml` 自动完成：推送 `v*` 标签后依次执行 Lint → 测试 → 构建，校验标签与 `package.json` 版本一致，然后创建 GitHub Release 并上传两个附件：

- `pdf-privacy-tool-vX.Y.Z.html`：单文件离线版产物；
- `SHA256SUMS.txt`：上述文件的 SHA-256 校验和。

发布新版本：

```bash
npm version patch --no-git-tag-version   # 或 minor / major，同步修改 package.json 版本号
git commit -am "chore: 发布 vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
```

Release Notes 默认由 GitHub 自动生成；如需手写，在 `.github/release-notes/vX.Y.Z.md` 添加同名文件即可（见 `v1.0.0.md` 示例）。

## 已知限制

- 建议单次处理总页数不超过 200 页；单页渲染边长上限为 12000 像素，超过时自动降低该页倍率并在日志中提示。
- PNG 无损输出依赖浏览器 `CompressionStream`（Chrome 80+ / Edge 80+ / Firefox 113+ / Safari 16.4+），老旧浏览器请使用 JPEG。
- 加密或严重损坏的 PDF 可能无法解析，会在列表中标记为「失败」并输出原因。
- 模式 B 不支持 XFA 表单；极少数私有元数据可能藏在页面资源中，需要最彻底清理时请使用默认的组合模式。
- 默认只内联简体中文相关 CMap；处理繁体中文 / 日文 / 韩文未嵌入字体文档时需自行扩充 CMap 列表后重新构建。

## 许可证

本项目代码以 [MIT License](./LICENSE) 开源。构建时引入的第三方库遵循其各自许可证：

- [pdf.js](https://github.com/mozilla/pdf.js)（`pdfjs-dist`）— Apache-2.0
- [pdf-lib](https://github.com/Hopding/pdf-lib) — MIT
