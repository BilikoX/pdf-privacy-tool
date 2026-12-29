import { PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';

/**
 * 生成一份带完整元数据、页面级元数据键、XMP 元数据流、注释链接与文档目录项的测试用 PDF。
 * @param {{ withExtras?: boolean }} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function createSamplePdf({ withExtras = true } = {}) {
  const doc = await PDFDocument.create();
  doc.setTitle('机密标题');
  doc.setAuthor('张三');
  doc.setSubject('内部资料');
  doc.setKeywords(['secret', 'internal']);
  doc.setProducer('SensitiveProducer 9.9');
  doc.setCreator('SensitiveCreator 1.0');
  doc.setCreationDate(new Date('2024-01-02T03:04:05Z'));
  doc.setModificationDate(new Date('2024-06-07T08:09:10Z'));

  const page = doc.addPage([300, 400]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Hello privacy', { x: 40, y: 320, size: 14, font });

  if (withExtras) {
    // 页面级 XMP 元数据流（间接对象）
    const pageMetadata = doc.context.register(
      doc.context.stream('<x:xmpmeta>secret-page-xmp</x:xmpmeta>', { Type: 'Metadata', Subtype: 'XML' }),
    );
    page.node.set(PDFName.of('Metadata'), pageMetadata);
    page.node.set(PDFName.of('PieceInfo'), doc.context.obj({}));

    // 最小链接注释（含敏感 URL）
    const annot = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [10, 10, 100, 40],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of('https://example.com/secret-link') },
    });
    const annotRef = doc.context.register(annot);
    page.node.set(PDFName.of('Annots'), doc.context.obj([annotRef]));

    // 文档级 XMP、书签与表单外壳（模式 B 的新文档不应继承）
    const catalogMetadata = doc.context.register(
      doc.context.stream('<x:xmpmeta>secret-catalog-xmp</x:xmpmeta>', { Type: 'Metadata', Subtype: 'XML' }),
    );
    doc.catalog.set(PDFName.of('Metadata'), catalogMetadata);
    doc.catalog.set(PDFName.of('Outlines'), doc.context.obj({ Type: 'Outlines', Count: 0 }));
    doc.catalog.set(PDFName.of('AcroForm'), doc.context.obj({ Fields: [] }));
  }

  return doc.save({ useObjectStreams: false });
}
