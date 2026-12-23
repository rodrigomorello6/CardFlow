// lixeira dentro do menu ⋮: permite restaurar itens apagados ou destruir definitivamente liberando espaco
import { state, els } from '../state/store.js';
import {
  generateId,
  escapeHtml,
  estimatePayloadBytes,
  formatBytesCompact,
} from '../utils/sanitize.js';
import { formatDateShort, getPostSummary, getTypeLabel } from '../utils/format.js';
import { pushMobileLayer, popMobileLayer, showToast } from '../utils/viewport.js';
import { persistState, updateStorageEstimate } from '../services/db.js';
import { stopAudioForOwner, revokeAudioUrlsForTracks } from '../services/audioPlayer.js';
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
    if (!state.savedItems.some((s) => s.id === entry.item.id)) {
      const pos = entry.prevSavedIndex >= 0 ? Math.min(entry.prevSavedIndex, state.savedItems.length) : 0;
      state.savedItems.splice(pos, 0, entry.item);
    }
  }

  await persistState();
  renderAll();
  if (!els.trashModalBackdrop.classList.contains('hidden')) renderTrashModal();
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
  renderTrashModal();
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
      renderTrashModal();
      updateStorageEstimate();
      showToast('Lixeira esvaziada e espaço liberado!');
    },
  });
}

function renderTrashModal() {
  const totalBytes = state.trash.reduce((sum, entry) => sum + estimatePayloadBytes(entry.item), 0);
  els.trashSummaryText.textContent = state.trash.length
    ? `${state.trash.length} ${state.trash.length === 1 ? 'item' : 'itens'} na lixeira · ~${formatBytesCompact(totalBytes)} ocupados`
    : 'A lixeira está vazia — nenhum espaço extra sendo usado.';
  els.emptyTrashBtn.disabled = state.trash.length === 0;

  if (!state.trash.length) {
    els.trashList.innerHTML =
      '<div class="trash-empty">Nenhum item apagado. Quando você excluir um card ou item guardado, ele aparece aqui para restaurar ou destruir definitivamente.</div>';
    return;
  }

  els.trashList.innerHTML = state.trash
    .map((entry) => {
      const isSaved = entry.kind === 'saved';
      const title = isSaved ? entry.item.titulo : getPostSummary(entry.item);
      const badgeLabel = isSaved ? 'Guardado' : getTypeLabel(entry.item.tipo);
      const bytes = estimatePayloadBytes(entry.item);
      const mediaNote = !isSaved
        ? [
            entry.item.imagens?.length ? `${entry.item.imagens.length} img` : '',
            entry.item.audios?.length ? `${entry.item.audios.length} áudio(s)` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : `${(entry.item.cards || []).length} card(s)`;

      return `
        <div class="trash-item" data-trash-id="${entry.id}">
          <div class="trash-item-info">
            <div class="trash-item-top">
              <span class="trash-kind-badge ${isSaved ? 'is-saved' : ''}">${escapeHtml(badgeLabel)}</span>
              <span class="trash-size-badge">${formatBytesCompact(bytes)}</span>
              ${mediaNote ? `<span class="trash-media-note">${escapeHtml(mediaNote)}</span>` : ''}
            </div>
            <strong class="trash-item-title">${escapeHtml(title)}</strong>
            <span class="trash-item-date">Apagado em ${formatDateShort(entry.deletedAt)}</span>
          </div>
          <div class="trash-item-actions">
            <button type="button" class="secondary-btn btn-sm" data-trash-action="restore" data-trash-id="${entry.id}">Restaurar</button>
            <button type="button" class="danger-outline-btn btn-sm" data-trash-action="destroy" data-trash-id="${entry.id}">Excluir definitivo</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function openTrashModal() {
  renderTrashModal();
  els.trashModalBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:trash');
}

function closeTrashModal(fromPopstate = false) {
  els.trashModalBackdrop.classList.add('hidden');
  popMobileLayer('modal:trash', fromPopstate);
}

export {
  movePostToTrash,
  moveSavedItemToTrash,
  restoreTrashEntry,
  requestPermanentDeleteTrashEntry,
  permanentlyDeleteTrashEntry,
  requestEmptyTrash,
  renderTrashModal,
  openTrashModal,
  closeTrashModal,
};
