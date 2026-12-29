import { describe, expect, it } from 'vitest';
import { rgbaToRgb, deflateZlib } from '../src/core/image-codec.js';
import { inspectPdfOutput } from '../src/core/inspect.js';
import { buildImagePdf } from '../src/core/image-pdf.js';

describe('rgbaToRgb', () => {
  it('不透明像素原样保留', () => {
    const rgb = rgbaToRgb(new Uint8ClampedArray([255, 0, 0, 255, 10, 20, 30, 255]));
    expect(Array.from(rgb)).toEqual([255, 0, 0, 10, 20, 30]);
  });

  it('透明像素与半透明像素合成到白色背景', () => {
    const rgb = rgbaToRgb(new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 128]));
    expect(Array.from(rgb)).toEqual([255, 255, 255, 127, 127, 127]);
  });
});

describe('deflateZlib', () => {
  it.skipIf(typeof CompressionStream === 'undefined')('输出 zlib 数据并可被解压还原', async () => {
    const source = new TextEncoder().encode('pdf privacy '.repeat(200));
    const compressed = await deflateZlib(source);

    expect(compressed).toBeInstanceOf(Uint8Array);
    expect(compressed.length).toBeLessThan(source.length);
    // zlib 头（CMF=0x78）
    expect(compressed[0]).toBe(0x78);

    const stream = new DecompressionStream('deflate');
    const writer = stream.writable.getWriter();
    await writer.write(compressed);
    await writer.close();
    const restored = new Uint8Array(await new Response(stream.readable).arrayBuffer());
    expect(Array.from(restored)).toEqual(Array.from(source));
  });
});

describe('inspectPdfOutput', () => {
  const page = {
    width: 100,
    height: 100,
    pixelWidth: 100,
    pixelHeight: 100,
    filter: '/DCTDecode',
    data: new Uint8Array([1, 2, 3]),
  };

  it('纯图像 PDF 判定为干净', () => {
    const result = inspectPdfOutput(buildImagePdf([page, page]));
    expect(result).toEqual({ imageCount: 2, clean: true });
  });

  it('包含字体 / 注释 / 元数据键时判定为不干净', () => {
    const encoder = new TextEncoder();
    expect(inspectPdfOutput(encoder.encode('%PDF-1.4 /Font /Metadata /Subtype /Image'))).toEqual({
      imageCount: 1,
      clean: false,
    });
    expect(inspectPdfOutput(encoder.encode('%PDF-1.4 /Annots')).clean).toBe(false);
  });
});
