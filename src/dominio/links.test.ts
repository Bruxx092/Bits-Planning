import { describe, expect, it } from 'vitest';
import {
  COMPRIMENTO_MAXIMO_DATA_URL_ICONE,
  DIMENSAO_ICONE_PX,
  ICONE_NENHUM,
  TAMANHO_MAXIMO_ICONE_BYTES,
  ehIconeDataUrlValido,
  ehTipoImagemIconePermitido,
  ehValorIconeValido,
  mensagemErroLink,
  rotuloCurtoDoLink,
  sanitizarIconeDataUrl,
  sanitizarLinkPersistido,
  validarLink,
} from './links';

describe('links (domínio puro)', () => {
  describe('validarLink', () => {
    it('aceita vazio, nulo ou só espaços como null (opcional)', () => {
      expect(validarLink(null)).toEqual({ ok: true, link: null });
      expect(validarLink(undefined)).toEqual({ ok: true, link: null });
      expect(validarLink('')).toEqual({ ok: true, link: null });
      expect(validarLink('   \t  ')).toEqual({ ok: true, link: null });
    });

    it('aceita e normaliza URLs http:// e https:// removendo espaços nas pontas', () => {
      expect(validarLink('  https://react.dev/learn  ')).toEqual({
        ok: true,
        link: 'https://react.dev/learn',
      });
      expect(validarLink('http://localhost:5173/curso?aula=1')).toEqual({
        ok: true,
        link: 'http://localhost:5173/curso?aula=1',
      });
    });

    it('rejeita protocolos inseguros ou não permitidos com motivo claro', () => {
      for (const perigoso of [
        'javascript:alert(1)',
        'JAVASCRIPT:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'file:///etc/passwd',
        'ftp://arquivos.exemplo.com/a',
        'mailto:teste@exemplo.com',
        'vbscript:msgbox(1)',
      ]) {
        expect(validarLink(perigoso)).toEqual({
          ok: false,
          motivo: 'PROTOCOLO_NAO_PERMITIDO',
        });
      }
    });

    it('rejeita URLs malformadas ou sem protocolo http/https', () => {
      for (const invalido of [
        'nao-e-uma-url',
        'exemplo.com/curso',
        'https://',
        'https://exem plo.com',
        'https://exemplo.com/a\nb',
      ]) {
        expect(validarLink(invalido)).toEqual({
          ok: false,
          motivo: 'URL_INVALIDA',
        });
      }
    });
  });

  describe('sanitizarLinkPersistido', () => {
    it('retorna URL normalizada quando válida e null para valores inválidos ou inseguros', () => {
      expect(sanitizarLinkPersistido(' https://github.com/org/repo ')).toBe(
        'https://github.com/org/repo',
      );
      expect(sanitizarLinkPersistido('javascript:alert(1)')).toBeNull();
      expect(sanitizarLinkPersistido('data:image/png;base64,AAAA')).toBeNull();
      expect(sanitizarLinkPersistido(123)).toBeNull();
      expect(sanitizarLinkPersistido(null)).toBeNull();
    });
  });

  describe('mensagemErroLink e rotuloCurtoDoLink', () => {
    it('retorna mensagens claras em português para cada motivo de erro', () => {
      expect(mensagemErroLink('PROTOCOLO_NAO_PERMITIDO')).toContain('https://');
      expect(mensagemErroLink('URL_INVALIDA')).toContain('URL válida');
    });

    it('formata rótulo curto removendo protocolo, www e barra final', () => {
      expect(rotuloCurtoDoLink('https://www.github.com/org/repo/')).toBe(
        'github.com/org/repo',
      );
      expect(rotuloCurtoDoLink('https://docs.exemplo.com/')).toBe(
        'docs.exemplo.com',
      );
    });
  });

  describe('ícone personalizado (validação pura)', () => {
    const pngValido = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const webpValido = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const jpegValido = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

    it('define constantes de proteção de cota', () => {
      expect(DIMENSAO_ICONE_PX).toBe(96);
      expect(TAMANHO_MAXIMO_ICONE_BYTES).toBe(32 * 1024);
      expect(COMPRIMENTO_MAXIMO_DATA_URL_ICONE).toBeGreaterThanOrEqual(44_000);
    });

    it('aceita apenas tipos MIME raster seguros (PNG, JPEG, WebP) e rejeita SVG', () => {
      expect(ehTipoImagemIconePermitido('image/png')).toBe(true);
      expect(ehTipoImagemIconePermitido('image/jpeg')).toBe(true);
      expect(ehTipoImagemIconePermitido('image/webp')).toBe(true);
      expect(ehTipoImagemIconePermitido('IMAGE/PNG')).toBe(true);
      expect(ehTipoImagemIconePermitido('image/svg+xml')).toBe(false);
      expect(ehTipoImagemIconePermitido('image/gif')).toBe(false);
      expect(ehTipoImagemIconePermitido('text/html')).toBe(false);
      expect(ehTipoImagemIconePermitido('')).toBe(false);
    });

    it('valida data URLs raster dentro do limite e rejeita SVG, URLs remotas e payloads grandes', () => {
      expect(ehIconeDataUrlValido(pngValido)).toBe(true);
      expect(ehIconeDataUrlValido(webpValido)).toBe(true);
      expect(ehIconeDataUrlValido(jpegValido)).toBe(true);

      expect(
        ehIconeDataUrlValido('data:image/svg+xml;base64,PHN2Zy8+'),
      ).toBe(false);
      expect(
        ehIconeDataUrlValido('data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4='),
      ).toBe(false);
      expect(ehIconeDataUrlValido('https://exemplo.com/avatar.png')).toBe(
        false,
      );
      expect(ehIconeDataUrlValido('data:image/png;base64,')).toBe(false);
      expect(ehIconeDataUrlValido('data:image/png;base64,invalido!@#')).toBe(
        false,
      );

      const base64Grande = 'A'.repeat(
        Math.ceil(((TAMANHO_MAXIMO_ICONE_BYTES + 100) * 4) / 3),
      );
      expect(
        ehIconeDataUrlValido(`data:image/png;base64,${base64Grande}`),
      ).toBe(false);
    });

    it('sanitizarIconeDataUrl preserva data URL válida ou ICONE_NENHUM e devolve null caso contrário', () => {
      expect(sanitizarIconeDataUrl(pngValido)).toBe(pngValido);
      expect(sanitizarIconeDataUrl(ICONE_NENHUM)).toBe(ICONE_NENHUM);
      expect(ehValorIconeValido(ICONE_NENHUM)).toBe(true);
      expect(ehValorIconeValido(pngValido)).toBe(true);
      expect(ehValorIconeValido('outro')).toBe(false);
      expect(sanitizarIconeDataUrl('data:image/svg+xml;base64,PHN2Zy8+')).toBeNull();
      expect(sanitizarIconeDataUrl(null)).toBeNull();
      expect(sanitizarIconeDataUrl(42)).toBeNull();
    });
  });
});
