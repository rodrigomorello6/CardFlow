# CardFlow — Índice Spec-Driven (Leia Primeiro)

Mapa rápido para localizar qualquer funcionalidade, contrato de dado ou regra visual sem varrer o repositório inteiro.

## Mapa Rápido ("Quero alterar X → onde mexer?")

| Quero alterar... | Spec para ler | Arquivos principais |
| :--- | :--- | :--- |
| Build, Vite 8, Vitest 5, Vercel, cache, `LICENSE`, `public/` | [01-arquitetura-e-build.md](./01-arquitetura-e-build.md) | `package.json`, `vite.config.js`, `vercel.json`, `LICENSE`, `tests/`, `src/main.js` |
| Estrutura dos cards (`audios`), Lixeira, IndexedDB, migração, XSS | [02-estado-e-dados.md](./02-estado-e-dados.md) | `src/state/constants.js`, `src/state/store.js`, `src/services/db.js`, `src/utils/sanitize.js` |
| Grade de cards, busca inteligente (`/`), fios SVG, 7 cores, sidebar | [03-quadro-e-interacoes.md](./03-quadro-e-interacoes.md) | `src/features/board.js`, `src/features/threads.js`, `src/styles/board.css`, `src/styles/layout.css` |
| Arrastar cards (Pointer Events + FLIP), soltar na box, zoom por pinça | [03-quadro-e-interacoes.md](./03-quadro-e-interacoes.md) | `src/features/drag.js`, `src/features/board.js`, `src/styles/sidebar-drag.css` |
| Criar/editar card, miniaturas na box de ligações, orb mobile, Markdown | [04-compositor-e-modais.md](./04-compositor-e-modais.md) | `src/features/composer.js`, `src/utils/format.js`, `src/styles/dock.css`, `src/styles/dock-hub.css` |
| Página Lixeira (`⋮`), Desfazer, modais seguros, Lightbox c/ zoom, Tour | [04-compositor-e-modais.md](./04-compositor-e-modais.md) | `src/features/trash.js`, `src/utils/viewport.js`, `src/features/lightbox.js`, `src/features/tour.js`, `src/ui/shell.js` |
| Aba Guardados, calendário responsivo, borda de fixados, anotações | [05-guardados-e-leitor.md](./05-guardados-e-leitor.md) | `src/features/saved.js`, `src/styles/saved.css`, `src/styles/dock-hub.css` |
| Leitor mobile em tela cheia, swipe, bottom sheet, botão Voltar | [05-guardados-e-leitor.md](./05-guardados-e-leitor.md) | `src/features/reader.js`, `src/utils/viewport.js`, `src/styles/mobile-reader.css` |
| Player de playlist de áudio, GIFs, YouTube, OpenFreeMap, Backup `.zip` | [06-midia-backup-e-responsividade.md](./06-midia-backup-e-responsividade.md) | `src/services/audioPlayer.js`, `src/services/media.js`, `src/services/zip.js`, `src/features/backup.js`, `src/styles/media.css` |
| Paleta Atlantic Ocean, foco teclado, tema claro/escuro, responsividade | [06-midia-backup-e-responsividade.md](./06-midia-backup-e-responsividade.md) | `src/styles/tokens.css`, `src/styles/layout.css`, `src/styles/responsive.css`, `src/utils/viewport.js` |

---

## Regras Invioláveis do Projeto

1. **100% Local-First e Privacidade (LGPD):** zero backend, zero analytics/cookies próprios. Serviços externos (YouTube `nocookie`, OpenFreeMap, Photon, Google Maps) só rodam sob demanda explícita do usuário.
2. **Compatibilidade de Dados:** nunca quebrar o formato salvo no IndexedDB (`CadernoFeedKanbanDB`) nem a importação de backups `.zip` / `.json` antigos; novos campos devem ter default em `normalizePost`, `normalizeThread` ou `normalizeSavedItem`.
3. **Sem HTML5 Drag nos Cards:** cards do Quadro usam **Pointer Events + FLIP** (`src/features/drag.js`) — nunca recolocar `draggable="true"` em `.post-card`.
4. **Fechamento Seguro de Modais:** todo modal deve usar `bindSafeBackdropClose(...)` (no PC exige `pointerdown` + `click` no fundo; no celular só fecha por `X` ou botão Voltar).
5. **Sincronia JS × CSS de Viewport:** mobile inclui celular deitado (`isLandscapePhone()`) via `html.is-mobile-layout` e `html.is-landscape-phone` — regras desktop em CSS devem respeitar `html:not(.is-mobile-layout)`.
6. **Zero Banners Artificiais & Estilo Limpo:** comentários curtos e diretos em `pt-BR`, sem blocos `====`; em módulos com ciclo de importação, exportar funções declaradas (`function`), nunca `const` arrow function.
7. **Sempre Validar Testes & Build:** após alterações estruturais em `src/`, validar com `npm test` (`vitest run`) e `npm run build` (`vite build`).
