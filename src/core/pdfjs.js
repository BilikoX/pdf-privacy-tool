import * as pdfjsLib from 'pdfjs-dist';
import workerModuleSource from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';
import { isClassicWorkerSource, toClassicWorkerSource } from './worker-source.js';

let initialized = false;

/**
 * 将内联的 pdf.js Worker 源码转成经典 Worker 并通过 workerPort 交给 pdf.js 复用。
 * 这样无需网络请求，也绕开了 file:// 下无法加载模块 Worker 的限制（见 worker-source.js）。
 */
export function initPdfWorker() {
  if (initialized) return;

  const workerSource = toClassicWorkerSource(workerModuleSource);
  if (!isClassicWorkerSource(workerSource)) {
    throw new Error('内联的 pdf.js Worker 源码转换失败，请检查 pdfjs-dist 版本');
  }

  const workerBlob = new Blob([workerSource], { type: 'text/javascript' });
  const workerUrl = URL.createObjectURL(workerBlob);
  const worker = new Worker(workerUrl, { name: 'pdfjs-worker' });
  pdfjsLib.GlobalWorkerOptions.workerPort = worker;
  initialized = true;
}

export { pdfjsLib };
