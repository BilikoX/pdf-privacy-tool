/**
 * 构建后处理：把 Vite 输出的独立 JS / CSS 文件全部内联回 index.html，
 * 并清理 assets 目录，最终只保留一个可离线双击打开的单文件 dist/index.html。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(projectRoot, 'dist');
const htmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(htmlPath)) {
  throw new Error('未找到 dist/index.html，请先执行 vite build');
}

let html = fs.readFileSync(htmlPath, 'utf8');

const readAsset = (url) => {
  const relative = url.replace(/^\.?\//, '').split(/[?#]/)[0];
  return fs.readFileSync(path.join(distDir, relative), 'utf8');
};

const inlinedCss = [];
html = html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/gi, (tag) => {
  const match = tag.match(/\bhref="([^"]+)"/i);
  if (!match) throw new Error('无法解析样式表路径：' + tag);
  inlinedCss.push(match[1]);
  const css = readAsset(match[1]);
  return `<style>\n${css}\n</style>`;
});

const inlinedJs = [];
html = html.replace(/<script\b([^>]*?)\bsrc="([^"]+)"([^>]*)><\/script>/gi, (_tag, before, src, after) => {
  inlinedJs.push(src);
  // 内联脚本中若出现 "</script" 会提前闭合标签，需要转义
  const code = readAsset(src).replace(/<\/script/gi, '<\\/script');
  return `<script${before}${after}>\n${code}\n</script>`;
});

if (inlinedJs.length === 0) {
  throw new Error('未在 dist/index.html 中找到可内联的脚本，请检查 Vite 构建输出');
}

if (/<script\b[^>]*\bsrc=/i.test(html) || /<link\b[^>]*\brel="stylesheet"/i.test(html)) {
  throw new Error('仍存在外部脚本或样式表引用，单文件内联未完成');
}

fs.writeFileSync(htmlPath, html, 'utf8');
fs.rmSync(path.join(distDir, 'assets'), { recursive: true, force: true });

const sizeKb = (fs.statSync(htmlPath).size / 1024).toFixed(0);
console.log(
  `✓ 单文件构建完成：dist/index.html（${sizeKb} KB，内联 ${inlinedJs.length} 个脚本、${inlinedCss.length} 个样式表）`,
);
