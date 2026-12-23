# Spec 03 — Quadro, Sequências SVG, Arraste FLIP & Zoom

## Arquivos Envolvidos
- `src/features/board.js` — renderização do Quadro, busca inteligente com dropdown/chips, fios SVG, zoom de colunas e barra lateral direita.
- `src/features/threads.js` — lógica de sequências, cores, ordenação (`asc`/`desc`/`manual`), filtragem combinada e checklists clicáveis.
- `src/features/drag.js` — motor de arraste Pointer Events + animação FLIP + soltar na box de ligações + gesto de pinça no Quadro.
- `src/styles/board.css`, `src/styles/layout.css` e `src/styles/sidebar-drag.css`.

## Busca Inteligente com Dropdown (`board.js` + `threads.js` + `format.js`)
- Substituiu a antiga barra fixa de 6 botões acima dos cards: todos os cards aparecem por padrão sem poluição visual.
- **Ativação:** digitar `/` (em qualquer tela fora de inputs), `Ctrl+K` / `Cmd+K`, clicar no botão funil (`#searchFilterToggleBtn`) ou digitar prefixos parciais (ex.: `fot`, `mus`, `map`, `con`, `fotos: praia`).
- **Combinação de chips (`#searchFilterChips`):** combina até 1 filtro de tipo (`texto:`, `musica:`, `fotos:`, `mapa:`) + opcionalmente `conectados:` como pílulas removíveis com `×` ou `Backspace` com input vazio.
- Navegação no dropdown (`#searchFilterDropdown`) por setas `↑ ↓`, `Enter`/`Tab` e `Esc`.
- Busca também pelo nome das faixas de áudio anexadas; estado vazio exibe botão rápido `Limpar filtros`.

## Quadro e Fios SVG (`board.js` + `threads.js`)
- `renderBoard()` filtra via `getBoardPostsFiltered()`, renderiza cada card com `renderPostCard(...)` e agenda `drawFlowLines()` no próximo frame.
- `drawFlowLines(chainIds)` calcula curvas Bézier cúbicas no `#flowSvgLayer` ligando os cards da sequência ativa na ordem exata (`customOrder ? cardIds : cronológica`) e aplica a cor escolhida das 7 disponíveis (`THREAD_PALETTE`).
- `ResizeObserver` em `#kanbanTrack` redesenha os fios automaticamente ao redimensionar a tela ou mudar colunas.
- `renderRightSidebar()` lista *Sequências no Quadro* e *Guardados* (itens fixados ganham `.is-pinned`). No mobile, clicar para abrir um item pela sidebar fecha a gaveta automaticamente.

## Motor de Arraste via Pointer Events + FLIP (`drag.js`)
- **Nunca usar `draggable="true"` em `.post-card`** (o drag nativo HTML5 do Chrome cancela o arraste ao mover o elemento no DOM).
- Limiar de ativação: `> 7px` de movimento (cliques normais continuam intactos).
- Ao arrastar:
  1. Cria clone flutuante translúcido (`.post-card.card-drag-floating`, `opacity: 0.72`, `z-index: 90`) seguindo o ponteiro.
  2. Se o cadeado estiver destravado (`!state.orderLocked`): esconde o card original (`.is-drag-source-hidden`) e abre um **espaço vazio tracejado/esmaecido** (`.post-card.card-drop-ghost` com `Soltar aqui`) na grade.
  3. `moveGhostWithFlip(...)` anima suavemente (`220ms`) os cards vizinhos deslizando para o lado, ignorando cards ainda em animação (`_flipUntil`) para eliminar qualquer tremor.
  4. `runDragAutoScroll()` rola `#kanbanViewport` perto das bordas superior/inferior.
  5. **Box de Ligações (`#composerThreadBox`):** hit-test em tempo real; soltar lá adiciona o card em `state.composerSelectedCardIds` (funciona mesmo com cadeado travado!).
  6. `consumeSuppressedBoardClick()` bloqueia o `click` sintético logo após soltar o card.
  7. `Esc` ou `pointercancel` aborta e restaura tudo.
- Em telas touch, arrastar o card só ativa pela alça `.drag-handle` (`touch-action: none`) para não travar a rolagem vertical; botões `← / →` (`.touch-reorder-group`) também ficam disponíveis.

## Zoom por Pinça no Quadro (`board.js` + `drag.js`)
- 2 dedos no `#kanbanViewport` chamam `cleanupCardDrag(true)` (evita conflito com arraste) e `e.preventDefault()` **somente** quando `touches.length === 2`.
- `stepBoardZoomColumns(±1)` alterna colunas com feedback em `#boardZoomPill` e salva em `BOARD_ZOOM_KEY`:
  - Celular em pé (`<= 520px`): `1..3` colunas (`is-zoom-dense` em 2+, `is-zoom-panoramic` em 3 ocultando ações secundárias).
  - Celular deitado / tablet em pé: `1..4` colunas (default `2`).
  - Desktop com mouse: mantém sempre o grid automático `auto-fill, minmax(285px, 1fr)`.
