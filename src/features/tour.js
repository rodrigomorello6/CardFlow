// tutorial guiado interativo com spotlight (11 passos compactos adaptados para PC e Celular)
import { TOUR_KEY } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { isMobileViewport } from '../utils/viewport.js';
import { setDockMode, setDesktopDockCollapsed } from './composer.js';
import { setSearchDropdownOpen } from './board.js';
import { setActiveView, setSidebarOpen, toggleMoreMenu } from '../ui/shell.js';

let tourPrevSidebarOpen = null;

// roteiro de 11 passos cobrindo Quadro, Busca, Painel Lateral, Guardados, Lixeira e Backup/LGPD
const TOUR_STEPS = [
  {
    view: 'board',
    title: 'Crie cards ricos',
    getText: (mobile) =>
      mobile
        ? 'Toque ou arraste o ícone para a esquerda para criar cards de texto, música (áudio ou YouTube), fotos/GIFs ou mapa.'
        : 'Crie cards de texto, música (áudio MP3/WAV ou YouTube), fotos/GIFs e mapa. Cole imagens direto com Ctrl+V.',
    getTarget: (mobile) => {
      if (mobile) {
        if (state.dockMode !== 'hub') setDockMode('hub');
        return els.dockHub || els.composerCard;
      }
      if (state.desktopDockCollapsed) setDesktopDockCollapsed(false);
      return els.dockCreatePanel || els.composerCard;
    },
  },
  {
    view: 'board',
    title: 'Monte ligações com miniaturas',
    getText: (mobile) =>
      mobile
        ? 'Arraste o ícone para a direita para escolher cards na ordem da sequência (1 → 2 → 3) e selecionar entre 7 cores.'
        : 'Arraste cards do Quadro para cá na ordem desejada (1 → 2 → 3), escolha entre 7 cores e conecte tudo com uma linha.',
    getTarget: (mobile) => {
      if (mobile) {
        if (state.dockMode !== 'hub') setDockMode('hub');
        return els.dockHub || els.composerCard;
      }
      if (state.desktopDockCollapsed) setDesktopDockCollapsed(false);
      return els.dockLinkPanel || els.composerCard;
    },
  },
  {
    view: 'board',
    title: 'Cards e sequências no Quadro',
    getText: (mobile) =>
      mobile
        ? 'Toque em um card conectado para abrir o leitor em tela cheia com swipe. Use pinça com 2 dedos para ajustar o zoom.'
        : 'Clique em um card conectado para destacar a sequência e avançar com ← →. No ícone ⋮ você copia, edita ou envia à Lixeira.',
    getTarget: () =>
      els.kanbanColumns.querySelector('.post-card.in-thread') ||
      els.kanbanColumns.querySelector('.post-card') ||
      els.kanbanViewport,
  },
  {
    view: 'board',
    openSearchDropdown: true,
    title: 'Busca inteligente com filtros',
    getText: (mobile) =>
      mobile
        ? 'Toque no funil ou digite / para combinar filtros (fotos:, musica:, mapa:). Toque no chip para remover.'
        : 'Digite / ou Ctrl+K para filtrar por texto:, musica:, fotos:, mapa: e conectados:. Clique no chip para limpar.',
    getTarget: () => els.searchBox,
  },
  {
    view: 'board',
    title: 'Ordem fixa ou livre',
    getText: (mobile) =>
      mobile
        ? 'Destrave o cadeado para reorganizar os cards pela alça de arraste ou pelas setas ← → sem alterar suas sequências.'
        : 'Destrave o cadeado para arrastar e reordenar os cards no Quadro livremente — suas sequências mantêm a ordem original.',
    getTarget: () => els.orderLockBtn,
  },
  {
    view: 'board',
    openSidebarOnDesktop: true,
    title: 'Painel de Organização',
    getText: (mobile) =>
      mobile
        ? 'Abra o painel lateral para consultar rapidamente todas as suas sequências e itens Guardados em um só lugar.'
        : 'Veja todas as sequências do Quadro e itens Guardados agrupados aqui para saltar direto até qualquer card.',
    getTarget: (mobile) => (mobile ? els.sidebarToggleBtn : els.rightSidebar),
  },
  {
    view: 'board',
    title: 'Aba Guardados',
    getText: () =>
      'Salve cards ou sequências com título como cópias independentes — eles continuam intactos mesmo se você apagar do Quadro.',
    getTarget: () => els.savedViewTab,
  },
  {
    view: 'timeline',
    title: 'Calendário de datas',
    getText: () =>
      'Filtre seus Guardados por um dia ou período no calendário. Os pontos corais marcam dias com registros salvos.',
    getTarget: () => els.timelineDateFilters || els.timelineCalToggleBtn || els.timelineList,
  },
  {
    view: 'timeline',
    title: 'Cards guardados e anotações',
    getText: (mobile) =>
      mobile
        ? 'Toque no card guardado para ler em tela cheia e puxe a barra inferior de Anotações para registrar notas datadas.'
        : 'Abra um item guardado para rever o histórico fiel, fixar no topo com destaque, renomear ou adicionar anotações datadas.',
    getTarget: () => els.timelineList.querySelector('.timeline-item') || els.timelineList,
  },
  {
    view: 'trash',
    title: 'Página da Lixeira',
    getText: () =>
      'Cards apagados ficam aqui com prévia completa e busca por filtro. Restaure quando quiser ou exclua de vez para liberar espaço.',
    getTarget: () =>
      els.trashViewport.querySelector('.trash-page-header') ||
      els.trashViewport,
  },
  {
    view: 'board',
    openMoreMenu: true,
    title: 'Menu ⋮ · Backup, Lixeira e LGPD',
    getText: () =>
      'Exporte ou importe tudo em .zip (fotos, GIFs e áudios), abra a Lixeira, reveja este tutorial ou consulte Privacidade & LGPD.',
    getTarget: () => els.moreMenuDropdown || els.moreMenuBtn,
  },
];

function resetTourDemoOverlays() {
  toggleMoreMenu(false);
  if (state.searchDropdownOpen) setSearchDropdownOpen(false);
  if (tourPrevSidebarOpen !== null && !isMobileViewport()) {
    setSidebarOpen(tourPrevSidebarOpen);
    tourPrevSidebarOpen = null;
  }
}

function startTour() {
  if (state.activeView !== 'board') setActiveView('board');
  toggleMoreMenu(false);
  if (state.searchDropdownOpen) setSearchDropdownOpen(false);
  tourPrevSidebarOpen = null;
  state.tourActive = true;
  state.tourStep = 0;
  els.tourLayer.classList.remove('hidden');
  renderTourStep();
}

function endTour() {
  state.tourActive = false;
  resetTourDemoOverlays();
  els.tourLayer.classList.add('hidden');
  localStorage.setItem(TOUR_KEY, '1');
  if (state.activeView !== 'board') setActiveView('board');
}

function renderTourStep() {
  if (!state.tourActive) return;
  const total = TOUR_STEPS.length;
  state.tourStep = Math.max(0, Math.min(total - 1, state.tourStep));
  const step = TOUR_STEPS[state.tourStep];
  const mobile = isMobileViewport();

  // troca automaticamente entre Quadro, Guardados e Lixeira conforme o passo atual
  if (step.view && state.activeView !== step.view) {
    setActiveView(step.view);
  }

  // abre e fecha demonstracoes ao vivo (menu ⋮, dropdown de busca, painel lateral no PC)
  toggleMoreMenu(Boolean(step.openMoreMenu));

  if (step.openSearchDropdown) {
    setSearchDropdownOpen(true);
  } else if (state.searchDropdownOpen) {
    setSearchDropdownOpen(false);
  }

  if (step.openSidebarOnDesktop && !mobile) {
    if (tourPrevSidebarOpen === null) tourPrevSidebarOpen = state.sidebarOpen;
    if (!state.sidebarOpen) setSidebarOpen(true);
  } else if (tourPrevSidebarOpen !== null && !mobile) {
    setSidebarOpen(tourPrevSidebarOpen);
    tourPrevSidebarOpen = null;
  }

  const targetEl = step.getTarget(mobile);
  if (!targetEl) return endTour();

  if (!step.openMoreMenu && !step.openSearchDropdown && !step.openSidebarOnDesktop) {
    targetEl.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  }

  els.tourStepPill.textContent = `${state.tourStep + 1} de ${total}`;
  els.tourTitle.textContent = step.title;
  els.tourText.textContent = step.getText(mobile);
  els.tourPrevBtn.classList.toggle('hidden', state.tourStep === 0);
  els.tourNextBtn.textContent = state.tourStep === total - 1 ? 'Começar!' : 'Próximo →';
  els.tourDots.innerHTML = TOUR_STEPS.map(
    (_, i) => `<span class="tour-dot ${i === state.tourStep ? 'active' : ''}"></span>`
  ).join('');

  const delayMs = step.openSidebarOnDesktop && !mobile ? 230 : 0;
  const place = () => requestAnimationFrame(() => requestAnimationFrame(() => positionTourElements(targetEl, step)));
  if (delayMs) setTimeout(place, delayMs);
  else place();
}

// calcula o retangulo combinado quando o passo tambem abre o dropdown da busca
function getSpotlightRect(targetEl, step) {
  const base = targetEl.getBoundingClientRect();
  if (step?.openSearchDropdown && els.searchFilterDropdown && !els.searchFilterDropdown.classList.contains('hidden')) {
    const drop = els.searchFilterDropdown.getBoundingClientRect();
    const top = Math.min(base.top, drop.top);
    const left = Math.min(base.left, drop.left);
    const right = Math.max(base.right, drop.right);
    const bottom = Math.max(base.bottom, drop.bottom);
    return { top, left, width: right - left, height: bottom - top };
  }
  return base;
}

// calcula onde posicionar o recorte iluminado (spotlight) e o balao de texto do tutorial
function positionTourElements(targetEl, step = null) {
  if (!state.tourActive || !targetEl) return;
  const rect = getSpotlightRect(targetEl, step);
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

  // se o alvo for alto e estiver encostado na direita (ex: Painel Lateral ou Menu ⋮), posiciona o balao a esquerda
  const tallRightTarget = spotHeight > window.innerHeight * 0.55 && spotLeft > ttW + gap + 12;
  let top;
  let left;

  if (tallRightTarget) {
    left = Math.max(12, spotLeft - ttW - gap);
    top = Math.max(12, Math.min(window.innerHeight - ttH - 12, spotTop + 24));
  } else {
    top = spotTop - ttH - gap;
    if (top < 12) top = spotTop + spotHeight + gap;
    if (top + ttH > window.innerHeight - 12) top = Math.max(12, window.innerHeight - ttH - 12);
    left = Math.max(12, Math.min(window.innerWidth - ttW - 12, spotLeft + spotWidth / 2 - ttW / 2));
  }

  els.tourTooltip.style.top = `${top}px`;
  els.tourTooltip.style.left = `${left}px`;
}

export {
  TOUR_STEPS,
  startTour,
  endTour,
  renderTourStep,
  positionTourElements,
};
