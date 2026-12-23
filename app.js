(() => {
  'use strict';

  const STORAGE_KEY = 'cadernofeed_kanban_v2';
  const THEME_KEY = 'cadernofeed_theme_v1';
  const SIDEBAR_KEY = 'cadernofeed_sidebar_open_v1';
  const TOUR_KEY = 'cardflow_tour_done_v1';
  const BOARD_ZOOM_KEY = 'cardflow_board_zoom_cols_v1';
  const DB_NAME = 'CadernoFeedKanbanDB';
  const STORE_NAME = 'state';
  const STATE_RECORD_ID = 'main';

  // paleta de 7 cores harmonizadas com Atlantic Ocean para diferenciar cada sequencia
  const THREAD_PALETTE = [
    { name: 'Coral Oceânico', dark: '#f07167', light: '#d9534f' },
    { name: 'Turquesa', dark: '#4ecdc4', light: '#0f766e' },
    { name: 'Âmbar Areia', dark: '#f4a261', light: '#c26a1f' },
    { name: 'Azul Gelo', dark: '#7ec8e3', light: '#1d6f8c' },
    { name: 'Verde Algas', dark: '#52b788', light: '#1b7a52' },
    { name: 'Lavanda', dark: '#b39ddb', light: '#6d4c9f' },
    { name: 'Rosa Quartzo', dark: '#f48fb1', light: '#c2185b' },
  ];

  // icones reutilizados nos botoes criados via js
  const ICONS = {
    pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
    bookmark: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
    trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
    more: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
    grip: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>`,
    chevron: `<svg class="sidebar-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
  };

  // guarda todos os dados do app e o estado atual da interface
  const state = {
    activeView: 'board', // 'board' (quadro) ou 'timeline' (guardados)
    posts: [],           // cards exibidos no quadro
    threads: [],         // sequencias que ligam cards no quadro
    savedItems: [],      // copias guardadas na aba Guardados (ficam salvas mesmo se apagar do quadro)
    sortOrder: 'desc',   // 'desc', 'asc' ou 'manual'
    boardOrder: [],      // ordem personalizada quando o usuario arrasta cards
    orderLocked: true,   // cadeado do topo: true trava a ordem, false libera para arrastar
    draggingPostId: null,

    sidebarOpen: true,
    sidebarExpandedThreads: new Set(),
    sidebarExpandedSaved: new Set(),

    boardTypeFilter: 'todos',
    boardZoomCols: null, // numero de colunas escolhido por pinca (null = automatico)
    lightboxZoom: { scale: 1, tx: 0, ty: 0 },
    searchQuery: '',
    activeThreadId: null,
    activeStepPostId: null,
    openCardMenuPostId: null,

    composerType: 'nota',
    composerSelectedCardIds: [],
    composerThreadColorIndex: null,
    pendingImages: [],
    composerMapCoords: null,
    editMapCoords: null,
    ytMetaCache: new Map(),
    ytPreviewPlaying: { composer: false, edit: false },
    mapPreviewTimer: { composer: null, edit: null },
    mapPickerTarget: null,
    mapPickerDraft: { lat: null, lng: null, address: '' },
    mapLibreLoaderPromise: null,
    mapLibreMap: null,
    mapLibreMarker: null,
    mapLibreStyleTheme: null,

    expandedPosts: new Set(),
    playingYouTube: new Set(),
    loadedMaps: new Set(),
    dockMode: 'hub', // mobile: 'hub' (botao central), 'create' ou 'link'
    desktopDockCollapsed: false,
    dockHubOpen: false,
    draggingLinkChipId: null,
    mobileNavStack: [],
    ignoringPopstateCount: 0,
    mobileReader: {
      open: false,
      mode: null, // 'thread' ou 'saved'
      threadId: null,
      savedItemId: null,
      index: 0,
      sheetOpen: false,
    },

    timelineDateFrom: '',
    timelineDateTo: '',
    timelineCalendarOpen: false,
    timelineCalYear: new Date().getFullYear(),
    timelineCalMonth: new Date().getMonth(),

    saveModalContext: null,
    activeSavedItemId: null,
    pickerContext: null,
    pickerDraftIds: new Set(),
    pickerFilter: 'todos',
    pickerColorIndex: 0,

    editingPostId: null,
    editImagesDraft: [],
    editReplaceImageId: null,

    confirmAction: null,
    pendingImportData: null,
    importMode: 'merge',
    tourActive: false,
    tourStep: 0,
    db: null,
  };

  const $ = (id) => document.getElementById(id);

  // referencias dos elementos da pagina
  const els = {
    html: document.documentElement,
    themeToggle: $('themeToggle'),
    viewTabs: document.querySelectorAll('.view-tab'),
    savedViewTab: $('savedViewTab'),
    savedNavCount: $('savedNavCount'),
    searchInput: $('searchInput'),
    orderLockBtn: $('orderLockBtn'),
    orderLockLabel: $('orderLockLabel'),
    sortOrderBtn: $('sortOrderBtn'),
    sortOrderLabel: $('sortOrderLabel'),
    sidebarToggleBtn: $('sidebarToggleBtn'),

    moreMenuBtn: $('moreMenuBtn'),
    moreMenuDropdown: $('moreMenuDropdown'),
    exportBackupBtn: $('exportBackupBtn'),
    importBackupBtn: $('importBackupBtn'),
    importBackupInput: $('importBackupInput'),
    openTourBtn: $('openTourBtn'),
    openPrivacyModalBtn: $('openPrivacyModalBtn'),
    resetDemoBtn: $('resetDemoBtn'),
    clearAllDataBtn: $('clearAllDataBtn'),
    moreMenuStorageInfo: $('moreMenuStorageInfo'),

    flowBanner: $('flowBanner'),
    flowBannerTitle: $('flowBannerTitle'),
    flowBannerMeta: $('flowBannerMeta'),
    flowStepNav: $('flowStepNav'),
    flowPrevBtn: $('flowPrevBtn'),
    flowStepCounter: $('flowStepCounter'),
    flowNextBtn: $('flowNextBtn'),
    saveThreadToListBtn: $('saveThreadToListBtn'),
    editActiveFlowBtn: $('editActiveFlowBtn'),
    clearFlowBtn: $('clearFlowBtn'),

    boardWorkspace: $('boardWorkspace'),
    kanbanViewport: $('kanbanViewport'),
    boardTypeFilters: $('boardTypeFilters'),
    boardCountTodos: $('boardCountTodos'),
    boardCountTexto: $('boardCountTexto'),
    boardCountMusica: $('boardCountMusica'),
    boardCountImagem: $('boardCountImagem'),
    boardCountMapa: $('boardCountMapa'),
    boardCountFios: $('boardCountFios'),
    dragModeBanner: $('dragModeBanner'),
    inlineLockBtn: $('inlineLockBtn'),
    kanbanTrack: $('kanbanTrack'),
    kanbanColumns: $('kanbanColumns'),
    boardZoomPill: $('boardZoomPill'),
    flowSvgLayer: $('flowSvgLayer'),
    rightSidebar: $('rightSidebar'),
    closeSidebarBtn: $('closeSidebarBtn'),
    sidebarThreadsCount: $('sidebarThreadsCount'),
    sidebarThreadsList: $('sidebarThreadsList'),
    sidebarSavedCount: $('sidebarSavedCount'),
    sidebarSavedList: $('sidebarSavedList'),

    timelineViewport: $('timelineViewport'),
    timelineDateFilters: $('timelineDateFilters'),
    timelineCalToggleBtn: $('timelineCalToggleBtn'),
    timelineCalLabel: $('timelineCalLabel'),
    timelineClearDatesBtn: $('timelineClearDatesBtn'),
    timelineCalendarPanel: $('timelineCalendarPanel'),
    timelineCalPresets: $('timelineCalPresets'),
    timelineCalPrevBtn: $('timelineCalPrevBtn'),
    timelineCalNextBtn: $('timelineCalNextBtn'),
    timelineCalMonthLabel: $('timelineCalMonthLabel'),
    timelineCalGrid: $('timelineCalGrid'),
    timelineCalHint: $('timelineCalHint'),
    timelineCalDoneBtn: $('timelineCalDoneBtn'),
    timelineList: $('timelineList'),

    composerCard: $('composerCard'),
    desktopCollapsedBar: $('desktopCollapsedBar'),
    desktopExpandDockBtn: $('desktopExpandDockBtn'),
    desktopCollapsedLinkCount: $('desktopCollapsedLinkCount'),
    dockPanelsGrid: $('dockPanelsGrid'),
    dockHub: $('dockHub'),
    dockChooseCreateBtn: $('dockChooseCreateBtn'),
    dockCenterOrb: $('dockCenterOrb'),
    dockHubLinkBadge: $('dockHubLinkBadge'),
    dockChooseLinkBtn: $('dockChooseLinkBtn'),
    dockCreatePanel: $('dockCreatePanel'),
    switchToLinkBoxBtn: $('switchToLinkBoxBtn'),
    createLinkCountBadge: $('createLinkCountBadge'),
    createLinkedBanner: $('createLinkedBanner'),
    createLinkedDot: $('createLinkedDot'),
    createLinkedText: $('createLinkedText'),
    editCreateLinksBtn: $('editCreateLinksBtn'),
    clearCreateLinksBtn: $('clearCreateLinksBtn'),
    dockLinkPanel: $('dockLinkPanel'),
    linkPanelFlowDot: $('linkPanelFlowDot'),
    switchToCreateBoxBtn: $('switchToCreateBoxBtn'),
    collapseLinkDockBtn: $('collapseLinkDockBtn'),
    composerThreadBox: $('composerThreadBox'),
    dockLinkColorSwatches: $('dockLinkColorSwatches'),
    dockLinkColorName: $('dockLinkColorName'),
    clearLinkBoxBtn: $('clearLinkBoxBtn'),
    createCardWithLinkBtn: $('createCardWithLinkBtn'),
    applyLinkNowBtn: $('applyLinkNowBtn'),
    composerImageTools: $('composerImageTools'),
    composerMdToolbar: $('composerMdToolbar'),
    collapseDockBtn: $('collapseDockBtn'),
    typeTabs: document.querySelectorAll('.type-tab'),
    composerMapBlock: $('composerMapBlock'),
    composerSearchMapBtn: $('composerSearchMapBtn'),
    openComposerMapPickerBtn: $('openComposerMapPickerBtn'),
    composerMapSuggestions: $('composerMapSuggestions'),
    composerMapPreview: $('composerMapPreview'),
    composerArtistField: $('composerArtistField'),
    composerTitleLabel: $('composerTitleLabel'),
    composerYoutubeBlock: $('composerYoutubeBlock'),
    composerYoutubeStatus: $('composerYoutubeStatus'),
    clearComposerYoutubeBtn: $('clearComposerYoutubeBtn'),
    composerYoutubePreview: $('composerYoutubePreview'),
    postTitleInput: $('postTitleInput'),
    musicArtistInput: $('musicArtistInput'),
    musicYoutubeInput: $('musicYoutubeInput'),
    mapAddressInput: $('mapAddressInput'),
    postContentInput: $('postContentInput'),
    attachImageBtn: $('attachImageBtn'),
    imageFileInput: $('imageFileInput'),
    imagePreviewGrid: $('imagePreviewGrid'),
    publishBtn: $('publishBtn'),
    composerLinksHint: $('composerLinksHint'),
    composerSelectedChips: $('composerSelectedChips'),
    openComposerPickerBtn: $('openComposerPickerBtn'),
    openComposerPickerLabel: $('openComposerPickerLabel'),
    dropOverlay: $('dropOverlay'),
    storageStats: $('storageStats'),

    saveListModalBackdrop: $('saveListModalBackdrop'),
    saveScopeGroup: $('saveScopeGroup'),
    saveScopeSwitcher: $('saveScopeSwitcher'),
    saveScopeThreadBtn: $('saveScopeThreadBtn'),
    saveScopeSingleBtn: $('saveScopeSingleBtn'),
    saveListTitleInput: $('saveListTitleInput'),
    saveListPreviewInfo: $('saveListPreviewInfo'),
    closeSaveListModalBtn: $('closeSaveListModalBtn'),
    cancelSaveListBtn: $('cancelSaveListBtn'),
    confirmSaveListBtn: $('confirmSaveListBtn'),

    timelineDetailBackdrop: $('timelineDetailBackdrop'),
    savedTitleViewRow: $('savedTitleViewRow'),
    timelineDetailTitle: $('timelineDetailTitle'),
    startRenameSavedBtn: $('startRenameSavedBtn'),
    savedRenameRow: $('savedRenameRow'),
    savedRenameInput: $('savedRenameInput'),
    confirmRenameSavedBtn: $('confirmRenameSavedBtn'),
    cancelRenameSavedBtn: $('cancelRenameSavedBtn'),
    timelineDetailSubtitle: $('timelineDetailSubtitle'),
    detailPinSavedBtn: $('detailPinSavedBtn'),
    detailPinSavedLabel: $('detailPinSavedLabel'),
    detailDeleteSavedBtn: $('detailDeleteSavedBtn'),
    closeTimelineDetailBtn: $('closeTimelineDetailBtn'),
    savedCardsCountLabel: $('savedCardsCountLabel'),
    timelineDetailCards: $('timelineDetailCards'),
    reflectionHistory: $('reflectionHistory'),
    reflectionTextInput: $('reflectionTextInput'),
    saveReflectionBtn: $('saveReflectionBtn'),

    pickerModalBackdrop: $('pickerModalBackdrop'),
    pickerModalTitle: $('pickerModalTitle'),
    pickerModalSubtitle: $('pickerModalSubtitle'),
    pickerSearchInput: $('pickerSearchInput'),
    pickerFilterBar: $('pickerFilterBar'),
    pickerCountTodos: $('pickerCountTodos'),
    pickerCountTexto: $('pickerCountTexto'),
    pickerCountMusica: $('pickerCountMusica'),
    pickerCountImagens: $('pickerCountImagens'),
    pickerCountMapa: $('pickerCountMapa'),
    pickerSelectedSummary: $('pickerSelectedSummary'),
    pickerColorSwatches: $('pickerColorSwatches'),
    pickerColorName: $('pickerColorName'),
    pickerList: $('pickerList'),
    closePickerModalBtn: $('closePickerModalBtn'),
    pickerClearSelectionBtn: $('pickerClearSelectionBtn'),
    pickerCancelBtn: $('pickerCancelBtn'),
    pickerConfirmBtn: $('pickerConfirmBtn'),

    editModalBackdrop: $('editModalBackdrop'),
    editBandGroup: $('editBandGroup'),
    editBandInput: $('editBandInput'),
    editAddressGroup: $('editAddressGroup'),
    editAddressInput: $('editAddressInput'),
    editSearchMapBtn: $('editSearchMapBtn'),
    openEditMapPickerBtn: $('openEditMapPickerBtn'),
    editMapSuggestions: $('editMapSuggestions'),
    editMapPreview: $('editMapPreview'),
    editTitleInput: $('editTitleInput'),
    editYoutubeGroup: $('editYoutubeGroup'),
    editYoutubeInput: $('editYoutubeInput'),
    editYoutubeStatus: $('editYoutubeStatus'),
    clearEditYoutubeBtn: $('clearEditYoutubeBtn'),
    editYoutubePreview: $('editYoutubePreview'),
    editImageGroup: $('editImageGroup'),
    editImagesGrid: $('editImagesGrid'),
    editAddImageInput: $('editAddImageInput'),
    editReplaceImageInput: $('editReplaceImageInput'),
    editMdToolbar: $('editMdToolbar'),
    editContentLabel: $('editContentLabel'),
    editContent: $('editContent'),
    closeEditModalBtn: $('closeEditModalBtn'),
    cancelEditBtn: $('cancelEditBtn'),
    saveEditBtn: $('saveEditBtn'),

    mapPickerBackdrop: $('mapPickerBackdrop'),
    closeMapPickerBtn: $('closeMapPickerBtn'),
    mapPickerSearchInput: $('mapPickerSearchInput'),
    mapPickerSearchBtn: $('mapPickerSearchBtn'),
    mapPickerLocateBtn: $('mapPickerLocateBtn'),
    mapPickerResults: $('mapPickerResults'),
    mapPickerCanvas: $('mapPickerCanvas'),
    mapPickerStatus: $('mapPickerStatus'),
    mapPickerAddressInput: $('mapPickerAddressInput'),
    mapPickerCoordsText: $('mapPickerCoordsText'),
    cancelMapPickerBtn: $('cancelMapPickerBtn'),
    confirmMapPickerBtn: $('confirmMapPickerBtn'),

    lightbox: $('lightbox'),
    lightboxStage: $('lightboxStage'),
    lightboxTitle: $('lightboxTitle'),
    lightboxDate: $('lightboxDate'),
    lightboxImg: $('lightboxImg'),
    lightboxZoomBadge: $('lightboxZoomBadge'),
    lightboxThumbs: $('lightboxThumbs'),
    lightboxDesc: $('lightboxDesc'),
    lightboxClose: $('lightboxClose'),

    confirmDialogBackdrop: $('confirmDialogBackdrop'),
    confirmDialogTitle: $('confirmDialogTitle'),
    confirmDialogMessage: $('confirmDialogMessage'),
    confirmDialogSafeNote: $('confirmDialogSafeNote'),
    closeConfirmDialogBtn: $('closeConfirmDialogBtn'),
    cancelConfirmDialogBtn: $('cancelConfirmDialogBtn'),
    acceptConfirmDialogBtn: $('acceptConfirmDialogBtn'),

    privacyModalBackdrop: $('privacyModalBackdrop'),
    closePrivacyModalBtn: $('closePrivacyModalBtn'),
    okPrivacyModalBtn: $('okPrivacyModalBtn'),
    privacyExportBtn: $('privacyExportBtn'),
    privacyClearBtn: $('privacyClearBtn'),

    mobileReaderOverlay: $('mobileReaderOverlay'),
    mobileReaderColorDot: $('mobileReaderColorDot'),
    mobileReaderTitle: $('mobileReaderTitle'),
    mobileReaderCounter: $('mobileReaderCounter'),
    mobileReaderSaveBtn: $('mobileReaderSaveBtn'),
    mobileReaderMoreWrap: $('mobileReaderMoreWrap'),
    mobileReaderMoreBtn: $('mobileReaderMoreBtn'),
    mobileReaderMoreMenu: $('mobileReaderMoreMenu'),
    readerPinBtn: $('readerPinBtn'),
    readerPinLabel: $('readerPinLabel'),
    readerRenameBtn: $('readerRenameBtn'),
    readerDeleteBtn: $('readerDeleteBtn'),
    closeMobileReaderBtn: $('closeMobileReaderBtn'),
    mobileReaderRenameRow: $('mobileReaderRenameRow'),
    mobileReaderRenameInput: $('mobileReaderRenameInput'),
    mobileReaderRenameSaveBtn: $('mobileReaderRenameSaveBtn'),
    mobileReaderRenameCancelBtn: $('mobileReaderRenameCancelBtn'),
    mobileReaderStage: $('mobileReaderStage'),
    mobileReaderPrevBtn: $('mobileReaderPrevBtn'),
    mobileReaderCardViewport: $('mobileReaderCardViewport'),
    mobileReaderCardHost: $('mobileReaderCardHost'),
    mobileReaderNextBtn: $('mobileReaderNextBtn'),
    mobileReaderDots: $('mobileReaderDots'),
    readerSheetBackdrop: $('readerSheetBackdrop'),
    readerCommentsSheet: $('readerCommentsSheet'),
    readerSheetHandle: $('readerSheetHandle'),
    readerSheetCount: $('readerSheetCount'),
    readerSheetHint: $('readerSheetHint'),
    readerSheetList: $('readerSheetList'),
    readerSheetInput: $('readerSheetInput'),
    readerSheetSaveBtn: $('readerSheetSaveBtn'),

    importModeBackdrop: $('importModeBackdrop'),
    importModeSummary: $('importModeSummary'),
    importModeGrid: $('importModeGrid'),
    closeImportModeBtn: $('closeImportModeBtn'),
    cancelImportModeBtn: $('cancelImportModeBtn'),
    confirmImportModeBtn: $('confirmImportModeBtn'),

    tourLayer: $('tourLayer'),
    tourClickShield: $('tourClickShield'),
    tourSpotlight: $('tourSpotlight'),
    tourTooltip: $('tourTooltip'),
    tourStepPill: $('tourStepPill'),
    tourSkipBtn: $('tourSkipBtn'),
    tourTitle: $('tourTitle'),
    tourText: $('tourText'),
    tourDots: $('tourDots'),
    tourPrevBtn: $('tourPrevBtn'),
    tourNextBtn: $('tourNextBtn'),

    toastContainer: $('toastContainer'),
  };

  // gera uma imagem svg simples pros cards de demonstracao nao dependerem de link externo
  function createSampleCover(c1, c2, c3, label) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
      <defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/><stop offset="55%" stop-color="${c2}"/><stop offset="100%" stop-color="${c3}"/>
      </linearGradient></defs>
      <rect width="800" height="480" fill="url(#g)"/>
      <circle cx="610" cy="145" r="66" fill="#c8eef1" opacity="0.82"/>
      <path d="M0 345 Q200 280 420 335 T800 315 L800 480 L0 480 Z" fill="#143040" opacity="0.9"/>
      <path d="M0 400 Q260 350 530 390 T800 375 L800 480 L0 480 Z" fill="#091b27"/>
      <text x="42" y="438" fill="#f0f2ef" font-family="Segoe UI, sans-serif" font-size="22" opacity="0.88">${escapeHtml(label)}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  // dados de exemplo carregados na primeira visita ou ao restaurar exemplos
  function buildDemoState() {
    const now = Date.now();
    const min = 60 * 1000;
    const iso = (minsAgo) => new Date(now - minsAgo * min).toISOString();

    const posts = [
      {
        id: 'post_demo_1',
        tipo: 'nota',
        titulo: 'Resumo: Grafos (BFS vs DFS)',
        artista: '',
        youtubeUrl: '',
        endereco: '',
        conteudo: [
          '## Pontos principais',
          '- **BFS (Largura):** usa `Fila` e acha o menor caminho sem peso.',
          '- **DFS (Profundidade):** usa `Pilha` ou recursão para ciclos.',
          '- [x] Revisar complexidade `O(V + E)`',
          '- [ ] Resolver 3 exercícios antes da prova',
        ].join('\n'),
        descricao: '',
        imagens: [],
        criadoEm: iso(90),
        atualizadoEm: iso(90),
      },
      {
        id: 'post_demo_2',
        tipo: 'imagem',
        titulo: 'Esquema visual do estudo',
        artista: '',
        youtubeUrl: '',
        endereco: '',
        conteudo: '',
        descricao: 'Diagrama de referência para revisar antes da prova. Clique em **Detalhes** para ampliar.',
        imagens: [{ id: 'img_demo_1', dataUrl: createSampleCover('#091b27', '#254b58', '#53828c', 'Estudo · Grafos'), sizeBytes: 980 }],
        criadoEm: iso(72),
        atualizadoEm: iso(72),
      },
      {
        id: 'post_demo_3',
        tipo: 'imagem',
        titulo: 'Fim de tarde na janela',
        artista: '',
        youtubeUrl: '',
        endereco: '',
        conteudo: '',
        descricao: 'Pôr do sol bonito no fim do dia. Destrave **Ordem fixa** no topo para arrastar os cards na ordem que quiser.',
        imagens: [{ id: 'img_demo_2', dataUrl: createSampleCover('#091b27', '#254b58', '#f07167', 'Fim de tarde'), sizeBytes: 980 }],
        criadoEm: iso(34),
        atualizadoEm: iso(34),
      },
      {
        id: 'post_demo_4',
        tipo: 'letra',
        titulo: 'Horizonte de Fita',
        artista: 'Sinal Vermelho',
        youtubeUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
        endereco: '',
        conteudo: [
          'Entre um rascunho e outro o tempo escreve a estrada,',
          'cada linha liga aquilo que a gente não esqueceu.',
          'Mesmo no silêncio, uma frase bem guardada',
          'acende o caminho inteiro que o dia prometeu.',
        ].join('\n'),
        descricao: '',
        imagens: [],
        criadoEm: iso(18),
        atualizadoEm: iso(18),
      },
      {
        id: 'post_demo_5',
        tipo: 'nota',
        titulo: 'Checklist para sábado',
        artista: '',
        youtubeUrl: '',
        endereco: '',
        conteudo: [
          '- [x] Confirmar horário de entrada',
          '- [ ] Levar documento e carregador portátil',
          '- [ ] Separar garrafa de água',
        ].join('\n'),
        descricao: '',
        imagens: [],
        criadoEm: iso(180),
        atualizadoEm: iso(180),
      },
      {
        id: 'post_demo_6',
        tipo: 'mapa',
        titulo: 'Ponto de encontro',
        artista: '',
        youtubeUrl: '',
        endereco: 'Parque Ibirapuera, São Paulo',
        conteudo: 'Entrada próxima ao portão principal — dá para abrir a rota direto no Google Maps.',
        descricao: '',
        imagens: [],
        criadoEm: iso(165),
        atualizadoEm: iso(165),
      },
      {
        id: 'post_demo_7',
        tipo: 'nota',
        titulo: '',
        artista: '',
        youtubeUrl: '',
        endereco: '',
        conteudo: 'Nota rápida sem título — use o painel **à direita** para ver todas as sequências e guardados, ou o menu **⋮** no card para copiar, editar e apagar.',
        descricao: '',
        imagens: [],
        criadoEm: iso(240),
        atualizadoEm: iso(240),
      },
    ];

    const threads = [
      { id: 'thread_demo_1', cardIds: ['post_demo_1', 'post_demo_2'], colorIndex: 1, criadoEm: posts[0].criadoEm },
      { id: 'thread_demo_2', cardIds: ['post_demo_3', 'post_demo_4'], colorIndex: 0, criadoEm: posts[2].criadoEm },
      { id: 'thread_demo_3', cardIds: ['post_demo_5', 'post_demo_6'], colorIndex: 2, criadoEm: posts[4].criadoEm },
    ];

    const savedItems = [
      {
        id: 'saved_demo_1',
        titulo: 'Revisão de Grafos (BFS e DFS)',
        pinned: true,
        salvoEm: iso(60),
        sourceCardIds: ['post_demo_1', 'post_demo_2'],
        cards: [createCardSnapshot(posts[0]), createCardSnapshot(posts[1])],
        notas: [{ id: 'note_demo_1', texto: '- Refazer os **3 exercícios** de caminho mínimo antes da aula de quinta.', criadoEm: iso(45) }],
      },
      {
        id: 'saved_demo_2',
        titulo: 'Lembrete do passeio de sábado',
        pinned: false,
        salvoEm: iso(150),
        sourceCardIds: ['post_demo_5', 'post_demo_6'],
        cards: [createCardSnapshot(posts[4]), createCardSnapshot(posts[5])],
        notas: [],
      },
    ];

    return { posts, threads, savedItems, boardOrder: [] };
  }

  // persistencia local usando indexeddb (suporta imagens grandes) com fallback para localStorage
  function openDatabase() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function loadPersistedState() {
    if (state.db) {
      try {
        const record = await new Promise((resolve, reject) => {
          const tx = state.db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(STATE_RECORD_ID);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (record && (Array.isArray(record.posts) || Array.isArray(record.savedItems))) {
          return record;
        }
      } catch {
        // tenta ler do localStorage se o indexeddb falhar
      }
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && (Array.isArray(parsed.posts) || Array.isArray(parsed.savedItems))) {
        return parsed;
      }
    } catch {
      // ignora erro de parse
    }
    return null;
  }

  async function persistState() {
    const payload = {
      id: STATE_RECORD_ID,
      schemaVersion: 4,
      posts: state.posts,
      threads: state.threads,
      savedItems: state.savedItems,
      sortOrder: state.sortOrder,
      boardOrder: state.boardOrder,
    };

    if (state.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = state.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(payload);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        updateStorageStats();
        return;
      } catch {
        // se falhar, tenta no localStorage
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      showToast('Espaço local quase cheio — use imagens um pouco menores.');
    }
    updateStorageStats();
  }

  // valida latitude e longitude opcionais para manter compatibilidade com cards antigos
  function sanitizeCoords(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }

  // limpa identificadores recebidos de backups para impedir injecao em atributos html
  function sanitizeId(raw, prefix = 'id') {
    const clean = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    return clean || generateId(prefix);
  }

  // valida dataUrl de imagem (bloqueia protocolos perigosos e scripts dentro de svg importado)
  function sanitizeImageDataUrl(raw) {
    const str = String(raw || '').trim();
    if (!/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(str)) return '';
    if (/["'<>]/.test(str)) return '';
    if (/^data:image\/svg\+xml/i.test(str)) {
      let decoded = str;
      try {
        decoded = decodeURIComponent(str);
      } catch {
        // mantem texto original se nao for url-encoded
      }
      if (/<script|on\w+\s*=|javascript:/i.test(decoded)) return '';
    }
    return str;
  }

  function sanitizeImagesList(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .slice(0, 4)
      .map((img) => {
        const safeUrl = sanitizeImageDataUrl(img?.dataUrl);
        if (!safeUrl) return null;
        return {
          id: sanitizeId(img?.id, 'img'),
          dataUrl: safeUrl,
          sizeBytes: Number.isFinite(Number(img?.sizeBytes)) ? Number(img.sizeBytes) : 0,
        };
      })
      .filter(Boolean);
  }

  // garante que cada card/sequencia/guardado tenha todos os campos esperados
  function normalizePost(raw) {
    const tipo = ['nota', 'letra', 'imagem', 'mapa'].includes(raw?.tipo) ? raw.tipo : 'nota';
    return {
      id: sanitizeId(raw?.id, 'post'),
      tipo,
      titulo: String(raw?.titulo || ''),
      artista: String(raw?.artista || ''),
      youtubeUrl: String(raw?.youtubeUrl || ''),
      endereco: String(raw?.endereco || ''),
      coordenadas: sanitizeCoords(raw?.coordenadas),
      conteudo: String(raw?.conteudo || ''),
      descricao: String(raw?.descricao || ''),
      imagens: sanitizeImagesList(raw?.imagens),
      criadoEm: raw?.criadoEm || new Date().toISOString(),
      atualizadoEm: raw?.atualizadoEm || raw?.criadoEm || new Date().toISOString(),
    };
  }

  function normalizeThread(raw, fallbackColorIndex = 0) {
    const colorIndex =
      typeof raw?.colorIndex === 'number' && Number.isFinite(raw.colorIndex)
        ? Math.abs(Math.floor(raw.colorIndex)) % THREAD_PALETTE.length
        : fallbackColorIndex % THREAD_PALETTE.length;
    return {
      id: sanitizeId(raw?.id, 'thread'),
      cardIds: Array.isArray(raw?.cardIds) ? [...new Set(raw.cardIds.filter(Boolean).map((id) => sanitizeId(id, 'post')))] : [],
      colorIndex,
      customOrder: Boolean(raw?.customOrder),
      criadoEm: raw?.criadoEm || new Date().toISOString(),
    };
  }

  function normalizeSavedItem(raw) {
    const cards = Array.isArray(raw?.cards) ? raw.cards.map(normalizePost) : [];
    const notas = Array.isArray(raw?.notas)
      ? raw.notas
          .filter((n) => n && n.texto)
          .map((n) => ({
            id: sanitizeId(n.id, 'note'),
            texto: String(n.texto),
            criadoEm: n.criadoEm || new Date().toISOString(),
          }))
      : [];
    return {
      id: raw?.id || generateId('saved'),
      titulo: raw?.titulo || getPostSummary(cards[0]) || 'Item guardado',
      pinned: Boolean(raw?.pinned),
      salvoEm: raw?.salvoEm || raw?.criadoEm || new Date().toISOString(),
      sourceCardIds: Array.isArray(raw?.sourceCardIds)
        ? [...new Set(raw.sourceCardIds.filter(Boolean))]
        : cards.map((c) => c.id),
      cards,
      notas,
    };
  }

  // converte backups de versoes antigas do app para o formato atual sem perder dados
  function migrateLoadedState(saved) {
    if (saved.schemaVersion === 4 && Array.isArray(saved.savedItems)) {
      const threads = (saved.threads || []).map((t, idx) => normalizeThread(t, idx));
      const needsColorBackfill = (saved.threads || []).some((t) => typeof t?.colorIndex !== 'number');
      return {
        posts: (saved.posts || []).map(normalizePost),
        threads,
        savedItems: (saved.savedItems || []).map(normalizeSavedItem),
        boardOrder: Array.isArray(saved.boardOrder) ? saved.boardOrder : [],
        migrated: needsColorBackfill,
      };
    }

    const rawPosts = Array.isArray(saved.posts) ? saved.posts : [];
    const posts = rawPosts.map(normalizePost);
    const postMap = new Map(posts.map((p) => [p.id, p]));
    const threads = [];
    const savedItems = [];

    const salvarSnapshotAntigo = (ids, flowMood, reflexoes, dataFallback) => {
      const chain = ids
        .map((id) => flowMood?.snapshots?.[id] || postMap.get(id))
        .filter(Boolean)
        .sort((a, b) => new Date(a.criadoEm) - new Date(b.criadoEm));
      if (!chain.length) return;
      savedItems.push(
        normalizeSavedItem({
          titulo: getPostSummary(chain[0]) || 'Item guardado',
          salvoEm: flowMood?.overall?.seladoEm || dataFallback || new Date().toISOString(),
          sourceCardIds: ids,
          cards: chain.map(createCardSnapshot),
          notas: (reflexoes || []).map((r) => ({
            id: r.id || generateId('note'),
            texto: r.texto || '',
            criadoEm: r.criadoEm || new Date().toISOString(),
          })),
        })
      );
    };

    if (Array.isArray(saved.threads)) {
      saved.threads.forEach((rawTh, idx) => {
        const validIds = (rawTh.cardIds || []).filter((id) => postMap.has(id));
        if (validIds.length >= 2) {
          threads.push(normalizeThread({ id: rawTh.id, cardIds: validIds, criadoEm: rawTh.criadoEm }, idx));
        }
        if (rawTh.flowMood?.overall || rawTh.reflexoes?.length) {
          salvarSnapshotAntigo(validIds, rawTh.flowMood, rawTh.reflexoes, rawTh.criadoEm);
        }
      });
    } else {
      const used = new Set();
      rawPosts.forEach((raw) => {
        const linkIds = Object.values(raw?.flowLinks || {}).filter((id) => id && postMap.has(id));
        const allIds = [raw.id, ...linkIds].filter((id) => postMap.has(id) && !used.has(id));
        if (allIds.length >= 2) {
          allIds.forEach((id) => used.add(id));
          threads.push(normalizeThread({ cardIds: allIds, criadoEm: raw.criadoEm }, threads.length));
        }
        if (raw?.flowMood?.overall || raw?.reflexoes?.length) {
          const ids = [raw.id, ...linkIds].filter((id) => postMap.has(id));
          salvarSnapshotAntigo(ids, raw.flowMood, raw.reflexoes, raw.criadoEm);
        }
      });
    }

    return { posts, threads, savedItems, boardOrder: [], migrated: true };
  }

  function updateStorageStats() {
    const p = state.posts.length;
    const s = state.savedItems.length;
    els.storageStats.textContent =
      s > 0
        ? `${p} no quadro · ${s} ${s === 1 ? 'guardado' : 'guardados'}`
        : `${p} ${p === 1 ? 'card' : 'cards'}`;
    els.savedNavCount.textContent = String(s);
    els.savedNavCount.classList.toggle('hidden', s === 0);
  }

  // utilitarios gerais
  function generateId(prefix = 'id') {
    if (crypto && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeSearchText(str) {
    return String(str ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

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

  // formatacao basica de texto (negrito, italico, lista, checklist) convertida em html seguro
  function formatInlineMd(escapedLine) {
    return escapedLine
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  }

  function hasMarkdownBlockSyntax(raw) {
    if (!raw) return false;
    return /(^|\n)\s*(#{1,3}\s+|[-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s+)|\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~|\*[^*\n]+\*/.test(
      raw
    );
  }

  // le linha por linha e monta titulos, listas e checkboxes (escapa html antes para evitar xss)
  function renderMarkdownHtml(raw, options = {}) {
    const { interactivePostId = null } = options;
    const lines = String(raw || '').split('\n');
    const out = [];
    let listType = null;

    const closeList = () => {
      if (listType === 'ul' || listType === 'check') out.push('</ul>');
      else if (listType === 'ol') out.push('</ol>');
      listType = null;
    };

    lines.forEach((rawLine, lineIdx) => {
      if (!rawLine.trim()) {
        closeList();
        return;
      }

      const checkMatch = rawLine.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (checkMatch) {
        if (listType !== 'check') {
          closeList();
          out.push('<ul class="md-checklist">');
          listType = 'check';
        }
        const checked = checkMatch[1].toLowerCase() === 'x';
        const attrs = interactivePostId
          ? `data-md-check-post="${interactivePostId}" data-md-line="${lineIdx}"`
          : 'disabled';
        out.push(
          `<li class="md-check-item ${checked ? 'is-checked' : ''}" data-stop-card="1">` +
            `<input type="checkbox" class="md-check-box" ${checked ? 'checked' : ''} ${attrs} aria-label="Marcar item"/>` +
            `<span class="md-check-label">${formatInlineMd(escapeHtml(checkMatch[2]))}</span></li>`
        );
        return;
      }

      const ulMatch = rawLine.match(/^\s*[-*]\s+(.*)$/);
      if (ulMatch) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        out.push(`<li>${formatInlineMd(escapeHtml(ulMatch[1]))}</li>`);
        return;
      }

      const olMatch = rawLine.match(/^\s*\d+\.\s+(.*)$/);
      if (olMatch) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push(`<li>${formatInlineMd(escapeHtml(olMatch[1]))}</li>`);
        return;
      }

      closeList();

      const hMatch = rawLine.match(/^\s*(#{1,3})\s+(.*)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        out.push(`<h${level}>${formatInlineMd(escapeHtml(hMatch[2]))}</h${level}>`);
        return;
      }

      const quoteMatch = rawLine.match(/^\s*>\s+(.*)$/);
      if (quoteMatch) {
        out.push(`<blockquote>${formatInlineMd(escapeHtml(quoteMatch[1]))}</blockquote>`);
        return;
      }

      out.push(`<p>${formatInlineMd(escapeHtml(rawLine))}</p>`);
    });

    closeList();
    return out.join('');
  }

  // insere os simbolos de formatacao no texto selecionado do textarea
  function applyMarkdownToolbarAction(textarea, action) {
    if (!textarea) return;
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const value = textarea.value;
    const selected = value.slice(start, end);

    const inlineWraps = {
      bold: { wrap: '**', sample: 'texto' },
      italic: { wrap: '*', sample: 'texto' },
      code: { wrap: '`', sample: 'destaque' },
    };

    let replacement = '';
    let selStart = start;
    let selEnd = start;

    if (inlineWraps[action]) {
      const { wrap, sample } = inlineWraps[action];
      const inner = selected || sample;
      replacement = `${wrap}${inner}${wrap}`;
      selStart = start + wrap.length;
      selEnd = selStart + inner.length;
    } else {
      const prefix = action === 'heading' ? '## ' : action === 'ul' ? '- ' : '- [ ] ';
      const lead = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
      if (selected) {
        replacement = lead + selected.split('\n').map((l) => `${prefix}${l}`).join('\n');
        selStart = start + lead.length;
        selEnd = start + replacement.length;
      } else {
        const sample = action === 'heading' ? 'Título' : action === 'ul' ? 'Item' : 'Tarefa';
        replacement = `${lead}${prefix}${sample}`;
        selStart = start + lead.length + prefix.length;
        selEnd = selStart + sample.length;
      }
    }

    textarea.value = value.slice(0, start) + replacement + value.slice(end);
    textarea.focus();
    textarea.setSelectionRange(selStart, selEnd);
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

  // formatacao de datas
  const formatDateShort = (iso) =>
    new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  const formatDateFull = (iso) =>
    new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const formatDateDayOnly = (iso) =>
    new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const formatTimeOnly = (iso) =>
    new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  function getDateSearchTokens(iso) {
    const d = new Date(iso);
    const monthLong = d.toLocaleDateString('pt-BR', { month: 'long' });
    const monthShort = d.toLocaleDateString('pt-BR', { month: 'short' });
    return `${formatDateFull(iso)} ${formatDateShort(iso)} ${monthLong} ${monthShort} ${d.getFullYear()}`;
  }

  // extrai o id de 11 caracteres de qualquer link comum do youtube
  function extractYouTubeId(url) {
    if (!url) return null;
    const match = String(url)
      .trim()
      .match(/(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  // monta o bloco de mapa (so carrega o iframe do google maps quando o usuario clicar)
  function renderMapBlockHtml(endereco, mapKey = '', compact = false, coordenadas = null) {
    if (!endereco) return '';
    const coords = sanitizeCoords(coordenadas);
    const queryValue = coords ? `${coords.lat},${coords.lng}` : endereco;
    const encoded = encodeURIComponent(queryValue);
    const embedUrl = `https://maps.google.com/maps?q=${encoded}&z=15&output=embed`;
    const openUrl = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
    const isLoaded = Boolean(mapKey && state.loadedMaps.has(mapKey));

    let body = '';
    if (!compact) {
      body = isLoaded
        ? `<div class="map-frame-wrap"><iframe src="${embedUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de ${escapeHtml(endereco)}" allowfullscreen></iframe></div>
           <div class="map-hide-bar"><button type="button" class="yt-stop-btn" data-map-hide="${escapeHtml(mapKey)}">Ocultar mapa</button></div>`
        : `<button type="button" class="map-load-btn" data-map-load="${escapeHtml(mapKey)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            <span>Mostrar mapa</span>
          </button>`;
    }

    return `
      <div class="map-block" data-stop-card="1">
        <div class="map-address-row">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          <span class="map-address-text">${escapeHtml(endereco)}</span>
          <a class="map-open-link" href="${openUrl}" target="_blank" rel="noopener noreferrer" title="Abrir no Google Maps">Abrir ↗</a>
        </div>
        ${body}
      </div>
    `;
  }

  // monta o botao ou o player do youtube (so carrega o video ao clicar)
  function renderYouTubeBlockHtml(youtubeUrl, playKey) {
    const videoId = extractYouTubeId(youtubeUrl);
    if (!videoId) return '';
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

    if (state.playingYouTube.has(playKey)) {
      return `
        <div class="yt-block" data-stop-card="1">
          <div class="yt-frame-wrap">
            <iframe
              src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
              title="Player do YouTube"
              referrerpolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
            ></iframe>
          </div>
          <div class="yt-playing-bar">
            <a class="yt-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ↗</a>
            <button type="button" class="yt-stop-btn" data-yt-stop="${escapeHtml(playKey)}">Fechar player</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="yt-bar" data-stop-card="1">
        <button type="button" class="yt-play-btn" data-yt-play="${escapeHtml(playKey)}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Ouvir no YouTube</span>
        </button>
        <a class="yt-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer" title="Abrir em nova aba">↗</a>
      </div>
    `;
  }

  function stopYouTubeByPrefix(prefix) {
    for (const key of Array.from(state.playingYouTube)) {
      if (key.startsWith(`${prefix}:`)) state.playingYouTube.delete(key);
    }
  }

  // trata cliques nos botoes de mapa e youtube (usado no quadro e no modal de guardados)
  function handleMediaButtonClick(e, onUpdate) {
    const mapLoad = e.target.closest('[data-map-load]');
    if (mapLoad) {
      e.stopPropagation();
      state.loadedMaps.add(mapLoad.dataset.mapLoad);
      onUpdate();
      return true;
    }
    const mapHide = e.target.closest('[data-map-hide]');
    if (mapHide) {
      e.stopPropagation();
      state.loadedMaps.delete(mapHide.dataset.mapHide);
      onUpdate();
      return true;
    }
    const ytPlay = e.target.closest('[data-yt-play]');
    if (ytPlay) {
      e.stopPropagation();
      state.playingYouTube.add(ytPlay.dataset.ytPlay);
      onUpdate();
      return true;
    }
    const ytStop = e.target.closest('[data-yt-stop]');
    if (ytStop) {
      e.stopPropagation();
      state.playingYouTube.delete(ytStop.dataset.ytStop);
      onUpdate();
      return true;
    }
    return false;
  }

  function getTypeLabel(tipo) {
    const map = { letra: 'Música', imagem: 'Imagem', mapa: 'Mapa', nota: 'Texto' };
    return map[tipo] || 'Texto';
  }

  function stripMdPlain(str) {
    return String(str || '')
      .replace(/^#{1,3}\s+/gm, '')
      .replace(/^\s*[-*]\s+\[[ xX]\]\s+/gm, '')
      .replace(/^\s*[-*]\s+/gm, '')
      .replace(/[*`~]/g, '')
      .trim();
  }

  function getPostSummary(post) {
    if (!post) return '';
    if (post.tipo === 'letra') {
      const pair = [post.artista, post.titulo].filter(Boolean).join(' — ');
      if (pair) return pair;
    }
    if (post.tipo === 'mapa' && (post.titulo || post.endereco)) {
      return post.titulo || post.endereco;
    }
    if (post.titulo) return post.titulo;
    const raw = (post.tipo === 'imagem' ? post.descricao : post.conteudo) || '';
    const firstLine = stripMdPlain(raw).split('\n').find((l) => l.trim()) || '';
    if (firstLine) return firstLine.length > 52 ? `${firstLine.slice(0, 52)}…` : firstLine;
    if (post.imagens?.length) {
      return `${post.imagens.length} ${post.imagens.length === 1 ? 'imagem' : 'imagens'}`;
    }
    return getTypeLabel(post.tipo);
  }

  // tira uma copia congelada do card para salvar na aba Guardados
  function createCardSnapshot(post) {
    return {
      id: post.id,
      tipo: post.tipo,
      titulo: post.titulo || '',
      artista: post.artista || '',
      conteudo: post.conteudo || '',
      descricao: post.descricao || '',
      endereco: post.endereco || '',
      coordenadas: sanitizeCoords(post.coordenadas),
      youtubeUrl: post.youtubeUrl || '',
      imagens: (post.imagens || []).map((img) => ({ ...img })),
      criadoEm: post.criadoEm,
    };
  }

  // funcoes de apoio para sequencias e ordem dos cards
  const getThreadById = (id) => state.threads.find((th) => th.id === id) || null;
  const getThreadForPost = (postId) => state.threads.find((th) => th.cardIds.includes(postId)) || null;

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

      if (state.boardTypeFilter === 'em_fio') {
        const th = getThreadForPost(post.id);
        if (!th || th.cardIds.length < 2) return false;
      } else if (state.boardTypeFilter !== 'todos' && post.tipo !== state.boardTypeFilter) {
        return false;
      }

      if (q) {
        const hay = normalizeSearchText(
          `${post.titulo} ${post.artista} ${post.endereco} ${post.conteudo} ${post.descricao} ${getDateSearchTokens(post.criadoEm)}`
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

  // redimensiona e comprime imagens no canvas para nao lotar o banco do navegador
  function compressImageFile(file, maxDimension = 1400, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler imagem'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Imagem invalida'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            const ratio = Math.min(maxDimension / width, maxDimension / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(mime, quality);
          resolve({
            id: generateId('img'),
            dataUrl,
            sizeBytes: Math.round((dataUrl.length * 3) / 4),
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // detecta celular deitado (tela touch com altura baixa, ex: 844x390 ou 915x412)
  const isLandscapePhone = () =>
    window.matchMedia('(hover: none) and (pointer: coarse) and (max-height: 520px)').matches;

  // detecta modo mobile (<= 768px ou celular deitado) e gerencia a pilha do botao Voltar nativo
  const isMobileViewport = () =>
    window.matchMedia('(max-width: 768px)').matches || isLandscapePhone();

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

  // devolve os cards e dados do leitor mobile conforme o modo ('thread' no Quadro ou 'saved' em Guardados)
  function getMobileReaderPayload() {
    if (state.mobileReader.mode === 'thread') {
      const th = getThreadById(state.mobileReader.threadId);
      if (!th) return null;
      const cards = getThreadPostsChronological(th);
      if (!cards.length) return null;
      return {
        title: 'Sequência conectada',
        accent: getThreadColor(th),
        cards,
        thread: th,
        savedItem: null,
      };
    }
    if (state.mobileReader.mode === 'saved') {
      const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
      if (!item) return null;
      return {
        title: item.titulo || 'Item guardado',
        accent: els.html.getAttribute('data-theme') === 'light' ? '#254b58' : '#c8eef1',
        cards: item.cards || [],
        thread: null,
        savedItem: item,
      };
    }
    return null;
  }

  function renderMobileReaderSheet(savedItem) {
    if (!savedItem) return;
    const notes = savedItem.notas || [];
    els.readerSheetCount.textContent = String(notes.length);
    els.readerSheetHint.textContent = state.mobileReader.sheetOpen ? 'Arraste para baixo ↓' : 'Puxe para cima ↑';

    if (!notes.length) {
      els.readerSheetList.innerHTML =
        '<div class="reflection-empty">Nenhum comentário ainda. Escreva abaixo para registrar uma observação.</div>';
      return;
    }

    els.readerSheetList.innerHTML = [...notes]
      .reverse()
      .map(
        (note) => `
          <div class="reflection-item">
            <div class="reflection-item-head">
              <span class="reflection-item-date">Comentário em ${formatDateFull(note.criadoEm)}</span>
              <button type="button" class="saved-note-delete-btn" data-reader-del-note="${note.id}" title="Excluir comentário">Excluir</button>
            </div>
            <div class="reflection-item-text md-rendered">${renderMarkdownHtml(note.texto)}</div>
          </div>`
      )
      .join('');
  }

  function setReaderSheetOpen(open, fromPopstate = false) {
    const next = Boolean(open);
    if (state.mobileReader.sheetOpen === next) return;
    state.mobileReader.sheetOpen = next;
    els.readerCommentsSheet.classList.toggle('is-open', next);
    els.readerSheetBackdrop.classList.toggle('hidden', !next);
    els.readerSheetHandle.setAttribute('aria-expanded', String(next));
    els.readerSheetHint.textContent = next ? 'Arraste para baixo ↓' : 'Puxe para cima ↑';

    if (next) pushMobileLayer('sheet');
    else popMobileLayer('sheet', fromPopstate);
  }

  function renderMobileReader() {
    if (!state.mobileReader.open) return;
    const payload = getMobileReaderPayload();
    if (!payload || !payload.cards.length) return closeMobileReader();

    const total = payload.cards.length;
    state.mobileReader.index = Math.max(0, Math.min(total - 1, state.mobileReader.index));
    const card = payload.cards[state.mobileReader.index];
    const isSavedMode = state.mobileReader.mode === 'saved';

    els.mobileReaderOverlay.style.setProperty('--reader-accent', payload.accent);
    els.mobileReaderOverlay.classList.toggle('has-comments-sheet', isSavedMode);
    els.mobileReaderColorDot.style.background = payload.accent;
    els.mobileReaderTitle.textContent = payload.title;
    els.mobileReaderCounter.textContent = total > 1 ? `Passo ${state.mobileReader.index + 1} de ${total}` : 'Card completo';

    els.mobileReaderSaveBtn.classList.toggle('hidden', isSavedMode);
    els.mobileReaderMoreWrap.classList.toggle('hidden', !isSavedMode);
    els.readerCommentsSheet.classList.toggle('hidden', !isSavedMode);

    if (isSavedMode && payload.savedItem) {
      els.readerPinLabel.textContent = payload.savedItem.pinned ? 'Desafixar do topo' : 'Fixar no topo';
      renderMobileReaderSheet(payload.savedItem);
    }

    const isLyrics = card.tipo === 'letra';
    const isImage = card.tipo === 'imagem';
    const isMap = card.tipo === 'mapa';
    const images = card.imagens || [];
    const playPrefix = `reader:${state.mobileReader.index}`;

    let headerHtml = '';
    if (isLyrics && (card.artista || card.titulo)) {
      headerHtml = `<div class="music-mini-header">
        ${card.artista ? `<p class="music-band">${escapeHtml(card.artista)}</p>` : ''}
        ${card.titulo ? `<h3 class="music-title">${escapeHtml(card.titulo)}</h3>` : ''}
      </div>`;
    } else if (!isLyrics && card.titulo) {
      headerHtml = `<h3 class="post-card-title">${escapeHtml(card.titulo)}</h3>`;
    }

    const imagesHtml = images.length
      ? `<div class="post-images-grid count-${images.length}" data-reader-open-img="1">${images
          .map((img) => `<div class="post-image-item"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(card.titulo || 'Imagem')}" /></div>`)
          .join('')}</div>`
      : '';

    const rawText = isImage ? card.descricao : card.conteudo;
    const textHtml = rawText
      ? `<div class="post-content ${isLyrics ? 'lyrics-style ' : ''}md-rendered">${renderMarkdownHtml(
          rawText,
          isSavedMode ? {} : { interactivePostId: card.id }
        )}</div>`
      : '';

    els.mobileReaderCardHost.innerHTML = `
      <article class="reader-full-card">
        <div class="reader-full-card-top">
          <span class="type-badge ${card.tipo}">${getTypeLabel(card.tipo)}</span>
          <time class="post-time">${formatDateFull(card.criadoEm)}</time>
        </div>
        ${headerHtml}
        ${isMap ? renderMapBlockHtml(card.endereco, `${playPrefix}:${card.id}`, false, card.coordenadas) : ''}
        ${isLyrics && card.youtubeUrl ? renderYouTubeBlockHtml(card.youtubeUrl, `${playPrefix}:${card.id}`) : ''}
        ${imagesHtml}
        ${textHtml}
      </article>
    `;

    els.mobileReaderPrevBtn.classList.toggle('hidden', total <= 1);
    els.mobileReaderNextBtn.classList.toggle('hidden', total <= 1);
    els.mobileReaderPrevBtn.disabled = state.mobileReader.index <= 0;
    els.mobileReaderNextBtn.disabled = state.mobileReader.index >= total - 1;

    els.mobileReaderDots.classList.toggle('hidden', total <= 1);
    els.mobileReaderDots.innerHTML =
      total > 1
        ? payload.cards
            .map((_, i) => `<button type="button" class="reader-dot ${i === state.mobileReader.index ? 'active' : ''}" data-reader-dot="${i}" aria-label="Ir para passo ${i + 1}"></button>`)
            .join('')
        : '';
  }

  function openMobileReader({ mode, threadId = null, savedItemId = null, startPostId = null }) {
    state.mobileReader.open = true;
    state.mobileReader.mode = mode;
    state.mobileReader.threadId = threadId;
    state.mobileReader.savedItemId = savedItemId;
    state.mobileReader.sheetOpen = false;
    state.mobileReader.index = 0;

    if (mode === 'thread' && startPostId) {
      const th = getThreadById(threadId);
      const chain = getThreadPostsChronological(th);
      const foundIdx = chain.findIndex((p) => p.id === startPostId);
      if (foundIdx >= 0) state.mobileReader.index = foundIdx;
    }

    els.mobileReaderMoreMenu.classList.add('hidden');
    els.mobileReaderRenameRow.classList.add('hidden');
    els.readerCommentsSheet.classList.remove('is-open');
    els.readerSheetBackdrop.classList.add('hidden');
    els.readerSheetInput.value = '';

    renderMobileReader();
    els.mobileReaderOverlay.classList.remove('hidden');
    pushMobileLayer('reader');
  }

  function closeMobileReader(fromPopstate = false) {
    if (!state.mobileReader.open) return;
    if (state.mobileReader.sheetOpen) setReaderSheetOpen(false, fromPopstate);
    stopYouTubeByPrefix('reader');
    state.mobileReader.open = false;
    state.mobileReader.mode = null;
    state.mobileReader.threadId = null;
    state.mobileReader.savedItemId = null;
    els.mobileReaderMoreMenu.classList.add('hidden');
    els.mobileReaderRenameRow.classList.add('hidden');
    els.mobileReaderCardHost.innerHTML = '';
    els.mobileReaderOverlay.classList.add('hidden');
    popMobileLayer('reader', fromPopstate);
  }

  function stepMobileReader(delta) {
    if (!state.mobileReader.open) return;
    const payload = getMobileReaderPayload();
    if (!payload || payload.cards.length <= 1) return;
    const next = state.mobileReader.index + delta;
    if (next < 0 || next >= payload.cards.length) return;
    stopYouTubeByPrefix('reader');
    state.mobileReader.index = next;
    renderMobileReader();
    els.mobileReaderCardViewport.scrollTop = 0;
  }

  async function saveReaderSheetComment() {
    const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
    if (!item) return;
    const texto = els.readerSheetInput.value.trim();
    if (!texto) {
      showToast('Escreva um comentário antes de salvar.');
      return els.readerSheetInput.focus();
    }
    item.notas = Array.isArray(item.notas) ? item.notas : [];
    item.notas.push({ id: generateId('note'), texto, criadoEm: new Date().toISOString() });
    els.readerSheetInput.value = '';
    await persistState();
    renderMobileReaderSheet(item);
    renderSavedListView();
    renderRightSidebar();
    showToast('Comentário salvo!');
  }

  async function deleteReaderSheetComment(noteId) {
    const item = state.savedItems.find((i) => i.id === state.mobileReader.savedItemId);
    if (!item) return;
    item.notas = (item.notas || []).filter((n) => n.id !== noteId);
    await persistState();
    renderMobileReaderSheet(item);
    renderSavedListView();
    renderRightSidebar();
    showToast('Comentário removido.');
  }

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

  function toggleMoreMenu(forceOpen = null) {
    const isHidden = els.moreMenuDropdown.classList.contains('hidden');
    const shouldOpen = forceOpen === null ? isHidden : Boolean(forceOpen);
    els.moreMenuDropdown.classList.toggle('hidden', !shouldOpen);
    els.moreMenuBtn.setAttribute('aria-expanded', String(shouldOpen));
    if (shouldOpen) updateStorageEstimate();
  }

  // consulta quanto espaco o site esta ocupando no navegador
  async function updateStorageEstimate() {
    let detail = 'Seus dados ficam privados no dispositivo';
    try {
      if (navigator.storage?.estimate) {
        const { usage } = await navigator.storage.estimate();
        if (typeof usage === 'number' && usage >= 0) {
          const mb = usage / (1024 * 1024);
          detail =
            mb < 0.1
              ? `${Math.max(1, Math.round(usage / 1024))} KB usados neste navegador`
              : `${mb.toFixed(1).replace('.', ',')} MB usados neste navegador`;
        }
      }
    } catch {
      // mantem texto padrao
    }
    els.moreMenuStorageInfo.innerHTML = `<strong>100% salvo neste navegador</strong><span>${escapeHtml(detail)}</span>`;
  }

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

  // exporta tudo em .zip separando imagens reais na pasta imagens/ e criando arquivos .md dos guardados
  function exportBackupZip() {
    const zipApi = window.CardFlowZip;
    if (!zipApi) return showToast('Motor ZIP indisponível.');

    const zipFiles = [];
    const exportedImages = new Map();

    // tira o base64 do json e coloca a imagem real dentro da pasta imagens/
    const extractImages = (images) =>
      (images || []).map((img) => {
        if (!img?.dataUrl) return img;
        const parsed = zipApi.dataUrlToBytes(img.dataUrl);
        if (!parsed) return img;
        const key = `${img.id || generateId('img')}_${parsed.bytes.length}`;
        let zipPath = exportedImages.get(key);
        if (!zipPath) {
          const safeId = zipApi.slugifyFileName(img.id || generateId('img'), 'img');
          zipPath = `imagens/${safeId}.${parsed.ext}`;
          let n = 2;
          while (zipFiles.some((f) => f.name === zipPath)) {
            zipPath = `imagens/${safeId}-${n++}.${parsed.ext}`;
          }
          exportedImages.set(key, zipPath);
          zipFiles.push({ name: zipPath, data: parsed.bytes });
        }
        return { id: img.id || generateId('img'), zipPath, mime: parsed.mime, sizeBytes: parsed.bytes.length };
      });

    const manifestData = {
      app: 'CardFlow',
      schemaVersion: 4,
      exportedAt: new Date().toISOString(),
      sortOrder: state.sortOrder,
      boardOrder: state.boardOrder,
      posts: state.posts.map((p) => ({ ...p, imagens: extractImages(p.imagens) })),
      threads: state.threads,
      savedItems: state.savedItems.map((item) => ({
        ...item,
        cards: (item.cards || []).map((c) => ({ ...c, imagens: extractImages(c.imagens) })),
      })),
    };

    zipFiles.unshift({ name: 'data.json', data: JSON.stringify(manifestData, null, 2) });

    state.savedItems.forEach((item, idx) => {
      const prefix = String(idx + 1).padStart(2, '0');
      const slug = zipApi.slugifyFileName(item.titulo, 'guardado');
      zipFiles.push({ name: `listagem-md/${prefix}-${slug}.md`, data: buildSavedItemMarkdown(item) });
    });

    const blob = zipApi.createZipBlob(zipFiles);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cardflow-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Backup completo exportado em .zip!');
  }

  // le um backup .zip ou .json antigo e abre o modal perguntando se quer mesclar ou substituir
  async function handleImportBackupFile(file) {
    try {
      const zipApi = window.CardFlowZip;
      const buf = await file.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      const isZip = (head[0] === 0x50 && head[1] === 0x4b) || file.name.toLowerCase().endsWith('.zip');

      let parsed = null;
      if (isZip) {
        if (!zipApi) return showToast('Motor ZIP indisponível.');
        const entries = await zipApi.readZipEntries(buf);
        const dataBytes = entries.get('data.json');
        if (!dataBytes) return showToast('Arquivo .zip não contém data.json válido.');
        parsed = JSON.parse(zipApi.decodeUtf8(dataBytes));

        const hydrateImages = (images) =>
          (images || [])
            .map((img) => {
              if (img?.dataUrl) return img;
              if (img?.zipPath && entries.has(img.zipPath)) {
                const rawBytes = entries.get(img.zipPath);
                const mime = img.mime || zipApi.mimeFromFilename(img.zipPath);
                return { id: img.id || generateId('img'), dataUrl: zipApi.bytesToDataUrl(rawBytes, mime), sizeBytes: rawBytes.length };
              }
              return null;
            })
            .filter(Boolean);

        if (Array.isArray(parsed.posts)) {
          parsed.posts = parsed.posts.map((p) => ({ ...p, imagens: hydrateImages(p.imagens) }));
        }
        if (Array.isArray(parsed.savedItems)) {
          parsed.savedItems = parsed.savedItems.map((item) => ({
            ...item,
            cards: (item.cards || []).map((c) => ({ ...c, imagens: hydrateImages(c.imagens) })),
          }));
        }
      } else {
        parsed = JSON.parse(new TextDecoder('utf-8').decode(buf));
      }

      if (!parsed || (!Array.isArray(parsed.posts) && !Array.isArray(parsed.savedItems))) {
        return showToast('Arquivo de backup inválido.');
      }

      const migrated = migrateLoadedState(parsed);
      state.pendingImportData = {
        ...migrated,
        sortOrder: ['asc', 'desc', 'manual'].includes(parsed.sortOrder) ? parsed.sortOrder : 'desc',
        fileName: file.name,
      };
      state.importMode = 'merge';
      openImportModeModal();
    } catch {
      showToast('Não foi possível ler o arquivo de backup.');
    }
  }

  function openImportModeModal() {
    if (!state.pendingImportData) return;
    const { posts, threads, savedItems, fileName } = state.pendingImportData;
    els.importModeSummary.innerHTML = `
      <strong>${escapeHtml(fileName)}</strong><br />
      Encontrados: <strong>${posts.length}</strong> ${posts.length === 1 ? 'card' : 'cards'} ·
      <strong>${threads.length}</strong> ${threads.length === 1 ? 'sequência' : 'sequências'} ·
      <strong>${savedItems.length}</strong> ${savedItems.length === 1 ? 'item guardado' : 'itens guardados'}.
    `;
    updateImportModeUI();
    els.importModeBackdrop.classList.remove('hidden');
    pushMobileLayer('modal:importMode');
  }

  function updateImportModeUI() {
    els.importModeGrid.querySelectorAll('[data-import-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.importMode === state.importMode);
    });
  }

  function closeImportModeModal(fromPopstate = false) {
    state.pendingImportData = null;
    els.importModeBackdrop.classList.add('hidden');
    popMobileLayer('modal:importMode', fromPopstate);
  }

  function resetUiFilters() {
    state.composerSelectedCardIds = [];
    state.composerThreadColorIndex = null;
    state.composerMapCoords = null;
    clearYouTubePreview('composer');
    clearMapPreview('composer');
    state.activeThreadId = null;
    state.activeStepPostId = null;
    state.openCardMenuPostId = null;
    state.boardTypeFilter = 'todos';
    state.expandedPosts.clear();
    state.playingYouTube.clear();
    state.loadedMaps.clear();
    state.searchQuery = '';
    state.timelineDateFrom = '';
    state.timelineDateTo = '';
    els.searchInput.value = '';
    setTimelineCalendarOpen(false);
    renderTimelineCalendar();
  }

  async function confirmPendingImport() {
    const incoming = state.pendingImportData;
    if (!incoming) return;

    if (state.importMode === 'replace') {
      state.posts = incoming.posts;
      state.threads = incoming.threads;
      state.savedItems = incoming.savedItems;
      state.boardOrder = incoming.boardOrder || [];
      state.sortOrder = incoming.sortOrder || 'desc';
    } else {
      // adiciona apenas os itens que ainda nao existem pelo id
      const postIds = new Set(state.posts.map((p) => p.id));
      incoming.posts.forEach((p) => {
        if (!postIds.has(p.id)) {
          state.posts.push(p);
          postIds.add(p.id);
          if (state.sortOrder === 'manual') state.boardOrder.push(p.id);
        }
      });

      const threadIds = new Set(state.threads.map((t) => t.id));
      const usedInThread = new Set(state.threads.flatMap((t) => t.cardIds));
      incoming.threads.forEach((th) => {
        if (threadIds.has(th.id)) return;
        const available = th.cardIds.filter((id) => postIds.has(id) && !usedInThread.has(id));
        if (available.length >= 2) {
          available.forEach((id) => usedInThread.add(id));
          const colorIdx = getNextThreadColorIndex();
          state.threads.push(normalizeThread({ ...th, cardIds: available, colorIndex: colorIdx }, colorIdx));
        }
      });

      const savedIds = new Set(state.savedItems.map((s) => s.id));
      incoming.savedItems.forEach((item) => {
        if (!savedIds.has(item.id)) {
          state.savedItems.push(item);
          savedIds.add(item.id);
        }
      });
    }

    const modeLabel = state.importMode === 'replace' ? 'substituído' : 'mesclado';
    resetUiFilters();
    closeImportModeModal();
    await persistState();
    renderAll();
    showToast(`Backup ${modeLabel} com sucesso!`);
  }

  // tutorial passo a passo que esmaece o fundo e destaca cada parte da tela
  const TOUR_STEPS = [
    {
      view: 'board',
      title: 'Crie cards ou monte ligações aqui',
      text: 'No PC você cria cards à esquerda e arrasta cards para ligar na box à direita. No celular, clique ou arraste o ícone do CardFlow para a esquerda (Criar card) ou direita (Criar ligações).',
      getTarget: () => {
        if (isMobileViewport() && state.dockMode !== 'hub') setDockMode('hub');
        else if (!isMobileViewport() && state.desktopDockCollapsed) setDesktopDockCollapsed(false);
        return els.composerCard;
      },
    },
    {
      view: 'board',
      title: 'Conecte e navegue em sequência',
      text: 'Clique em qualquer card conectado para destacar a sequência e avançar passo a passo. No ícone ⋮ do card você copia, edita ou apaga.',
      getTarget: () =>
        els.kanbanColumns.querySelector('.post-card.in-thread') ||
        els.kanbanColumns.querySelector('.post-card') ||
        els.kanbanViewport,
    },
    {
      view: 'board',
      title: 'Organize como preferir',
      text: 'Clique em "Ordem fixa" para destravar e mover os cards de lugar — suas sequências continuam intactas. Use o painel lateral para ver tudo agrupado.',
      getTarget: () => els.orderLockBtn,
    },
    {
      view: 'board',
      title: 'Aba Guardados (cópia independente)',
      text: 'Use o marcador em qualquer card para guardar com título em "Guardados" — ele continua salvo mesmo se você apagar do Quadro. Vamos entrar nela agora!',
      getTarget: () => els.savedViewTab,
    },
    {
      view: 'timeline',
      title: 'Data em que foi salvo',
      text: 'Cada item guardado registra o dia e a hora exatos em que foi arquivado, agrupado cronologicamente. Você também pode filtrar por período no topo.',
      getTarget: () =>
        els.timelineList.querySelector('.timeline-date-col') ||
        els.timelineList.querySelector('.timeline-day-group-header') ||
        document.querySelector('.timeline-date-filters') ||
        els.timelineList,
    },
    {
      view: 'timeline',
      title: 'Card guardado com histórico fiel',
      text: 'Clique no card guardado para rever os conteúdos preservados, fixar no topo, renomear o título ou adicionar anotações datadas sobre o assunto.',
      getTarget: () =>
        els.timelineList.querySelector('.timeline-item') ||
        els.timelineList,
    },
    {
      view: 'timeline',
      openMoreMenu: true,
      title: 'Menu ⋮ · Backup, Tutorial e LGPD',
      text: 'Neste menu de três pontos você exporta ou importa tudo em .zip, pode rever este tutorial quando quiser ("Ver tutorial") e consultar "Privacidade & LGPD" — tudo fica salvo apenas no seu navegador.',
      getTarget: () => els.moreMenuDropdown || els.moreMenuBtn,
    },
  ];

  function startTour() {
    if (state.activeView !== 'board') setActiveView('board');
    toggleMoreMenu(false);
    state.tourActive = true;
    state.tourStep = 0;
    els.tourLayer.classList.remove('hidden');
    renderTourStep();
  }

  function endTour() {
    state.tourActive = false;
    toggleMoreMenu(false);
    els.tourLayer.classList.add('hidden');
    localStorage.setItem(TOUR_KEY, '1');
    if (state.activeView !== 'board') setActiveView('board');
  }

  function renderTourStep() {
    if (!state.tourActive) return;
    const total = TOUR_STEPS.length;
    state.tourStep = Math.max(0, Math.min(total - 1, state.tourStep));
    const step = TOUR_STEPS[state.tourStep];

    // troca automaticamente entre Quadro e Guardados conforme o passo atual
    if (step.view && state.activeView !== step.view) {
      setActiveView(step.view);
    }

    // abre o menu de tres pontos somente no passo final e fecha nos demais
    toggleMoreMenu(Boolean(step.openMoreMenu));

    const targetEl = step.getTarget();
    if (!targetEl) return endTour();

    if (!step.openMoreMenu) {
      targetEl.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }

    els.tourStepPill.textContent = `${state.tourStep + 1} de ${total}`;
    els.tourTitle.textContent = step.title;
    els.tourText.textContent = step.text;
    els.tourPrevBtn.classList.toggle('hidden', state.tourStep === 0);
    els.tourNextBtn.textContent = state.tourStep === total - 1 ? 'Começar!' : 'Próximo →';
    els.tourDots.innerHTML = TOUR_STEPS.map(
      (_, i) => `<span class="tour-dot ${i === state.tourStep ? 'active' : ''}"></span>`
    ).join('');

    requestAnimationFrame(() => requestAnimationFrame(() => positionTourElements(targetEl)));
  }

  // calcula onde posicionar o recorte iluminado (spotlight) e o balao de texto do tutorial
  function positionTourElements(targetEl) {
    if (!state.tourActive || !targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const pad = 6;
    const spotTop = Math.max(4, rect.top - pad);
    const spotLeft = Math.max(4, rect.left - pad);
    const spotWidth = Math.min(window.innerWidth - 8, rect.width + pad * 2);
    const spotHeight = Math.min(window.innerHeight - 8, rect.height + pad * 2);

    els.tourSpotlight.style.top = `${spotTop}px`;
    els.tourSpotlight.style.left = `${spotLeft}px`;
    els.tourSpotlight.style.width = `${spotWidth}px`;
    els.tourSpotlight.style.height = `${spotHeight}px`;

    const ttRect = els.tourTooltip.getBoundingClientRect();
    const ttW = ttRect.width || 340;
    const ttH = ttRect.height || 180;
    const gap = 14;

    let top = spotTop - ttH - gap;
    if (top < 12) top = spotTop + spotHeight + gap;
    if (top + ttH > window.innerHeight - 12) top = Math.max(12, window.innerHeight - ttH - 12);

    const left = Math.max(12, Math.min(window.innerWidth - ttW - 12, spotLeft + spotWidth / 2 - ttW / 2));
    els.tourTooltip.style.top = `${top}px`;
    els.tourTooltip.style.left = `${left}px`;
  }

  function setActiveView(view) {
    state.activeView = view;
    const isBoard = view === 'board';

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

  // renderizacao do quadro principal e navegacao entre cards da sequencia
  function renderBoardFilters() {
    els.boardCountTodos.textContent = state.posts.length;
    els.boardCountTexto.textContent = state.posts.filter((p) => p.tipo === 'nota').length;
    els.boardCountMusica.textContent = state.posts.filter((p) => p.tipo === 'letra').length;
    els.boardCountImagem.textContent = state.posts.filter((p) => p.tipo === 'imagem').length;
    els.boardCountMapa.textContent = state.posts.filter((p) => p.tipo === 'mapa').length;
    els.boardCountFios.textContent = state.posts.filter((p) => {
      const th = getThreadForPost(p.id);
      return th && th.cardIds.length >= 2;
    }).length;

    els.boardTypeFilters.querySelectorAll('.board-filter-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.boardFilter === state.boardTypeFilter);
    });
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
      els.kanbanColumns.innerHTML = `
        <div class="board-empty-state">
          Nenhum card no Quadro para os filtros atuais. Crie um novo card na barra abaixo ou confira seus itens na aba Guardados.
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
                <button type="button" class="card-more-item" data-action="copy" role="menuitem">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                  <span>Copiar</span>
                </button>
                <button type="button" class="card-more-item" data-action="edit" role="menuitem">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                  <span>Editar</span>
                </button>
                <div class="card-more-divider"></div>
                <button type="button" class="card-more-item danger" data-action="delete" role="menuitem">${ICONS.trash}<span>Apagar</span></button>
              </div>
            </div>
          </div>
        </div>

        ${headerBlockHtml}
        ${isMapType ? renderMapBlockHtml(post.endereco, `board:${post.id}`, false, post.coordenadas) : ''}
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

  // calendario responsivo para filtrar datas na tela de Guardados
  function toDateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatShortDateKey(key, includeYear = false) {
    if (!key) return '';
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(
      'pt-BR',
      includeYear ? { day: '2-digit', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short' }
    );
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

    const q = normalizeSearchText(state.searchQuery.trim());
    const fromTime = state.timelineDateFrom ? new Date(`${state.timelineDateFrom}T00:00:00`).getTime() : null;
    const toTime = state.timelineDateTo ? new Date(`${state.timelineDateTo}T23:59:59.999`).getTime() : null;

    const filtered = state.savedItems
      .filter((item) => {
        const t = new Date(item.salvoEm).getTime();
        if (fromTime !== null && t < fromTime) return false;
        if (toTime !== null && t > toTime) return false;
        if (q) {
          const cardsText = item.cards.map((c) => `${c.titulo} ${c.artista} ${c.endereco} ${c.conteudo} ${c.descricao}`).join(' ');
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
      els.timelineList.innerHTML = `<div class="timeline-empty">${
        state.savedItems.length === 0
          ? 'Nenhum item guardado ainda. No Quadro, clique no ícone de marcador em qualquer card (ou em "Guardar sequência") para arquivar aqui.'
          : 'Nenhum item encontrado para os filtros selecionados.'
      }</div>`;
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
      title: 'Excluir dos Guardados?',
      message: `Tem certeza que deseja excluir permanentemente "${item.titulo}"? As anotações deste item também serão removidas.`,
      confirmLabel: 'Sim, excluir',
      onConfirm: async () => {
        state.savedItems = state.savedItems.filter((i) => i.id !== savedItemId);
        if (state.activeSavedItemId === savedItemId) closeSavedDetailModal();
        if (state.mobileReader.open && state.mobileReader.savedItemId === savedItemId) closeMobileReader();
        await persistState();
        renderAll();
        showToast('Item excluído dos Guardados.');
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

  // barra inferior de ligacoes: exibe os cards soltos na ordem exata (1 -> 2 -> 3) com X para remover
  function renderComposerThreadChips() {
    state.composerSelectedCardIds = state.composerSelectedCardIds.filter((id) =>
      state.posts.some((p) => p.id === id)
    );

    const colorHex = getComposerLinkColorHex();
    const selectedPosts = state.composerSelectedCardIds
      .map((id) => state.posts.find((p) => p.id === id))
      .filter(Boolean);

    if (!selectedPosts.length) {
      els.composerSelectedChips.innerHTML = `<span class="composer-thread-empty">Arraste cards do Quadro para esta box na ordem em que deseja ligar o fio — ou clique em <strong>Escolher na lista</strong>.</span>`;
      els.openComposerPickerLabel.textContent = 'Escolher na lista';
      els.composerLinksHint.textContent = 'Arraste cards do Quadro para cá (funciona mesmo com Ordem fixa)';
    } else {
      els.composerSelectedChips.innerHTML = selectedPosts
        .map(
          (p, idx) => `
          ${idx > 0 ? '<span class="link-chip-arrow" aria-hidden="true">→</span>' : ''}
          <span class="composer-thread-chip is-ordered-chip" style="--chip-color:${colorHex};" draggable="true" data-link-chip-id="${p.id}" title="Arraste para reordenar · ${escapeHtml(getPostSummary(p))}">
            <span class="link-chip-order">${idx + 1}</span>
            <span class="composer-thread-chip-text">${escapeHtml(getPostSummary(p))}</span>
            <button type="button" class="composer-thread-chip-remove" data-remove-composer-link="${p.id}" title="Tirar da box" aria-label="Tirar da box">&times;</button>
          </span>`
        )
        .join('');
      els.openComposerPickerLabel.textContent = `Escolher na lista (${selectedPosts.length})`;
      els.composerLinksHint.textContent =
        selectedPosts.length === 1
          ? 'Arraste mais 1 card para ligar o fio (ou clique em + Novo card aqui)'
          : `Ordem do fio: 1 → ${selectedPosts.length} (arraste os itens dentro da box para reordenar)`;
    }

    els.applyLinkNowBtn.disabled = selectedPosts.length < 2;
    els.clearLinkBoxBtn.classList.toggle('hidden', selectedPosts.length === 0);
    els.createCardWithLinkBtn.classList.toggle('hidden', selectedPosts.length === 0);
    renderDockLinkColorSwatches();
    updateDockSummary();
  }

  // devolve os elementos de YouTube e Mapa para o compositor ou para o modal de edicao
  function getMediaContextRefs(ctx) {
    if (ctx === 'edit') {
      return {
        ytInput: els.editYoutubeInput,
        ytStatus: els.editYoutubeStatus,
        ytClearBtn: els.clearEditYoutubeBtn,
        ytPreview: els.editYoutubePreview,
        titleInput: els.editTitleInput,
        artistInput: els.editBandInput,
        mapInput: els.editAddressInput,
        mapSuggestions: els.editMapSuggestions,
        mapPreview: els.editMapPreview,
        getCoords: () => state.editMapCoords,
        setCoords: (c) => {
          state.editMapCoords = sanitizeCoords(c);
        },
      };
    }
    return {
      ytInput: els.musicYoutubeInput,
      ytStatus: els.composerYoutubeStatus,
      ytClearBtn: els.clearComposerYoutubeBtn,
      ytPreview: els.composerYoutubePreview,
      titleInput: els.postTitleInput,
      artistInput: els.musicArtistInput,
      mapInput: els.mapAddressInput,
      mapSuggestions: els.composerMapSuggestions,
      mapPreview: els.composerMapPreview,
      getCoords: () => state.composerMapCoords,
      setCoords: (c) => {
        state.composerMapCoords = sanitizeCoords(c);
      },
    };
  }

  // limpa a previa do youtube e desmonta qualquer player ativo para nao vazar audio
  function clearYouTubePreview(ctx) {
    const refs = getMediaContextRefs(ctx);
    state.ytPreviewPlaying[ctx] = false;
    refs.ytPreview.classList.add('hidden');
    refs.ytPreview.innerHTML = '';
    refs.ytStatus.classList.add('hidden');
    refs.ytStatus.textContent = '';
    refs.ytStatus.classList.remove('is-valid', 'is-invalid');
    refs.ytClearBtn.classList.toggle('hidden', !refs.ytInput.value.trim());
  }

  // busca titulo e canal do video via noembed (falha em silencio se estiver offline)
  async function fetchYouTubeMeta(videoId) {
    if (state.ytMetaCache.has(videoId)) return state.ytMetaCache.get(videoId);
    try {
      const url = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.title) return null;
      const meta = { title: String(data.title).trim(), author: String(data.author_name || '').trim() };
      state.ytMetaCache.set(videoId, meta);
      return meta;
    } catch {
      return null;
    }
  }

  // mostra a previa do video assim que o usuario cola um link do youtube
  function renderYouTubePreview(ctx) {
    const refs = getMediaContextRefs(ctx);
    const raw = refs.ytInput.value.trim();
    refs.ytClearBtn.classList.toggle('hidden', !raw);

    if (!raw) {
      clearYouTubePreview(ctx);
      return;
    }

    const videoId = extractYouTubeId(raw);
    if (!videoId) {
      state.ytPreviewPlaying[ctx] = false;
      refs.ytPreview.classList.add('hidden');
      refs.ytPreview.innerHTML = '';
      refs.ytStatus.textContent = 'Link inválido';
      refs.ytStatus.classList.remove('hidden', 'is-valid');
      refs.ytStatus.classList.add('is-invalid');
      return;
    }

    refs.ytStatus.textContent = 'Vídeo encontrado';
    refs.ytStatus.classList.remove('hidden', 'is-invalid');
    refs.ytStatus.classList.add('is-valid');

    const meta = state.ytMetaCache.get(videoId);
    const titleText = meta?.title || 'Vídeo do YouTube pronto para salvar';
    const metaText = meta?.author ? `Canal: ${meta.author}` : `youtube.com/watch?v=${videoId}`;
    const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const isPlaying = Boolean(state.ytPreviewPlaying[ctx]);
    const canFillTitle = Boolean(meta?.title && !refs.titleInput.value.trim());

    refs.ytPreview.classList.remove('hidden');
    refs.ytPreview.innerHTML = `
      <div class="yt-preview-card" data-yt-preview-ctx="${ctx}" data-yt-preview-id="${videoId}">
        ${
          isPlaying
            ? `<div class="yt-preview-player">
                 <iframe
                   src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
                   title="Prévia do YouTube"
                   referrerpolicy="strict-origin-when-cross-origin"
                   allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                   allowfullscreen
                 ></iframe>
               </div>
               <div class="yt-preview-actions">
                 <button type="button" class="yt-preview-btn" data-yt-preview-action="stop">Fechar player</button>
                 ${canFillTitle ? '<button type="button" class="yt-preview-btn" data-yt-preview-action="fill-title">Usar título do vídeo</button>' : ''}
                 <a class="yt-ext-link" href="https://www.youtube.com/watch?v=${videoId}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ↗</a>
               </div>`
            : `<div class="yt-preview-row">
                 <button type="button" class="yt-preview-thumb-btn" data-yt-preview-action="play" title="Reproduzir prévia antes de publicar">
                   <img src="${thumbUrl}" alt="Miniatura do vídeo do YouTube" loading="lazy" />
                   <span class="yt-preview-play-badge" aria-hidden="true">
                     <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                   </span>
                 </button>
                 <div class="yt-preview-info">
                   <div class="yt-preview-title">${escapeHtml(titleText)}</div>
                   <div class="yt-preview-meta">${escapeHtml(metaText)}</div>
                   <div class="yt-preview-actions">
                     <button type="button" class="yt-preview-btn is-play" data-yt-preview-action="play">
                       <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                       <span>Testar vídeo</span>
                     </button>
                     ${canFillTitle ? '<button type="button" class="yt-preview-btn" data-yt-preview-action="fill-title">Usar título</button>' : ''}
                   </div>
                 </div>
               </div>`
        }
      </div>
    `;

    // busca o titulo oficial em segundo plano e atualiza o bloco se o usuario ainda estiver no mesmo link
    if (!meta) {
      fetchYouTubeMeta(videoId).then((loaded) => {
        if (!loaded) return;
        if (extractYouTubeId(refs.ytInput.value.trim()) === videoId) {
          renderYouTubePreview(ctx);
        }
      });
    }
  }

  // limpa a previa de mapa e a lista de sugestoes de endereco
  function clearMapPreview(ctx) {
    const refs = getMediaContextRefs(ctx);
    clearTimeout(state.mapPreviewTimer[ctx]);
    state.mapPreviewTimer[ctx] = null;
    refs.mapSuggestions.classList.add('hidden');
    refs.mapSuggestions.innerHTML = '';
    refs.mapPreview.classList.add('hidden');
    refs.mapPreview.innerHTML = '';
  }

  // exibe um mini-mapa ao vivo no compositor ou na edicao para confirmar o lugar antes de salvar
  function renderMapPreview(ctx) {
    const refs = getMediaContextRefs(ctx);
    const addr = refs.mapInput.value.trim();
    const coords = refs.getCoords();

    if (!addr && !coords) {
      refs.mapPreview.classList.add('hidden');
      refs.mapPreview.innerHTML = '';
      return;
    }

    const queryValue = coords ? `${coords.lat},${coords.lng}` : addr;
    const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(queryValue)}&z=15&output=embed`;
    const labelText = addr || `${coords.lat}, ${coords.lng}`;
    const pinBadge = coords ? '<span class="map-preview-badge">● Ponto exato</span>' : '';

    refs.mapPreview.classList.remove('hidden');
    refs.mapPreview.innerHTML = `
      <div class="map-preview-card">
        <div class="map-preview-frame">
          <iframe src="${embedUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Prévia do local no mapa"></iframe>
        </div>
        <div class="map-preview-bar">
          <span class="map-preview-label" title="${escapeHtml(labelText)}">${pinBadge}${escapeHtml(labelText)}</span>
          <button type="button" class="composer-inline-btn" data-open-map-picker="${ctx}">Ajustar no mapa</button>
        </div>
      </div>
    `;
  }

  // aguarda o usuario parar de digitar antes de atualizar o iframe do mini-mapa
  function scheduleMapPreview(ctx) {
    clearTimeout(state.mapPreviewTimer[ctx]);
    const refs = getMediaContextRefs(ctx);
    if (!refs.mapInput.value.trim() && !refs.getCoords()) {
      refs.mapPreview.classList.add('hidden');
      refs.mapPreview.innerHTML = '';
      return;
    }
    state.mapPreviewTimer[ctx] = setTimeout(() => renderMapPreview(ctx), 550);
  }

  // monta um endereco curto e legivel a partir da resposta do OpenStreetMap (Nominatim)
  function formatNominatimLabel(item) {
    const a = item?.address;
    if (a) {
      const road = [a.road || a.pedestrian || a.footway || a.amenity || a.leisure || a.building, a.house_number]
        .filter(Boolean)
        .join(', ');
      const area = a.suburb || a.neighbourhood || a.quarter || '';
      const city = a.city || a.town || a.village || a.municipality || '';
      const stateCode = a.state || '';
      const parts = [road, area, city, stateCode].filter(Boolean);
      if (parts.length) return parts.join(' - ').slice(0, 210);
    }
    return String(item?.display_name || '').slice(0, 210);
  }

  // monta um endereco legivel a partir de uma resposta do Photon (OpenStreetMap)
  function formatPhotonLabel(props) {
    if (!props) return '';
    const street = [props.street || props.name, props.housenumber].filter(Boolean).join(', ');
    const area = props.district || props.locality || '';
    const city = props.city || props.county || '';
    const stateName = props.state || '';
    const country = props.country || '';
    const parts = [street, area, city, stateName].filter(Boolean);
    if (!parts.length && country) parts.push(country);
    return parts.join(' - ').slice(0, 210);
  }

  // pesquisa enderecos via Photon (funciona tanto em file:// quanto na Vercel sem violar politica do Nominatim)
  async function searchAddressPlaces(query) {
    const q = String(query || '').trim();
    if (!q) return [];

    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        return features
          .filter((f) => Array.isArray(f?.geometry?.coordinates))
          .map((f) => ({
            label: formatPhotonLabel(f.properties) || f.properties?.name || 'Local encontrado',
            lng: Number(f.geometry.coordinates[0]),
            lat: Number(f.geometry.coordinates[1]),
          }));
      }
    } catch {
      // tenta fallback abaixo se estiver em http/https
    }

    if (window.location.protocol.startsWith('http')) {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
      const res = await fetch(fallbackUrl, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Falha na busca de endereço');
      const list = await res.json();
      return (Array.isArray(list) ? list : []).map((item) => ({
        label: formatNominatimLabel(item) || item.display_name || 'Local encontrado',
        lat: Number(item.lat),
        lng: Number(item.lon),
      }));
    }

    throw new Error('Busca indisponível no momento');
  }

  // converte um clique (lat, lng) no mapa em nome de rua/cidade via Photon
  async function reverseGeocodePoint(lat, lng) {
    try {
      const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        const first = data?.features?.[0];
        if (first?.properties) {
          const label = formatPhotonLabel(first.properties);
          if (label) return label;
        }
      }
    } catch {
      // ignora e tenta fallback abaixo se estiver em http/https
    }

    if (window.location.protocol.startsWith('http')) {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=pt-BR&lat=${lat}&lon=${lng}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const data = await res.json();
          return formatNominatimLabel(data);
        }
      } catch {
        return '';
      }
    }
    return '';
  }

  // preenche a lista de sugestoes clicaveis abaixo do campo de busca de mapa
  function renderAddressSuggestions(listEl, results, onPick) {
    if (!results.length) {
      listEl.innerHTML = '<div class="map-suggestion-empty">Nenhum local encontrado. Tente outro termo ou escolha direto no mapa.</div>';
      listEl.classList.remove('hidden');
      return;
    }

    listEl.innerHTML = results
      .map(
        (item, idx) => `<button type="button" class="map-suggestion-item" data-map-sug-idx="${idx}">
          <span>📍</span>
          <span>${escapeHtml(item.label)}</span>
        </button>`
      )
      .join('');
    listEl.classList.remove('hidden');

    listEl.onclick = (e) => {
      const btn = e.target.closest('[data-map-sug-idx]');
      if (!btn) return;
      const picked = results[Number(btn.dataset.mapSugIdx)];
      if (!picked) return;
      listEl.classList.add('hidden');
      listEl.innerHTML = '';
      onPick(picked);
    };
  }

  // busca enderecos direto no campo do compositor ou do modal de edicao (somente ao clicar em Buscar ou Enter)
  async function runInlineMapSearch(ctx) {
    const refs = getMediaContextRefs(ctx);
    const query = refs.mapInput.value.trim();
    if (!query) {
      showToast('Digite um endereço ou nome de lugar para buscar.');
      return refs.mapInput.focus();
    }
    refs.mapSuggestions.innerHTML = '<div class="map-suggestion-empty">Buscando locais...</div>';
    refs.mapSuggestions.classList.remove('hidden');
    try {
      const results = await searchAddressPlaces(query);
      renderAddressSuggestions(refs.mapSuggestions, results, ({ label, lat, lng }) => {
        refs.mapInput.value = label;
        refs.setCoords({ lat, lng });
        renderMapPreview(ctx);
      });
    } catch {
      refs.mapSuggestions.innerHTML = '<div class="map-suggestion-empty">Sem resposta da busca agora. Você ainda pode usar o endereço digitado.</div>';
    }
  }

  // devolve o estilo vetorial do OpenFreeMap (100% gratuito, sem rastreamento e sem bloqueio por referer)
  function getOpenFreeMapStyleUrl() {
    const isLight = els.html.getAttribute('data-theme') === 'light';
    return isLight
      ? 'https://tiles.openfreemap.org/styles/liberty'
      : 'https://tiles.openfreemap.org/styles/dark';
  }

  function syncMapPickerTheme() {
    if (!state.mapLibreMap) return;
    const theme = els.html.getAttribute('data-theme') || 'dark';
    if (state.mapLibreStyleTheme === theme) return;
    state.mapLibreStyleTheme = theme;
    state.mapLibreMap.setStyle(getOpenFreeMapStyleUrl());
  }

  // carrega o MapLibre GL JS sob demanda na primeira abertura do mapa para manter o site leve
  function loadMapLibreOnDemand() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    if (state.mapLibreLoaderPromise) return state.mapLibreLoaderPromise;

    const loadPair = (cssHref, jsSrc) =>
      new Promise((resolve, reject) => {
        if (!document.querySelector(`link[href="${cssHref}"]`)) {
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = cssHref;
          document.head.appendChild(link);
        }
        const script = document.createElement('script');
        script.src = jsSrc;
        script.async = true;
        script.onload = () => (window.maplibregl ? resolve(window.maplibregl) : reject(new Error('MapLibre não carregou')));
        script.onerror = () => reject(new Error('Erro ao baixar MapLibre'));
        document.head.appendChild(script);
      });

    state.mapLibreLoaderPromise = loadPair(
      'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',
      'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js'
    ).catch(() =>
      loadPair(
        'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
        'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'
      )
    ).catch((err) => {
      state.mapLibreLoaderPromise = null;
      throw err;
    });

    return state.mapLibreLoaderPromise;
  }

  // marca um ponto no mapa interativo, permite arrastar o pino e busca o endereco da rua
  async function setMapPickerPoint(lat, lng, shouldReverse = true, presetLabel = '') {
    const coords = sanitizeCoords({ lat, lng });
    if (!coords) return;

    state.mapPickerDraft.lat = coords.lat;
    state.mapPickerDraft.lng = coords.lng;
    els.mapPickerCoordsText.textContent = `Coordenadas: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (arraste o pino se quiser ajustar)`;

    if (state.mapLibreMap && window.maplibregl) {
      if (!state.mapLibreMarker) {
        state.mapLibreMarker = new window.maplibregl.Marker({ draggable: true, color: '#38bdf8' })
          .setLngLat([coords.lng, coords.lat])
          .addTo(state.mapLibreMap);
        state.mapLibreMarker.on('dragend', () => {
          const pos = state.mapLibreMarker.getLngLat();
          setMapPickerPoint(pos.lat, pos.lng, true);
        });
      } else {
        state.mapLibreMarker.setLngLat([coords.lng, coords.lat]);
      }
    }

    if (presetLabel) {
      state.mapPickerDraft.address = presetLabel;
      els.mapPickerAddressInput.value = presetLabel;
      return;
    }

    if (shouldReverse) {
      els.mapPickerAddressInput.value = 'Buscando endereço deste ponto...';
      try {
        const label = await reverseGeocodePoint(coords.lat, coords.lng);
        const finalLabel = label || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        state.mapPickerDraft.address = finalLabel;
        els.mapPickerAddressInput.value = finalLabel;
      } catch {
        const fallback = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        state.mapPickerDraft.address = fallback;
        els.mapPickerAddressInput.value = fallback;
      }
    }
  }

  // abre o modal amplo com mapa vetorial OpenFreeMap clicavel para escolher o ponto exato
  async function openMapPickerModal(target) {
    state.mapPickerTarget = target;
    const refs = getMediaContextRefs(target);
    const currentAddr = refs.mapInput.value.trim();
    const currentCoords = refs.getCoords();

    state.mapPickerDraft = {
      lat: currentCoords?.lat ?? null,
      lng: currentCoords?.lng ?? null,
      address: currentAddr,
    };

    els.mapPickerSearchInput.value = currentAddr;
    els.mapPickerAddressInput.value = currentAddr;
    els.mapPickerResults.classList.add('hidden');
    els.mapPickerResults.innerHTML = '';
    els.mapPickerCoordsText.textContent = currentCoords
      ? `Coordenadas: ${currentCoords.lat.toFixed(5)}, ${currentCoords.lng.toFixed(5)}`
      : 'Clique em qualquer ponto do mapa ou pesquise um endereço acima';

    els.mapPickerStatus.textContent = 'Carregando mapa interativo...';
    els.mapPickerStatus.classList.remove('hidden');
    els.mapPickerBackdrop.classList.remove('hidden');
    pushMobileLayer('modal:mapPicker');

    try {
      const maplibregl = await loadMapLibreOnDemand();
      els.mapPickerStatus.classList.add('hidden');

      if (!state.mapLibreMap) {
        const currentTheme = els.html.getAttribute('data-theme') || 'dark';
        state.mapLibreStyleTheme = currentTheme;
        state.mapLibreMap = new maplibregl.Map({
          container: els.mapPickerCanvas,
          style: getOpenFreeMapStyleUrl(),
          center: [-51.925, -14.235],
          zoom: 3.6,
          attributionControl: true,
        });
        state.mapLibreMap.addControl(new maplibregl.NavigationControl(), 'top-right');
        state.mapLibreMap.on('click', (ev) => {
          setMapPickerPoint(ev.lngLat.lat, ev.lngLat.lng, true);
        });
      } else {
        syncMapPickerTheme();
      }

      // garante que o mapa recalcule o tamanho depois que o modal ficou visivel
      setTimeout(() => state.mapLibreMap?.resize(), 120);

      if (currentCoords) {
        state.mapLibreMap.jumpTo({ center: [currentCoords.lng, currentCoords.lat], zoom: 15.5 });
        setMapPickerPoint(currentCoords.lat, currentCoords.lng, false, currentAddr);
      } else {
        if (state.mapLibreMarker) {
          state.mapLibreMarker.remove();
          state.mapLibreMarker = null;
        }
        if (currentAddr) {
          try {
            const found = await searchAddressPlaces(currentAddr);
            if (found.length) {
              const first = found[0];
              state.mapLibreMap.jumpTo({ center: [first.lng, first.lat], zoom: 15 });
              setMapPickerPoint(first.lat, first.lng, false, currentAddr);
            }
          } catch {
            // mantem visao padrao se a busca inicial falhar
          }
        }
      }
    } catch {
      els.mapPickerStatus.innerHTML =
        '<strong>Mapa interativo indisponível no momento</strong><span>Verifique sua conexão com a internet. Você ainda pode digitar o endereço normalmente abaixo.</span>';
      els.mapPickerStatus.classList.remove('hidden');
    }
  }

  function closeMapPickerModal(fromPopstate = false) {
    state.mapPickerTarget = null;
    els.mapPickerResults.classList.add('hidden');
    els.mapPickerBackdrop.classList.add('hidden');
    popMobileLayer('modal:mapPicker', fromPopstate);
  }

  function confirmMapPicker() {
    if (!state.mapPickerTarget) return;
    const finalAddress = els.mapPickerAddressInput.value.trim();
    const coords = sanitizeCoords({ lat: state.mapPickerDraft.lat, lng: state.mapPickerDraft.lng });
    if (!finalAddress && !coords) {
      showToast('Clique no mapa ou digite um endereço antes de confirmar.');
      return els.mapPickerSearchInput.focus();
    }

    const target = state.mapPickerTarget;
    const refs = getMediaContextRefs(target);
    refs.mapInput.value = finalAddress || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
    refs.setCoords(coords);
    refs.mapSuggestions.classList.add('hidden');
    closeMapPickerModal();
    renderMapPreview(target);
  }

  async function searchInsideMapPicker() {
    const q = els.mapPickerSearchInput.value.trim();
    if (!q) {
      showToast('Digite um endereço ou lugar para pesquisar.');
      return els.mapPickerSearchInput.focus();
    }
    els.mapPickerResults.innerHTML = '<div class="map-suggestion-empty">Buscando locais...</div>';
    els.mapPickerResults.classList.remove('hidden');
    try {
      const results = await searchAddressPlaces(q);
      renderAddressSuggestions(els.mapPickerResults, results, ({ label, lat, lng }) => {
        if (state.mapLibreMap) state.mapLibreMap.flyTo({ center: [lng, lat], zoom: 15.5, essential: true });
        setMapPickerPoint(lat, lng, false, label);
      });
    } catch {
      els.mapPickerResults.innerHTML = '<div class="map-suggestion-empty">Não foi possível pesquisar agora. Clique direto no mapa para marcar o local.</div>';
    }
  }

  function locateUserInMapPicker() {
    if (!navigator.geolocation) {
      return showToast('Seu navegador não suporta geolocalização.');
    }
    showToast('Buscando sua localização (uso apenas local)...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (state.mapLibreMap) state.mapLibreMap.flyTo({ center: [longitude, latitude], zoom: 15.5, essential: true });
        setMapPickerPoint(latitude, longitude, true);
      },
      () => showToast('Não foi possível obter sua localização (verifique a permissão do navegador).'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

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
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    if (state.composerType !== 'imagem') setComposerType('imagem');

    for (const file of files) {
      if (state.pendingImages.length >= 4) {
        showToast('Limite de 4 imagens por card atingido.');
        break;
      }
      try {
        state.pendingImages.push(await compressImageFile(file));
      } catch {
        showToast('Erro ao processar imagem.');
      }
    }
    renderImagePreviews();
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

  async function publishPost() {
    const tipo = state.composerType;
    const titulo = els.postTitleInput.value.trim();
    const artista = els.musicArtistInput.value.trim();
    const youtubeUrl = els.musicYoutubeInput.value.trim();
    const endereco = els.mapAddressInput.value.trim();
    const rawBody = els.postContentInput.value.trim();
    const imagens = [...state.pendingImages];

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
    if (tipo === 'letra' && !rawBody && !titulo && !youtubeUrl) {
      showToast('Informe a letra, o título ou um link do YouTube.');
      return els.postContentInput.focus();
    }
    if (tipo === 'imagem' && !imagens.length) {
      return showToast('Cole uma imagem (Ctrl+V) ou clique em "Anexar" para adicionar.');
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
    state.composerSelectedCardIds = [];
    state.composerThreadColorIndex = null;

    clearYouTubePreview('composer');
    clearMapPreview('composer');
    renderImagePreviews();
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

  const isCardPinnedInPicker = (postId) =>
    state.pickerContext?.mode === 'startFromCard' && postId === state.pickerContext.seedPostId;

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
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    for (const file of files) {
      if (state.editImagesDraft.length >= 4) {
        showToast('Limite de 4 imagens por card atingido.');
        break;
      }
      try {
        state.editImagesDraft.push(await compressImageFile(file));
      } catch {
        showToast('Erro ao processar imagem.');
      }
    }
    renderEditImagesGrid();
  }

  async function replaceImageInEditDraft(targetId, file) {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const compressed = await compressImageFile(file);
      const idx = state.editImagesDraft.findIndex((img) => img.id === targetId);
      if (idx !== -1) {
        state.editImagesDraft[idx] = compressed;
        renderEditImagesGrid();
        showToast('Imagem trocada!');
      }
    } catch {
      showToast('Erro ao trocar imagem.');
    }
  }

  function openEditModal(post) {
    state.editingPostId = post.id;
    state.editReplaceImageId = null;
    const isMusica = post.tipo === 'letra';
    const isImagem = post.tipo === 'imagem';

    els.editBandGroup.classList.toggle('hidden', !isMusica);
    els.editYoutubeGroup.classList.toggle('hidden', !isMusica);
    els.editAddressGroup.classList.toggle('hidden', post.tipo !== 'mapa');
    els.editImageGroup.classList.toggle('hidden', !isImagem);
    els.editMdToolbar.classList.remove('hidden');

    state.editImagesDraft = isImagem ? (post.imagens || []).map((img) => ({ ...img })) : [];
    if (isImagem) renderEditImagesGrid();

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
    state.editReplaceImageId = null;
    state.editMapCoords = null;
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
      if (!body && !titulo && !yt) {
        showToast('Informe a letra, o título ou um link do YouTube.');
        return els.editContent.focus();
      }
      post.artista = els.editBandInput.value.trim();
      post.youtubeUrl = yt;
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
      : '';

    openConfirmDialog({
      title: 'Apagar card do Quadro?',
      message: `Deseja apagar "${getPostSummary(post)}" do Quadro?`,
      safeNote,
      confirmLabel: 'Sim, apagar',
      onConfirm: async () => {
        state.posts = state.posts.filter((p) => p.id !== postId);
        cleanStaleThreads();
        state.composerSelectedCardIds = state.composerSelectedCardIds.filter((id) => id !== postId);
        await persistState();
        renderAll();
        showToast(savedRefs.length ? 'Card apagado do Quadro (mantido em Guardados).' : 'Card apagado do Quadro.');
      },
    });
  }

  // feedback de toast e modal ampliado de imagem
  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.innerHTML = '';
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, 2800);
  }

  function applyLightboxTransform() {
    const z = state.lightboxZoom;
    z.scale = Math.max(1, Math.min(4, z.scale));
    if (z.scale <= 1.02) {
      z.scale = 1;
      z.tx = 0;
      z.ty = 0;
      els.lightboxImg.style.transform = '';
      els.lightboxStage.classList.remove('is-zoomed');
      els.lightboxZoomBadge.classList.add('hidden');
      return;
    }

    const stageRect = els.lightboxStage.getBoundingClientRect();
    const maxX = Math.max(40, (stageRect.width * (z.scale - 1)) / 2 + 40);
    const maxY = Math.max(40, (stageRect.height * (z.scale - 1)) / 2 + 40);
    z.tx = Math.max(-maxX, Math.min(maxX, z.tx));
    z.ty = Math.max(-maxY, Math.min(maxY, z.ty));

    els.lightboxImg.style.transform = `translate3d(${z.tx}px, ${z.ty}px, 0) scale(${z.scale})`;
    els.lightboxStage.classList.add('is-zoomed');
    els.lightboxZoomBadge.textContent = `${z.scale.toFixed(1)}× · 2× toque para resetar`;
    els.lightboxZoomBadge.classList.remove('hidden');
  }

  function resetLightboxZoom() {
    state.lightboxZoom = { scale: 1, tx: 0, ty: 0 };
    applyLightboxTransform();
  }

  function openImageModal(post) {
    const images = post.imagens || [];
    if (!images.length) return;

    resetLightboxZoom();
    els.lightboxTitle.textContent = post.titulo || '';
    els.lightboxTitle.classList.toggle('hidden', !post.titulo);
    els.lightboxDate.textContent = formatDateFull(post.criadoEm);
    els.lightboxImg.src = images[0].dataUrl;
    els.lightboxImg.alt = post.titulo || 'Imagem do card';

    els.lightboxThumbs.classList.toggle('hidden', images.length <= 1);
    els.lightboxThumbs.innerHTML =
      images.length > 1
        ? images
            .map(
              (img, idx) => `<button type="button" class="image-modal-thumb ${idx === 0 ? 'active' : ''}" data-thumb-src="${escapeHtml(img.dataUrl)}"><img src="${escapeHtml(img.dataUrl)}" alt="" /></button>`
            )
            .join('')
        : '';

    els.lightboxDesc.innerHTML = post.descricao ? `<div class="md-rendered">${renderMarkdownHtml(post.descricao)}</div>` : '';
    els.lightboxDesc.classList.toggle('hidden', !post.descricao);
    els.lightbox.classList.remove('hidden');
    pushMobileLayer('modal:lightbox');
  }

  function closeLightbox(fromPopstate = false) {
    resetLightboxZoom();
    els.lightbox.classList.add('hidden');
    els.lightboxImg.src = '';
    els.lightboxThumbs.innerHTML = '';
    popMobileLayer('modal:lightbox', fromPopstate);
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

  // liga todos os eventos da tela
  function bindEvents() {
    els.themeToggle.addEventListener('click', toggleTheme);
    els.viewTabs.forEach((tab) => tab.addEventListener('click', () => setActiveView(tab.dataset.view)));

    els.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      if (state.activeView === 'board') renderBoard();
      else renderSavedListView();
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

    // fecha o modal ao clicar fora somente se o clique comecou e terminou no fundo (evita fechar ao selecionar texto)
    // no celular, tocar no fundo nao fecha o modal — apenas o botao X ou o Voltar do aparelho
    const bindSafeBackdropClose = (backdropEl, onClose, allowOnMobile = false) => {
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
    };

    // botoes da barra de formatacao (negrito, italico, checklist, etc.)
    document.addEventListener('click', (e) => {
      const mdBtn = e.target.closest('.md-btn');
      if (mdBtn) {
        const toolbar = mdBtn.closest('[data-md-target]');
        if (toolbar) applyMarkdownToolbarAction($(toolbar.dataset.mdTarget), mdBtn.dataset.md);
        return;
      }
      if (!state.tourActive && !e.target.closest('.more-menu-wrap')) toggleMoreMenu(false);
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

    // filtros e faixa de sequencia ativa
    els.boardTypeFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-board-filter]');
      if (!btn) return;
      state.boardTypeFilter = btn.dataset.boardFilter;
      renderBoard();
    });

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
      if (handleMediaButtonClick(e, renderSavedDetailModal)) return;
      if (e.target.closest('[data-stop-card]')) return;
      const cardEl = e.target.closest('[data-detail-img-idx]');
      if (!cardEl) return;
      const item = state.savedItems.find((i) => i.id === state.activeSavedItemId);
      const card = item?.cards?.[Number(cardEl.dataset.detailImgIdx)];
      if (card) openImageModal(card);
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

    // motor de arraste via Pointer Events (evita cancelamento do drag nativo do Chrome ao mover a previa na grade)
    let activeCardDrag = null;
    let suppressNextBoardClick = false;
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

    // cliques gerais nos cards do quadro
    els.kanbanColumns.addEventListener('click', async (e) => {
      if (suppressNextBoardClick) {
        suppressNextBoardClick = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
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

    // modal de imagem (com zoom por pinca, arraste e duplo toque na foto aberta)
    els.lightboxClose.addEventListener('click', closeLightbox);
    bindSafeBackdropClose(els.lightbox, closeLightbox);
    els.lightboxThumbs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-thumb-src]');
      if (!btn) return;
      resetLightboxZoom();
      els.lightboxImg.src = btn.dataset.thumbSrc;
      els.lightboxThumbs.querySelectorAll('.image-modal-thumb').forEach((b) => b.classList.toggle('active', b === btn));
    });

    let lbPinchDist = 0;
    let lbPinchScaleStart = 1;
    let lbPanStartX = 0;
    let lbPanStartY = 0;
    let lbTxStart = 0;
    let lbTyStart = 0;
    let lbLastTapAt = 0;
    let lbLastTapX = 0;
    let lbLastTapY = 0;

    els.lightboxStage.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          const [t0, t1] = e.touches;
          lbPinchDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
          lbPinchScaleStart = state.lightboxZoom.scale;
          lbPanStartX = (t0.clientX + t1.clientX) / 2;
          lbPanStartY = (t0.clientY + t1.clientY) / 2;
          lbTxStart = state.lightboxZoom.tx;
          lbTyStart = state.lightboxZoom.ty;
          return;
        }
        if (e.touches.length === 1) {
          const t = e.touches[0];
          const now = Date.now();
          if (now - lbLastTapAt < 280 && Math.hypot(t.clientX - lbLastTapX, t.clientY - lbLastTapY) < 32) {
            lbLastTapAt = 0;
            if (state.lightboxZoom.scale > 1.05) {
              resetLightboxZoom();
            } else {
              state.lightboxZoom = { scale: 2.2, tx: 0, ty: 0 };
              applyLightboxTransform();
            }
            return;
          }
          lbLastTapAt = now;
          lbLastTapX = t.clientX;
          lbLastTapY = t.clientY;
          lbPanStartX = t.clientX;
          lbPanStartY = t.clientY;
          lbTxStart = state.lightboxZoom.tx;
          lbTyStart = state.lightboxZoom.ty;
        }
      },
      { passive: true }
    );

    els.lightboxStage.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && lbPinchDist > 0) {
          e.preventDefault();
          const [t0, t1] = e.touches;
          const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
          const midX = (t0.clientX + t1.clientX) / 2;
          const midY = (t0.clientY + t1.clientY) / 2;
          state.lightboxZoom.scale = lbPinchScaleStart * (dist / lbPinchDist);
          state.lightboxZoom.tx = lbTxStart + (midX - lbPanStartX);
          state.lightboxZoom.ty = lbTyStart + (midY - lbPanStartY);
          applyLightboxTransform();
          return;
        }
        if (e.touches.length === 1 && state.lightboxZoom.scale > 1.02) {
          e.preventDefault();
          const t = e.touches[0];
          state.lightboxZoom.tx = lbTxStart + (t.clientX - lbPanStartX);
          state.lightboxZoom.ty = lbTyStart + (t.clientY - lbPanStartY);
          applyLightboxTransform();
        }
      },
      { passive: false }
    );

    els.lightboxStage.addEventListener(
      'touchend',
      (e) => {
        if (e.touches.length < 2) lbPinchDist = 0;
        if (e.touches.length === 1) {
          lbPanStartX = e.touches[0].clientX;
          lbPanStartY = e.touches[0].clientY;
          lbTxStart = state.lightboxZoom.tx;
          lbTyStart = state.lightboxZoom.ty;
        }
      },
      { passive: true }
    );

    els.lightboxImg.addEventListener('dblclick', () => {
      if (state.lightboxZoom.scale > 1.05) resetLightboxZoom();
      else {
        state.lightboxZoom = { scale: 2, tx: 0, ty: 0 };
        applyLightboxTransform();
      }
    });

    els.lightboxStage.addEventListener(
      'wheel',
      (e) => {
        if (els.lightbox.classList.contains('hidden')) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.16 : 0.86;
        state.lightboxZoom.scale = state.lightboxZoom.scale * factor;
        applyLightboxTransform();
      },
      { passive: false }
    );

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
    els.tourPrevBtn.addEventListener('click', () => {
      if (state.tourStep > 0) {
        state.tourStep -= 1;
        renderTourStep();
      }
    });
    els.tourNextBtn.addEventListener('click', () => {
      if (state.tourStep < TOUR_STEPS.length - 1) {
        state.tourStep += 1;
        renderTourStep();
      } else {
        endTour();
      }
    });
    els.tourSkipBtn.addEventListener('click', endTour);
    els.tourClickShield.addEventListener('click', endTour);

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
    els.openTourBtn.addEventListener('click', () => {
      toggleMoreMenu(false);
      startTour();
    });
    els.openPrivacyModalBtn.addEventListener('click', () => {
      toggleMoreMenu(false);
      openPrivacyModal();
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
          const demo = buildDemoState();
          state.posts = demo.posts;
          state.threads = demo.threads;
          state.savedItems = demo.savedItems;
          state.boardOrder = demo.boardOrder;
          state.sortOrder = 'desc';
          resetUiFilters();
          await persistState();
          renderAll();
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
          state.posts = [];
          state.threads = [];
          state.savedItems = [];
          state.boardOrder = [];
          state.sortOrder = 'desc';
          resetUiFilters();
          await persistState();
          renderAll();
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

    // interacoes dentro do card exibido no leitor mobile (youtube, mapa, imagem ampliada, checklist)
    els.mobileReaderCardHost.addEventListener('click', (e) => {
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
        els.confirmDialogBackdrop,
        els.importModeBackdrop,
        els.saveListModalBackdrop,
        els.pickerModalBackdrop,
        els.timelineDetailBackdrop,
        els.editModalBackdrop,
      ].some((m) => !m.classList.contains('hidden'));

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
      if (state.timelineCalendarOpen) return setTimelineCalendarOpen(false);
      if (state.openCardMenuPostId) {
        state.openCardMenuPostId = null;
        return renderBoard();
      }
      if (!els.lightbox.classList.contains('hidden')) closeLightbox();
      else if (!els.mapPickerBackdrop.classList.contains('hidden')) closeMapPickerModal();
      else if (!els.privacyModalBackdrop.classList.contains('hidden')) closePrivacyModal();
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
      state.boardOrder = result.boardOrder;
      state.sortOrder = ['asc', 'desc', 'manual'].includes(saved.sortOrder) ? saved.sortOrder : 'desc';
      if (result.migrated) await persistState();
    } else {
      const demo = buildDemoState();
      state.posts = demo.posts;
      state.threads = demo.threads;
      state.savedItems = demo.savedItems;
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

    if (localStorage.getItem(TOUR_KEY) !== '1') {
      setTimeout(() => startTour(), 380);
    }
  }

  init();
})();
