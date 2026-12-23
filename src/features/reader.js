// leitor mobile em tela cheia (sequencias do Quadro e Guardados + Bottom Sheet de comentarios)
import { state, els } from '../state/store.js';
import { generateId, escapeHtml } from '../utils/sanitize.js';
import { renderMarkdownHtml, formatDateFull, getTypeLabel } from '../utils/format.js';
import { pushMobileLayer, popMobileLayer, showToast } from '../utils/viewport.js';
import { persistState } from '../services/db.js';
import { renderMapBlockHtml, renderYouTubeBlockHtml, stopYouTubeByPrefix } from '../services/media.js';
import { renderAudioPlaylistHtml } from '../services/audioPlayer.js';
import { getThreadById, getThreadColor, getThreadPostsChronological } from './threads.js';
import { renderRightSidebar } from './board.js';
import { renderSavedListView } from './saved.js';
import { renderAll } from '../ui/shell.js';

// devolve os cards e dados do leitor mobile conforme o modo ('thread' no Quadro ou 'saved' em Guardados)
function getMobileReaderPayload() {
  if (state.mobileReader.mode === 'thread') {
    const th = getThreadById(state.mobileReader.threadId);
    if (!th) return null;
    const cards = getThreadPostsChronological(th);
    if (!cards.length) return null;
    return {
      title: 'Sequência conectada',
      accent: getThreadColor(th),
      cards,
      thread: th,
      savedItem: null,
    };
  }
  if (state.mobileReader.mode === 'saved') {
    const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
    if (!item) return null;
    return {
      title: item.titulo || 'Item guardado',
      accent: els.html.getAttribute('data-theme') === 'light' ? '#254b58' : '#c8eef1',
      cards: item.cards || [],
      thread: null,
      savedItem: item,
    };
  }
  return null;
}

function renderMobileReaderSheet(savedItem) {
  if (!savedItem) return;
  const notes = savedItem.notas || [];
  els.readerSheetCount.textContent = String(notes.length);
  els.readerSheetHint.textContent = state.mobileReader.sheetOpen ? 'Arraste para baixo ↓' : 'Puxe para cima ↑';

  if (!notes.length) {
    els.readerSheetList.innerHTML =
      '<div class="reflection-empty">Nenhum comentário ainda. Escreva abaixo para registrar uma observação.</div>';
    return;
  }

  els.readerSheetList.innerHTML = [...notes]
    .reverse()
    .map(
      (note) => `
        <div class="reflection-item">
          <div class="reflection-item-head">
            <span class="reflection-item-date">Comentário em ${formatDateFull(note.criadoEm)}</span>
            <button type="button" class="saved-note-delete-btn" data-reader-del-note="${note.id}" title="Excluir comentário">Excluir</button>
          </div>
          <div class="reflection-item-text md-rendered">${renderMarkdownHtml(note.texto)}</div>
        </div>`
    )
    .join('');
}

function setReaderSheetOpen(open, fromPopstate = false) {
  const next = Boolean(open);
  if (state.mobileReader.sheetOpen === next) return;
  state.mobileReader.sheetOpen = next;
  els.readerCommentsSheet.classList.toggle('is-open', next);
  els.readerSheetBackdrop.classList.toggle('hidden', !next);
  els.readerSheetHandle.setAttribute('aria-expanded', String(next));
  els.readerSheetHint.textContent = next ? 'Arraste para baixo ↓' : 'Puxe para cima ↑';

  if (next) pushMobileLayer('sheet');
  else popMobileLayer('sheet', fromPopstate);
}

function renderMobileReader() {
  if (!state.mobileReader.open) return;
  const payload = getMobileReaderPayload();
  if (!payload || !payload.cards.length) return closeMobileReader();

  const total = payload.cards.length;
  state.mobileReader.index = Math.max(0, Math.min(total - 1, state.mobileReader.index));
  const card = payload.cards[state.mobileReader.index];
  const isSavedMode = state.mobileReader.mode === 'saved';

  els.mobileReaderOverlay.style.setProperty('--reader-accent', payload.accent);
  els.mobileReaderOverlay.classList.toggle('has-comments-sheet', isSavedMode);
  els.mobileReaderColorDot.style.background = payload.accent;
  els.mobileReaderTitle.textContent = payload.title;
  els.mobileReaderCounter.textContent = total > 1 ? `Passo ${state.mobileReader.index + 1} de ${total}` : 'Card completo';

  els.mobileReaderSaveBtn.classList.toggle('hidden', isSavedMode);
  els.mobileReaderMoreWrap.classList.toggle('hidden', !isSavedMode);
  els.readerCommentsSheet.classList.toggle('hidden', !isSavedMode);

  if (isSavedMode && payload.savedItem) {
    els.readerPinLabel.textContent = payload.savedItem.pinned ? 'Desafixar do topo' : 'Fixar no topo';
    renderMobileReaderSheet(payload.savedItem);
  }

  const isLyrics = card.tipo === 'letra';
  const isImage = card.tipo === 'imagem';
  const isMap = card.tipo === 'mapa';
  const images = card.imagens || [];
  const playPrefix = `reader:${state.mobileReader.index}`;

  let headerHtml = '';
  if (isLyrics && (card.artista || card.titulo)) {
    headerHtml = `<div class="music-mini-header">
      ${card.artista ? `<p class="music-band">${escapeHtml(card.artista)}</p>` : ''}
      ${card.titulo ? `<h3 class="music-title">${escapeHtml(card.titulo)}</h3>` : ''}
    </div>`;
  } else if (!isLyrics && card.titulo) {
    headerHtml = `<h3 class="post-card-title">${escapeHtml(card.titulo)}</h3>`;
  }

  const imagesHtml = images.length
    ? `<div class="post-images-grid count-${images.length}" data-reader-open-img="1">${images
        .map((img) => `<div class="post-image-item"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(card.titulo || 'Imagem')}" /></div>`)
        .join('')}</div>`
    : '';

  const rawText = isImage ? card.descricao : card.conteudo;
  const textHtml = rawText
    ? `<div class="post-content ${isLyrics ? 'lyrics-style ' : ''}md-rendered">${renderMarkdownHtml(
        rawText,
        isSavedMode ? {} : { interactivePostId: card.id }
      )}</div>`
    : '';

  els.mobileReaderCardHost.innerHTML = `
    <article class="reader-full-card">
      <div class="reader-full-card-top">
        <span class="type-badge ${card.tipo}">${getTypeLabel(card.tipo)}</span>
        <time class="post-time">${formatDateFull(card.criadoEm)}</time>
      </div>
      ${headerHtml}
      ${isMap ? renderMapBlockHtml(card.endereco, `${playPrefix}:${card.id}`, false, card.coordenadas) : ''}
      ${isLyrics && card.audios?.length ? renderAudioPlaylistHtml(card.audios, `${playPrefix}:${card.id}`) : ''}
      ${isLyrics && card.youtubeUrl ? renderYouTubeBlockHtml(card.youtubeUrl, `${playPrefix}:${card.id}`) : ''}
      ${imagesHtml}
      ${textHtml}
    </article>
  `;

  els.mobileReaderPrevBtn.classList.toggle('hidden', total <= 1);
  els.mobileReaderNextBtn.classList.toggle('hidden', total <= 1);
  els.mobileReaderPrevBtn.disabled = state.mobileReader.index <= 0;
  els.mobileReaderNextBtn.disabled = state.mobileReader.index >= total - 1;

  els.mobileReaderDots.classList.toggle('hidden', total <= 1);
  els.mobileReaderDots.innerHTML =
    total > 1
      ? payload.cards
          .map((_, i) => `<button type="button" class="reader-dot ${i === state.mobileReader.index ? 'active' : ''}" data-reader-dot="${i}" aria-label="Ir para passo ${i + 1}"></button>`)
          .join('')
      : '';
}

function openMobileReader({ mode, threadId = null, savedItemId = null, startPostId = null }) {
  state.mobileReader.open = true;
  state.mobileReader.mode = mode;
  state.mobileReader.threadId = threadId;
  state.mobileReader.savedItemId = savedItemId;
  state.mobileReader.sheetOpen = false;
  state.mobileReader.index = 0;

  if (mode === 'thread' && startPostId) {
    const th = getThreadById(threadId);
    const chain = getThreadPostsChronological(th);
    const foundIdx = chain.findIndex((p) => p.id === startPostId);
    if (foundIdx >= 0) state.mobileReader.index = foundIdx;
  }

  els.mobileReaderMoreMenu.classList.add('hidden');
  els.mobileReaderRenameRow.classList.add('hidden');
  els.readerCommentsSheet.classList.remove('is-open');
  els.readerSheetBackdrop.classList.add('hidden');
  els.readerSheetInput.value = '';

  renderMobileReader();
  els.mobileReaderOverlay.classList.remove('hidden');
  pushMobileLayer('reader');
}

function closeMobileReader(fromPopstate = false) {
  if (!state.mobileReader.open) return;
  if (state.mobileReader.sheetOpen) setReaderSheetOpen(false, fromPopstate);
  stopYouTubeByPrefix('reader');
  state.mobileReader.open = false;
  state.mobileReader.mode = null;
  state.mobileReader.threadId = null;
  state.mobileReader.savedItemId = null;
  els.mobileReaderMoreMenu.classList.add('hidden');
  els.mobileReaderRenameRow.classList.add('hidden');
  els.mobileReaderCardHost.innerHTML = '';
  els.mobileReaderOverlay.classList.add('hidden');
  popMobileLayer('reader', fromPopstate);
}

function stepMobileReader(delta) {
  if (!state.mobileReader.open) return;
  const payload = getMobileReaderPayload();
  if (!payload || payload.cards.length <= 1) return;
  const next = state.mobileReader.index + delta;
  if (next < 0 || next >= payload.cards.length) return;
  stopYouTubeByPrefix('reader');
  state.mobileReader.index = next;
  renderMobileReader();
  els.mobileReaderCardViewport.scrollTop = 0;
}

async function saveReaderSheetComment() {
  const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
  if (!item) return;
  const texto = els.readerSheetInput.value.trim();
  if (!texto) {
    showToast('Escreva um comentário antes de salvar.');
    return els.readerSheetInput.focus();
  }
  item.notas = Array.isArray(item.notas) ? item.notas : [];
  item.notas.push({ id: generateId('note'), texto, criadoEm: new Date().toISOString() });
  els.readerSheetInput.value = '';
  await persistState();
  renderMobileReaderSheet(item);
  renderSavedListView();
  renderRightSidebar();
  showToast('Comentário salvo!');
}

async function deleteReaderSheetComment(noteId) {
  const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
  if (!item) return;
  item.notas = (item.notas || []).filter((n) => n.id !== noteId);
  await persistState();
  renderMobileReaderSheet(item);
  renderSavedListView();
  renderRightSidebar();
  showToast('Comentário removido.');
}


export {
  getMobileReaderPayload,
  renderMobileReaderSheet,
  setReaderSheetOpen,
  renderMobileReader,
  openMobileReader,
  closeMobileReader,
  stepMobileReader,
  saveReaderSheetComment,
  deleteReaderSheetComment,
};
