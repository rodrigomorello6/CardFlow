// controles globais de interface: tema, confirmacao, LGPD, cadeado, painel lateral, abas e renderAll
import { THEME_KEY, SIDEBAR_KEY } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { isMobileViewport, pushMobileLayer, popMobileLayer } from '../utils/viewport.js';
import { updateStorageStats, updateStorageEstimate } from '../services/db.js';
import { syncMapPickerTheme } from '../services/media.js';
import { renderBoard, drawFlowLines, renderRightSidebar, setSearchDropdownOpen } from '../features/board.js';
import { renderSavedListView, renderSavedDetailModal, setTimelineCalendarOpen } from '../features/saved.js';
import {
  setDockMode,
  renderDockLinkColorSwatches,
  renderComposerThreadChips,
  updateDockSummary,
  renderPickerColorSwatches,
} from '../features/composer.js';
import { renderMobileReader } from '../features/reader.js';

// modal de confirmacao reutilizado ao apagar cards, guardados ou limpar tudo
function openConfirmDialog({ title, message, safeNote = '', confirmLabel = 'Confirmar', onConfirm }) {
  state.confirmAction = onConfirm;
  els.confirmDialogTitle.textContent = title;
  els.confirmDialogMessage.textContent = message;
  els.confirmDialogSafeNote.textContent = safeNote;
  els.confirmDialogSafeNote.classList.toggle('hidden', !safeNote);
  els.acceptConfirmDialogBtn.textContent = confirmLabel;
  els.confirmDialogBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:confirm');
  requestAnimationFrame(() => els.cancelConfirmDialogBtn.focus());
}

function closeConfirmDialog(fromPopstate = false) {
  state.confirmAction = null;
  els.confirmDialogBackdrop.classList.add('hidden');
  popMobileLayer('modal:confirm', fromPopstate);
}

// controles de tema, cadeado, painel lateral e dock
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  els.html.setAttribute('data-theme', saved === 'light' ? 'light' : 'dark');
}

function toggleTheme() {
  const next = els.html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  els.html.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  syncMapPickerTheme();
  renderAll();
  if (state.activeSavedItemId) renderSavedDetailModal();
  if (!els.pickerModalBackdrop.classList.contains('hidden')) renderPickerColorSwatches();
  if (state.mobileReader.open) renderMobileReader();
  renderDockLinkColorSwatches();
}

function openPrivacyModal() {
  els.privacyModalBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:privacy');
  requestAnimationFrame(() => els.okPrivacyModalBtn.focus());
}

function closePrivacyModal(fromPopstate = false) {
  els.privacyModalBackdrop.classList.add('hidden');
  popMobileLayer('modal:privacy', fromPopstate);
}

function setOrderLocked(locked) {
  state.orderLocked = Boolean(locked);
  els.orderLockBtn.classList.toggle('is-unlocked', !state.orderLocked);
  els.orderLockBtn.setAttribute('aria-pressed', String(state.orderLocked));
  els.orderLockBtn.title = state.orderLocked
    ? 'Destravar para mover e reordenar os cards'
    : 'Fixar cards na ordem atual';
  els.orderLockLabel.textContent = state.orderLocked ? 'Ordem fixa' : 'Mover cards';
  els.orderLockBtn.querySelector('.icon-lock-closed').classList.toggle('hidden', !state.orderLocked);
  els.orderLockBtn.querySelector('.icon-lock-open').classList.toggle('hidden', state.orderLocked);
  els.dragModeBanner.classList.toggle('hidden', state.orderLocked);
  renderBoard();
}

function setSidebarOpen(open) {
  state.sidebarOpen = Boolean(open);
  els.rightSidebar.classList.toggle('is-collapsed', !state.sidebarOpen);
  els.sidebarToggleBtn.classList.toggle('active', state.sidebarOpen);
  els.sidebarToggleBtn.setAttribute('aria-pressed', String(state.sidebarOpen));
  localStorage.setItem(SIDEBAR_KEY, state.sidebarOpen ? '1' : '0');
  if (state.activeThreadId && state.activeView === 'board') {
    setTimeout(() => drawFlowLines(), 220);
  }
}


function toggleMoreMenu(forceOpen = null) {
  const isHidden = els.moreMenuDropdown.classList.contains('hidden');
  const shouldOpen = forceOpen === null ? isHidden : Boolean(forceOpen);
  els.moreMenuDropdown.classList.toggle('hidden', !shouldOpen);
  els.moreMenuBtn.setAttribute('aria-expanded', String(shouldOpen));
  if (shouldOpen) updateStorageEstimate();
}

// consulta quanto espaco o site esta ocupando no navegador

function setActiveView(view) {
  state.activeView = view;
  const isBoard = view === 'board';

  if (state.searchDropdownOpen) {
    setSearchDropdownOpen(false);
  }

  if (isBoard && state.timelineCalendarOpen) {
    setTimelineCalendarOpen(false);
  }

  if (!isBoard && isMobileViewport() && state.dockMode !== 'hub') {
    setDockMode('hub');
  }

  els.viewTabs.forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  });

  els.boardWorkspace.classList.toggle('hidden', !isBoard);
  els.composerCard.classList.toggle('hidden', !isBoard);
  els.orderLockBtn.classList.toggle('hidden', !isBoard);
  els.sidebarToggleBtn.classList.toggle('hidden', !isBoard);
  els.timelineViewport.classList.toggle('hidden', isBoard);

  if (!isBoard) {
    els.flowBanner.classList.add('hidden');
    renderSavedListView();
  } else {
    renderBoard();
    renderRightSidebar();
  }
}


function renderAll() {
  const sortLabels = { manual: 'Ordem manual', asc: 'Mais antigos', desc: 'Mais recentes' };
  els.sortOrderLabel.textContent = sortLabels[state.sortOrder] || 'Mais recentes';
  renderComposerThreadChips();
  updateDockSummary();
  if (state.activeView === 'board') {
    renderBoard();
    renderRightSidebar();
  } else {
    renderSavedListView();
  }
  updateStorageStats();
}


export {
  openConfirmDialog,
  closeConfirmDialog,
  initTheme,
  toggleTheme,
  openPrivacyModal,
  closePrivacyModal,
  setOrderLocked,
  setSidebarOpen,
  toggleMoreMenu,
  setActiveView,
  renderAll,
};
