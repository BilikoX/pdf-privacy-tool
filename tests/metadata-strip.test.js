import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { stripMetadataOnly } from '../src/core/metadata-strip.js';
import { createSamplePdf } from './helpers/sample-pdf.js';

const decode = (bytes) => new TextDecoder('latin1').decode(bytes);

describe('stripMetadataOnly', () => {
  it('清空文档信息、页面级元数据与注释，同时保留页面与字体', async () => {
    const input = await createSamplePdf({ withExtras: true });
    const progress = [];
    const output = await stripMetadataOnly(input, {
      removeExtras: true,
      onProgress: (message) => progress.push(message),
    });

    expect(output).toBeInstanceOf(Uint8Array);
    expect(progress.length).toBeGreaterThan(0);
    expect(progress[0]).toContain('清除元数据');

    const loaded = await PDFDocument.load(output, { updateMetadata: false });
    expect(loaded.getPageCount()).toBe(1);
    expect(loaded.getTitle()).toBeUndefined();
    expect(loaded.getAuthor()).toBeUndefined();
    expect(loaded.getSubject()).toBeUndefined();
    expect(loaded.getKeywords()).toBeUndefined();
    expect(loaded.getProducer()).toBeUndefined();
    expect(loaded.getCreator()).toBeUndefined();

    const raw = decode(output);
    expect(raw).not.toContain('SensitiveProducer');
    expect(raw).not.toContain('SensitiveCreator');
    expect(raw).not.toContain('example.com/secret-link');
    expect(raw).not.toContain('secret-page-xmp');
    expect(raw).not.toContain('secret-catalog-xmp');
    expect(raw).not.toMatch(/\/Outlines\b/);
    expect(raw).not.toMatch(/\/AcroForm\b/);
    expect(raw).not.toMatch(/\/Producer\b/);
    expect(raw).not.toMatch(/\/Creator\b/);
    expect(raw).not.toMatch(/\/CreationDate\b/);
    expect(raw).not.toMatch(/\/ModDate\b/);
    expect(raw).not.toContain('secret-page-xmp');
    expect(raw).not.toMatch(/\/Metadata\b/);
    expect(raw).not.toMatch(/\/PieceInfo\b/);
    expect(raw).not.toMatch(/\/Annots\b/);
    expect(raw).not.toMatch(/\/Info\b/);
    expect(raw).not.toMatch(/\/ID\s*[[<(]/);
    // 文字层与字体资源保留
    expect(raw).toMatch(/\/Font\b/);
  });

  it('关闭「移除附加内容」时保留注释，但仍清理元数据', async () => {
    const input = await createSamplePdf({ withExtras: true });
    const output = await stripMetadataOnly(input, { removeExtras: false });
    const raw = decode(output);

    expect(raw).toMatch(/\/Annots\b/);
    expect(raw).not.toMatch(/\/Metadata\b/);
    expect(raw).not.toMatch(/\/PieceInfo\b/);
    expect(raw).not.toMatch(/\/Producer\b/);
    expect(raw).not.toMatch(/\/ID\s*[[<(]/);

    const loaded = await PDFDocument.load(output, { updateMetadata: false });
    expect(loaded.getPageCount()).toBe(1);
  });

  it('指定标题与作者时仅写入这两项', async () => {
    const input = await createSamplePdf({ withExtras: true });
    const output = await stripMetadataOnly(input, { removeExtras: true, title: '公开标题', author: '李四' });

    const loaded = await PDFDocument.load(output, { updateMetadata: false });
    expect(loaded.getTitle()).toBe('公开标题');
    expect(loaded.getAuthor()).toBe('李四');
    expect(loaded.getProducer()).toBeUndefined();
    expect(loaded.getCreator()).toBeUndefined();
    expect(loaded.getSubject()).toBeUndefined();
    expect(loaded.getCreationDate()).toBeUndefined();

    const raw = decode(output);
    expect(raw).not.toContain('SensitiveProducer');
    expect(raw).not.toContain('机密标题');
    expect(raw).not.toContain('张三');
  });

  it('支持传入 ArrayBuffer', async () => {
    const input = await createSamplePdf({ withExtras: false });
    const arrayBuffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
    const output = await stripMetadataOnly(arrayBuffer);
    const loaded = await PDFDocument.load(output, { updateMetadata: false });
    expect(loaded.getPageCount()).toBe(1);
    expect(loaded.getTitle()).toBeUndefined();
  });
});
