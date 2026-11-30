import { render, screen, within } from '@testing-library/react';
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

describe('Navegação e tela Hoje (T07)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/';
  });

  it('navega entre Mapa, Hoje e Ajustes preservando o estado e abre rotas diretas via HashRouter', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    const nav = screen.getByRole('navigation', {
      name: /Navegação principal/i,
    });
    expect(within(nav).getByRole('link', { name: /Mapa/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Hoje/i })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: /Ajustes/i })).toBeTruthy();

    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    expect(screen.getByRole('heading', { name: /^Hoje$/i })).toBeTruthy();
    expect(screen.getByText(/Nenhuma tarefa planejada para hoje/i)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Ir para o Mapa/i }),
    ).toBeTruthy();

    await user.click(within(nav).getByRole('link', { name: /Ajustes/i }));
    expect(screen.getByRole('heading', { name: /^Ajustes$/i })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Capacidade diária/i }),
    ).toBeTruthy();

    unmount();

    // Simula recarregar diretamente em #/hoje e #/ajustes
    window.location.hash = '#/hoje';
    const segundaMontagem = render(<App />);
    expect(screen.getByRole('heading', { name: /^Hoje$/i })).toBeTruthy();
    segundaMontagem.unmount();

    window.location.hash = '#/ajustes';
    render(<App />);
    expect(screen.getByRole('heading', { name: /^Ajustes$/i })).toBeTruthy();
  });

  it('lista tarefas de hoje de objetivos ativos, atualiza contador ao concluir/reabrir em 1 clique e reflete no Mapa', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-ativo',
            titulo: 'Arquitetura Limpa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
          {
            id: 'obj-pausado',
            titulo: 'Objetivo Pausado',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'pausado',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-ativo',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-ativo',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-3',
            objetivoId: 'obj-ativo',
            unidade: 3,
            parte: 1,
            titulo: 'Tarefa 3',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-4',
            objetivoId: 'obj-ativo',
            unidade: 4,
            parte: 1,
            titulo: 'Tarefa 4',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-pausada',
            objetivoId: 'obj-pausado',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa Pausada',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    window.location.hash = '#/hoje';
    render(<App />);

    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '0 de 2',
    );
    expect(screen.getByText('Tarefa 1')).toBeTruthy();
    expect(screen.getByText('Tarefa 2')).toBeTruthy();
    expect(screen.queryByText('Tarefa 3')).toBeNull();
    expect(screen.queryByText('Tarefa Pausada')).toBeNull();

    // Concluir em 1 clique
    await user.click(screen.getByRole('button', { name: /Concluir Tarefa 1/i }));
    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '1 de 2',
    );
    expect(screen.getByText('Concluída')).toBeTruthy();

    // Voltar para o Mapa e conferir reflexo imediato (1 de 4 = 25% e pílula Concluída)
    const nav = screen.getByRole('navigation', {
      name: /Navegação principal/i,
    });
    await user.click(within(nav).getByRole('link', { name: /Mapa/i }));

    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText('1/4 tarefas')).toBeTruthy();
    expect(screen.getByText('Concluída')).toBeTruthy();

    // Voltar para Hoje e reabrir a tarefa em 1 clique
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    await user.click(screen.getByRole('button', { name: /Reabrir Tarefa 1/i }));
    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '0 de 2',
    );
  });

  it('abre o PainelTarefa compartilhado a partir de Hoje e permite concluir e reabrir', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Estudar Design',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Revisar tokens',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    window.location.hash = '#/hoje';
    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /^Revisar tokens/i }),
    );

    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(within(painel).getByText('Revisar tokens')).toBeTruthy();
    expect(within(painel).getByText('Estudar Design')).toBeTruthy();

    await user.click(
      within(painel).getByRole('button', { name: /Concluir tarefa/i }),
    );
    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '1 de 1',
    );

    await user.click(
      within(painel).getByRole('button', { name: /Reabrir tarefa/i }),
    );
    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '0 de 1',
    );
  });
});

describe('Replanejar atrasos na tela Hoje (T06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/hoje';
  });

  it('exibe tarefas pendentes anteriores em "De dias anteriores" e replaneja a partir de hoje preservando feitas', async () => {
    const user = userEvent.setup();
    const ontem = dataDaquiADias(-1);
    const anteontem = dataDaquiADias(-2);
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Arquitetura Limpa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 3,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-25T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-feita',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: anteontem,
            status: 'feita',
            concluidaEm: '2026-11-28T10:00:00.000Z',
          },
          {
            id: 'tar-atrasada',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: ontem,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-amanha',
            objetivoId: 'obj-1',
            unidade: 3,
            parte: 1,
            titulo: 'Tarefa 3',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const secaoAtrasadas = screen.getByRole('region', {
      name: /De dias anteriores/i,
    });
    expect(within(secaoAtrasadas).getByText('Tarefa 2')).toBeTruthy();
    expect(within(secaoAtrasadas).queryByText('Tarefa 1')).toBeNull();

    await user.click(
      within(secaoAtrasadas).getByRole('button', { name: /^Replanejar$/i }),
    );

    expect(
      screen.queryByRole('region', { name: /De dias anteriores/i }),
    ).toBeNull();
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Tarefa 2')).toBeTruthy();

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      salvo.tarefas.map(
        (t: { id: string; dataPlanejada: string; status: string }) => [
          t.id,
          t.dataPlanejada,
          t.status,
        ],
      ),
    ).toEqual([
      ['tar-feita', anteontem, 'feita'],
      ['tar-atrasada', hoje, 'pendente'],
      ['tar-amanha', amanha, 'pendente'],
    ]);
  });

  it('replaneja objetivos válidos e exibe aviso claro com atalho para o objetivo vencido sem despejar tarefas em hoje', async () => {
    const user = userEvent.setup();
    const ontem = dataDaquiADias(-1);
    const anteontem = dataDaquiADias(-2);
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-valido',
            titulo: 'Livro de Arquitetura',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-25T10:00:00.000Z',
          },
          {
            id: 'obj-vencido',
            titulo: 'Projeto Vencido',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: ontem,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-20T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-valida-1',
            objetivoId: 'obj-valido',
            unidade: 1,
            parte: 1,
            titulo: 'Ler capítulo 1',
            dataPlanejada: ontem,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-valida-2',
            objetivoId: 'obj-valido',
            unidade: 2,
            parte: 1,
            titulo: 'Ler capítulo 2',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-vencida-1',
            objetivoId: 'obj-vencido',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa vencida',
            dataPlanejada: anteontem,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Replanejar$/i }));

    // Objetivo válido foi replanejado para hoje
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Ler capítulo 1')).toBeTruthy();
    expect(within(listaHoje).queryByText('Tarefa vencida')).toBeNull();

    // Aviso claro com atalho para o objetivo vencido
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(
      /O prazo de Projeto Vencido já passou — atualize o prazo para replanejar/i,
    );

    const atalho = within(alerta).getByRole('link', {
      name: /Atualizar prazo de Projeto Vencido/i,
    });
    await user.click(atalho);

    // Abre o Mapa já com o PainelObjetivo do objetivo vencido pronto para editar
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      (
        within(painelObjetivo).getByLabelText(
          /Título do objetivo/i,
        ) as HTMLInputElement
      ).value,
    ).toBe('Projeto Vencido');

    // Confirma que a tarefa vencida não foi despejada em hoje
    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    const tarefaVencidaSalva = salvo.tarefas.find(
      (t: { id: string }) => t.id === 'tar-vencida-1',
    );
    expect(tarefaVencidaSalva.dataPlanejada).toBe(anteontem);
    const tarefaValidaSalva = salvo.tarefas.find(
      (t: { id: string }) => t.id === 'tar-valida-1',
    );
    expect(tarefaValidaSalva.dataPlanejada).toBe(hoje);
  });
});
