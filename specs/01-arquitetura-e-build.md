# Spec 01 — Arquitetura, Vite 8 & Deploy Vercel

## Stack & Runtime
- **Linguagem:** HTML5, CSS3 modular e JavaScript ES Modules puro (sem framework visual).
- **Build tool:** Vite `^8.4.5` (`package.json`, `vite.config.js`).
- **Node.js:** `26.x` Active LTS (`engines.node: "26.x"`).
- **Hospedagem:** Vercel estática (`vercel.json` com `"framework": "vite"`, `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`).

## Comandos
- `npm run dev` — servidor local com HMR.
- `npm run build` — gera bundle minificado e com hash em `dist/`.
- `npm run preview` — pré-visualiza a pasta `dist/` localmente.

## Assets Estáticos & Cache
- Arquivos em `public/` são copiados na raiz de `dist/`:
  - `/favicon.svg` — ícone vetorial unificado (dois cards ligados).
  - `/og-cover.jpg` — capa Open Graph / Twitter Card.
  - `/manifest.webmanifest` — PWA (`start_url: "/"`, ícone `/favicon.svg`).
- `vercel.json`:
  - `/assets/(.*)` → `public, max-age=31536000, immutable` (hash automático do Vite).
  - Headers de segurança globais: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (`geolocation=(self)`).

## Camadas de Código (`src/`)
| Pasta | Papel | Regra |
| :--- | :--- | :--- |
| `src/state/` | `constants.js` e `store.js` (`$`, `state`, `els`) | Sem lógica de negócio pesada; folha do grafo. |
| `src/utils/` | `sanitize.js`, `format.js`, `viewport.js` | Utilitários puros e helpers de UI/viewport. |
| `src/services/` | `db.js`, `zip.js`, `media.js` | I/O (IndexedDB, ZIP binário, APIs externas sob demanda). |
| `src/features/` | `board`, `threads`, `drag`, `composer`, `saved`, `reader`, `lightbox`, `backup`, `tour` | Cada arquivo concentra uma funcionalidade completa. |
| `src/ui/` | `shell.js` | Orquestração global (tema, confirmação, LGPD, cadeado, sidebar, abas, `renderAll`). |
| `src/styles/` | `index.css` + 10 parciais CSS | Importados via `src/main.js` na ordem fixa de cascata. |
| `src/main.js` | Entrada única | Importa `./styles/index.css`, liga eventos (`bindEvents`) e chama `init()`. |

## Cuidado com ES Modules (Hoisting)
- Existe interação mútua entre `features/board.js`, `features/threads.js`, `features/saved.js`, `features/reader.js`, `features/composer.js` e `ui/shell.js`.
- **Regra:** funções exportadas nesses módulos devem ser `function nome(...)` (hoisted), nunca `const nome = (...) =>`, para evitar erros de TDZ.
