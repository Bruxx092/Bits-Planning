import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ambiente } from './config/ambiente';
import { formatarDataLocal } from './dominio/datas';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/';
  });
  it('renderiza a rota inicial do Mapa com HashRouter', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Bits Planning/i }),
    ).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
  });

  it('disponibiliza ResizeObserver no ambiente de testes jsdom', () => {
    expect(typeof globalThis.ResizeObserver).toBe('function');

    const observer = new globalThis.ResizeObserver(() => {});
    expect(() => {
      observer.observe(document.body);
      observer.unobserve(document.body);
      observer.disconnect();
    }).not.toThrow();
  });

  it('exibe aviso dispensável sem quebrar o app quando o armazenamento local falha por cota (#37)', async () => {
    const user = userEvent.setup();
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

    try {
      render(<App />);
      await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));

      const alerta = await screen.findByRole('alert');
      expect(alerta.textContent).toMatch(/Não foi possível salvar no navegador/i);

      await user.click(
        screen.getByRole('button', { name: /Fechar aviso de armazenamento/i }),
      );
      expect(screen.queryByText(/Não foi possível salvar no navegador/i)).toBeNull();
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('abre o painel Como usar pela BarraNavegacao e pelo atalho secundário do Mapa vazio com foco e Escape (#62)', async () => {
    const user = userEvent.setup();
    render(<App />);

    const header = screen.getByRole('banner');
    const main = screen.getByRole('main');

    const botaoBarra = within(header).getByRole('button', {
      name: /Como usar/i,
    });
    const botaoCriarPrimeiro = within(main).getByRole('button', {
      name: /Criar primeiro objetivo/i,
    });
    const botaoAtalhoMapa = within(main).getByRole('button', {
      name: /Como usar/i,
    });

    expect(temAlvoMinimo44px(botaoBarra)).toBe(true);
    expect(temAlvoMinimo44px(botaoCriarPrimeiro)).toBe(true);
    expect(temAlvoMinimo44px(botaoAtalhoMapa)).toBe(true);

    // Abre pelo atalho no estado vazio do Mapa e devolve foco ao fechar com Escape
    await user.click(botaoAtalhoMapa);
    expect(
      screen.getByRole('complementary', { name: /Como usar/i }),
    ).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoAtalhoMapa);

    // Abre pela barra de navegação e devolve foco ao fechar com Escape
    await user.click(botaoBarra);
    expect(
      screen.getByRole('complementary', { name: /Como usar/i }),
    ).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoBarra);
  });

  it('ativa o modo exemplo isolado em Mapa, Semana, Hoje e Ajustes, permite resetar e restaura dados reais sem tocar no localStorage (#62)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const estadoRealSalvo = JSON.stringify({
      versao: 1,
      objetivos: [
        {
          id: 'real-1',
          titulo: 'Meu objetivo real',
          paiId: null,
          bloqueadoPorIds: [],
          prioridade: 'media',
          recompensa: null,
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 1,
          tarefasPorUnidade: 1,
          prazo: hoje,
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: `${hoje}T12:00:00.000Z`,
        },
      ],
      tarefas: [
        {
          id: 'real-t1',
          objetivoId: 'real-1',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Tarefa real única',
          dataPlanejada: hoje,
          prioridade: 'media',
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
      mapa: { posicoes: {} },
      conquistas: [],
      focosSemanais: {},
      configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
    });
    window.localStorage.setItem(ambiente.storageKey, estadoRealSalvo);

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    try {
      render(<App />);
      expect(screen.getByText('Meu objetivo real')).toBeTruthy();

      const header = screen.getByRole('banner');
      await user.click(within(header).getByRole('button', { name: /Como usar/i }));
      await user.click(
        screen.getByRole('button', { name: /Explorar mapa de exemplo/i }),
      );

      // Faixa discreta visível com dicas contextuais do Mapa e alvos >= 44px
      const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
      expect(faixa.textContent).toMatch(
        /Modo exemplo ativo — seus dados reais estão preservados/i,
      );
      expect(faixa.textContent).toMatch(/No Mapa, experimente:/i);
      const botaoDicas = within(faixa).getByRole('button', {
        name: /Ocultar dicas/i,
      });
      const botaoResetar = within(faixa).getByRole('button', {
        name: /Resetar exemplo/i,
      });
      const botaoSair = within(faixa).getByRole('button', {
        name: /Sair do exemplo/i,
      });
      expect(temAlvoMinimo44px(botaoDicas)).toBe(true);
      expect(temAlvoMinimo44px(botaoResetar)).toBe(true);
      expect(temAlvoMinimo44px(botaoSair)).toBe(true);

      // Mapa exibe cenário de exemplo, não o objetivo real
      expect(screen.queryByText('Meu objetivo real')).toBeNull();
      expect(screen.getByText('Lançar projeto pessoal')).toBeTruthy();
      expect(screen.getByText('Validar protótipo')).toBeTruthy();
      expect(screen.getByText('Publicar primeira versão')).toBeTruthy();
      expect(screen.getByText('Ler livro de hábitos')).toBeTruthy();
      expect(screen.getByText('Separar referências visuais')).toBeTruthy();

      // Navega para Semana e verifica dicas contextuais, tarefas e foco
      const nav = screen.getByRole('navigation', {
        name: /Navegação principal/i,
      });
      await user.click(within(nav).getByRole('link', { name: /Semana/i }));
      expect(faixa.textContent).toMatch(/Na Semana, experimente:/i);
      expect(
        screen.getAllByText(/Definir escopo da primeira versão/i).length,
      ).toBeGreaterThanOrEqual(1);

      // Navega para Hoje, verifica dicas contextuais, Próxima melhor tarefa e De dias anteriores
      await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
      expect(faixa.textContent).toMatch(/Em Hoje, experimente:/i);
      expect(screen.getByText(/Próxima melhor tarefa/i)).toBeTruthy();
      expect(screen.getByText(/De dias anteriores/i)).toBeTruthy();
      expect(screen.getByText(/Capítulo 2 — Gatilhos diários/i)).toBeTruthy();

      await user.click(
        screen.getByRole('button', {
          name: /Concluir sugestão: Definir escopo da primeira versão/i,
        }),
      );
      expect(screen.getByText(/^1 de 2$/i)).toBeTruthy();

      await user.click(screen.getByRole('button', { name: /^Replanejar$/i }));
      expect(screen.queryByText(/De dias anteriores/i)).toBeNull();

      // Navega para Ajustes, verifica dicas contextuais e altera capacidade diária dentro do exemplo
      await user.click(within(nav).getByRole('link', { name: /Ajustes/i }));
      expect(faixa.textContent).toMatch(/Em Ajustes, experimente:/i);
      const campoLimite = screen.getByLabelText(
        /Capacidade diária \(tarefas por dia\)/i,
      );
      await user.clear(campoLimite);
      await user.type(campoLimite, '3');
      await user.click(
        screen.getByRole('button', { name: /Salvar capacidade/i }),
      );
      expect(screen.getByText(/^3 tarefas por dia$/i)).toBeTruthy();

      // Resetar exemplo restaura capacidade inicial, reabre tarefas e restaura atrasada do exemplo
      await user.click(botaoResetar);
      expect(
        (
          screen.getByLabelText(
            /Capacidade diária \(tarefas por dia\)/i,
          ) as HTMLInputElement
        ).value,
      ).toBe('6');

      await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
      expect(screen.getByText(/0 de 2/i)).toBeTruthy();
      expect(screen.getByText(/De dias anteriores/i)).toBeTruthy();

      // Nenhuma escrita no localStorage durante todo o modo exemplo
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(ambiente.storageKey)).toBe(
        estadoRealSalvo,
      );

      // Sair do exemplo restaura exatamente o estado real anterior
      await user.click(within(nav).getByRole('link', { name: /Mapa/i }));
      await user.click(
        within(screen.getByRole('region', { name: /Modo exemplo/i })).getByRole(
          'button',
          { name: /Sair do exemplo/i },
        ),
      );

      expect(screen.queryByRole('region', { name: /Modo exemplo/i })).toBeNull();
      expect(screen.getByText('Meu objetivo real')).toBeTruthy();
      expect(screen.queryByText('Lançar projeto pessoal')).toBeNull();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(ambiente.storageKey)).toBe(
        estadoRealSalvo,
      );
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('restaura exatamente o estado vazio e não cria chave no localStorage ao sair do modo exemplo (#62)', async () => {
    const user = userEvent.setup();
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    try {
      render(<App />);
      const main = screen.getByRole('main');
      await user.click(within(main).getByRole('button', { name: /Como usar/i }));
      await user.click(
        screen.getByRole('button', { name: /Explorar mapa de exemplo/i }),
      );

      // Edita dentro do exemplo (conclui tarefa no Mapa)
      fireEvent.click(
        screen.getByRole('button', {
          name: /^Definir escopo da primeira versão/i,
        }),
      );
      const painelTarefa = screen.getByRole('complementary', {
        name: /Detalhes da tarefa/i,
      });
      await user.click(
        within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
      );

      // Sai do exemplo
      const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
      await user.click(
        within(faixa).getByRole('button', { name: /Sair do exemplo/i }),
      );

      expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(ambiente.storageKey)).toBeNull();
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
