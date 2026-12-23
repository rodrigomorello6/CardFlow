// funcoes de sanitizacao, ids seguros, cores e compressao de imagens
// valida latitude e longitude opcionais para manter compatibilidade com cards antigos
function sanitizeCoords(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

// limpa identificadores recebidos de backups para impedir injecao em atributos html
function sanitizeId(raw, prefix = 'id') {
  const clean = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return clean || generateId(prefix);
}

// valida dataUrl de imagem (bloqueia protocolos perigosos e scripts dentro de svg importado)
function sanitizeImageDataUrl(raw) {
  const str = String(raw || '').trim();
  if (!/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(str)) return '';
  if (/["'<>]/.test(str)) return '';
  if (/^data:image\/svg\+xml/i.test(str)) {
    let decoded = str;
    try {
      decoded = decodeURIComponent(str);
    } catch {
      // mantem texto original se nao for url-encoded
    }
    if (/<script|on\w+\s*=|javascript:/i.test(decoded)) return '';
  }
  return str;
}

function sanitizeImagesList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .slice(0, 4)
    .map((img) => {
      const safeUrl = sanitizeImageDataUrl(img?.dataUrl);
      if (!safeUrl) return null;
      return {
        id: sanitizeId(img?.id, 'img'),
        dataUrl: safeUrl,
        sizeBytes: Number.isFinite(Number(img?.sizeBytes)) ? Number(img.sizeBytes) : 0,
      };
    })
    .filter(Boolean);
}


// utilitarios gerais
function generateId(prefix = 'id') {
  if (crypto && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeSearchText(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// valida dataUrl de audio local permitindo apenas formatos seguros suportados pelo navegador
function sanitizeAudioDataUrl(raw) {
  const str = String(raw || '').trim();
  if (!/^data:audio\/(mpeg|mp3|wav|x-wav|ogg|webm|mp4|x-m4a|m4a|aac|flac|opus);base64,/i.test(str)) {
    return '';
  }
  return str;
}

function sanitizeAudiosList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const clean = [];
  for (const audio of rawList) {
    if (!audio) continue;
    const dataUrl = sanitizeAudioDataUrl(audio.dataUrl);
    if (!dataUrl) continue;
    const rawName = String(audio.name || 'faixa.mp3').trim().slice(0, 140) || 'faixa.mp3';
    clean.push({
      id: sanitizeId(audio.id, 'aud'),
      name: rawName,
      dataUrl,
      sizeBytes: typeof audio.sizeBytes === 'number' && Number.isFinite(audio.sizeBytes) ? audio.sizeBytes : Math.round((dataUrl.length * 3) / 4),
    });
  }
  return clean;
}

// le um arquivo de audio local para a playlist do card (limite seguro de 15 MB por faixa)
function readAudioFile(file, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Arquivo inválido.'));
    if (file.size > maxBytes) {
      return reject(new Error(`"${file.name}" excede o limite de ${Math.round(maxBytes / (1024 * 1024))} MB por faixa.`));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de áudio.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      let dataUrl = sanitizeAudioDataUrl(rawUrl);
      // fallback quando o navegador nao informa o mime no FileReader (ex: .m4a/.mp3 sem tipo no SO)
      if (!dataUrl && rawUrl.startsWith('data:') && rawUrl.includes(';base64,')) {
        const lower = String(file.name || '').toLowerCase();
        let fallbackMime = 'audio/mpeg';
        if (lower.endsWith('.wav')) fallbackMime = 'audio/wav';
        else if (lower.endsWith('.ogg') || lower.endsWith('.opus')) fallbackMime = 'audio/ogg';
        else if (lower.endsWith('.m4a') || lower.endsWith('.mp4')) fallbackMime = 'audio/mp4';
        else if (lower.endsWith('.aac')) fallbackMime = 'audio/aac';
        else if (lower.endsWith('.flac')) fallbackMime = 'audio/flac';
        else if (lower.endsWith('.webm')) fallbackMime = 'audio/webm';
        const body = rawUrl.slice(rawUrl.indexOf(';base64,'));
        dataUrl = sanitizeAudioDataUrl(`data:${fallbackMime}${body}`);
      }
      if (!dataUrl) return reject(new Error(`Formato de áudio não suportado: ${file.name}`));
      resolve({
        id: generateId('aud'),
        name: String(file.name || 'faixa.mp3').trim().slice(0, 140),
        dataUrl,
        sizeBytes: file.size || Math.round((dataUrl.length * 3) / 4),
      });
    };
    reader.readAsDataURL(file);
  });
}

// estima o peso aproximado de um objeto salvo (usado para mostrar tamanho na Lixeira)
function estimatePayloadBytes(obj) {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return JSON.stringify(obj || '').length;
  }
}

function formatBytesCompact(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${Math.max(1, Math.round(n))} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

// redimensiona e comprime imagens no canvas (preserva GIF animado intacto sem congelar no 1o frame)
function compressImageFile(file, maxDimension = 1400, quality = 0.82) {
  const isGif = file.type === 'image/gif' || /\.gif$/i.test(String(file.name || ''));
  if (isGif) {
    const MAX_GIF_BYTES = 8 * 1024 * 1024;
    return new Promise((resolve, reject) => {
      if (file.size > MAX_GIF_BYTES) {
        return reject(new Error('GIF excede o limite de 8 MB.'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Falha ao ler GIF'));
      reader.onload = () => {
        const dataUrl = sanitizeImageDataUrl(reader.result);
        if (!dataUrl) return reject(new Error('GIF inválido'));
        resolve({
          id: generateId('img'),
          dataUrl,
          sizeBytes: file.size || Math.round((dataUrl.length * 3) / 4),
        });
      };
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem invalida'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, quality);
        resolve({
          id: generateId('img'),
          dataUrl,
          sizeBytes: Math.round((dataUrl.length * 3) / 4),
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}


export {
  sanitizeCoords,
  sanitizeId,
  sanitizeImageDataUrl,
  sanitizeImagesList,
  sanitizeAudioDataUrl,
  sanitizeAudiosList,
  readAudioFile,
  estimatePayloadBytes,
  formatBytesCompact,
  generateId,
  escapeHtml,
  normalizeSearchText,
  hexToRgba,
  compressImageFile,
};
