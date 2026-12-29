# Spec 02 — Estado Central, Persistência & Sanitização

## Fontes de Verdade
- **Constantes:** `src/state/constants.js`
  - IndexedDB: `DB_NAME = 'CadernoFeedKanbanDB'`, `STORE_NAME = 'state'`, `STATE_RECORD_ID = 'main'`.
  - `localStorage` keys: `STORAGE_KEY` (fallback), `THEME_KEY`, `SIDEBAR_KEY`, `TOUR_KEY`, `WELCOME_DISMISSED_KEY`, `BOARD_ZOOM_KEY`, `LAST_BACKUP_KEY`.
  - `THREAD_PALETTE`: 7 cores harmonizadas com *Atlantic Ocean* (`dark` / `light`).
  - `SEARCH_FILTERS`: 5 parâmetros do dropdown inteligente (`texto:`, `musica:`, `fotos:`, `mapa:`, `conectados:`).
- **Estado & DOM:** `src/state/store.js`
  - `state`: dados persistidos (`posts`, `threads`, `savedItems`, `trash`, `sortOrder`, `boardOrder`) + estado volátil de UI (`activeView`, `orderLocked`, `sidebarOpen`, `boardTypeFilter`, `boardConnectedOnly`, `searchDropdownOpen`, `searchDropdownIndex`, `boardZoomCols`, `activeThreadId`, `composerSelectedCardIds`, `pendingImages`, `pendingAudios`, `editImagesDraft`, `editAudiosDraft`, `timelineDateFrom/To`, `timelineCalendarOpen`, `mobileNavStack`, `mobileReader`, `lightboxZoom`, etc.).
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
| `imagens` | `Array<{ id, dataUrl, sizeBytes? }>` | Até 4 fotos/GIFs; sanitizadas por `sanitizeImagesList` |
| `audios` | `Array<{ id, name, mime, dataUrl, sizeBytes }>` | Até 12 faixas locais em `'letra'` (MP3/WAV/OGG/M4A/AAC/FLAC/WebM); sanitizadas por `sanitizeAudiosList` |
| `criadoEm` / `atualizadoEm` | ISO string | Ordenação cronológica |

### `Thread` (`normalizeThread`)
- `{ id, cardIds: string[], colorIndex: 0..6, customOrder: boolean, criadoEm }`.
- `cleanStaleThreads()` remove IDs inexistentes e descarta sequências com `< 2` cards.

### `SavedItem` (`normalizeSavedItem`)
- `{ id, titulo, pinned: boolean, salvoEm, sourceCardIds: string[], cards: PostSnapshot[], notas: Array<{ id, texto, criadoEm }> }`.
- `cards` são **cópias independentes** (`createCardSnapshot`): apagar o card do Quadro não afeta `Guardados`.

### `TrashEntry` (`normalizeTrashEntry`)
- `{ id, kind: 'post' | 'saved', deletedAt: ISO, sizeBytes: number, payload: Post | SavedItem }`.
- Fica fora da exportação `.zip` por padrão e atualiza o contador `#trashMenuCount` no menu `⋮`.

## Persistência & Segurança
- `persistState()` grava no IndexedDB e usa `localStorage` como fallback automático; `updateStorageEstimate()` exibe espaço usado e a data do último backup `.zip` (`LAST_BACKUP_KEY`).
- `migrateLoadedState(saved)` garante migração de backups antigos (colunas legadas → `posts`/`threads`/`savedItems`/`trash`).
- **Sanitização (`src/utils/sanitize.js`):**
  - Todo texto inserido em `innerHTML` passa por `escapeHtml(...)`.
  - Toda imagem (`img.dataUrl`) passa por `sanitizeImageDataUrl(...)` (bloqueia `javascript:`, `<script>` ou `on*=` dentro de SVG data URLs) e ainda vai com `escapeHtml(...)` no atributo `src`.
  - Todo áudio (`audio.dataUrl`) passa por `sanitizeAudioDataUrl(...)` (aceita apenas MIME de áudio seguros; `readAudioFile` limita a 15 MB por faixa).
  - Fotos enviadas passam por `compressImageFile` (`maxDimension = 1400`, JPEG `0.82`); **GIFs animados (`image/gif`)** pulam o `<canvas>` para preservar a animação (limite de 8 MB).
  - `estimatePayloadBytes` / `formatBytesCompact` calculam o peso de itens na Lixeira.
