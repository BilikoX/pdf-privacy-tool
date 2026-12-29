import { describe, expect, it } from 'vitest';
import { InlineBinaryDataFactory, inlineAssets } from '../src/core/binary-data-factory.js';

describe('InlineBinaryDataFactory', () => {
  const factory = new InlineBinaryDataFactory();

  it('内联清单包含 13 个中文 CMap 与 2 个 WASM 解码器', () => {
    expect(inlineAssets.cmaps).toHaveLength(13);
    expect(inlineAssets.cmaps).toContain('GBK-EUC-H');
    expect(inlineAssets.cmaps).toContain('Adobe-GB1-UCS2');
    expect(inlineAssets.wasm).toEqual(['jbig2.wasm', 'openjpeg.wasm']);
  });

  it('按 .bcmap 文件名返回 CMap 二进制数据', async () => {
    const data = await factory.fetch({ kind: 'cMapUrl', filename: 'GBK-EUC-H.bcmap' });
    expect(data).toBeInstanceOf(Uint8Array);
    expect(data.length).toBeGreaterThan(100);
  });

  it('不带扩展名的 CMap 名称同样可读取', async () => {
    const withExt = await factory.fetch({ kind: 'cMapUrl', filename: 'UniGB-UCS2-H.bcmap' });
    const withoutExt = await factory.fetch({ kind: 'cMapUrl', filename: 'UniGB-UCS2-H' });
    expect(Array.from(withoutExt.slice(0, 32))).toEqual(Array.from(withExt.slice(0, 32)));
  });

  it('返回有效的 WASM 二进制（以 \\0asm 魔数开头）', async () => {
    const data = await factory.fetch({ kind: 'wasmUrl', filename: 'openjpeg.wasm' });
    expect(data).toBeInstanceOf(Uint8Array);
    expect(Array.from(data.slice(0, 4))).toEqual([0x00, 0x61, 0x73, 0x6d]);

    const jbig2 = await factory.fetch({ kind: 'wasmUrl', filename: 'jbig2.wasm' });
    expect(Array.from(jbig2.slice(0, 4))).toEqual([0x00, 0x61, 0x73, 0x6d]);
  });

  it('未内联的资源会明确报错', async () => {
    await expect(factory.fetch({ kind: 'cMapUrl', filename: 'Missing.bcmap' })).rejects.toThrow(/缺少内联 CMap/);
    await expect(factory.fetch({ kind: 'wasmUrl', filename: 'quickjs-eval.wasm' })).rejects.toThrow(/未内联该 WASM/);
    await expect(factory.fetch({ kind: 'standardFontDataUrl', filename: 'FoxitSans.pfb' })).rejects.toThrow(
      /未内联该资源/,
    );
  });
});
