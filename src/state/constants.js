// constantes de persistencia, paleta de cores das sequencias e icones SVG reutilizados
const STORAGE_KEY = 'cadernofeed_kanban_v2';
const THEME_KEY = 'cadernofeed_theme_v1';
const SIDEBAR_KEY = 'cadernofeed_sidebar_open_v1';
const TOUR_KEY = 'cardflow_tour_done_v1';
const WELCOME_DISMISSED_KEY = 'cardflow_welcome_dismissed_v1';
const BOARD_ZOOM_KEY = 'cardflow_board_zoom_cols_v1';
const LAST_BACKUP_KEY = 'cardflow_last_backup_v1';
const DB_NAME = 'CadernoFeedKanbanDB';
const STORE_NAME = 'state';
const STATE_RECORD_ID = 'main';

// paleta de 7 cores harmonizadas com Atlantic Ocean para diferenciar cada sequencia
const THREAD_PALETTE = [
  { name: 'Coral Oceânico', dark: '#f07167', light: '#d9534f' },
  { name: 'Turquesa', dark: '#4ecdc4', light: '#0f766e' },
  { name: 'Âmbar Areia', dark: '#f4a261', light: '#c26a1f' },
  { name: 'Azul Gelo', dark: '#7ec8e3', light: '#1d6f8c' },
  { name: 'Verde Algas', dark: '#52b788', light: '#1b7a52' },
  { name: 'Lavanda', dark: '#b39ddb', light: '#6d4c9f' },
  { name: 'Rosa Quartzo', dark: '#f48fb1', light: '#c2185b' },
];

// icones reutilizados nos botoes criados via js
const ICONS = {
  pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`,
  bookmark: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`,
  trash: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  more: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>`,
  grip: `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>`,
  chevron: `<svg class="sidebar-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
};


// filtros disponiveis no dropdown inteligente da busca (combinando tipo + conectados)
const SEARCH_FILTERS = [
  { key: 'nota', prefix: 'texto:', label: 'Texto', kind: 'type', aliases: ['texto', 'tex', 'txt', 'nota', 'notas'] },
  { key: 'letra', prefix: 'musica:', label: 'Música', kind: 'type', aliases: ['musica', 'mus', 'som', 'audio', 'playlist', 'letra', 'yt'] },
  { key: 'imagem', prefix: 'fotos:', label: 'Fotos / GIFs', kind: 'type', aliases: ['fotos', 'foto', 'fot', 'imagem', 'imagens', 'img', 'gif', 'gifs'] },
  { key: 'mapa', prefix: 'mapa:', label: 'Mapa', kind: 'type', aliases: ['mapa', 'map', 'local', 'endereco', 'lugar'] },
  { key: 'em_fio', prefix: 'conectados:', label: 'Conectados', kind: 'connected', aliases: ['conectados', 'con', 'fio', 'fios', 'sequencia', 'seq'] },
];

export {
  STORAGE_KEY,
  THEME_KEY,
  SIDEBAR_KEY,
  TOUR_KEY,
  WELCOME_DISMISSED_KEY,
  BOARD_ZOOM_KEY,
  LAST_BACKUP_KEY,
  DB_NAME,
  STORE_NAME,
  STATE_RECORD_ID,
  THREAD_PALETTE,
  SEARCH_FILTERS,
  ICONS,
};
