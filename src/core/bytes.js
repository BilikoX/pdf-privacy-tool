const textEncoder = new TextEncoder();

/** 将字符串按 UTF-8 编码为字节 */
export function utf8Bytes(text) {
  return textEncoder.encode(text);
}

/** 按顺序拼接多个字节数组 */
export function concatBytes(chunks) {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** 将 base64 字符串解码为 Uint8Array */
export function base64ToBytes(base64) {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
