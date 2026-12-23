import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  normalizeSearchText,
  sanitizeCoords,
  sanitizeId,
  sanitizeImageDataUrl,
  sanitizeAudioDataUrl,
  formatBytesCompact,
} from '../src/utils/sanitize.js';

describe('Sanitizacao & Seguranca XSS (src/utils/sanitize.js)', () => {
  it('escapa tags HTML perigosas contra XSS', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
  });

  it('permite imagens e GIFs seguros mas bloqueia scripts e protocolos perigosos', () => {
    expect(sanitizeImageDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe('data:image/jpeg;base64,/9j/4AAQ');
    expect(sanitizeImageDataUrl('data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==')).toContain('data:image/gif;base64,');
    expect(sanitizeImageDataUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeImageDataUrl('data:image/svg+xml;utf8,<svg><script>alert(1)</script></svg>')).toBe('');
    expect(sanitizeImageDataUrl('data:image/svg+xml;utf8,<svg onload="alert(1)"></svg>')).toBe('');
  });

  it('valida dataUrl de audio permitindo apenas formatos seguros', () => {
    expect(sanitizeAudioDataUrl('data:audio/mpeg;base64,SUQzAw==')).toBe('data:audio/mpeg;base64,SUQzAw==');
    expect(sanitizeAudioDataUrl('data:audio/wav;base64,UklGRg==')).toBe('data:audio/wav;base64,UklGRg==');
    expect(sanitizeAudioDataUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe('');
    expect(sanitizeAudioDataUrl('javascript:alert(1)')).toBe('');
  });

  it('valida coordenadas geograficas dentro dos limites reais', () => {
    expect(sanitizeCoords({ lat: -23.5874, lng: -46.6576 })).toEqual({ lat: -23.5874, lng: -46.6576 });
    expect(sanitizeCoords({ lat: 95, lng: 10 })).toBeNull();
    expect(sanitizeCoords({ lat: 0, lng: -200 })).toBeNull();
    expect(sanitizeCoords(null)).toBeNull();
  });

  it('normaliza acentos/caixa na busca, gera IDs limpos e formata bytes', () => {
    expect(normalizeSearchText('Música & Ação!')).toBe('musica & acao!');
    expect(sanitizeId('post_123', 'post')).toBe('post_123');
    expect(sanitizeId('"><script>', 'post')).toBe('script');
    expect(sanitizeId('"><!!!>', 'post')).toMatch(/^post_/);
    expect(formatBytesCompact(512)).toBe('512 B');
    expect(formatBytesCompact(42 * 1024)).toBe('42 KB');
    expect(formatBytesCompact(2.5 * 1024 * 1024)).toBe('2,5 MB');
  });
});
