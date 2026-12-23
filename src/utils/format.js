// formatacao de Markdown, datas e resumos dos cards
import { SEARCH_FILTERS } from '../state/constants.js';
import { escapeHtml, normalizeSearchText, sanitizeCoords } from './sanitize.js';

// formatacao basica de texto (negrito, italico, lista, checklist) convertida em html seguro
function formatInlineMd(escapedLine) {
  return escapedLine
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
}

function hasMarkdownBlockSyntax(raw) {
  if (!raw) return false;
  return /(^|\n)\s*(#{1,3}\s+|[-*]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s+)|\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~|\*[^*\n]+\*/.test(
    raw
  );
}

// le linha por linha e monta titulos, listas e checkboxes (escapa html antes para evitar xss)
function renderMarkdownHtml(raw, options = {}) {
  const { interactivePostId = null } = options || {};
  const lines = String(raw || '').split('\n');
  const out = [];
  let listType = null;

  const closeList = () => {
    if (listType === 'ul' || listType === 'check') out.push('</ul>');
    else if (listType === 'ol') out.push('</ol>');
    listType = null;
  };

  lines.forEach((rawLine, lineIdx) => {
    if (!rawLine.trim()) {
      closeList();
      return;
    }

    const checkMatch = rawLine.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (checkMatch) {
      if (listType !== 'check') {
        closeList();
        out.push('<ul class="md-checklist">');
        listType = 'check';
      }
      const checked = checkMatch[1].toLowerCase() === 'x';
      const attrs = interactivePostId
        ? `data-md-check-post="${interactivePostId}" data-md-line="${lineIdx}"`
        : 'disabled';
      out.push(
        `<li class="md-check-item ${checked ? 'is-checked' : ''}" data-stop-card="1">` +
          `<input type="checkbox" class="md-check-box" ${checked ? 'checked' : ''} ${attrs} aria-label="Marcar item"/>` +
          `<span class="md-check-label">${formatInlineMd(escapeHtml(checkMatch[2]))}</span></li>`
      );
      return;
    }

    const ulMatch = rawLine.match(/^\s*[-*]\s+(.*)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        out.push('<ul>');
        listType = 'ul';
      }
      out.push(`<li>${formatInlineMd(escapeHtml(ulMatch[1]))}</li>`);
      return;
    }

    const olMatch = rawLine.match(/^\s*\d+\.\s+(.*)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        out.push('<ol>');
        listType = 'ol';
      }
      out.push(`<li>${formatInlineMd(escapeHtml(olMatch[1]))}</li>`);
      return;
    }

    closeList();

    const hMatch = rawLine.match(/^\s*(#{1,3})\s+(.*)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      out.push(`<h${level}>${formatInlineMd(escapeHtml(hMatch[2]))}</h${level}>`);
      return;
    }

    const quoteMatch = rawLine.match(/^\s*>\s+(.*)$/);
    if (quoteMatch) {
      out.push(`<blockquote>${formatInlineMd(escapeHtml(quoteMatch[1]))}</blockquote>`);
      return;
    }

    out.push(`<p>${formatInlineMd(escapeHtml(rawLine))}</p>`);
  });

  closeList();
  return out.join('');
}

// insere os simbolos de formatacao no texto selecionado do textarea
function applyMarkdownToolbarAction(textarea, action) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  const value = textarea.value;
  const selected = value.slice(start, end);

  const inlineWraps = {
    bold: { wrap: '**', sample: 'texto' },
    italic: { wrap: '*', sample: 'texto' },
    code: { wrap: '`', sample: 'destaque' },
  };

  let replacement = '';
  let selStart = start;
  let selEnd = start;

  if (inlineWraps[action]) {
    const { wrap, sample } = inlineWraps[action];
    const inner = selected || sample;
    replacement = `${wrap}${inner}${wrap}`;
    selStart = start + wrap.length;
    selEnd = selStart + inner.length;
  } else {
    const prefix = action === 'heading' ? '## ' : action === 'ul' ? '- ' : '- [ ] ';
    const lead = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    if (selected) {
      replacement = lead + selected.split('\n').map((l) => `${prefix}${l}`).join('\n');
      selStart = start + lead.length;
      selEnd = start + replacement.length;
    } else {
      const sample = action === 'heading' ? 'Título' : action === 'ul' ? 'Item' : 'Tarefa';
      replacement = `${lead}${prefix}${sample}`;
      selStart = start + lead.length + prefix.length;
      selEnd = selStart + sample.length;
    }
  }

  textarea.value = value.slice(0, start) + replacement + value.slice(end);
  textarea.focus();
  textarea.setSelectionRange(selStart, selEnd);
}


// formatacao de datas
const formatDateShort = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const formatDateFull = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const formatDateDayOnly = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

const formatTimeOnly = (iso) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function getDateSearchTokens(iso) {
  const d = new Date(iso);
  const monthLong = d.toLocaleDateString('pt-BR', { month: 'long' });
  const monthShort = d.toLocaleDateString('pt-BR', { month: 'short' });
  return `${formatDateFull(iso)} ${formatDateShort(iso)} ${monthLong} ${monthShort} ${d.getFullYear()}`;
}


function getTypeLabel(tipo) {
  const map = { letra: 'Música', imagem: 'Imagem', mapa: 'Mapa', nota: 'Texto' };
  return map[tipo] || 'Texto';
}

function stripMdPlain(str) {
  return String(str || '')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^\s*[-*]\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/[*`~]/g, '')
    .trim();
}

function getPostSummary(post) {
  if (!post) return '';
  if (post.tipo === 'letra') {
    const pair = [post.artista, post.titulo].filter(Boolean).join(' — ');
    if (pair) return pair;
  }
  if (post.tipo === 'mapa' && (post.titulo || post.endereco)) {
    return post.titulo || post.endereco;
  }
  if (post.titulo) return post.titulo;
  const raw = (post.tipo === 'imagem' ? post.descricao : post.conteudo) || '';
  const firstLine = stripMdPlain(raw).split('\n').find((l) => l.trim()) || '';
  if (firstLine) return firstLine.length > 52 ? `${firstLine.slice(0, 52)}…` : firstLine;
  if (post.audios?.length) {
    return post.audios.length === 1
      ? post.audios[0].name
      : `Playlist (${post.audios.length} músicas)`;
  }
  if (post.imagens?.length) {
    return `${post.imagens.length} ${post.imagens.length === 1 ? 'imagem' : 'imagens'}`;
  }
  return getTypeLabel(post.tipo);
}

// tira uma copia congelada do card para salvar na aba Guardados
function createCardSnapshot(post) {
  return {
    id: post.id,
    tipo: post.tipo,
    titulo: post.titulo || '',
    artista: post.artista || '',
    conteudo: post.conteudo || '',
    descricao: post.descricao || '',
    endereco: post.endereco || '',
    coordenadas: sanitizeCoords(post.coordenadas),
    youtubeUrl: post.youtubeUrl || '',
    imagens: (post.imagens || []).map((img) => ({ ...img })),
    audios: (post.audios || []).map((a) => ({ ...a })),
    criadoEm: post.criadoEm,
  };
}

// extrai o id de 11 caracteres de qualquer link comum do youtube
function extractYouTubeId(url) {
  if (!url) return null;
  const match = String(url)
    .trim()
    .match(/(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

// formata segundos de audio em mm:ss (ex: 84 -> 01:24)
function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// identifica se o usuario digitou um filtro direto (ex: "fotos: praia") ou esta digitando um prefixo ("/fot", "mus")
function matchSearchFilterSuggestions(rawInput, activeView = 'board') {
  const available = SEARCH_FILTERS.filter((f) => activeView === 'board' || f.kind === 'type');
  const trimmed = String(rawInput || '').trim();
  if (!trimmed || trimmed === '/') {
    return { mode: trimmed === '/' ? 'slash' : 'all', matches: available, directFilter: null, restQuery: '' };
  }

  // verifica se ja digitou "prefixo:" completo no inicio (ex: "fotos: praia" ou "musica:")
  const colonMatch = trimmed.match(/^\/?([a-zA-ZÀ-ÿ]+):\s*(.*)$/);
  if (colonMatch) {
    const token = normalizeSearchText(colonMatch[1]);
    const found = available.find((f) => f.aliases.includes(token));
    if (found) {
      return { mode: 'direct', matches: [found], directFilter: found, restQuery: colonMatch[2] || '' };
    }
  }

  // sugere filtros quando comeca com "/" ou bate com o inicio de algum apelido (ex: "fot", "mus", "map")
  const hasSlash = trimmed.startsWith('/');
  const cleanToken = normalizeSearchText(hasSlash ? trimmed.slice(1) : trimmed);
  if (!cleanToken) {
    return { mode: 'slash', matches: available, directFilter: null, restQuery: '' };
  }
  if (!hasSlash && cleanToken.includes(' ')) {
    return { mode: 'text', matches: [], directFilter: null, restQuery: trimmed };
  }

  const matches = available.filter(
    (f) => f.aliases.some((alias) => alias.startsWith(cleanToken)) || normalizeSearchText(f.label).startsWith(cleanToken)
  );
  return { mode: hasSlash ? 'slash' : matches.length ? 'prefix' : 'text', matches, directFilter: null, restQuery: trimmed };
}


function toDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDateKey(key, includeYear = false) {
  if (!key) return '';
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(
    'pt-BR',
    includeYear ? { day: '2-digit', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short' }
  );
}

export {
  formatInlineMd,
  hasMarkdownBlockSyntax,
  renderMarkdownHtml,
  applyMarkdownToolbarAction,
  formatDateShort,
  formatDateFull,
  formatDateDayOnly,
  formatTimeOnly,
  getDateSearchTokens,
  getTypeLabel,
  stripMdPlain,
  getPostSummary,
  createCardSnapshot,
  extractYouTubeId,
  formatAudioTime,
  matchSearchFilterSuggestions,
  toDateKey,
  formatShortDateKey,
};
