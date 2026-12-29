/**
 * 将普通字符串编码为 PDF 文本字符串（UTF-16BE + BOM 的十六进制字面量），支持中文与增补平面字符。
 * 例如 "A" -> "<FEFF0041>"。
 */
export function pdfTextString(text) {
  let hex = 'FEFF';
  for (const ch of text) {
    const codePoint = ch.codePointAt(0);
    if (codePoint <= 0xffff) {
      hex += codePoint.toString(16).padStart(4, '0');
    } else {
      const v = codePoint - 0x10000;
      hex += (0xd800 + (v >> 10)).toString(16).padStart(4, '0');
      hex += (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0');
    }
  }
  return '<' + hex.toUpperCase() + '>';
}
