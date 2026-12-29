import { concatBytes, utf8Bytes } from './bytes.js';
import { pdfTextString } from './pdf-strings.js';

/**
 * @typedef {Object} PageImage
 * @property {number} width       页面宽度（PDF 点，1/72 英寸）
 * @property {number} height      页面高度（PDF 点）
 * @property {number} pixelWidth  栅格图像像素宽度
 * @property {number} pixelHeight 栅格图像像素高度
 * @property {'/DCTDecode' | '/FlateDecode'} filter 图像过滤器
 * @property {Uint8Array} data    压缩后的图像字节
 */

const formatNumber = (n) => Number(n).toFixed(2).replace(/\.00$/, '');

/**
 * 极简 PDF 生成器：仅包含 Catalog / Pages / Page / Image XObject / Contents。
 *
 * trailer 默认只含 /Size 与 /Root，不写入 /Info、/ID、XMP 或 Producer；
 * 仅当调用方显式传入标题或作者时，才额外追加一个只包含 /Title、/Author 的 /Info 对象。
 *
 * @param {PageImage[]} pages
 * @param {{ title?: string, author?: string }} [meta]
 * @returns {Uint8Array}
 */
export function buildImagePdf(pages, { title = '', author = '' } = {}) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error('至少需要一页图像才能生成 PDF');
  }

  const parts = [];
  const offsets = [];
  let offset = 0;

  const push = (bytes) => {
    parts.push(bytes);
    offset += bytes.length;
  };
  const put = (text) => push(utf8Bytes(text));
  const obj = (num) => {
    offsets[num] = offset;
    put(num + ' 0 obj\n');
  };
  const end = () => put('endobj\n');

  put('%PDF-1.4\n');
  obj(1);
  put('<< /Type /Catalog /Pages 2 0 R >>\n');
  end();

  const kids = pages.map((_, i) => 3 + 3 * i + ' 0 R').join(' ');
  obj(2);
  put('<< /Type /Pages /Kids [' + kids + '] /Count ' + pages.length + ' >>\n');
  end();

  pages.forEach((page, i) => {
    const pageNo = 3 + 3 * i;
    const imageNo = pageNo + 1;
    const contentNo = pageNo + 2;

    obj(pageNo);
    put(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + formatNumber(page.width) + ' ' + formatNumber(page.height) + '] ' +
        '/Resources << /XObject << /Im0 ' + imageNo + ' 0 R >> >> /Contents ' + contentNo + ' 0 R >>\n',
    );
    end();

    obj(imageNo);
    put(
      '<< /Type /XObject /Subtype /Image /Width ' + page.pixelWidth + ' /Height ' + page.pixelHeight +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ' + page.filter + ' /Length ' + page.data.length + ' >>\n',
    );
    put('stream\n');
    push(page.data);
    put('\nendstream\n');
    end();

    const content = utf8Bytes(
      'q\n' + formatNumber(page.width) + ' 0 0 ' + formatNumber(page.height) + ' 0 0 cm\n/Im0 Do\nQ\n',
    );
    obj(contentNo);
    put('<< /Length ' + content.length + ' >>\nstream\n');
    push(content);
    put('endstream\n');
    end();
  });

  const objectCount = 2 + 3 * pages.length;
  const hasCustomInfo = Boolean(title || author);
  const infoNo = objectCount + 1;

  if (hasCustomInfo) {
    const fields = [];
    if (title) fields.push('/Title ' + pdfTextString(title));
    if (author) fields.push('/Author ' + pdfTextString(author));
    obj(infoNo);
    put('<< ' + fields.join(' ') + ' >>\n');
    end();
  }

  const totalObjects = hasCustomInfo ? objectCount + 1 : objectCount;
  const xrefOffset = offset;

  put('xref\n0 ' + (totalObjects + 1) + '\n0000000000 65535 f \n');
  for (let n = 1; n <= totalObjects; n++) {
    put(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
  }
  put(
    'trailer\n<< /Size ' + (totalObjects + 1) + ' /Root 1 0 R' +
      (hasCustomInfo ? ' /Info ' + infoNo + ' 0 R' : '') +
      ' >>\nstartxref\n' + xrefOffset + '\n%%EOF\n',
  );

  return concatBytes(parts);
}
