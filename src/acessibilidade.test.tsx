import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ambiente } from './config/ambiente';
import { formatarDataLocal } from './dominio/datas';

function dataDaquiADias(dias: number): string {
  const agora = new Date();
  return formatarDataLocal(
    new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate() + dias,
      12,
    ),
  );
}

function temAlvoMinimo44px(elemento: HTMLElement, exigirLargura = false): boolean {
  const temAltura =
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]');
  if (!exigirLargura) {
    return temAltura;
  }
  const temLargura =
    elemento.classList.contains('w-11') ||
    elemento.classList.contains('min-w-[44px]');
  return temAltura && temLargura;
}

function verificarEstruturaRolavelPainel(painel: HTMLElement) {
  expect(painel.classList.contains('overflow-clip')).toBe(true);
  const cabecalho = painel.firstElementChild as HTMLElement | null;
  const areaRolagem = cabecalho?.nextElementSibling as HTMLElement | null;
  expect(cabecalho?.classList.contains('shrink-0')).toBe(true);
  expect(areaRolagem?.classList.contains('relative')).toBe(true);
  expect(areaRolagem?.classList.contains('min-h-0')).toBe(true);
  expect(areaRolagem?.classList.contains('flex-1')).toBe(true);
  expect(areaRolagem?.classList.contains('overflow-y-auto')).toBe(true);
  expect(areaRolagem?.classList.contains('overflow-x-hidden')).toBe(true);
  const filhoInterno = areaRolagem?.firstElementChild as HTMLElement | null;
  expect(filhoInterno?.classList.contains('overflow-y-auto')).toBe(false);
}

describe('Qualidade, acessibilidade do canvas e 380px (#15)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('expõe controles de zoom do Mapa com rótulos acessíveis em português e alvos de 44px', () => {
    render(<App />);

    const controles = screen.getByLabelText(/Controles de visualização do Mapa/i);
    const aproximar = within(controles).getByRole('button', {
      name: /Aproximar zoom/i,
    });
    const afastar = within(controles).getByRole('button', {
      name: /Afastar zoom/i,
    });
    const ajustar = within(controles).getByRole('button', {
      name: /Ajustar visualização/i,
    });

    for (const botao of [aproximar, afastar, ajustar]) {
      expect(temAlvoMinimo44px(botao, true)).toBe(true);
    }
  });

  it('garante alvos de toque >= 44px em atalhos de Hoje e PainelResumo e contraste AA em pílulas neutras', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto Principal',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-2',
            titulo: 'Leitura Extra',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 4 }, (_, i) => ({
            id: `t1-${i + 1}`,
            objetivoId: 'obj-1',
            unidade: i + 1,
            parte: 1,
            titulo: `Principal ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
          ...Array.from({ length: 4 }, (_, i) => ({
            id: `t2-${i + 1}`,
            objetivoId: 'obj-2',
            unidade: i + 1,
            parte: 1,
            titulo: `Extra ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 2 },
      }),
    );

    // 1. Verifica contraste das pílulas no Mapa (NoObjetivo, PainelObjetivo, PainelTarefa)
    render(<App />);
    const pilulaPrioridadeAlta = screen
      .getByText('Prioridade alta')
      .closest('span');
    expect(pilulaPrioridadeAlta?.parentElement?.className).toContain(
      'text-priority-text',
    );
    const pilulaPrioridadeMedia = screen
      .getByText('Prioridade média')
      .closest('span');
    expect(pilulaPrioridadeMedia?.parentElement?.className).toContain(
      'text-text',
    );
    expect(pilulaPrioridadeMedia?.parentElement?.className).not.toContain(
      'text-text-2',
    );

    fireEvent.click(screen.getByRole('button', { name: /Projeto Principal/i }));
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    const pilulaAtivo = within(painelObjetivo).getByText('Ativo');
    expect(pilulaAtivo.className).toContain('text-text');
    expect(pilulaAtivo.className).not.toContain('text-text-2');

    fireEvent.click(screen.getByRole('button', { name: /Principal 1/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const pilulaPendente = within(painelTarefa).getByText('Pendente');
    expect(pilulaPendente.className).toContain('text-text');
    expect(pilulaPendente.className).not.toContain('text-text-2');

    // 2. Verifica alvo >= 44px no link "Ajustar capacidade" dentro do PainelResumo
    await user.click(screen.getByRole('button', { name: /Resumo/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    verificarEstruturaRolavelPainel(painelResumo);
    const linkCapacidade = within(painelResumo).getByRole('link', {
      name: /Ajustar capacidade/i,
    });
    expect(temAlvoMinimo44px(linkCapacidade)).toBe(true);

    // 3. Verifica alvo >= 44px no link "Ajustar no Mapa" no aviso de sobrecarga em Hoje
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    const linkAjustarMapa = screen.getByRole('link', {
      name: /Ajustar no Mapa/i,
    });
    expect(temAlvoMinimo44px(linkAjustarMapa)).toBe(true);
  });

  it('desativa transições animadas das barras de progresso no Mapa quando animações estão desligadas ou reduzidas', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Meta Calma',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 't-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'desligada' },
      }),
    );

    render(<App />);

    // NoObjetivo
    const botaoObjetivo = screen.getByRole('button', { name: /Meta Calma/i });
    expect(botaoObjetivo.querySelector('.transition-all')).toBeNull();

    // PainelObjetivo
    fireEvent.click(botaoObjetivo);
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    const barraObjetivo = within(painelObjetivo).getByRole('progressbar');
    expect(barraObjetivo.querySelector('.transition-all')).toBeNull();

    // PainelResumo
    await user.click(screen.getByRole('button', { name: /Resumo/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    expect(painelResumo.querySelector('.transition-all')).toBeNull();
  });

  it('executa todo o fluxo do Mapa 100% por teclado/formulário com labels em todos os campos, nomes em todos os botões e contenção contra overflow em 380px', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    function verificarAcessibilidadeControles(raiz: ParentNode) {
      const campos = raiz.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'input:not([type="hidden"]), select, textarea',
      );
      for (const campo of campos) {
        const temLabelFor =
          Boolean(campo.id) &&
          document.querySelector(`label[for="${CSS.escape(campo.id)}"]`) !==
            null;
        const temLabelPai = campo.closest('label') !== null;
        const temAria =
          Boolean(campo.getAttribute('aria-label')?.trim()) ||
          Boolean(campo.getAttribute('aria-labelledby')?.trim());
        expect(
          temLabelFor || temLabelPai || temAria,
          `Campo sem label associado: ${campo.outerHTML}`,
        ).toBe(true);
      }

      const botoes = raiz.querySelectorAll<HTMLButtonElement>('button');
      for (const botao of botoes) {
        const texto = botao.textContent?.trim() ?? '';
        const aria = botao.getAttribute('aria-label')?.trim() ?? '';
        expect(
          texto.length > 0 || aria.length > 0,
          `Botão sem nome acessível: ${botao.outerHTML}`,
        ).toBe(true);
      }
    }

    // Toolbar do Mapa usa rounded-card no mobile (380px) para não cortar botões ao quebrar linha
    const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
    expect(toolbar.classList.contains('rounded-card')).toBe(true);
    expect(toolbar.classList.contains('rounded-pill')).toBe(false);
    verificarAcessibilidadeControles(container);

    // 1. Criar Meta raiz pelo formulário
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const painelNovo = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    verificarEstruturaRolavelPainel(painelNovo);
    verificarAcessibilidadeControles(painelNovo);

    await user.type(
      within(painelNovo).getByLabelText(/Título do objetivo/i),
      'Meta Carreira',
    );
    await user.click(
      within(painelNovo).getByRole('radio', {
        name: /Sem tarefas iniciais/i,
      }),
    );
    await user.click(
      within(painelNovo).getByRole('button', { name: /Criar objetivo/i }),
    );

    // 2. Criar Objetivo filho vinculado à Meta Carreira
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const painelFilho = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    await user.type(
      within(painelFilho).getByLabelText(/Título do objetivo/i),
      'Estudar Arquitetura',
    );
    await user.selectOptions(
      within(painelFilho).getByLabelText(/Meta principal/i),
      within(painelFilho).getByRole('option', { name: 'Meta Carreira' }),
    );
    await user.clear(
      within(painelFilho).getByLabelText(/Quantidade de tarefas/i),
    );
    await user.type(
      within(painelFilho).getByLabelText(/Quantidade de tarefas/i),
      '2',
    );
    await user.click(
      within(painelFilho).getByRole('button', { name: /Criar objetivo/i }),
    );

    // 3. Desvincular e revincular Objetivo <-> Meta pelo PainelObjetivo (teclado/formulário)
    const botaoFilho = screen.getByRole('button', {
      name: /Estudar Arquitetura/i,
    });
    fireEvent.click(botaoFilho);
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    verificarEstruturaRolavelPainel(painelObjetivo);
    verificarAcessibilidadeControles(painelObjetivo);

    await user.selectOptions(
      within(painelObjetivo).getByLabelText(/Meta principal/i),
      '',
    );
    await user.click(
      within(painelObjetivo).getByRole('button', { name: /Salvar alterações/i }),
    );
    await user.click(
      within(painelObjetivo).getByRole('button', { name: /^Distribuir$/i }),
    );
    await user.keyboard('{Escape}');

    // 4. Criar tarefa livre, vincular ao objetivo e desligar pelo PainelTarefa
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    verificarEstruturaRolavelPainel(painelTarefa);
    verificarAcessibilidadeControles(painelTarefa);

    await user.selectOptions(
      within(painelTarefa).getByLabelText(/^Objetivo$/i),
      within(painelTarefa).getByRole('option', { name: 'Estudar Arquitetura' }),
    );
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Salvar alterações/i }),
    );
    await user.click(
      within(painelTarefa).getByRole('button', {
        name: /Desligar do objetivo/i,
      }),
    );
    await user.keyboard('{Escape}');

    // 5. Organizar tarefas + conferir PainelSelecaoLote, Hoje e Ajustes
    await user.click(
      screen.getByRole('button', { name: /Organizar tarefas/i }),
    );
    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    verificarEstruturaRolavelPainel(painelLote);
    verificarAcessibilidadeControles(painelLote);
    await user.keyboard('{Escape}');

    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    for (const link of within(nav).getAllByRole('link')) {
      expect(temAlvoMinimo44px(link)).toBe(true);
    }

    await user.click(within(nav).getByRole('link', { name: /Semana/i }));
    verificarAcessibilidadeControles(container);
    await user.click(screen.getByRole('button', { name: /^Manual$/i }));
    verificarAcessibilidadeControles(container);
    await user.click(screen.getByRole('button', { name: /Cancelar/i }));

    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    verificarAcessibilidadeControles(container);

    await user.click(within(nav).getByRole('link', { name: /Ajustes/i }));
    verificarAcessibilidadeControles(container);
  });

  it('garante alvos >= 44px, nomes acessíveis e contenção contra overflow no guia Como usar e na faixa de modo exemplo (#62)', async () => {
    const user = userEvent.setup();
    render(<App />);

    const header = screen.getByRole('banner');
    const botaoBarra = within(header).getByRole('button', {
      name: /Como usar/i,
    });
    expect(temAlvoMinimo44px(botaoBarra)).toBe(true);

    await user.click(botaoBarra);
    const painel = screen.getByRole('complementary', { name: /Como usar/i });
    verificarEstruturaRolavelPainel(painel);

    const botaoExplorar = within(painel).getByRole('button', {
      name: /Explorar mapa de exemplo/i,
    });
    expect(temAlvoMinimo44px(botaoExplorar)).toBe(true);

    await user.click(botaoExplorar);
    const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
    for (const botao of within(faixa).getAllByRole('button')) {
      expect(temAlvoMinimo44px(botao)).toBe(true);
    }
  });

  it('mantém alvos >= 44px, nomes acessíveis e dicas recolhidas no fluxo mobile completo (#64)', async () => {
    const user = userEvent.setup();
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 767px)' ||
        query === '(max-width: 639px)' ||
        query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      render(<App />);

      // Dock inferior unificado (#70) com alvos >= 44px em todos os botões (incluindo +)
      const dock = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
      expect(dock.getAttribute('data-posicao')).toBe('inferior');
      const botaoAdicionar = within(dock).getByRole('button', {
        name: /Adicionar ao Mapa/i,
      });
      expect(temAlvoMinimo44px(botaoAdicionar, true)).toBe(true);
      for (const botao of within(dock).getAllByRole('button')) {
        expect(temAlvoMinimo44px(botao)).toBe(true);
      }

      // Entra no modo exemplo pelo atalho do estado vazio -> dicas iniciam recolhidas no mobile
      const main = screen.getByRole('main');
      await user.click(within(main).getByRole('button', { name: /Como usar/i }));
      await user.click(
        screen.getByRole('button', { name: /Explorar mapa de exemplo/i }),
      );

      const faixa = screen.getByRole('region', { name: /Modo exemplo/i });
      expect(faixa.textContent).not.toMatch(/No Mapa, experimente:/i);
      for (const botao of within(faixa).getAllByRole('button')) {
        expect(temAlvoMinimo44px(botao)).toBe(true);
      }

      // Concluir tarefa pelo PainelTarefa posiciona Celebracao abaixo do cabeçalho no mobile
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
      const feedbackEl = screen.getByLabelText(/Feedback de progresso/i);
      expect(feedbackEl.getAttribute('data-posicao-mobile')).toBe(
        'topo-painel',
      );

      // Botões Desfazer e Refazer na barra superior mantêm alvo >= 44x44px e atalhos declarados no mobile (#69)
      const header = screen.getByRole('banner');
      const botaoDesfazer = within(header).getByRole('button', {
        name: /^Desfazer$/i,
      }) as HTMLButtonElement;
      const botaoRefazer = within(header).getByRole('button', {
        name: /^Refazer$/i,
      }) as HTMLButtonElement;
      expect(temAlvoMinimo44px(botaoDesfazer, true)).toBe(true);
      expect(temAlvoMinimo44px(botaoRefazer, true)).toBe(true);
      expect(botaoDesfazer.getAttribute('aria-keyshortcuts')).toContain(
        'Control+Z',
      );
      expect(botaoRefazer.getAttribute('aria-keyshortcuts')).toContain(
        'Control+Y',
      );
      expect(botaoDesfazer.disabled).toBe(false);
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });

  it('integra atalhos de navegação e preferência de animações nas demonstrações visuais do Como usar (#67 e #98)', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 4, animacoes: 'reduzida' },
      }),
    );

    render(<App />);

    const header = screen.getByRole('banner');
    const gatilhoComoUsar = within(header).getByRole('button', {
      name: /Como usar/i,
    });
    await user.click(gatilhoComoUsar);

    const painel = screen.getByRole('complementary', { name: /Como usar/i });
    const demonstracoes = within(painel).getAllByRole('img');
    expect(demonstracoes).toHaveLength(7);
    for (const demo of demonstracoes) {
      expect(demo.getAttribute('data-animacao')).toBe('reduzida');
    }

    const botaoAbrirMapas = within(painel).getByRole('button', {
      name: /Abrir Mapas/i,
    });
    expect(temAlvoMinimo44px(botaoAbrirMapas)).toBe(true);
    await user.click(botaoAbrirMapas);

    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(window.location.hash).toBe('#/');
    expect(document.activeElement).toBe(gatilhoComoUsar);

    await user.click(gatilhoComoUsar);
    const painelReaberto = screen.getByRole('complementary', {
      name: /Como usar/i,
    });
    const botaoAbrirHoje = within(painelReaberto).getByRole('button', {
      name: /Abrir Hoje/i,
    });
    expect(temAlvoMinimo44px(botaoAbrirHoje)).toBe(true);
    await user.click(botaoAbrirHoje);

    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(window.location.hash).toBe('#/hoje');
    expect(document.activeElement).toBe(gatilhoComoUsar);
  });

  it('garante acessibilidade por teclado, labels, alvos >= 44px e estrutura rolável no Menu Inicial e no seletor de mapas (#90)', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/';
    const { container } = render(<App />);

    expect(screen.getByRole('heading', { name: /Seus mapas/i })).toBeTruthy();

    // Abre o painel Novo mapa e valida estrutura rolável e labels de todos os campos
    const botaoNovoMapa = screen.getByRole('button', { name: /Novo mapa/i });
    expect(temAlvoMinimo44px(botaoNovoMapa)).toBe(true);
    await user.click(botaoNovoMapa);

    const painelNovoMapa = screen.getByRole('complementary', {
      name: /Novo mapa/i,
    });
    verificarEstruturaRolavelPainel(painelNovoMapa);

    const campos = painelNovoMapa.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >('input:not([type="hidden"]), textarea');
    for (const campo of campos) {
      const temLabelFor =
        Boolean(campo.id) &&
        document.querySelector(`label[for="${CSS.escape(campo.id)}"]`) !== null;
      const temLabelPai = campo.closest('label') !== null;
      expect(temLabelFor || temLabelPai).toBe(true);
    }

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Novo mapa/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoNovoMapa);

    // Abre o mapa principal e valida alvo >= 44px e Escape no seletor rápido de mapas
    await user.click(
      screen.getByRole('button', { name: /Abrir mapa Mapa principal/i }),
    );
    const seletorMapa = screen.getByRole('button', {
      name: /Mapa ativo: Mapa principal\. Alternar mapa/i,
    });
    expect(temAlvoMinimo44px(seletorMapa)).toBe(true);
    await user.click(seletorMapa);
    const popover = screen.getByRole('region', { name: /Alternar mapa/i });
    for (const botao of within(popover).getAllByRole('button')) {
      expect(temAlvoMinimo44px(botao)).toBe(true);
    }
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: /Alternar mapa/i })).toBeNull();
    expect(document.activeElement).toBe(seletorMapa);

    // Verifica que nenhum botão na tela ficou sem nome acessível
    for (const botao of container.querySelectorAll<HTMLButtonElement>('button')) {
      const texto = botao.textContent?.trim() ?? '';
      const aria = botao.getAttribute('aria-label')?.trim() ?? '';
      expect(texto.length > 0 || aria.length > 0).toBe(true);
    }
  });
});
