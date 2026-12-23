import { describe, it, expect } from 'vitest';
import {
  renderMarkdownHtml,
  stripMdPlain,
  extractYouTubeId,
  formatAudioTime,
  toDateKey,
  matchSearchFilterSuggestions,
} from '../src/utils/format.js';

describe('Markdown, YouTube, Datas & Busca Inteligente (src/utils/format.js)', () => {
  it('renderiza Markdown com negrito, titulo, checklist e bloqueia XSS embutido', () => {
    const md = [
      '## Revisão',
      '- **Importante:** <img src=x onerror=alert(1)>',
      '- [x] Tarefa feita',
      '- [ ] Tarefa pendente',
    ].join('\n');

    const html = renderMarkdownHtml(md, { interactivePostId: 'post_1' });
    expect(html).toContain('<h2>Revisão</h2>');
    expect(html).toContain('<strong>Importante:</strong>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('data-md-check-post="post_1"');
    expect(html).toContain('checked');

    // garante que passar null em options (ex.: modo somente leitura na Lixeira) nunca quebre
    const readOnlyHtml = renderMarkdownHtml('- [x] Item na lixeira', null);
    expect(readOnlyHtml).toContain('disabled');
  });

  it('extrai ID do YouTube de todos os formatos suportados e rejeita URLs invalidas', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://youtu.be/jfKfPfyJRdk?t=12')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://www.youtube.com/shorts/jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://music.youtube.com/watch?v=jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://example.com/video')).toBeNull();
  });

  it('formata tempo de audio e chave de data local corretamente', () => {
    expect(formatAudioTime(0)).toBe('00:00');
    expect(formatAudioTime(84)).toBe('01:24');
    expect(formatAudioTime(605)).toBe('10:05');
    expect(toDateKey(new Date(2026, 11, 23, 15, 0))).toBe('2026-12-23');
    expect(stripMdPlain('## **Título** `codigo`')).toBe('Título codigo');
  });

  it('reconhece barra /, prefixos (fot, mus) e filtros diretos (fotos: praia) na busca inteligente', () => {
    const slash = matchSearchFilterSuggestions('/', 'board');
    expect(slash.mode).toBe('slash');
    expect(slash.matches.length).toBe(5);

    const prefix = matchSearchFilterSuggestions('fot', 'board');
    expect(prefix.mode).toBe('prefix');
    expect(prefix.matches[0].key).toBe('imagem');
    expect(prefix.matches[0].prefix).toBe('fotos:');

    const direct = matchSearchFilterSuggestions('fotos: por do sol', 'board');
    expect(direct.mode).toBe('direct');
    expect(direct.directFilter.key).toBe('imagem');
    expect(direct.restQuery).toBe('por do sol');

    // na aba Guardados e na pagina Lixeira nao oferece o filtro "conectados:"
    const savedSlash = matchSearchFilterSuggestions('/', 'timeline');
    expect(savedSlash.matches.some((m) => m.key === 'em_fio')).toBe(false);

    const trashSlash = matchSearchFilterSuggestions('/', 'trash');
    expect(trashSlash.matches.length).toBe(4);
    expect(trashSlash.matches.some((m) => m.key === 'em_fio')).toBe(false);
    expect(matchSearchFilterSuggestions('conectados:', 'trash').directFilter).toBeNull();
  });
});
