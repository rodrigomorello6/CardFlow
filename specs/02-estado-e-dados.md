# Spec 02 — Estado Central, Persistência & Sanitização

## Fontes de Verdade
- **Constantes:** `src/state/constants.js`
  - IndexedDB: `DB_NAME = 'CadernoFeedKanbanDB'`, `STORE_NAME = 'state'`, `STATE_RECORD_ID = 'main'`.
  - `localStorage` keys: `STORAGE_KEY` (fallback), `THEME_KEY`, `SIDEBAR_KEY`, `TOUR_KEY`, `BOARD_ZOOM_KEY`.
  - `THREAD_PALETTE`: 7 cores harmonizadas com *Atlantic Ocean* (`dark` / `light`).
- **Estado & DOM:** `src/state/store.js`
  - `state`: dados persistidos (`posts`, `threads`, `savedItems`, `sortOrder`, `boardOrder`) + estado volátil de UI (`activeView`, `orderLocked`, `sidebarOpen`, `boardTypeFilter`, `boardZoomCols`, `activeThreadId`, `composerSelectedCardIds`, `timelineDateFrom/To`, `timelineCalendarOpen`, `mobileNavStack`, `mobileReader`, `lightboxZoom`, etc.).
  - `els`: mapa centralizado de todos os elementos por ID (`$('id')`). Ao adicionar um novo `id` no `index.html`, registrar em `els`.

## Contratos dos Dados Persistidos (`src/services/db.js`)

### `Post` (`normalizePost`)
| Campo | Tipo | Observação |
| :--- | :--- | :--- |
| `id` | `string` | Sanitizado via `sanitizeId(raw, 'post')` |
| `tipo` | `'nota' \| 'letra' \| 'imagem' \| 'mapa'` | Default `'nota'` |
| `titulo` | `string` | Opcional |
| `artista` | `string` | Banda/artista (usado em `'letra'`) |
| `conteudo` | `string` | Aceita Markdown (inclui checklists `- [ ]` / `- [x]`) |
| `descricao` | `string` | Usado em `'imagem'` (exibida no modal Lightbox) |
| `endereco` | `string` | Usado em `'mapa'` |
| `coordenadas` | `{ lat, lng } \| null` | Validado por `sanitizeCoords` (`-90..90`, `-180..180`) |
| `youtubeUrl` | `string` | Usado em `'letra'` (extraído ID de 11 chars) |
| `imagens` | `Array<{ id, dataUrl }>` | Até 4 fotos; sanitizadas por `sanitizeImagesList` |
| `criadoEm` / `atualizadoEm` | ISO string | Ordenação cronológica |

### `Thread` (`normalizeThread`)
- `{ id, cardIds: string[], colorIndex: 0..6, customOrder: boolean, criadoEm }`.
- `cleanStaleThreads()` remove IDs inexistentes e descarta sequências com `< 2` cards.

### `SavedItem` (`normalizeSavedItem`)
- `{ id, titulo, pinned: boolean, salvoEm, sourceCardIds: string[], cards: PostSnapshot[], notas: Array<{ id, texto, criadoEm }> }`.
- `cards` são **cópias independentes** (`createCardSnapshot`): apagar o card do Quadro não afeta `Guardados`.

## Persistência & Segurança
- `persistState()` grava no IndexedDB e usa `localStorage` como fallback automático.
- `migrateLoadedState(saved)` garante migração de backups antigos (colunas legadas → `posts`/`threads`/`savedItems`).
- **Sanitização (`src/utils/sanitize.js`):**
  - Todo texto inserido em `innerHTML` passa por `escapeHtml(...)`.
  - Toda imagem (`img.dataUrl`) passa por `sanitizeImageDataUrl(...)` (bloqueia `javascript:`, `<script>` ou `on*=` dentro de SVG data URLs) e ainda vai com `escapeHtml(...)` no atributo `src`.
  - Fotos enviadas passam por `compressImageFile` (`maxDimension = 1400`, JPEG `0.82`).
