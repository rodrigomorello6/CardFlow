// dock inferior, criacao/edicao de cards, box de ligacoes e modal seletor de cards
import { THREAD_PALETTE } from '../state/constants.js';
import { state, els } from '../state/store.js';
import {
  generateId,
  escapeHtml,
  normalizeSearchText,
  sanitizeCoords,
  compressImageFile,
  readAudioFile,
} from '../utils/sanitize.js';
import {
  formatDateShort,
  formatDateFull,
  getDateSearchTokens,
  getTypeLabel,
  stripMdPlain,
  getPostSummary,
} from '../utils/format.js';
import {
  isLandscapePhone,
  isMobileViewport,
  canDragCardsToLinkBox,
  pushMobileLayer,
  popMobileLayer,
  showToast,
} from '../utils/viewport.js';
import { persistState } from '../services/db.js';
import {
  extractYouTubeId,
  renderMapBlockHtml,
  clearYouTubePreview,
  renderYouTubePreview,
  clearMapPreview,
  renderMapPreview,
  stopYouTubeByPrefix,
} from '../services/media.js';
import {
  getThreadById,
  getThreadForPost,
  getThreadColor,
  getNextThreadColorIndex,
  getThreadPostsChronological,
  getSavedItemsContainingPost,
  cleanStaleThreads,
  sortPostsForBoard,
  mergeCardsIntoThread,
} from './threads.js';
import { applyBoardZoomColumns, activateThreadAtCard, renderBoard, drawFlowLines, renderRightSidebar } from './board.js';
import { movePostToTrash } from './trash.js';
import { openConfirmDialog, renderAll } from '../ui/shell.js';

// controle do dock no PC (expandido lado a lado ou recolhido na barra compacta)
function setDesktopDockCollapsed(collapsed, focusInput = false) {
  state.desktopDockCollapsed = Boolean(collapsed);
  if (isMobileViewport()) return;
  els.composerCard.classList.remove('is-hub');
  els.composerCard.classList.toggle('is-desktop-collapsed', state.desktopDockCollapsed);
  els.desktopCollapsedBar.classList.toggle('hidden', !state.desktopDockCollapsed);
  els.dockPanelsGrid.classList.toggle('hidden', state.desktopDockCollapsed);
  els.dockCreatePanel.classList.remove('hidden');
  els.dockLinkPanel.classList.remove('hidden');

  if (state.desktopDockCollapsed && state.ytPreviewPlaying.composer) {
    state.ytPreviewPlaying.composer = false;
    renderYouTubePreview('composer');
  }
  if (!state.desktopDockCollapsed) {
    renderDockLinkColorSwatches();
    renderComposerThreadChips();
    if (focusInput) requestAnimationFrame(() => els.postContentInput.focus());
  }
  if (state.activeView === 'board') renderBoard();
  if (state.activeThreadId && state.activeView === 'board') {
    requestAnimationFrame(() => drawFlowLines());
  }
}

let lastViewportIsMobile = null;

function syncDockForViewport(force = false) {
  const mobile = isMobileViewport();
  const landscapePhone = isLandscapePhone();
  els.html.classList.toggle('is-mobile-layout', mobile);
  els.html.classList.toggle('is-landscape-phone', landscapePhone);
  applyBoardZoomColumns(false);

  if (!force && lastViewportIsMobile === mobile) return;
  lastViewportIsMobile = mobile;

  if (mobile) {
    els.composerCard.classList.remove('is-desktop-collapsed');
    els.desktopCollapsedBar.classList.add('hidden');
    els.dockPanelsGrid.classList.remove('hidden');
    setDockMode(state.dockMode, false, true);
  } else {
    setDesktopDockCollapsed(state.desktopDockCollapsed, false);
  }
}


// retorna o indice de cor ativo na box de ligacoes
function getComposerLinkColorIndex() {
  if (state.composerThreadColorIndex !== null) {
    return Math.abs(Math.floor(state.composerThreadColorIndex)) % THREAD_PALETTE.length;
  }
  return getNextThreadColorIndex();
}

function getComposerLinkColorHex() {
  const entry = THREAD_PALETTE[getComposerLinkColorIndex()];
  const isLight = els.html.getAttribute('data-theme') === 'light';
  return isLight ? entry.light : entry.dark;
}

function renderDockLinkColorSwatches() {
  const isLight = els.html.getAttribute('data-theme') === 'light';
  const selectedIdx = getComposerLinkColorIndex();
  const activeEntry = THREAD_PALETTE[selectedIdx];
  const activeHex = isLight ? activeEntry.light : activeEntry.dark;

  els.dockLinkColorName.textContent = activeEntry.name;
  els.linkPanelFlowDot.style.background = activeHex;
  els.createLinkedDot.style.background = activeHex;

  els.dockLinkColorSwatches.innerHTML = THREAD_PALETTE.map((entry, idx) => {
    const hex = isLight ? entry.light : entry.dark;
    const isActive = idx === selectedIdx;
    return `<button
      type="button"
      class="picker-color-swatch ${isActive ? 'active' : ''}"
      style="--swatch-color:${hex};"
      data-dock-color-idx="${idx}"
      role="radio"
      aria-checked="${isActive}"
      title="${escapeHtml(entry.name)}"
      aria-label="Cor ${escapeHtml(entry.name)}"
    >${isActive ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : ''}</button>`;
  }).join('');
}

function setDockHubOpen(open) {
  state.dockHubOpen = Boolean(open);
  els.dockHub.classList.toggle('is-open', state.dockHubOpen);
  els.dockCenterOrb.setAttribute('aria-expanded', String(state.dockHubOpen));
}

// alterna o rodape no mobile entre o botao central ('hub'), box de criar card ('create') e box de ligacoes ('link')
function setDockMode(mode, focusInput = false, fromPopstate = false) {
  if (!isMobileViewport()) {
    return setDesktopDockCollapsed(mode === 'hub', focusInput);
  }

  const prevMode = state.dockMode;
  state.dockMode = ['hub', 'create', 'link'].includes(mode) ? mode : 'hub';

  const isHub = state.dockMode === 'hub';
  const isCreate = state.dockMode === 'create';
  const isLink = state.dockMode === 'link';

  els.composerCard.classList.toggle('is-hub', isHub);
  els.dockHub.classList.toggle('hidden', !isHub);
  els.dockCreatePanel.classList.toggle('hidden', !isCreate);
  els.dockLinkPanel.classList.toggle('hidden', !isLink);

  if (!isHub) {
    setDockHubOpen(false);
    if (prevMode === 'hub') pushMobileLayer('dock');
  } else if (prevMode !== 'hub') {
    popMobileLayer('dock', fromPopstate);
  }

  if (!isCreate && state.ytPreviewPlaying.composer) {
    state.ytPreviewPlaying.composer = false;
    renderYouTubePreview('composer');
  }
  if (isLink) {
    renderDockLinkColorSwatches();
    renderComposerThreadChips();
  }

  updateDockSummary();

  if ((prevMode === 'link') !== isLink && state.activeView === 'board') {
    renderBoard();
  }

  if (isCreate && focusInput) {
    requestAnimationFrame(() => els.postContentInput.focus());
  }
  if (state.activeThreadId && state.activeView === 'board') {
    requestAnimationFrame(() => drawFlowLines());
  }
}

function updateDockSummary() {
  const count = state.composerSelectedCardIds.length;
  els.dockHubLinkBadge.textContent = String(count);
  els.dockHubLinkBadge.classList.toggle('hidden', count === 0);
  els.createLinkCountBadge.textContent = String(count);
  els.createLinkCountBadge.classList.toggle('hidden', count === 0);
  els.desktopCollapsedLinkCount.textContent = String(count);
  els.desktopCollapsedLinkCount.classList.toggle('hidden', count === 0);

  els.createLinkedBanner.classList.toggle('hidden', count === 0);
  if (count > 0) {
    els.createLinkedDot.style.background = getComposerLinkColorHex();
    els.createLinkedText.textContent =
      count === 1
        ? 'Ao publicar, este card será ligado ao card na box de ligações.'
        : `Ao publicar, este card entrará no final da sequência de ${count} cards da box.`;
  }
}

// liga imediatamente os cards que estao na box seguindo exatamente a ordem 1 -> 2 -> 3
async function applyComposerLinksNow() {
  const ids = state.composerSelectedCardIds.filter((id) => state.posts.some((p) => p.id === id));
  if (ids.length < 2) {
    return showToast('Arraste pelo menos 2 cards para a box para ligar com um fio.');
  }
  const colorIdx = getComposerLinkColorIndex();
  const th = mergeCardsIntoThread(ids, null, colorIdx, true);
  state.composerSelectedCardIds = [];
  state.composerThreadColorIndex = null;
  await persistState();
  renderComposerThreadChips();
  if (th) {
    activateThreadAtCard(th.id, ids[0], true);
    showToast(`Fio ligado na ordem exata (${ids.length} cards)!`);
  } else {
    renderAll();
  }
}

// monta uma miniatura leve do card dentro da box de ligacoes (sem iframes pesados)
function renderLinkMiniCardHtml(post, idx, colorHex) {
  const typeLabel = getTypeLabel(post.tipo);
  let bodyHtml = '';

  if (post.tipo === 'imagem' && post.imagens?.length) {
    const cover = post.imagens[0];
    bodyHtml = `
      <div class="link-mini-thumb-wrap">
        <img class="link-mini-thumb" src="${escapeHtml(cover.dataUrl)}" alt="${escapeHtml(post.titulo || 'Imagem')}" loading="lazy" />
      </div>
      ${post.titulo ? `<div class="link-mini-title">${escapeHtml(post.titulo)}</div>` : ''}
    `;
  } else if (post.tipo === 'letra') {
    const title = post.titulo || post.artista || (post.audios?.[0]?.name) || 'Música';
    const sub = post.artista && post.titulo ? post.artista : '';
    const extra = post.audios?.length
      ? `♪ ${post.audios.length} ${post.audios.length === 1 ? 'faixa' : 'faixas'}`
      : post.youtubeUrl
        ? '▶ YouTube'
        : stripMdPlain(post.conteudo || '').slice(0, 42);
    bodyHtml = `
      <div class="link-mini-title">${escapeHtml(title)}</div>
      ${sub ? `<div class="link-mini-sub">${escapeHtml(sub)}</div>` : ''}
      ${extra ? `<div class="link-mini-excerpt">${escapeHtml(extra)}</div>` : ''}
    `;
  } else if (post.tipo === 'mapa') {
    const title = post.titulo || post.endereco || 'Local';
    const addr = post.titulo && post.endereco ? post.endereco : stripMdPlain(post.conteudo || '').slice(0, 44);
    bodyHtml = `
      <div class="link-mini-title">${escapeHtml(title)}</div>
      ${addr ? `<div class="link-mini-excerpt">📍 ${escapeHtml(addr)}</div>` : ''}
    `;
  } else {
    const title = post.titulo || '';
    const excerpt = stripMdPlain(post.conteudo || '').slice(0, 56);
    bodyHtml = `
      ${title ? `<div class="link-mini-title">${escapeHtml(title)}</div>` : ''}
      ${excerpt ? `<div class="link-mini-excerpt">${escapeHtml(excerpt)}</div>` : ''}
    `;
  }

  return `
    <div class="link-mini-card is-ordered-chip" style="--chip-color:${colorHex};" draggable="true" data-link-chip-id="${post.id}" title="Arraste para reordenar · ${escapeHtml(getPostSummary(post))}">
      <div class="link-mini-top">
        <span class="link-chip-order">${idx + 1}</span>
        <span class="link-mini-type type-badge ${post.tipo}">${escapeHtml(typeLabel)}</span>
        <button type="button" class="link-mini-remove" data-remove-composer-link="${post.id}" title="Tirar da amarração" aria-label="Tirar card da amarração">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 6 6 18" /><path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
      <div class="link-mini-body">${bodyHtml}</div>
    </div>
  `;
}

// barra inferior de ligacoes: exibe miniaturas dos cards na ordem exata (Miniatura 1 -> Miniatura 2 -> Miniatura 3)
function renderComposerThreadChips() {
  state.composerSelectedCardIds = state.composerSelectedCardIds.filter((id) =>
    state.posts.some((p) => p.id === id)
  );

  const colorHex = getComposerLinkColorHex();
  const selectedPosts = state.composerSelectedCardIds
    .map((id) => state.posts.find((p) => p.id === id))
    .filter(Boolean);

  if (!selectedPosts.length) {
    els.composerSelectedChips.innerHTML = `<span class="composer-thread-empty">Arraste cards do Quadro para cá na ordem do fio — ou clique em <strong>Escolher na lista</strong>.</span>`;
    els.openComposerPickerLabel.textContent = 'Escolher na lista';
    els.composerLinksHint.textContent = 'Arraste cards do Quadro para cá (funciona mesmo com Ordem fixa)';
  } else {
    els.composerSelectedChips.innerHTML = selectedPosts
      .map(
        (p, idx) => `
        ${idx > 0 ? `<span class="link-mini-arrow" style="color:${colorHex};" aria-hidden="true">→</span>` : ''}
        ${renderLinkMiniCardHtml(p, idx, colorHex)}`
      )
      .join('');
    els.openComposerPickerLabel.textContent = `Escolher na lista (${selectedPosts.length})`;
    els.composerLinksHint.textContent =
      selectedPosts.length === 1
        ? 'Arraste mais 1 card para ligar o fio (ou publique um novo card ao lado)'
        : `Ordem do fio: 1 → ${selectedPosts.length} (arraste as miniaturas para reordenar)`;
  }

  els.applyLinkNowBtn.disabled = selectedPosts.length < 2;
  els.clearLinkBoxBtn.classList.toggle('hidden', selectedPosts.length === 0);
  els.createCardWithLinkBtn.classList.toggle('hidden', selectedPosts.length === 0);
  renderDockLinkColorSwatches();
  updateDockSummary();
}

// devolve os elementos de YouTube e Mapa para o compositor ou para o modal de edicao

function setComposerType(type) {
  state.composerType = type;
  els.typeTabs.forEach((tab) => {
    const active = tab.dataset.type === type;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  const isMusica = type === 'letra';
  const isMapa = type === 'mapa';
  els.composerArtistField.classList.toggle('hidden', !isMusica);
  els.composerYoutubeBlock.classList.toggle('hidden', !isMusica);
  els.composerMapBlock.classList.toggle('hidden', !isMapa);
  els.composerImageTools.classList.toggle('hidden', type !== 'imagem');
  els.composerMdToolbar.classList.remove('hidden');

  // ao sair do modo musica, desmonta o player de previa para nao deixar som tocando escondido
  if (!isMusica && state.ytPreviewPlaying.composer) {
    state.ytPreviewPlaying.composer = false;
    renderYouTubePreview('composer');
  } else if (isMusica) {
    renderYouTubePreview('composer');
  }
  if (!isMapa) {
    els.composerMapSuggestions.classList.add('hidden');
  } else if (els.mapAddressInput.value.trim() || state.composerMapCoords) {
    renderMapPreview('composer');
  }

  renderImagePreviews();
  updateDockSummary();

  const placeholders = {
    nota: ['Título (opcional)', 'Título (opcional)', 'Escreva sua nota, lista ou lembrete... (Ctrl+Enter para publicar)'],
    letra: ['Título da música (opcional)', 'Nome da música', 'Conteúdo (letra da música)...'],
    mapa: ['Título do local (opcional)', 'Ex: Café preferido, Ponto de encontro...', 'Conteúdo / lembrete sobre este lugar...'],
    imagem: ['Título da imagem (opcional)', 'Título da imagem (opcional)', 'Descrição da imagem (opcional — aparece ao clicar no card)...'],
  };
  const [titleLabel, titlePh, bodyPh] = placeholders[type] || placeholders.nota;
  els.composerTitleLabel.textContent = titleLabel;
  els.postTitleInput.placeholder = titlePh;
  els.postContentInput.placeholder = bodyPh;
}

async function addImageFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') || /\.gif$/i.test(f.name || ''));
  if (!files.length) return;
  if (state.composerType !== 'imagem') setComposerType('imagem');

  for (const file of files) {
    if (state.pendingImages.length >= 4) {
      showToast('Limite de 4 imagens/GIFs por card atingido.');
      break;
    }
    try {
      state.pendingImages.push(await compressImageFile(file));
    } catch (err) {
      showToast(err?.message || 'Erro ao processar imagem.');
    }
  }
  renderImagePreviews();
}

function renderComposerAudioList() {
  if (!state.pendingAudios.length) {
    els.composerAudioList.classList.add('hidden');
    els.composerAudioList.innerHTML = '';
    return;
  }
  els.composerAudioList.classList.remove('hidden');
  els.composerAudioList.innerHTML = state.pendingAudios
    .map(
      (a, idx) => `
      <div class="composer-audio-item">
        <span class="composer-audio-num">${idx + 1}.</span>
        <span class="composer-audio-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>
        <button type="button" class="composer-audio-remove" data-remove-composer-audio="${escapeHtml(a.id)}" title="Remover faixa" aria-label="Remover faixa">&times;</button>
      </div>`
    )
    .join('');
}

async function addComposerAudioFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  if (state.composerType !== 'letra') setComposerType('letra');

  for (const file of files) {
    if (state.pendingAudios.length >= 12) {
      showToast('Limite de 12 músicas por playlist atingido.');
      break;
    }
    try {
      state.pendingAudios.push(await readAudioFile(file));
    } catch (err) {
      showToast(err?.message || 'Erro ao anexar áudio.');
    }
  }
  renderComposerAudioList();
}

function renderEditAudioList() {
  if (!state.editAudiosDraft.length) {
    els.editAudioList.classList.add('hidden');
    els.editAudioList.innerHTML = '';
    return;
  }
  els.editAudioList.classList.remove('hidden');
  els.editAudioList.innerHTML = state.editAudiosDraft
    .map(
      (a, idx) => `
      <div class="composer-audio-item">
        <span class="composer-audio-num">${idx + 1}.</span>
        <span class="composer-audio-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>
        <button type="button" class="composer-audio-remove" data-remove-edit-audio="${escapeHtml(a.id)}" title="Remover faixa" aria-label="Remover faixa">&times;</button>
      </div>`
    )
    .join('');
}

async function addEditAudioFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  for (const file of files) {
    if (state.editAudiosDraft.length >= 12) {
      showToast('Limite de 12 músicas por playlist atingido.');
      break;
    }
    try {
      state.editAudiosDraft.push(await readAudioFile(file));
    } catch (err) {
      showToast(err?.message || 'Erro ao anexar áudio.');
    }
  }
  renderEditAudioList();
}

function renderImagePreviews() {
  if (state.composerType !== 'imagem' || !state.pendingImages.length) {
    els.imagePreviewGrid.classList.add('hidden');
    els.imagePreviewGrid.innerHTML = '';
    return;
  }
  els.imagePreviewGrid.classList.remove('hidden');
  els.imagePreviewGrid.innerHTML = state.pendingImages
    .map(
      (img) => `<div class="preview-item">
        <img src="${escapeHtml(img.dataUrl)}" alt="Prévia" />
        <button type="button" class="preview-remove" data-remove-img="${escapeHtml(img.id)}" aria-label="Remover">&times;</button>
      </div>`
    )
    .join('');
}

// junta os cards escolhidos em uma sequencia existente ou cria uma nova com a cor selecionada


async function publishPost() {
  const tipo = state.composerType;
  const titulo = els.postTitleInput.value.trim();
  const artista = els.musicArtistInput.value.trim();
  const youtubeUrl = els.musicYoutubeInput.value.trim();
  const endereco = els.mapAddressInput.value.trim();
  const rawBody = els.postContentInput.value.trim();
  const imagens = [...state.pendingImages];
  const audios = [...state.pendingAudios];

  if (tipo === 'mapa' && !endereco) {
    showToast('Digite um endereço ou local para publicar o mapa.');
    return els.mapAddressInput.focus();
  }
  if (tipo === 'letra' && youtubeUrl && !extractYouTubeId(youtubeUrl)) {
    showToast('Link do YouTube inválido. Use um link youtube.com ou youtu.be.');
    return els.musicYoutubeInput.focus();
  }
  if (tipo === 'nota' && !rawBody && !titulo) {
    showToast('Informe o conteúdo antes de publicar.');
    return els.postContentInput.focus();
  }
  if (tipo === 'letra' && !rawBody && !titulo && !youtubeUrl && !audios.length) {
    showToast('Informe a letra, o título, um link do YouTube ou anexe músicas.');
    return els.postContentInput.focus();
  }
  if (tipo === 'imagem' && !imagens.length) {
    return showToast('Cole uma imagem/GIF (Ctrl+V) ou clique em "Anexar" para adicionar.');
  }

  const nowIso = new Date().toISOString();
  const newPost = {
    id: generateId('post'),
    tipo,
    titulo,
    artista: tipo === 'letra' ? artista : '',
    youtubeUrl: tipo === 'letra' ? youtubeUrl : '',
    endereco: tipo === 'mapa' ? endereco : '',
    coordenadas: tipo === 'mapa' ? sanitizeCoords(state.composerMapCoords) : null,
    conteudo: tipo === 'imagem' ? '' : rawBody,
    descricao: tipo === 'imagem' ? rawBody : '',
    imagens: tipo === 'imagem' ? imagens : [],
    audios: tipo === 'letra' ? audios : [],
    criadoEm: nowIso,
    atualizadoEm: nowIso,
  };

  state.posts.unshift(newPost);
  if (state.sortOrder === 'manual') state.boardOrder.unshift(newPost.id);

  const thread =
    state.composerSelectedCardIds.length > 0
      ? mergeCardsIntoThread([...state.composerSelectedCardIds, newPost.id], null, state.composerThreadColorIndex, true)
      : null;

  els.postTitleInput.value = '';
  els.musicArtistInput.value = '';
  els.musicYoutubeInput.value = '';
  els.mapAddressInput.value = '';
  els.postContentInput.value = '';
  state.composerMapCoords = null;
  state.pendingImages = [];
  state.pendingAudios = [];
  state.composerSelectedCardIds = [];
  state.composerThreadColorIndex = null;

  clearYouTubePreview('composer');
  clearMapPreview('composer');
  renderImagePreviews();
  renderComposerAudioList();
  renderComposerThreadChips();
  await persistState();

  if (thread) {
    activateThreadAtCard(thread.id, newPost.id, true);
    showToast('Card publicado e conectado à sequência!');
  } else {
    renderAll();
    showToast('Card publicado!');
  }
}

// renderiza as 7 bolinhas de cor para o usuario escolher a cor da linha da sequencia
function renderPickerColorSwatches() {
  const isLight = els.html.getAttribute('data-theme') === 'light';
  const selectedIdx = Math.abs(Math.floor(state.pickerColorIndex || 0)) % THREAD_PALETTE.length;
  const activeEntry = THREAD_PALETTE[selectedIdx];
  els.pickerColorName.textContent = activeEntry.name;

  els.pickerColorSwatches.innerHTML = THREAD_PALETTE.map((entry, idx) => {
    const hex = isLight ? entry.light : entry.dark;
    const isActive = idx === selectedIdx;
    return `<button
      type="button"
      class="picker-color-swatch ${isActive ? 'active' : ''}"
      style="--swatch-color:${hex};"
      data-picker-color-idx="${idx}"
      role="radio"
      aria-checked="${isActive}"
      title="${escapeHtml(entry.name)}"
      aria-label="Cor ${escapeHtml(entry.name)}"
    >${isActive ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' : ''}</button>`;
  }).join('');
}

// modal seletor para conectar varios cards em uma sequencia
function openPostPicker(mode, options = {}) {
  state.pickerContext = { mode, ...options };
  state.pickerFilter = 'todos';
  state.pickerDraftIds = new Set();

  if (mode === 'composer') {
    state.composerSelectedCardIds.forEach((id) => state.pickerDraftIds.add(id));
    state.pickerColorIndex =
      state.composerThreadColorIndex !== null ? state.composerThreadColorIndex : getNextThreadColorIndex();
    els.pickerModalTitle.textContent = 'Conectar novo card a cards existentes';
    els.pickerModalSubtitle.textContent = 'Marque os cards e escolha a cor da linha — eles serão ligados por ordem de data';
  } else if (mode === 'editThread') {
    const th = getThreadById(options.threadId);
    if (!th) return;
    th.cardIds.forEach((id) => state.pickerDraftIds.add(id));
    state.pickerColorIndex = th.colorIndex;
    els.pickerModalTitle.textContent = 'Editar cards e cor desta sequência';
    els.pickerModalSubtitle.textContent = 'Adicione ou remova cards e troque a cor da linha livremente';
  } else if (mode === 'startFromCard') {
    const existing = getThreadForPost(options.seedPostId);
    if (existing) {
      state.pickerContext = { mode: 'editThread', threadId: existing.id };
      existing.cardIds.forEach((id) => state.pickerDraftIds.add(id));
      state.pickerColorIndex = existing.colorIndex;
      els.pickerModalTitle.textContent = 'Editar cards e cor desta sequência';
      els.pickerModalSubtitle.textContent = 'Adicione ou remova cards e troque a cor da linha livremente';
    } else {
      state.pickerDraftIds.add(options.seedPostId);
      state.pickerColorIndex = getNextThreadColorIndex();
      els.pickerModalTitle.textContent = 'Criar sequência a partir deste card';
      els.pickerModalSubtitle.textContent = 'Marque outros cards e escolha a cor da linha desta sequência';
    }
  }

  els.pickerSearchInput.value = '';
  updatePickerFilterUI();
  renderPickerColorSwatches();
  renderPickerList();
  els.pickerModalBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:picker');
  els.pickerSearchInput.focus();
}

function closePostPicker(fromPopstate = false) {
  state.pickerContext = null;
  state.pickerDraftIds.clear();
  els.pickerModalBackdrop.classList.add('hidden');
  popMobileLayer('modal:picker', fromPopstate);
}

function updatePickerFilterUI() {
  els.pickerFilterBar.querySelectorAll('.picker-filter-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pickerFilter === state.pickerFilter);
  });
  const placeholders = {
    texto: 'Buscar palavras no texto ou data...',
    musica: 'Buscar banda, música, trecho da letra ou data...',
    imagens: 'Buscar imagens por título, descrição ou data...',
    mapa: 'Buscar por endereço, local, título ou data...',
    todos: 'Pesquisar por data (ex: 21/12), título, banda, endereço ou trecho...',
  };
  els.pickerSearchInput.placeholder = placeholders[state.pickerFilter] || placeholders.todos;
}

function matchesPickerFilterAndQuery(post, filter, q) {
  const hasImages = post.tipo === 'imagem' || (post.imagens && post.imagens.length > 0);
  if (filter === 'texto' && post.tipo !== 'nota') return false;
  if (filter === 'musica' && post.tipo !== 'letra') return false;
  if (filter === 'imagens' && !hasImages) return false;
  if (filter === 'mapa' && post.tipo !== 'mapa') return false;
  if (!q) return true;

  const dateTokens = getDateSearchTokens(post.criadoEm);
  const fieldsByFilter = {
    texto: [post.titulo, post.conteudo, dateTokens],
    musica: [post.artista, post.titulo, post.conteudo, dateTokens],
    imagens: [post.titulo, post.descricao, dateTokens],
    mapa: [post.endereco, post.titulo, post.conteudo, dateTokens],
    todos: [post.titulo, post.artista, post.endereco, post.conteudo, post.descricao, dateTokens],
  };
  const hay = normalizeSearchText((fieldsByFilter[filter] || fieldsByFilter.todos).join(' '));
  return q.split(/\s+/).filter(Boolean).every((term) => hay.includes(term));
}

function isCardPinnedInPicker(postId) {
  return state.pickerContext?.mode === 'startFromCard' && postId === state.pickerContext.seedPostId;
}

function renderPickerList() {
  if (!state.pickerContext) return;
  const q = normalizeSearchText(els.pickerSearchInput.value.trim());
  const allPosts = [...state.posts].sort((a, b) => new Date(b.criadoEm) - new Date(a.criadoEm));

  els.pickerCountTodos.textContent = allPosts.length;
  els.pickerCountTexto.textContent = allPosts.filter((p) => p.tipo === 'nota').length;
  els.pickerCountMusica.textContent = allPosts.filter((p) => p.tipo === 'letra').length;
  els.pickerCountImagens.textContent = allPosts.filter((p) => p.tipo === 'imagem' || p.imagens?.length).length;
  els.pickerCountMapa.textContent = allPosts.filter((p) => p.tipo === 'mapa').length;

  const count = state.pickerDraftIds.size;
  els.pickerSelectedSummary.classList.toggle('hidden', count === 0);
  els.pickerSelectedSummary.innerHTML = count
    ? `<strong>${count} ${count === 1 ? 'card marcado' : 'cards marcados'}</strong> <span>· serão ligados automaticamente da data mais antiga para a mais recente</span>`
    : '';

  const posts = allPosts.filter((p) => matchesPickerFilterAndQuery(p, state.pickerFilter, q));
  if (!posts.length) {
    els.pickerList.innerHTML = `<div class="picker-empty">Nenhum card encontrado com essa busca e filtro.</div>`;
    return;
  }

  els.pickerList.innerHTML = posts
    .map((post) => {
      const isSelected = state.pickerDraftIds.has(post.id);
      const pinned = isCardPinnedInPicker(post.id);
      const images = post.imagens || [];
      const imgHtml = images.length
        ? `<div class="picker-card-image-wrap"><img class="picker-card-image" src="${escapeHtml(images[0].dataUrl)}" alt="${escapeHtml(post.titulo || 'Imagem')}" />${images.length > 1 ? `<span class="picker-image-badge">+${images.length - 1}</span>` : ''}</div>`
        : '';

      let headerHtml = '';
      if (post.tipo === 'letra' && (post.artista || post.titulo)) {
        headerHtml = `<div class="music-mini-header">${post.artista ? `<p class="music-band">${escapeHtml(post.artista)}</p>` : ''}${post.titulo ? `<h3 class="music-title">${escapeHtml(post.titulo)}</h3>` : ''}</div>`;
      } else if (post.tipo !== 'letra' && post.titulo) {
        headerHtml = `<h3 class="post-card-title">${escapeHtml(post.titulo)}</h3>`;
      }

      const textBody = post.tipo === 'imagem' ? post.descricao : post.conteudo;
      const btnLabel = pinned ? 'Card de origem' : isSelected ? '✓ Selecionado' : 'Selecionar';

      return `
        <article class="picker-card ${isSelected ? 'is-selected' : ''}" data-pick-post-id="${post.id}">
          <div class="picker-card-top">
            <div class="picker-card-meta">
              <span class="type-badge ${post.tipo}">${getTypeLabel(post.tipo)}</span>
              <span class="picker-card-date">${formatDateFull(post.criadoEm)}</span>
            </div>
            <button type="button" class="picker-select-btn" data-pick-post-id="${post.id}">${btnLabel}</button>
          </div>
          ${headerHtml}
          ${post.tipo === 'mapa' ? renderMapBlockHtml(post.endereco, '', true, post.coordenadas) : ''}
          ${imgHtml}
          ${textBody ? `<div class="picker-card-content ${post.tipo === 'letra' ? 'lyrics-style' : ''}">${escapeHtml(stripMdPlain(textBody))}</div>` : ''}
        </article>
      `;
    })
    .join('');
}

function togglePickerCard(postId) {
  if (!state.pickerContext) return;
  if (state.pickerDraftIds.has(postId)) {
    if (isCardPinnedInPicker(postId)) return showToast('Este é o card de origem da sequência.');
    state.pickerDraftIds.delete(postId);
  } else {
    state.pickerDraftIds.add(postId);
  }
  renderPickerList();
}

async function confirmPickerSelection() {
  if (!state.pickerContext) return;
  const { mode, threadId, seedPostId } = state.pickerContext;
  const chosen = [...state.pickerDraftIds];

  if (mode === 'composer') {
    state.composerSelectedCardIds = chosen;
    state.composerThreadColorIndex = chosen.length > 0 ? state.pickerColorIndex : null;
    renderComposerThreadChips();
    if (canDragCardsToLinkBox()) renderBoard();
    return closePostPicker();
  }

  if (mode === 'startFromCard') {
    if (chosen.length < 2) return showToast('Selecione pelo menos mais 1 card para criar uma sequência.');
    const th = mergeCardsIntoThread(chosen, null, state.pickerColorIndex);
    await persistState();
    closePostPicker();
    if (th) activateThreadAtCard(th.id, seedPostId, true);
    return showToast('Sequência criada! Use Anterior/Próximo para navegar.');
  }

  if (mode === 'editThread') {
    const th = getThreadById(threadId);
    if (!th) return closePostPicker();
    chosen.forEach((id) => {
      const other = getThreadForPost(id);
      if (other && other.id !== th.id) other.cardIds = other.cardIds.filter((cid) => cid !== id);
    });
    th.cardIds = chosen;
    th.colorIndex = state.pickerColorIndex;
    cleanStaleThreads();
    await persistState();
    closePostPicker();

    if (getThreadById(th.id)) {
      activateThreadAtCard(th.id, state.activeStepPostId, false);
      showToast('Sequência atualizada!');
    } else {
      state.activeThreadId = null;
      state.activeStepPostId = null;
      renderAll();
      showToast('Sequência desfeita.');
    }
  }
}

// edicao e exclusao de cards do quadro
function renderEditImagesGrid() {
  const items = state.editImagesDraft
    .map(
      (img) => `<div class="edit-img-card">
        <img class="edit-img-thumb" src="${escapeHtml(img.dataUrl)}" alt="Miniatura da imagem" />
        <button type="button" class="edit-img-remove" data-edit-remove-img="${img.id}" title="Remover imagem" aria-label="Remover imagem">&times;</button>
        <button type="button" class="edit-img-replace-btn" data-edit-replace-img="${img.id}">Trocar</button>
      </div>`
    )
    .join('');

  const addBtn =
    state.editImagesDraft.length < 4
      ? `<button type="button" class="edit-add-img-btn" data-edit-add-img="1">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
          <span>Adicionar</span>
        </button>`
      : '';

  els.editImagesGrid.innerHTML = items + addBtn;
}

async function addFilesToEditDraft(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith('image/') || /\.gif$/i.test(f.name || ''));
  for (const file of files) {
    if (state.editImagesDraft.length >= 4) {
      showToast('Limite de 4 imagens/GIFs por card atingido.');
      break;
    }
    try {
      state.editImagesDraft.push(await compressImageFile(file));
    } catch (err) {
      showToast(err?.message || 'Erro ao processar imagem.');
    }
  }
  renderEditImagesGrid();
}

async function replaceImageInEditDraft(targetId, file) {
  if (!file || (!file.type.startsWith('image/') && !/\.gif$/i.test(file.name || ''))) return;
  try {
    const compressed = await compressImageFile(file);
    const idx = state.editImagesDraft.findIndex((img) => img.id === targetId);
    if (idx !== -1) {
      state.editImagesDraft[idx] = compressed;
      renderEditImagesGrid();
      showToast('Imagem trocada!');
    }
  } catch (err) {
    showToast(err?.message || 'Erro ao trocar imagem.');
  }
}

function openEditModal(post) {
  state.editingPostId = post.id;
  state.editReplaceImageId = null;
  const isMusica = post.tipo === 'letra';
  const isImagem = post.tipo === 'imagem';

  els.editBandGroup.classList.toggle('hidden', !isMusica);
  els.editAudioGroup.classList.toggle('hidden', !isMusica);
  els.editYoutubeGroup.classList.toggle('hidden', !isMusica);
  els.editAddressGroup.classList.toggle('hidden', post.tipo !== 'mapa');
  els.editImageGroup.classList.toggle('hidden', !isImagem);
  els.editMdToolbar.classList.remove('hidden');

  state.editImagesDraft = isImagem ? (post.imagens || []).map((img) => ({ ...img })) : [];
  state.editAudiosDraft = isMusica ? (post.audios || []).map((a) => ({ ...a })) : [];
  if (isImagem) renderEditImagesGrid();
  if (isMusica) renderEditAudioList();

  els.editBandInput.value = post.artista || '';
  els.editYoutubeInput.value = post.youtubeUrl || '';
  els.editAddressInput.value = post.endereco || '';
  state.editMapCoords = sanitizeCoords(post.coordenadas);
  els.editTitleInput.value = post.titulo || '';
  els.editContentLabel.textContent = isImagem ? 'Descrição' : 'Conteúdo';
  els.editContent.placeholder = isImagem ? 'Descrição da imagem...' : 'Conteúdo do card...';
  els.editContent.value = isImagem ? post.descricao || '' : post.conteudo || '';

  clearYouTubePreview('edit');
  clearMapPreview('edit');
  if (isMusica && post.youtubeUrl) renderYouTubePreview('edit');
  if (post.tipo === 'mapa' && (post.endereco || state.editMapCoords)) renderMapPreview('edit');

  els.editModalBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:edit');
  els.editTitleInput.focus();
}

function closeEditModal(fromPopstate = false) {
  state.editingPostId = null;
  state.editImagesDraft = [];
  state.editAudiosDraft = [];
  state.editReplaceImageId = null;
  state.editMapCoords = null;
  renderEditAudioList();
  clearYouTubePreview('edit');
  clearMapPreview('edit');
  els.editModalBackdrop.classList.add('hidden');
  popMobileLayer('modal:edit', fromPopstate);
}

async function saveEdit() {
  const post = state.posts.find((p) => p.id === state.editingPostId);
  if (!post) return;
  const titulo = els.editTitleInput.value.trim();
  const body = els.editContent.value.trim();

  if (post.tipo === 'mapa') {
    const addr = els.editAddressInput.value.trim();
    if (!addr) {
      showToast('Informe o endereço do mapa.');
      return els.editAddressInput.focus();
    }
    post.endereco = addr;
    post.coordenadas = sanitizeCoords(state.editMapCoords);
    post.conteudo = body;
  } else if (post.tipo === 'letra') {
    const yt = els.editYoutubeInput.value.trim();
    if (yt && !extractYouTubeId(yt)) {
      showToast('Link do YouTube inválido.');
      return els.editYoutubeInput.focus();
    }
    if (!body && !titulo && !yt && !state.editAudiosDraft.length) {
      showToast('Informe a letra, o título, um link do YouTube ou anexe músicas.');
      return els.editContent.focus();
    }
    post.artista = els.editBandInput.value.trim();
    post.youtubeUrl = yt;
    post.audios = state.editAudiosDraft.map((a) => ({ ...a }));
    post.conteudo = body;
  } else if (post.tipo === 'imagem') {
    if (!state.editImagesDraft.length) return showToast('Adicione pelo menos uma imagem antes de salvar.');
    post.imagens = state.editImagesDraft.map((img) => ({ ...img }));
    post.descricao = body;
  } else {
    if (!body && !titulo) {
      showToast('Informe o conteúdo do card.');
      return els.editContent.focus();
    }
    post.conteudo = body;
  }

  post.titulo = titulo;
  post.atualizadoEm = new Date().toISOString();
  await persistState();
  closeEditModal();
  renderAll();
  showToast('Card atualizado!');
}

async function copyPostText(post) {
  let text = '';
  if (post.tipo === 'letra') {
    text = [[post.artista, post.titulo].filter(Boolean).join(' — '), post.youtubeUrl, post.conteudo].filter(Boolean).join('\n\n');
  } else if (post.tipo === 'imagem') {
    text = [post.titulo, post.descricao].filter(Boolean).join('\n\n');
  } else if (post.tipo === 'mapa') {
    text = [post.titulo, post.endereco, post.conteudo].filter(Boolean).join('\n\n');
  } else {
    text = [post.titulo, post.conteudo].filter(Boolean).join('\n\n');
  }

  if (!text) return showToast('Este card não possui texto para copiar.');
  try {
    await navigator.clipboard.writeText(text);
    showToast('Conteúdo copiado!');
  } catch {
    showToast('Não foi possível copiar.');
  }
}

function requestDeletePost(postId) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;

  const savedRefs = getSavedItemsContainingPost(postId);
  const safeNote = savedRefs.length
    ? `Este card já está em Guardados (${savedRefs.map((s) => `"${s.titulo}"`).join(', ')}) e permanecerá protegido lá normalmente.`
    : 'Ele será movido para a Lixeira (⋮ → Lixeira) e poderá ser restaurado depois.';

  openConfirmDialog({
    title: 'Mover card para a Lixeira?',
    message: `Deseja mover "${getPostSummary(post)}" para a Lixeira?`,
    safeNote,
    confirmLabel: 'Mover para Lixeira',
    onConfirm: async () => {
      await movePostToTrash(postId);
    },
  });
}


export {
  setDesktopDockCollapsed,
  syncDockForViewport,
  getComposerLinkColorIndex,
  getComposerLinkColorHex,
  renderDockLinkColorSwatches,
  setDockHubOpen,
  setDockMode,
  updateDockSummary,
  applyComposerLinksNow,
  renderComposerThreadChips,
  setComposerType,
  addImageFiles,
  renderImagePreviews,
  renderComposerAudioList,
  addComposerAudioFiles,
  renderEditAudioList,
  addEditAudioFiles,
  publishPost,
  renderPickerColorSwatches,
  openPostPicker,
  closePostPicker,
  updatePickerFilterUI,
  matchesPickerFilterAndQuery,
  isCardPinnedInPicker,
  renderPickerList,
  togglePickerCard,
  confirmPickerSelection,
  renderEditImagesGrid,
  addFilesToEditDraft,
  replaceImageInEditDraft,
  openEditModal,
  closeEditModal,
  saveEdit,
  copyPostText,
  requestDeletePost,
};
