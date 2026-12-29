// ponto de entrada do CardFlow (Vite + ES Modules)
import './styles/index.css';

import { SIDEBAR_KEY, TOUR_KEY, WELCOME_DISMISSED_KEY, BOARD_ZOOM_KEY, LAST_BACKUP_KEY } from './state/constants.js';
import { $, state, els } from './state/store.js';
import { applyMarkdownToolbarAction, matchSearchFilterSuggestions } from './utils/format.js';
import { isMobileViewport, canDragCardsToLinkBox, showToast, bindSafeBackdropClose } from './utils/viewport.js';
import {
  handleAudioControlClick,
  handleAudioControlInput,
  stopAllAudio,
} from './services/audioPlayer.js';
import {
  buildDemoState,
  openDatabase,
  loadPersistedState,
  persistState,
  migrateLoadedState,
  updateStorageEstimate,
} from './services/db.js';
import {
  stopYouTubeByPrefix,
  handleMediaButtonClick,
  getMediaContextRefs,
  clearYouTubePreview,
  renderYouTubePreview,
  clearMapPreview,
  scheduleMapPreview,
  runInlineMapSearch,
  openMapPickerModal,
  closeMapPickerModal,
  confirmMapPicker,
  searchInsideMapPicker,
  locateUserInMapPicker,
} from './services/media.js';
import {
  getThreadForPost,
  toggleMarkdownCheckboxInPost,
  moveBoardCardByOffset,
} from './features/threads.js';
import {
  renderBoard,
  drawFlowLines,
  renderRightSidebar,
  activateThreadAtCard,
  navigateActiveThread,
  renderSearchFilterChips,
  renderSearchFilterDropdown,
  setSearchDropdownOpen,
  applySearchFilterKey,
  clearAllBoardSearchFilters,
} from './features/board.js';
import {
  openSaveToListModal,
  updateSaveToListModalUI,
  closeSaveToListModal,
  confirmSaveToList,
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
} from './features/saved.js';
import {
  setDesktopDockCollapsed,
  syncDockForViewport,
  setDockHubOpen,
  setDockMode,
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
} from './features/composer.js';
import {
  getMobileReaderPayload,
  setReaderSheetOpen,
  renderMobileReader,
  openMobileReader,
  closeMobileReader,
  stepMobileReader,
  saveReaderSheetComment,
  deleteReaderSheetComment,
} from './features/reader.js';
import {
  exportBackupZip,
  handleImportBackupFile,
  updateImportModeUI,
  closeImportModeModal,
  resetUiFilters,
  confirmPendingImport,
} from './features/backup.js';
import { openImageModal, closeLightbox, bindLightboxEvents } from './features/lightbox.js';
import { bindBoardDragAndZoomEvents, consumeSuppressedBoardClick } from './features/drag.js';
import {
  renderTrashPage,
  restoreTrashEntry,
  requestPermanentDeleteTrashEntry,
  requestEmptyTrash,
} from './features/trash.js';
import { TOUR_STEPS, startTour, endTour, renderTourStep } from './features/tour.js';
import {
  openConfirmDialog,
  closeConfirmDialog,
  initTheme,
  toggleTheme,
  openPrivacyModal,
  closePrivacyModal,
  openWelcomeModal,
  closeWelcomeModal,
  setOrderLocked,
  setSidebarOpen,
  toggleMoreMenu,
  setActiveView,
  renderAll,
} from './ui/shell.js';

function bindEvents() {
  els.themeToggle.addEventListener('click', toggleTheme);
  els.viewTabs.forEach((tab) => tab.addEventListener('click', () => setActiveView(tab.dataset.view)));

  // resolve as faixas de audio a partir do ownerKey ("board:id", "detail:id", "reader:id", "trash:id")
  const resolveAudioTracksByOwner = (ownerKey) => {
    const postId = String(ownerKey || '').split(':').slice(1).join(':');
    if (!postId) return [];
    const boardPost = state.posts.find((p) => p.id === postId);
    if (boardPost?.audios?.length) return boardPost.audios;
    for (const saved of state.savedItems) {
      const card = (saved.cards || []).find((c) => c.id === postId);
      if (card?.audios?.length) return card.audios;
    }
    for (const entry of state.trash) {
      if (entry.kind === 'post' && entry.item?.id === postId && entry.item.audios?.length) {
        return entry.item.audios;
      }
      if (entry.kind === 'saved') {
        const card = (entry.item?.cards || []).find((c) => c.id === postId);
        if (card?.audios?.length) return card.audios;
      }
    }
    return [];
  };

  const refreshActiveViewSearch = () => {
    if (state.activeView === 'board') renderBoard();
    else if (state.activeView === 'trash') renderTrashPage();
    else renderSavedListView();
  };

  // busca inteligente com filtros no dropdown (clique, "/" ou prefixos como "fot", "mus", "fotos:")
  els.searchInput.addEventListener('focus', () => {
    setSearchDropdownOpen(true);
  });

  els.searchFilterToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = !state.searchDropdownOpen;
    setSearchDropdownOpen(next);
    if (next) els.searchInput.focus();
  });

  els.searchFilterChips.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('[data-remove-search-filter]');
    if (!rmBtn) return;
    e.stopPropagation();
    if (rmBtn.dataset.removeSearchFilter === 'connected') state.boardConnectedOnly = false;
    else state.boardTypeFilter = 'todos';
    renderSearchFilterChips();
    renderSearchFilterDropdown();
    refreshActiveViewSearch();
    els.searchInput.focus();
  });

  els.searchFilterDropdown.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-pick-search-filter]');
    if (!opt) return;
    e.stopPropagation();
    applySearchFilterKey(opt.dataset.pickSearchFilter, true);
    refreshActiveViewSearch();
    els.searchInput.focus();
  });

  els.searchInput.addEventListener('input', (e) => {
    const raw = e.target.value;
    const parsed = matchSearchFilterSuggestions(raw, state.activeView);

    // se o usuario digitou diretamente "fotos: praia" ou "musica:", aplica o chip automaticamente
    if (parsed.mode === 'direct' && parsed.directFilter) {
      if (parsed.directFilter.kind === 'connected') state.boardConnectedOnly = true;
      else state.boardTypeFilter = parsed.directFilter.key;
      state.searchQuery = parsed.restQuery;
      els.searchInput.value = parsed.restQuery;
      renderSearchFilterChips();
      setSearchDropdownOpen(false);
      refreshActiveViewSearch();
      return;
    }

    state.searchQuery = parsed.mode === 'slash' ? '' : raw;
    if (parsed.mode === 'slash' || parsed.mode === 'prefix' || !raw.trim()) {
      state.searchDropdownOpen = true;
      state.searchDropdownIndex = 0;
    } else {
      state.searchDropdownOpen = false;
    }
    renderSearchFilterDropdown();
    refreshActiveViewSearch();
  });

  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !els.searchInput.value) {
      if (state.boardConnectedOnly && state.activeView === 'board') {
        state.boardConnectedOnly = false;
        renderSearchFilterChips();
        renderSearchFilterDropdown();
        refreshActiveViewSearch();
        return;
      }
      if (state.boardTypeFilter !== 'todos') {
        state.boardTypeFilter = 'todos';
        renderSearchFilterChips();
        renderSearchFilterDropdown();
        refreshActiveViewSearch();
        return;
      }
    }

    if (state.searchDropdownOpen && !els.searchFilterDropdown.classList.contains('hidden')) {
      const parsed = matchSearchFilterSuggestions(els.searchInput.value, state.activeView);
      const items = parsed.matches || [];
      if (items.length) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.searchDropdownIndex = (state.searchDropdownIndex + 1) % items.length;
          renderSearchFilterDropdown();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.searchDropdownIndex = (state.searchDropdownIndex - 1 + items.length) % items.length;
          renderSearchFilterDropdown();
          return;
        }
        if ((e.key === 'Enter' || e.key === 'Tab') && (parsed.mode === 'slash' || parsed.mode === 'prefix')) {
          e.preventDefault();
          const chosen = items[state.searchDropdownIndex] || items[0];
          if (chosen) {
            applySearchFilterKey(chosen.key, true);
            refreshActiveViewSearch();
          }
          return;
        }
      }
    }

    if (e.key === 'Escape') {
      e.stopPropagation();
      if (state.searchDropdownOpen) {
        setSearchDropdownOpen(false);
        return;
      }
      if (els.searchInput.value || state.boardTypeFilter !== 'todos' || state.boardConnectedOnly) {
        clearAllBoardSearchFilters();
        refreshActiveViewSearch();
        return;
      }
      els.searchInput.blur();
    }
  });

  els.orderLockBtn.addEventListener('click', () => setOrderLocked(!state.orderLocked));
  els.inlineLockBtn.addEventListener('click', () => setOrderLocked(true));

  els.sortOrderBtn.addEventListener('click', async () => {
    state.sortOrder = state.sortOrder === 'desc' ? 'asc' : 'desc';
    await persistState();
    renderAll();
  });

  // painel lateral direito
  els.sidebarToggleBtn.addEventListener('click', () => setSidebarOpen(!state.sidebarOpen));
  els.closeSidebarBtn.addEventListener('click', () => setSidebarOpen(false));
  els.rightSidebar.addEventListener('click', (e) => {
    const toggleTh = e.target.closest('[data-sb-toggle-thread]');
    if (toggleTh) {
      const tid = toggleTh.dataset.sbToggleThread;
      if (state.sidebarExpandedThreads.has(tid) && state.activeThreadId === tid) {
        state.sidebarExpandedThreads.delete(tid);
        state.activeThreadId = null;
        state.activeStepPostId = null;
        renderBoard();
        renderRightSidebar();
      } else {
        state.sidebarExpandedThreads.add(tid);
        activateThreadAtCard(tid, null, true);
      }
      return;
    }

    const subCard = e.target.closest('[data-sb-thread-card]');
    if (subCard) {
      if (isMobileViewport()) setSidebarOpen(false);
      return activateThreadAtCard(subCard.dataset.sbThreadId, subCard.dataset.sbThreadCard, true);
    }

    const toggleSaved = e.target.closest('[data-sb-toggle-saved]');
    if (toggleSaved) {
      const sid = toggleSaved.dataset.sbToggleSaved;
      if (state.sidebarExpandedSaved.has(sid)) state.sidebarExpandedSaved.delete(sid);
      else state.sidebarExpandedSaved.add(sid);
      return renderRightSidebar();
    }

    const openSaved = e.target.closest('[data-sb-open-saved]');
    if (openSaved) {
      if (isMobileViewport()) setSidebarOpen(false);
      openSavedDetailModal(openSaved.dataset.sbOpenSaved);
    }
  });


  // botoes da barra de formatacao (negrito, italico, checklist, etc.)
  document.addEventListener('click', (e) => {
    const mdBtn = e.target.closest('.md-btn');
    if (mdBtn) {
      const toolbar = mdBtn.closest('[data-md-target]');
      if (toolbar) applyMarkdownToolbarAction($(toolbar.dataset.mdTarget), mdBtn.dataset.md);
      return;
    }
    if (!state.tourActive && !e.target.closest('.more-menu-wrap')) toggleMoreMenu(false);
    if (!state.tourActive && state.searchDropdownOpen && !e.target.closest('#searchBox')) setSearchDropdownOpen(false);
    if (state.timelineCalendarOpen && !e.target.closest('#timelineDateFilters')) setTimelineCalendarOpen(false);
    if (state.dockHubOpen && !e.target.closest('#dockHub')) setDockHubOpen(false);
    if (!e.target.closest('#mobileReaderMoreWrap')) {
      els.mobileReaderMoreMenu.classList.add('hidden');
      els.mobileReaderMoreBtn.setAttribute('aria-expanded', 'false');
    }
    if (state.openCardMenuPostId && !e.target.closest('.card-more-wrap')) {
      state.openCardMenuPostId = null;
      renderBoard();
    }
  });

  // faixa de sequencia ativa
  els.flowPrevBtn.addEventListener('click', () => navigateActiveThread(-1));
  els.flowNextBtn.addEventListener('click', () => navigateActiveThread(1));
  els.saveThreadToListBtn.addEventListener('click', () => {
    if (state.activeThreadId) {
      openSaveToListModal({ threadId: state.activeThreadId, postId: state.activeStepPostId, defaultScope: 'thread' });
    }
  });
  els.editActiveFlowBtn.addEventListener('click', () => {
    if (state.activeThreadId) openPostPicker('editThread', { threadId: state.activeThreadId });
  });
  els.clearFlowBtn.addEventListener('click', () => {
    state.activeThreadId = null;
    state.activeStepPostId = null;
    renderBoard();
    renderRightSidebar();
  });

  // modal guardar com titulo
  els.saveScopeSwitcher.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-save-scope]');
    if (!btn || !state.saveModalContext) return;
    state.saveModalContext.scope = btn.dataset.saveScope;
    updateSaveToListModalUI();
  });
  els.saveListTitleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmSaveToList();
    }
  });
  els.closeSaveListModalBtn.addEventListener('click', closeSaveToListModal);
  els.cancelSaveListBtn.addEventListener('click', closeSaveToListModal);
  els.confirmSaveListBtn.addEventListener('click', confirmSaveToList);
  bindSafeBackdropClose(els.saveListModalBackdrop, closeSaveToListModal);

  // aba Guardados: calendario responsivo de datas e lista
  els.timelineCalToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setTimelineCalendarOpen(!state.timelineCalendarOpen);
  });
  els.timelineCalDoneBtn.addEventListener('click', () => setTimelineCalendarOpen(false));
  els.timelineClearDatesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    state.timelineDateFrom = '';
    state.timelineDateTo = '';
    renderSavedListView();
  });
  els.timelineCalPrevBtn.addEventListener('click', () => {
    state.timelineCalMonth -= 1;
    if (state.timelineCalMonth < 0) {
      state.timelineCalMonth = 11;
      state.timelineCalYear -= 1;
    }
    renderTimelineCalendar();
  });
  els.timelineCalNextBtn.addEventListener('click', () => {
    state.timelineCalMonth += 1;
    if (state.timelineCalMonth > 11) {
      state.timelineCalMonth = 0;
      state.timelineCalYear += 1;
    }
    renderTimelineCalendar();
  });
  els.timelineCalPresets.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cal-preset]');
    if (!btn) return;
    applyCalendarPreset(btn.dataset.calPreset);
  });
  els.timelineCalGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cal-day]');
    if (!btn) return;
    handleCalendarDayClick(btn.dataset.calDay);
  });
  els.timelineList.addEventListener('click', async (e) => {
    if (e.target.closest('[data-clear-saved-filters]')) {
      clearAllBoardSearchFilters();
      state.timelineDateFrom = '';
      state.timelineDateTo = '';
      renderSavedListView();
      return;
    }
    const actionBtn = e.target.closest('[data-saved-action]');
    if (actionBtn) {
      e.stopPropagation();
      if (actionBtn.dataset.savedAction === 'pin') await togglePinSavedItem(actionBtn.dataset.savedId);
      else if (actionBtn.dataset.savedAction === 'delete') requestDeleteSavedItem(actionBtn.dataset.savedId);
      return;
    }
    const item = e.target.closest('[data-saved-item-id]');
    if (item) openSavedDetailModal(item.dataset.savedItemId);
  });

  els.startRenameSavedBtn.addEventListener('click', startRenameSaved);
  els.confirmRenameSavedBtn.addEventListener('click', confirmRenameSaved);
  els.cancelRenameSavedBtn.addEventListener('click', cancelRenameSaved);
  els.savedRenameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmRenameSaved();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      cancelRenameSaved();
    }
  });
  els.detailPinSavedBtn.addEventListener('click', () => {
    if (state.activeSavedItemId) togglePinSavedItem(state.activeSavedItemId);
  });
  els.detailDeleteSavedBtn.addEventListener('click', () => {
    if (state.activeSavedItemId) requestDeleteSavedItem(state.activeSavedItemId);
  });
  els.timelineDetailCards.addEventListener('click', (e) => {
    if (handleAudioControlClick(e, resolveAudioTracksByOwner)) return;
    if (handleMediaButtonClick(e, renderSavedDetailModal)) return;
    if (e.target.closest('[data-stop-card]')) return;
    const cardEl = e.target.closest('[data-detail-img-idx]');
    if (!cardEl) return;
    const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
    const card = item?.cards?.[Number(cardEl.dataset.detailImgIdx)];
    if (card) openImageModal(card);
  });
  els.timelineDetailCards.addEventListener('input', (e) => {
    handleAudioControlInput(e, resolveAudioTracksByOwner);
  });
  els.reflectionHistory.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-delete-note]');
    if (delBtn) await deleteNoteFromSavedItem(delBtn.dataset.deleteNote);
  });
  els.reflectionTextInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      saveNoteToSavedItem();
    }
  });
  els.saveReflectionBtn.addEventListener('click', saveNoteToSavedItem);
  els.closeTimelineDetailBtn.addEventListener('click', closeSavedDetailModal);
  bindSafeBackdropClose(els.timelineDetailBackdrop, closeSavedDetailModal);

  // barra inferior de criacao
  els.typeTabs.forEach((tab) => tab.addEventListener('click', () => setComposerType(tab.dataset.type)));
  els.publishBtn.addEventListener('click', publishPost);

  // previa ao vivo de youtube e mapa (usada na criacao e tambem na edicao)
  const bindMediaPreviewContext = (ctx) => {
    const refs = getMediaContextRefs(ctx);
    refs.ytInput.addEventListener('input', () => {
      state.ytPreviewPlaying[ctx] = false;
      renderYouTubePreview(ctx);
    });
    refs.ytClearBtn.addEventListener('click', () => {
      refs.ytInput.value = '';
      clearYouTubePreview(ctx);
      refs.ytInput.focus();
    });
    refs.ytPreview.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-yt-preview-action]');
      if (!btn) return;
      const action = btn.dataset.ytPreviewAction;
      if (action === 'play') {
        state.ytPreviewPlaying[ctx] = true;
        renderYouTubePreview(ctx);
      } else if (action === 'stop') {
        state.ytPreviewPlaying[ctx] = false;
        renderYouTubePreview(ctx);
      } else if (action === 'fill-title') {
        const card = btn.closest('[data-yt-preview-id]');
        const meta = card ? state.ytMetaCache.get(card.dataset.ytPreviewId) : null;
        if (meta?.title) {
          refs.titleInput.value = meta.title.slice(0, 140);
          renderYouTubePreview(ctx);
          showToast('Título preenchido com o nome do vídeo!');
        }
      }
    });

    refs.mapInput.addEventListener('input', () => {
      refs.setCoords(null);
      refs.mapSuggestions.classList.add('hidden');
      scheduleMapPreview(ctx);
    });
    refs.mapInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        runInlineMapSearch(ctx);
      }
    });
    refs.mapPreview.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open-map-picker]');
      if (openBtn) openMapPickerModal(openBtn.dataset.openMapPicker);
    });
  };

  bindMediaPreviewContext('composer');
  bindMediaPreviewContext('edit');

  els.composerSearchMapBtn.addEventListener('click', () => runInlineMapSearch('composer'));
  els.openComposerMapPickerBtn.addEventListener('click', () => openMapPickerModal('composer'));
  els.editSearchMapBtn.addEventListener('click', () => runInlineMapSearch('edit'));
  els.openEditMapPickerBtn.addEventListener('click', () => openMapPickerModal('edit'));

  // modal do seletor interativo de mapa
  els.mapPickerSearchBtn.addEventListener('click', searchInsideMapPicker);
  els.mapPickerSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchInsideMapPicker();
    }
  });
  els.mapPickerLocateBtn.addEventListener('click', locateUserInMapPicker);
  els.closeMapPickerBtn.addEventListener('click', closeMapPickerModal);
  els.cancelMapPickerBtn.addEventListener('click', closeMapPickerModal);
  els.confirmMapPickerBtn.addEventListener('click', confirmMapPicker);
  bindSafeBackdropClose(els.mapPickerBackdrop, closeMapPickerModal);
  els.composerCard.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      publishPost();
    }
  });
  els.attachImageBtn.addEventListener('click', () => els.imageFileInput.click());
  els.imageFileInput.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await addImageFiles(e.target.files);
      e.target.value = '';
    }
  });
  els.imagePreviewGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-img]');
    if (!btn) return;
    state.pendingImages = state.pendingImages.filter((img) => img.id !== btn.dataset.removeImg);
    renderImagePreviews();
  });
  els.composerAudioInput.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await addComposerAudioFiles(e.target.files);
      e.target.value = '';
    }
  });
  els.composerAudioList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-composer-audio]');
    if (!btn) return;
    state.pendingAudios = state.pendingAudios.filter((a) => a.id !== btn.dataset.removeComposerAudio);
    renderComposerAudioList();
  });
  els.editAudioInput.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await addEditAudioFiles(e.target.files);
      e.target.value = '';
    }
  });
  els.editAudioList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-edit-audio]');
    if (!btn) return;
    state.editAudiosDraft = state.editAudiosDraft.filter((a) => a.id !== btn.dataset.removeEditAudio);
    renderEditAudioList();
  });
  els.openComposerPickerBtn.addEventListener('click', () => openPostPicker('composer'));
  els.composerSelectedChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-composer-link]');
    if (!btn) return;
    state.composerSelectedCardIds = state.composerSelectedCardIds.filter((id) => id !== btn.dataset.removeComposerLink);
    renderComposerThreadChips();
    if (canDragCardsToLinkBox()) renderBoard();
  });

  // reordenar chips dentro da propria box de ligacoes arrastando um sobre o outro
  els.composerSelectedChips.addEventListener('dragstart', (e) => {
    const chip = e.target.closest('[data-link-chip-id]');
    if (!chip) return;
    state.draggingLinkChipId = chip.dataset.linkChipId;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', state.draggingLinkChipId);
  });
  els.composerSelectedChips.addEventListener('dragover', (e) => {
    if (!state.draggingLinkChipId) return;
    const chip = e.target.closest('[data-link-chip-id]');
    if (!chip || chip.dataset.linkChipId === state.draggingLinkChipId) return;
    e.preventDefault();
    els.composerSelectedChips.querySelectorAll('.is-chip-drag-over').forEach((el) => {
      if (el !== chip) el.classList.remove('is-chip-drag-over');
    });
    chip.classList.add('is-chip-drag-over');
  });
  els.composerSelectedChips.addEventListener('dragleave', (e) => {
    const chip = e.target.closest('[data-link-chip-id]');
    if (chip && !chip.contains(e.relatedTarget)) chip.classList.remove('is-chip-drag-over');
  });
  els.composerSelectedChips.addEventListener('drop', (e) => {
    if (!state.draggingLinkChipId) return;
    const chip = e.target.closest('[data-link-chip-id]');
    if (!chip) return;
    e.preventDefault();
    e.stopPropagation();
    const fromId = state.draggingLinkChipId;
    const toId = chip.dataset.linkChipId;
    state.draggingLinkChipId = null;
    const list = [...state.composerSelectedCardIds];
    const fromIdx = list.indexOf(fromId);
    const toIdx = list.indexOf(toId);
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      list.splice(fromIdx, 1);
      list.splice(toIdx, 0, fromId);
      state.composerSelectedCardIds = list;
      renderComposerThreadChips();
    }
  });
  els.composerSelectedChips.addEventListener('dragend', () => {
    state.draggingLinkChipId = null;
    els.composerSelectedChips.querySelectorAll('.is-chip-drag-over').forEach((el) => el.classList.remove('is-chip-drag-over'));
  });

  bindBoardDragAndZoomEvents();

  // seletor de 7 cores e acoes da box de ligacoes
  els.dockLinkColorSwatches.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dock-color-idx]');
    if (!btn) return;
    state.composerThreadColorIndex = Number(btn.dataset.dockColorIdx);
    renderComposerThreadChips();
  });
  els.applyLinkNowBtn.addEventListener('click', applyComposerLinksNow);
  els.clearLinkBoxBtn.addEventListener('click', () => {
    state.composerSelectedCardIds = [];
    state.composerThreadColorIndex = null;
    renderComposerThreadChips();
    renderBoard();
  });
  els.createCardWithLinkBtn.addEventListener('click', () => setDockMode('create', true));
  els.editCreateLinksBtn.addEventListener('click', () => setDockMode('link'));
  els.clearCreateLinksBtn.addEventListener('click', () => {
    state.composerSelectedCardIds = [];
    state.composerThreadColorIndex = null;
    renderComposerThreadChips();
    if (canDragCardsToLinkBox()) renderBoard();
  });

  // modal seletor de cards
  els.pickerSearchInput.addEventListener('input', renderPickerList);
  els.pickerFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-picker-filter]');
    if (!btn) return;
    state.pickerFilter = btn.dataset.pickerFilter;
    updatePickerFilterUI();
    renderPickerList();
    els.pickerSearchInput.focus();
  });
  els.pickerColorSwatches.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-picker-color-idx]');
    if (!btn) return;
    state.pickerColorIndex = Number(btn.dataset.pickerColorIdx);
    renderPickerColorSwatches();
  });
  els.pickerList.addEventListener('click', (e) => {
    const target = e.target.closest('[data-pick-post-id]');
    if (target) togglePickerCard(target.dataset.pickPostId);
  });
  els.pickerClearSelectionBtn.addEventListener('click', () => {
    for (const id of Array.from(state.pickerDraftIds)) {
      if (!isCardPinnedInPicker(id)) state.pickerDraftIds.delete(id);
    }
    renderPickerList();
  });
  els.pickerConfirmBtn.addEventListener('click', confirmPickerSelection);
  els.closePickerModalBtn.addEventListener('click', closePostPicker);
  els.pickerCancelBtn.addEventListener('click', closePostPicker);
  bindSafeBackdropClose(els.pickerModalBackdrop, closePostPicker);

  // checklists clicaveis nos cards
  els.kanbanColumns.addEventListener('change', async (e) => {
    const box = e.target.closest('[data-md-check-post]');
    if (!box) return;
    e.stopPropagation();
    await toggleMarkdownCheckboxInPost(box.dataset.mdCheckPost, Number(box.dataset.mdLine));
  });

  // controles de barra de progresso e volume dos players de musica nos cards
  els.kanbanColumns.addEventListener('input', (e) => {
    handleAudioControlInput(e, resolveAudioTracksByOwner);
  });

  // cliques gerais nos cards do quadro
  els.kanbanColumns.addEventListener('click', async (e) => {
    if (consumeSuppressedBoardClick()) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    if (e.target.closest('[data-clear-board-filters]')) {
      clearAllBoardSearchFilters();
      renderBoard();
      return;
    }
    if (handleAudioControlClick(e, resolveAudioTracksByOwner)) return;
    const touchMove = e.target.closest('[data-touch-move]');
    if (touchMove) {
      e.stopPropagation();
      const card = touchMove.closest('.post-card');
      if (card) await moveBoardCardByOffset(card.dataset.postId, Number(touchMove.dataset.touchMove));
      return;
    }

    const navBtn = e.target.closest('[data-thread-nav]');
    if (navBtn) {
      e.stopPropagation();
      return navigateActiveThread(navBtn.dataset.threadNav === 'prev' ? -1 : 1);
    }

    const imgDetails = e.target.closest('[data-open-img-details]');
    if (imgDetails) {
      e.stopPropagation();
      const post = state.posts.find((p) => p.id === imgDetails.dataset.openImgDetails);
      if (post) openImageModal(post);
      return;
    }

    if (handleMediaButtonClick(e, renderBoard)) return;

    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const card = actionBtn.closest('.post-card');
      const post = state.posts.find((p) => p.id === card?.dataset.postId);
      if (!post) return;

      const action = actionBtn.dataset.action;
      if (action === 'toggle-card-menu') {
        state.openCardMenuPostId = state.openCardMenuPostId === post.id ? null : post.id;
        return renderBoard();
      }

      state.openCardMenuPostId = null;

      if (action === 'save-to-list') {
        const th = getThreadForPost(post.id);
        openSaveToListModal({ postId: post.id, threadId: th?.id || null, defaultScope: th && th.cardIds.length >= 2 ? 'thread' : 'single' });
      } else if (action === 'connect-thread') {
        openPostPicker('startFromCard', { seedPostId: post.id });
      } else if (action === 'copy') {
        renderBoard();
        await copyPostText(post);
      } else if (action === 'edit') {
        renderBoard();
        openEditModal(post);
      } else if (action === 'delete') {
        renderBoard();
        requestDeletePost(post.id);
      } else if (action === 'toggle-expand') {
        if (state.expandedPosts.has(post.id)) state.expandedPosts.delete(post.id);
        else state.expandedPosts.add(post.id);
        renderBoard();
      }
      return;
    }

    if (e.target.closest('[data-stop-card]')) return e.stopPropagation();

    const card = e.target.closest('.post-card');
    if (card) {
      const clickedId = card.dataset.postId;
      const post = state.posts.find((p) => p.id === clickedId);
      const thread = getThreadForPost(clickedId);

      if (thread && thread.cardIds.length >= 2) {
        if (isMobileViewport()) {
          return openMobileReader({ mode: 'thread', threadId: thread.id, startPostId: clickedId });
        }
        if (state.activeThreadId === thread.id && state.activeStepPostId === clickedId) {
          if (post?.tipo === 'imagem' && post.imagens?.length) return openImageModal(post);
          state.activeThreadId = null;
          state.activeStepPostId = null;
          renderBoard();
          renderRightSidebar();
        } else {
          activateThreadAtCard(thread.id, clickedId, false);
        }
        return;
      }

      if (post?.tipo === 'imagem' && post.imagens?.length) openImageModal(post);
      return;
    }

    if (state.activeThreadId) {
      state.activeThreadId = null;
      state.activeStepPostId = null;
      renderBoard();
      renderRightSidebar();
    }
  });

  els.kanbanViewport.addEventListener('click', (e) => {
    if ((e.target === els.kanbanViewport || e.target === els.kanbanTrack) && state.activeThreadId) {
      state.activeThreadId = null;
      state.activeStepPostId = null;
      renderBoard();
      renderRightSidebar();
    }
  });

  // colar prints com Ctrl+V (funciona no dock e tambem na edicao de imagem)
  document.addEventListener('paste', async (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles = Array.from(items)
      .filter((it) => it.type?.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (!imageFiles.length) return;

    if (!els.editModalBackdrop.classList.contains('hidden')) {
      const editing = state.posts.find((p) => p.id === state.editingPostId);
      if (editing?.tipo === 'imagem') {
        e.preventDefault();
        await addFilesToEditDraft(imageFiles);
        showToast('Imagem adicionada com Ctrl+V!');
      }
      return;
    }

    if (
      state.activeView !== 'board' ||
      !els.mapPickerBackdrop.classList.contains('hidden') ||
      !els.privacyModalBackdrop.classList.contains('hidden') ||
      !els.welcomeModalBackdrop.classList.contains('hidden') ||
      !els.saveListModalBackdrop.classList.contains('hidden') ||
      !els.timelineDetailBackdrop.classList.contains('hidden')
    ) {
      return;
    }

    e.preventDefault();
    if (isMobileViewport() && state.dockMode !== 'create') setDockMode('create');
    else if (!isMobileViewport() && state.desktopDockCollapsed) setDesktopDockCollapsed(false);
    await addImageFiles(imageFiles);
    showToast('Imagem colada com Ctrl+V!');
  });

  // arrastar arquivos de imagem para o dock
  const canDropImageFileOnDock = () =>
    !state.draggingPostId &&
    !state.draggingLinkChipId &&
    (isMobileViewport() ? state.dockMode === 'create' : !state.desktopDockCollapsed);

  let dragCounter = 0;
  els.composerCard.addEventListener('dragenter', (e) => {
    if (!canDropImageFileOnDock()) return;
    e.preventDefault();
    dragCounter++;
    els.composerCard.classList.add('drag-over');
    els.dropOverlay.classList.remove('hidden');
  });
  els.composerCard.addEventListener('dragover', (e) => {
    if (canDropImageFileOnDock()) e.preventDefault();
  });
  els.composerCard.addEventListener('dragleave', (e) => {
    if (!canDropImageFileOnDock()) return;
    e.preventDefault();
    if (--dragCounter <= 0) {
      dragCounter = 0;
      els.composerCard.classList.remove('drag-over');
      els.dropOverlay.classList.add('hidden');
    }
  });
  els.composerCard.addEventListener('drop', async (e) => {
    if (!canDropImageFileOnDock()) return;
    e.preventDefault();
    dragCounter = 0;
    els.composerCard.classList.remove('drag-over');
    els.dropOverlay.classList.add('hidden');
    if (e.dataTransfer?.files?.length) await addImageFiles(e.dataTransfer.files);
  });

  // edicao de card e miniaturas de imagem
  els.editImagesGrid.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-edit-remove-img]');
    if (removeBtn) {
      state.editImagesDraft = state.editImagesDraft.filter((img) => img.id !== removeBtn.dataset.editRemoveImg);
      return renderEditImagesGrid();
    }
    const replaceBtn = e.target.closest('[data-edit-replace-img]');
    if (replaceBtn) {
      state.editReplaceImageId = replaceBtn.dataset.editReplaceImg;
      return els.editReplaceImageInput.click();
    }
    if (e.target.closest('[data-edit-add-img]')) els.editAddImageInput.click();
  });
  els.editAddImageInput.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await addFilesToEditDraft(e.target.files);
      e.target.value = '';
    }
  });
  els.editReplaceImageInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file && state.editReplaceImageId) await replaceImageInEditDraft(state.editReplaceImageId, file);
    state.editReplaceImageId = null;
    e.target.value = '';
  });
  els.editImagesGrid.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.editImagesGrid.classList.add('drag-over');
  });
  els.editImagesGrid.addEventListener('dragleave', () => els.editImagesGrid.classList.remove('drag-over'));
  els.editImagesGrid.addEventListener('drop', async (e) => {
    e.preventDefault();
    els.editImagesGrid.classList.remove('drag-over');
    if (e.dataTransfer?.files?.length) await addFilesToEditDraft(e.dataTransfer.files);
  });

  els.closeEditModalBtn.addEventListener('click', closeEditModal);
  els.cancelEditBtn.addEventListener('click', closeEditModal);
  els.saveEditBtn.addEventListener('click', saveEdit);
  bindSafeBackdropClose(els.editModalBackdrop, closeEditModal);

  bindLightboxEvents();

  // modal de confirmacao
  els.closeConfirmDialogBtn.addEventListener('click', closeConfirmDialog);
  els.cancelConfirmDialogBtn.addEventListener('click', closeConfirmDialog);
  bindSafeBackdropClose(els.confirmDialogBackdrop, closeConfirmDialog);
  els.acceptConfirmDialogBtn.addEventListener('click', async () => {
    const fn = state.confirmAction;
    closeConfirmDialog();
    if (typeof fn === 'function') await fn();
  });

  // modal de importacao (.zip / .json)
  els.importModeGrid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-import-mode]');
    if (!card) return;
    state.importMode = card.dataset.importMode;
    updateImportModeUI();
  });
  els.closeImportModeBtn.addEventListener('click', closeImportModeModal);
  els.cancelImportModeBtn.addEventListener('click', closeImportModeModal);
  els.confirmImportModeBtn.addEventListener('click', confirmPendingImport);
  bindSafeBackdropClose(els.importModeBackdrop, closeImportModeModal);

  // tutorial passo a passo
  els.tourPrevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.tourStep > 0) {
      state.tourStep -= 1;
      renderTourStep();
    }
  });
  els.tourNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.tourStep < TOUR_STEPS.length - 1) {
      state.tourStep += 1;
      renderTourStep();
    } else {
      endTour();
    }
  });
  els.tourSkipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    endTour();
  });
  els.tourClickShield.addEventListener('click', (e) => {
    e.stopPropagation();
    endTour();
  });

  // menu superior ⋮
  els.moreMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMoreMenu();
  });
  els.exportBackupBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    exportBackupZip();
  });
  els.importBackupBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    els.importBackupInput.click();
  });
  els.importBackupInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleImportBackupFile(file);
      e.target.value = '';
    }
  });
  els.openWelcomeModalBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    openWelcomeModal();
  });
  els.closeWelcomeModalBtn.addEventListener('click', () => closeWelcomeModal());
  els.welcomeEnterBoardBtn.addEventListener('click', () => closeWelcomeModal());
  els.welcomeStartTourBtn.addEventListener('click', () => {
    closeWelcomeModal(false, { markTourSeen: false });
    startTour();
  });
  bindSafeBackdropClose(els.welcomeModalBackdrop, () => closeWelcomeModal());
  els.openTourBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    startTour();
  });
  els.openPrivacyModalBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    openPrivacyModal();
  });
  els.openTrashModalBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    setActiveView('trash');
  });
  els.trashBackBtn.addEventListener('click', () => {
    setActiveView(state.previousView || 'board');
  });
  els.emptyTrashBtn.addEventListener('click', requestEmptyTrash);
  els.trashList.addEventListener('input', (e) => {
    handleAudioControlInput(e, resolveAudioTracksByOwner);
  });
  els.trashList.addEventListener('click', async (e) => {
    if (handleAudioControlClick(e, resolveAudioTracksByOwner)) return;
    if (handleMediaButtonClick(e, renderTrashPage)) return;

    if (e.target.closest('[data-clear-trash-filters]')) {
      clearAllBoardSearchFilters();
      renderTrashPage();
      return;
    }
    if (e.target.closest('[data-trash-go-back]')) {
      setActiveView(state.previousView || 'board');
      return;
    }

    const expandBtn = e.target.closest('[data-trash-toggle-expand]');
    if (expandBtn) {
      const key = `trash:${expandBtn.dataset.trashToggleExpand}`;
      if (state.expandedPosts.has(key)) state.expandedPosts.delete(key);
      else state.expandedPosts.add(key);
      renderTrashPage();
      return;
    }

    const openImg = e.target.closest('[data-trash-open-img]');
    if (openImg) {
      const entry = state.trash.find((t) => t.id === openImg.dataset.trashOpenImg);
      if (entry?.kind === 'post' && entry.item?.imagens?.length) openImageModal(entry.item);
      return;
    }

    const openSavedImg = e.target.closest('[data-trash-open-saved-img]');
    if (openSavedImg) {
      const entry = state.trash.find((t) => t.id === openSavedImg.dataset.trashOpenSavedImg);
      const card = entry?.item?.cards?.[Number(openSavedImg.dataset.trashCardIdx)];
      if (card?.imagens?.length) openImageModal(card);
      return;
    }

    const btn = e.target.closest('[data-trash-action]');
    if (!btn) return;
    if (btn.dataset.trashAction === 'restore') await restoreTrashEntry(btn.dataset.trashId);
    else if (btn.dataset.trashAction === 'destroy') requestPermanentDeleteTrashEntry(btn.dataset.trashId);
  });
  els.closePrivacyModalBtn.addEventListener('click', closePrivacyModal);
  els.okPrivacyModalBtn.addEventListener('click', closePrivacyModal);
  bindSafeBackdropClose(els.privacyModalBackdrop, closePrivacyModal);
  els.privacyExportBtn.addEventListener('click', () => {
    closePrivacyModal();
    exportBackupZip();
  });
  els.privacyClearBtn.addEventListener('click', () => {
    closePrivacyModal();
    els.clearAllDataBtn.click();
  });
  els.resetDemoBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    openConfirmDialog({
      title: 'Restaurar exemplos?',
      message: 'Esta ação substituirá todos os cards do Quadro e todos os itens em Guardados pelos exemplos de demonstração. Recomendamos exportar um backup .zip antes.',
      confirmLabel: 'Sim, restaurar',
      onConfirm: async () => {
        stopAllAudio();
        const demo = buildDemoState();
        state.posts = demo.posts;
        state.threads = demo.threads;
        state.savedItems = demo.savedItems;
        state.trash = [];
        state.boardOrder = demo.boardOrder;
        state.sortOrder = 'desc';
        resetUiFilters();
        await persistState();
        updateStorageEstimate();
        if (state.activeView === 'trash') setActiveView('board');
        else renderAll();
        showToast('Exemplos restaurados!');
      },
    });
  });
  els.clearAllDataBtn.addEventListener('click', () => {
    toggleMoreMenu(false);
    openConfirmDialog({
      title: 'Começar do zero?',
      message: 'Isso apagará todos os cards do Quadro, sequências e itens em Guardados deste navegador para você começar um mural em branco. Exporte um backup .zip antes se quiser guardar uma cópia.',
      confirmLabel: 'Sim, limpar tudo',
      onConfirm: async () => {
        stopAllAudio();
        state.posts = [];
        state.threads = [];
        state.savedItems = [];
        state.trash = [];
        state.boardOrder = [];
        state.sortOrder = 'desc';
        try {
          localStorage.removeItem(LAST_BACKUP_KEY);
        } catch {
          // ignora se o armazenamento estiver indisponivel
        }
        resetUiFilters();
        await persistState();
        updateStorageEstimate();
        if (state.activeView === 'trash') setActiveView('board');
        else renderAll();
        showToast('Mural limpo! Pronto para começar do zero.');
      },
    });
  });

  // botao central com icone do CardFlow: clique abre opcoes; arrastar esquerda cria card; direita liga cards
  let orbStartX = 0;
  let orbDx = 0;
  let orbPointerActive = false;
  let orbMoved = false;

  const resetOrbDrag = () => {
    orbPointerActive = false;
    els.dockHub.classList.remove('is-dragging', 'is-intent-create', 'is-intent-link');
    els.dockCenterOrb.style.transform = '';
  };

  els.dockCenterOrb.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    orbPointerActive = true;
    orbMoved = false;
    orbStartX = e.clientX;
    orbDx = 0;
    try {
      els.dockCenterOrb.setPointerCapture(e.pointerId);
    } catch {
      // segue normalmente se o navegador nao suportar capture
    }
  });

  els.dockCenterOrb.addEventListener('pointermove', (e) => {
    if (!orbPointerActive) return;
    orbDx = e.clientX - orbStartX;
    if (Math.abs(orbDx) > 7) orbMoved = true;
    if (!orbMoved) return;

    els.dockHub.classList.add('is-dragging');
    const clamped = Math.max(-52, Math.min(52, orbDx));
    els.dockCenterOrb.style.transform = `translateX(${clamped}px)`;
    els.dockHub.classList.toggle('is-intent-create', orbDx <= -34);
    els.dockHub.classList.toggle('is-intent-link', orbDx >= 34);
  });

  const finishOrbGesture = () => {
    if (!orbPointerActive) return;
    const dx = orbDx;
    const wasDragged = orbMoved;
    resetOrbDrag();
    if (dx <= -34) {
      setDockMode('create', true);
    } else if (dx >= 34) {
      setDockMode('link');
    } else if (!wasDragged) {
      setDockHubOpen(!state.dockHubOpen);
    }
  };

  els.dockCenterOrb.addEventListener('pointerup', finishOrbGesture);
  els.dockCenterOrb.addEventListener('pointercancel', resetOrbDrag);

  els.dockChooseCreateBtn.addEventListener('click', () => setDockMode('create', true));
  els.dockChooseLinkBtn.addEventListener('click', () => setDockMode('link'));
  els.switchToLinkBoxBtn.addEventListener('click', () => setDockMode('link'));
  els.switchToCreateBoxBtn.addEventListener('click', () => setDockMode('create', true));
  els.collapseDockBtn.addEventListener('click', () => setDockMode('hub'));
  els.collapseLinkDockBtn.addEventListener('click', () => {
    if (isMobileViewport()) setDockMode('hub');
    else setDesktopDockCollapsed(true);
  });
  els.desktopExpandDockBtn.addEventListener('click', () => setDesktopDockCollapsed(false, true));

  // leitor mobile em tela cheia (Quadro sequencias e Guardados)
  els.closeMobileReaderBtn.addEventListener('click', () => closeMobileReader());
  els.mobileReaderPrevBtn.addEventListener('click', () => stepMobileReader(-1));
  els.mobileReaderNextBtn.addEventListener('click', () => stepMobileReader(1));
  els.mobileReaderDots.addEventListener('click', (e) => {
    const dot = e.target.closest('[data-reader-dot]');
    if (!dot) return;
    const idx = Number(dot.dataset.readerDot);
    if (Number.isFinite(idx) && idx !== state.mobileReader.index) {
      stopYouTubeByPrefix('reader');
      state.mobileReader.index = idx;
      renderMobileReader();
      els.mobileReaderCardViewport.scrollTop = 0;
    }
  });
  els.mobileReaderSaveBtn.addEventListener('click', () => {
    if (state.mobileReader.mode !== 'thread' || !state.mobileReader.threadId) return;
    const payload = getMobileReaderPayload();
    const activeCard = payload?.cards?.[state.mobileReader.index];
    openSaveToListModal({
      threadId: state.mobileReader.threadId,
      postId: activeCard?.id || null,
      defaultScope: 'thread',
    });
  });

  // menu compacto ⋮ do leitor mobile no modo Guardados (Fixar, Renomear, Excluir)
  els.mobileReaderMoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = els.mobileReaderMoreMenu.classList.contains('hidden');
    els.mobileReaderMoreMenu.classList.toggle('hidden', !open);
    els.mobileReaderMoreBtn.setAttribute('aria-expanded', String(open));
  });
  els.readerPinBtn.addEventListener('click', () => {
    els.mobileReaderMoreMenu.classList.add('hidden');
    if (state.mobileReader.savedItemId) togglePinSavedItem(state.mobileReader.savedItemId);
  });
  els.readerRenameBtn.addEventListener('click', () => {
    els.mobileReaderMoreMenu.classList.add('hidden');
    const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
    if (!item) return;
    els.mobileReaderRenameInput.value = item.titulo;
    els.mobileReaderRenameRow.classList.remove('hidden');
    els.mobileReaderRenameInput.focus();
    els.mobileReaderRenameInput.select();
  });
  els.mobileReaderRenameCancelBtn.addEventListener('click', () => {
    els.mobileReaderRenameRow.classList.add('hidden');
  });
  els.mobileReaderRenameSaveBtn.addEventListener('click', async () => {
    const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
    if (!item) return;
    const novoTitulo = els.mobileReaderRenameInput.value.trim();
    if (!novoTitulo) return showToast('O título não pode ficar vazio.');
    item.titulo = novoTitulo;
    await persistState();
    els.mobileReaderRenameRow.classList.add('hidden');
    renderMobileReader();
    renderSavedListView();
    renderRightSidebar();
    showToast('Título atualizado!');
  });
  els.mobileReaderRenameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      els.mobileReaderRenameSaveBtn.click();
    }
  });
  els.readerDeleteBtn.addEventListener('click', () => {
    els.mobileReaderMoreMenu.classList.add('hidden');
    if (state.mobileReader.savedItemId) requestDeleteSavedItem(state.mobileReader.savedItemId);
  });

  // interacoes dentro do card exibido no leitor mobile (audio, youtube, mapa, imagem ampliada, checklist)
  els.mobileReaderCardHost.addEventListener('input', (e) => {
    handleAudioControlInput(e, resolveAudioTracksByOwner);
  });
  els.mobileReaderCardHost.addEventListener('click', (e) => {
    if (handleAudioControlClick(e, resolveAudioTracksByOwner)) return;
    if (handleMediaButtonClick(e, renderMobileReader)) return;
    if (e.target.closest('[data-stop-card]')) return;
    if (e.target.closest('[data-reader-open-img]')) {
      const payload = getMobileReaderPayload();
      const card = payload?.cards?.[state.mobileReader.index];
      if (card) openImageModal(card);
    }
  });
  els.mobileReaderCardHost.addEventListener('change', async (e) => {
    const box = e.target.closest('[data-md-check-post]');
    if (!box) return;
    e.stopPropagation();
    await toggleMarkdownCheckboxInPost(box.dataset.mdCheckPost, Number(box.dataset.mdLine));
  });

  // gesto swipe horizontal no leitor mobile para passar de card
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeDx = 0;
  let swipeTracking = false;
  let swipeLockedHorizontal = false;

  const resetReaderSwipe = () => {
    swipeTracking = false;
    swipeLockedHorizontal = false;
    swipeDx = 0;
    els.mobileReaderCardHost.classList.remove('is-swiping');
    els.mobileReaderCardHost.style.transform = '';
  };

  els.mobileReaderStage.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('button, a, input, textarea, iframe, [data-stop-card]')) return;
    swipeTracking = true;
    swipeLockedHorizontal = false;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeDx = 0;
  });

  els.mobileReaderStage.addEventListener('pointermove', (e) => {
    if (!swipeTracking) return;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    if (!swipeLockedHorizontal) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        resetReaderSwipe();
        return;
      }
      if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        swipeLockedHorizontal = true;
        els.mobileReaderCardHost.classList.add('is-swiping');
      }
    }
    if (!swipeLockedHorizontal) return;
    swipeDx = dx;
    const offset = Math.max(-88, Math.min(88, dx * 0.45));
    els.mobileReaderCardHost.style.transform = `translateX(${offset}px)`;
  });

  const finishReaderSwipe = () => {
    if (!swipeTracking) return;
    const dx = swipeDx;
    const wasHorizontal = swipeLockedHorizontal;
    resetReaderSwipe();
    if (!wasHorizontal) return;
    if (dx <= -48) stepMobileReader(1);
    else if (dx >= 48) stepMobileReader(-1);
  };

  els.mobileReaderStage.addEventListener('pointerup', finishReaderSwipe);
  els.mobileReaderStage.addEventListener('pointercancel', resetReaderSwipe);

  // barra inferior retangular arredondada (Bottom Sheet de comentarios nos Guardados): puxar ↑ / ↓ ou tocar
  let sheetStartY = 0;
  let sheetDy = 0;
  let sheetDragging = false;
  let sheetMoved = false;

  els.readerSheetHandle.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    sheetDragging = true;
    sheetMoved = false;
    sheetStartY = e.clientY;
    sheetDy = 0;
    try {
      els.readerSheetHandle.setPointerCapture(e.pointerId);
    } catch {
      // ignora se nao suportar capture
    }
  });

  els.readerSheetHandle.addEventListener('pointermove', (e) => {
    if (!sheetDragging) return;
    sheetDy = e.clientY - sheetStartY;
    if (Math.abs(sheetDy) > 8) sheetMoved = true;
  });

  const finishSheetGesture = () => {
    if (!sheetDragging) return;
    const dy = sheetDy;
    const moved = sheetMoved;
    sheetDragging = false;
    sheetMoved = false;
    if (dy <= -28) setReaderSheetOpen(true);
    else if (dy >= 30) setReaderSheetOpen(false);
    else if (!moved) setReaderSheetOpen(!state.mobileReader.sheetOpen);
  };

  els.readerSheetHandle.addEventListener('pointerup', finishSheetGesture);
  els.readerSheetHandle.addEventListener('pointercancel', () => {
    sheetDragging = false;
    sheetMoved = false;
  });
  els.readerSheetHandle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setReaderSheetOpen(!state.mobileReader.sheetOpen);
    }
  });
  bindSafeBackdropClose(els.readerSheetBackdrop, () => setReaderSheetOpen(false), true);
  els.readerSheetSaveBtn.addEventListener('click', saveReaderSheetComment);
  els.readerSheetInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      saveReaderSheetComment();
    }
  });
  els.readerSheetList.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-reader-del-note]');
    if (del) await deleteReaderSheetComment(del.dataset.readerDelNote);
  });

  // botao Voltar nativo do celular (History API): fecha a camada mais recente sem sair do app
  window.addEventListener('popstate', () => {
    if (state.ignoringPopstateCount > 0) {
      state.ignoringPopstateCount -= 1;
      return;
    }
    const topLayer = state.mobileNavStack[state.mobileNavStack.length - 1];
    if (!topLayer) return;

    if (topLayer === 'sheet') setReaderSheetOpen(false, true);
    else if (topLayer === 'reader') closeMobileReader(true);
    else if (topLayer === 'modal:lightbox') closeLightbox(true);
    else if (topLayer === 'modal:mapPicker') closeMapPickerModal(true);
    else if (topLayer === 'modal:confirm') closeConfirmDialog(true);
    else if (topLayer === 'modal:privacy') closePrivacyModal(true);
    else if (topLayer === 'modal:welcome') closeWelcomeModal(true);
    else if (topLayer === 'view:trash') setActiveView(state.previousView || 'board', true);
    else if (topLayer === 'modal:importMode') closeImportModeModal(true);
    else if (topLayer === 'modal:saveList') closeSaveToListModal(true);
    else if (topLayer === 'modal:picker') closePostPicker(true);
    else if (topLayer === 'modal:timelineDetail') closeSavedDetailModal(true);
    else if (topLayer === 'modal:edit') closeEditModal(true);
    else if (topLayer === 'dock') setDockMode('hub', false, true);
  });

  // atalhos de teclado (setas na sequencia, N para novo card, Esc para fechar modais)
  document.addEventListener('keydown', (e) => {
    if (state.tourActive) {
      if (e.key === 'Escape') endTour();
      else if (e.key === 'ArrowRight') {
        if (state.tourStep < TOUR_STEPS.length - 1) {
          state.tourStep += 1;
          renderTourStep();
        } else endTour();
      } else if (e.key === 'ArrowLeft' && state.tourStep > 0) {
        state.tourStep -= 1;
        renderTourStep();
      }
      return;
    }

    const inField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    const anyModalOpen = [
      els.lightbox,
      els.mobileReaderOverlay,
      els.mapPickerBackdrop,
      els.privacyModalBackdrop,
      els.welcomeModalBackdrop,
      els.confirmDialogBackdrop,
      els.importModeBackdrop,
      els.saveListModalBackdrop,
      els.pickerModalBackdrop,
      els.timelineDetailBackdrop,
      els.editModalBackdrop,
    ].some((m) => !m.classList.contains('hidden'));

    if (!anyModalOpen && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      els.searchInput.focus();
      els.searchInput.select();
      setSearchDropdownOpen(true);
      return;
    }

    if (!inField && !anyModalOpen && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      els.searchInput.focus();
      setSearchDropdownOpen(true);
      return;
    }

    if (!inField && !anyModalOpen && state.activeView === 'board') {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && state.activeThreadId) {
        e.preventDefault();
        return navigateActiveThread(e.key === 'ArrowLeft' ? -1 : 1);
      }
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        return setDockMode('create', true);
      }
    }

    if (e.key !== 'Escape') return;
    toggleMoreMenu(false);
    if (state.searchDropdownOpen) return setSearchDropdownOpen(false);
    if (state.timelineCalendarOpen) return setTimelineCalendarOpen(false);
    if (state.openCardMenuPostId) {
      state.openCardMenuPostId = null;
      return renderBoard();
    }
    if (!els.lightbox.classList.contains('hidden')) closeLightbox();
    else if (!els.mapPickerBackdrop.classList.contains('hidden')) closeMapPickerModal();
    else if (!els.privacyModalBackdrop.classList.contains('hidden')) closePrivacyModal();
    else if (!els.welcomeModalBackdrop.classList.contains('hidden')) closeWelcomeModal();
    else if (!els.confirmDialogBackdrop.classList.contains('hidden')) closeConfirmDialog();
    else if (!els.importModeBackdrop.classList.contains('hidden')) closeImportModeModal();
    else if (!els.saveListModalBackdrop.classList.contains('hidden')) closeSaveToListModal();
    else if (!els.pickerModalBackdrop.classList.contains('hidden')) closePostPicker();
    else if (!els.timelineDetailBackdrop.classList.contains('hidden')) closeSavedDetailModal();
    else if (!els.editModalBackdrop.classList.contains('hidden')) closeEditModal();
    else if (state.mobileReader.open) {
      if (state.mobileReader.sheetOpen) setReaderSheetOpen(false);
      else closeMobileReader();
    } else if (state.activeThreadId) {
      state.activeThreadId = null;
      state.activeStepPostId = null;
      renderBoard();
      renderRightSidebar();
    } else if (state.dockMode !== 'hub') {
      setDockMode('hub');
    } else if (state.dockHubOpen) {
      setDockHubOpen(false);
    }
  });

  window.addEventListener('resize', () => {
    syncDockForViewport();
    if (state.activeThreadId && state.activeView === 'board') requestAnimationFrame(() => drawFlowLines());
    if (state.tourActive) requestAnimationFrame(() => renderTourStep());
  });

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => {
      if (state.activeThreadId && state.activeView === 'board') requestAnimationFrame(() => drawFlowLines());
    });
    observer.observe(els.kanbanTrack);
  }
}


// inicializacao do app
async function init() {
  initTheme();
  state.db = await openDatabase();
  const saved = await loadPersistedState();

  if (saved) {
    const result = migrateLoadedState(saved);
    state.posts = result.posts;
    state.threads = result.threads;
    state.savedItems = result.savedItems;
    state.trash = result.trash || [];
    state.boardOrder = result.boardOrder;
    state.sortOrder = ['asc', 'desc', 'manual'].includes(saved.sortOrder) ? saved.sortOrder : 'desc';
    if (result.migrated) await persistState();
  } else {
    const demo = buildDemoState();
    state.posts = demo.posts;
    state.threads = demo.threads;
    state.savedItems = demo.savedItems;
    state.trash = [];
    state.boardOrder = demo.boardOrder;
    await persistState();
  }

  const savedSidebar = localStorage.getItem(SIDEBAR_KEY);
  const defaultSidebarOpen = savedSidebar !== null ? savedSidebar === '1' : window.innerWidth > 1180;

  // recupera preferencia de zoom de colunas no Quadro (se salva)
  const savedZoomCols = Number(localStorage.getItem(BOARD_ZOOM_KEY));
  if (Number.isInteger(savedZoomCols) && savedZoomCols >= 1 && savedZoomCols <= 5) {
    state.boardZoomCols = savedZoomCols;
  }

  // em tablet deitado ou janela compacta (769px-1180px), inicia com o dock recolhido para dar foco ao Quadro
  if (!isMobileViewport() && window.innerWidth <= 1180) {
    state.desktopDockCollapsed = true;
  }

  setComposerType(state.composerType);
  bindEvents();
  setOrderLocked(true);
  setSidebarOpen(defaultSidebarOpen);
  renderAll();
  syncDockForViewport(true);

  const welcomeDismissed = localStorage.getItem(WELCOME_DISMISSED_KEY) === '1';
  if (!welcomeDismissed) {
    setTimeout(() => openWelcomeModal(), 240);
  } else if (localStorage.getItem(TOUR_KEY) !== '1') {
    setTimeout(() => startTour(), 380);
  }
}


init();
