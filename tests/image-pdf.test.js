import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { buildImagePdf } from '../src/core/image-pdf.js';

const decode = (bytes) => new TextDecoder('latin1').decode(bytes);

const JPEG_DATA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);

const createPage = (overrides = {}) => ({
  width: 612,
  height: 792,
  pixelWidth: 1275,
  pixelHeight: 1650,
  filter: '/DCTDecode',
  data: JPEG_DATA,
  ...overrides,
});

describe('buildImagePdf', () => {
  it('没有页面时抛出错误', () => {
    expect(() => buildImagePdf([])).toThrow(/至少需要一页/);
  });

  it('生成仅含页面与图像对象的极简 PDF，且可被 pdf-lib 解析', async () => {
    const bytes = buildImagePdf([createPage()]);
    const raw = decode(bytes);

    expect(raw.startsWith('%PDF-1.4\n')).toBe(true);
    expect(raw).toContain('/MediaBox [0 0 612 792]');
    expect(raw).toContain('/Width 1275 /Height 1650');
    expect(raw).toContain('/Filter /DCTDecode /Length 10');
    expect(raw).toContain('/Count 1');
    expect(raw).toContain('trailer\n<< /Size 6 /Root 1 0 R >>');
    expect(raw).not.toMatch(/\/Info\b/);
    expect(raw).not.toMatch(/\/ID\b/);
    expect(raw).not.toMatch(/\/Producer\b/);

    const loaded = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(loaded.getPageCount()).toBe(1);
    const [page] = loaded.getPages();
    expect(page.getWidth()).toBe(612);
    expect(page.getHeight()).toBe(792);
    expect(loaded.getTitle()).toBeUndefined();
    expect(loaded.getProducer()).toBeUndefined();
    expect(loaded.getCreator()).toBeUndefined();
  });

  it('显式指定标题与作者时仅写入最小 /Info', async () => {
    const bytes = buildImagePdf([createPage()], { title: '隐私测试', author: '作者名' });
    const raw = decode(bytes);

    expect(raw).toContain('/Info 6 0 R');
    expect(raw).toContain('/Title <FEFF969079C16D4B8BD5>');
    expect(raw).toContain('/Author <FEFF4F5C8005540D>');
    expect(raw).toMatch(/\n6 0 obj\n<< \/Title .* \/Author .* >>\nendobj/);

    const loaded = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(loaded.getTitle()).toBe('隐私测试');
    expect(loaded.getAuthor()).toBe('作者名');
    expect(loaded.getProducer()).toBeUndefined();
    expect(loaded.getCreator()).toBeUndefined();
    expect(loaded.getCreationDate()).toBeUndefined();
    expect(loaded.getModificationDate()).toBeUndefined();
  });

  it('只指定作者时不写入 /Title', () => {
    const raw = decode(buildImagePdf([createPage()], { author: 'OnlyAuthor' }));
    expect(raw).toMatch(/\/Info 6 0 R/);
    expect(raw).toContain('/Author <FEFF004F006E006C00790041007500740068006F0072>');
    expect(raw).not.toContain('/Title');
  });

  it('多页 PDF 的对象编号与 xref 偏移正确', async () => {
    const secondPage = createPage({
      pixelWidth: 100,
      pixelHeight: 200,
      filter: '/FlateDecode',
      data: new Uint8Array([1, 2, 3]),
    });
    const bytes = buildImagePdf([createPage(), secondPage]);
    const raw = decode(bytes);

    expect(raw).toContain('/Kids [3 0 R 6 0 R]');
    expect(raw).toContain('/Count 2');
    expect(raw).toContain('trailer\n<< /Size 9 /Root 1 0 R >>');

    const startxref = Number(raw.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
    const xref = raw.slice(startxref);
    expect(xref.startsWith('xref\n0 9\n')).toBe(true);

    const offsets = [...xref.matchAll(/^(\d{10}) 00000 n $/gm)].map((match) => Number(match[1]));
    expect(offsets).toHaveLength(8);
    offsets.forEach((offset, index) => {
      expect(raw.startsWith(`${index + 1} 0 obj\n`, offset)).toBe(true);
    });

    const loaded = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(loaded.getPageCount()).toBe(2);
    expect(loaded.getPages().map((page) => [page.getWidth(), page.getHeight()])).toEqual([
      [612, 792],
      [612, 792],
    ]);
  });
});
