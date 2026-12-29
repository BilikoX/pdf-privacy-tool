import { defineConfig } from 'vitest/config';
import inlinePdfjsAssets from './scripts/vite-plugin-inline-pdfjs-assets.js';

export default defineConfig({
  plugins: [inlinePdfjsAssets()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
