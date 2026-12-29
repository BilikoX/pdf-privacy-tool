import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { isClassicWorkerSource, toClassicWorkerSource } from '../src/core/worker-source.js';

const require = createRequire(import.meta.url);
const workerPath = path.join(
  path.dirname(require.resolve('pdfjs-dist/package.json')),
  'build',
  'pdf.worker.min.mjs',
);

describe('toClassicWorkerSource', () => {
  it('替换 import.meta.url 并移除 ESM 导出', () => {
    const input = 'const u=import.meta.url;globalThis.pdfjsWorker={WorkerMessageHandler};export{WorkerMessageHandler};';
    const output = toClassicWorkerSource(input);
    expect(output).toBe('const u=self.location.href;globalThis.pdfjsWorker={WorkerMessageHandler};');
    expect(isClassicWorkerSource(output)).toBe(true);
  });

  it('对当前安装的 pdf.worker.min.mjs 转换结果满足经典 Worker 语法要求', () => {
    const raw = fs.readFileSync(workerPath, 'utf8');
    expect(raw).toContain('import.meta.url');
    expect(raw).toMatch(/export\s*\{\s*WorkerMessageHandler\s*\};?\s*$/);

    const classic = toClassicWorkerSource(raw);
    expect(classic).not.toContain('import.meta');
    expect(classic).not.toMatch(/\bexport\s*\{/);
    expect(classic).toContain('initializeFromPort(self)');
    expect(isClassicWorkerSource(classic)).toBe(true);
  });
});
