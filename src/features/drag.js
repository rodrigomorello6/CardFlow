// motor de arraste via Pointer Events com animacao FLIP, soltar na box de ligacoes e zoom por pinca no Quadro
import { state, els } from '../state/store.js';
import { canDragCardsToLinkBox, showToast } from '../utils/viewport.js';
import { applyBoardVisualOrder } from './threads.js';
import { renderBoard, stepBoardZoomColumns } from './board.js';
import { renderComposerThreadChips } from './composer.js';

let suppressNextBoardClick = false;

function consumeSuppressedBoardClick() {
  if (!suppressNextBoardClick) return false;
  suppressNextBoardClick = false;
  return true;
}

function bindBoardDragAndZoomEvents() {
  // motor de arraste via Pointer Events (evita cancelamento do drag nativo do Chrome ao mover a previa na grade)
  let activeCardDrag = null;
  
  let dragAutoScrollRaf = null;
  
  const stopDragAutoScroll = () => {
    if (dragAutoScrollRaf) {
      cancelAnimationFrame(dragAutoScrollRaf);
      dragAutoScrollRaf = null;
    }
  };
  
  const sanitizeDragClone = (el) => {
    el.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
    el.querySelectorAll('iframe').forEach((frame) => frame.remove());
    return el;
  };
  
  const isPointerOverLinkBox = (clientX, clientY) => {
    if (!els.composerThreadBox) return false;
    const rect = els.composerThreadBox.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    return (
      clientX >= rect.left - 12 &&
      clientX <= rect.right + 12 &&
      clientY >= rect.top - 12 &&
      clientY <= rect.bottom + 12
    );
  };
  
  // anima suavemente os cards vizinhos deslizando para abrir o espaco vazio (FLIP)
  const moveGhostWithFlip = (grid, ghost, refNode) => {
    const siblings = Array.from(grid.children).filter(
      (el) => el.classList.contains('post-card') && !el.classList.contains('is-drag-source-hidden') && el !== ghost
    );
    const firstRects = new Map();
    for (const el of siblings) {
      firstRects.set(el, el.getBoundingClientRect());
    }
  
    if (refNode) grid.insertBefore(ghost, refNode);
    else grid.appendChild(ghost);
  
    const moved = [];
    for (const el of siblings) {
      const first = firstRects.get(el);
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      moved.push(el);
    }
  
    if (moved.length === 0) return;
    void grid.offsetHeight;
    const until = performance.now() + 230;
    for (const el of moved) {
      el._flipUntil = until;
      el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
    }
  };
  
  const updateGhostPosition = (drag, clientX, clientY) => {
    const grid = drag.grid;
    const ghost = drag.ghostEl;
    if (!grid || !ghost || ghost.parentElement !== grid) return;
  
    const siblings = Array.from(grid.children).filter(
      (el) => el.classList.contains('post-card') && !el.classList.contains('is-drag-source-hidden') && el !== ghost
    );
    if (siblings.length === 0) return;
  
    // acha o card sob o ponteiro (ignora os que estao no meio do deslize para evitar tremor)
    const now = performance.now();
    let target = null;
    let targetRect = null;
    for (const el of siblings) {
      if (now < (el._flipUntil || 0)) continue;
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        target = el;
        targetRect = rect;
        break;
      }
    }
  
    if (target && targetRect) {
      const allItems = Array.from(grid.children).filter(
        (el) => el === ghost || (el.classList.contains('post-card') && !el.classList.contains('is-drag-source-hidden'))
      );
      const ghostIdx = allItems.indexOf(ghost);
      const targetIdx = allItems.indexOf(target);
      if (ghostIdx === -1 || targetIdx === -1) return;
  
      const ghostRect = ghost.getBoundingClientRect();
      const sameColumn = Math.abs(targetRect.left - ghostRect.left) < 24;
  
      // na mesma coluna (ou mobile 1 coluna), evita oscilacao entre cards de alturas diferentes
      if (sameColumn) {
        const minH = Math.min(targetRect.height, ghostRect.height);
        if (ghostIdx < targetIdx && clientY < targetRect.bottom - minH * 0.65) return;
        if (ghostIdx > targetIdx && clientY > targetRect.top + minH * 0.65) return;
      }
  
      if (ghostIdx < targetIdx) {
        moveGhostWithFlip(grid, ghost, target.nextElementSibling);
      } else if (ghostIdx > targetIdx) {
        moveGhostWithFlip(grid, ghost, target);
      }
      return;
    }
  
    // se arrastou para area vazia depois do ultimo card, move o espaco vazio para o final da grade
    const lastCard = siblings[siblings.length - 1];
    if (now < (lastCard._flipUntil || 0)) return;
    const lastRect = lastCard.getBoundingClientRect();
    if (clientY > lastRect.bottom + 4 || (clientY >= lastRect.top && clientX > lastRect.right + 4)) {
      if (ghost.nextElementSibling) moveGhostWithFlip(grid, ghost, null);
    }
  };
  
  const runDragAutoScroll = () => {
    if (!activeCardDrag || !activeCardDrag.active) {
      dragAutoScrollRaf = null;
      return;
    }
    const y = activeCardDrag.lastY;
    const vp = els.kanbanViewport;
    const vpRect = vp ? vp.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const edge = 70;
    let delta = 0;
    if (y < vpRect.top + edge) {
      delta = -Math.ceil(((vpRect.top + edge - y) / edge) * 14);
    } else if (!activeCardDrag.overLinkBox && y > vpRect.bottom - edge) {
      delta = Math.ceil(((y - (vpRect.bottom - edge)) / edge) * 14);
    }
    if (delta !== 0) {
      if (vp && vp.scrollHeight > vp.clientHeight) {
        vp.scrollTop += delta;
      } else {
        window.scrollBy(0, delta);
      }
      if (activeCardDrag.canReorder && !activeCardDrag.overLinkBox) {
        updateGhostPosition(activeCardDrag, activeCardDrag.lastX, activeCardDrag.lastY);
      }
    }
    dragAutoScrollRaf = requestAnimationFrame(runDragAutoScroll);
  };
  
  const cleanupCardDrag = (restoreSource = true) => {
    stopDragAutoScroll();
    if (!activeCardDrag) return;
    const drag = activeCardDrag;
    activeCardDrag = null;
  
    window.removeEventListener('pointermove', onCardPointerMove);
    window.removeEventListener('pointerup', onCardPointerUp);
    window.removeEventListener('pointercancel', onCardPointerCancel);
    window.removeEventListener('keydown', onCardDragKeydown);
  
    if (drag.floatingEl) drag.floatingEl.remove();
    if (drag.ghostEl) drag.ghostEl.remove();
    if (drag.grid) {
      Array.from(drag.grid.children).forEach((el) => {
        el.style.transition = '';
        el.style.transform = '';
        delete el._flipUntil;
      });
    }
    if (restoreSource && drag.cardEl) {
      drag.cardEl.classList.remove('is-drag-source-hidden', 'is-dragging');
    }
    document.body.classList.remove('is-card-dragging');
    els.composerThreadBox.classList.remove('is-drop-active');
    state.draggingPostId = null;
  };
  
  const onCardDragKeydown = (e) => {
    if (e.key === 'Escape' && activeCardDrag) {
      e.preventDefault();
      cleanupCardDrag(true);
    }
  };
  
  const onCardPointerMove = (e) => {
    const drag = activeCardDrag;
    if (!drag || e.pointerId !== drag.pointerId) return;
  
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  
    if (!drag.active) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist < 7) return;
  
      drag.active = true;
      state.draggingPostId = drag.postId;
      window.getSelection?.()?.removeAllRanges?.();
      document.body.classList.add('is-card-dragging');
  
      const rect = drag.cardEl.getBoundingClientRect();
      drag.offsetX = drag.startX - rect.left;
      drag.offsetY = drag.startY - rect.top;
  
      // cria o card flutuante que acompanha o ponteiro
      const floating = sanitizeDragClone(drag.cardEl.cloneNode(true));
      floating.classList.remove('is-dragging', 'is-drag-source-hidden', 'is-flow-selected', 'is-flow-current', 'has-open-menu');
      floating.classList.add('card-drag-floating');
      floating.style.width = `${rect.width}px`;
      floating.style.height = `${rect.height}px`;
      document.body.appendChild(floating);
      drag.floatingEl = floating;
  
      // quando destravado, abre um espaco vazio tracejado/esmaecido exatamente onde o card vai ficar
      if (drag.canReorder && drag.grid && drag.cardEl.parentElement === drag.grid) {
        const ghost = document.createElement('div');
        ghost.className = 'post-card card-drop-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.height = `${Math.max(96, Math.round(rect.height))}px`;
        ghost.innerHTML = '<span class="card-drop-ghost-label">Soltar aqui</span>';
        drag.grid.insertBefore(ghost, drag.cardEl);
        drag.cardEl.classList.add('is-drag-source-hidden');
        drag.ghostEl = ghost;
      } else {
        drag.cardEl.classList.add('is-dragging');
      }
  
      dragAutoScrollRaf = requestAnimationFrame(runDragAutoScroll);
    }
  
    e.preventDefault();
    const x = e.clientX - drag.offsetX;
    const y = e.clientY - drag.offsetY;
    drag.floatingEl.style.transform = `translate3d(${x}px, ${y}px, 0) scale(0.98) rotate(1deg)`;
  
    const overLinkBox = drag.canDropToLinkBox && isPointerOverLinkBox(e.clientX, e.clientY);
    drag.overLinkBox = overLinkBox;
    els.composerThreadBox.classList.toggle('is-drop-active', overLinkBox);
    drag.floatingEl.classList.toggle('is-over-link-box', overLinkBox);
    if (drag.ghostEl) drag.ghostEl.classList.toggle('is-muted-for-link', overLinkBox);
  
    if (drag.canReorder && !overLinkBox) {
      updateGhostPosition(drag, e.clientX, e.clientY);
    }
  };
  
  const onCardPointerUp = async (e) => {
    const drag = activeCardDrag;
    if (!drag || e.pointerId !== drag.pointerId) return;
  
    if (!drag.active) {
      cleanupCardDrag(true);
      return;
    }
  
    suppressNextBoardClick = true;
    setTimeout(() => {
      suppressNextBoardClick = false;
    }, 140);
  
    const postId = drag.postId;
    const droppedOnLinkBox = drag.overLinkBox && drag.canDropToLinkBox;
    const movedDistance = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
  
    let nextVisibleOrder = null;
    if (!droppedOnLinkBox && drag.canReorder && drag.ghostEl && drag.grid) {
      nextVisibleOrder = [];
      for (const child of Array.from(drag.grid.children)) {
        if (child === drag.ghostEl) {
          nextVisibleOrder.push(postId);
        } else if (
          child.classList.contains('post-card') &&
          !child.classList.contains('is-drag-source-hidden') &&
          child.dataset.postId
        ) {
          nextVisibleOrder.push(child.dataset.postId);
        }
      }
    }
  
    const wasLocked = !drag.canReorder;
    cleanupCardDrag(true);
  
    if (droppedOnLinkBox) {
      if (!state.posts.some((p) => p.id === postId)) return;
      if (state.composerSelectedCardIds.includes(postId)) {
        renderBoard();
        return showToast('Este card já está na box de ligações.');
      }
      state.composerSelectedCardIds.push(postId);
      renderComposerThreadChips();
      renderBoard();
      return;
    }
  
    if (nextVisibleOrder && nextVisibleOrder.length >= 2) {
      await applyBoardVisualOrder(nextVisibleOrder);
      return;
    }
  
    if (wasLocked && movedDistance > 45) {
      showToast('Ordem fixa ativada — clique no cadeado no topo para mover cards ou solte na box de ligações.');
    }
  };
  
  const onCardPointerCancel = () => {
    cleanupCardDrag(true);
  };
  
  // impede o arraste nativo de imagem/texto interferir no Pointer Events dos cards
  els.kanbanColumns.addEventListener('dragstart', (e) => {
    if (!state.orderLocked || canDragCardsToLinkBox()) {
      e.preventDefault();
    }
  });
  
  els.kanbanColumns.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canReorder = !state.orderLocked;
    const canDropToLinkBox = canDragCardsToLinkBox();
    if (!canReorder && !canDropToLinkBox) return;
  
    const card = e.target.closest('.post-card');
    if (!card || !card.dataset.postId) return;
    if (e.target.closest('button, a, input, textarea, select, iframe, label, [data-stop-card]')) return;
  
    // em tela touch, exige segurar na alca de arraste para nao atrapalhar a rolagem da pagina
    if (e.pointerType === 'touch' && !e.target.closest('.drag-handle')) return;
  
    cleanupCardDrag(true);
    activeCardDrag = {
      pointerId: e.pointerId,
      postId: card.dataset.postId,
      cardEl: card,
      grid: card.closest('.cards-board-grid'),
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      offsetX: 0,
      offsetY: 0,
      canReorder,
      canDropToLinkBox,
      overLinkBox: false,
      active: false,
      floatingEl: null,
      ghostEl: null,
    };
  
    window.addEventListener('pointermove', onCardPointerMove, { passive: false });
    window.addEventListener('pointerup', onCardPointerUp);
    window.addEventListener('pointercancel', onCardPointerCancel);
    window.addEventListener('keydown', onCardDragKeydown);
  });
  
  // zoom por pinca com 2 dedos no Quadro (alterna entre 1, 2, 3+ colunas estilo galeria)
  let boardPinchStartDist = 0;
  
  els.kanbanViewport.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length >= 2) {
        // cancela qualquer arraste de card antes de iniciar a pinca
        cleanupCardDrag(true);
        const [t0, t1] = e.touches;
        boardPinchStartDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      }
    },
    { passive: true }
  );
  
  els.kanbanViewport.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 2 || boardPinchStartDist <= 0) return;
      e.preventDefault();
      const [t0, t1] = e.touches;
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      const ratio = dist / boardPinchStartDist;
  
      if (ratio >= 1.24) {
        stepBoardZoomColumns(-1);
        boardPinchStartDist = dist;
      } else if (ratio <= 0.78) {
        stepBoardZoomColumns(1);
        boardPinchStartDist = dist;
      }
    },
    { passive: false }
  );
  
  const endBoardPinch = (e) => {
    if (!e.touches || e.touches.length < 2) boardPinchStartDist = 0;
  };
  els.kanbanViewport.addEventListener('touchend', endBoardPinch, { passive: true });
  els.kanbanViewport.addEventListener('touchcancel', endBoardPinch, { passive: true });

}

export { bindBoardDragAndZoomEvents, consumeSuppressedBoardClick };
