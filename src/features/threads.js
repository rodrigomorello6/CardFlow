// logica de sequencias (fios), cores, ordenacao visual do Quadro e checklists interativos
import { THREAD_PALETTE } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { generateId, normalizeSearchText } from '../utils/sanitize.js';
import { getDateSearchTokens } from '../utils/format.js';
import { persistState, normalizeThread } from '../services/db.js';
import { renderBoard } from './board.js';
import { renderMobileReader } from './reader.js';
import { renderAll } from '../ui/shell.js';


function getThreadColor(thread) {
  const idx =
    typeof thread?.colorIndex === 'number'
      ? Math.abs(thread.colorIndex) % THREAD_PALETTE.length
      : 0;
  const isLight = els.html.getAttribute('data-theme') === 'light';
  return isLight ? THREAD_PALETTE[idx].light : THREAD_PALETTE[idx].dark;
}

// escolhe uma cor que ainda nao foi usada (ou gira a paleta) para a nova sequencia
function getNextThreadColorIndex() {
  const used = new Set(state.threads.map((t) => t.colorIndex % THREAD_PALETTE.length));
  for (let i = 0; i < THREAD_PALETTE.length; i++) {
    if (!used.has(i)) return i;
  }
  return state.threads.length % THREAD_PALETTE.length;
}


// marca ou desmarca um item de checklist direto no card sem precisar abrir a edicao
async function toggleMarkdownCheckboxInPost(postId, lineIndex) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;
  const lines = String(post.conteudo || '').split('\n');
  const target = lines[lineIndex];
  if (typeof target !== 'string') return;

  const updated = target.replace(/^(\s*[-*]\s+\[)([ xX])(\]\s+.*)$/, (_, pre, mark, rest) => {
    return `${pre}${mark.toLowerCase() === 'x' ? ' ' : 'x'}${rest}`;
  });
  if (updated === target) return;

  lines[lineIndex] = updated;
  post.conteudo = lines.join('\n');
  post.atualizadoEm = new Date().toISOString();
  await persistState();
  renderBoard();
  if (state.mobileReader.open) renderMobileReader();
}


// funcoes de apoio para sequencias e ordem dos cards
function getThreadById(id) {
  return state.threads.find((th) => th.id === id) || null;
}

function getThreadForPost(postId) {
  return state.threads.find((th) => th.cardIds.includes(postId)) || null;
}

// retorna os cards da sequencia na ordem escolhida na box (customOrder) ou por data nos legados
function getThreadPostsChronological(thread) {
  if (!thread) return [];
  const postMap = new Map(state.posts.map((p) => [p.id, p]));
  const list = thread.cardIds.map((id) => postMap.get(id)).filter(Boolean);
  if (thread.customOrder) return list;
  return list.sort((a, b) => new Date(a.criadoEm) - new Date(b.criadoEm));
}

function getSavedItemsContainingPost(postId) {
  return state.savedItems.filter(
    (item) => (item.sourceCardIds || []).includes(postId) || (item.cards || []).some((c) => c.id === postId)
  );
}

function cleanStaleThreads() {
  const validIds = new Set(state.posts.map((p) => p.id));
  state.threads.forEach((th) => {
    th.cardIds = [...new Set(th.cardIds.filter((id) => validIds.has(id)))];
  });
  state.threads = state.threads.filter((th) => th.cardIds.length >= 2);
  state.boardOrder = state.boardOrder.filter((id) => validIds.has(id));
  if (state.activeThreadId && !getThreadById(state.activeThreadId)) {
    state.activeThreadId = null;
    state.activeStepPostId = null;
  }
}

function sortPostsForBoard(postsList) {
  const list = [...postsList];
  if (state.sortOrder === 'manual' && state.boardOrder.length > 0) {
    const orderMap = new Map(state.boardOrder.map((id, idx) => [id, idx]));
    return list.sort((a, b) => {
      const ia = orderMap.has(a.id) ? orderMap.get(a.id) : Number.MAX_SAFE_INTEGER;
      const ib = orderMap.has(b.id) ? orderMap.get(b.id) : Number.MAX_SAFE_INTEGER;
      return ia !== ib ? ia - ib : new Date(b.criadoEm) - new Date(a.criadoEm);
    });
  }
  return list.sort((a, b) => {
    const diff = new Date(a.criadoEm) - new Date(b.criadoEm);
    return state.sortOrder === 'asc' ? diff : -diff;
  });
}

function getBoardPostsFiltered() {
  const q = normalizeSearchText(state.searchQuery.trim());
  const activeThread = getThreadById(state.activeThreadId);
  const activeSet = new Set(activeThread ? activeThread.cardIds : []);

  const filtered = state.posts.filter((post) => {
    if (activeSet.has(post.id)) return true;

    if (state.boardConnectedOnly) {
      const th = getThreadForPost(post.id);
      if (!th || th.cardIds.length < 2) return false;
    }

    if (state.boardTypeFilter !== 'todos' && post.tipo !== state.boardTypeFilter) {
      return false;
    }

    if (q) {
      const audioNames = (post.audios || []).map((a) => a.name).join(' ');
      const hay = normalizeSearchText(
        `${post.titulo} ${post.artista} ${post.endereco} ${post.conteudo} ${post.descricao} ${audioNames} ${getDateSearchTokens(post.criadoEm)}`
      );
      const terms = q.split(/\s+/).filter(Boolean);
      if (!terms.every((t) => hay.includes(t))) return false;
    }

    return true;
  });

  return sortPostsForBoard(filtered);
}

// salva a nova ordem visual calculada a partir da posicao exata da previa esmaecida na grade
async function applyBoardVisualOrder(visibleOrderIds) {
  if (!Array.isArray(visibleOrderIds) || visibleOrderIds.length < 2) return;
  const currentVisible = getBoardPostsFiltered().map((p) => p.id);
  const changed =
    visibleOrderIds.length === currentVisible.length &&
    visibleOrderIds.some((id, idx) => id !== currentVisible[idx]);
  if (!changed) return;

  const currentFull = sortPostsForBoard(state.posts).map((p) => p.id);
  const visibleSet = new Set(visibleOrderIds);
  let cursor = 0;
  const merged = currentFull.map((id) => (visibleSet.has(id) ? visibleOrderIds[cursor++] : id));

  state.boardOrder = merged;
  state.sortOrder = 'manual';
  await persistState();
  renderAll();
}

// muda a posicao visual de um card no quadro sem alterar a ordem das sequencias
async function reorderBoardCard(draggedId, targetId) {
  if (!draggedId || !targetId || draggedId === targetId) return;
  const order = sortPostsForBoard(state.posts).map((p) => p.id);
  const fromIdx = order.indexOf(draggedId);
  const toIdx = order.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return;

  order.splice(fromIdx, 1);
  order.splice(toIdx, 0, draggedId);
  state.boardOrder = order;
  state.sortOrder = 'manual';
  await persistState();
  renderAll();
}

async function moveBoardCardByOffset(postId, delta) {
  const visibleIds = getBoardPostsFiltered().map((p) => p.id);
  const idx = visibleIds.indexOf(postId);
  const targetIdx = idx + delta;
  if (idx === -1 || targetIdx < 0 || targetIdx >= visibleIds.length) return;
  await reorderBoardCard(postId, visibleIds[targetIdx]);
}


function mergeCardsIntoThread(cardIds, preferredThreadId = null, preferredColorIndex = null, preserveOrder = false) {
  const uniqueIds = [...new Set(cardIds.filter((id) => state.posts.some((p) => p.id === id)))];
  if (uniqueIds.length < 2) return null;

  const validColor =
    typeof preferredColorIndex === 'number' && Number.isFinite(preferredColorIndex)
      ? Math.abs(Math.floor(preferredColorIndex)) % THREAD_PALETTE.length
      : null;

  if (preserveOrder) {
    // remove os cards de outras sequencias e monta o fio na ordem exata da box (1 -> 2 -> 3)
    uniqueIds.forEach((id) => {
      const other = getThreadForPost(id);
      if (other) other.cardIds = other.cardIds.filter((cid) => cid !== id);
    });
    cleanStaleThreads();

    const postMap = new Map(state.posts.map((p) => [p.id, p]));
    const colorIdx = validColor !== null ? validColor : getNextThreadColorIndex();
    const created = normalizeThread({
      id: generateId('thread'),
      cardIds: uniqueIds,
      colorIndex: colorIdx,
      customOrder: true,
      criadoEm: postMap.get(uniqueIds[0]).criadoEm,
    }, colorIdx);
    state.threads.push(created);
    return created;
  }

  let target = preferredThreadId ? getThreadById(preferredThreadId) : null;
  if (!target) {
    for (const id of uniqueIds) {
      const existing = getThreadForPost(id);
      if (existing) {
        target = existing;
        break;
      }
    }
  }

  if (target) {
    uniqueIds.forEach((id) => {
      const other = getThreadForPost(id);
      if (other && other.id !== target.id) {
        other.cardIds = other.cardIds.filter((cid) => cid !== id);
      }
      if (!target.cardIds.includes(id)) target.cardIds.push(id);
    });
    if (validColor !== null) target.colorIndex = validColor;
    cleanStaleThreads();
    return target;
  }

  const postMap = new Map(state.posts.map((p) => [p.id, p]));
  uniqueIds.sort((a, b) => new Date(postMap.get(a).criadoEm) - new Date(postMap.get(b).criadoEm));
  const colorIdx = validColor !== null ? validColor : getNextThreadColorIndex();
  const created = normalizeThread({
    id: generateId('thread'),
    cardIds: uniqueIds,
    colorIndex: colorIdx,
    customOrder: false,
    criadoEm: postMap.get(uniqueIds[0]).criadoEm,
  }, colorIdx);
  state.threads.push(created);
  return created;
}

export {
  getThreadColor,
  getNextThreadColorIndex,
  toggleMarkdownCheckboxInPost,
  getThreadById,
  getThreadForPost,
  getThreadPostsChronological,
  getSavedItemsContainingPost,
  cleanStaleThreads,
  sortPostsForBoard,
  getBoardPostsFiltered,
  applyBoardVisualOrder,
  reorderBoardCard,
  moveBoardCardByOffset,
  mergeCardsIntoThread,
};
