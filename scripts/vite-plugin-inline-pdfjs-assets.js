import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/**
 * 默认内联的 CMap 列表：覆盖简体中文常见的 GB / GBK / GB18030 / UniGB 编码。
 * 如需支持更多语言（如繁体 Big5、日文、韩文），在此追加 pdfjs-dist/cmaps 下的名称即可。
 */
export const DEFAULT_CMAPS = [
  'Adobe-GB1-UCS2',
  'GB-EUC-H',
  'GB-EUC-V',
  'GBK-EUC-H',
  'GBK-EUC-V',
  'GBK2K-H',
  'GBK2K-V',
  'GBpc-EUC-H',
  'GBpc-EUC-V',
  'UniGB-UCS2-H',
  'UniGB-UCS2-V',
  'UniGB-UTF16-H',
  'UniGB-UTF16-V',
];

/** 默认内联的 pdf.js WASM 解码模块：JBIG2 与 JPEG 2000 图像解码 */
export const DEFAULT_WASM = ['jbig2.wasm', 'openjpeg.wasm'];

const VIRTUAL_ID = 'virtual:inline-pdfjs-assets';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

function readEntries(dir, entries) {
  const missing = [];
  const lines = [];
  for (const [key, filename] of entries) {
    const file = path.join(dir, filename);
    if (!fs.existsSync(file)) {
      missing.push(filename);
      continue;
    }
    const base64 = fs.readFileSync(file).toString('base64');
    lines.push(`    ${JSON.stringify(key)}: ${JSON.stringify(base64)},`);
  }
  if (missing.length > 0) {
    throw new Error(`[inline-pdfjs-assets] 缺少以下资源文件：${missing.join(', ')}`);
  }
  return lines;
}

/**
 * Vite 插件：把 pdfjs-dist 的二进制资源（.bcmap CMap、.wasm 解码器）在构建期转为 base64，
 * 通过虚拟模块 `virtual:inline-pdfjs-assets` 暴露为 `cmapData` 与 `wasmData`，
 * 彻底消除运行时网络请求，保证单文件离线可用。
 */
export default function inlinePdfjsAssets({ cmaps = DEFAULT_CMAPS, wasm = DEFAULT_WASM } = {}) {
  const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));

  return {
    name: 'pdf-privacy:inline-pdfjs-assets',

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return null;
    },

    load(id) {
      if (id !== RESOLVED_ID) return null;

      const cmapLines = readEntries(
        path.join(pdfjsRoot, 'cmaps'),
        cmaps.map((name) => [name, `${name}.bcmap`]),
      );
      const wasmLines = readEntries(
        path.join(pdfjsRoot, 'wasm'),
        wasm.map((name) => [name, name]),
      );

      return [
        '// 由 scripts/vite-plugin-inline-pdfjs-assets.js 在构建期生成，请勿手动编辑',
        'export const cmapData = {',
        ...cmapLines,
        '};',
        '',
        'export const wasmData = {',
        ...wasmLines,
        '};',
        '',
      ].join('\n');
    },
  };
}
