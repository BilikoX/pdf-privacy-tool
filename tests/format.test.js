import { describe, expect, it } from 'vitest';
import { baseName, formatBytes } from '../src/core/format.js';
import { base64ToBytes, concatBytes, utf8Bytes } from '../src/core/bytes.js';

describe('formatBytes', () => {
  it('按 KB / MB 格式化', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('2 KB');
    expect(formatBytes(1048576)).toBe('1.0 MB');
    expect(formatBytes(2621440)).toBe('2.5 MB');
  });
});

describe('baseName', () => {
  it('只移除 .pdf 扩展名（大小写不敏感）', () => {
    expect(baseName('report.pdf')).toBe('report');
    expect(baseName('report.PDF')).toBe('report');
    expect(baseName('a.b.pdf')).toBe('a.b');
    expect(baseName('report.pdf.txt')).toBe('report.pdf.txt');
  });
});

describe('bytes 工具', () => {
  it('concatBytes 按顺序拼接', () => {
    const out = concatBytes([new Uint8Array([1, 2]), new Uint8Array([3]), new Uint8Array([])]);
    expect(Array.from(out)).toEqual([1, 2, 3]);
  });

  it('base64ToBytes 解码二进制', () => {
    expect(Array.from(base64ToBytes('AQID/w=='))).toEqual([1, 2, 3, 255]);
  });

  it('utf8Bytes 按 UTF-8 编码', () => {
    expect(Array.from(utf8Bytes('A中'))).toEqual([65, 228, 184, 173]);
  });
});
