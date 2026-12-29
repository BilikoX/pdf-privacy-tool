import { baseName, formatBytes } from './core/format.js';
import { inspectPdfOutput } from './core/inspect.js';
import { stripMetadataOnly } from './core/metadata-strip.js';
import { renderAsImagePdf } from './core/render.js';

const $ = (id) => document.getElementById(id);

/**
 * 挂载主界面交互：选项联动、文件列表、批量处理与下载。
 */
export function initApp() {
  /** @type {{ file: File, status: string, label: string, blob: Blob | null, outName: string }[]} */
  const items = [];
  let running = false;

  const optMeta = $('optMeta');
  const optImage = $('optImage');

  function log(message) {
    const el = $('log');
    el.textContent += message + '\n';
    el.scrollTop = el.scrollHeight;
  }

  function syncOptions() {
    $('feat-meta').classList.toggle('on', optMeta.checked);
    $('feat-image').classList.toggle('on', optImage.checked);

    const both = optMeta.checked && optImage.checked;
    const onlyMeta = optMeta.checked && !optImage.checked;
    const none = !optMeta.checked && !optImage.checked;
    $('comboNote').style.display = both ? '' : 'none';
    $('singleNote').style.display = onlyMeta ? '' : 'none';
    $('noneNote').style.display = none ? '' : 'none';

    for (const id of ['dpi', 'fmt', 'quality', 'qVal']) $(id).disabled = !optImage.checked;
    const jpegSelected = $('fmt').value === 'jpeg';
    $('qWrap').style.opacity = optImage.checked && jpegSelected ? '1' : '.5';
    $('quality').disabled = !optImage.checked || !jpegSelected;
    $('optExtras').disabled = optImage.checked || !optMeta.checked;

    $('runBtn').disabled = running || items.length === 0 || none;
  }

  function downloadBlob(blob, name) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function renderList() {
    const list = $('fileList');
    list.textContent = '';

    items.forEach((item) => {
      const row = document.createElement('li');

      const name = document.createElement('span');
      name.className = 'fname';
      name.title = item.file.name;
      name.textContent = item.file.name;

      const size = document.createElement('span');
      size.className = 'size';
      size.textContent = formatBytes(item.file.size);

      const status = document.createElement('span');
      status.className = item.status ? 'status ' + item.status : 'status';
      status.textContent = item.label;

      const button = document.createElement('button');
      button.className = 'secondary';
      button.style.padding = '4px 10px';
      button.style.fontSize = '12px';
      button.textContent = '下载';
      button.disabled = !item.blob;
      button.addEventListener('click', () => downloadBlob(item.blob, item.outName));

      row.append(name, size, status, button);
      list.appendChild(row);
    });

    $('runBtn').disabled = running || items.length === 0 || (!optMeta.checked && !optImage.checked);
  }

  function addFiles(fileList) {
    for (const file of fileList) {
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        items.push({ file, status: '', label: '待处理', blob: null, outName: '' });
      }
    }
    renderList();
  }

  optMeta.addEventListener('change', syncOptions);
  optImage.addEventListener('change', syncOptions);
  $('fmt').addEventListener('change', syncOptions);
  $('quality').addEventListener('input', () => {
    $('qVal').textContent = $('quality').value;
  });

  $('drop').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', (event) => {
    addFiles(event.target.files);
    event.target.value = '';
  });
  for (const type of ['dragenter', 'dragover']) {
    $('drop').addEventListener(type, (event) => {
      event.preventDefault();
      $('drop').classList.add('over');
    });
  }
  for (const type of ['dragleave', 'drop']) {
    $('drop').addEventListener(type, (event) => {
      event.preventDefault();
      $('drop').classList.remove('over');
    });
  }
  $('drop').addEventListener('drop', (event) => addFiles(event.dataTransfer.files));
  $('clearBtn').addEventListener('click', () => {
    items.length = 0;
    renderList();
  });

  $('runBtn').addEventListener('click', async () => {
    const useMeta = optMeta.checked;
    const useImage = optImage.checked;
    if (!useMeta && !useImage) return;

    const dpi = Number.parseInt($('dpi').value, 10);
    const format = $('fmt').value;
    const quality = Number.parseInt($('quality').value, 10);
    const removeExtras = $('optExtras').checked;
    const title = $('metaTitle').value.trim();
    const author = $('metaAuthor').value.trim();
    const suffix = useImage ? '_image' : '_nometa';

    running = true;
    renderList();
    log('===== 开始处理 ' + items.length + ' 个文件 =====');

    try {
      for (const item of items) {
        item.status = '';
        item.label = '处理中…';
        item.blob = null;
        renderList();

        const setLabel = (label) => {
          item.label = label;
          renderList();
        };

        try {
          const buffer = await item.file.arrayBuffer();
          let bytes;
          let clamped = false;

          if (useImage) {
            const result = await renderAsImagePdf(buffer, { dpi, format, quality, title, author }, setLabel);
            bytes = result.bytes;
            clamped = result.clamped;
          } else {
            bytes = await stripMetadataOnly(buffer, { removeExtras, title, author }, setLabel);
          }

          if (clamped) log('  ! 页面尺寸过大，已自动降低单页 DPI 以适配浏览器画布上限');

          item.blob = new Blob([bytes], { type: 'application/pdf' });
          item.outName = baseName(item.file.name) + suffix + '.pdf';
          item.status = 'done';
          item.label = '完成 · ' + formatBytes(item.blob.size);
          log('✓ ' + item.file.name + ' -> ' + item.outName + ' (' + formatBytes(item.blob.size) + ')');

          if (useImage) {
            const { imageCount, clean } = inspectPdfOutput(bytes);
            log(
              '  自检：' + imageCount + ' 个图像页 · ' +
                (clean ? '无文字层 / 字体 / 注释' : '注意：检测到可疑对象') +
                (title || author ? ' · 仅保留自定义标题/作者' : ' · 零元数据'),
            );
          }

          renderList();
          downloadBlob(item.blob, item.outName);
          await new Promise((resolve) => setTimeout(resolve, 350));
        } catch (error) {
          item.status = 'err';
          item.label = '失败';
          log('✗ ' + item.file.name + '：' + (error instanceof Error ? error.message : String(error)));
          console.error(error);
          renderList();
        }
      }
    } finally {
      running = false;
      renderList();
      log('===== 处理结束 =====');
    }
  });

  syncOptions();
  renderList();
}
