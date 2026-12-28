import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ambiente } from '../config/ambiente';
import { formatarDataLocal } from '../dominio/datas';
import { deslocarSemana, inicioDaSemana } from '../dominio/semana';

function adicionarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  return formatarDataLocal(new Date(ano, mes - 1, dia + dias, 12));
}

describe('Semana — navegação e quadro semanal (#56)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/';
  });

  it('exibe a navegação Mapas · Mapa · Semana · Hoje · Ajustes e abre a rota #/semana com as 7 colunas da semana', async () => {
    const user = userEvent.setup();
    render(<App />);

    const nav = screen.getByRole('navigation', {
      name: /Navegação principal/i,
    });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Mapas',
      'Mapa',
      'Semana',
      'Hoje',
      'Ajustes',
    ]);

    await user.click(within(nav).getByRole('link', { name: /Semana/i }));

    expect(window.location.hash).toBe('#/semana');
    expect(
      screen.getByRole('heading', { level: 2, name: /^Semana$/i }),
    ).toBeTruthy();

    for (const dia of [
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado',
      'Domingo',
    ]) {
      expect(
        screen.getByRole('region', { name: new RegExp(dia, 'i') }),
      ).toBeTruthy();
    }
  });

  it('navega entre semanas, oculta objetivos pausados, conclui/reabre atualizando carga e celebração e abre PainelTarefa', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const segundaAtual = inicioDaSemana(hoje);
    const tercaAtual = adicionarDias(segundaAtual, 1);
    const segundaProxima = deslocarSemana(segundaAtual, 1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-ativo',
            titulo: 'Estudar TypeScript',
            paiId: null,
            prioridade: 'alta',
            recompensa: 'Tomar um café especial',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: segundaProxima,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-pausado',
            titulo: 'Curso em Pausa',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: segundaProxima,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'pausado',
            criadoEm: '2026-12-01T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-ativo',
            unidade: 1,
            parte: 1,
            titulo: 'Praticar generics',
            dataPlanejada: segundaAtual,
            prioridade: 'alta',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-pausada',
            objetivoId: 'obj-pausado',
            unidade: 1,
            parte: 1,
            titulo: 'Revisar aula pausada',
            dataPlanejada: tercaAtual,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-proxima',
            objetivoId: 'obj-ativo',
            unidade: 2,
            parte: 1,
            titulo: 'Projeto da próxima semana',
            dataPlanejada: segundaProxima,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 2, animacoes: 'reduzida' },
      }),
    );

    window.location.hash = '#/semana';
    render(<App />);

    // Coluna de segunda tem tarefa ativa com carga 1 / 2
    const colunaSegunda = screen.getByRole('region', {
      name: /Segunda-feira/i,
    });
    expect(within(colunaSegunda).getByText('1 / 2')).toBeTruthy();
    expect(within(colunaSegunda).getByText('Praticar generics')).toBeTruthy();

    // Coluna de terça oculta a tarefa do objetivo pausado e mantém carga 0 / 2
    const colunaTerca = screen.getByRole('region', { name: /Terça-feira/i });
    expect(within(colunaTerca).queryByText('Revisar aula pausada')).toBeNull();
    expect(within(colunaTerca).getByText('0 / 2')).toBeTruthy();

    // Navega para próxima semana e volta para esta semana
    await user.click(screen.getByRole('button', { name: /Próxima semana/i }));
    expect(screen.getByText('Projeto da próxima semana')).toBeTruthy();
    expect(screen.queryByText('Praticar generics')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Esta semana/i }));
    expect(screen.getByText('Praticar generics')).toBeTruthy();

    // Conclui tarefa em 1 clique -> carga cai para 0 / 2 e dispara feedback de progresso
    const colunaSegundaAtual = screen.getByRole('region', {
      name: /Segunda-feira/i,
    });
    await user.click(
      within(colunaSegundaAtual).getByRole('button', {
        name: /Concluir Praticar generics/i,
      }),
    );
    expect(within(colunaSegundaAtual).getByText('0 / 2')).toBeTruthy();
    expect(within(colunaSegundaAtual).getByText('Concluída')).toBeTruthy();
    expect(screen.getByLabelText(/Feedback de progresso/i)).toBeTruthy();

    // Reabre tarefa -> carga volta para 1 / 2
    await user.click(
      within(colunaSegundaAtual).getByRole('button', {
        name: /Reabrir Praticar generics/i,
      }),
    );
    expect(within(colunaSegundaAtual).getByText('1 / 2')).toBeTruthy();

    // Clicar no cartão abre PainelTarefa
    await user.click(
      within(colunaSegundaAtual).getByRole('button', {
        name: /^Praticar generics/i,
      }),
    );
    expect(
      screen.getByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeTruthy();
  });

  it('move tarefa entre dias por arrastar e soltar e por seletor acessível, refletindo em Hoje e bloqueando com alerta acima do limite diário', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const segunda = inicioDaSemana(hoje);
    const terca = adicionarDias(segunda, 1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto Kanban',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(segunda, 6),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-seg',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa Segunda',
            dataPlanejada: segunda,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-ter',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa Terça',
            dataPlanejada: terca,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 1, animacoes: 'reduzida' },
      }),
    );

    window.location.hash = '#/semana';
    render(<App />);

    const colunaSegunda = screen.getByRole('region', {
      name: /Segunda-feira/i,
    });
    const colunaTerca = screen.getByRole('region', { name: /Terça-feira/i });
    const colunaQuarta = screen.getByRole('region', { name: /Quarta-feira/i });

    // 1. Arrastar tar-seg para terça (que já está com 1/1) -> bloqueia com role="alert"
    const cartaoSegunda = within(colunaSegunda)
      .getByText('Tarefa Segunda')
      .closest('li');
    expect(cartaoSegunda).not.toBeNull();
    expect(cartaoSegunda?.getAttribute('draggable')).toBe('true');

    const dataTransfer = {
      dados: {} as Record<string, string>,
      effectAllowed: 'move',
      dropEffect: 'move',
      setData(tipo: string, valor: string) {
        this.dados[tipo] = valor;
      },
      getData(tipo: string) {
        return this.dados[tipo] ?? '';
      },
    };

    fireEvent.dragStart(cartaoSegunda as HTMLElement, { dataTransfer });
    fireEvent.dragOver(colunaTerca, { dataTransfer });
    fireEvent.drop(colunaTerca, { dataTransfer });

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(/Limite diário atingido/i);
    // Permanece em segunda
    expect(within(colunaSegunda).getByText('Tarefa Segunda')).toBeTruthy();

    // 2. Arrastar tar-seg para quarta (0/1) -> sucesso!
    fireEvent.dragStart(cartaoSegunda as HTMLElement, { dataTransfer });
    fireEvent.dragOver(colunaQuarta, { dataTransfer });
    fireEvent.drop(colunaQuarta, { dataTransfer });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(within(colunaQuarta).getByText('Tarefa Segunda')).toBeTruthy();
    expect(within(colunaQuarta).getByText('1 / 1')).toBeTruthy();
    expect(within(colunaSegunda).getByText('0 / 1')).toBeTruthy();

    // 3. Mover via seletor acessível (teclado/formulário): tentar mover de quarta para terça (cheia) bloqueia; mover para hoje funciona e reflete em Hoje
    const seletorQuarta = within(colunaQuarta).getByLabelText(
      /Mover Tarefa Segunda para outro dia/i,
    );
    await user.selectOptions(seletorQuarta, terca);
    expect(screen.getByRole('alert').textContent).toMatch(
      /Limite diário atingido/i,
    );
    expect(within(colunaQuarta).getByText('Tarefa Segunda')).toBeTruthy();

    // Se hoje for terça (ocupada), libera terça primeiro ou move para hoje quando livre
    const destinoHoje = hoje === terca ? segunda : hoje;
    await user.selectOptions(seletorQuarta, destinoHoje);
    expect(screen.queryByRole('alert')).toBeNull();

    if (destinoHoje === hoje) {
      const nav = screen.getByRole('navigation', {
        name: /Navegação principal/i,
      });
      await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
      const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
      expect(within(listaHoje).getByText('Tarefa Segunda')).toBeTruthy();
    }
  });

  it('exibe Foco da semana híbrido: sugestão automática, personalização manual por semana e retorno ao automático ao limpar', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const segundaAtual = inicioDaSemana(hoje);
    const segundaProxima = deslocarSemana(segundaAtual, 1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-alta',
            titulo: 'Lançar v1',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(segundaAtual, 4),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-baixa',
            titulo: 'Organizar leituras',
            paiId: null,
            prioridade: 'baixa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(segundaProxima, 5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-alta',
            objetivoId: 'obj-alta',
            unidade: 1,
            parte: 1,
            titulo: 'Publicar versão',
            dataPlanejada: segundaAtual,
            prioridade: 'alta',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-baixa',
            objetivoId: 'obj-baixa',
            unidade: 1,
            parte: 1,
            titulo: 'Separar artigos',
            dataPlanejada: segundaAtual,
            prioridade: 'baixa',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-prox',
            objetivoId: 'obj-baixa',
            unidade: 2,
            parte: 1,
            titulo: 'Ler capítulo 1',
            dataPlanejada: segundaProxima,
            prioridade: 'baixa',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 4, animacoes: 'reduzida' },
      }),
    );

    window.location.hash = '#/semana';
    render(<App />);

    // 1. Sugestão automática destaca o objetivo de maior prioridade na semana
    const blocoFoco = screen.getByRole('region', { name: /Foco da semana/i });
    expect(within(blocoFoco).getByText('Sugestão automática')).toBeTruthy();
    expect(within(blocoFoco).getByText('Lançar v1')).toBeTruthy();
    expect(within(blocoFoco).getByText(/Motivo:/i)).toBeTruthy();

    // 2. Alternar para foco manual com outro objetivo + frase curta
    await user.click(
      within(blocoFoco).getByRole('button', { name: /^Manual$/i }),
    );
    await user.selectOptions(
      within(blocoFoco).getByLabelText(/Objetivo ou Meta em foco/i),
      'obj-baixa',
    );
    await user.type(
      within(blocoFoco).getByLabelText(/Frase de foco/i),
      'Fechar leituras sem pressa',
    );
    await user.click(
      within(blocoFoco).getByRole('button', { name: /Salvar foco/i }),
    );

    expect(
      within(blocoFoco).getByRole('button', { name: /^Manual$/i }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(within(blocoFoco).getByText('Organizar leituras')).toBeTruthy();
    expect(
      within(blocoFoco).getByText('Fechar leituras sem pressa'),
    ).toBeTruthy();

    // Persiste no localStorage sob a chave da segunda-feira atual em focosSemanais global
    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(salvo.focosSemanais[segundaAtual]).toEqual({
      objetivoId: 'obj-baixa',
      texto: 'Fechar leituras sem pressa',
    });

    // 3. Na próxima semana, o foco é independente (automático = Organizar leituras)
    await user.click(screen.getByRole('button', { name: /Próxima semana/i }));
    const blocoFocoProxima = screen.getByRole('region', {
      name: /Foco da semana/i,
    });
    expect(within(blocoFocoProxima).getByText('Sugestão automática')).toBeTruthy();
    expect(within(blocoFocoProxima).getByText('Organizar leituras')).toBeTruthy();

    // Volta para esta semana e clica em Automático -> limpa o manual e retorna à sugestão automática (Lançar v1)
    await user.click(screen.getByRole('button', { name: /Esta semana/i }));
    const blocoFocoAtual = screen.getByRole('region', {
      name: /Foco da semana/i,
    });
    expect(
      within(blocoFocoAtual).getByRole('button', { name: /^Manual$/i }).getAttribute('aria-pressed'),
    ).toBe('true');
    await user.click(
      within(blocoFocoAtual).getByRole('button', { name: /^Automático$/i }),
    );

    expect(within(blocoFocoAtual).getByText('Sugestão automática')).toBeTruthy();
    expect(within(blocoFocoAtual).getByText('Lançar v1')).toBeTruthy();
  });

  it('exibe selo de bloqueio, desabilita conclusão rápida enquanto bloqueada e destrava ao concluir pré-requisito (#57)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Etapa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(hoje, 5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Preparar dados',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-2',
            objetivoId: 'obj-1',
            bloqueadaPorIds: ['t-1'],
            unidade: 2,
            parte: 1,
            titulo: 'Gerar relatório',
            dataPlanejada: hoje,
            prioridade: 'alta',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    window.location.hash = '#/semana';
    render(<App />);

    expect(screen.getByText(/Bloqueada por: Preparar dados/i)).toBeTruthy();
    const botaoConcluirBloqueada = screen.getByRole('button', {
      name: /Concluir Gerar relatório/i,
    }) as HTMLButtonElement;
    expect(botaoConcluirBloqueada.disabled).toBe(true);

    // Conclui o pré-requisito -> destrava Gerar relatório imediatamente
    await user.click(
      screen.getByRole('button', { name: /Concluir Preparar dados/i }),
    );
    expect(screen.queryByText(/Bloqueada por: Preparar dados/i)).toBeNull();
    const botaoLiberado = screen.getByRole('button', {
      name: /Concluir Gerar relatório/i,
    }) as HTMLButtonElement;
    expect(botaoLiberado.disabled).toBe(false);

    await user.click(botaoLiberado);
    expect(
      screen.getByRole('button', { name: /Reabrir Gerar relatório/i }),
    ).toBeTruthy();
  });

  it('oferece atalhos rápidos pelos 7 dias da semana e controle direto visível (>= 44px) para mover tarefas por toque no mobile (#64)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const segunda = inicioDaSemana(hoje);
    const quarta = adicionarDias(segunda, 2);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-sem-mob',
            titulo: 'Plano Mobile',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(segunda, 6),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-sem-mob',
            objetivoId: 'obj-sem-mob',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Revisar entrega',
            dataPlanejada: segunda,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 4, animacoes: 'reduzida' },
      }),
    );

    window.location.hash = '#/semana';
    render(<App />);

    // Barra rápida dos 7 dias no mobile com alvos >= 44px
    const barraDias = screen.getByRole('navigation', {
      name: /Ir para um dia da semana/i,
    });
    const atalhosDias = within(barraDias).getAllByRole('button');
    expect(atalhosDias).toHaveLength(7);
    for (const botaoDia of atalhosDias) {
      expect(botaoDia.classList.contains('min-h-[44px]')).toBe(true);
    }

    // Tocar num atalho de dia aciona scrollIntoView respeitando animações reduzidas
    const colunaQuartaInicial = screen.getByRole('region', {
      name: /Quarta-feira/i,
    });
    const scrollIntoViewMock = vi.fn();
    colunaQuartaInicial.scrollIntoView = scrollIntoViewMock;
    await user.click(
      within(barraDias).getByRole('button', { name: /Ir para Quarta-feira/i }),
    );
    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: 'auto',
      block: 'start',
    });

    // Seletor direto de mover dia tem borda visível no mobile, alvo >= 44px e move sem HTML5 drag-and-drop
    const colunaSegunda = screen.getByRole('region', {
      name: /Segunda-feira/i,
    });
    const seletorMover = within(colunaSegunda).getByLabelText(
      /Mover Revisar entrega para outro dia/i,
    );
    expect(seletorMover.classList.contains('min-h-[44px]')).toBe(true);
    expect(seletorMover.className).toContain('border-border');
    expect(seletorMover.className).toContain('bg-canvas');

    await user.selectOptions(seletorMover, quarta);
    const colunaQuarta = screen.getByRole('region', {
      name: /Quarta-feira/i,
    });
    expect(within(colunaQuarta).getByText('Revisar entrega')).toBeTruthy();
  });

  it('reflete a cor efetiva (incluindo herança da Meta) nos cartões da Semana e no Foco da semana (#72)', () => {
    const hoje = formatarDataLocal(new Date());
    window.location.hash = '#/semana';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-carreira',
            titulo: 'Carreira',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'violeta',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(hoje, 10),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-filho',
            titulo: 'Portfólio',
            paiId: 'meta-carreira',
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: null,
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Etapa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: adicionarDias(hoje, 5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-port-1',
            objetivoId: 'obj-filho',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Publicar estudo de caso',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-port-feita',
            objetivoId: 'obj-filho',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Revisar texto inicial',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'feita',
            concluidaEm: '2026-12-01T12:00:00.000Z',
          },
          {
            id: 'tar-port-bloqueada',
            objetivoId: 'obj-filho',
            bloqueadaPorIds: ['tar-port-1'],
            unidade: 3,
            parte: 1,
            titulo: 'Divulgar portfólio',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        focosSemanais: {},
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    const blocoFoco = screen.getByRole('region', { name: /Foco da semana/i });
    expect(blocoFoco.getAttribute('data-cor-categoria')).toBe('violeta');
    expect(within(blocoFoco).getByText('Portfólio')).toBeTruthy();

    const itemTarefa = screen
      .getByText('Publicar estudo de caso')
      .closest('li');
    expect(itemTarefa?.getAttribute('data-cor-categoria')).toBe('violeta');
    expect(
      within(itemTarefa!)
        .getByText('Portfólio')
        .closest('[data-cor-categoria]')
        ?.getAttribute('data-cor-categoria'),
    ).toBe('violeta');

    // Concluída e bloqueada preservam seus selos de status junto com o vínculo colorido
    const itemFeita = screen.getByText('Revisar texto inicial').closest('li');
    expect(itemFeita?.getAttribute('data-cor-categoria')).toBe('violeta');
    expect(within(itemFeita!).getByText('Concluída')).toBeTruthy();

    const itemBloqueada = screen.getByText('Divulgar portfólio').closest('li');
    expect(itemBloqueada?.getAttribute('data-cor-categoria')).toBe('violeta');
    expect(within(itemBloqueada!).getByText('Bloqueada')).toBeTruthy();
  });

  it('filtra tarefas por tags (incluindo herança do objetivo e lógica OU) mantendo a carga real do dia e permite editar tags no PainelTarefa (#71)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const prazo = adicionarDias(hoje, 7);
    window.location.hash = '#/semana';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        tags: [
          { id: 'tag-prod', nome: 'Produto', cor: 'indigo' },
          { id: 'tag-leitura', nome: 'Leitura', cor: 'esmeralda' },
        ],
        objetivos: [
          {
            id: 'obj-prod',
            titulo: 'Lançar App',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'indigo',
            tagIds: ['tag-prod'],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Etapa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T08:00:00.000Z',
          },
          {
            id: 'obj-pessoal',
            titulo: 'Rotina',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            cor: null,
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Etapa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T08:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-prod',
            objetivoId: 'obj-prod',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Publicar release',
            dataPlanejada: hoje,
            prioridade: 'alta',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-leitura',
            objetivoId: 'obj-pessoal',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Ler artigo técnico',
            dataPlanejada: hoje,
            prioridade: 'media',
            tagIds: ['tag-leitura'],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-outra',
            objetivoId: 'obj-pessoal',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Arrumar mesa',
            dataPlanejada: hoje,
            prioridade: 'baixa',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // Todas as 3 tarefas aparecem inicialmente; só t-leitura exibe pílula própria "Leitura"
    expect(screen.getByText('Publicar release')).toBeTruthy();
    expect(screen.getByText('Ler artigo técnico')).toBeTruthy();
    expect(screen.getByText('Arrumar mesa')).toBeTruthy();
    const itemLeitura = screen.getByText('Ler artigo técnico').closest('li');
    expect(within(itemLeitura!).getByText('Leitura')).toBeTruthy();

    // Filtra por "Produto" -> tarefa herda tag do objetivo "Lançar App"
    const barra = screen.getByRole('region', { name: 'Filtrar por tags' });
    await user.click(within(barra).getByRole('button', { name: 'Produto' }));
    expect(screen.getByText('Publicar release')).toBeTruthy();
    expect(screen.queryByText('Ler artigo técnico')).toBeNull();
    expect(screen.queryByText('Arrumar mesa')).toBeNull();
    // Carga real do dia permanece 3 / 6 (não altera dados planejados)
    expect(screen.getByText('3 / 6')).toBeTruthy();

    // Lógica OU: adiciona "Leitura"
    await user.click(within(barra).getByRole('button', { name: 'Leitura' }));
    expect(screen.getByText('Publicar release')).toBeTruthy();
    expect(screen.getByText('Ler artigo técnico')).toBeTruthy();
    expect(screen.queryByText('Arrumar mesa')).toBeNull();

    // Limpa filtro
    await user.click(
      within(barra).getByRole('button', { name: 'Limpar filtro' }),
    );
    expect(screen.getByText('Arrumar mesa')).toBeTruthy();

    // Abre PainelTarefa na Semana e aplica tag existente "Leitura" em "Arrumar mesa"
    await user.click(screen.getByRole('button', { name: /^Arrumar mesa/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painel).getByRole('button', { name: 'Adicionar tag Leitura' }),
    );
    expect(
      within(painel).getByRole('button', { name: 'Remover tag Leitura' }),
    ).toBeTruthy();
    await user.click(
      within(painel).getByRole('button', { name: /Fechar painel da tarefa/i }),
    );

    const itemArrumar = screen.getByText('Arrumar mesa').closest('li');
    expect(within(itemArrumar!).getByText('Leitura')).toBeTruthy();
  });

  it('exibe visão unificada por padrão em Semana, filtra por mapa + tags, impõe limite diário global e salva foco global com Ctrl+Z (#92)', async () => {
    const user = userEvent.setup();
    const hoje = formatarDataLocal(new Date());
    const segundaAtual = inicioDaSemana(hoje);
    const tercaAtual = adicionarDias(segundaAtual, 1);
    const prazo = adicionarDias(hoje, 10);
    window.location.hash = '#/semana';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-trabalho',
        tags: [{ id: 'tag-estudo', nome: 'Estudo', cor: 'esmeralda' }],
        focosSemanais: {},
        mapas: [
          {
            id: 'mapa-trabalho',
            titulo: 'Trabalho',
            descricao: null,
            cor: 'indigo',
            icone: 'trabalho',
            criadoEm: '2026-12-01T08:00:00.000Z',
            atualizadoEm: '2026-12-01T08:00:00.000Z',
            objetivos: [
              {
                id: 'obj-trabalho',
                titulo: 'Entregar API',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: 'indigo',
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: 'Etapa',
                primeiraUnidade: 1,
                ultimaUnidade: 1,
                tarefasPorUnidade: 1,
                prazo,
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T08:00:00.000Z',
              },
            ],
            tarefas: [
              {
                id: 't-trab-seg',
                objetivoId: 'obj-trabalho',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Revisar deploy',
                dataPlanejada: segundaAtual,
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
          },
          {
            id: 'mapa-faculdade',
            titulo: 'Faculdade',
            descricao: null,
            cor: 'esmeralda',
            icone: 'formatura',
            criadoEm: '2026-12-01T09:00:00.000Z',
            atualizadoEm: '2026-12-01T09:00:00.000Z',
            objetivos: [
              {
                id: 'obj-faculdade',
                titulo: 'Algoritmos',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'media',
                cor: 'esmeralda',
                tagIds: ['tag-estudo'],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: 'Lista',
                primeiraUnidade: 1,
                ultimaUnidade: 2,
                tarefasPorUnidade: 1,
                prazo,
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T09:00:00.000Z',
              },
            ],
            tarefas: [
              {
                id: 't-fac-seg',
                objetivoId: 'obj-faculdade',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Lista de grafos',
                dataPlanejada: segundaAtual,
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
              {
                id: 't-fac-ter',
                objetivoId: 'obj-faculdade',
                bloqueadaPorIds: [],
                unidade: 2,
                parte: 1,
                titulo: 'Estudar árvores',
                dataPlanejada: tercaAtual,
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
              {
                id: 't-fac-solta',
                objetivoId: null,
                bloqueadaPorIds: [],
                unidade: null,
                parte: null,
                titulo: 'Separar caderno',
                dataPlanejada: tercaAtual,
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
          },
        ],
        configuracoes: { limiteDiarioTarefas: 2, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // 1. Abre em Todos os mapas: exibe tarefas de Trabalho e Faculdade (inclusive tarefa solta) com selos e links de origem
    const filtroMapas = screen.getByRole('region', {
      name: 'Filtrar por mapa',
    });
    expect(
      within(filtroMapas)
        .getByRole('button', { name: /Todos os mapas/i })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    expect(screen.getByText('Revisar deploy')).toBeTruthy();
    expect(screen.getByText('Lista de grafos')).toBeTruthy();
    expect(
      screen
        .getByRole('link', {
          name: /Abrir Lista de grafos no mapa Faculdade/i,
        })
        .getAttribute('href'),
    ).toBe('#/mapa/mapa-faculdade?objetivo=obj-faculdade');
    expect(
      screen
        .getByRole('link', {
          name: /Abrir Separar caderno no mapa Faculdade/i,
        })
        .getAttribute('href'),
    ).toBe('#/mapa/mapa-faculdade');

    // 2. Filtra para Faculdade -> oculta Trabalho, mas segunda continua 2 / 2 (limite global real!)
    await user.click(
      within(filtroMapas).getByRole('button', { name: /^Faculdade$/i }),
    );
    expect(screen.queryByText('Revisar deploy')).toBeNull();
    expect(screen.getByText('Lista de grafos')).toBeTruthy();
    expect(screen.getAllByText('2 / 2').length).toBeGreaterThanOrEqual(1);

    // Tentar mover "Estudar árvores" (terça) para segunda (já cheia globalmente com 1 Trabalho + 1 Faculdade) exibe alerta
    const seletorDia = screen.getByLabelText(
      /Mover Estudar árvores para outro dia/i,
    );
    await user.selectOptions(seletorDia, segundaAtual);
    expect(screen.getByRole('alert').textContent).toMatch(/limite/i);

    // Abrir PainelTarefa para "Estudar árvores" e tentar agendar na segunda também avisa sobre o limite global
    await user.click(screen.getByRole('button', { name: /^Estudar árvores/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoData = within(painelTarefa).getByLabelText(/Data planejada/i);
    await user.clear(campoData);
    await user.type(campoData, segundaAtual);
    expect(within(painelTarefa).getByRole('alert').textContent).toMatch(
      /limite/i,
    );
    await user.click(
      within(painelTarefa).getByRole('button', {
        name: /Fechar painel da tarefa/i,
      }),
    );

    // 3. Volta para Todos os mapas e conclui tarefa do mapa INATIVO (Faculdade) + Ctrl+Z desfaz
    await user.click(
      within(filtroMapas).getByRole('button', { name: /Todos os mapas/i }),
    );
    await user.click(
      screen.getByRole('button', { name: /^Concluir Lista de grafos$/i }),
    );
    const aposConcluir = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      aposConcluir.mapas
        .find((m: { id: string }) => m.id === 'mapa-faculdade')
        .tarefas.find((t: { id: string }) => t.id === 't-fac-seg').status,
    ).toBe('feita');

    await user.keyboard('{Control>}z{/Control}');
    const aposUndo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      aposUndo.mapas
        .find((m: { id: string }) => m.id === 'mapa-faculdade')
        .tarefas.find((t: { id: string }) => t.id === 't-fac-seg').status,
    ).toBe('pendente');

    // 4. Define Foco da semana global apontando para objetivo do mapa Faculdade e verifica link + persistência
    const blocoFoco = screen.getByRole('region', { name: /Foco da semana/i });
    await user.click(
      within(blocoFoco).getByRole('button', { name: /^Manual$/i }),
    );
    await user.selectOptions(
      within(blocoFoco).getByLabelText(/Objetivo ou Meta em foco/i),
      'obj-faculdade',
    );
    await user.click(
      within(blocoFoco).getByRole('button', { name: /Salvar foco/i }),
    );

    expect(
      within(blocoFoco).getByRole('link', { name: /Ver no Mapa/i }).getAttribute('href'),
    ).toBe('#/mapa/mapa-faculdade?objetivo=obj-faculdade');
    const comFoco = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(comFoco.focosSemanais[segundaAtual]).toEqual({
      objetivoId: 'obj-faculdade',
      texto: null,
    });
  });
});
