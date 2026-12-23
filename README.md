
# CardFlow
Para testar projeto -> https://cardflow-beige.vercel.app/

![CardFlow](./og-cover.jpg)

Mural visual **100% local no navegador** para criar cards (texto, música, imagem e mapa), ligá-los em sequências por data e guardar cópias permanentes — sem login, sem servidor e com backup completo em `.zip`.

---

## Funcionalidades

- **Cards no Quadro:**
  - **Texto:** negrito, itálico, títulos, listas, destaque e checklists clicáveis direto no card.
  - **Música:** banda, letra com formatação, prévia ao colar link do YouTube e player sem cookies (`youtube-nocookie.com`).
  - **Imagem:** até 4 fotos por card com compressão automática, `Ctrl+V`, arrastar arquivo e modal de detalhes.
  - **Mapa:** busca de endereço, prévia ao vivo e mapa interativo clicável (OpenFreeMap) + link para Google Maps.
- **Sequências visuais:** arraste cards para a box de ligações na ordem desejada (`1 → 2 → 3`), escolha entre **7 cores** e navegue pelas curvas SVG dinâmicas.
- **Experiência Mobile:** botão central com gesto (`←` criar card / `→` criar ligações), leitor em tela cheia com swipe e setas, gaveta puxável de comentários nos Guardados e suporte ao botão Voltar do celular.
- **Ordem livre ou travada:** cadeado no topo alterna entre ordem fixa e reorganização por Drag & Drop (ou setas no touch).
- **Guardados:** arquiva cópias independentes com título, fixar no topo, renomear e anotações datadas (mantidas mesmo se o card original for apagado).
- **Backup `.zip` nativo:** exporta `data.json`, imagens reais (`imagens/`) e textos em Markdown (`listagem-md/`); importa mesclando ou substituindo tudo.
- **Temas & Tutorial:** paleta *Atlantic Ocean* (escuro/claro) e tour guiado passo a passo.

---

## Tecnologias

| Camada | Uso no projeto |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Grid, Flexbox, Custom Properties) e JavaScript ES2022 puro (sem frameworks ou build). |
| **Armazenamento** | IndexedDB com fallback para `localStorage` + `StorageManager API`. |
| **Backup ZIP** | Motor próprio em `zip.js` (`DataView`, `Uint8Array`, CRC32, `DecompressionStream`). |
| **Gráficos & Mídia** | SVG DOM + `ResizeObserver` (linhas), `<canvas>` (compressão de imagem), Clipboard e Drag & Drop API. |
| **Mapas (sob demanda)** | MapLibre GL JS + OpenFreeMap (sem chave/cookies), Photon (busca de endereço) e Google Maps Embed. |
| **Vídeo (sob demanda)** | YouTube Privacy-Enhanced (`youtube-nocookie.com`) + noEmbed (título na prévia). |
| **Hospedagem & Segurança** | Vercel (`vercel.json` com headers HTTP), sanitização contra XSS, proteção Zip Slip/Zip Bomb e PWA. |

---

## Estrutura

```text
├── index.html             # Interface, modais, Open Graph e tour guiado
├── styles.css             # Tema Atlantic Ocean (escuro/claro) e layout responsivo
├── app.js                 # Estado, IndexedDB, sequências SVG, prévias e eventos
├── zip.js                 # Leitura e geração de arquivos .zip sem dependências
├── favicon.svg            # Ícone vetorial
├── og-cover.jpg           # Capa de compartilhamento
├── manifest.webmanifest   # Manifesto PWA
└── vercel.json            # Headers de segurança e cache estático
```

---

## Privacidade & LGPD

- **Sem coleta de dados:** nenhum dado sai do seu navegador para servidores do CardFlow (sem conta, analytics ou cookies próprios).
- **Serviços externos opcionais:** OpenFreeMap, Photon, Google Maps, YouTube (`youtube-nocookie.com`) e geolocalização só são acionados quando você usa esses recursos.
- **Controle total (Art. 18):** exporte seus dados em `.zip`, edite qualquer card ou apague tudo direto pelo menu `⋮ → Privacidade & LGPD`.
