# Spec 04 — Compositor, Box de Ligações, Modais, Lightbox & Tour

## Arquivos Envolvidos
- `src/features/composer.js` — dock inferior, criação/edição de cards (incl. áudios locais e GIFs), box de ligações com miniaturas e seletor de cards.
- `src/features/trash.js` — Lixeira no menu `⋮` (mover para Lixeira, toast `Desfazer`, restaurar, excluir definitivo e esvaziar destruindo mídias).
- `src/utils/format.js` — Markdown (`renderMarkdownHtml`, `applyMarkdownToolbarAction`), `extractYouTubeId`, sugestões de filtros e formatação de datas/áudio.
- `src/features/lightbox.js` — modal de detalhes da imagem/GIF com zoom por pinça/arraste/duplo-toque/wheel.
- `src/features/tour.js` — tutorial guiado em 11 passos adaptados para PC e Celular com spotlight e demonstração ao vivo.
- `src/ui/shell.js` — tema, cadeado, painel lateral, menu `⋮`, confirmação, LGPD e `renderAll`.
- `src/styles/dock.css`, `src/styles/dock-hub.css`, `src/styles/modals.css`.

## Dock Inferior (PC vs. Mobile)
- **Desktop (`!isMobileViewport()`):**
  - `#dockPanelsGrid` exibe **Criar card** (`#dockCreatePanel`) e **Criar ligações** (`#dockLinkPanel`) lado a lado em proporção **50% / 50%** (`max-width: 1220px`).
  - Pode recolher na barra compacta `#desktopCollapsedBar` (`+ Criar card ou ligar`, atalho `N`).
  - Em tablets deitados (`769px–1180px`), inicia recolhido por padrão.
- **Mobile (`isMobileViewport()` — inclui celular deitado):**
  - Exibe apenas o orb central flutuante (`#dockHub` / `#dockCenterOrb`).
  - Clique abre opções; arrastar o orb para `←` abre Criar card e para `→` abre Criar ligações.
- `syncDockForViewport()` sincroniza `html.is-mobile-layout`, `html.is-landscape-phone`, zoom do Quadro e estado do dock no `init()` e no `resize`.

## Criação, Edição, Miniaturas na Box & Markdown
- **Tipos de card (`setComposerType`):** `nota` (Texto), `letra` (Música com barra de formatação + playlist de áudios locais MP3/WAV/OGG/M4A + YouTube), `imagem` (até 4 fotos ou GIFs animados + `Ctrl+V` + drop de arquivo), `mapa` (endereço + busca + seletor interativo).
- **Box de ligações com Miniaturas (`renderLinkMiniCardHtml`):** exibe miniaturas visuais em trilho horizontal rolável (`Miniatura 1 → Miniatura 2 → Miniatura 3`) com tipo, título, prévia de texto/thumb de foto/contagem de faixas, botão `×` no canto superior direito, arraste para reordenar, seletor das 7 cores e ação direta `Ligar cards` (`applyComposerLinksNow`).
- **Edição (`openEditModal` / `saveEdit`):** suporta editar todos os campos, barra Markdown em Texto e Música, anexar/remover faixas na playlist de áudio, substituir/adicionar/remover miniaturas de imagem/GIF e trocar local no mapa.
- **Seletor de cards (`openPostPicker`):** busca por texto/data + filtro por tipo + seletor das 7 cores.

## Página Dedicada da Lixeira & Desfazer (`src/features/trash.js`)
- Acessada em `⋮ → Lixeira` (com badge de contagem `#trashMenuCount`), abre a tela dedicada `#trashViewport` (`state.activeView = 'trash'`).
- Enquanto está na Lixeira, **Quadro** e **Guardados** ficam desmarcados na barra superior; logo abaixo da busca/filtro aparece o título **Lixeira**, resumo de espaço ocupado (`KB/MB`), botão **Voltar** (retorna para `state.previousView`) e **Esvaziar lixeira**.
- Exibe os cards apagados **completos** em grade responsiva (com texto Markdown, player de playlist de áudio `trash:<id>`, YouTube, mapa, imagens/GIFs abrindo Lightbox e prévia de itens Guardados), filtráveis diretamente pela busca inteligente do topo (`/`, `texto:`, `musica:`, `fotos:`, `mapa:` e texto livre).
- Ao excluir um card do Quadro ou um item dos Guardados: mantém o modal de confirmação → move o item para `state.trash` → exibe toast com botão **Desfazer** por 5 segundos.
- Cada card na Lixeira possui **Restaurar** e **Excluir definitivo** (com confirmação), destruindo referências de mídia e revogando `ObjectURL`s para liberar espaço real no navegador; sair da Lixeira encerra iframes YouTube (`stopYouTubeByPrefix('trash')`) e no celular suporta o botão Voltar (`'view:trash'`).

## Fechamento Seguro de Modais (`bindSafeBackdropClose` em `viewport.js`)
- Aplicado nos 10 modais (`saveList`, `timelineDetail`, `mapPicker`, `picker`, `edit`, `lightbox`, `confirmDialog`, `importMode`, `privacy`, `welcome`).

## Cartão de Boas-vindas (`openWelcomeModal` / `closeWelcomeModal` em `shell.js`)
- Cartão centralizado sobre o Quadro desfocado (`#welcomeModalBackdrop`) exibido ao abrir o site (enquanto `WELCOME_DISMISSED_KEY !== '1'`), apresentando proposta de valor, 3 pilares, exemplos de uso e checkbox **"Não mostrar novamente ao abrir"**.
- Oferece **"Fazer tutorial (11 passos)"** (inicia `startTour()`) ou **"Ir direto para o Quadro"** (marca `TOUR_KEY = '1'` para não disparar o tutorial por cima); reabrível a qualquer momento via `⋮ → Sobre o CardFlow`.
- **Desktop:** só fecha ao clicar no fundo se `pointerdown` **e** `click` acontecerem no backdrop (arrastar seleção de texto para fora do modal nunca fecha). Também fecha por `X` e `Esc`.
- **Mobile:** tocar no fundo **nunca** fecha o modal — apenas `X` ou botão Voltar do aparelho (`mobileNavStack`).

## Lightbox (`src/features/lightbox.js`)
- `openImageModal(post)` abre título, data, foto principal, miniaturas e descrição em Markdown.
- `#lightboxStage` tem `touch-action: none` isolado: pinça contínua (`1×..4×`), arraste quando ampliado, duplo toque/duplo clique alternando `1× ↔ 2.2×`, e `wheel` no PC.
- `resetLightboxZoom()` roda ao abrir, fechar ou trocar de miniatura.

## Tour Guiado (`src/features/tour.js`)
- 11 passos compactos em `TOUR_STEPS` adaptados dinamicamente para PC vs. Celular (`getText(mobile)` / `getTarget(mobile)`):
  1. Criar cards ricos (áudio, YouTube, GIFs, mapa) → 2. Box de ligações com miniaturas e 7 cores → 3. Cards e sequências (zoom/swipe no mobile) → 4. Busca inteligente (abre o dropdown `/` ao vivo com spotlight combinado) → 5. Cadeado (Ordem fixa/livre) → 6. Painel de Organização (abre a barra lateral no PC ao vivo) → 7. Aba Guardados → 8. Calendário de datas → 9. Cards guardados e anotações → 10. Página dedicada da Lixeira → 11. Menu `⋮` (Backup `.zip`, Lixeira, Tutorial e LGPD).
- Usa `positionTourElements()` com posicionamento inteligente (à esquerda quando destaca elementos altos na lateral direita) e restaura painéis ao encerrar; salvo em `TOUR_KEY`.
