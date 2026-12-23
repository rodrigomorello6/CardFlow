// tutorial guiado interativo com spotlight (7 passos cobrindo Quadro, Guardados e menu LGPD)
import { TOUR_KEY } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { isMobileViewport } from '../utils/viewport.js';
import { setDockMode, setDesktopDockCollapsed } from './composer.js';
import { setActiveView, toggleMoreMenu } from '../ui/shell.js';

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

export {
  TOUR_STEPS,
  startTour,
  endTour,
  renderTourStep,
  positionTourElements,
};
