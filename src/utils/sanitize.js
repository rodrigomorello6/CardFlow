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

// redimensiona e comprime imagens no canvas para nao lotar o banco do navegador
function compressImageFile(file, maxDimension = 1400, quality = 0.82) {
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
  generateId,
  escapeHtml,
  normalizeSearchText,
  hexToRgba,
  compressImageFile,
};
