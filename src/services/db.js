// persistencia IndexedDB + fallback localStorage, normalizacao de dados e exemplos iniciais
import { STORAGE_KEY, LAST_BACKUP_KEY, DB_NAME, STORE_NAME, STATE_RECORD_ID, THREAD_PALETTE } from '../state/constants.js';
import { state, els } from '../state/store.js';
import { escapeHtml, generateId, sanitizeCoords, sanitizeId, sanitizeImagesList, sanitizeAudiosList } from '../utils/sanitize.js';
import { createCardSnapshot, formatDateShort, getPostSummary } from '../utils/format.js';
import { showToast } from '../utils/viewport.js';

// gera uma imagem svg simples pros cards de demonstracao nao dependerem de link externo
function createSampleCover(c1, c2, c3, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
    <defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}"/><stop offset="55%" stop-color="${c2}"/><stop offset="100%" stop-color="${c3}"/>
    </linearGradient></defs>
    <rect width="800" height="480" fill="url(#g)"/>
    <circle cx="610" cy="145" r="66" fill="#c8eef1" opacity="0.82"/>
    <path d="M0 345 Q200 280 420 335 T800 315 L800 480 L0 480 Z" fill="#143040" opacity="0.9"/>
    <path d="M0 400 Q260 350 530 390 T800 375 L800 480 L0 480 Z" fill="#091b27"/>
    <text x="42" y="438" fill="#f0f2ef" font-family="Segoe UI, sans-serif" font-size="22" opacity="0.88">${escapeHtml(label)}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// dados de exemplo carregados na primeira visita ou ao restaurar exemplos
function buildDemoState() {
  const now = Date.now();
  const min = 60 * 1000;
  const iso = (minsAgo) => new Date(now - minsAgo * min).toISOString();

  const posts = [
    {
      id: 'post_demo_1',
      tipo: 'nota',
      titulo: 'Resumo: Grafos (BFS vs DFS)',
      artista: '',
      youtubeUrl: '',
      endereco: '',
      conteudo: [
        '## Pontos principais',
        '- **BFS (Largura):** usa `Fila` e acha o menor caminho sem peso.',
        '- **DFS (Profundidade):** usa `Pilha` ou recursão para ciclos.',
        '- [x] Revisar complexidade `O(V + E)`',
        '- [ ] Resolver 3 exercícios antes da prova',
      ].join('\n'),
      descricao: '',
      imagens: [],
      criadoEm: iso(90),
      atualizadoEm: iso(90),
    },
    {
      id: 'post_demo_2',
      tipo: 'imagem',
      titulo: 'Esquema visual do estudo',
      artista: '',
      youtubeUrl: '',
      endereco: '',
      conteudo: '',
      descricao: 'Diagrama de referência para revisar antes da prova. Clique em **Detalhes** para ampliar.',
      imagens: [{ id: 'img_demo_1', dataUrl: createSampleCover('#091b27', '#254b58', '#53828c', 'Estudo · Grafos'), sizeBytes: 980 }],
      criadoEm: iso(72),
      atualizadoEm: iso(72),
    },
    {
      id: 'post_demo_3',
      tipo: 'imagem',
      titulo: 'Fim de tarde na janela',
      artista: '',
      youtubeUrl: '',
      endereco: '',
      conteudo: '',
      descricao: 'Pôr do sol bonito no fim do dia. Destrave **Ordem fixa** no topo para arrastar os cards na ordem que quiser.',
      imagens: [{ id: 'img_demo_2', dataUrl: createSampleCover('#091b27', '#254b58', '#f07167', 'Fim de tarde'), sizeBytes: 980 }],
      criadoEm: iso(34),
      atualizadoEm: iso(34),
    },
    {
      id: 'post_demo_4',
      tipo: 'letra',
      titulo: 'Horizonte de Fita',
      artista: 'Sinal Vermelho',
      youtubeUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
      endereco: '',
      conteudo: [
        'Entre um rascunho e outro o tempo escreve a estrada,',
        'cada linha liga aquilo que a gente não esqueceu.',
        'Mesmo no silêncio, uma frase bem guardada',
        'acende o caminho inteiro que o dia prometeu.',
      ].join('\n'),
      descricao: '',
      imagens: [],
      criadoEm: iso(18),
      atualizadoEm: iso(18),
    },
    {
      id: 'post_demo_5',
      tipo: 'nota',
      titulo: 'Checklist para sábado',
      artista: '',
      youtubeUrl: '',
      endereco: '',
      conteudo: [
        '- [x] Confirmar horário de entrada',
        '- [ ] Levar documento e carregador portátil',
        '- [ ] Separar garrafa de água',
      ].join('\n'),
      descricao: '',
      imagens: [],
      criadoEm: iso(180),
      atualizadoEm: iso(180),
    },
    {
      id: 'post_demo_6',
      tipo: 'mapa',
      titulo: 'Ponto de encontro',
      artista: '',
      youtubeUrl: '',
      endereco: 'Parque Ibirapuera, São Paulo',
      conteudo: 'Entrada próxima ao portão principal — dá para abrir a rota direto no Google Maps.',
      descricao: '',
      imagens: [],
      criadoEm: iso(165),
      atualizadoEm: iso(165),
    },
    {
      id: 'post_demo_7',
      tipo: 'nota',
      titulo: '',
      artista: '',
      youtubeUrl: '',
      endereco: '',
      conteudo: 'Nota rápida sem título — use o painel **à direita** para ver todas as sequências e guardados, ou o menu **⋮** no card para copiar, editar e apagar.',
      descricao: '',
      imagens: [],
      criadoEm: iso(240),
      atualizadoEm: iso(240),
    },
  ];

  const threads = [
    { id: 'thread_demo_1', cardIds: ['post_demo_1', 'post_demo_2'], colorIndex: 1, criadoEm: posts[0].criadoEm },
    { id: 'thread_demo_2', cardIds: ['post_demo_3', 'post_demo_4'], colorIndex: 0, criadoEm: posts[2].criadoEm },
    { id: 'thread_demo_3', cardIds: ['post_demo_5', 'post_demo_6'], colorIndex: 2, criadoEm: posts[4].criadoEm },
  ];

  const savedItems = [
    {
      id: 'saved_demo_1',
      titulo: 'Revisão de Grafos (BFS e DFS)',
      pinned: true,
      salvoEm: iso(60),
      sourceCardIds: ['post_demo_1', 'post_demo_2'],
      cards: [createCardSnapshot(posts[0]), createCardSnapshot(posts[1])],
      notas: [{ id: 'note_demo_1', texto: '- Refazer os **3 exercícios** de caminho mínimo antes da aula de quinta.', criadoEm: iso(45) }],
    },
    {
      id: 'saved_demo_2',
      titulo: 'Lembrete do passeio de sábado',
      pinned: false,
      salvoEm: iso(150),
      sourceCardIds: ['post_demo_5', 'post_demo_6'],
      cards: [createCardSnapshot(posts[4]), createCardSnapshot(posts[5])],
      notas: [],
    },
  ];

  return { posts, threads, savedItems, boardOrder: [] };
}

// persistencia local usando indexeddb (suporta imagens grandes) com fallback para localStorage
function openDatabase() {
  return new Promise((resolve) => {
    if (!('indexedDB' in window)) return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadPersistedState() {
  if (state.db) {
    try {
      const record = await new Promise((resolve, reject) => {
        const tx = state.db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(STATE_RECORD_ID);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (record && (Array.isArray(record.posts) || Array.isArray(record.savedItems))) {
        return record;
      }
    } catch {
      // tenta ler do localStorage se o indexeddb falhar
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && (Array.isArray(parsed.posts) || Array.isArray(parsed.savedItems))) {
      return parsed;
    }
  } catch {
    // ignora erro de parse
  }
  return null;
}

async function persistState() {
  const payload = {
    id: STATE_RECORD_ID,
    schemaVersion: 4,
    posts: state.posts,
    threads: state.threads,
    savedItems: state.savedItems,
    trash: state.trash,
    sortOrder: state.sortOrder,
    boardOrder: state.boardOrder,
  };

  if (state.db) {
    try {
      await new Promise((resolve, reject) => {
        const tx = state.db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      updateStorageStats();
      return;
    } catch {
      // se falhar, tenta no localStorage
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    showToast('Espaço local quase cheio — use imagens um pouco menores.');
  }
  updateStorageStats();
}


// garante que cada card/sequencia/guardado tenha todos os campos esperados
function normalizePost(raw) {
  const tipo = ['nota', 'letra', 'imagem', 'mapa'].includes(raw?.tipo) ? raw.tipo : 'nota';
  return {
    id: sanitizeId(raw?.id, 'post'),
    tipo,
    titulo: String(raw?.titulo || ''),
    artista: String(raw?.artista || ''),
    youtubeUrl: String(raw?.youtubeUrl || ''),
    endereco: String(raw?.endereco || ''),
    coordenadas: sanitizeCoords(raw?.coordenadas),
    conteudo: String(raw?.conteudo || ''),
    descricao: String(raw?.descricao || ''),
    imagens: sanitizeImagesList(raw?.imagens),
    audios: sanitizeAudiosList(raw?.audios),
    criadoEm: raw?.criadoEm || new Date().toISOString(),
    atualizadoEm: raw?.atualizadoEm || raw?.criadoEm || new Date().toISOString(),
  };
}

function normalizeThread(raw, fallbackColorIndex = 0) {
  const colorIndex =
    typeof raw?.colorIndex === 'number' && Number.isFinite(raw.colorIndex)
      ? Math.abs(Math.floor(raw.colorIndex)) % THREAD_PALETTE.length
      : fallbackColorIndex % THREAD_PALETTE.length;
  return {
    id: sanitizeId(raw?.id, 'thread'),
    cardIds: Array.isArray(raw?.cardIds) ? [...new Set(raw.cardIds.filter(Boolean).map((id) => sanitizeId(id, 'post')))] : [],
    colorIndex,
    customOrder: Boolean(raw?.customOrder),
    criadoEm: raw?.criadoEm || new Date().toISOString(),
  };
}

function normalizeSavedItem(raw) {
  const cards = Array.isArray(raw?.cards) ? raw.cards.map(normalizePost) : [];
  const notas = Array.isArray(raw?.notas)
    ? raw.notas
        .filter((n) => n && n.texto)
        .map((n) => ({
          id: sanitizeId(n.id, 'note'),
          texto: String(n.texto),
          criadoEm: n.criadoEm || new Date().toISOString(),
        }))
    : [];
  return {
    id: raw?.id || generateId('saved'),
    titulo: raw?.titulo || getPostSummary(cards[0]) || 'Item guardado',
    pinned: Boolean(raw?.pinned),
    salvoEm: raw?.salvoEm || raw?.criadoEm || new Date().toISOString(),
    sourceCardIds: Array.isArray(raw?.sourceCardIds)
      ? [...new Set(raw.sourceCardIds.filter(Boolean))]
      : cards.map((c) => c.id),
    cards,
    notas,
  };
}

function normalizeTrashEntry(raw) {
  if (!raw || !raw.item) return null;
  const kind = raw.kind === 'saved' ? 'saved' : 'post';
  const item = kind === 'saved' ? normalizeSavedItem(raw.item) : normalizePost(raw.item);
  return {
    id: sanitizeId(raw.id, 'trash'),
    kind,
    item,
    deletedAt: raw.deletedAt || new Date().toISOString(),
    prevBoardIndex: typeof raw.prevBoardIndex === 'number' ? raw.prevBoardIndex : -1,
    prevSavedIndex: typeof raw.prevSavedIndex === 'number' ? raw.prevSavedIndex : -1,
    prevThreadSnapshots: Array.isArray(raw.prevThreadSnapshots)
      ? raw.prevThreadSnapshots.map((t, idx) => normalizeThread(t, idx))
      : [],
  };
}

// converte backups de versoes antigas do app para o formato atual sem perder dados
function migrateLoadedState(saved) {
  if (saved.schemaVersion === 4 && Array.isArray(saved.savedItems)) {
    const threads = (saved.threads || []).map((t, idx) => normalizeThread(t, idx));
    const needsColorBackfill = (saved.threads || []).some((t) => typeof t?.colorIndex !== 'number');
    const trash = Array.isArray(saved.trash) ? saved.trash.map(normalizeTrashEntry).filter(Boolean) : [];
    return {
      posts: (saved.posts || []).map(normalizePost),
      threads,
      savedItems: (saved.savedItems || []).map(normalizeSavedItem),
      trash,
      boardOrder: Array.isArray(saved.boardOrder) ? saved.boardOrder : [],
      migrated: needsColorBackfill,
    };
  }

  const rawPosts = Array.isArray(saved.posts) ? saved.posts : [];
  const posts = rawPosts.map(normalizePost);
  const postMap = new Map(posts.map((p) => [p.id, p]));
  const threads = [];
  const savedItems = [];

  const salvarSnapshotAntigo = (ids, flowMood, reflexoes, dataFallback) => {
    const chain = ids
      .map((id) => flowMood?.snapshots?.[id] || postMap.get(id))
      .filter(Boolean)
      .sort((a, b) => new Date(a.criadoEm) - new Date(b.criadoEm));
    if (!chain.length) return;
    savedItems.push(
      normalizeSavedItem({
        titulo: getPostSummary(chain[0]) || 'Item guardado',
        salvoEm: flowMood?.overall?.seladoEm || dataFallback || new Date().toISOString(),
        sourceCardIds: ids,
        cards: chain.map(createCardSnapshot),
        notas: (reflexoes || []).map((r) => ({
          id: r.id || generateId('note'),
          texto: r.texto || '',
          criadoEm: r.criadoEm || new Date().toISOString(),
        })),
      })
    );
  };

  if (Array.isArray(saved.threads)) {
    saved.threads.forEach((rawTh, idx) => {
      const validIds = (rawTh.cardIds || []).filter((id) => postMap.has(id));
      if (validIds.length >= 2) {
        threads.push(normalizeThread({ id: rawTh.id, cardIds: validIds, criadoEm: rawTh.criadoEm }, idx));
      }
      if (rawTh.flowMood?.overall || rawTh.reflexoes?.length) {
        salvarSnapshotAntigo(validIds, rawTh.flowMood, rawTh.reflexoes, rawTh.criadoEm);
      }
    });
  } else {
    const used = new Set();
    rawPosts.forEach((raw) => {
      const linkIds = Object.values(raw?.flowLinks || {}).filter((id) => id && postMap.has(id));
      const allIds = [raw.id, ...linkIds].filter((id) => postMap.has(id) && !used.has(id));
      if (allIds.length >= 2) {
        allIds.forEach((id) => used.add(id));
        threads.push(normalizeThread({ cardIds: allIds, criadoEm: raw.criadoEm }, threads.length));
      }
      if (raw?.flowMood?.overall || raw?.reflexoes?.length) {
        const ids = [raw.id, ...linkIds].filter((id) => postMap.has(id));
        salvarSnapshotAntigo(ids, raw.flowMood, raw.reflexoes, raw.criadoEm);
      }
    });
  }

  return { posts, threads, savedItems, trash: [], boardOrder: [], migrated: true };
}

function updateStorageStats() {
  const p = state.posts.length;
  const s = state.savedItems.length;
  const t = state.trash.length;
  els.storageStats.textContent =
    s > 0
      ? `${p} no quadro · ${s} ${s === 1 ? 'guardado' : 'guardados'}`
      : `${p} ${p === 1 ? 'card' : 'cards'}`;
  els.savedNavCount.textContent = String(s);
  els.savedNavCount.classList.toggle('hidden', s === 0);
  if (els.trashMenuCount) {
    els.trashMenuCount.textContent = String(t);
    els.trashMenuCount.classList.toggle('hidden', t === 0);
  }
}


async function updateStorageEstimate() {
  let detail = 'Seus dados ficam privados no dispositivo';
  try {
    if (navigator.storage?.estimate) {
      const { usage } = await navigator.storage.estimate();
      if (typeof usage === 'number' && usage >= 0) {
        const mb = usage / (1024 * 1024);
        detail =
          mb < 0.1
            ? `${Math.max(1, Math.round(usage / 1024))} KB usados neste navegador`
            : `${mb.toFixed(1).replace('.', ',')} MB usados neste navegador`;
      }
    }
  } catch {
    // mantem texto padrao
  }

  let backupInfo = 'Nenhum backup .zip salvo ainda';
  try {
    const lastIso = localStorage.getItem(LAST_BACKUP_KEY);
    if (lastIso && !Number.isNaN(new Date(lastIso).getTime())) {
      backupInfo = `Último backup .zip: ${formatDateShort(lastIso)}`;
    }
  } catch {
    // ignora erro de localStorage
  }

  els.moreMenuStorageInfo.innerHTML = `<strong>100% salvo neste navegador</strong><span>${escapeHtml(detail)}</span><span class="more-menu-backup-note">${escapeHtml(backupInfo)}</span>`;
}


export {
  createSampleCover,
  buildDemoState,
  openDatabase,
  loadPersistedState,
  persistState,
  normalizePost,
  normalizeThread,
  normalizeSavedItem,
  normalizeTrashEntry,
  migrateLoadedState,
  updateStorageStats,
  updateStorageEstimate,
};
