import { defineConfig } from 'vite';
import inlinePdfjsAssets from './scripts/vite-plugin-inline-pdfjs-assets.js';

export default defineConfig({
  base: './',
  plugins: [inlinePdfjsAssets()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 100 * 1024 * 1024,
    // 产物本就是一个内联了 pdf.js / pdf-lib / worker 的大单文件，放宽体积告警阈值
    chunkSizeWarningLimit: 3000,
  },
});
