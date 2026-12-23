// utilitario simples para criar e ler arquivos .zip direto no navegador sem biblioteca externa
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

// tabela usada no calculo de crc32 (o formato zip exige isso para validar cada arquivo)
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let valor = i;
  for (let bit = 0; bit < 8; bit++) {
    valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
  }
  crcTable[i] = valor >>> 0;
}

// calcula o codigo crc32 de um array de bytes
function calcularCrc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// converte a data atual para o formato antigo de data/hora que o zip usa
function dataHoraDos(data = new Date()) {
  const ano = Math.max(1980, data.getFullYear());
  const hora =
    ((data.getHours() & 0x1f) << 11) |
    ((data.getMinutes() & 0x3f) << 5) |
    ((data.getSeconds() >> 1) & 0x1f);
  const dia =
    (((ano - 1980) & 0x7f) << 9) |
    (((data.getMonth() + 1) & 0x0f) << 5) |
    (data.getDate() & 0x1f);
  return { hora, dia };
}

// monta o blob .zip juntando cabecalho local + dados + indice final (metodo Store, sem compressao extra)
function createZipBlob(files) {
  const { hora, dia } = dataHoraDos();
  const partesLocais = [];
  const partesIndice = [];
  let posicaoAtual = 0;

  for (const file of files) {
    const nomeLimpo = String(file.name).replace(/^\/+/, '');
    const nomeBytes = encoder.encode(nomeLimpo);
    const conteudoBytes =
      file.data instanceof Uint8Array ? file.data : encoder.encode(String(file.data || ''));

    const crc = calcularCrc32(conteudoBytes);
    const tamanho = conteudoBytes.length;

    // cabecalho que vai logo antes de cada arquivo dentro do zip
    const cabecalhoLocal = new ArrayBuffer(30);
    const lv = new DataView(cabecalhoLocal);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // ativa utf-8 para aceitar acentos nos nomes
    lv.setUint16(8, 0, true);      // 0 = guardado direto sem compactar
    lv.setUint16(10, hora, true);
    lv.setUint16(12, dia, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, tamanho, true);
    lv.setUint32(22, tamanho, true);
    lv.setUint16(26, nomeBytes.length, true);
    lv.setUint16(28, 0, true);

    partesLocais.push(new Uint8Array(cabecalhoLocal), nomeBytes, conteudoBytes);

    // entrada correspondente no indice central (vai no final do arquivo zip)
    const cabecalhoCentral = new ArrayBuffer(46);
    const cv = new DataView(cabecalhoCentral);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, hora, true);
    cv.setUint16(14, dia, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, tamanho, true);
    cv.setUint32(24, tamanho, true);
    cv.setUint16(28, nomeBytes.length, true);
    cv.setUint32(42, posicaoAtual, true);

    partesIndice.push(new Uint8Array(cabecalhoCentral), nomeBytes);
    posicaoAtual += 30 + nomeBytes.length + tamanho;
  }

  const tamanhoIndice = partesIndice.reduce((total, item) => total + item.length, 0);

  // fechamento obrigatorio do zip (End of Central Directory)
  const fimZip = new ArrayBuffer(22);
  const ev = new DataView(fimZip);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, tamanhoIndice, true);
  ev.setUint32(16, posicaoAtual, true);

  return new Blob([...partesLocais, ...partesIndice, new Uint8Array(fimZip)], {
    type: 'application/zip',
  });
}

// descompacta arquivos que foram salvos com deflate (ex: se o usuario recompactou no windows)
async function descompactarDeflate(bytesComprimidos) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Navegador sem suporte para descompactar esse zip.');
  }
  const stream = new Blob([bytesComprimidos])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

// le todos os arquivos de dentro de um .zip e devolve um Map (nome -> bytes)
async function readZipEntries(arrayBuffer) {
  const MAX_ZIP_FILES = 2000;
  const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // procura de tras pra frente onde comeca o fechamento do zip
  let inicioFim = -1;
  const limite = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= limite; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      inicioFim = i;
      break;
    }
  }
  if (inicioFim === -1) throw new Error('Arquivo .zip invalido.');

  const qtdArquivos = view.getUint16(inicioFim + 10, true);
  if (qtdArquivos > MAX_ZIP_FILES) {
    throw new Error('Arquivo .zip excede o limite seguro de arquivos.');
  }
  let posIndice = view.getUint32(inicioFim + 16, true);
  const arquivos = new Map();

  for (let i = 0; i < qtdArquivos; i++) {
    if (posIndice + 46 > bytes.length || view.getUint32(posIndice, true) !== 0x02014b50) {
      break;
    }

    const metodo = view.getUint16(posIndice + 10, true);
    const tamanhoComp = view.getUint32(posIndice + 20, true);
    const tamanhoOriginal = view.getUint32(posIndice + 24, true);
    const tamNome = view.getUint16(posIndice + 28, true);
    const tamExtra = view.getUint16(posIndice + 30, true);
    const tamComent = view.getUint16(posIndice + 32, true);
    const posLocal = view.getUint32(posIndice + 42, true);

    const nome = decoder
      .decode(bytes.slice(posIndice + 46, posIndice + 46 + tamNome))
      .replace(/\\/g, '/')
      .replace(/^\/+/, '');

    posIndice += 46 + tamNome + tamExtra + tamComent;
    // bloqueia diretorios vazios e tentativas de path traversal (..)
    if (!nome || nome.endsWith('/') || nome.includes('..') || nome.includes('\0')) continue;
    if (tamanhoOriginal > MAX_ENTRY_BYTES || tamanhoComp > MAX_ENTRY_BYTES) {
      throw new Error('Arquivo interno excede o tamanho maximo permitido.');
    }

    const tamNomeLocal = view.getUint16(posLocal + 26, true);
    const tamExtraLocal = view.getUint16(posLocal + 28, true);
    const inicioDados = posLocal + 30 + tamNomeLocal + tamExtraLocal;
    if (inicioDados + tamanhoComp > bytes.length) {
      throw new Error('Arquivo .zip corrompido ou truncado.');
    }
    const trecho = bytes.slice(inicioDados, inicioDados + tamanhoComp);

    if (metodo === 0) {
      arquivos.set(nome, trecho);
    } else if (metodo === 8) {
      const descompactado = await descompactarDeflate(trecho);
      if (descompactado.length > MAX_ENTRY_BYTES) {
        throw new Error('Conteudo descompactado excede o limite seguro.');
      }
      arquivos.set(nome, descompactado);
    } else {
      throw new Error('Metodo de compressao nao suportado.');
    }
  }

  return arquivos;
}

// transforma imagem em base64 (dataUrl) em bytes reais para salvar na pasta imagens/ do zip
function dataUrlToBytes(dataUrl) {
  const texto = String(dataUrl || '');
  const virgula = texto.indexOf(',');
  if (virgula === -1) return null;

  const cabecalho = texto.slice(0, virgula);
  const corpo = texto.slice(virgula + 1);
  const mimeMatch = cabecalho.match(/^data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/jpeg';

  let ext = 'jpg';
  if (mime.includes('png')) ext = 'png';
  else if (mime.includes('svg')) ext = 'svg';
  else if (mime.includes('webp')) ext = 'webp';
  else if (mime.includes('gif')) ext = 'gif';
  else if (mime.includes('mpeg') || mime.includes('mp3')) ext = 'mp3';
  else if (mime.includes('wav')) ext = 'wav';
  else if (mime.includes('ogg') || mime.includes('opus')) ext = 'ogg';
  else if (mime.includes('mp4') || mime.includes('m4a')) ext = 'm4a';
  else if (mime.includes('aac')) ext = 'aac';
  else if (mime.includes('flac')) ext = 'flac';
  else if (mime.includes('audio/webm')) ext = 'webm';

  let bytes;
  if (cabecalho.includes(';base64')) {
    const binario = atob(corpo);
    bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  } else {
    bytes = encoder.encode(decodeURIComponent(corpo));
  }

  return { bytes, mime, ext };
}

// processo inverso: transforma os bytes lidos do zip de volta em dataUrl para mostrar no img
function bytesToDataUrl(bytes, mime = 'image/jpeg') {
  if (mime === 'image/svg+xml') {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(decoder.decode(bytes))}`;
  }
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return `data:${mime};base64,${btoa(binario)}`;
}

function mimeFromFilename(filename) {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg') || lower.endsWith('.opus')) return 'audio/ogg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'image/jpeg';
}

// limpa acentos e espacos para virar nome de arquivo seguro no zip
function slugifyFileName(str, fallback = 'item') {
  const limpo = String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return limpo || fallback;
}

export function decodeUtf8(bytes) {
  return decoder.decode(bytes);
}

export {
  createZipBlob,
  readZipEntries,
  dataUrlToBytes,
  bytesToDataUrl,
  mimeFromFilename,
  slugifyFileName,
};
