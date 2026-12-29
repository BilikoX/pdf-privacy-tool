/**
 * 把 pdf.js 6 的 ESM Worker 源码转换为可直接以经典脚本方式运行的 Worker 源码。
 *
 * 背景：pdf.js 6 的 Worker 以 ES Module 发布，只能通过 `new Worker(url, { type: 'module' })` 加载；
 * 但在 file:// 协议（不透明源）下 Chromium 会拒绝加载模块 Worker。这个工具正是为「双击本地
 * 单文件即可离线使用」而存在，因此做两处等价改写，让 Worker 能以经典脚本运行：
 *
 * 1. `import.meta.url` 仅出现在 WASM 胶水代码的容错探测中，替换为 `self.location.href`；
 * 2. 末尾的 `export { WorkerMessageHandler }` 在经典脚本中非法，直接移除
 *    （同一变量此前已经挂到 `globalThis.pdfjsWorker`，不依赖 ESM 导出）。
 *
 * @param {string} moduleSource pdf.worker.min.mjs 的源码
 * @returns {string}
 */
export function toClassicWorkerSource(moduleSource) {
  return moduleSource
    .replaceAll('import.meta.url', 'self.location.href')
    .replace(/export\s*\{\s*WorkerMessageHandler\s*\};?\s*$/, '');
}

/** 转换为经典 Worker 后应满足的语法特征（用于自检） */
export function isClassicWorkerSource(source) {
  return !source.includes('import.meta') && !/\bexport\s*\{/.test(source) && source.includes('WorkerMessageHandler');
}
