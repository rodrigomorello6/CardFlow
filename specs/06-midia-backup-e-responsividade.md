# Spec 06 — Mídia, Backup ZIP, LGPD, Tema & Responsividade

## Arquivos Envolvidos
- `src/services/audioPlayer.js` — player singleton de playlist de áudio local (off-DOM) com seek, volume e cache/revogação de `ObjectURL`.
- `src/services/media.js` — YouTube, OpenFreeMap/MapLibre GL JS e Photon.
- `src/services/zip.js` + `src/features/backup.js` — exportação/importação `.zip` (incluindo `audios/` e `imagens/`) e `.json`.
- `src/styles/tokens.css`, `src/styles/media.css`, `src/styles/responsive.css`, `src/styles/index.css`.

## Player de Playlist de Áudio & GIFs Animados (`audioPlayer.js` + `sanitize.js`)
- **Playlist de Áudio (`src/services/audioPlayer.js`):**
  - Instância singleton `new Audio()` fora do DOM para que re-renders do Quadro (`renderBoard`) nunca cortem a música tocando.
  - Suporta até 12 faixas por card de Música (MP3, WAV, OGG, M4A, AAC, FLAC, WebM; até 15 MB por arquivo), 100% offline no IndexedDB.
  - Controles: nome da faixa atual no topo, `<` anterior, `▶/⏸` tocar/pausar, `>` próxima, barra de progresso arrastável (`input[type="range"]`), tempo atual/duração, botão mudo + slider de volume e lista visível de faixas abaixo (rolável a partir de 3–4 faixas com botão recolher).
  - Interações protegidas com `data-stop-card="1"` e `data-audio-control="1"` para não disparar arraste de card nem swipe do leitor mobile.
  - `stopAudioForOwner` e `revokeAudiosObjectUrls` param a reprodução e liberam blobs da memória ao excluir definitivamente da Lixeira.
- **GIFs Animados (`src/utils/sanitize.js`):**
  - Em `compressImageFile`, arquivos `image/gif` (ou `.gif`) pulam o `<canvas>` e preservam a animação original (limite 8 MB).

## Mídia & Privacidade (`src/services/media.js`)
- **YouTube (`renderYouTubePreview`, `renderYouTubeBlockHtml`):**
  - Player sempre usa `https://www.youtube-nocookie.com/embed/{id}` (sob demanda ao clicar em reproduzir).
  - Título na prévia consultado em `noembed.com` com cache em memória; botão `Usar título` preenche o campo do card.
- **Mapas (`openMapPickerModal`, `searchAddressPlaces`, `reverseGeocodePoint`):**
  - Carrega `maplibre-gl` sob demanda via *dynamic import* do próprio build Vite (`import('maplibre-gl')` + CSS) — zero CDN externa e zero impacto no bundle inicial.
  - Tiles vetoriais via **OpenFreeMap** (`styles/dark` ou `styles/liberty`, sincronizado com `syncMapPickerTheme`), zero chave de API e zero cookies.
  - Geocodificação via **Photon (`photon.komoot.io`)** com fallback Nominatim.
  - **Importante:** nunca voltar para `tile.openstreetmap.org` (bloqueia requisições sem Referer / `file://`).
  - Nos cards, o embed do Google Maps é *click-to-load* (`state.loadedMaps`) para máxima leveza e privacidade.
- **Tipografia & Zero Conexões na Abertura:** fontes 100% nativas do sistema em `tokens.css` (sem Google Fonts), garantindo zero requisições externas ao carregar a página.

## Motor ZIP & Backup (`src/services/zip.js` + `src/features/backup.js`)
- 100% nativo sem libs (`DataView`, `Uint8Array`, CRC32, método Store na escrita e suporte a Store + Deflate via `DecompressionStream` na leitura).
- **Segurança no `readZipEntries`:**
  - Bloqueio contra *Zip Slip* (rejeita `..`, barras iniciais e drives).
  - Limites anti-*Zip Bomb* (máx. de arquivos e bytes descompactados).
- **Estrutura do `.zip` exportado:** `data.json`, pasta `imagens/` (fotos e GIFs reais), pasta `audios/` (faixas reais da playlist) e pasta `listagem-md/` (arquivos `.md` dos itens em Guardados). Itens na Lixeira não entram no backup.
- Ao exportar com sucesso, registra timestamp em `LAST_BACKUP_KEY` exibido no rodapé do menu `⋮`.
- Importação aceita `.zip` ou `.json`, hidrata `imagens/` e `audios/` e abre modal de escolha: **Mesclar** ou **Substituir tudo**.

## Design System, Acessibilidade & Cascata CSS (`src/styles/`)
- **Paleta Atlantic Ocean (`tokens.css`):** `#091B27`, `#254B58`, `#53828C`, `#C8EEF1`, `#F0F2EF` + Coral `#F07167`.
- **Acessibilidade de teclado (`tokens.css`):** `:focus-visible` padronizado com outline `2px solid var(--accent)` e atalhos globais (`/` ou `Ctrl+K` busca, `N` novo card, `← →` sequência, `Esc` fechar).
- **Ordem obrigatória em `src/styles/index.css`:**
  `tokens` → `layout` → `board` → `media` → `dock` → `modals` → `saved` → `dock-hub` → `sidebar-drag` → `mobile-reader` → `responsive`.
- **Hierarquia de `z-index`:**
  - `35–45`: flow-banner, topbar, calendário (`42`), card menu (`44`), dock (`45`).
  - `60–65`: menu `⋮` (`60`), zoom pill (`62`), sidebar mobile (`64`), leitor mobile (`65`).
  - `70–80`: modais (`70`), picker (`75`), importação (`77`), lightbox (`80`).
  - `90–98`: card flutuante no drag (`90`), toast (`90`), tour spotlight (`95–98`).

## Matriz de Responsividade (`responsive.css` + `viewport.js`)
| Viewport | Detecção | Comportamento |
| :--- | :--- | :--- |
| **Desktop (`> 1180px`)** | `!isMobileViewport()` | Dock lado a lado (recolhível), sidebar aberta por padrão, grid `auto-fill`. |
| **Tablet deitado (`769–1180px`, `h > 520px`)** | `!isMobileViewport()` | Dock inicia recolhido na pílula `+ Criar card`, sidebar fechada por padrão, topbar com `flex-wrap`. |
| **Celular em pé / Tablet em pé (`<= 768px`)** | `html.is-mobile-layout` | Orb central, leitor em tela cheia, sidebar gaveta `top: 0; height: 100dvh`, filtros deslizáveis (`<= 640px`), toasts acima do rodapé, `font-size: 16px` em inputs touch (sem auto-zoom iOS). |
| **Celular deitado (`touch + max-height: 520px`)** | `html.is-mobile-layout` + `html.is-landscape-phone` | Mantém modo Mobile compacto (nunca abre dock PC!), topbar fina de 1 linha, 2 colunas default e Lightbox/Leitor compactados. |
| **Viewport real** | `viewport-fit=cover` + `100dvh` | Respeita barra dinâmica do navegador e `env(safe-area-inset-*)`. |
