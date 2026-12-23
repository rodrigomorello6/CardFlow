# Spec 05 — Aba Guardados, Calendário & Leitor Mobile

## Arquivos Envolvidos
- `src/features/saved.js` — salvar cópias independentes, calendário responsivo, fixar no topo, renomear e anotações.
- `src/features/reader.js` — leitor mobile em tela cheia (Quadro sequências + Guardados) e Bottom Sheet de comentários.
- `src/utils/viewport.js` — pilha do botão Voltar nativo (`pushMobileLayer`, `popMobileLayer`, `scheduleHistoryBack`).
- `src/styles/saved.css`, `src/styles/dock-hub.css`, `src/styles/mobile-reader.css`.

## Guardados (`src/features/saved.js`)
- **Guardar com título (`openSaveToListModal` / `confirmSaveToList`):** permite salvar 1 card ou toda a sequência conectada como cópia independente (`createCardSnapshot`).
- **Agrupamento (`renderSavedListView`):**
  1. Seção superior **Fixados no topo** (`item.pinned === true`).
  2. Demais itens agrupados por dia (`Hoje`, `Ontem`, ou data completa) com trilho vertical.
- **Borda destacada nos fixados:**
  - `.timeline-item.is-pinned`: borda destacada `2px solid var(--accent)`, faixa lateral `4px`, fundo em gradiente suave e halo `box-shadow` externo.
  - `.sidebar-group-card.is-pinned`: borda destacada também na barra lateral direita.
- **Detalhes no PC (`openSavedDetailModal`):** exibe cards enfileirados horizontalmente (incluindo player de playlist de áudio e GIFs), renomear inline, fixar/desafixar, mover para Lixeira (com toast `Desfazer`) e seção de anotações datadas em Markdown.
- **Busca & Filtros:** compartilha a busca inteligente do topo (`texto:`, `musica:`, `fotos:`, `mapa:`, `conectados:` + busca por nome das faixas de áudio) e botão `Limpar filtros` no estado vazio.

## Calendário Responsivo de Datas (`saved.js` + `saved.css`)
- Acionado por `#timelineCalToggleBtn` (`Filtrar por data`) + botão rápido `×` (`#timelineClearDatesBtn`).
- **Interação (`handleCalendarDayClick`):**
  - 1º clique em um dia → filtra aquele dia exato (clicar novamente no mesmo dia limpa).
  - 2º clique em outro dia → cria período (`from` até `to`) com destaque visual do intervalo.
  - Atalhos rápidos (`applyCalendarPreset`): `Hoje`, `7 dias`, `Este mês`, `Todos`.
  - Ponto coral (`.cal-day-dot`) em cada dia que possui itens guardados + tooltip da quantidade.
- **Layout:** popover flutuante (`312px`) alinhado à direita no PC; largura total inline com células `40px` no celular (`<= 640px`).
- Fecha ao clicar fora, pressionar `Esc` ou trocar de aba (`setActiveView`).

## Leitor Mobile em Tela Cheia & Bottom Sheet (`reader.js`)
- No mobile (`isMobileViewport()`):
  - Clicar em qualquer card de uma sequência no Quadro abre `openMobileReader({ mode: 'thread', ... })`.
  - Clicar em um item nos Guardados abre `openMobileReader({ mode: 'saved', ... })`.
- Navegação por **swipe horizontal** (touch) ou setas laterais `← / →` + indicadores de bolinhas + `X` no topo. Controles do player de áudio (`data-stop-card="1"`) não disparam swipe por engano.
- No modo `saved`, exibe menu `⋮` (Fixar, Renomear, Excluir → Lixeira) e a barra inferior arredondada **Comentários** (`#readerCommentsSheet`) que pode ser puxada para cima/baixo ou tocada.

## Botão Voltar Nativo do Celular (`viewport.js` + `main.js`)
- Toda camada mobile (página Lixeira `'view:trash'`, dock expandido, leitor, bottom sheet e todos os 9 modais) empilha sua chave em `state.mobileNavStack` via `history.pushState`.
- `scheduleHistoryBack()` agrupa múltiplos `popMobileLayer()` no mesmo tick em um único `history.go(-N)` usando `state.ignoringPopstateCount` para nunca dessincronizar o `popstate`.
- No evento `popstate` (`src/main.js`), fecha apenas a camada do topo sem sair do app.
