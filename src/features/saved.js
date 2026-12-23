// aba Guardados: salvar copias independentes, calendario responsivo, fixar no topo e anotacoes
import { ICONS } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { generateId, escapeHtml, normalizeSearchText } from '../utils/sanitize.js';
import {
  renderMarkdownHtml,
  formatDateFull,
  formatDateDayOnly,
  formatTimeOnly,
  getDateSearchTokens,
  getTypeLabel,
  stripMdPlain,
  getPostSummary,
  createCardSnapshot,
  toDateKey,
  formatShortDateKey,
} from '../utils/format.js';
import { isMobileViewport, pushMobileLayer, popMobileLayer, showToast } from '../utils/viewport.js';
import { persistState, normalizeSavedItem } from '../services/db.js';
import { renderMapBlockHtml, renderYouTubeBlockHtml, stopYouTubeByPrefix } from '../services/media.js';
import { renderAudioPlaylistHtml } from '../services/audioPlayer.js';
import { getThreadById, getThreadForPost, getThreadPostsChronological } from './threads.js';
import { renderRightSidebar, renderSearchFilterChips } from './board.js';
import { openMobileReader, closeMobileReader, renderMobileReader } from './reader.js';
import { moveSavedItemToTrash } from './trash.js';
import { openConfirmDialog, renderAll } from '../ui/shell.js';

// gera um arquivo .md legivel para cada item da aba Guardados dentro do backup .zip
function buildSavedItemMarkdown(item) {
  const lines = [`# ${item.titulo}`, `> Guardado em ${formatDateFull(item.salvoEm)}`, ''];
  (item.cards || []).forEach((card, idx) => {
    const heading =
      card.tipo === 'letra'
        ? [card.artista, card.titulo].filter(Boolean).join(' — ') || 'Música'
        : card.titulo || `${getTypeLabel(card.tipo)} ${idx + 1}`;
    lines.push(`## ${idx + 1}. ${heading}`);
    if (card.tipo === 'mapa' && card.endereco) lines.push(`- **Local:** ${card.endereco}`);
    if (card.tipo === 'letra' && card.youtubeUrl) lines.push(`- **YouTube:** ${card.youtubeUrl}`);
    const body = card.tipo === 'imagem' ? card.descricao : card.conteudo;
    if (body) lines.push('', body);
    if (card.imagens?.length) {
      lines.push('', `*(${card.imagens.length} ${card.imagens.length === 1 ? 'imagem anexada' : 'imagens anexadas'} na pasta imagens/)*`);
    }
    lines.push('');
  });
  if (item.notas?.length) {
    lines.push('---', '## Anotações', '');
    item.notas.forEach((n) => lines.push(`### ${formatDateFull(n.criadoEm)}`, n.texto, ''));
  }
  return lines.join('\n');
}


// modal para guardar um card ou sequencia inteira na aba Guardados
function openSaveToListModal({ postId = null, threadId = null, defaultScope = 'single' }) {
  const thread = threadId ? getThreadById(threadId) : postId ? getThreadForPost(postId) : null;
  const threadPosts = thread ? getThreadPostsChronological(thread) : [];
  const hasMulti = thread && threadPosts.length >= 2;
  const scope = hasMulti ? defaultScope : 'single';
  const targetPost = postId ? state.posts.find((p) => p.id === postId) : threadPosts[0] || null;
  if (!targetPost && !hasMulti) return;

  const suggested = getPostSummary(scope === 'thread' && hasMulti ? threadPosts[0] : targetPost);
  state.saveModalContext = {
    postId: targetPost?.id || null,
    threadId: hasMulti ? thread.id : null,
    scope,
    lastAutoTitle: suggested,
  };

  els.saveScopeGroup.classList.toggle('hidden', !hasMulti);
  if (hasMulti) {
    els.saveScopeThreadBtn.textContent = `Sequência inteira (${threadPosts.length} cards)`;
    els.saveScopeSingleBtn.textContent = 'Apenas este card';
  }

  els.saveListTitleInput.value = suggested;
  updateSaveToListModalUI();
  els.saveListModalBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:saveList');
  requestAnimationFrame(() => {
    els.saveListTitleInput.focus();
    els.saveListTitleInput.select();
  });
}

function getCardsForSaveModal() {
  if (!state.saveModalContext) return [];
  const { postId, threadId, scope } = state.saveModalContext;
  if (scope === 'thread' && threadId) return getThreadPostsChronological(getThreadById(threadId));
  const single = postId ? state.posts.find((p) => p.id === postId) : null;
  return single ? [single] : [];
}

function updateSaveToListModalUI() {
  if (!state.saveModalContext) return;
  const { scope } = state.saveModalContext;
  els.saveScopeThreadBtn.classList.toggle('active', scope === 'thread');
  els.saveScopeSingleBtn.classList.toggle('active', scope === 'single');

  const cards = getCardsForSaveModal();
  const preview = cards.map((c, i) => `${i + 1}. ${getPostSummary(c)}`).join(' · ');
  els.saveListPreviewInfo.innerHTML = `<strong>${cards.length} ${cards.length === 1 ? 'card será guardado' : 'cards serão guardados'}:</strong> ${escapeHtml(preview)}`;

  const nextSuggested = getPostSummary(cards[0]);
  if (!els.saveListTitleInput.value.trim() || els.saveListTitleInput.value.trim() === state.saveModalContext.lastAutoTitle) {
    els.saveListTitleInput.value = nextSuggested;
    state.saveModalContext.lastAutoTitle = nextSuggested;
  }
}

function closeSaveToListModal(fromPopstate = false) {
  state.saveModalContext = null;
  els.saveListModalBackdrop.classList.add('hidden');
  popMobileLayer('modal:saveList', fromPopstate);
}

async function confirmSaveToList() {
  const titulo = els.saveListTitleInput.value.trim();
  if (!titulo) {
    showToast('Digite um título para guardar este item.');
    return els.saveListTitleInput.focus();
  }

  const sourceCards = getCardsForSaveModal();
  if (!sourceCards.length) return closeSaveToListModal();

  state.savedItems.unshift(
    normalizeSavedItem({
      id: generateId('saved'),
      titulo,
      pinned: false,
      salvoEm: new Date().toISOString(),
      sourceCardIds: sourceCards.map((c) => c.id),
      cards: sourceCards.map(createCardSnapshot),
      notas: [],
    })
  );
  await persistState();
  closeSaveToListModal();
  renderAll();
  showToast(`"${titulo}" guardado!`);
}

// tela 2: aba Guardados (fixados no topo + lista por dia + modal de detalhes e anotacoes)
function renderLinedCardContentHtml(post, contextPrefix = 'lined') {
  const images = post.imagens || [];
  let header = '';
  if (post.tipo === 'letra' && (post.artista || post.titulo)) {
    header = `<div class="music-mini-header">
      ${post.artista ? `<p class="music-band">${escapeHtml(post.artista)}</p>` : ''}
      ${post.titulo ? `<h3 class="music-title">${escapeHtml(post.titulo)}</h3>` : ''}
    </div>`;
  } else if (post.tipo !== 'letra' && post.titulo) {
    header = `<h3 class="post-card-title">${escapeHtml(post.titulo)}</h3>`;
  }

  const text = post.tipo === 'imagem' ? post.descricao : post.conteudo;
  const textHtml = text
    ? `<div class="lined-card-text ${post.tipo === 'letra' ? 'lyrics-style ' : ''}md-rendered">${renderMarkdownHtml(text)}</div>`
    : '';

  return `
    ${header}
    ${post.tipo === 'mapa' ? renderMapBlockHtml(post.endereco, `${contextPrefix}:${post.id}`, false, post.coordenadas) : ''}
    ${post.tipo === 'letra' && post.audios?.length ? renderAudioPlaylistHtml(post.audios, `${contextPrefix}:${post.id}`) : ''}
    ${post.tipo === 'letra' && post.youtubeUrl ? renderYouTubeBlockHtml(post.youtubeUrl, `${contextPrefix}:${post.id}`) : ''}
    ${images.length ? `<img class="lined-card-img" src="${escapeHtml(images[0].dataUrl)}" alt="${escapeHtml(post.titulo || 'Imagem')}" />` : ''}
    ${textHtml}
    <time class="post-time" style="margin-top:auto; padding-top:4px;">${formatDateFull(post.criadoEm)}</time>
  `;
}

function renderSavedRowHtml(item) {
  const first = item.cards[0];
  const snippet = first
    ? stripMdPlain(first.tipo === 'imagem' ? first.descricao || first.titulo : first.tipo === 'mapa' ? first.endereco || first.conteudo : first.conteudo || first.titulo)
    : '';
  const noteCount = (item.notas || []).length;
  const types = [...new Set(item.cards.map((c) => getTypeLabel(c.tipo)))].join(' · ');

  return `
    <div class="timeline-item-wrap ${item.pinned ? 'is-pinned-wrap' : ''}">
      <span class="timeline-rail-dot" aria-hidden="true"></span>
      <article class="timeline-item ${item.pinned ? 'is-pinned' : ''}" data-saved-item-id="${item.id}">
        <div class="timeline-date-col">
          <span class="timeline-date-day">${formatTimeOnly(item.salvoEm)}</span>
          <span class="timeline-date-hour">${formatDateDayOnly(item.salvoEm)}</span>
        </div>
        <div class="timeline-main-col">
          <h2 class="timeline-item-title">${escapeHtml(item.titulo)}</h2>
          ${snippet ? `<p class="timeline-item-excerpt">${escapeHtml(snippet)}</p>` : ''}
          <div class="timeline-chain-preview">
            <span>${item.cards.length} ${item.cards.length === 1 ? 'card guardado' : 'cards guardados'}</span>
            ${types ? `<span>·</span><span>${escapeHtml(types)}</span>` : ''}
            ${noteCount ? `<span>·</span><span>${noteCount} ${noteCount === 1 ? 'anotação' : 'anotações'}</span>` : ''}
          </div>
        </div>
        <div class="timeline-right-col">
          <div class="saved-item-actions">
            <button type="button" class="timeline-pin-btn ${item.pinned ? 'is-pinned' : ''}" data-saved-action="pin" data-saved-id="${item.id}" title="${item.pinned ? 'Desafixar do topo' : 'Fixar no topo'}" aria-label="Fixar no topo">${ICONS.pin}</button>
            <button type="button" class="timeline-delete-btn" data-saved-action="delete" data-saved-id="${item.id}" title="Excluir dos Guardados" aria-label="Excluir dos Guardados">${ICONS.trash}</button>
          </div>
        </div>
      </article>
    </div>
  `;
}


function setTimelineCalendarOpen(open) {
  const shouldOpen = Boolean(open);
  state.timelineCalendarOpen = shouldOpen;
  els.timelineCalendarPanel.classList.toggle('hidden', !shouldOpen);
  els.timelineCalToggleBtn.classList.toggle('is-open', shouldOpen);
  els.timelineCalToggleBtn.setAttribute('aria-expanded', String(shouldOpen));

  if (shouldOpen) {
    if (state.timelineDateFrom) {
      const [y, m] = state.timelineDateFrom.split('-').map(Number);
      state.timelineCalYear = y;
      state.timelineCalMonth = m - 1;
    }
    renderTimelineCalendar();
  }
}

function renderTimelineCalendar() {
  const from = state.timelineDateFrom;
  const to = state.timelineDateTo;
  const hasFilter = Boolean(from || to);

  els.timelineClearDatesBtn.classList.toggle('hidden', !hasFilter);
  els.timelineCalToggleBtn.classList.toggle('has-filter', hasFilter);

  if (!hasFilter) {
    els.timelineCalLabel.textContent = 'Filtrar por data';
  } else if (from && to && from === to) {
    els.timelineCalLabel.textContent = formatShortDateKey(from, true);
  } else if (from && to) {
    const sameYear = from.slice(0, 4) === to.slice(0, 4);
    els.timelineCalLabel.textContent = `${formatShortDateKey(from, !sameYear)} – ${formatShortDateKey(to, !sameYear)}`;
  } else {
    els.timelineCalLabel.textContent = from ? `A partir de ${formatShortDateKey(from)}` : `Até ${formatShortDateKey(to)}`;
  }

  if (!state.timelineCalendarOpen) return;

  const today = new Date();
  const todayKey = toDateKey(today);
  const sevenDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const sevenKey = toDateKey(sevenDaysAgo);
  const monthStartKey = toDateKey(new Date(today.getFullYear(), today.getMonth(), 1));
  const monthEndKey = toDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0));

  // destaca qual atalho rapido esta ativo
  els.timelineCalPresets.querySelectorAll('[data-cal-preset]').forEach((btn) => {
    const preset = btn.dataset.calPreset;
    const active =
      (preset === 'all' && !hasFilter) ||
      (preset === 'today' && from === todayKey && to === todayKey) ||
      (preset === '7d' && from === sevenKey && to === todayKey) ||
      (preset === 'month' && from === monthStartKey && to === monthEndKey);
    btn.classList.toggle('is-active', active);
  });

  // conta quantos itens guardados existem em cada dia para marcar com ponto no calendario
  const itemCounts = new Map();
  state.savedItems.forEach((item) => {
    const key = toDateKey(item.salvoEm);
    itemCounts.set(key, (itemCounts.get(key) || 0) + 1);
  });

  const viewDate = new Date(state.timelineCalYear, state.timelineCalMonth, 1);
  const monthTitle = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  els.timelineCalMonthLabel.textContent = monthTitle.charAt(0).toUpperCase() + monthTitle.slice(1);

  const firstWeekday = viewDate.getDay();
  const daysInMonth = new Date(state.timelineCalYear, state.timelineCalMonth + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push('<span class="cal-day-spacer" aria-hidden="true"></span>');
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${state.timelineCalYear}-${String(state.timelineCalMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const count = itemCounts.get(key) || 0;
    const isSingle = from === key && to === key;
    const isStart = from === key && to && to !== from;
    const isEnd = to === key && from && to !== from;
    const isInRange = Boolean(from && to && key > from && key < to);

    const classes = [
      'cal-day-btn',
      key === todayKey && 'is-today',
      count > 0 && 'has-items',
      isSingle && 'is-selected-single',
      isStart && 'is-range-start',
      isEnd && 'is-range-end',
      isInRange && 'is-in-range',
    ]
      .filter(Boolean)
      .join(' ');

    const titleText = count > 0 ? `${formatShortDateKey(key, true)} · ${count} ${count === 1 ? 'guardado' : 'guardados'}` : formatShortDateKey(key, true);
    cells.push(
      `<button type="button" class="${classes}" data-cal-day="${key}" title="${escapeHtml(titleText)}" aria-pressed="${isSingle || isStart || isEnd}">
        <span>${day}</span>
        ${count > 0 ? '<span class="cal-day-dot" aria-hidden="true"></span>' : ''}
      </button>`
    );
  }

  els.timelineCalGrid.innerHTML = cells.join('');

  if (!hasFilter) {
    els.timelineCalHint.textContent = 'Clique em um dia ou em dois para período';
  } else if (from === to) {
    els.timelineCalHint.textContent = '1 dia filtrado · clique em outro para período';
  } else {
    els.timelineCalHint.textContent = `${formatShortDateKey(from)} até ${formatShortDateKey(to)}`;
  }
}

function handleCalendarDayClick(dateKey) {
  const from = state.timelineDateFrom;
  const to = state.timelineDateTo;

  if (!from && !to) {
    state.timelineDateFrom = dateKey;
    state.timelineDateTo = dateKey;
  } else if (from === to) {
    if (dateKey === from) {
      state.timelineDateFrom = '';
      state.timelineDateTo = '';
    } else if (dateKey < from) {
      state.timelineDateFrom = dateKey;
      state.timelineDateTo = from;
    } else {
      state.timelineDateFrom = from;
      state.timelineDateTo = dateKey;
    }
  } else {
    state.timelineDateFrom = dateKey;
    state.timelineDateTo = dateKey;
  }

  renderSavedListView();
}

function applyCalendarPreset(preset) {
  const today = new Date();
  const todayKey = toDateKey(today);
  state.timelineCalYear = today.getFullYear();
  state.timelineCalMonth = today.getMonth();

  if (preset === 'today') {
    state.timelineDateFrom = todayKey;
    state.timelineDateTo = todayKey;
  } else if (preset === '7d') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    state.timelineDateFrom = toDateKey(start);
    state.timelineDateTo = todayKey;
  } else if (preset === 'month') {
    state.timelineDateFrom = toDateKey(new Date(today.getFullYear(), today.getMonth(), 1));
    state.timelineDateTo = toDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0));
  } else {
    state.timelineDateFrom = '';
    state.timelineDateTo = '';
  }

  renderSavedListView();
}

function renderSavedListView() {
  renderTimelineCalendar();
  renderSearchFilterChips();

  const q = normalizeSearchText(state.searchQuery.trim());
  const fromTime = state.timelineDateFrom ? new Date(`${state.timelineDateFrom}T00:00:00`).getTime() : null;
  const toTime = state.timelineDateTo ? new Date(`${state.timelineDateTo}T23:59:59.999`).getTime() : null;

  const filtered = state.savedItems
    .filter((item) => {
      const t = new Date(item.salvoEm).getTime();
      if (fromTime !== null && t < fromTime) return false;
      if (toTime !== null && t > toTime) return false;
      if (state.boardTypeFilter !== 'todos') {
        if (!(item.cards || []).some((c) => c.tipo === state.boardTypeFilter)) return false;
      }
      if (q) {
        const cardsText = item.cards
          .map((c) => `${c.titulo} ${c.artista} ${c.endereco} ${c.conteudo} ${c.descricao} ${(c.audios || []).map((a) => a.name).join(' ')}`)
          .join(' ');
        const notesText = (item.notas || []).map((n) => n.texto).join(' ');
        const hay = normalizeSearchText(`${item.titulo} ${cardsText} ${notesText} ${getDateSearchTokens(item.salvoEm)}`);
        if (!q.split(/\s+/).filter(Boolean).every((term) => hay.includes(term))) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const diff = new Date(a.salvoEm) - new Date(b.salvoEm);
      return state.sortOrder === 'asc' ? diff : -diff;
    });

  if (!filtered.length) {
    const hasFilter = Boolean(q || state.boardTypeFilter !== 'todos' || state.timelineDateFrom || state.timelineDateTo);
    els.timelineList.innerHTML = `<div class="timeline-empty">
      <p>${
        state.savedItems.length === 0
          ? 'Nenhum item guardado ainda. No Quadro, clique no ícone de marcador em qualquer card (ou em "Guardar sequência") para arquivar aqui.'
          : 'Nenhum item encontrado para os filtros selecionados.'
      }</p>
      ${hasFilter && state.savedItems.length > 0 ? '<button type="button" class="secondary-btn btn-sm" data-clear-saved-filters="1">Limpar filtros</button>' : ''}
    </div>`;
    return;
  }

  const pinned = filtered.filter((i) => i.pinned);
  const regular = filtered.filter((i) => !i.pinned);
  const sections = [];

  if (pinned.length) {
    sections.push(`
      <div class="timeline-day-group">
        <div class="timeline-day-heading is-pinned-heading">${ICONS.pin} Fixados no topo</div>
        <div class="timeline-day-items">${pinned.map(renderSavedRowHtml).join('')}</div>
      </div>
    `);
  }

  if (regular.length) {
    const todayKey = new Date().toLocaleDateString('en-CA');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toLocaleDateString('en-CA');

    const groups = new Map();
    regular.forEach((item) => {
      const d = new Date(item.salvoEm);
      const key = d.toLocaleDateString('en-CA');
      if (!groups.has(key)) {
        const short = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
        let heading = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
        if (key === todayKey) heading = `Hoje · ${short}`;
        else if (key === yesterdayKey) heading = `Ontem · ${short}`;
        groups.set(key, { heading, items: [] });
      }
      groups.get(key).items.push(item);
    });

    groups.forEach((group) => {
      sections.push(`
        <div class="timeline-day-group">
          <div class="timeline-day-heading">${escapeHtml(group.heading)}</div>
          <div class="timeline-day-items">${group.items.map(renderSavedRowHtml).join('')}</div>
        </div>
      `);
    });
  }

  els.timelineList.innerHTML = sections.join('');
}

function openSavedDetailModal(savedItemId) {
  const item = state.savedItems.find((i) => i.id === savedItemId);
  if (!item) return;
  if (isMobileViewport()) {
    return openMobileReader({ mode: 'saved', savedItemId: item.id });
  }
  state.activeSavedItemId = item.id;
  els.reflectionTextInput.value = '';
  cancelRenameSaved();
  renderSavedDetailModal();
  els.timelineDetailBackdrop.classList.remove('hidden');
}

function closeSavedDetailModal(fromPopstate = false) {
  state.activeSavedItemId = null;
  stopYouTubeByPrefix('detail');
  cancelRenameSaved();
  els.timelineDetailCards.innerHTML = '';
  els.timelineDetailBackdrop.classList.add('hidden');
  popMobileLayer('modal:timelineDetail', fromPopstate);
}

function startRenameSaved() {
  const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
  if (!item) return;
  els.savedRenameInput.value = item.titulo;
  els.savedTitleViewRow.classList.add('hidden');
  els.savedRenameRow.classList.remove('hidden');
  els.savedRenameInput.focus();
  els.savedRenameInput.select();
}

function cancelRenameSaved() {
  els.savedRenameRow.classList.add('hidden');
  els.savedTitleViewRow.classList.remove('hidden');
}

async function confirmRenameSaved() {
  const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
  if (!item) return;
  const novoTitulo = els.savedRenameInput.value.trim();
  if (!novoTitulo) {
    showToast('O título não pode ficar vazio.');
    return els.savedRenameInput.focus();
  }
  item.titulo = novoTitulo;
  await persistState();
  cancelRenameSaved();
  renderSavedDetailModal();
  renderSavedListView();
  renderRightSidebar();
  showToast('Título atualizado!');
}

async function togglePinSavedItem(savedItemId) {
  const item = state.savedItems.find((i) => i.id === savedItemId);
  if (!item) return;
  item.pinned = !item.pinned;
  await persistState();
  if (state.activeSavedItemId === item.id) renderSavedDetailModal();
  if (state.mobileReader.open && state.mobileReader.savedItemId === item.id) renderMobileReader();
  renderSavedListView();
  renderRightSidebar();
  showToast(item.pinned ? 'Fixado no topo dos Guardados!' : 'Desafixado do topo.');
}

function requestDeleteSavedItem(savedItemId) {
  const item = state.savedItems.find((i) => i.id === savedItemId);
  if (!item) return;
  openConfirmDialog({
    title: 'Mover para a Lixeira?',
    message: `Deseja mover "${item.titulo}" para a Lixeira? Você poderá restaurá-lo depois em ⋮ → Lixeira (ou destruir definitivamente para liberar espaço).`,
    confirmLabel: 'Mover para Lixeira',
    onConfirm: async () => {
      await moveSavedItemToTrash(savedItemId);
    },
  });
}

function renderSavedDetailModal() {
  const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
  if (!item) return;

  els.timelineDetailTitle.textContent = item.titulo;
  els.timelineDetailSubtitle.textContent = `Guardado em ${formatDateFull(item.salvoEm)}`;
  els.detailPinSavedBtn.classList.toggle('is-pinned', Boolean(item.pinned));
  els.detailPinSavedLabel.textContent = item.pinned ? 'Fixado no topo' : 'Fixar no topo';
  els.savedCardsCountLabel.textContent =
    item.cards.length === 1
      ? 'Card guardado (cópia independente)'
      : `Sequência guardada (${item.cards.length} cards — cópia independente)`;

  els.timelineDetailCards.innerHTML = item.cards
    .map((card, idx) => {
      const isImg = card.tipo === 'imagem' && card.imagens?.length;
      const arrow =
        idx < item.cards.length - 1
          ? `<div class="lined-arrow" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></div>`
          : '';

      return `
        <div class="lined-card-col">
          <div class="saved-card-step-top">
            <span>${item.cards.length > 1 ? `Passo ${idx + 1}/${item.cards.length}` : 'Card guardado'}</span>
            <span class="type-badge ${card.tipo}">${getTypeLabel(card.tipo)}</span>
          </div>
          <div class="lined-card-body ${isImg ? 'clickable-img' : ''}" ${isImg ? `data-detail-img-idx="${idx}" title="Clique para ampliar imagem"` : ''}>
            ${renderLinedCardContentHtml(card, `detail:${item.id}:${idx}`)}
          </div>
        </div>
        ${arrow}
      `;
    })
    .join('');

  const notas = item.notas || [];
  els.reflectionHistory.innerHTML = !notas.length
    ? `<div class="reflection-empty">Nenhuma anotação ainda. Use o campo abaixo para registrar observações extras sobre este item.</div>`
    : notas
        .map(
          (note) => `
          <article class="reflection-item">
            <div class="reflection-item-head">
              <span class="reflection-item-date">Anotação em ${formatDateFull(note.criadoEm)}</span>
              <button type="button" class="saved-note-delete-btn" data-delete-note="${note.id}" title="Apagar anotação">Remover</button>
            </div>
            <div class="reflection-item-text md-rendered">${renderMarkdownHtml(note.texto)}</div>
          </article>`
        )
        .join('');
}

async function saveNoteToSavedItem() {
  const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
  if (!item) return;
  const texto = els.reflectionTextInput.value.trim();
  if (!texto) {
    showToast('Escreva uma anotação antes de salvar.');
    return els.reflectionTextInput.focus();
  }
  if (!Array.isArray(item.notas)) item.notas = [];
  item.notas.push({ id: generateId('note'), texto, criadoEm: new Date().toISOString() });
  els.reflectionTextInput.value = '';
  await persistState();
  renderSavedDetailModal();
  renderSavedListView();
  renderRightSidebar();
  showToast('Anotação salva!');
}

async function deleteNoteFromSavedItem(noteId) {
  const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
  if (!item) return;
  item.notas = (item.notas || []).filter((n) => n.id !== noteId);
  await persistState();
  renderSavedDetailModal();
  renderSavedListView();
  renderRightSidebar();
  showToast('Anotação removida.');
}


export {
  buildSavedItemMarkdown,
  openSaveToListModal,
  getCardsForSaveModal,
  updateSaveToListModalUI,
  closeSaveToListModal,
  confirmSaveToList,
  renderLinedCardContentHtml,
  renderSavedRowHtml,
  setTimelineCalendarOpen,
  renderTimelineCalendar,
  handleCalendarDayClick,
  applyCalendarPreset,
  renderSavedListView,
  openSavedDetailModal,
  closeSavedDetailModal,
  startRenameSaved,
  cancelRenameSaved,
  confirmRenameSaved,
  togglePinSavedItem,
  requestDeleteSavedItem,
  renderSavedDetailModal,
  saveNoteToSavedItem,
  deleteNoteFromSavedItem,
};
