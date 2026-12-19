import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FeedbackAtivo } from '../estado/contexto';
import { Celebracao } from './Celebracao';

const FEEDBACK_VAZIO: FeedbackAtivo = {
  avisoTarefa: null,
  marcos: [],
  celebracoes: [],
};

describe('Celebracao (T31)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('exibe aviso de tarefa concluída ("Tarefa X de Y hoje"), permite dispensar e limpa timers ao desmontar', async () => {
    const user = userEvent.setup();
    const aoDispensarTarefa = vi.fn();

    render(
      <Celebracao
        feedback={{
          ...FEEDBACK_VAZIO,
          avisoTarefa: {
            id: 'ev-1',
            quantidadeConcluida: 1,
            feitasHoje: 3,
            totalHoje: 4,
          },
        }}
        preferenciaAnimacoes="normal"
        aoDispensarTarefa={aoDispensarTarefa}
        aoDispensarMarco={vi.fn()}
        aoDispensarCelebracao={vi.fn()}
        aoSalvarReflexao={vi.fn()}
      />,
    );

    expect(screen.getByText(/Tarefa 3 de 4 hoje/i)).toBeTruthy();
    await user.click(
      screen.getByRole('button', { name: /Dispensar aviso de tarefa/i }),
    );
    expect(aoDispensarTarefa).toHaveBeenCalledTimes(1);
  });

  it('limpa os timers automáticos ao desmontar sem disparar callbacks tardios', () => {
    vi.useFakeTimers();
    const aoDispensarTarefa = vi.fn();
    const aoDispensarMarco = vi.fn();

    const { unmount } = render(
      <Celebracao
        feedback={{
          avisoTarefa: {
            id: 'ev-timer',
            quantidadeConcluida: 1,
            feitasHoje: 1,
            totalHoje: 2,
          },
          marcos: [
            {
              id: 'm-1',
              objetivoId: 'obj-1',
              tituloObjetivo: 'Arquitetura',
              marco: 50,
              percentualAtual: 50,
            },
          ],
          celebracoes: [],
        }}
        preferenciaAnimacoes="normal"
        aoDispensarTarefa={aoDispensarTarefa}
        aoDispensarMarco={aoDispensarMarco}
        aoDispensarCelebracao={vi.fn()}
        aoSalvarReflexao={vi.fn()}
      />,
    );

    unmount();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(aoDispensarTarefa).not.toHaveBeenCalled();
    expect(aoDispensarMarco).not.toHaveBeenCalled();
  });

  it('exibe celebração de objetivo e meta concluídos com resumo, recompensa, reflexão opcional e modo estático quando reduzida', async () => {
    const user = userEvent.setup();
    const aoSalvarReflexao = vi.fn();
    const aoDispensarCelebracao = vi.fn();

    render(
      <Celebracao
        feedback={{
          avisoTarefa: null,
          marcos: [],
          celebracoes: [
            {
              conquistaId: 'c-1',
              objetivoId: 'obj-a',
              tituloObjetivo: 'Arquitetura',
              ehMeta: false,
              recompensa: 'Jantar especial',
              resumo: { tarefas: 24, dias: 12, ritmoMedio: 2 },
            },
            {
              conquistaId: 'c-2',
              objetivoId: 'meta-1',
              tituloObjetivo: 'Carreira',
              ehMeta: true,
              recompensa: 'Dia livre no sábado',
              resumo: { tarefas: 40, dias: 20, ritmoMedio: 2 },
            },
          ],
        }}
        preferenciaAnimacoes="reduzida"
        aoDispensarTarefa={vi.fn()}
        aoDispensarMarco={vi.fn()}
        aoDispensarCelebracao={aoDispensarCelebracao}
        aoSalvarReflexao={aoSalvarReflexao}
      />,
    );

    expect(screen.getByText('Arquitetura')).toBeTruthy();
    expect(screen.getByText('Carreira')).toBeTruthy();
    expect(screen.getByText(/Jantar especial/i)).toBeTruthy();
    expect(screen.getByText(/Dia livre no sábado/i)).toBeTruthy();
    expect(screen.getByText(/24 tarefas/i)).toBeTruthy();
    expect(screen.getByText(/12 dias/i)).toBeTruthy();

    const regioes = screen.getAllByRole('region', {
      name: /Celebração de/i,
    });
    expect(regioes[0]?.getAttribute('data-animacao')).toBe('reduzida');

    const camposReflexao = screen.getAllByLabelText(
      /O que quero lembrar desta conquista/i,
    );
    await user.type(camposReflexao[0], 'Fazer 2 tarefas por dia funcionou.');
    const botoesSalvar = screen.getAllByRole('button', {
      name: /Salvar lembrança/i,
    });
    await user.click(botoesSalvar[0]);

    expect(aoSalvarReflexao).toHaveBeenCalledWith(
      'c-1',
      'Fazer 2 tarefas por dia funcionou.',
    );

    const botoesDispensar = screen.getAllByRole('button', {
      name: /Dispensar celebração/i,
    });
    await user.click(botoesDispensar[0]);
    expect(aoDispensarCelebracao).toHaveBeenCalledWith('c-1');
  });

  it('respeita prefers-reduced-motion do sistema mesmo com preferenciaAnimacoes normal e oculta brilho estático quando desligada (#15)', () => {
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      const feedbackCompleto: FeedbackAtivo = {
        avisoTarefa: {
          id: 'ev-rm',
          quantidadeConcluida: 1,
          feitasHoje: 1,
          totalHoje: 2,
        },
        marcos: [
          {
            id: 'm-rm',
            objetivoId: 'obj-1',
            tituloObjetivo: 'Arquitetura',
            marco: 50,
            percentualAtual: 50,
          },
        ],
        celebracoes: [
          {
            conquistaId: 'c-rm',
            objetivoId: 'obj-1',
            tituloObjetivo: 'Arquitetura',
            ehMeta: false,
            recompensa: null,
            resumo: { tarefas: 2, dias: 1, ritmoMedio: 2 },
          },
        ],
      };

      const { container, rerender } = render(
        <Celebracao
          feedback={feedbackCompleto}
          preferenciaAnimacoes="normal"
          aoDispensarTarefa={vi.fn()}
          aoDispensarMarco={vi.fn()}
          aoDispensarCelebracao={vi.fn()}
          aoSalvarReflexao={vi.fn()}
        />,
      );

      const regiao = screen.getByRole('region', {
        name: /Celebração de Arquitetura/i,
      });
      expect(regiao.getAttribute('data-animacao')).toBe('reduzida');
      expect(container.querySelector('[class*="animacao-"]')).toBeNull();
      expect(
        container.querySelector('.brilho-celebracao-estatico'),
      ).not.toBeNull();

      rerender(
        <Celebracao
          feedback={feedbackCompleto}
          preferenciaAnimacoes="desligada"
          aoDispensarTarefa={vi.fn()}
          aoDispensarMarco={vi.fn()}
          aoDispensarCelebracao={vi.fn()}
          aoSalvarReflexao={vi.fn()}
        />,
      );

      expect(
        screen
          .getByRole('region', { name: /Celebração de Arquitetura/i })
          .getAttribute('data-animacao'),
      ).toBe('desligada');
      expect(container.querySelector('[class*="animacao-"]')).toBeNull();
      expect(container.querySelector('.brilho-celebracao-estatico')).toBeNull();
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });

  it('posiciona o feedback fora da área do painel no mobile quando um painel lateral está aberto, reserva topo/rodapé no Mapa e respeita ocultoPorMenuMobile (#64, #70)', () => {
    const { rerender } = render(
      <Celebracao
        feedback={{
          ...FEEDBACK_VAZIO,
          avisoTarefa: {
            id: 'ev-painel',
            quantidadeConcluida: 1,
            feitasHoje: 1,
            totalHoje: 3,
          },
        }}
        preferenciaAnimacoes="normal"
        painelLateralAberto
        aoDispensarTarefa={vi.fn()}
        aoDispensarMarco={vi.fn()}
        aoDispensarCelebracao={vi.fn()}
        aoSalvarReflexao={vi.fn()}
      />,
    );

    const containerFeedback = screen.getByLabelText(/Feedback de progresso/i);
    expect(containerFeedback.getAttribute('data-posicao-mobile')).toBe(
      'topo-painel',
    );
    expect(containerFeedback.className).toContain('fixed');
    expect(containerFeedback.className).toContain('top-1.5');
    expect(containerFeedback.className).toContain('right-[64px]');
    expect(containerFeedback.className).not.toMatch(/(?:^|\s)bottom-4(?:\s|$)/);
    expect(containerFeedback.className).toContain('sm:bottom-4');

    rerender(
      <Celebracao
        feedback={{
          ...FEEDBACK_VAZIO,
          avisoTarefa: {
            id: 'ev-rodape',
            quantidadeConcluida: 1,
            feitasHoje: 1,
            totalHoje: 3,
          },
          celebracoes: [
            {
              conquistaId: 'c-mobile',
              objetivoId: 'obj-1',
              tituloObjetivo: 'Arquitetura',
              ehMeta: false,
              recompensa: null,
              resumo: { tarefas: 4, dias: 2, ritmoMedio: 2 },
            },
          ],
        }}
        preferenciaAnimacoes="normal"
        reservarRodapeMobile
        aoDispensarTarefa={vi.fn()}
        aoDispensarMarco={vi.fn()}
        aoDispensarCelebracao={vi.fn()}
        aoSalvarReflexao={vi.fn()}
      />,
    );

    const containerMapa = screen.getByLabelText(/Feedback de progresso/i);
    expect(containerMapa.getAttribute('data-posicao-mobile')).toBe(
      'acima-rodape',
    );
    expect(containerMapa.className).toContain('top-[64px]');
    expect(containerMapa.className).toContain(
      'bottom-[calc(76px+var(--safe-bottom))]',
    );
    expect(containerMapa.className).toContain('justify-end');
    expect(containerMapa.className).toContain('md:top-auto');
    expect(containerMapa.className).toContain('md:bottom-4');

    // Quando o menu (+) do dock está aberto no mobile, Celebracao oculta no mobile sem desmontar o estado
    rerender(
      <Celebracao
        feedback={{
          ...FEEDBACK_VAZIO,
          avisoTarefa: {
            id: 'ev-rodape',
            quantidadeConcluida: 1,
            feitasHoje: 1,
            totalHoje: 3,
          },
        }}
        preferenciaAnimacoes="normal"
        reservarRodapeMobile
        ocultoPorMenuMobile
        aoDispensarTarefa={vi.fn()}
        aoDispensarMarco={vi.fn()}
        aoDispensarCelebracao={vi.fn()}
        aoSalvarReflexao={vi.fn()}
      />,
    );

    const containerOculto = screen.getByLabelText(/Feedback de progresso/i);
    expect(containerOculto.className).toContain('hidden');
    expect(containerOculto.className).toContain('md:flex');
  });
});
