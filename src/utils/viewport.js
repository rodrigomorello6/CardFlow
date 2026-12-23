// deteccao de viewport (mobile, celular deitado, tablet), pilha do botao Voltar, toast e modais seguros
import { state, els } from '../state/store.js';

// detecta celular deitado (tela touch com altura baixa, ex: 844x390 ou 915x412)
const isLandscapePhone = () =>
  window.matchMedia('(hover: none) and (pointer: coarse) and (max-height: 520px)').matches;

// detecta modo mobile (<= 768px ou celular deitado) e gerencia a pilha do botao Voltar nativo
const isMobileViewport = () =>
  window.matchMedia('(max-width: 768px)').matches || isLandscapePhone();


function canDragCardsToLinkBox() {
  if (isMobileViewport()) return state.dockMode === 'link';
  return !state.desktopDockCollapsed;
}

function pushMobileLayer(key) {
  if (!isMobileViewport()) return;
  if (state.mobileNavStack[state.mobileNavStack.length - 1] === key) return;
  state.mobileNavStack.push(key);
  try {
    history.pushState({ cardflowLayer: key }, '');
  } catch {
    // ignora se o ambiente bloquear pushState
  }
}

let pendingHistoryBackSteps = 0;

// agrupa varios history.back() no mesmo ciclo em um unico history.go(-N) para nao dessincronizar popstate
function scheduleHistoryBack(steps = 1) {
  if (steps <= 0) return;
  pendingHistoryBackSteps += steps;
  if (pendingHistoryBackSteps === steps) {
    queueMicrotask(() => {
      const count = pendingHistoryBackSteps;
      pendingHistoryBackSteps = 0;
      if (count <= 0) return;
      state.ignoringPopstateCount += 1;
      try {
        history.go(-count);
      } catch {
        state.ignoringPopstateCount = Math.max(0, state.ignoringPopstateCount - 1);
      }
    });
  }
}

function popMobileLayer(key, fromPopstate = false) {
  const idx = state.mobileNavStack.lastIndexOf(key);
  if (idx === -1) return;
  state.mobileNavStack.splice(idx, 1);
  if (!fromPopstate) {
    scheduleHistoryBack(1);
  }
}


// feedback de toast (com botao opcional ex: "Desfazer")
let toastHideTimer = null;

function showToast(message, options = {}) {
  const { actionLabel = '', onAction = null, duration = actionLabel ? 5000 : 2800 } = options || {};
  clearTimeout(toastHideTimer);

  const toast = document.createElement('div');
  toast.className = 'toast';

  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-msg';
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action-btn';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      clearTimeout(toastHideTimer);
      toast.remove();
      onAction();
    });
    toast.appendChild(btn);
  }

  els.toastContainer.innerHTML = '';
  els.toastContainer.appendChild(toast);
  toastHideTimer = setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, duration);
}

// fecha o modal ao clicar fora somente se o clique comecou e terminou no fundo (evita fechar ao selecionar texto)
// no celular, tocar no fundo nao fecha o modal — apenas o botao X ou o Voltar do aparelho
function bindSafeBackdropClose(backdropEl, onClose, allowOnMobile = false) {
  if (!backdropEl) return;
  let startedOnBackdrop = false;
  backdropEl.addEventListener('pointerdown', (e) => {
    startedOnBackdrop = (allowOnMobile || !isMobileViewport()) && e.target === backdropEl;
  });
  backdropEl.addEventListener('pointercancel', () => {
    startedOnBackdrop = false;
  });
  backdropEl.addEventListener('click', (e) => {
    const shouldClose = startedOnBackdrop && (allowOnMobile || !isMobileViewport()) && e.target === backdropEl;
    startedOnBackdrop = false;
    if (shouldClose) onClose();
  });
}

export {
  isLandscapePhone,
  isMobileViewport,
  canDragCardsToLinkBox,
  pushMobileLayer,
  scheduleHistoryBack,
  popMobileLayer,
  showToast,
  bindSafeBackdropClose,
};
