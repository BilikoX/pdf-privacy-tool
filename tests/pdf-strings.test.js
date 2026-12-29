import { describe, expect, it } from 'vitest';
import { pdfTextString } from '../src/core/pdf-strings.js';

describe('pdfTextString', () => {
  it('编码 ASCII 字符串为 UTF-16BE 十六进制字面量', () => {
    expect(pdfTextString('ABC')).toBe('<FEFF004100420043>');
  });

  it('编码中文', () => {
    expect(pdfTextString('中文')).toBe('<FEFF4E2D6587>');
  });

  it('编码增补平面字符（emoji 代理对）', () => {
    expect(pdfTextString('😀')).toBe('<FEFFD83DDE00>');
  });

  it('空字符串仅包含 BOM', () => {
    expect(pdfTextString('')).toBe('<FEFF>');
  });
});
