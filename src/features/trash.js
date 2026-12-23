// pagina dedicada da Lixeira: permite visualizar cards apagados completos, filtrar, restaurar ou destruir definitivamente
import { state, els } from '../state/store.js';
import {
  generateId,
  escapeHtml,
  normalizeSearchText,
  estimatePayloadBytes,
  formatBytesCompact,
} from '../utils/sanitize.js';
import {
  formatDateShort,
  getDateSearchTokens,
  getPostSummary,
  getTypeLabel,
  hasMarkdownBlockSyntax,
  renderMarkdownHtml,
  stripMdPlain,
} from '../utils/format.js';
import { showToast } from '../utils/viewport.js';
import { persistState, updateStorageEstimate } from '../services/db.js';
import { renderMapBlockHtml, renderYouTubeBlockHtml } from '../services/media.js';
import { renderAudioPlaylistHtml, stopAudioForOwner, revokeAudioUrlsForTracks } from '../services/audioPlayer.js';
import { cleanStaleThreads, getSavedItemsContainingPost } from './threads.js';
import { closeMobileReader } from './reader.js';
import { closeSavedDetailModal } from './saved.js';
import { openConfirmDialog, renderAll } from '../ui/shell.js';

function revokeEntryMediaUrls(entry) {
  if (!entry?.item) return;
  if (entry.kind === 'post') {
    stopAudioForOwner(entry.item.id);
    revokeAudioUrlsForTracks(entry.item.audios);
  } else if (entry.kind === 'saved') {
    (entry.item.cards || []).forEach((c) => {
      stopAudioForOwner(c.id);
      revokeAudioUrlsForTracks(c.audios);
    });
  }
}

async function movePostToTrash(postId) {
  const postIdx = state.posts.findIndex((p) => p.id === postId);
  if (postIdx === -1) return;
  const post = state.posts[postIdx];
  const savedRefs = getSavedItemsContainingPost(postId);

  const prevBoardIndex = state.boardOrder.indexOf(postId);
  const prevThreadSnapshots = state.threads
    .filter((th) => th.cardIds.includes(postId))
    .map((th) => ({ ...th, cardIds: [...th.cardIds] }));

  stopAudioForOwner(postId);

  const entry = {
    id: generateId('trash'),
    kind: 'post',
    item: post,
    deletedAt: new Date().toISOString(),
    prevBoardIndex,
    prevSavedIndex: -1,
    prevThreadSnapshots,
  };

  state.posts.splice(postIdx, 1);
  cleanStaleThreads();
  state.composerSelectedCardIds = state.composerSelectedCardIds.filter((id) => id !== postId);
  state.trash.unshift(entry);

  await persistState();
  renderAll();
  showToast(
    savedRefs.length
      ? 'Card movido para a Lixeira (mantido em Guardados).'
      : 'Card movido para a Lixeira.',
    {
      actionLabel: 'Desfazer',
      duration: 5000,
      onAction: () => restoreTrashEntry(entry.id),
    }
  );
}

async function moveSavedItemToTrash(savedItemId) {
  const idx = state.savedItems.findIndex((i) => i.id === savedItemId);
  if (idx === -1) return;
  const item = state.savedItems[idx];

  (item.cards || []).forEach((c) => stopAudioForOwner(c.id));

  const entry = {
    id: generateId('trash'),
    kind: 'saved',
    item,
    deletedAt: new Date().toISOString(),
    prevBoardIndex: -1,
    prevSavedIndex: idx,
    prevThreadSnapshots: [],
  };

  state.savedItems.splice(idx, 1);
  state.trash.unshift(entry);
  if (state.activeSavedItemId === savedItemId) closeSavedDetailModal();
  if (state.mobileReader.open && state.mobileReader.savedItemId === savedItemId) closeMobileReader();

  await persistState();
  renderAll();
  showToast(`"${item.titulo}" movido para a Lixeira.`, {
    actionLabel: 'Desfazer',
    duration: 5000,
    onAction: () => restoreTrashEntry(entry.id),
  });
}

async function restoreTrashEntry(trashId) {
  const idx = state.trash.findIndex((t) => t.id === trashId);
  if (idx === -1) return;
  const [entry] = state.trash.splice(idx, 1);

  if (entry.kind === 'post') {
    stopAudioForOwner(entry.item.id);
    if (!state.posts.some((p) => p.id === entry.item.id)) {
      state.posts.unshift(entry.item);
    }
    if (entry.prevBoardIndex >= 0 && state.boardOrder.length) {
      const cleanOrder = state.boardOrder.filter((id) => id !== entry.item.id);
      cleanOrder.splice(Math.min(entry.prevBoardIndex, cleanOrder.length), 0, entry.item.id);
      state.boardOrder = cleanOrder;
    }
    // restaura sequencias anteriores cujos outros cards ainda existem no Quadro
    const validIds = new Set(state.posts.map((p) => p.id));
    (entry.prevThreadSnapshots || []).forEach((snap) => {
      const existing = state.threads.find((t) => t.id === snap.id);
      const validChain = snap.cardIds.filter((id) => validIds.has(id));
      if (validChain.length < 2) return;
      if (existing) {
        existing.cardIds = validChain;
      } else {
        state.threads.push({ ...snap, cardIds: validChain });
      }
    });
    cleanStaleThreads();
  } else {
    (entry.item.cards || []).forEach((c) => stopAudioForOwner(c.id));
    if (!state.savedItems.some((s) => s.id === entry.item.id)) {
      const pos = entry.prevSavedIndex >= 0 ? Math.min(entry.prevSavedIndex, state.savedItems.length) : 0;
      state.savedItems.splice(pos, 0, entry.item);
    }
  }

  await persistState();
  renderAll();
  showToast(entry.kind === 'post' ? 'Card restaurado para o Quadro!' : 'Item restaurado em Guardados!');
}

function requestPermanentDeleteTrashEntry(trashId) {
  const entry = state.trash.find((t) => t.id === trashId);
  if (!entry) return;
  const title = entry.kind === 'saved' ? entry.item.titulo : getPostSummary(entry.item);

  openConfirmDialog({
    title: 'Destruir permanentemente?',
    message: `Deseja apagar "${title}" de forma definitiva? Ele será destruído do navegador para liberar espaço e não poderá ser recuperado.`,
    confirmLabel: 'Destruir agora',
    onConfirm: async () => {
      await permanentlyDeleteTrashEntry(trashId);
    },
  });
}

async function permanentlyDeleteTrashEntry(trashId) {
  const idx = state.trash.findIndex((t) => t.id === trashId);
  if (idx === -1) return;
  const [entry] = state.trash.splice(idx, 1);
  revokeEntryMediaUrls(entry);
  await persistState();
  renderAll();
  updateStorageEstimate();
  showToast('Item destruído permanentemente.');
}

function requestEmptyTrash() {
  if (!state.trash.length) return;
  openConfirmDialog({
    title: 'Esvaziar toda a Lixeira?',
    message: `Isso vai destruir permanentemente ${state.trash.length} ${state.trash.length === 1 ? 'item' : 'itens'} (incluindo fotos, GIFs e músicas dentro deles) para liberar espaço no navegador. Esta ação não pode ser desfeita.`,
    confirmLabel: 'Sim, esvaziar',
    onConfirm: async () => {
      state.trash.forEach(revokeEntryMediaUrls);
      state.trash = [];
      await persistState();
      renderAll();
      updateStorageEstimate();
      showToast('Lixeira esvaziada e espaço liberado!');
    },
  });
}

// filtra os itens da Lixeira usando a mesma busca inteligente e ordenacao da barra superior
function getFilteredTrashEntries() {
  const q = normalizeSearchText(state.searchQuery.trim());
  const typeFilter = state.boardTypeFilter;

  const filtered = state.trash.filter((entry) => {
    if (!entry?.item) return false;

    if (typeFilter && typeFilter !== 'todos') {
      if (entry.kind === 'post') {
        if (entry.item.tipo !== typeFilter) return false;
      } else {
        const hasType = (entry.item.cards || []).some((c) => c.tipo === typeFilter);
        if (!hasType) return false;
      }
    }

    if (!q) return true;

    if (entry.kind === 'post') {
      const p = entry.item;
      const hay = normalizeSearchText(
        [
          p.titulo,
          p.artista,
          p.endereco,
          p.conteudo,
          p.descricao,
          ...(p.audios || []).map((a) => a.name),
          getTypeLabel(p.tipo),
          getDateSearchTokens(p.criadoEm),
          getDateSearchTokens(entry.deletedAt),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(q);
    }

    const item = entry.item;
    const hay = normalizeSearchText(
      [
        'guardado',
        item.titulo,
        getDateSearchTokens(item.salvoEm),
        getDateSearchTokens(entry.deletedAt),
        ...(item.cards || []).map((c) =>
          [c.titulo, c.artista, c.endereco, c.conteudo, c.descricao, ...(c.audios || []).map((a) => a.name), getTypeLabel(c.tipo)].join(' ')
        ),
        ...(item.notas || []).map((n) => n.texto),
      ]
        .filter(Boolean)
        .join(' ')
    );
    return hay.includes(q);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const diff = new Date(a.deletedAt) - new Date(b.deletedAt);
    return state.sortOrder === 'asc' ? diff : -diff;
  });
  return sorted;
}

// renderiza um card apagado do Quadro mantendo o mesmo visual completo para inspecao antes de restaurar
function renderTrashPostCardHtml(entry) {
  const post = entry.item;
  const isImageType = post.tipo === 'imagem';
  const isLyrics = post.tipo === 'letra';
  const isMapType = post.tipo === 'mapa';
  const bytes = estimatePayloadBytes(post);

  const visibleText = isImageType ? '' : post.conteudo || '';
  const isExpanded = state.expandedPosts.has(`trash:${entry.id}`);
  const isLong = visibleText.length > 260;

  let headerBlockHtml = '';
  if (isLyrics && (post.artista || post.titulo)) {
    headerBlockHtml = `<div class="music-header">
      ${post.artista ? `<div class="music-band-tag">${escapeHtml(post.artista)}</div>` : ''}
      ${post.titulo ? `<h3 class="post-title">${escapeHtml(post.titulo)}</h3>` : ''}
    </div>`;
  } else if (post.titulo) {
    headerBlockHtml = `<h3 class="post-title">${escapeHtml(post.titulo)}</h3>`;
  }

  let bodyHtml = '';
  if (visibleText) {
    const useMd = hasMarkdownBlockSyntax(visibleText) || /\*\*|\*|`|~~/.test(visibleText);
    if (useMd) {
      bodyHtml = `<div class="post-body md-rendered ${isLyrics ? 'is-lyrics' : ''} ${!isExpanded && isLong ? 'clamped' : ''}">${renderMarkdownHtml(visibleText, null)}</div>`;
    } else {
      bodyHtml = `<div class="post-body ${isLyrics ? 'is-lyrics' : ''} ${!isExpanded && isLong ? 'clamped' : ''}">${escapeHtml(visibleText)}</div>`;
    }
  }

  let imagesHtml = '';
  if (isImageType && post.imagens?.length) {
    imagesHtml = `<div class="post-images count-${Math.min(post.imagens.length, 4)}" data-trash-open-img="${entry.id}">
      ${post.imagens
        .map((img) => `<img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(post.titulo || 'Imagem na lixeira')}" loading="lazy" />`)
        .join('')}
    </div>`;
  }

  return `
    <article class="post-card trash-card ${isImageType ? 'is-image-card' : ''}" data-trash-id="${entry.id}">
      <div class="post-card-top">
        <span class="type-badge ${post.tipo}">${escapeHtml(getTypeLabel(post.tipo))}</span>
        <div class="trash-card-badges">
          <span class="trash-size-badge">${formatBytesCompact(bytes)}</span>
        </div>
      </div>

      ${headerBlockHtml}
      ${isMapType ? renderMapBlockHtml(post.endereco, `trash:${post.id}`, false, post.coordenadas) : ''}
      ${isLyrics && post.audios?.length ? renderAudioPlaylistHtml(post.audios, `trash:${post.id}`) : ''}
      ${isLyrics && post.youtubeUrl ? renderYouTubeBlockHtml(post.youtubeUrl, `trash:${post.id}`) : ''}
      ${bodyHtml}
      ${isLong ? `<button type="button" class="expand-btn" data-trash-toggle-expand="${entry.id}">${isExpanded ? 'Mostrar menos' : 'Ler tudo'}</button>` : ''}
      ${imagesHtml}
      ${isImageType && post.descricao ? `<div class="image-details-bar" data-trash-open-img="${entry.id}"><span>Detalhes</span></div>` : ''}

      <div class="post-card-footer trash-card-meta">
        <time class="post-time" datetime="${entry.deletedAt}">Apagado em ${formatDateShort(entry.deletedAt)}</time>
      </div>

      <div class="trash-card-footer">
        <button type="button" class="trash-restore-btn" data-trash-action="restore" data-trash-id="${entry.id}">Restaurar</button>
        <button type="button" class="danger-outline-btn" data-trash-action="destroy" data-trash-id="${entry.id}">Excluir definitivo</button>
      </div>
    </article>
  `;
}

// renderiza um item Guardado apagado com previa visual dos cards internos
function renderTrashSavedCardHtml(entry) {
  const item = entry.item;
  const bytes = estimatePayloadBytes(item);
  const cards = item.cards || [];
  const notesCount = (item.notas || []).length;

  const previewsHtml = cards
    .slice(0, 3)
    .map((card, idx) => {
      const thumb = card.tipo === 'imagem' && card.imagens?.[0]?.dataUrl
        ? `<img class="trash-saved-thumb" src="${escapeHtml(card.imagens[0].dataUrl)}" alt="${escapeHtml(card.titulo || 'Imagem')}" loading="lazy" />`
        : '';
      const text = card.titulo || card.artista || card.endereco || stripMdPlain(card.conteudo || card.descricao || '').slice(0, 72) || getTypeLabel(card.tipo);
      const audioCount = card.audios?.length ? ` · ♪ ${card.audios.length}` : '';
      return `
        <div class="trash-saved-mini" ${card.tipo === 'imagem' && card.imagens?.length ? `data-trash-open-saved-img="${entry.id}" data-trash-card-idx="${idx}"` : ''}>
          ${thumb}
          <div class="trash-saved-mini-body">
            <span class="type-badge ${card.tipo}">${escapeHtml(getTypeLabel(card.tipo))}</span>
            <span class="trash-saved-mini-text">${escapeHtml(text)}${escapeHtml(audioCount)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const extraCount = cards.length > 3 ? `<span class="trash-saved-more">+ ${cards.length - 3} card(s) nesta sequência</span>` : '';

  return `
    <article class="post-card trash-card is-saved-trash" data-trash-id="${entry.id}">
      <div class="post-card-top">
        <span class="trash-kind-badge is-saved">Guardado · ${cards.length} ${cards.length === 1 ? 'card' : 'cards'}</span>
        <div class="trash-card-badges">
          <span class="trash-size-badge">${formatBytesCompact(bytes)}</span>
        </div>
      </div>

      <h3 class="post-title">${item.pinned ? '★ ' : ''}${escapeHtml(item.titulo)}</h3>
      ${notesCount ? `<div class="trash-saved-notes-meta">${notesCount} ${notesCount === 1 ? 'anotação salva' : 'anotações salvas'}</div>` : ''}
      <div class="trash-saved-preview-list">${previewsHtml}${extraCount}</div>

      <div class="post-card-footer trash-card-meta">
        <time class="post-time" datetime="${entry.deletedAt}">Apagado em ${formatDateShort(entry.deletedAt)}</time>
      </div>

      <div class="trash-card-footer">
        <button type="button" class="trash-restore-btn" data-trash-action="restore" data-trash-id="${entry.id}">Restaurar</button>
        <button type="button" class="danger-outline-btn" data-trash-action="destroy" data-trash-id="${entry.id}">Excluir definitivo</button>
      </div>
    </article>
  `;
}

function renderTrashPage() {
  const totalCount = state.trash.length;
  const totalBytes = state.trash.reduce((sum, entry) => sum + estimatePayloadBytes(entry.item), 0);
  const filtered = getFilteredTrashEntries();
  const hasFilter = Boolean(state.searchQuery.trim() || state.boardTypeFilter !== 'todos');

  if (els.trashPageCountBadge) {
    els.trashPageCountBadge.textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'itens'}`;
  }

  els.trashSummaryText.textContent = totalCount
    ? `${totalCount} ${totalCount === 1 ? 'item' : 'itens'} na lixeira · ~${formatBytesCompact(totalBytes)} ocupados no navegador`
    : 'A lixeira está vazia — nenhum espaço extra sendo usado.';
  els.emptyTrashBtn.disabled = totalCount === 0;

  if (!totalCount) {
    const backLabel = state.previousView === 'timeline' ? 'Voltar para Guardados' : 'Voltar para o Quadro';
    els.trashList.innerHTML = `
      <div class="trash-empty-state">
        <strong>Sua Lixeira está vazia</strong>
        <p>Quando você apagar um card do Quadro ou um item de Guardados, ele aparece aqui completo para você revisar, restaurar ou excluir definitivamente.</p>
        <button type="button" class="secondary-btn" data-trash-go-back="1">${backLabel}</button>
      </div>
    `;
    return;
  }

  if (!filtered.length && hasFilter) {
    els.trashList.innerHTML = `
      <div class="trash-empty-state">
        <strong>Nenhum item encontrado na Lixeira</strong>
        <p>Nenhum card apagado combina com o filtro ou busca atual.</p>
        <button type="button" class="secondary-btn" data-clear-trash-filters="1">Limpar filtros</button>
      </div>
    `;
    return;
  }

  els.trashList.innerHTML = filtered
    .map((entry) => (entry.kind === 'saved' ? renderTrashSavedCardHtml(entry) : renderTrashPostCardHtml(entry)))
    .join('');
}

export {
  movePostToTrash,
  moveSavedItemToTrash,
  restoreTrashEntry,
  requestPermanentDeleteTrashEntry,
  permanentlyDeleteTrashEntry,
  requestEmptyTrash,
  getFilteredTrashEntries,
  renderTrashPage,
};
