import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ambiente } from './config/ambiente';
import { formatarDataLocal } from './dominio/datas';
import { inicioDaSemana } from './dominio/semana';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });
  it('renderiza a rota inicial do Menu Inicial em / e o Mapa em /mapa/:id com HashRouter', () => {
    window.location.hash = '#/';
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Bits Planning/i }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Seus mapas/i })).toBeTruthy();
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

      // Mapa exibe cenário de exemplo (incluindo portal para submapa), não o objetivo real
      expect(screen.queryByText('Meu objetivo real')).toBeNull();
      expect(screen.getByText('Lançar projeto pessoal')).toBeTruthy();
      expect(screen.getByText('Validar protótipo')).toBeTruthy();
      expect(screen.getByText('Publicar primeira versão')).toBeTruthy();
      expect(screen.getByText('Ler livro de hábitos')).toBeTruthy();
      expect(screen.getByText('Separar referências visuais')).toBeTruthy();
      expect(
        screen.getByText(/Frente de pesquisa e divulgação/i),
      ).toBeTruthy();

      // Abre submapa vinculado pelo portal, valida trilha (breadcrumb) e retorna ao mapa principal (#98)
      await user.click(
        screen.getByRole('button', {
          name: /Abrir mapa Pesquisa e divulgação \(exemplo\)/i,
        }),
      );
      expect(screen.getByText('Entrevistar primeiros usuários')).toBeTruthy();
      const trilha = screen.getByRole('navigation', {
        name: /Trilha de navegação entre mapas/i,
      });
      await user.click(
        within(trilha).getByRole('link', {
          name: /Voltar para Projeto pessoal \(exemplo\)/i,
        }),
      );
      expect(screen.getByText('Lançar projeto pessoal')).toBeTruthy();

      // Alterna para o modo Grafo no cenário de exemplo (#75 + #98)
      await user.click(screen.getByRole('button', { name: /^Grafo$/i }));
      expect(
        screen.getByRole('button', { name: /Reorganizar grafo/i }),
      ).toBeTruthy();
      await user.click(screen.getByRole('button', { name: /^Cards$/i }));

      // Navega para Semana e verifica dicas contextuais, tarefas dos dois mapas e foco
      const nav = screen.getByRole('navigation', {
        name: /Navegação principal/i,
      });
      await user.click(within(nav).getByRole('link', { name: /Semana/i }));
      expect(faixa.textContent).toMatch(/Na Semana, experimente:/i);
      expect(
        screen.getAllByText(/Definir escopo da primeira versão/i).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        screen.getAllByText(/Convidar 3 pessoas para teste/i).length,
      ).toBeGreaterThanOrEqual(1);

      // Navega para Hoje, verifica visão unificada dos 2 mapas, Próxima melhor tarefa e De dias anteriores
      await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
      expect(faixa.textContent).toMatch(/Em Hoje, experimente:/i);
      expect(
        screen.getByRole('heading', { name: /Próxima melhor tarefa/i }),
      ).toBeTruthy();
      expect(screen.getByText(/De dias anteriores/i)).toBeTruthy();
      expect(screen.getByText(/Capítulo 2 — Gatilhos diários/i)).toBeTruthy();
      expect(screen.getByText(/Convidar 3 pessoas para teste/i)).toBeTruthy();

      await user.click(
        screen.getByRole('button', {
          name: /Concluir sugestão: Definir escopo da primeira versão/i,
        }),
      );
      expect(screen.getByText(/^1 de 3$/i)).toBeTruthy();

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
      expect(screen.getByText(/0 de 3/i)).toBeTruthy();
      expect(screen.getByText(/De dias anteriores/i)).toBeTruthy();

      // Nenhuma escrita no localStorage durante todo o modo exemplo
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(ambiente.storageKey)).toBe(
        estadoRealSalvo,
      );

      // Sair do exemplo restaura exatamente o estado real anterior
      await user.click(within(nav).getByRole('link', { name: /^Mapa$/i }));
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

  it('oferece botões acessíveis Desfazer e Refazer (>= 44px) e atalhos Ctrl+Z / Cmd+Z / Ctrl+Y / Ctrl+Shift+Z, persistindo no localStorage e anunciando em aria-live (#69)', async () => {
    const user = userEvent.setup();
    render(<App />);

    const header = screen.getByRole('banner');
    const botaoDesfazer = within(header).getByRole('button', {
      name: /^Desfazer$/i,
    }) as HTMLButtonElement;
    const botaoRefazer = within(header).getByRole('button', {
      name: /^Refazer$/i,
    }) as HTMLButtonElement;

    expect(temAlvoMinimo44px(botaoDesfazer)).toBe(true);
    expect(temAlvoMinimo44px(botaoRefazer)).toBe(true);
    expect(botaoDesfazer.textContent?.trim()).toBe('');
    expect(botaoRefazer.textContent?.trim()).toBe('');
    expect(botaoDesfazer.disabled).toBe(true);
    expect(botaoRefazer.disabled).toBe(true);

    // Mesmo com pilha vazia, Ctrl+Z fora de campo editável chama preventDefault (evita atalho de navegador como Vivaldi)
    const eventoVazio = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(eventoVazio);
    expect(eventoVazio.defaultPrevented).toBe(true);
    expect(screen.queryByRole('status')).toBeNull();

    // Cria uma tarefa livre no Mapa -> fecha painel para garantir foco fora de input
    await user.click(screen.getByRole('button', { name: /^Nova tarefa$/i }));
    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('button', { name: /Nova tarefa.*Solta/i }),
    ).toBeTruthy();
    expect(botaoDesfazer.disabled).toBe(false);
    expect(botaoRefazer.disabled).toBe(true);
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas,
    ).toHaveLength(1);

    // Ctrl+Z desfaz criação, atualiza localStorage e anuncia em aria-live=polite
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });

    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();
    expect(botaoDesfazer.disabled).toBe(true);
    expect(botaoRefazer.disabled).toBe(false);
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas,
    ).toHaveLength(0);

    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('Desfeito: criar tarefa.');

    // Ctrl+Shift+Z refaz sem reabrir PainelTarefa fantasma e persiste novamente
    fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(screen.queryByText(/Nenhum objetivo ainda/i)).toBeNull();
    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();
    expect(botaoDesfazer.disabled).toBe(false);
    expect(botaoRefazer.disabled).toBe(true);
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas,
    ).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe(
      'Refeito: criar tarefa.',
    );

    // Cmd+Z (macOS) desfaz e Ctrl+Y refaz
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(screen.queryByText(/Nenhum objetivo ainda/i)).toBeNull();

    // Botões acessíveis Desfazer e Refazer também funcionam por clique
    await user.click(botaoDesfazer);
    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();
    await user.click(botaoRefazer);
    expect(screen.queryByText(/Nenhum objetivo ainda/i)).toBeNull();
  });

  it('não intercepta Ctrl+Z ou Ctrl+Y quando o foco está dentro de campo editável (#69)', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Cria uma tarefa livre -> PainelTarefa abre com foco no campo de título (input)
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoTitulo = within(painelTarefa).getByLabelText(
      /Título da tarefa/i,
    ) as HTMLInputElement;
    campoTitulo.focus();

    // Ctrl+Z no input NÃO desfaz a criação da tarefa e NÃO chama preventDefault
    const eventoCtrlZ = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    campoTitulo.dispatchEvent(eventoCtrlZ);

    expect(eventoCtrlZ.defaultPrevented).toBe(false);
    expect(
      screen.getByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeTruthy();
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas,
    ).toHaveLength(1);
  });

  it('limpa histórico ao alternar/resetar o Modo Exemplo e não grava no localStorage ao desfazer no exemplo (#69)', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Faz uma alteração real e grava no storage
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    await user.keyboard('{Escape}');
    const estadoRealSalvo = window.localStorage.getItem(ambiente.storageKey);
    expect(estadoRealSalvo).not.toBeNull();

    const header = screen.getByRole('banner');
    const botaoDesfazer = within(header).getByRole('button', {
      name: /^Desfazer$/i,
    }) as HTMLButtonElement;
    expect(botaoDesfazer.disabled).toBe(false);

    // Entra no Modo Exemplo -> Desfazer volta a ficar desabilitado
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    try {
      await user.click(within(header).getByRole('button', { name: /Como usar/i }));
      await user.click(
        screen.getByRole('button', { name: /Explorar mapa de exemplo/i }),
      );
      expect(botaoDesfazer.disabled).toBe(true);

      // Conclui uma tarefa no exemplo e desfaz via Ctrl+Z sem gravar no localStorage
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
      await user.keyboard('{Escape}');
      expect(botaoDesfazer.disabled).toBe(false);

      // Aviso de tarefa concluída aparece, mas ao desfazer é limpo
      fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
      expect(screen.queryByText(/Tarefa \d+ de \d+ hoje/i)).toBeNull();
      expect(setItemSpy).not.toHaveBeenCalled();

      // Resetar exemplo limpa o histórico de desfazer/refazer dentro do exemplo
      const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
      await user.click(
        within(faixa).getByRole('button', { name: /Resetar exemplo/i }),
      );
      expect(botaoDesfazer.disabled).toBe(true);
      expect(
        (
          within(header).getByRole('button', {
            name: /^Refazer$/i,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      expect(setItemSpy).not.toHaveBeenCalled();

      // Sair do exemplo limpa histórico e mantém o dado real intacto
      await user.click(
        within(faixa).getByRole('button', { name: /Sair do exemplo/i }),
      );
      expect(botaoDesfazer.disabled).toBe(true);
      expect(window.localStorage.getItem(ambiente.storageKey)).toBe(
        estadoRealSalvo,
      );
      expect(setItemSpy).not.toHaveBeenCalled();
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('desfaz e refaz ações em Semana, Hoje, Mapa (PainelObjetivo aberto) e Ajustes, limpando celebrações obsoletas e respeitando animações desligadas (#69)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const [ano, mes, dia] = hoje.split('-').map(Number);
    const amanha = formatarDataLocal(new Date(ano, mes - 1, dia + 1, 12));

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto Inicial',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            recompensa: 'Café especial',
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: `${hoje}T09:00:00.000Z`,
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Entregar fatia 1',
            dataPlanejada: hoje,
            prioridade: 'alta',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        conquistas: [],
        focosSemanais: {},
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'desligada' },
      }),
    );

    render(<App />);
    const header = screen.getByRole('banner');
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });

    // 1) Mapa: edita título no PainelObjetivo, salva e desfaz mantendo painel sincronizado
    fireEvent.click(screen.getByRole('button', { name: /Projeto Inicial/i }));
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    const campoTituloObj = within(painelObjetivo).getByLabelText(
      /Título do objetivo/i,
    ) as HTMLInputElement;
    await user.clear(campoTituloObj);
    await user.type(campoTituloObj, 'Projeto Renomeado');
    await user.click(
      within(painelObjetivo).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(campoTituloObj.value).toBe('Projeto Renomeado');

    // Foco está no botão Salvar alterações (não-editável): Ctrl+Z restaura título e limpa aviso local
    expect(within(painelObjetivo).getByText(/Alterações salvas/i)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(campoTituloObj.value).toBe('Projeto Inicial');
    expect(within(painelObjetivo).queryByText(/Alterações salvas/i)).toBeNull();
    const avisoDesfeito = screen.getByText(/Desfeito: editar objetivo/i);
    expect(
      avisoDesfeito.closest('[data-animacao]')?.getAttribute('data-animacao'),
    ).toBe('desligada');
    expect(
      avisoDesfeito
        .closest('[data-animacao]')
        ?.classList.contains('animacao-entrada-aviso'),
    ).toBe(false);

    // Botão dispensar aviso de histórico tem alvo >= 44px e limpa o aviso
    const botaoDispensar = screen.getByRole('button', {
      name: /Dispensar aviso de histórico/i,
    });
    expect(temAlvoMinimo44px(botaoDispensar)).toBe(true);
    await user.click(botaoDispensar);
    expect(screen.queryByText(/Desfeito: editar objetivo/i)).toBeNull();
    await user.keyboard('{Escape}');

    // 2) Hoje: conclui a única tarefa (dispara celebração de objetivo) e desfaz via Ctrl+Z
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    await user.click(
      screen.getByRole('button', {
        name: /Concluir sugestão: Entregar fatia 1/i,
      }),
    );
    expect(
      screen.getByRole('region', { name: /Celebração de Projeto Inicial/i }),
    ).toBeTruthy();

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(
      screen.queryByRole('region', { name: /Celebração de Projeto Inicial/i }),
    ).toBeNull();
    expect(
      screen.getByRole('button', {
        name: /Concluir sugestão: Entregar fatia 1/i,
      }),
    ).toBeTruthy();
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas[0].status,
    ).toBe('pendente');

    // 3) Semana: move tarefa para outro dia, desfaz com botão, define foco da semana e refaz com Ctrl+Y
    await user.click(within(nav).getByRole('link', { name: /Semana/i }));
    const segundaDaSemana = inicioDaSemana(hoje);
    const [anoSeg, mesSeg, diaSeg] = segundaDaSemana.split('-').map(Number);
    const outroDiaSemana =
      hoje === segundaDaSemana
        ? formatarDataLocal(new Date(anoSeg, mesSeg - 1, diaSeg + 1, 12))
        : segundaDaSemana;
    const seletorMover = screen.getByLabelText(
      /Mover Entregar fatia 1 para outro dia/i,
    );
    await user.selectOptions(seletorMover, outroDiaSemana);
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas[0].dataPlanejada,
    ).toBe(outroDiaSemana);

    await user.click(
      within(header).getByRole('button', { name: /^Desfazer$/i }),
    );
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!).mapas[0]
        .tarefas[0].dataPlanejada,
    ).toBe(hoje);

    await user.click(screen.getByRole('button', { name: /^Manual$/i }));
    await user.type(
      screen.getByLabelText(/Frase de foco/i),
      'Fechar entregas prioritárias',
    );
    await user.click(screen.getByRole('button', { name: /Salvar foco/i }));
    expect(screen.getByText(/Fechar entregas prioritárias/i)).toBeTruthy();

    await user.click(
      within(header).getByRole('button', { name: /^Desfazer$/i }),
    );
    expect(screen.queryByText(/Fechar entregas prioritárias/i)).toBeNull();

    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(screen.getByText(/Fechar entregas prioritárias/i)).toBeTruthy();

    // 4) Ajustes: altera capacidade diária, salva e desfaz sincronizando o campo e limpando banner obsoleto
    await user.click(within(nav).getByRole('link', { name: /Ajustes/i }));
    const campoLimite = screen.getByLabelText(
      /Capacidade diária \(tarefas por dia\)/i,
    ) as HTMLInputElement;
    await user.clear(campoLimite);
    await user.type(campoLimite, '9');
    await user.click(
      screen.getByRole('button', { name: /Salvar capacidade/i }),
    );
    expect(campoLimite.value).toBe('9');
    expect(
      screen.getByText(/Capacidade diária atualizada para 9 tarefas por dia/i),
    ).toBeTruthy();

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(campoLimite.value).toBe('6');
    expect(
      screen.queryByText(/Capacidade diária atualizada para 9 tarefas por dia/i),
    ).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem(ambiente.storageKey)!)
        .configuracoes.limiteDiarioTarefas,
    ).toBe(6);
  });

  it('preserva abertura por deep-link /?objetivo=<filho> com Meta pai recolhida sem poluir o histórico de Desfazer (#69)', () => {
    const hoje = formatarDataLocal(new Date());
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Meta Carreira',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: `${hoje}T09:00:00.000Z`,
          },
          {
            id: 'obj-filho',
            titulo: 'Objetivo Filho Recolhido',
            paiId: 'meta-1',
            bloqueadoPorIds: [],
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: `${hoje}T09:05:00.000Z`,
          },
        ],
        tarefas: [],
        mapa: { posicoes: {}, recolhidos: ['meta-1'] },
        conquistas: [],
        focosSemanais: {},
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    window.location.hash = '#/?objetivo=obj-filho';
    render(<App />);

    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      (
        within(painel).getByLabelText(
          /Título do objetivo/i,
        ) as HTMLInputElement
      ).value,
    ).toBe('Objetivo Filho Recolhido');

    // Expansão automática do deep-link não habilita Desfazer
    const header = screen.getByRole('banner');
    expect(
      (
        within(header).getByRole('button', {
          name: /^Desfazer$/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('permite Ctrl+Z logo após alterar opção de rádio em Ajustes e propaga painelExternoAberto (Como usar) para Celebracao em Hoje (#85)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo Hoje',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: `${hoje}T09:00:00.000Z`,
          },
        ],
        tarefas: [
          {
            id: 't-hoje',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa de Hoje',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal', tema: 'sistema' },
      }),
    );

    window.location.hash = '#/ajustes';
    render(<App />);

    const opcaoEscuro = screen.getByRole('radio', { name: /^Escuro/i });
    await user.click(opcaoEscuro);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.activeElement).toBe(opcaoEscuro);

    // Mesmo com o foco no input[type="radio"], Ctrl+Z desfaz a alteração de tema
    fireEvent.keyDown(opcaoEscuro, { key: 'z', ctrlKey: true });
    expect(document.documentElement.dataset.theme).toBeUndefined();

    // Em Hoje, abrir Como usar posiciona Celebracao em topo-painel (evitando sobreposição no mobile)
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    await user.click(
      screen.getByRole('button', { name: /Concluir sugestão: Tarefa de Hoje/i }),
    );
    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('button', { name: /Como usar/i }));

    const feedbackHoje = screen.getByLabelText(/Feedback de progresso/i);
    expect(feedbackHoje.getAttribute('data-posicao-mobile')).toBe('topo-painel');

    // O mesmo vale em Semana quando Como usar está aberto
    await user.click(within(nav).getByRole('link', { name: /Semana/i }));
    const feedbackSemana = screen.getByLabelText(/Feedback de progresso/i);
    expect(feedbackSemana.getAttribute('data-posicao-mobile')).toBe('topo-painel');
  });

  it('abre deep-link /mapa/:id?objetivo=<filho> em mapa não ativo expandindo ancestrais recolhidos e sincroniza URL no Ctrl+Z entre mapas (#90)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-a',
        tags: [],
        configuracoes: {
          limiteDiarioTarefas: 6,
          animacoes: 'normal',
          tema: 'sistema',
        },
        mapas: [
          {
            id: 'mapa-a',
            titulo: 'Mapa A',
            descricao: null,
            cor: 'indigo',
            criadoEm: `${hoje}T09:00:00.000Z`,
            atualizadoEm: `${hoje}T09:00:00.000Z`,
            objetivos: [],
            tarefas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
          {
            id: 'mapa-b',
            titulo: 'Mapa B',
            descricao: null,
            cor: 'esmeralda',
            criadoEm: `${hoje}T09:05:00.000Z`,
            atualizadoEm: `${hoje}T09:05:00.000Z`,
            objetivos: [
              {
                id: 'meta-b',
                titulo: 'Meta B',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: null,
                primeiraUnidade: null,
                ultimaUnidade: null,
                tarefasPorUnidade: 1,
                prazo: hoje,
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: `${hoje}T09:05:00.000Z`,
              },
              {
                id: 'filho-b',
                titulo: 'Filho B Recolhido',
                paiId: 'meta-b',
                bloqueadoPorIds: [],
                prioridade: 'media',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: null,
                primeiraUnidade: null,
                ultimaUnidade: null,
                tarefasPorUnidade: 1,
                prazo: hoje,
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: `${hoje}T09:06:00.000Z`,
              },
            ],
            tarefas: [],
            mapa: { posicoes: {}, recolhidos: ['meta-b'] },
            conquistas: [],
            focosSemanais: {},
          },
        ],
      }),
    );

    // 1. Deep-link direto para um objetivo em mapa-b enquanto mapa-a era o ativo
    window.location.hash = '#/mapa/mapa-b?objetivo=filho-b';
    render(<App />);

    const painel = await screen.findByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      (
        within(painel).getByLabelText(
          /Título do objetivo/i,
        ) as HTMLInputElement
      ).value,
    ).toBe('Filho B Recolhido');
    // Expansão automática e sincronização de mapa não poluem o histórico
    const header = screen.getByRole('banner');
    expect(
      (
        within(header).getByRole('button', {
          name: /^Desfazer$/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.keyboard('{Escape}');

    // 2. Cria uma tarefa em mapa-b, alterna para mapa-a e aperta Ctrl+Z -> URL volta para mapa-b exibindo o estado desfeito
    await user.click(screen.getByRole('button', { name: /^Nova tarefa$/i }));
    await user.keyboard('{Escape}');

    await user.click(
      screen.getByRole('button', {
        name: /Mapa ativo: Mapa B\. Alternar mapa/i,
      }),
    );
    await user.click(
      within(screen.getByRole('region', { name: /Alternar mapa/i })).getByRole(
        'button',
        { name: /Mapa A/i },
      ),
    );
    expect(window.location.hash).toBe('#/mapa/mapa-a');

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(window.location.hash).toBe('#/mapa/mapa-b');
    expect(screen.getByRole('status').textContent).toBe(
      'Desfeito: criar tarefa.',
    );
  });
});
