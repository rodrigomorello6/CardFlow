
# CardFlow
Para testar projeto -> https://cardflow-beige.vercel.app/

![CardFlow](./public/og-cover.jpg)

Mural visual **100% local no navegador** para criar cards (texto, música, imagem e mapa), ligá-los em sequências por data e guardar cópias permanentes — sem login, sem servidor e com backup completo em `.zip`.

---

## Funcionalidades

- **Cards no Quadro:**
  - **Texto:** negrito, itálico, títulos, listas, destaque e checklists clicáveis direto no card.
  - **Música:** banda, letra com formatação, **player de playlist de áudio local** (MP3, WAV, OGG, M4A com controles `< ▶ >`, barra de progresso, volume e lista de faixas offline), além de prévia e player do YouTube sem cookies (`youtube-nocookie.com`).
  - **Imagem:** até 4 fotos ou **GIFs animados** por card com compressão automática (preservando animação de GIF), `Ctrl+V`, arrastar arquivo e modal de detalhes com zoom.
  - **Mapa:** busca de endereço, prévia ao vivo e mapa interativo clicável (OpenFreeMap) + link para Google Maps.
- **Busca inteligente (`/` ou `Ctrl+K`):** barra limpa com dropdown de parâmetros (`texto:`, `musica:`, `fotos:`, `mapa:`, `conectados:`) combináveis em chips removíveis, além de busca pelo nome das faixas de áudio.
- **Sequências visuais com miniaturas:** arraste cards para a box de ligações e veja miniaturas em ordem (`Miniatura 1 → Miniatura 2 → Miniatura 3`) com `×` individual, escolha entre **7 cores** e navegue pelas curvas SVG dinâmicas.
- **Experiência Mobile & Tablet:** botão central com gesto (`←` criar card / `→` criar ligações), zoom por pinça no Quadro e nas fotos, leitor em tela cheia com swipe e setas, gaveta puxável de comentários nos Guardados, modo paisagem dedicado e suporte ao botão Voltar do celular.
- **Ordem livre ou travada:** cadeado no topo alterna entre ordem fixa e reorganização por Pointer Events + animação FLIP com prévia de espaço vazio (ou setas no touch).
- **Guardados:** arquiva cópias independentes com título, calendário responsivo por dia/período, borda destacada nos itens fixados, renomear e anotações datadas (mantidas mesmo se o card original for apagado).
- **Lixeira dedicada & Desfazer:** itens excluídos vão para a página `⋮ → Lixeira` (com prévia completa dos cards, busca/filtro, opção de **Desfazer** por 5s, espaço em KB/MB, restauração ou destruição definitiva).
- **Backup `.zip` nativo:** exporta `data.json`, fotos/GIFs reais (`imagens/`), faixas de áudio (`audios/`) e textos em Markdown (`listagem-md/`), com registro da data do último backup; importa mesclando ou substituindo tudo.
- **Temas, Acessibilidade & Tutorial:** paleta *Atlantic Ocean* (escuro/claro), fontes nativas (zero conexões externas ao abrir), foco visível via teclado (`:focus-visible`) e tour guiado adaptativo de 11 passos.

---

## Tecnologias

| Camada | Uso no projeto |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 modular (Grid, Flexbox, Custom Properties) e JavaScript ES Modules puro (sem framework visual). |
| **Build & Testes** | Vite 8 + Vitest 5 + Node.js 26 LTS (empacotamento, *cache-busting* e testes unitários de ZIP, XSS e filtros). |
| **Armazenamento** | IndexedDB com fallback para `localStorage` + `StorageManager API`. |
| **Backup ZIP** | Motor próprio em `src/services/zip.js` (`DataView`, `Uint8Array`, CRC32, `DecompressionStream`). |
| **Gráficos & Mídia** | SVG DOM + `ResizeObserver` (linhas), HTML5 Audio API off-DOM (playlist), `<canvas>` (compressão), GIF nativo, Pointer Events (drag FLIP) e Pinch-to-Zoom. |
| **Mapas (sob demanda)** | `maplibre-gl` empacotado sob demanda no Vite (sem CDN externa) + OpenFreeMap (sem chave/cookies), Photon (busca de endereço) e Google Maps Embed. |
| **Vídeo (sob demanda)** | YouTube Privacy-Enhanced (`youtube-nocookie.com`) + noEmbed (título na prévia). |
| **Hospedagem & Segurança** | Vercel (`vercel.json` com `Content-Security-Policy` e headers HTTP), sanitização contra XSS, proteção Zip Slip/Zip Bomb e PWA. |

---

## Estrutura

```text
├── index.html             # Interface, modais, Open Graph e tour guiado
├── package.json           # Scripts Vite 8, Vitest 5 e runtime Node.js 26 LTS
├── vite.config.js         # Configuração do build estático
├── vercel.json            # Headers de segurança e cache imutável de assets
├── LICENSE                # Licença PolyForm Noncommercial 1.0.0
├── AGENTS.md              # Instruções Spec-Driven para agentes de IA
├── specs/                 # Documentação Spec-Driven (INDEX.md + 6 specs por domínio)
├── tests/                 # Testes unitários Vitest 5 (zip, sanitize, format)
├── public/                # favicon.svg, og-cover.jpg e manifest.webmanifest
└── src/
    ├── main.js            # Ponto de entrada, eventos e inicialização
    ├── state/             # constants.js e store.js (estado e referências DOM)
    ├── services/          # db.js, zip.js, media.js e audioPlayer.js
    ├── utils/             # sanitize.js, format.js (Markdown/datas/filtros) e viewport.js
    ├── features/          # board, drag, composer, saved, reader, lightbox, backup, tour, threads, trash
    ├── ui/                # shell.js (tema, cadeado, sidebar, LGPD e modais)
    └── styles/            # CSS modular (tokens, layout, board, media, dock, saved, modals, responsive)
```

---

## Privacidade & LGPD

- **Zero conexões ao abrir & sem coleta:** fontes nativas do sistema, zero conta, zero analytics e zero cookies próprios — nenhum dado sai do navegador para servidores do CardFlow.
- **Serviços externos opcionais:** OpenFreeMap, Photon/Nominatim, Google Maps, YouTube (`youtube-nocookie.com`), noEmbed e geolocalização só são acionados quando você usa esses recursos.
- **Controle total (Art. 18):** exporte seus dados em `.zip`, gerencie ou esvazie a página da Lixeira (`⋮ → Lixeira`), edite qualquer card ou apague tudo direto pelo menu `⋮ → Privacidade & LGPD`.

---

## Licença

Distribuído sob a licença **PolyForm Noncommercial 1.0.0** (`Copyright (c) 2026 Rodrigo Morello Junior` — [github.com/rodrigomorello6/cardflow](https://github.com/rodrigomorello6/cardflow)).

Uso pessoal, educacional e de portfólio permitido mediante créditos; **uso comercial proibido** sem autorização expressa do autor. Veja [LICENSE](./LICENSE) para os termos completos.
