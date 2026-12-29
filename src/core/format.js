/** 人类可读的文件体积 */
export function formatBytes(bytes) {
  return bytes < 1048576
    ? (bytes / 1024).toFixed(0) + ' KB'
    : (bytes / 1048576).toFixed(1) + ' MB';
}

/** 去掉文件名的 .pdf 扩展名 */
export function baseName(name) {
  return name.replace(/\.pdf$/i, '');
}
