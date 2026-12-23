# Spec 04 — Compositor, Box de Ligações, Modais, Lightbox & Tour

## Arquivos Envolvidos
- `src/features/composer.js` — dock inferior, criação/edição de cards, box de ligações e seletor de cards.
- `src/utils/format.js` — Markdown (`renderMarkdownHtml`, `applyMarkdownToolbarAction`) e formatação de datas.
- `src/features/lightbox.js` — modal de detalhes da imagem com zoom por pinça/arraste/duplo-toque/wheel.
- `src/features/tour.js` — tutorial guiado em 7 passos com spotlight.
- `src/ui/shell.js` — tema, cadeado, painel lateral, menu `⋮`, confirmação, LGPD e `renderAll`.
- `src/styles/dock.css`, `src/styles/dock-hub.css`, `src/styles/modals.css`.

## Dock Inferior (PC vs. Mobile)
- **Desktop (`!isMobileViewport()`):**
  - `#dockPanelsGrid` exibe **Criar card** (`#dockCreatePanel`) e **Criar ligações** (`#dockLinkPanel`) lado a lado.
  - Pode recolher na barra compacta `#desktopCollapsedBar` (`+ Criar card ou ligar`, atalho `N`).
  - Em tablets deitados (`769px–1180px`), inicia recolhido por padrão.
- **Mobile (`isMobileViewport()` — inclui celular deitado):**
  - Exibe apenas o orb central flutuante (`#dockHub` / `#dockCenterOrb`).
  - Clique abre opções; arrastar o orb para `←` abre Criar card e para `→` abre Criar ligações.
- `syncDockForViewport()` sincroniza `html.is-mobile-layout`, `html.is-landscape-phone`, zoom do Quadro e estado do dock no `init()` e no `resize`.

## Criação, Edição & Markdown
- **Tipos de card (`setComposerType`):** `nota` (Texto), `letra` (Música com barra de formatação + YouTube), `imagem` (até 4 fotos + `Ctrl+V` + drop de arquivo), `mapa` (endereço + busca + seletor interativo).
- **Box de ligações:** chips ordenáveis (`1 → 2 → 3`) com `×` individual, seletor das 7 cores e ação direta `Ligar cards` (`applyComposerLinksNow`) ou ao publicar um card novo.
- **Edição (`openEditModal` / `saveEdit`):** suporta editar todos os campos, barra Markdown em Texto e Música, substituir/adicionar/remover miniaturas de imagem e trocar local no mapa.
- **Seletor de cards (`openPostPicker`):** busca por texto/data + filtro por tipo + seletor das 7 cores.

## Fechamento Seguro de Modais (`bindSafeBackdropClose` em `viewport.js`)
- Aplicado nos 9 modais (`saveList`, `timelineDetail`, `mapPicker`, `picker`, `edit`, `lightbox`, `confirmDialog`, `importMode`, `privacy`).
- **Desktop:** só fecha ao clicar no fundo se `pointerdown` **e** `click` acontecerem no backdrop (arrastar seleção de texto para fora do modal nunca fecha). Também fecha por `X` e `Esc`.
- **Mobile:** tocar no fundo **nunca** fecha o modal — apenas `X` ou botão Voltar do aparelho (`mobileNavStack`).

## Lightbox (`src/features/lightbox.js`)
- `openImageModal(post)` abre título, data, foto principal, miniaturas e descrição em Markdown.
- `#lightboxStage` tem `touch-action: none` isolado: pinça contínua (`1×..4×`), arraste quando ampliado, duplo toque/duplo clique alternando `1× ↔ 2.2×`, e `wheel` no PC.
- `resetLightboxZoom()` roda ao abrir, fechar ou trocar de miniatura.

## Tour Guiado (`src/features/tour.js`)
- 7 passos em `TOUR_STEPS`: Dock → Card conectado → Cadeado → Aba Guardados → Data salva → Card guardado → Menu `⋮` (Backup, Tutorial e LGPD).
- Usa `positionTourElements()` com spotlight dinâmico; salvo em `TOUR_KEY`.
