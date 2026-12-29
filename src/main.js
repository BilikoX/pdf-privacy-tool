import './styles.css';
import { initApp } from './app.js';
import { initPdfWorker } from './core/pdfjs.js';

function setEngineStatus(text) {
  const el = document.getElementById('engineStatus');
  if (el) el.textContent = text;
}

try {
  initPdfWorker();
  setEngineStatus('引擎就绪 ✓');
} catch (error) {
  setEngineStatus('引擎初始化失败：' + (error instanceof Error ? error.message : String(error)));
  console.error(error);
}

initApp();
