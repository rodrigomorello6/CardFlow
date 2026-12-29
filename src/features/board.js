// renderizacao do Quadro de cards, fios SVG, zoom por pinca e barra lateral direita
import { BOARD_ZOOM_KEY, SEARCH_FILTERS, ICONS } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { escapeHtml, hexToRgba } from '../utils/sanitize.js';
import {
  hasMarkdownBlockSyntax,
  renderMarkdownHtml,
  formatDateShort,
  getTypeLabel,
  getPostSummary,
  matchSearchFilterSuggestions,
} from '../utils/format.js';
import { isLandscapePhone, isMobileViewport, canDragCardsToLinkBox } from '../utils/viewport.js';
import { renderMapBlockHtml, renderYouTubeBlockHtml } from '../services/media.js';
import { renderAudioPlaylistHtml } from '../services/audioPlayer.js';
import {
  getThreadById,
  getThreadForPost,
  getThreadColor,
  getThreadPostsChronological,
  getSavedItemsContainingPost,
  cleanStaleThreads,
  getBoardPostsFiltered,
} from './threads.js';

// limites de colunas para zoom por pinca no Quadro conforme o tamanho/orientacao da tela
function getBoardZoomLimits() {
  if (isLandscapePhone()) return { min: 1, max: 4, def: 2 };
  if (window.innerWidth <= 520) return { min: 1, max: 3, def: 1 };
  if (window.innerWidth <= 768) return { min: 1, max: 4, def: 2 };
  return { min: 2, max: 5, def: null };
}

let boardZoomPillTimer = null;

function showBoardZoomPill(cols) {
  if (!els.boardZoomPill) return;
  els.boardZoomPill.textContent = `${cols} ${cols === 1 ? 'coluna' : 'colunas'}`;
  els.boardZoomPill.classList.remove('hidden');
  clearTimeout(boardZoomPillTimer);
  boardZoomPillTimer = setTimeout(() => {
    els.boardZoomPill.classList.add('hidden');
  }, 1250);
}

function applyBoardZoomColumns(showBadge = false) {
  const { min, max, def } = getBoardZoomLimits();
  const mobile = isMobileViewport();
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const allowCustomZoom = mobile || isTouch;
  let cols = allowCustomZoom ? state.boardZoomCols : null;

  if (cols !== null) {
    cols = Math.max(min, Math.min(max, cols));
  } else if (mobile && def && def > 1) {
    cols = def;
  }

  if (cols !== null && allowCustomZoom) {
    els.kanbanColumns.style.setProperty('--board-cols', String(cols));
    els.kanbanColumns.classList.add('has-zoom-cols');
    const isNarrow = window.innerWidth <= 640;
    const isMid = window.innerWidth <= 920;
    els.kanbanColumns.classList.toggle('is-zoom-dense', (cols >= 2 && isNarrow) || (cols >= 3 && isMid));
    els.kanbanColumns.classList.toggle('is-zoom-panoramic', (cols >= 3 && isNarrow) || (cols >= 4 && isMid));
    if (showBadge) showBoardZoomPill(cols);
  } else {
    els.kanbanColumns.style.removeProperty('--board-cols');
    els.kanbanColumns.classList.remove('has-zoom-cols', 'is-zoom-dense', 'is-zoom-panoramic');
  }

  if (state.activeThreadId && state.activeView === 'board') {
    requestAnimationFrame(() => drawFlowLines());
  }
}

function stepBoardZoomColumns(delta) {
  const { min, max, def } = getBoardZoomLimits();
  const current = state.boardZoomCols !== null ? state.boardZoomCols : (def || 3);
  const next = Math.max(min, Math.min(max, current + delta));
  if (next === state.boardZoomCols && state.boardZoomCols !== null) {
    showBoardZoomPill(next);
    return;
  }
  state.boardZoomCols = next;
  try {
    localStorage.setItem(BOARD_ZOOM_KEY, String(next));
  } catch {
    // ignora se o armazenamento estiver indisponivel
  }
  applyBoardZoomColumns(true);
}


// painel lateral direito (mostra todas as sequencias e itens guardados)
function renderRightSidebar() {
  cleanStaleThreads();

  els.sidebarThreadsCount.textContent = String(state.threads.length);
  if (!state.threads.length) {
    els.sidebarThreadsList.innerHTML = `<div class="sidebar-empty">Nenhuma sequência ainda. Conecte 2 ou mais cards para enxergá-los agrupados aqui.</div>`;
  } else {
    els.sidebarThreadsList.innerHTML = state.threads
      .map((th) => {
        const chain = getThreadPostsChronological(th);
        if (!chain.length) return '';
        const color = getThreadColor(th);
        const isActive = state.activeThreadId === th.id;
        const isExpanded = state.sidebarExpandedThreads.has(th.id) || isActive;

        const subcardsHtml = isExpanded
          ? `<div class="sidebar-subcards">${chain
              .map(
                (c, idx) => `
                <button type="button" class="sidebar-subcard-btn ${isActive && state.activeStepPostId === c.id ? 'is-focused' : ''}" data-sb-thread-card="${c.id}" data-sb-thread-id="${th.id}">
                  <span class="sidebar-subcard-step">${idx + 1}</span>
                  <span class="sidebar-subcard-text">${escapeHtml(getPostSummary(c))}</span>
                </button>`
              )
              .join('')}</div>`
          : '';

        return `
          <div class="sidebar-group-card ${isActive ? 'is-active' : ''} ${isExpanded ? 'is-expanded' : ''}" style="--group-color: ${color}">
            <button type="button" class="sidebar-group-trigger" data-sb-toggle-thread="${th.id}">
              <span class="sidebar-color-dot" aria-hidden="true"></span>
              <div class="sidebar-group-info">
                <span class="sidebar-group-name">${escapeHtml(getPostSummary(chain[0]))}</span>
                <span class="sidebar-group-meta">${chain.length} cards na sequência</span>
              </div>
              ${ICONS.chevron}
            </button>
            ${subcardsHtml}
          </div>
        `;
      })
      .join('');
  }

  els.sidebarSavedCount.textContent = String(state.savedItems.length);
  if (!state.savedItems.length) {
    els.sidebarSavedList.innerHTML = `<div class="sidebar-empty">Guarde qualquer card ou sequência com título para consultar aqui mesmo se apagar do Quadro.</div>`;
    return;
  }

  const sortedSaved = [...state.savedItems].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.salvoEm) - new Date(a.salvoEm);
  });

  els.sidebarSavedList.innerHTML = sortedSaved
    .map((item) => {
      const isExpanded = state.sidebarExpandedSaved.has(item.id);
      const subcardsHtml = isExpanded
        ? `<div class="sidebar-subcards">
            ${item.cards
              .map(
                (c, idx) => `
                <button type="button" class="sidebar-subcard-btn" data-sb-open-saved="${item.id}">
                  <span class="sidebar-subcard-step">${idx + 1}</span>
                  <span class="sidebar-subcard-text">${escapeHtml(getPostSummary(c))}</span>
                </button>`
              )
              .join('')}
            <button type="button" class="sidebar-open-saved-btn" data-sb-open-saved="${item.id}">Abrir detalhes e anotações</button>
          </div>`
        : '';

      return `
        <div class="sidebar-group-card ${isExpanded ? 'is-expanded' : ''} ${item.pinned ? 'is-pinned' : ''}" style="--group-color: var(--accent)">
          <button type="button" class="sidebar-group-trigger" data-sb-toggle-saved="${item.id}">
            <span class="sidebar-color-dot" aria-hidden="true"></span>
            <div class="sidebar-group-info">
              <span class="sidebar-group-name">${item.pinned ? '★ ' : ''}${escapeHtml(item.titulo)}</span>
              <span class="sidebar-group-meta">${item.cards.length} ${item.cards.length === 1 ? 'card' : 'cards'}${item.notas.length ? ` · ${item.notas.length} anot.` : ''}</span>
            </div>
            ${ICONS.chevron}
          </button>
          ${subcardsHtml}
        </div>
      `;
    })
    .join('');
}

// busca inteligente com filtros combinaveis no dropdown (Tipo + conectados:)
function getFilterCount(filterKey) {
  if (state.activeView === 'trash') {
    return state.trash.filter((entry) => {
      if (entry.kind === 'post') return entry.item?.tipo === filterKey;
      return (entry.item?.cards || []).some((c) => c.tipo === filterKey);
    }).length;
  }
  if (state.activeView === 'timeline') {
    return state.savedItems.filter((item) => (item.cards || []).some((c) => c.tipo === filterKey)).length;
  }
  if (filterKey === 'em_fio') {
    return state.posts.filter((p) => {
      const th = getThreadForPost(p.id);
      return th && th.cardIds.length >= 2;
    }).length;
  }
  return state.posts.filter((p) => p.tipo === filterKey).length;
}

function isFilterActive(filter) {
  return filter.kind === 'connected' ? state.boardConnectedOnly : state.boardTypeFilter === filter.key;
}

function renderSearchFilterChips() {
  const closeIconSvg = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>`;
  const chips = [];
  if (state.boardTypeFilter !== 'todos') {
    const def = SEARCH_FILTERS.find((f) => f.kind === 'type' && f.key === state.boardTypeFilter);
    if (def) {
      chips.push(
        `<button type="button" class="search-filter-chip" data-active-filter-kind="type" data-remove-search-filter="type" title="Clique para remover filtro ${escapeHtml(def.label)}" aria-label="Remover filtro ${escapeHtml(def.label)}"><span>${escapeHtml(def.prefix)}</span><span class="search-filter-chip-close" aria-hidden="true">${closeIconSvg}</span></button>`
      );
    }
  }
  if (state.boardConnectedOnly && state.activeView === 'board') {
    chips.push(
      `<button type="button" class="search-filter-chip is-connected" data-active-filter-kind="connected" data-remove-search-filter="connected" title="Clique para remover filtro conectados" aria-label="Remover filtro conectados"><span>conectados:</span><span class="search-filter-chip-close" aria-hidden="true">${closeIconSvg}</span></button>`
    );
  }
  els.searchFilterChips.innerHTML = chips.join('');
  const hasActive = chips.length > 0;
  els.searchBox.classList.toggle('has-active-filters', hasActive);
  els.searchFilterToggleBtn.classList.toggle('is-active', hasActive || state.searchDropdownOpen);
  els.searchInput.placeholder = hasActive
    ? state.activeView === 'trash'
      ? 'Digite para buscar neste filtro da Lixeira...'
      : 'Digite para buscar neste filtro...'
    : state.activeView === 'trash'
      ? 'Buscar na Lixeira ou digite / para filtrar...'
      : 'Buscar cards ou digite / para filtrar...';
}

function renderSearchFilterDropdown() {
  if (!state.searchDropdownOpen) {
    els.searchFilterDropdown.classList.add('hidden');
    els.searchFilterToggleBtn.setAttribute('aria-expanded', 'false');
    return;
  }

  const parsed = matchSearchFilterSuggestions(els.searchInput.value, state.activeView);
  const items = parsed.matches.length ? parsed.matches : [];
  if (!items.length) {
    els.searchFilterDropdown.classList.add('hidden');
    els.searchFilterToggleBtn.setAttribute('aria-expanded', 'false');
    return;
  }

  if (state.searchDropdownIndex >= items.length) state.searchDropdownIndex = 0;
  if (state.searchDropdownIndex < 0) state.searchDropdownIndex = items.length - 1;

  const rowsHtml = items
    .map((f, idx) => {
      const count = getFilterCount(f.key);
      const active = isFilterActive(f);
      const highlighted = idx === state.searchDropdownIndex;
      return `
        <button type="button" class="search-filter-option ${active ? 'is-selected' : ''} ${highlighted ? 'is-highlighted' : ''}" data-pick-search-filter="${f.key}" role="option" aria-selected="${active}">
          <span class="search-filter-prefix">${escapeHtml(f.prefix)}</span>
          <span class="search-filter-name">${escapeHtml(f.label)}</span>
          <span class="search-filter-count">${count}</span>
        </button>
      `;
    })
    .join('');

  const dropHint =
    state.activeView === 'board'
      ? 'Combine tipo + conectados'
      : state.activeView === 'trash'
        ? 'Filtre itens na Lixeira'
        : 'Filtre itens em Guardados';

  els.searchFilterDropdown.innerHTML = `
    <div class="search-filter-drop-head">
      <span>Filtrar por categoria</span>
      <span class="search-filter-drop-hint">${dropHint}</span>
    </div>
    ${rowsHtml}
  `;
  els.searchFilterDropdown.classList.remove('hidden');
  els.searchFilterToggleBtn.setAttribute('aria-expanded', 'true');
}

function setSearchDropdownOpen(open) {
  state.searchDropdownOpen = Boolean(open);
  if (state.searchDropdownOpen) state.searchDropdownIndex = 0;
  renderSearchFilterChips();
  renderSearchFilterDropdown();
}

function applySearchFilterKey(filterKey, clearQuery = true) {
  const def = SEARCH_FILTERS.find((f) => f.key === filterKey);
  if (!def) return;

  if (def.kind === 'connected') {
    state.boardConnectedOnly = !state.boardConnectedOnly;
  } else {
    state.boardTypeFilter = state.boardTypeFilter === def.key ? 'todos' : def.key;
  }

  if (clearQuery) {
    state.searchQuery = '';
    els.searchInput.value = '';
  }

  renderSearchFilterChips();
  renderSearchFilterDropdown();
}

function clearAllBoardSearchFilters() {
  state.boardTypeFilter = 'todos';
  state.boardConnectedOnly = false;
  state.searchQuery = '';
  els.searchInput.value = '';
  setSearchDropdownOpen(false);
}

// mantem sincronizado o visual da busca quando o Quadro renderiza
function renderBoardFilters() {
  renderSearchFilterChips();
  if (state.searchDropdownOpen) renderSearchFilterDropdown();
}

function activateThreadAtCard(threadId, focusPostId = null, shouldScroll = false) {
  const thread = getThreadById(threadId);
  if (!thread) return;
  const chain = getThreadPostsChronological(thread);
  if (!chain.length) return;

  state.activeThreadId = thread.id;
  state.activeStepPostId =
    focusPostId && chain.some((c) => c.id === focusPostId) ? focusPostId : chain[0].id;
  state.sidebarExpandedThreads.add(thread.id);
  renderBoard();
  renderRightSidebar();

  if (shouldScroll) requestAnimationFrame(() => scrollActiveStepIntoView());
}

function scrollActiveStepIntoView() {
  if (!state.activeStepPostId) return;
  const el = els.kanbanColumns.querySelector(`.post-card[data-post-id="${CSS.escape(state.activeStepPostId)}"]`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function navigateActiveThread(delta) {
  const thread = getThreadById(state.activeThreadId);
  if (!thread) return;
  const chain = getThreadPostsChronological(thread);
  if (chain.length < 2) return;

  const currentIdx = Math.max(0, chain.findIndex((c) => c.id === state.activeStepPostId));
  const nextIdx = Math.max(0, Math.min(chain.length - 1, currentIdx + delta));
  if (nextIdx === currentIdx) return;

  state.activeStepPostId = chain[nextIdx].id;
  renderBoard();
  renderRightSidebar();
  requestAnimationFrame(() => scrollActiveStepIntoView());
}

// atualiza as variaveis css com a cor da sequencia ativa (usada na borda e nas linhas svg)
function applyActiveFlowColor(thread) {
  const color = getThreadColor(thread || { colorIndex: 0 });
  const soft = hexToRgba(color, 0.14);
  const glow = hexToRgba(color, 0.34);

  [els.kanbanTrack, els.flowBanner].forEach((el) => {
    el.style.setProperty('--active-flow-color', color);
    el.style.setProperty('--active-flow-soft', soft);
    el.style.setProperty('--active-flow-glow', glow);
  });
}

function renderBoard() {
  cleanStaleThreads();
  renderBoardFilters();

  const activeThread = getThreadById(state.activeThreadId);
  const chainPosts = activeThread ? getThreadPostsChronological(activeThread) : [];
  const chainIds = chainPosts.map((p) => p.id);
  const chainSet = new Set(chainIds);
  const hasActiveFlow = chainIds.length > 0;

  applyActiveFlowColor(activeThread);

  if (hasActiveFlow && (!state.activeStepPostId || !chainSet.has(state.activeStepPostId))) {
    state.activeStepPostId = chainIds[0];
  }

  const activeStepIdx = hasActiveFlow ? Math.max(0, chainIds.indexOf(state.activeStepPostId)) : -1;
  els.kanbanTrack.classList.toggle('has-active-flow', hasActiveFlow);

  if (hasActiveFlow && state.activeView === 'board') {
    const currentPost = chainPosts[activeStepIdx] || chainPosts[0];
    els.flowBanner.classList.remove('hidden');
    els.flowBannerTitle.textContent = `Sequência: ${getPostSummary(chainPosts[0])}`;
    els.flowBannerMeta.textContent = `${formatDateShort(currentPost.criadoEm)} · setas ← → para navegar`;
    els.flowStepNav.classList.toggle('hidden', chainIds.length < 2);
    els.flowStepCounter.textContent = `${activeStepIdx + 1} / ${chainIds.length}`;
    els.flowPrevBtn.disabled = activeStepIdx <= 0;
    els.flowNextBtn.disabled = activeStepIdx >= chainIds.length - 1;
  } else {
    els.flowBanner.classList.add('hidden');
  }

  const visiblePosts = getBoardPostsFiltered();
  if (!visiblePosts.length) {
    const hasFilter = Boolean(state.searchQuery.trim() || state.boardTypeFilter !== 'todos' || state.boardConnectedOnly);
    els.kanbanColumns.innerHTML = `
      <div class="board-empty-state">
        <p>${
          hasFilter && state.posts.length > 0
            ? 'Nenhum card encontrado para a busca ou filtros ativos.'
            : 'Nenhum card no Quadro ainda. Crie um novo card na barra abaixo ou confira seus itens na aba Guardados.'
        }</p>
        ${hasFilter && state.posts.length > 0 ? '<button type="button" class="secondary-btn btn-sm" data-clear-board-filters="1">Limpar filtros</button>' : ''}
      </div>
    `;
    requestAnimationFrame(() => drawFlowLines([]));
    return;
  }

  els.kanbanColumns.innerHTML = visiblePosts
    .map((post, idx) => renderPostCard(post, hasActiveFlow, chainSet, activeThread, idx, visiblePosts.length))
    .join('');

  requestAnimationFrame(() => drawFlowLines(chainIds));
}

function renderPostCard(post, hasActiveFlow, chainSet, activeThread, visibleIndex, visibleTotal) {
  const thread = getThreadForPost(post.id);
  const threadChain = thread ? getThreadPostsChronological(thread) : [];
  const inMultiThread = thread && threadChain.length >= 2;
  const stepIndex = thread ? threadChain.findIndex((c) => c.id === post.id) : -1;
  const threadColor = thread ? getThreadColor(thread) : '';

  const isSelected = hasActiveFlow && chainSet.has(post.id);
  const isCurrent = isSelected && state.activeStepPostId === post.id;
  const isDimmed = hasActiveFlow && !isSelected;

  const isImageType = post.tipo === 'imagem';
  const isMapType = post.tipo === 'mapa';
  const isLyrics = post.tipo === 'letra';
  const alreadySaved = getSavedItemsContainingPost(post.id).length > 0;
  const isDraggable = !state.orderLocked;
  const menuOpen = state.openCardMenuPostId === post.id;

  const isLong = !isImageType && (post.conteudo || '').length > 320;
  const isExpanded = state.expandedPosts.has(post.id);
  const useMarkdown = !isImageType && Boolean(post.conteudo);
  const isShortPlainQuote =
    post.tipo === 'nota' && (post.conteudo || '').length <= 150 && !hasMarkdownBlockSyntax(post.conteudo);

  const contentClasses = ['post-content'];
  if (isLyrics) contentClasses.push('lyrics-style', 'md-rendered');
  else if (isShortPlainQuote) contentClasses.push('quote-style');
  else if (useMarkdown) contentClasses.push('md-rendered');
  if (isLong && !isExpanded) contentClasses.push('collapsed');

  const bodyHtml = !isImageType && post.conteudo
    ? `<div class="${contentClasses.join(' ')}">${
        useMarkdown && !isShortPlainQuote
          ? renderMarkdownHtml(post.conteudo, { interactivePostId: post.id })
          : escapeHtml(post.conteudo)
      }</div>`
    : '';

  let headerBlockHtml = '';
  if (isLyrics && (post.artista || post.titulo)) {
    headerBlockHtml = `<div class="music-mini-header">
      ${post.artista ? `<p class="music-band">${escapeHtml(post.artista)}</p>` : ''}
      ${post.titulo ? `<h3 class="music-title">${escapeHtml(post.titulo)}</h3>` : ''}
    </div>`;
  } else if (!isLyrics && post.titulo) {
    headerBlockHtml = `<h3 class="post-card-title">${escapeHtml(post.titulo)}</h3>`;
  }

  const images = post.imagens || [];
  const imagesHtml = images.length
    ? `<div class="post-images ${images.length === 1 ? 'count-1' : 'count-many'}">${images
        .map((img) => `<div class="post-image-item"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(post.titulo || 'Imagem do card')}" loading="lazy" /></div>`)
        .join('')}</div>`
    : '';

  const stepBadgeHtml =
    inMultiThread || isSelected
      ? `<span class="thread-step-badge" title="Passo ${stepIndex + 1} de ${threadChain.length} na sequência">${stepIndex + 1}/${threadChain.length}</span>`
      : '';

  const cardThreadNavHtml =
    isCurrent && activeThread && threadChain.length >= 2
      ? `<div class="card-thread-nav" data-stop-card="1">
          <button type="button" class="card-thread-nav-btn" data-thread-nav="prev" ${stepIndex <= 0 ? 'disabled' : ''}>← Anterior</button>
          <span class="card-thread-nav-label">${stepIndex + 1} de ${threadChain.length}</span>
          <button type="button" class="card-thread-nav-btn" data-thread-nav="next" ${stepIndex >= threadChain.length - 1 ? 'disabled' : ''}>Próximo →</button>
        </div>`
      : '';

  const touchReorderHtml = isDraggable
    ? `<span class="touch-reorder-group" data-stop-card="1">
        <button type="button" class="touch-move-btn" data-touch-move="-1" ${visibleIndex <= 0 ? 'disabled' : ''} title="Mover para trás" aria-label="Mover card para trás">←</button>
        <button type="button" class="touch-move-btn" data-touch-move="1" ${visibleIndex >= visibleTotal - 1 ? 'disabled' : ''} title="Mover para frente" aria-label="Mover card para frente">→</button>
      </span>`
    : '';

  const styleAttr = threadColor
    ? `style="--card-thread-color:${threadColor}; --card-thread-soft:${hexToRgba(threadColor, 0.14)}; --card-thread-border:${hexToRgba(threadColor, 0.34)};"`
    : '';

  const canDragForLink = canDragCardsToLinkBox();
  const isInLinkBox = canDragForLink && state.composerSelectedCardIds.includes(post.id);

  const classes = [
    'post-card',
    inMultiThread && 'in-thread',
    isImageType && 'is-image-card',
    isSelected && 'is-flow-selected',
    isCurrent && 'is-flow-current',
    isDimmed && 'is-dimmed',
    isDraggable && 'is-draggable',
    canDragForLink && !isDraggable && 'is-link-draggable',
    isInLinkBox && 'is-in-link-box',
    menuOpen && 'has-open-menu',
  ].filter(Boolean).join(' ');

  return `
    <article class="${classes}" data-post-id="${post.id}" ${thread ? `data-thread-id="${thread.id}"` : ''} ${styleAttr}>
      <div class="post-card-top">
        <div class="post-card-top-left">
          ${isDraggable ? `<span class="drag-handle" title="Arrastar card">${ICONS.grip}</span>` : ''}
          ${touchReorderHtml}
          ${stepBadgeHtml}
          <span class="type-badge ${post.tipo}">${getTypeLabel(post.tipo)}</span>
        </div>
        <div class="post-actions" data-stop-card="1">
          <button type="button" class="post-action-btn save-btn ${alreadySaved ? 'is-already-saved' : ''}" data-action="save-to-list" title="${alreadySaved ? 'Já está em Guardados (clique para guardar novamente)' : 'Guardar com título'}" aria-label="Guardar com título">${ICONS.bookmark}</button>
          <button type="button" class="post-action-btn connect-btn" data-action="connect-thread" title="${thread ? 'Editar conexões desta sequência' : 'Conectar a outros cards'}" aria-label="Conectar cards">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          </button>
          <div class="card-more-wrap">
            <button type="button" class="post-action-btn" data-action="toggle-card-menu" title="Mais opções" aria-label="Mais opções do card" aria-expanded="${menuOpen}">${ICONS.more}</button>
            <div class="card-more-dropdown ${menuOpen ? '' : 'hidden'}" role="menu">
              <button type="button" class="card-more-item" data-action="save-to-list" role="menuitem">
                ${ICONS.bookmark}
                <span>Guardar com título</span>
              </button>
              <button type="button" class="card-more-item" data-action="copy" role="menuitem">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                <span>Copiar</span>
              </button>
              <button type="button" class="card-more-item" data-action="edit" role="menuitem">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                <span>Editar</span>
              </button>
              <div class="card-more-divider"></div>
              <button type="button" class="card-more-item danger" data-action="delete" role="menuitem">${ICONS.trash}<span>Excluir</span></button>
            </div>
          </div>
        </div>
      </div>

      ${headerBlockHtml}
      ${isMapType ? renderMapBlockHtml(post.endereco, `board:${post.id}`, false, post.coordenadas) : ''}
      ${isLyrics && post.audios?.length ? renderAudioPlaylistHtml(post.audios, `board:${post.id}`) : ''}
      ${isLyrics && post.youtubeUrl ? renderYouTubeBlockHtml(post.youtubeUrl, `board:${post.id}`) : ''}
      ${bodyHtml}
      ${isLong ? `<button type="button" class="expand-btn" data-action="toggle-expand">${isExpanded ? 'Mostrar menos' : 'Ler tudo'}</button>` : ''}
      ${imagesHtml}
      ${isImageType && post.descricao ? `<div class="image-details-bar" data-open-img-details="${post.id}"><span>Detalhes</span></div>` : ''}
      ${cardThreadNavHtml}

      <div class="post-card-footer">
        <time class="post-time" datetime="${post.criadoEm}">${formatDateShort(post.criadoEm)}</time>
      </div>
    </article>
  `;
}

// funcao que desenha as linhas svg ligando um card ao outro na ordem da sequencia
function drawFlowLines(chainIds) {
  const svg = els.flowSvgLayer;
  svg.innerHTML = '';

  const ids =
    chainIds ||
    (state.activeThreadId
      ? getThreadPostsChronological(getThreadById(state.activeThreadId)).map((p) => p.id)
      : []);

  if (state.activeView !== 'board' || !ids || ids.length < 2) return;

  const trackRect = els.kanbanTrack.getBoundingClientRect();
  svg.setAttribute('width', String(els.kanbanTrack.scrollWidth));
  svg.setAttribute('height', String(els.kanbanTrack.scrollHeight));
  svg.setAttribute('viewBox', `0 0 ${els.kanbanTrack.scrollWidth} ${els.kanbanTrack.scrollHeight}`);

  const cardEls = ids
    .map((id) => els.kanbanColumns.querySelector(`.post-card[data-post-id="${CSS.escape(id)}"]`))
    .filter(Boolean);

  if (cardEls.length < 2) return;
  const NS = 'http://www.w3.org/2000/svg';

  for (let i = 0; i < cardEls.length - 1; i++) {
    const rectA = cardEls[i].getBoundingClientRect();
    const rectB = cardEls[i + 1].getBoundingClientRect();

    const aX = rectA.left - trackRect.left + rectA.width / 2;
    const aY = rectA.top - trackRect.top + rectA.height / 2;
    const bX = rectB.left - trackRect.left + rectB.width / 2;
    const bY = rectB.top - trackRect.top + rectB.height / 2;

    // decide se a curva sai pelos lados (mesma linha) ou por cima/baixo (linhas diferentes)
    const sameRow = Math.abs(aY - bY) < Math.min(rectA.height, rectB.height) * 0.7;
    let x1, y1, x2, y2, c1x, c1y, c2x, c2y;

    if (sameRow) {
      const dir = bX >= aX ? 1 : -1;
      x1 = (dir === 1 ? rectA.right : rectA.left) - trackRect.left;
      y1 = aY;
      x2 = (dir === 1 ? rectB.left : rectB.right) - trackRect.left;
      y2 = bY;
      const dx = Math.max(36, Math.abs(x2 - x1) * 0.45) * dir;
      c1x = x1 + dx;
      c1y = y1;
      c2x = x2 - dx;
      c2y = y2;
    } else {
      const dir = bY > aY ? 1 : -1;
      x1 = aX;
      y1 = (dir === 1 ? rectA.bottom : rectA.top) - trackRect.top;
      x2 = bX;
      y2 = (dir === 1 ? rectB.top : rectB.bottom) - trackRect.top;
      const dy = Math.max(42, Math.abs(y2 - y1) * 0.48) * dir;
      c1x = x1;
      c1y = y1 + dy;
      c2x = x2;
      c2y = y2 - dy;
    }

    // d define o formato da curva bezier entre os dois cards
    const d = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;

    const glow = document.createElementNS(NS, 'path');
    glow.setAttribute('d', d);
    glow.setAttribute('class', 'flow-path-glow');
    svg.appendChild(glow);

    const line = document.createElementNS(NS, 'path');
    line.setAttribute('d', d);
    line.setAttribute('class', 'flow-path-line');
    svg.appendChild(line);

    // anima a linha sendo desenhada na tela
    const length = line.getTotalLength();
    line.style.strokeDasharray = `${length}`;
    line.style.strokeDashoffset = `${length}`;
    line.getBoundingClientRect();
    line.style.strokeDashoffset = '0';

    [[x1, y1], [x2, y2]].forEach(([cx, cy]) => {
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', String(cy));
      dot.setAttribute('r', '4.5');
      dot.setAttribute('class', 'flow-anchor-dot');
      svg.appendChild(dot);
    });
  }
}


export {
  getBoardZoomLimits,
  showBoardZoomPill,
  applyBoardZoomColumns,
  stepBoardZoomColumns,
  renderRightSidebar,
  renderSearchFilterChips,
  renderSearchFilterDropdown,
  setSearchDropdownOpen,
  applySearchFilterKey,
  clearAllBoardSearchFilters,
  renderBoardFilters,
  activateThreadAtCard,
  scrollActiveStepIntoView,
  navigateActiveThread,
  applyActiveFlowColor,
  renderBoard,
  renderPostCard,
  drawFlowLines,
};
