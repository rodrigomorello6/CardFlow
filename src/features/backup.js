// exportacao e importacao de backup completo (.zip com imagens, audios e .md dos Guardados, ou .json)
import { LAST_BACKUP_KEY } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { escapeHtml, generateId, sanitizeImageDataUrl, sanitizeAudioDataUrl } from '../utils/sanitize.js';
import { pushMobileLayer, popMobileLayer, showToast } from '../utils/viewport.js';
import * as zipApi from '../services/zip.js';
import { persistState, migrateLoadedState, normalizeThread, updateStorageEstimate } from '../services/db.js';
import { clearYouTubePreview, clearMapPreview } from '../services/media.js';
import { getNextThreadColorIndex } from './threads.js';
import { buildSavedItemMarkdown, setTimelineCalendarOpen, renderTimelineCalendar } from './saved.js';
import { renderAll, setActiveView } from '../ui/shell.js';

// exporta tudo em .zip separando imagens reais (imagens/), audios reais (audios/) e arquivos .md dos guardados
function exportBackupZip() {
  const zipFiles = [];
  const exportedImages = new Map();
  const exportedAudios = new Map();

  // tira o base64 do json e coloca a imagem real dentro da pasta imagens/
  const extractImages = (images) =>
    (images || []).map((img) => {
      if (!img?.dataUrl) return img;
      const parsed = zipApi.dataUrlToBytes(img.dataUrl);
      if (!parsed) return img;
      const key = `${img.id || generateId('img')}_${parsed.bytes.length}`;
      let zipPath = exportedImages.get(key);
      if (!zipPath) {
        const safeId = zipApi.slugifyFileName(img.id || generateId('img'), 'img');
        zipPath = `imagens/${safeId}.${parsed.ext}`;
        let n = 2;
        while (zipFiles.some((f) => f.name === zipPath)) {
          zipPath = `imagens/${safeId}-${n++}.${parsed.ext}`;
        }
        exportedImages.set(key, zipPath);
        zipFiles.push({ name: zipPath, data: parsed.bytes });
      }
      return { id: img.id || generateId('img'), zipPath, mime: parsed.mime, sizeBytes: parsed.bytes.length };
    });

  // tira o base64 do json e coloca cada audio real dentro da pasta audios/
  const extractAudios = (audios) =>
    (audios || []).map((aud) => {
      if (!aud?.dataUrl) return aud;
      const parsed = zipApi.dataUrlToBytes(aud.dataUrl);
      if (!parsed) return aud;
      const key = `${aud.id || generateId('aud')}_${parsed.bytes.length}`;
      let zipPath = exportedAudios.get(key);
      if (!zipPath) {
        const baseName = String(aud.name || aud.id || 'faixa').replace(/\.[^.]+$/, '');
        const safeName = zipApi.slugifyFileName(baseName, 'faixa');
        zipPath = `audios/${safeName}.${parsed.ext}`;
        let n = 2;
        while (zipFiles.some((f) => f.name === zipPath)) {
          zipPath = `audios/${safeName}-${n++}.${parsed.ext}`;
        }
        exportedAudios.set(key, zipPath);
        zipFiles.push({ name: zipPath, data: parsed.bytes });
      }
      return {
        id: aud.id || generateId('aud'),
        name: aud.name || 'faixa.mp3',
        zipPath,
        mime: parsed.mime,
        sizeBytes: parsed.bytes.length,
      };
    });

  const manifestData = {
    app: 'CardFlow',
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    sortOrder: state.sortOrder,
    boardOrder: state.boardOrder,
    posts: state.posts.map((p) => ({
      ...p,
      imagens: extractImages(p.imagens),
      audios: extractAudios(p.audios),
    })),
    threads: state.threads,
    savedItems: state.savedItems.map((item) => ({
      ...item,
      cards: (item.cards || []).map((c) => ({
        ...c,
        imagens: extractImages(c.imagens),
        audios: extractAudios(c.audios),
      })),
    })),
  };

  zipFiles.unshift({ name: 'data.json', data: JSON.stringify(manifestData, null, 2) });

  state.savedItems.forEach((item, idx) => {
    const prefix = String(idx + 1).padStart(2, '0');
    const slug = zipApi.slugifyFileName(item.titulo, 'guardado');
    zipFiles.push({ name: `listagem-md/${prefix}-${slug}.md`, data: buildSavedItemMarkdown(item) });
  });

  const blob = zipApi.createZipBlob(zipFiles);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cardflow-backup-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  try {
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {
    // ignora erro de localStorage
  }
  updateStorageEstimate();
  showToast('Backup completo exportado em .zip!');
}

// le um backup .zip ou .json antigo e abre o modal perguntando se quer mesclar ou substituir
async function handleImportBackupFile(file) {
  try {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 4));
    const isZip = (head[0] === 0x50 && head[1] === 0x4b) || file.name.toLowerCase().endsWith('.zip');

    let parsed = null;
    if (isZip) {
      const entries = await zipApi.readZipEntries(buf);
      const dataBytes = entries.get('data.json');
      if (!dataBytes) return showToast('Arquivo .zip não contém data.json válido.');
      parsed = JSON.parse(zipApi.decodeUtf8(dataBytes));

      const hydrateImages = (images) =>
        (images || [])
          .map((img) => {
            if (img?.dataUrl) return img;
            if (img?.zipPath && entries.has(img.zipPath)) {
              const rawBytes = entries.get(img.zipPath);
              const mime = img.mime || zipApi.mimeFromFilename(img.zipPath);
              const dataUrl = sanitizeImageDataUrl(zipApi.bytesToDataUrl(rawBytes, mime));
              if (!dataUrl) return null;
              return { id: img.id || generateId('img'), dataUrl, sizeBytes: rawBytes.length };
            }
            return null;
          })
          .filter(Boolean);

      const hydrateAudios = (audios) =>
        (audios || [])
          .map((aud) => {
            if (aud?.dataUrl) return aud;
            if (aud?.zipPath && entries.has(aud.zipPath)) {
              const rawBytes = entries.get(aud.zipPath);
              const mime = aud.mime || zipApi.mimeFromFilename(aud.zipPath);
              const dataUrl = sanitizeAudioDataUrl(zipApi.bytesToDataUrl(rawBytes, mime));
              if (!dataUrl) return null;
              return {
                id: aud.id || generateId('aud'),
                name: aud.name || 'faixa.mp3',
                dataUrl,
                sizeBytes: rawBytes.length,
              };
            }
            return null;
          })
          .filter(Boolean);

      if (Array.isArray(parsed.posts)) {
        parsed.posts = parsed.posts.map((p) => ({
          ...p,
          imagens: hydrateImages(p.imagens),
          audios: hydrateAudios(p.audios),
        }));
      }
      if (Array.isArray(parsed.savedItems)) {
        parsed.savedItems = parsed.savedItems.map((item) => ({
          ...item,
          cards: (item.cards || []).map((c) => ({
            ...c,
            imagens: hydrateImages(c.imagens),
            audios: hydrateAudios(c.audios),
          })),
        }));
      }
    } else {
      parsed = JSON.parse(new TextDecoder('utf-8').decode(buf));
    }

    if (!parsed || (!Array.isArray(parsed.posts) && !Array.isArray(parsed.savedItems))) {
      return showToast('Arquivo de backup inválido.');
    }

    const migrated = migrateLoadedState(parsed);
    state.pendingImportData = {
      ...migrated,
      sortOrder: ['asc', 'desc', 'manual'].includes(parsed.sortOrder) ? parsed.sortOrder : 'desc',
      fileName: file.name,
    };
    state.importMode = 'merge';
    openImportModeModal();
  } catch {
    showToast('Não foi possível ler o arquivo de backup.');
  }
}

function openImportModeModal() {
  if (!state.pendingImportData) return;
  const { posts, threads, savedItems, fileName } = state.pendingImportData;
  els.importModeSummary.innerHTML = `
    <strong>${escapeHtml(fileName)}</strong><br />
    Encontrados: <strong>${posts.length}</strong> ${posts.length === 1 ? 'card' : 'cards'} ·
    <strong>${threads.length}</strong> ${threads.length === 1 ? 'sequência' : 'sequências'} ·
    <strong>${savedItems.length}</strong> ${savedItems.length === 1 ? 'item guardado' : 'itens guardados'}.
  `;
  updateImportModeUI();
  els.importModeBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:importMode');
}

function updateImportModeUI() {
  els.importModeGrid.querySelectorAll('[data-import-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.importMode === state.importMode);
  });
}

function closeImportModeModal(fromPopstate = false) {
  state.pendingImportData = null;
  els.importModeBackdrop.classList.add('hidden');
  popMobileLayer('modal:importMode', fromPopstate);
}

function resetUiFilters() {
  state.composerSelectedCardIds = [];
  state.composerThreadColorIndex = null;
  state.composerMapCoords = null;
  clearYouTubePreview('composer');
  clearMapPreview('composer');
  state.activeThreadId = null;
  state.activeStepPostId = null;
  state.openCardMenuPostId = null;
  state.boardTypeFilter = 'todos';
  state.boardConnectedOnly = false;
  state.expandedPosts.clear();
  state.playingYouTube.clear();
  state.loadedMaps.clear();
  state.searchQuery = '';
  state.timelineDateFrom = '';
  state.timelineDateTo = '';
  els.searchInput.value = '';
  setTimelineCalendarOpen(false);
  renderTimelineCalendar();
}

async function confirmPendingImport() {
  const incoming = state.pendingImportData;
  if (!incoming) return;

  if (state.importMode === 'replace') {
    state.posts = incoming.posts;
    state.threads = incoming.threads;
    state.savedItems = incoming.savedItems;
    state.trash = [];
    state.boardOrder = incoming.boardOrder || [];
    state.sortOrder = incoming.sortOrder || 'desc';
  } else {
    // adiciona apenas os itens que ainda nao existem pelo id
    const postIds = new Set(state.posts.map((p) => p.id));
    incoming.posts.forEach((p) => {
      if (!postIds.has(p.id)) {
        state.posts.push(p);
        postIds.add(p.id);
        if (state.sortOrder === 'manual') state.boardOrder.push(p.id);
      }
    });

    const threadIds = new Set(state.threads.map((t) => t.id));
    const usedInThread = new Set(state.threads.flatMap((t) => t.cardIds));
    incoming.threads.forEach((th) => {
      if (threadIds.has(th.id)) return;
      const available = th.cardIds.filter((id) => postIds.has(id) && !usedInThread.has(id));
      if (available.length >= 2) {
        available.forEach((id) => usedInThread.add(id));
        const colorIdx = getNextThreadColorIndex();
        state.threads.push(normalizeThread({ ...th, cardIds: available, colorIndex: colorIdx }, colorIdx));
      }
    });

    const savedIds = new Set(state.savedItems.map((s) => s.id));
    incoming.savedItems.forEach((item) => {
      if (!savedIds.has(item.id)) {
        state.savedItems.push(item);
        savedIds.add(item.id);
      }
    });
  }

  const modeLabel = state.importMode === 'replace' ? 'substituído' : 'mesclado';
  resetUiFilters();
  closeImportModeModal();
  await persistState();
  if (state.activeView === 'trash') setActiveView('board');
  else renderAll();
  showToast(`Backup ${modeLabel} com sucesso!`);
}


export {
  exportBackupZip,
  handleImportBackupFile,
  openImportModeModal,
  updateImportModeUI,
  closeImportModeModal,
  resetUiFilters,
  confirmPendingImport,
};
