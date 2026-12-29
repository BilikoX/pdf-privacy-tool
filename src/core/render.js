import { InlineBinaryDataFactory } from './binary-data-factory.js';
import { buildImagePdf } from './image-pdf.js';
import { canvasToPdfImage } from './image-codec.js';
import { pdfjsLib } from './pdfjs.js';

/** 浏览器 Canvas 单边像素上限，超过则自动降低本页渲染倍率 */
export const MAX_CANVAS_DIMENSION = 12000;

/**
 * 模式 A：作为图像打印。
 *
 * 用 pdf.js 逐页渲染到 Canvas，再将每页位图重新封装为极简 PDF：
 * 输出不含文字层、矢量、链接、注释、表单、书签，也不含任何继承自原文档的元数据。
 *
 * @param {ArrayBuffer | Uint8Array} input PDF 原始字节
 * @param {{ dpi?: number, format?: 'jpeg' | 'png', quality?: number, title?: string, author?: string }} [options]
 * @param {(message: string) => void} [onProgress]
 * @returns {Promise<{ bytes: Uint8Array, pageCount: number, clamped: boolean }>}
 */
export async function renderAsImagePdf(input, options = {}, onProgress = () => {}) {
  const { dpi = 200, format = 'jpeg', quality = 90, title = '', author = '' } = options;
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);

  const loadingTask = pdfjsLib.getDocument({
    data,
    cMapUrl: 'inline://',
    cMapPacked: true,
    BinaryDataFactory: InlineBinaryDataFactory,
    useWorkerFetch: false,
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;

  const pages = [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: format === 'png' });
  let clamped = false;

  try {
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress('正在栅格化第 ' + i + '/' + doc.numPages + ' 页…');
      const page = await doc.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });

      let scale = dpi / 72;
      if (baseViewport.width * scale > MAX_CANVAS_DIMENSION || baseViewport.height * scale > MAX_CANVAS_DIMENSION) {
        scale = Math.min(MAX_CANVAS_DIMENSION / baseViewport.width, MAX_CANVAS_DIMENSION / baseViewport.height);
        clamped = true;
      }
      const viewport = page.getViewport({ scale });

      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;

      const image = await canvasToPdfImage(canvas, format, quality);
      pages.push({
        width: baseViewport.width,
        height: baseViewport.height,
        pixelWidth: canvas.width,
        pixelHeight: canvas.height,
        filter: image.filter,
        data: image.data,
      });

      page.cleanup();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally {
    // pdf.js 6 的 PDFDocumentProxy 不再提供 destroy()，统一通过加载任务释放文档资源
    await loadingTask.destroy();
  }

  return {
    bytes: buildImagePdf(pages, { title, author }),
    pageCount: pages.length,
    clamped,
  };
}
