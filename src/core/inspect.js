const LATIN1_DECODER = new TextDecoder('latin1');

/**
 * 对输出 PDF 做轻量自检：统计图像对象数量，并检查是否仍含字体 / 注释 / 元数据对象。
 * @param {Uint8Array} bytes
 * @returns {{ imageCount: number, clean: boolean }}
 */
export function inspectPdfOutput(bytes) {
  const text = LATIN1_DECODER.decode(bytes);
  const imageCount = (text.match(/\/Subtype \/Image\b/g) || []).length;
  const clean = !/\/(Font|Annots|Metadata)\b/.test(text);
  return { imageCount, clean };
}
