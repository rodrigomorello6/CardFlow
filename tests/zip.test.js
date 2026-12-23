import { describe, it, expect } from 'vitest';
import {
  createZipBlob,
  readZipEntries,
  dataUrlToBytes,
  bytesToDataUrl,
  mimeFromFilename,
  slugifyFileName,
  decodeUtf8,
} from '../src/services/zip.js';

describe('Motor ZIP nativo (src/services/zip.js)', () => {
  it('cria e le um .zip com UTF-8, acentos, imagens e audios intactos', async () => {
    const jsonText = JSON.stringify({ titulo: 'Anotação de Música & Estudo', count: 2 });
    const fakeMp3 = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x01, 0x02, 0x03]);
    const fakeGif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

    const blob = createZipBlob([
      { name: 'data.json', data: jsonText },
      { name: 'audios/minha-faixa.mp3', data: fakeMp3 },
      { name: 'imagens/animacao.gif', data: fakeGif },
    ]);

    const buf = await blob.arrayBuffer();
    const entries = await readZipEntries(buf);

    expect(entries.size).toBe(3);
    expect(decodeUtf8(entries.get('data.json'))).toBe(jsonText);
    expect(Array.from(entries.get('audios/minha-faixa.mp3'))).toEqual(Array.from(fakeMp3));
    expect(Array.from(entries.get('imagens/animacao.gif'))).toEqual(Array.from(fakeGif));
  });

  it('bloqueia arquivos maliciosos com path traversal (Zip Slip)', async () => {
    const blob = createZipBlob([
      { name: '../evil.txt', data: 'ataque' },
      { name: 'imagens/../../hack.js', data: 'ataque' },
      { name: 'data.json', data: '{"ok":true}' },
    ]);

    const entries = await readZipEntries(await blob.arrayBuffer());
    expect(entries.has('../evil.txt')).toBe(false);
    expect(entries.has('imagens/../../hack.js')).toBe(false);
    expect(entries.has('data.json')).toBe(true);
  });

  it('rejeita buffers que nao sao arquivos .zip validos', async () => {
    const fakeBuf = new TextEncoder().encode('isso nao e um zip').buffer;
    await expect(readZipEntries(fakeBuf)).rejects.toThrow(/invalido/i);
  });

  it('converte dataUrl de imagem, GIF e audio MP3 ida e volta sem corromper bytes', () => {
    const originalBytes = new Uint8Array([10, 20, 30, 40, 255, 0, 128]);
    const mp3Url = bytesToDataUrl(originalBytes, 'audio/mpeg');
    const parsedMp3 = dataUrlToBytes(mp3Url);

    expect(parsedMp3.ext).toBe('mp3');
    expect(parsedMp3.mime).toBe('audio/mpeg');
    expect(Array.from(parsedMp3.bytes)).toEqual(Array.from(originalBytes));

    const gifUrl = bytesToDataUrl(originalBytes, 'image/gif');
    const parsedGif = dataUrlToBytes(gifUrl);
    expect(parsedGif.ext).toBe('gif');
    expect(parsedGif.mime).toBe('image/gif');
  });

  it('identifica MIME correto por extensao (imagens, GIF e audios) e sanitiza nomes', () => {
    expect(mimeFromFilename('foto.gif')).toBe('image/gif');
    expect(mimeFromFilename('musica.mp3')).toBe('audio/mpeg');
    expect(mimeFromFilename('gravacao.wav')).toBe('audio/wav');
    expect(mimeFromFilename('faixa.ogg')).toBe('audio/ogg');
    expect(mimeFromFilename('voz.m4a')).toBe('audio/mp4');
    expect(slugifyFileName('Revisão: Grafos (BFS & DFS)!')).toBe('revisao-grafos-bfs-dfs');
  });
});
