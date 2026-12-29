import { base64ToBytes } from './bytes.js';

/**
 * 将 RGBA 像素（Canvas ImageData）转换为 RGB 字节，透明像素合成到白色背景。
 * @param {Uint8ClampedArray | Uint8Array} rgba
 * @returns {Uint8Array}
 */
export function rgbaToRgb(rgba) {
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    const alpha = rgba[i + 3] / 255;
    rgb[j] = Math.round(rgba[i] * alpha + 255 * (1 - alpha));
    rgb[j + 1] = Math.round(rgba[i + 1] * alpha + 255 * (1 - alpha));
    rgb[j + 2] = Math.round(rgba[i + 2] * alpha + 255 * (1 - alpha));
  }
  return rgb;
}

/**
 * 使用浏览器内置 CompressionStream 生成 zlib 格式（FlateDecode）压缩数据。
 * @param {Uint8Array} bytes
 * @returns {Promise<Uint8Array>}
 */
export async function deflateZlib(bytes) {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('当前浏览器不支持 PNG 无损压缩，请改用 JPEG');
  }
  const stream = new CompressionStream('deflate');
  // 先开始消费可读端，避免大块像素数据写入时因背压而死锁
  const compressed = new Response(stream.readable).arrayBuffer();
  const writer = stream.writable.getWriter();
  await writer.write(bytes);
  await writer.close();
  return new Uint8Array(await compressed);
}

/**
 * 把 Canvas 转为可嵌入 PDF 的图像数据。
 * @param {HTMLCanvasElement} canvas
 * @param {'jpeg' | 'png'} format
 * @param {number} quality JPEG 质量（1-100）
 * @returns {Promise<{ filter: '/DCTDecode' | '/FlateDecode', data: Uint8Array }>}
 */
export async function canvasToPdfImage(canvas, format, quality) {
  if (format === 'png') {
    const ctx = canvas.getContext('2d');
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return { filter: '/FlateDecode', data: await deflateZlib(rgbaToRgb(rgba)) };
  }
  const dataUrl = canvas.toDataURL('image/jpeg', quality / 100);
  return { filter: '/DCTDecode', data: base64ToBytes(dataUrl.split(',')[1]) };
}
