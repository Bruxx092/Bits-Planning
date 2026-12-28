import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ambiente } from '../config/ambiente';
import { formatarDataLocal } from '../dominio/datas';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

describe('Menu inicial e múltiplos mapas (#90)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/';
  });

  it('abre na rota inicial / exibindo o Menu Inicial com o Mapa principal, resumo derivado e alvos >= 44px', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Seus mapas/i }),
    ).toBeTruthy();

    const lista = screen.getByRole('list', { name: /Lista de mapas/i });
    const itens = within(lista).getAllByRole('listitem');
    expect(itens).toHaveLength(1);

    expect(within(lista).getByText('Mapa principal')).toBeTruthy();
    expect(within(lista).getByText(/Canvas vazio/i)).toBeTruthy();
    expect(within(lista).getByText(/0 objetivos · 0 tarefas/i)).toBeTruthy();
    expect(within(lista).getByText('0%')).toBeTruthy();

    const botaoNovoMapa = screen.getByRole('button', { name: /Novo mapa/i });
    const botaoPrevia = within(lista).getByRole('button', {
      name: /Abrir visão geral de Mapa principal/i,
    });
    const botaoAbrir = within(lista).getByRole('button', {
      name: /Abrir mapa Mapa principal/i,
    });
    const botaoRenomear = within(lista).getByRole('button', {
      name: /Renomear mapa Mapa principal/i,
    });
    const botaoExcluir = within(lista).getByRole('button', {
      name: /Excluir mapa Mapa principal/i,
    });

    for (const botao of [
      botaoNovoMapa,
      botaoPrevia,
      botaoAbrir,
      botaoRenomear,
      botaoExcluir,
    ]) {
      expect(temAlvoMinimo44px(botao)).toBe(true);
    }

    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    expect(within(nav).getByRole('link', { name: /^Mapas$/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /^Mapa$/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /^Semana$/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /^Hoje$/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /^Ajustes$/i })).toBeTruthy();
  });

  it('cria múltiplos mapas, alterna mantendo objetivos, tarefas e layout independentes e exibe resumo derivado atualizado', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 1. Cria um segundo mapa ("Trabalho") com descrição e cor
    await user.click(screen.getByRole('button', { name: /Novo mapa/i }));
    const painelNovo = screen.getByRole('complementary', { name: /Novo mapa/i });
    const campoNome = within(painelNovo).getByLabelText(/Nome do mapa/i);
    expect(document.activeElement).toBe(campoNome);

    // Validação de nome vazio
    await user.click(
      within(painelNovo).getByRole('button', { name: /Criar mapa/i }),
    );
    expect(within(painelNovo).getByRole('alert').textContent).toMatch(
      /Informe um nome para o mapa/i,
    );

    await user.type(campoNome, 'Trabalho');
    await user.type(
      within(painelNovo).getByLabelText(/Descrição \(opcional\)/i),
      'Projetos e entregas',
    );
    await user.click(within(painelNovo).getByRole('radio', { name: /Esmeralda/i }));
    await user.click(within(painelNovo).getByRole('radio', { name: /^Trabalho$/i }));
    await user.click(
      within(painelNovo).getByRole('button', { name: /Criar mapa/i }),
    );

    expect(screen.queryByRole('complementary', { name: /Novo mapa/i })).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(
      /Mapa "Trabalho" criado/i,
    );

    const lista = screen.getByRole('list', { name: /Lista de mapas/i });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2);
    expect(within(lista).getByText('Trabalho')).toBeTruthy();
    expect(within(lista).getByText('Projetos e entregas')).toBeTruthy();
    expect(
      within(lista)
        .getByText('Trabalho')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('trabalho');

    // 2. Abre o mapa "Trabalho" em /mapa/:id e cria um objetivo com 2 tarefas, concluindo 1
    await user.click(
      within(lista).getByRole('button', { name: /Abrir mapa Trabalho/i }),
    );
    expect(window.location.hash).toMatch(/^#\/mapa\//);

    // Seletor rápido exibe "Trabalho"
    const seletorMapa = screen.getByRole('button', {
      name: /Mapa ativo: Trabalho\. Alternar mapa/i,
    });
    expect(temAlvoMinimo44px(seletorMapa)).toBe(true);

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const painelObj = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    await user.type(
      within(painelObj).getByLabelText(/Título do objetivo/i),
      'Entrega Q1',
    );
    await user.clear(
      within(painelObj).getByLabelText(/Quantidade de tarefas/i),
    );
    await user.type(
      within(painelObj).getByLabelText(/Quantidade de tarefas/i),
      '2',
    );
    await user.click(
      within(painelObj).getByRole('button', { name: /Criar objetivo/i }),
    );

    expect(screen.getByText('Entrega Q1')).toBeTruthy();

    // Conclui 1 tarefa para gerar 50% de progresso derivado
    fireEvent.click(screen.getByRole('button', { name: /^Tarefa 1/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
    );
    await user.keyboard('{Escape}');

    // 3. Alterna pelo seletor rápido para o "Mapa principal" -> continua vazio (independente)
    await user.click(seletorMapa);
    const popoverMapas = screen.getByRole('region', { name: /Alternar mapa/i });
    await user.click(
      within(popoverMapas).getByRole('button', { name: /Mapa principal/i }),
    );

    expect(window.location.hash).toBe('#/mapa/mapa-principal');
    expect(screen.queryByText('Entrega Q1')).toBeNull();
    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();

    // Cria uma tarefa livre no Mapa principal
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('button', { name: /Nova tarefa.*Solta/i }),
    ).toBeTruthy();

    // 4. Volta ao Menu Inicial pelo seletor rápido e confirma resumos derivados independentes
    await user.click(
      screen.getByRole('button', {
        name: /Mapa ativo: Mapa principal\. Alternar mapa/i,
      }),
    );
    await user.click(
      screen.getByRole('button', { name: /Ver todos os mapas/i }),
    );
    expect(window.location.hash).toBe('#/');

    const listaAtualizada = screen.getByRole('list', { name: /Lista de mapas/i });
    const itensAtualizados = within(listaAtualizada).getAllByRole('listitem');
    const cardPrincipal = itensAtualizados.find((item) =>
      item.textContent?.includes('Mapa principal'),
    )!;
    const cardTrabalho = itensAtualizados.find((item) =>
      item.textContent?.includes('Trabalho'),
    )!;

    expect(cardPrincipal.textContent).toMatch(/0 objetivos · 1 tarefa/i);
    expect(cardPrincipal.textContent).toMatch(/0%/);
    expect(cardTrabalho.textContent).toMatch(
      /1 objetivo · 2 tarefas \(1 concluída, 1 pendente\)/i,
    );
    expect(cardTrabalho.textContent).toMatch(/50%/);

    // Visão geral SVG renderiza nós e ligações sem cores hex hardcoded e abre o mapa ao clicar
    const svgTrabalho = cardTrabalho.querySelector('svg[data-previa-mapa]');
    expect(svgTrabalho).not.toBeNull();
    expect(
      svgTrabalho?.querySelectorAll('[data-no-previa="objetivo"]'),
    ).toHaveLength(1);
    expect(
      svgTrabalho?.querySelectorAll('[data-no-previa="tarefa"]'),
    ).toHaveLength(2);
    expect(svgTrabalho?.querySelectorAll('[data-camada="arestas"] line')).toHaveLength(2);
    expect(svgTrabalho?.outerHTML).not.toMatch(/#[0-9a-f]{3,8}/i);

    await user.click(
      within(cardTrabalho).getByRole('button', {
        name: /Abrir visão geral de Trabalho/i,
      }),
    );
    expect(window.location.hash).toMatch(/^#\/mapa\//);
    expect(screen.getByText('Entrega Q1')).toBeTruthy();
  });

  it('permite renomear, cancelar exclusão e excluir todos os mapas voltando ao estado vazio sem quebrar, com Ctrl+Z restaurando', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());

    // Prepara dado legado salvo no localStorage -> deve migrar para "Mapa principal"
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-leg',
            titulo: 'Objetivo migrado',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: `${hoje}T09:00:00.000Z`,
          },
        ],
        tarefas: [
          {
            id: 'tar-leg-1',
            objetivoId: 'obj-leg',
            unidade: 1,
            parte: 1,
            titulo: 'Migrada 1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: `${hoje}T10:00:00.000Z`,
          },
          {
            id: 'tar-leg-2',
            objetivoId: 'obj-leg',
            unidade: 2,
            parte: 1,
            titulo: 'Migrada 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        conquistas: [],
        focosSemanais: {},
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // Migração preservada no resumo do card
    const lista = screen.getByRole('list', { name: /Lista de mapas/i });
    expect(lista.textContent).toMatch(/Mapa principal/i);
    expect(lista.textContent).toMatch(/1 objetivo · 2 tarefas/i);
    expect(lista.textContent).toMatch(/50%/);

    // Renomeia o mapa
    await user.click(
      within(lista).getByRole('button', {
        name: /Renomear mapa Mapa principal/i,
      }),
    );
    const painelEditar = screen.getByRole('complementary', {
      name: /Editar mapa/i,
    });
    const campoNome = within(painelEditar).getByLabelText(
      /Nome do mapa/i,
    ) as HTMLInputElement;
    expect(campoNome.value).toBe('Mapa principal');
    await user.clear(campoNome);
    await user.type(campoNome, 'Pessoal');
    await user.click(
      within(painelEditar).getByRole('radio', { name: /^Pessoal$/i }),
    );
    await user.click(
      within(painelEditar).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(screen.getByText('Pessoal')).toBeTruthy();
    expect(
      screen
        .getByText('Pessoal')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('pessoal');

    // Inicia exclusão -> move foco para Cancelar e exibe confirmação explícita com quantos objetivos/tarefas serão removidos
    const botaoExcluir = screen.getByRole('button', {
      name: /Excluir mapa Pessoal/i,
    });
    await user.click(botaoExcluir);
    const confirmacao = screen.getByRole('region', {
      name: /Confirmar exclusão de Pessoal/i,
    });
    expect(confirmacao.textContent).toMatch(/1 objetivo e 2 tarefas/i);
    const botaoCancelar = within(confirmacao).getByRole('button', {
      name: /Cancelar/i,
    });
    expect(document.activeElement).toBe(botaoCancelar);

    // Escape cancela confirmação e devolve o foco ao botão Excluir
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('region', { name: /Confirmar exclusão de Pessoal/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Excluir mapa Pessoal/i }),
    );

    // Cancelar pelo botão também devolve foco ao botão Excluir e mantém o mapa intacto
    await user.click(
      screen.getByRole('button', { name: /Excluir mapa Pessoal/i }),
    );
    await user.click(
      within(
        screen.getByRole('region', { name: /Confirmar exclusão de Pessoal/i }),
      ).getByRole('button', { name: /Cancelar/i }),
    );
    expect(screen.getByText('Pessoal')).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Excluir mapa Pessoal/i }),
    );

    // Confirma exclusão do último mapa -> entra no estado vazio seguro com foco em Criar primeiro mapa
    await user.click(
      screen.getByRole('button', { name: /Excluir mapa Pessoal/i }),
    );
    await user.click(
      screen.getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(screen.getByText(/Nenhum mapa criado ainda/i)).toBeTruthy();
    const botaoCriarPrimeiro = screen.getByRole('button', {
      name: /Criar primeiro mapa/i,
    });
    expect(botaoCriarPrimeiro).toBeTruthy();
    expect(document.activeElement).toBe(botaoCriarPrimeiro);

    // Navegar para Hoje ou Semana sem mapas mostra estado seguro sem quebrar
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /^Hoje$/i }));
    expect(screen.getByText(/Nenhum mapa ativo/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Ir para Mapas/i })).toBeTruthy();

    // Volta para Mapas e desfaz a exclusão com Ctrl+Z -> mapa Pessoal e seus dados retornam intactos
    await user.click(screen.getByRole('link', { name: /Ir para Mapas/i }));
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getByText('Pessoal')).toBeTruthy();
    expect(screen.getByText(/1 objetivo · 2 tarefas/i)).toBeTruthy();
  });

  it('exibe tela segura Mapa não encontrado em URL /mapa/:id inexistente e mantém Modo Exemplo isolado dos mapas reais', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/mapa/id-inexistente';
    render(<App />);

    expect(screen.getByText(/Mapa não encontrado/i)).toBeTruthy();
    const linkVoltar = screen.getByRole('link', { name: /Ir para Mapas/i });
    expect(temAlvoMinimo44px(linkVoltar)).toBe(true);
    await user.click(linkVoltar);
    expect(window.location.hash).toBe('#/');

    // Cria um mapa real e garante que o Modo Exemplo não o modifica nem grava no storage
    await user.click(screen.getByRole('button', { name: /Novo mapa/i }));
    const painelNovo = screen.getByRole('complementary', { name: /Novo mapa/i });
    await user.type(
      within(painelNovo).getByLabelText(/Nome do mapa/i),
      'Meu Mapa Real',
    );
    await user.click(
      within(painelNovo).getByRole('button', { name: /Criar mapa/i }),
    );
    const snapshotReal = window.localStorage.getItem(ambiente.storageKey);
    expect(snapshotReal).not.toBeNull();

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    try {
      const header = screen.getByRole('banner');
      await user.click(
        within(header).getByRole('button', { name: /Como usar/i }),
      );
      await user.click(
        screen.getByRole('button', { name: /Explorar mapa de exemplo/i }),
      );

      // Abriu direto o canvas do mapa de exemplo
      expect(window.location.hash).toBe('#/mapa/exemplo-mapa-principal');
      expect(screen.getByText('Lançar projeto pessoal')).toBeTruthy();

      // No Menu Inicial dentro do Modo Exemplo, vê apenas o mapa de exemplo e pode criar mapa temporário
      const nav = screen.getByRole('navigation', {
        name: /Navegação principal/i,
      });
      await user.click(within(nav).getByRole('link', { name: /^Mapas$/i }));
      expect(screen.queryByText('Meu Mapa Real')).toBeNull();
      expect(screen.getByText(/Projeto pessoal \(exemplo\)/i)).toBeTruthy();

      await user.click(screen.getByRole('button', { name: /Novo mapa/i }));
      const painelEx = screen.getByRole('complementary', { name: /Novo mapa/i });
      await user.type(
        within(painelEx).getByLabelText(/Nome do mapa/i),
        'Mapa Temporário Exemplo',
      );
      await user.click(
        within(painelEx).getByRole('button', { name: /Criar mapa/i }),
      );
      expect(screen.getByText('Mapa Temporário Exemplo')).toBeTruthy();
      expect(setItemSpy).not.toHaveBeenCalled();

      // Sair do modo exemplo restaura os mapas reais sem vestígio do exemplo
      const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
      await user.click(
        within(faixa).getByRole('button', { name: /Sair do exemplo/i }),
      );

      expect(screen.getByText('Meu Mapa Real')).toBeTruthy();
      expect(screen.queryByText('Mapa Temporário Exemplo')).toBeNull();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(window.localStorage.getItem(ambiente.storageKey)).toBe(
        snapshotReal,
      );
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('alterna entre mapas pelo seletor rápido diretamente em Semana e Hoje, mantendo links de foco para /mapa/:id e rolagem isolada do drawer no Menu Inicial', async () => {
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
            titulo: 'Trabalho',
            descricao: null,
            cor: 'indigo',
            criadoEm: `${hoje}T09:00:00.000Z`,
            atualizadoEm: `${hoje}T09:00:00.000Z`,
            objetivos: [
              {
                id: 'obj-a',
                titulo: 'Entrega Trabalho',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: null,
                tagIds: [],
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
                criadoEm: `${hoje}T09:00:00.000Z`,
              },
            ],
            tarefas: [
              {
                id: 'tar-a',
                objetivoId: 'obj-a',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Tarefa do Trabalho',
                dataPlanejada: hoje,
                prioridade: 'alta',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
            ],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
          {
            id: 'mapa-b',
            titulo: 'Estudos',
            descricao: null,
            cor: 'esmeralda',
            criadoEm: `${hoje}T09:05:00.000Z`,
            atualizadoEm: `${hoje}T09:05:00.000Z`,
            objetivos: [
              {
                id: 'obj-b',
                titulo: 'Curso React',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'media',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: 'Aula',
                primeiraUnidade: 1,
                ultimaUnidade: 1,
                tarefasPorUnidade: 1,
                prazo: hoje,
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: `${hoje}T09:05:00.000Z`,
              },
            ],
            tarefas: [
              {
                id: 'tar-b',
                objetivoId: 'obj-b',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Aula de Hooks',
                dataPlanejada: hoje,
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
            ],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
        ],
      }),
    );

    render(<App />);

    // Menu Inicial mantém <main> com overflow-clip para o drawer não rolar fora da viewport
    const mainMenu = screen.getByRole('main');
    expect(mainMenu.classList.contains('overflow-clip')).toBe(true);
    expect(mainMenu.firstElementChild?.classList.contains('overflow-y-auto')).toBe(
      true,
    );

    // Navega para Semana: vê Trabalho e link "Ver no Mapa" do foco automático aponta para /mapa/mapa-a?objetivo=obj-a
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /^Semana$/i }));
    expect(screen.getAllByText('Tarefa do Trabalho').length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.queryByText('Aula de Hooks')).toBeNull();
    const linkVerNoMapa = screen.getByRole('link', { name: /Ver no Mapa/i });
    expect(linkVerNoMapa.getAttribute('href')).toBe(
      '#/mapa/mapa-a?objetivo=obj-a',
    );

    // Troca para "Estudos" pelo seletor rápido permanecendo em #/semana
    const seletor = screen.getByRole('button', {
      name: /Mapa ativo: Trabalho\. Alternar mapa/i,
    });
    await user.click(seletor);
    await user.click(
      within(screen.getByRole('region', { name: /Alternar mapa/i })).getByRole(
        'button',
        { name: /Estudos/i },
      ),
    );
    expect(window.location.hash).toBe('#/semana');
    expect(screen.getAllByText('Aula de Hooks').length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.queryByText('Tarefa do Trabalho')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {
        name: /Mapa ativo: Estudos\. Alternar mapa/i,
      }),
    );

    // Vai para Hoje (mostra Estudos) e alterna de volta para Trabalho permanecendo em #/hoje
    await user.click(within(nav).getByRole('link', { name: /^Hoje$/i }));
    expect(screen.getAllByText('Aula de Hooks').length).toBeGreaterThanOrEqual(
      1,
    );
    await user.click(
      screen.getByRole('button', {
        name: /Mapa ativo: Estudos\. Alternar mapa/i,
      }),
    );
    await user.click(
      within(screen.getByRole('region', { name: /Alternar mapa/i })).getByRole(
        'button',
        { name: /Trabalho/i },
      ),
    );
    expect(window.location.hash).toBe('#/hoje');
    expect(
      screen.getAllByText('Tarefa do Trabalho').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Aula de Hooks')).toBeNull();
  });

  it('permite dispensar manualmente o aviso de ação no Menu Inicial e também o oculta automaticamente após 4 segundos', () => {
    vi.useFakeTimers();
    try {
      render(<App />);

      // 1. Atualiza o mapa -> aviso aparece e pode ser fechado manualmente no botão >= 44px
      fireEvent.click(
        screen.getByRole('button', { name: /Renomear mapa Mapa principal/i }),
      );
      const painelEditar = screen.getByRole('complementary', {
        name: /Editar mapa/i,
      });
      const campoNome = within(painelEditar).getByLabelText(/Nome do mapa/i);
      fireEvent.change(campoNome, { target: { value: 'Mapa revisado' } });
      fireEvent.click(
        within(painelEditar).getByRole('button', {
          name: /Salvar alterações/i,
        }),
      );

      expect(screen.getByRole('status').textContent).toMatch(
        /Mapa "Mapa revisado" atualizado/i,
      );
      const botaoDispensar = screen.getByRole('button', {
        name: /Dispensar aviso/i,
      });
      expect(temAlvoMinimo44px(botaoDispensar)).toBe(true);

      fireEvent.click(botaoDispensar);
      expect(screen.queryByRole('status')).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Novo mapa/i }),
      );

      // 2. Atualiza novamente -> some automaticamente após 4000ms
      fireEvent.click(
        screen.getByRole('button', { name: /Renomear mapa Mapa revisado/i }),
      );
      const painelEditar2 = screen.getByRole('complementary', {
        name: /Editar mapa/i,
      });
      fireEvent.change(within(painelEditar2).getByLabelText(/Nome do mapa/i), {
        target: { value: 'Mapa final' },
      });
      fireEvent.click(
        within(painelEditar2).getByRole('button', {
          name: /Salvar alterações/i,
        }),
      );

      expect(screen.getByRole('status').textContent).toMatch(
        /Mapa "Mapa final" atualizado/i,
      );

      act(() => {
        vi.advanceTimersByTime(3999);
      });
      expect(screen.queryByRole('status')).not.toBeNull();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole('status')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('salva e persiste alteração apenas do ícone do mapa (incluindo troca entre ícones e volta ao padrão após recarregar)', async () => {
    const user = userEvent.setup();

    // Simula mapa já salvo no formato multimapa anterior ao campo `icone`
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-principal',
        mapas: [
          {
            id: 'mapa-principal',
            titulo: 'Mapa principal',
            descricao: null,
            cor: 'indigo',
            criadoEm: '2026-04-01T10:00:00.000Z',
            atualizadoEm: '2026-04-01T10:00:00.000Z',
            objetivos: [],
            tarefas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
        ],
        tags: [],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal', tema: 'auto' },
      }),
    );

    const { unmount } = render(<App />);

    // 1. Altera SOMENTE o ícone para "Lançamento" (foguete)
    await user.click(
      screen.getByRole('button', { name: /Renomear mapa Mapa principal/i }),
    );
    const painelEditar1 = screen.getByRole('complementary', {
      name: /Editar mapa/i,
    });
    await user.click(
      within(painelEditar1).getByRole('radio', { name: /^Lançamento$/i }),
    );
    await user.click(
      within(painelEditar1).getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(
      screen
        .getByText('Mapa principal')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('foguete');
    const salvo1 = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ) as { mapas?: { icone?: string | null }[] };
    expect(salvo1.mapas?.[0]?.icone).toBe('foguete');

    // 2. Recarrega o app e confirma persistência + pré-seleção no formulário
    unmount();
    render(<App />);
    expect(
      screen
        .getByText('Mapa principal')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('foguete');

    await user.click(
      screen.getByRole('button', { name: /Renomear mapa Mapa principal/i }),
    );
    const painelEditar2 = screen.getByRole('complementary', {
      name: /Editar mapa/i,
    });
    const radioLancamento = within(painelEditar2).getByRole('radio', {
      name: /^Lançamento$/i,
    }) as HTMLInputElement;
    expect(radioLancamento.checked).toBe(true);

    // 3. Troca para "Estudos" e salva
    await user.click(
      within(painelEditar2).getByRole('radio', { name: /^Estudos$/i }),
    );
    await user.click(
      within(painelEditar2).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(
      screen
        .getByText('Mapa principal')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('estudos');
    const salvo2 = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ) as { mapas?: { icone?: string | null }[] };
    expect(salvo2.mapas?.[0]?.icone).toBe('estudos');

    // 4. Volta para "Mapa (padrão)" (null) e salva
    await user.click(
      screen.getByRole('button', { name: /Renomear mapa Mapa principal/i }),
    );
    const painelEditar3 = screen.getByRole('complementary', {
      name: /Editar mapa/i,
    });
    await user.click(
      within(painelEditar3).getByRole('radio', { name: /^Mapa \(padrão\)$/i }),
    );
    await user.click(
      within(painelEditar3).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(
      screen
        .getByText('Mapa principal')
        .closest('article')
        ?.getAttribute('data-icone-mapa'),
    ).toBe('padrao');
    const salvo3 = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ) as { mapas?: { icone?: string | null }[] };
    expect(salvo3.mapas?.[0]?.icone).toBeNull();
  });

  it('avisa sobre links em outros mapas ao excluir mapa referenciado e limpa os links atomicamente (#91)', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'macro',
        tags: [],
        mapas: [
          {
            id: 'macro',
            titulo: 'Plano 2026',
            descricao: null,
            cor: 'indigo',
            icone: null,
            criadoEm: '2026-12-01T10:00:00.000Z',
            atualizadoEm: '2026-12-01T10:00:00.000Z',
            objetivos: [],
            tarefas: [],
            linksMapas: [
              {
                id: 'lnk-back',
                mapaDestinoId: 'backend',
                objetivoId: null,
                rotulo: null,
              },
            ],
            mapa: { posicoes: { 'lnk:lnk-back': { x: 100, y: 100 } } },
            conquistas: [],
            focosSemanais: {},
          },
          {
            id: 'backend',
            titulo: 'Backend',
            descricao: null,
            cor: 'ciano',
            icone: null,
            criadoEm: '2026-12-01T10:00:00.000Z',
            atualizadoEm: '2026-12-01T10:00:00.000Z',
            objetivos: [],
            tarefas: [],
            linksMapas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
        ],
        configuracoes: {
          limiteDiarioTarefas: 5,
          animacoes: 'desligada',
          tema: 'sistema',
        },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Excluir mapa Backend/i }),
    );
    const confirmacao = screen.getByRole('region', {
      name: /Confirmar exclusão de Backend/i,
    });
    expect(confirmacao.textContent).toMatch(
      /Também removerá 1 link em outro mapa\./i,
    );

    await user.click(
      within(confirmacao).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ) as {
      mapas?: {
        id: string;
        linksMapas?: unknown[];
        mapa?: { posicoes?: Record<string, unknown> };
      }[];
    };
    expect(salvo.mapas).toHaveLength(1);
    expect(salvo.mapas?.[0]?.linksMapas).toEqual([]);
    expect(salvo.mapas?.[0]?.mapa?.posicoes).toEqual({});
  });
});
