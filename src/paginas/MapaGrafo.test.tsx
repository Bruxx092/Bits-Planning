import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { ambiente } from '../config/ambiente';
import { formatarDataLocal } from '../dominio/datas';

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

function semearEstadoComBloqueiosELink() {
  const hoje = dataDaquiADias(0);
  const prazo = dataDaquiADias(10);

  window.localStorage.setItem(
    ambiente.storageKey,
    JSON.stringify({
      versao: 1,
      mapaAtivoId: 'mapa-principal',
      focosSemanais: {},
      tags: [{ id: 'tag-foco', nome: 'Foco', cor: 'indigo' }],
      configuracoes: {
        limiteDiarioTarefas: 6,
        animacoes: 'normal',
        tema: 'sistema',
      },
      mapas: [
        {
          id: 'mapa-principal',
          titulo: 'Plano Principal',
          descricao: null,
          cor: null,
          icone: null,
          criadoEm: '2026-12-01T10:00:00.000Z',
          atualizadoEm: '2026-12-01T10:00:00.000Z',
          objetivos: [
            {
              id: 'meta-1',
              titulo: 'Evolução Técnica',
              paiId: null,
              bloqueadoPorIds: [],
              prioridade: 'alta',
              cor: 'indigo',
              tagIds: ['tag-foco'],
              recompensa: null,
              link: null,
              iconeDataUrl: null,
              nomeUnidade: null,
              primeiraUnidade: null,
              ultimaUnidade: null,
              tarefasPorUnidade: 1,
              prazo,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
            {
              id: 'obj-1',
              titulo: 'Fundamentos',
              paiId: 'meta-1',
              bloqueadoPorIds: [],
              prioridade: 'media',
              cor: null,
              tagIds: [],
              recompensa: null,
              link: null,
              iconeDataUrl: null,
              nomeUnidade: 'Aula',
              primeiraUnidade: 1,
              ultimaUnidade: 2,
              tarefasPorUnidade: 1,
              prazo,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
            {
              id: 'obj-2',
              titulo: 'Projeto Final',
              paiId: null,
              bloqueadoPorIds: ['obj-1'],
              prioridade: 'media',
              cor: 'esmeralda',
              tagIds: [],
              recompensa: null,
              link: null,
              iconeDataUrl: null,
              nomeUnidade: null,
              primeiraUnidade: null,
              ultimaUnidade: null,
              tarefasPorUnidade: 1,
              prazo,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 'tar-1',
              objetivoId: 'obj-1',
              bloqueadaPorIds: [],
              unidade: 1,
              parte: 1,
              titulo: 'Estudar grafos',
              dataPlanejada: hoje,
              prioridade: 'alta',
              tagIds: ['tag-foco'],
              link: null,
              iconeDataUrl: null,
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'tar-2',
              objetivoId: 'obj-2',
              bloqueadaPorIds: ['tar-1'],
              unidade: null,
              parte: null,
              titulo: 'Publicar demo',
              dataPlanejada: prazo,
              prioridade: 'media',
              tagIds: [],
              link: null,
              iconeDataUrl: null,
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          linksMapas: [
            {
              id: 'lnk-1',
              mapaDestinoId: 'mapa-referencias',
              objetivoId: 'obj-1',
              rotulo: 'Referências',
            },
          ],
          mapa: {
            posicoes: {
              'obj:meta-1': { x: 10, y: 20 },
              'obj:obj-1': { x: 310, y: 20 },
              'obj:obj-2': { x: 10, y: 260 },
              'tar:tar-1': { x: 610, y: 20 },
              'tar:tar-2': { x: 310, y: 260 },
              'lnk:lnk-1': { x: 610, y: 120 },
            },
            recolhidos: ['obj-1'],
          },
          conquistas: [],
        },
        {
          id: 'mapa-referencias',
          titulo: 'Biblioteca de Referências',
          descricao: 'Artigos e livros',
          cor: 'violeta',
          icone: 'estudos',
          criadoEm: '2026-12-01T10:00:00.000Z',
          atualizadoEm: '2026-12-01T10:00:00.000Z',
          objetivos: [],
          tarefas: [],
          linksMapas: [],
          mapa: { posicoes: {} },
          conquistas: [],
        },
      ],
    }),
  );
}

describe('Modo Mapa em Grafos (#75)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('alterna entre Cards e Grafo, destaca vizinhança ao selecionar nó e abre os painéis sem alterar EstadoApp', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    const posicoesAntes = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ).mapas[0].mapa.posicoes;

    render(<App />);

    // Cards é o modo padrão
    const botaoCards = screen.getByRole('button', { name: /^Cards$/i });
    const botaoGrafo = screen.getByRole('button', { name: /^Grafo$/i });
    expect(botaoCards.getAttribute('aria-pressed')).toBe('true');
    expect(botaoGrafo.getAttribute('aria-pressed')).toBe('false');

    // No modo Cards, obj-1 está recolhido então tar-1 e lnk-1 não aparecem
    expect(screen.queryByText('Estudar grafos')).toBeNull();

    // Alterna para o modo Grafo — respeita recolhimento e permite expandir direto na pílula do nó
    await user.click(botaoGrafo);

    expect(botaoGrafo.getAttribute('aria-pressed')).toBe('true');
    expect(botaoCards.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: /Tarefa: Estudar grafos/i })).toBeNull();

    await user.click(
      screen.getByRole('button', { name: /Expandir subárvore de Fundamentos/i }),
    );

    expect(
      screen.getByRole('button', { name: /Meta: Evolução Técnica/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Objetivo: Fundamentos/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Tarefa: Estudar grafos/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Mapa vinculado: Referências/i }),
    ).toBeTruthy();
    // Botão de organizar vira Reorganizar grafo e Selecionar vários segue disponível
    expect(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Reorganizar grafo/i }),
    ).toBeTruthy();

    // Clicar em "Estudar grafos" destaca vizinhos diretos (Fundamentos e Publicar demo),
    // esmaece não-vizinhos (Evolução Técnica e Projeto Final) e abre PainelTarefa
    fireEvent.click(
      screen.getByRole('button', { name: /Tarefa: Estudar grafos/i }),
    );

    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(within(painelTarefa).getByText('Estudar grafos')).toBeTruthy();

    const noMeta = document.querySelector('[data-tipo-no="grafo-meta"]');
    const noObjFundamentos = screen
      .getByRole('button', { name: /Objetivo: Fundamentos/i })
      .closest('[data-tipo-no]');
    const noTarDemo = screen
      .getByRole('button', { name: /Tarefa: Publicar demo/i })
      .closest('[data-tipo-no]');

    expect(noMeta?.getAttribute('data-esmaecido-grafo')).toBe('true');
    expect(noObjFundamentos?.getAttribute('data-em-foco-vizinhanca')).toBe(
      'true',
    );
    expect(noTarDemo?.getAttribute('data-em-foco-vizinhanca')).toBe('true');

    // Clicar no Objetivo abre PainelObjetivo funcionando normalmente no modo Grafo
    fireEvent.click(
      screen.getByRole('button', { name: /Objetivo: Fundamentos/i }),
    );
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(within(painelObjetivo).getByDisplayValue('Fundamentos')).toBeTruthy();

    // Clicar no Link de Mapa abre PainelLinkMapa
    fireEvent.click(
      screen.getByRole('button', { name: /Mapa vinculado: Referências/i }),
    );
    const painelLink = screen.getByRole('complementary', {
      name: /Detalhes do link para Biblioteca de Referências/i,
    });
    expect(
      within(painelLink).getByRole('heading', {
        name: 'Biblioteca de Referências',
      }),
    ).toBeTruthy();

    // Clicar em Reorganizar grafo não altera as posições salvas dos Cards
    await user.click(
      screen.getByRole('button', { name: /Reorganizar grafo/i }),
    );
    const estadoSalvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(estadoSalvo.versao).toBe(1);
    expect(estadoSalvo.mapas[0].mapa.posicoes).toEqual(posicoesAntes);

    // Voltar para Cards mantém a seleção atual e retorna aos cards normais
    await user.click(botaoCards);
    expect(botaoCards.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    ).toBeTruthy();
  });

  it('mantém filtro de tags e painel Resumo funcionando no modo Grafo', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));
    await user.click(
      screen.getByRole('button', { name: /Expandir subárvore de Fundamentos/i }),
    );

    await user.click(screen.getByRole('button', { name: /^Tags/i }));
    await user.click(screen.getByRole('button', { name: /^Foco/i }));

    const noTarEstudar = screen
      .getByRole('button', { name: /Tarefa: Estudar grafos/i })
      .closest('[data-tipo-no]');
    const noObjProjeto = screen
      .getByRole('button', { name: /Objetivo: Projeto Final/i })
      .closest('[data-tipo-no]');

    expect(noTarEstudar?.getAttribute('data-corresponde-filtro')).toBe('true');
    expect(noTarEstudar?.getAttribute('data-esmaecido-grafo')).toBeNull();
    expect(noObjProjeto?.getAttribute('data-esmaecido-grafo')).toBe('true');

    // Abre Resumo no modo Grafo e seleciona um objetivo pelo Resumo
    await user.click(screen.getByRole('button', { name: /^Resumo$/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo/i,
    });
    await user.click(
      within(painelResumo).getAllByRole('button', { name: /Projeto Final/i })[0],
    );

    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      within(painelObjetivo).getByDisplayValue('Projeto Final'),
    ).toBeTruthy();
  });

  it('adapta controles no mobile (380px) exibindo alternador Cards | Grafo e dock enxuto no modo Grafo', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = (consulta: string) =>
      ({
        matches:
          consulta.includes('max-width: 767px') ||
          consulta.includes('max-width: 639px'),
        media: consulta,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList;

    try {
      render(<App />);

      const botaoGrafo = screen.getByRole('button', { name: /^Grafo$/i });
      expect(botaoGrafo).toBeTruthy();

      await user.click(botaoGrafo);

      const dock = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
      expect(dock.getAttribute('data-posicao')).toBe('inferior');
      expect(
        within(dock).getByRole('button', { name: /Reorganizar grafo/i }),
      ).toBeTruthy();
      expect(
        within(dock).getByRole('button', { name: /Selecionar vários/i }),
      ).toBeTruthy();
      expect(
        within(dock).getByRole('button', { name: /Resumo/i }),
      ).toBeTruthy();
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });

  it('permite concluir tarefa pelo painel no modo Grafo e respeita animações desligadas', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    salvo.configuracoes.animacoes = 'desligada';
    window.localStorage.setItem(ambiente.storageKey, JSON.stringify(salvo));

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));
    await user.click(
      screen.getByRole('button', { name: /Expandir subárvore de Fundamentos/i }),
    );

    const noMeta = document.querySelector('[data-tipo-no="grafo-meta"]');
    expect(noMeta?.className).not.toContain('transition-');

    fireEvent.click(
      screen.getByRole('button', { name: /Tarefa: Estudar grafos/i }),
    );
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
    );

    // Progresso do objetivo Fundamentos sobe para 100% e a tarefa aparece como concluída
    expect(
      screen.getByRole('button', {
        name: /Tarefa: Estudar grafos — Concluída/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Objetivo: Fundamentos — 100%/i }),
    ).toBeTruthy();
  });

  it('não renderiza imagem quebrada com ICONE_NENHUM, anuncia prioridade alta, aplica borda de foco exclusiva e suporta Desfazer/Refazer no modo Grafo', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    salvo.mapas[0].objetivos[0].iconeDataUrl = 'nenhum';
    salvo.mapas[0].tarefas[0].iconeDataUrl = 'nenhum';
    window.localStorage.setItem(ambiente.storageKey, JSON.stringify(salvo));

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));
    await user.click(
      screen.getByRole('button', { name: /Expandir subárvore de Fundamentos/i }),
    );

    // Nenhuma <img> com src="nenhum" deve ser renderizada
    expect(document.querySelector('img[src="nenhum"]')).toBeNull();

    // Tarefa com prioridade alta anuncia no rótulo acessível e aplica borda exclusiva de foco ao selecionar
    const botaoTarefaAlta = screen.getByRole('button', {
      name: /Tarefa: Estudar grafos — Prioridade alta/i,
    });
    expect(botaoTarefaAlta.getAttribute('aria-pressed')).toBeNull();

    fireEvent.click(botaoTarefaAlta);
    const circuloTarefa = botaoTarefaAlta.querySelector('span');
    expect(circuloTarefa?.className).toContain('border-focus');
    expect(circuloTarefa?.className).not.toContain('border-priority-icon');

    // Excluir tarefa no painel, depois desfazer (Ctrl+Z) restaura o nó no grafo
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Excluir tarefa/i }),
    );
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(
      screen.queryByRole('button', { name: /Tarefa: Estudar grafos/i }),
    ).toBeNull();

    await user.keyboard('{Control>}z{/Control}');
    expect(
      screen.getByRole('button', { name: /Tarefa: Estudar grafos/i }),
    ).toBeTruthy();
  });

  it('permite selecionar vários nós com Shift+clique no modo Grafo e abrir ações em lote', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));
    await user.click(
      screen.getByRole('button', { name: /Expandir subárvore de Fundamentos/i }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Tarefa: Estudar grafos/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Tarefa: Publicar demo/i }),
      { shiftKey: true },
    );

    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    expect(within(painelLote).getByText(/2 tarefas selecionadas/i)).toBeTruthy();
    // Organização direcional exclusiva de Cards não aparece no lote em modo Grafo
    expect(
      within(painelLote).queryByRole('button', { name: /Organizar seleção/i }),
    ).toBeNull();
  });

  it('expõe alças conectáveis e permite criar tarefa livre por duplo clique no fundo do Grafo', async () => {
    const user = userEvent.setup();
    semearEstadoComBloqueiosELink();

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));

    expect(
      document.querySelectorAll('.react-flow__handle.handle-conectavel-mapa')
        .length,
    ).toBeGreaterThan(0);

    const pane = document.querySelector('.react-flow__pane');
    expect(pane).not.toBeNull();
    fireEvent.doubleClick(pane as Element);

    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      within(painelTarefa).getByDisplayValue(/Nova tarefa/i),
    ).toBeTruthy();
  });

  it('exibe estado vazio normalmente quando o mapa não tem itens no modo Grafo', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Grafo$/i }));

    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: /Reorganizar grafo/i })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});
