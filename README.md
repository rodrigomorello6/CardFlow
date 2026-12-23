
# CardFlow
Para testar projeto -> https://cardflow-beige.vercel.app/

![CardFlow](./public/og-cover.jpg)

Mural visual **100% local no navegador** para criar cards (texto, música, imagem e mapa), ligá-los em sequências por data e guardar cópias permanentes — sem login, sem servidor e com backup completo em `.zip`.

---

## Funcionalidades

- **Cards no Quadro:**
  - **Texto:** negrito, itálico, títulos, listas, destaque e checklists clicáveis direto no card.
  - **Música:** banda, letra com formatação, prévia ao colar link do YouTube e player sem cookies (`youtube-nocookie.com`).
  - **Imagem:** até 4 fotos por card com compressão automática, `Ctrl+V`, arrastar arquivo e modal de detalhes.
  - **Mapa:** busca de endereço, prévia ao vivo e mapa interativo clicável (OpenFreeMap) + link para Google Maps.
- **Sequências visuais:** arraste cards para a box de ligações na ordem desejada (`1 → 2 → 3`), escolha entre **7 cores** e navegue pelas curvas SVG dinâmicas.
- **Experiência Mobile & Tablet:** botão central com gesto (`←` criar card / `→` criar ligações), zoom por pinça no Quadro e nas fotos, leitor em tela cheia com swipe e setas, gaveta puxável de comentários nos Guardados, modo paisagem dedicado e suporte ao botão Voltar do celular.
- **Ordem livre ou travada:** cadeado no topo alterna entre ordem fixa e reorganização por Pointer Events + animação FLIP com prévia de espaço vazio (ou setas no touch).
- **Guardados:** arquiva cópias independentes com título, calendário responsivo por dia/período, borda destacada nos itens fixados, renomear e anotações datadas (mantidas mesmo se o card original for apagado).
- **Backup `.zip` nativo:** exporta `data.json`, imagens reais (`imagens/`) e textos em Markdown (`listagem-md/`); importa mesclando ou substituindo tudo.
- **Temas & Tutorial:** paleta *Atlantic Ocean* (escuro/claro) e tour guiado passo a passo.

---

## Tecnologias

| Camada | Uso no projeto |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 modular (Grid, Flexbox, Custom Properties) e JavaScript ES Modules puro (sem framework visual). |
| **Build & Bundler** | Vite 8 + Node.js 26 LTS (empacotamento, minificação e *cache-busting* automático para Vercel). |
| **Armazenamento** | IndexedDB com fallback para `localStorage` + `StorageManager API`. |
| **Backup ZIP** | Motor próprio em `src/services/zip.js` (`DataView`, `Uint8Array`, CRC32, `DecompressionStream`). |
| **Gráficos & Mídia** | SVG DOM + `ResizeObserver` (linhas), `<canvas>` (compressão de imagem), Pointer Events (drag FLIP) e Touch Pinch-to-Zoom. |
| **Mapas (sob demanda)** | MapLibre GL JS + OpenFreeMap (sem chave/cookies), Photon (busca de endereço) e Google Maps Embed. |
| **Vídeo (sob demanda)** | YouTube Privacy-Enhanced (`youtube-nocookie.com`) + noEmbed (título na prévia). |
| **Hospedagem & Segurança** | Vercel (`vercel.json` com headers HTTP), sanitização contra XSS, proteção Zip Slip/Zip Bomb e PWA. |

---

## Estrutura

```text
├── index.html             # Interface, modais, Open Graph e tour guiado
├── package.json           # Scripts Vite 8 e runtime Node.js 26 LTS
├── vite.config.js         # Configuração do build estático
├── vercel.json            # Headers de segurança e cache imutável de assets
├── AGENTS.md              # Instruções Spec-Driven para agentes de IA
├── specs/                 # Documentação Spec-Driven (INDEX.md + 6 specs por domínio)
├── public/                # favicon.svg, og-cover.jpg e manifest.webmanifest
└── src/
    ├── main.js            # Ponto de entrada, eventos e inicialização
    ├── state/             # constants.js e store.js (estado e referências DOM)
    ├── services/          # db.js (IndexedDB), zip.js e media.js (YouTube/Mapas)
    ├── utils/             # sanitize.js, format.js (Markdown/datas) e viewport.js
    ├── features/          # board, drag, composer, saved, reader, lightbox, backup, tour, threads
    ├── ui/                # shell.js (tema, cadeado, sidebar, LGPD e modais)
    └── styles/            # CSS modular (tokens, layout, board, dock, saved, modals, responsive)
```

---

## Privacidade & LGPD

- **Sem coleta de dados:** nenhum dado sai do seu navegador para servidores do CardFlow (sem conta, analytics ou cookies próprios).
- **Serviços externos opcionais:** OpenFreeMap, Photon, Google Maps, YouTube (`youtube-nocookie.com`) e geolocalização só são acionados quando você usa esses recursos.
- **Controle total (Art. 18):** exporte seus dados em `.zip`, edite qualquer card ou apague tudo direto pelo menu `⋮ → Privacidade & LGPD`.
