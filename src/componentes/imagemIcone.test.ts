import { describe, expect, it, vi } from 'vitest';
import {
  DIMENSAO_ICONE_PX,
  TAMANHO_MAXIMO_ICONE_BYTES,
} from '../dominio/links';
import {
  processarImagemIcone,
  type DependenciasProcessamentoIcone,
} from './imagemIcone';

const WEBP_PEQUENO =
  'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
const JPEG_PEQUENO =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

function criarDataUrlGrande(): string {
  const base64Grande = 'A'.repeat(
    Math.ceil(((TAMANHO_MAXIMO_ICONE_BYTES + 2048) * 4) / 3),
  );
  return `data:image/webp;base64,${base64Grande}`;
}

describe('processarImagemIcone', () => {
  it('rejeita arquivos SVG e formatos não raster com mensagem clara', async () => {
    const svg = new File(['<svg></svg>'], 'icone.svg', {
      type: 'image/svg+xml',
    });
    const resultadoSvg = await processarImagemIcone(svg);
    expect(resultadoSvg.ok).toBe(false);
    if (!resultadoSvg.ok) {
      expect(resultadoSvg.erro).toMatch(/SVG/i);
    }

    const gif = new File(['GIF89a'], 'anim.gif', { type: 'image/gif' });
    const resultadoGif = await processarImagemIcone(gif);
    expect(resultadoGif.ok).toBe(false);
    if (!resultadoGif.ok) {
      expect(resultadoGif.erro).toMatch(/PNG, JPEG ou WebP/i);
    }

    const vazio = new File([], 'vazio.png', { type: 'image/png' });
    const resultadoVazio = await processarImagemIcone(vazio);
    expect(resultadoVazio.ok).toBe(false);
  });

  it('recorta ao centro em 96x96 e exporta WebP comprimido dentro do limite', async () => {
    const desenharEm = vi.fn();
    const liberar = vi.fn();
    const toDataURL = vi.fn().mockReturnValue(WEBP_PEQUENO);
    const criarCanvas = vi.fn().mockReturnValue({
      contexto: {} as CanvasRenderingContext2D,
      toDataURL,
    });

    const deps: DependenciasProcessamentoIcone = {
      carregarImagem: vi.fn().mockResolvedValue({
        largura: 400,
        altura: 200,
        desenharEm,
        liberar,
      }),
      criarCanvas,
    };

    const arquivo = new File(['conteudo-png'], 'capa.png', {
      type: 'image/png',
    });
    const resultado = await processarImagemIcone(arquivo, deps);

    expect(resultado).toEqual({ ok: true, dataUrl: WEBP_PEQUENO });
    expect(criarCanvas).toHaveBeenCalledWith(DIMENSAO_ICONE_PX);
    expect(desenharEm).toHaveBeenCalledWith(
      expect.anything(),
      100,
      0,
      200,
      DIMENSAO_ICONE_PX,
    );
    expect(toDataURL).toHaveBeenCalledWith('image/webp', 0.82);
    expect(liberar).toHaveBeenCalledTimes(1);
  });

  it('reduz qualidade/dimensão ou cai para JPEG quando a primeira tentativa excede o limite', async () => {
    const grande = criarDataUrlGrande();
    const toDataURL = vi
      .fn()
      .mockReturnValueOnce(grande)
      .mockReturnValueOnce(grande)
      .mockReturnValueOnce(grande)
      .mockReturnValueOnce(grande)
      .mockReturnValueOnce(JPEG_PEQUENO);

    const deps: DependenciasProcessamentoIcone = {
      carregarImagem: vi.fn().mockResolvedValue({
        largura: 300,
        altura: 300,
        desenharEm: vi.fn(),
        liberar: vi.fn(),
      }),
      criarCanvas: vi.fn().mockReturnValue({
        contexto: {} as CanvasRenderingContext2D,
        toDataURL,
      }),
    };

    const arquivo = new File(['conteudo-jpg'], 'foto.jpg', {
      type: 'image/jpeg',
    });
    const resultado = await processarImagemIcone(arquivo, deps);

    expect(resultado).toEqual({ ok: true, dataUrl: JPEG_PEQUENO });
    expect(toDataURL).toHaveBeenCalledWith('image/jpeg', 0.82);
  });

  it('trata falhas de decodificação sem lançar exceção', async () => {
    const deps: DependenciasProcessamentoIcone = {
      carregarImagem: vi
        .fn()
        .mockRejectedValue(new Error('Arquivo corrompido')),
      criarCanvas: vi.fn(),
    };

    const arquivo = new File(['lixo'], 'quebrada.png', { type: 'image/png' });
    const resultado = await processarImagemIcone(arquivo, deps);

    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.erro).toMatch(/não foi possível ler/i);
    }
  });
});
