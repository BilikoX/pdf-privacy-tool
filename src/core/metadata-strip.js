import { PDFDict, PDFDocument, PDFHexString, PDFName } from 'pdf-lib';

/** 开启「移除附加内容」时从页面字典删除的键 */
const PAGE_EXTRA_KEYS = ['Annots', 'AA', 'Metadata', 'PieceInfo', 'LastModified'];
/** 仅清理元数据时仍会从页面字典删除的键 */
const PAGE_METADATA_KEYS = ['Metadata', 'PieceInfo', 'LastModified'];
/** 需要清空的文档信息（/Info）字段 */
const INFO_KEYS = new Set([
  '/Producer',
  '/Creator',
  '/CreationDate',
  '/ModDate',
  '/Title',
  '/Author',
  '/Subject',
  '/Keywords',
  '/Trapped',
]);

/**
 * 模式 B：仅清空元数据，保留原有文字层、矢量内容与可搜索性。
 *
 * 通过 pdf-lib 逐页复制到全新文档，删除页面级元数据键与全部 /Info 字段，
 * 解除 trailer 对 /Info 与 /ID 的引用；仅当显式指定标题/作者时写入新的 /Info。
 *
 * @param {ArrayBuffer | Uint8Array} input PDF 原始字节
 * @param {{ removeExtras?: boolean, title?: string, author?: string, onProgress?: (message: string) => void }} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function stripMetadataOnly(input, options = {}) {
  const { removeExtras = false, title = '', author = '', onProgress = () => {} } = options;

  onProgress('正在重建文档并清除元数据…');
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const source = await PDFDocument.load(bytes);
  const output = await PDFDocument.create();

  const pageKeys = removeExtras ? PAGE_EXTRA_KEYS : PAGE_METADATA_KEYS;

  // 必须在 copyPages 之前从源页面删除这些键：copyPages 会把页面引用的对象一并复制，
  // 若复制后再删键，注释对象、XMP 元数据流等仍会作为孤立对象残留在输出字节中（隐私泄漏）。
  for (const page of source.getPages()) {
    for (const key of pageKeys) page.node.delete(PDFName.of(key));
  }

  const copiedPages = await output.copyPages(source, source.getPageIndices());
  for (let i = 0; i < copiedPages.length; i++) {
    output.addPage(copiedPages[i]);
    if (i % 20 === 0) onProgress('正在处理第 ' + (i + 1) + '/' + copiedPages.length + ' 页…');
  }

  // pdf-lib 在加载 / 保存过程中可能自动补写 Producer、Creator 与日期，
  // 因此遍历所有间接对象清空 /Info 字段，且不调用任何 set* 方法。
  for (const [, object] of output.context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict) {
      for (const key of object.keys()) {
        if (INFO_KEYS.has(key.asString())) object.delete(key);
      }
    }
  }

  // 解除 trailer 对 /Info 与 /ID 的引用；仅在用户显式填写时重建最小 /Info。
  if (output.context.trailerInfo) {
    delete output.context.trailerInfo.Info;
    delete output.context.trailerInfo.ID;
    if (title || author) {
      const entries = {};
      if (title) entries.Title = PDFHexString.fromText(title);
      if (author) entries.Author = PDFHexString.fromText(author);
      output.context.trailerInfo.Info = output.context.register(output.context.obj(entries));
    }
  }

  return output.save({ useObjectStreams: false });
}
