import { cmapData, wasmData } from 'virtual:inline-pdfjs-assets';
import { base64ToBytes } from './bytes.js';

/**
 * pdf.js 6.x 的自定义二进制资源工厂：从构建期内联的数据中提供 CMap 与 WASM 解码器，
 * 修复未嵌入 SimSun 等 CJK 字体导致的缺字问题，并支持 JBIG2 / JPEG 2000 图像。
 */
export class InlineBinaryDataFactory {
  constructor() {
    this.baseUrl = 'inline://';
  }

  async fetch({ kind, filename }) {
    if (kind === 'cMapUrl') {
      const key = filename.endsWith('.bcmap') ? filename.slice(0, -6) : filename;
      if (Object.hasOwn(cmapData, key)) return base64ToBytes(cmapData[key]);
      throw new Error('缺少内联 CMap：' + filename);
    }

    if (kind === 'wasmUrl') {
      if (Object.hasOwn(wasmData, filename)) return base64ToBytes(wasmData[filename]);
      throw new Error('离线单文件版未内联该 WASM 模块：' + filename);
    }

    throw new Error('离线单文件版未内联该资源：' + kind + ' / ' + filename);
  }
}

/** 已内联的资源清单，供自检或调试使用 */
export const inlineAssets = Object.freeze({
  cmaps: Object.keys(cmapData),
  wasm: Object.keys(wasmData),
});
