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
    expect(within(nav).getByRole('link', { name: /^Mapa$/i })).toBeTruthy();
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
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Tarefa 1')).toBeTruthy();
    expect(within(listaHoje).getByText('Tarefa 2')).toBeTruthy();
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
    await user.click(within(nav).getByRole('link', { name: /^Mapa$/i }));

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
    ).mapas[0];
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
    ).mapas[0];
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

describe('Prioridade, próxima melhor tarefa e sobrecarga em Hoje (#10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/hoje';
  });

  it('ordena tarefas de hoje pelo ranking, destaca a próxima melhor tarefa com motivo e permite concluir outra livremente sem alterar dataPlanejada', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo6Dias = dataDaquiADias(5);
    const prazo3Dias = dataDaquiADias(2);

    // A: prioridade alta, 12 tarefas em 6 dias ativos -> ritmo 2, media, pont 60
    // B: prioridade baixa, 9 tarefas em 3 dias ativos -> ritmo 3, alta, pont 30
    // B é salvo antes de A para garantir que a ordenação vem do ranking
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-b',
            titulo: 'Inglês',
            prioridade: 'baixa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Arquitetura',
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 12,
            tarefasPorUnidade: 1,
            prazo: prazo6Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'b-1',
            objetivoId: 'obj-b',
            unidade: 1,
            parte: 1,
            titulo: 'Inglês 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          ...Array.from({ length: 8 }, (_, i) => ({
            id: `b-${i + 2}`,
            objetivoId: 'obj-b',
            unidade: i + 2,
            parte: 1,
            titulo: `Inglês ${i + 2}`,
            dataPlanejada: prazo3Dias,
            status: 'pendente',
            concluidaEm: null,
          })),
          {
            id: 'a-1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Arquitetura 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          ...Array.from({ length: 11 }, (_, i) => ({
            id: `a-${i + 2}`,
            objetivoId: 'obj-a',
            unidade: i + 2,
            parte: 1,
            titulo: `Arquitetura ${i + 2}`,
            dataPlanejada: prazo6Dias,
            status: 'pendente',
            concluidaEm: null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Destaque da próxima melhor tarefa no topo com motivo em frase clara
    const destaque = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(destaque.textContent).toMatch(/Arquitetura 1/i);
    expect(destaque.textContent).toMatch(
      /prioridade alta, precisa de 2 tarefas por dia/i,
    );

    // Lista de hoje ordenada pelo ranking: Arquitetura 1 antes de Inglês 1
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    const itens = within(listaHoje).getAllByRole('listitem');
    expect(itens[0]?.textContent).toMatch(/Arquitetura 1/i);
    expect(itens[1]?.textContent).toMatch(/Inglês 1/i);

    // Tudo é sugestão: pode concluir Inglês 1 livremente sem bloqueio
    await user.click(screen.getByRole('button', { name: /Concluir Inglês 1/i }));
    expect(screen.getByText(/Tarefas feitas hoje:/i).textContent).toContain(
      '1 de 2',
    );

    // dataPlanejada não foi alterada automaticamente
    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ).mapas[0];
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 'a-1')?.dataPlanejada,
    ).toBe(hoje);
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 'b-1')?.dataPlanejada,
    ).toBe(hoje);
  });

  it('exibe aviso de sobrecarga listando o objetivo adiado e sugestões quando o orçamento não cobre todos', () => {
    const hoje = dataDaquiADias(0);
    const prazo3Dias = dataDaquiADias(2);

    // Capacidade 4; A (imp 5) precisa de 3; B (imp 2) precisa de 3 -> B adiado com 2
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Projeto Principal',
            importancia: 5,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Curso Complementar',
            importancia: 2,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 9 }, (_, i) => ({
            id: `a-${i + 1}`,
            objetivoId: 'obj-a',
            unidade: i + 1,
            parte: 1,
            titulo: `P ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
          ...Array.from({ length: 9 }, (_, i) => ({
            id: `b-${i + 1}`,
            objetivoId: 'obj-b',
            unidade: i + 1,
            parte: 1,
            titulo: `C ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 4 },
      }),
    );

    render(<App />);

    const alertaSobrecarga = screen.getByRole('alert', {
      name: /Aviso de sobrecarga/i,
    });
    expect(alertaSobrecarga.textContent).toMatch(/Curso Complementar/i);
    expect(alertaSobrecarga.textContent).toMatch(/2 tarefas adiadas/i);
    expect(alertaSobrecarga.textContent).toMatch(
      /pausar.*estender.*reduzir/i,
    );
  });
});

describe('Hierarquia e contribuição em Hoje (#11)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/hoje';
  });

  it('exibe quanto cada tarefa vale para o objetivo (4,2%) e para a meta principal (2,5%) na lista e no PainelTarefa', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(10);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'carreira',
            titulo: 'Carreira',
            paiId: null,
            importancia: 5,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            paiId: 'carreira',
            importancia: 4,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 24,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Objetivo B',
            paiId: 'carreira',
            importancia: 3,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 16,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:10:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 24 }, (_, i) => ({
            id: `a-${i + 1}`,
            objetivoId: 'obj-a',
            unidade: i + 1,
            parte: 1,
            titulo: `Tarefa A ${i + 1}`,
            dataPlanejada: i === 0 ? hoje : prazo,
            status: i < 6 && i > 0 ? 'feita' : 'pendente',
            concluidaEm: i < 6 && i > 0 ? '2026-12-01T09:30:00.000Z' : null,
          })),
          ...Array.from({ length: 16 }, (_, i) => ({
            id: `b-${i + 1}`,
            objetivoId: 'obj-b',
            unidade: i + 1,
            parte: 1,
            titulo: `Tarefa B ${i + 1}`,
            dataPlanejada: prazo,
            status: i < 10 ? 'feita' : 'pendente',
            concluidaEm: i < 10 ? '2026-12-01T09:30:00.000Z' : null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(
      within(listaHoje).getByText(
        /Esta tarefa vale 4,2% de Objetivo A e 2,5% da meta Carreira/i,
      ),
    ).toBeTruthy();

    await user.click(
      within(listaHoje).getByRole('button', { name: /^Tarefa A 1/i }),
    );
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      within(painelTarefa).getByText(
        /Esta tarefa vale 4,2% de Objetivo A e 2,5% da meta Carreira/i,
      ),
    ).toBeTruthy();
  });

  it('dispara feedback de tarefa, marco e celebração dupla (filho + meta pai) em Hoje sem repetir ao recarregar (#12)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(4);
    window.location.hash = '#/hoje';

    // Meta Carreira (10 tarefas no total: 8 feitas, 2 pendentes hoje no filho A -> 80% -> 90% -> 100%)
    // Filho A tem 4 tarefas: 2 feitas, 2 pendentes hoje (50% -> 75% [marco!] -> 100% [objetivo + meta!])
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-carreira',
            titulo: 'Carreira',
            paiId: null,
            importancia: 5,
            recompensa: 'Viagem de fim de semana',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Arquitetura',
            paiId: 'meta-carreira',
            importancia: 4,
            recompensa: 'Jantar especial',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Portfolio',
            paiId: 'meta-carreira',
            importancia: 3,
            recompensa: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 6,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'concluido',
            criadoEm: '2026-12-01T09:10:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 6 }, (_, i) => ({
            id: `b-${i + 1}`,
            objetivoId: 'obj-b',
            unidade: i + 1,
            parte: 1,
            titulo: `Portfolio ${i + 1}`,
            dataPlanejada: dataDaquiADias(-1),
            status: 'feita',
            concluidaEm: '2026-12-01T10:00:00.000Z',
          })),
          {
            id: 'a-1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Arquitetura 1',
            dataPlanejada: dataDaquiADias(-1),
            status: 'feita',
            concluidaEm: '2026-12-01T11:00:00.000Z',
          },
          {
            id: 'a-2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'Arquitetura 2',
            dataPlanejada: dataDaquiADias(-1),
            status: 'feita',
            concluidaEm: '2026-12-01T12:00:00.000Z',
          },
          {
            id: 'a-3',
            objetivoId: 'obj-a',
            unidade: 3,
            parte: 1,
            titulo: 'Arquitetura 3',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'a-4',
            objetivoId: 'obj-a',
            unidade: 4,
            parte: 1,
            titulo: 'Arquitetura 4',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        conquistas: [],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    const { unmount } = render(<App />);

    // Ao abrir sem transição, nenhuma celebração ou aviso aparece
    expect(screen.queryByRole('region', { name: /Celebração de/i })).toBeNull();
    expect(screen.queryByText(/Tarefa 1 de 2 hoje/i)).toBeNull();

    // Conclui Arquitetura 3 -> "Tarefa 1 de 2 hoje" e marco de 75% em Arquitetura
    await user.click(
      screen.getByRole('button', { name: /^Concluir Arquitetura 3$/i }),
    );
    expect(screen.getByText(/Tarefa 1 de 2 hoje/i)).toBeTruthy();
    expect(screen.getByText(/Marco de 75% atingido/i)).toBeTruthy();

    // Conclui Arquitetura 4 -> 100% em Arquitetura e 90% -> 100% em Carreira
    await user.click(
      screen.getByRole('button', { name: /^Concluir Arquitetura 4$/i }),
    );
    expect(
      screen.getByRole('region', { name: /Celebração de Arquitetura/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('region', { name: /Celebração de Carreira/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Jantar especial/i)).toBeTruthy();
    expect(screen.getByText(/Viagem de fim de semana/i)).toBeTruthy();

    // Recarregar o app sem mudar progresso não repete nenhuma celebração
    unmount();
    render(<App />);
    expect(screen.queryByRole('region', { name: /Celebração de/i })).toBeNull();
    expect(screen.queryByText(/Marco de 75% atingido/i)).toBeNull();
  });

  it('permite excluir tarefa individual pelo PainelTarefa em Hoje com confirmação, fechando painel e atualizando objetivo (#32)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);
    window.location.hash = '#/hoje';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto X',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: 'Tarefa',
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
            id: 'tar-feita',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Etapa concluída',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-12-02T09:00:00.000Z',
          },
          {
            id: 'tar-apagar',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Etapa para excluir',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-feita': { x: 320, y: 0 },
            'tar:tar-apagar': { x: 320, y: 90 },
          },
        },
        conquistas: [],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /^Etapa para excluir/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });

    await user.click(
      within(painel).getByRole('button', { name: /Excluir tarefa/i }),
    );
    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();
    expect(screen.queryByText('Etapa para excluir')).toBeNull();

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ).mapas[0];
    expect(salvo.tarefas.map((t: { id: string }) => t.id)).toEqual([
      'tar-feita',
    ]);
    expect(salvo.mapa.posicoes['tar:tar-apagar']).toBeUndefined();
    expect(salvo.objetivos[0].status).toBe('concluido');
  });

  it('exibe indicadores de prioridade Alta/Baixa nas tarefas de Hoje, reordena ao editar no PainelTarefa e destaca tarefa alta na sugestão (#46)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo6Dias = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Arquitetura',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            nomeUnidade: 'Capítulo',
            primeiraUnidade: 1,
            ultimaUnidade: 3,
            tarefasPorUnidade: 1,
            prazo: prazo6Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Capítulo 1',
            dataPlanejada: hoje,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'Capítulo 2',
            dataPlanejada: hoje,
            prioridade: 'baixa',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-3',
            objetivoId: 'obj-a',
            unidade: 3,
            parte: 1,
            titulo: 'Capítulo 3',
            dataPlanejada: hoje,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    const itensIniciais = within(listaHoje).getAllByRole('listitem');
    // Média antes de Baixa; tarefas Média não exibem pílula de prioridade
    expect(itensIniciais.map((li) => li.textContent)).toEqual([
      expect.stringMatching(/Capítulo 1/i),
      expect.stringMatching(/Capítulo 3/i),
      expect.stringMatching(/Capítulo 2.*Prioridade baixa/i),
    ]);
    expect(within(itensIniciais[0]!).queryByText(/Prioridade/i)).toBeNull();

    // Abre PainelTarefa de Capítulo 3 e marca prioridade Alta (salva imediatamente)
    await user.click(screen.getByRole('button', { name: /^Capítulo 3/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(within(painel).getByRole('radio', { name: /^Alta$/i }));

    // Capítulo 3 sobe para 1º lugar na lista e vira Próxima melhor tarefa explicada
    const itensAtualizados = within(listaHoje).getAllByRole('listitem');
    expect(itensAtualizados[0]?.textContent).toMatch(
      /Capítulo 3.*Prioridade alta/i,
    );
    const destaque = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(destaque.textContent).toMatch(/Capítulo 3/i);
    expect(destaque.textContent).toMatch(/Objetivo:\s*Arquitetura/i);
    expect(destaque.textContent).toMatch(/Prazo folgado/i);
    expect(destaque.textContent).toMatch(
      /tarefa de prioridade alta · objetivo com prioridade média/i,
    );

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ).mapas[0];
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 't-3')?.prioridade,
    ).toBe('alta');
  });

  it('exibe atalho discreto de link em Hoje, em atrasadas e na Próxima melhor tarefa e permite editar pelo PainelTarefa (#37)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-docs',
            titulo: 'Estudar Vite',
            paiId: null,
            prioridade: 'alta',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Guia',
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
            id: 't-atrasada',
            objetivoId: 'obj-docs',
            unidade: 1,
            parte: 1,
            titulo: 'Guia 1',
            dataPlanejada: ontem,
            prioridade: 'media',
            link: 'https://vite.dev/guide/',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-hoje',
            objetivoId: 'obj-docs',
            unidade: 2,
            parte: 1,
            titulo: 'Guia 2',
            dataPlanejada: hoje,
            prioridade: 'alta',
            link: 'https://vite.dev/config/',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const listaAtrasadas = screen.getByRole('list', {
      name: /Tarefas de dias anteriores/i,
    });
    const linkAtrasada = within(listaAtrasadas).getByRole('link', {
      name: /Abrir link de Guia 1 em nova aba/i,
    });
    expect(linkAtrasada.getAttribute('href')).toBe('https://vite.dev/guide/');
    expect(linkAtrasada.getAttribute('target')).toBe('_blank');
    expect(linkAtrasada.getAttribute('rel')).toBe('noopener noreferrer');

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    const linkHoje = within(listaHoje).getByRole('link', {
      name: /Abrir link de Guia 2 em nova aba/i,
    });
    expect(linkHoje.getAttribute('href')).toBe('https://vite.dev/config/');

    const destaque = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    const linkDestaque = within(destaque).getByRole('link', {
      name: /Abrir link de Guia 2 em nova aba/i,
    });
    expect(linkDestaque.getAttribute('href')).toBe('https://vite.dev/config/');

    // Editar link da tarefa pelo PainelTarefa aberto a partir de Hoje
    await user.click(
      within(listaHoje).getByRole('button', { name: /^Guia 2/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoLink = within(painel).getByLabelText(/^Link \(opcional\)$/i);
    await user.clear(campoLink);
    await user.type(campoLink, 'https://vite.dev/plugins/');
    await user.click(
      within(painel).getByRole('button', { name: /Salvar alterações/i }),
    );

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    ).mapas[0];
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 't-hoje')?.link,
    ).toBe('https://vite.dev/plugins/');
  });

  it('bloqueia Replanejar em Hoje quando redistribuir atrasadas ultrapassa o limite diário (#55)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    window.location.hash = '#/hoje';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-hoje',
            titulo: 'Foco de Hoje',
            paiId: null,
            prioridade: 'alta',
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
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-atrasado',
            titulo: 'Pendência Antiga',
            paiId: null,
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
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-hoje',
            objetivoId: 'obj-hoje',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa já em hoje',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-atrasada',
            objetivoId: 'obj-atrasado',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa atrasada',
            dataPlanejada: ontem,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 1 },
      }),
    );

    render(<App />);

    await user.click(screen.getByRole('button', { name: /^Replanejar$/i }));

    const alertas = screen.getAllByRole('alert');
    expect(
      alertas.some((alerta) =>
        /Não foi possível replanejar Pendência Antiga/i.test(
          alerta.textContent ?? '',
        ),
      ),
    ).toBe(true);

    const salvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 't-atrasada')
        ?.dataPlanejada,
    ).toBe(ontem);
  });

  it('pula tarefas bloqueadas na Próxima melhor tarefa, exibe selo de bloqueio com botão desabilitado e destrava ao concluir pré-requisito (#57)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Lançamento',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Passo',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: dataDaquiADias(3),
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
            titulo: 'Rodar testes',
            dataPlanejada: hoje,
            prioridade: 'baixa',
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
            titulo: 'Publicar versão',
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

    render(<App />);

    // Próxima melhor tarefa ignora Publicar versão (prioridade alta mas bloqueada) e sugere Rodar testes
    const sugestao = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(within(sugestao).getByText('Rodar testes')).toBeTruthy();

    // Na lista, Publicar versão exibe "Bloqueada por: Rodar testes" e botão de concluir desabilitado
    expect(screen.getByText(/Bloqueada por: Rodar testes/i)).toBeTruthy();
    const botaoConcluirBloqueada = screen.getByRole('button', {
      name: /^Concluir Publicar versão$/i,
    }) as HTMLButtonElement;
    expect(botaoConcluirBloqueada.disabled).toBe(true);

    // Concluir Rodar testes destrava Publicar versão e a promove para Próxima melhor tarefa
    await user.click(
      screen.getByRole('button', { name: /^Concluir Rodar testes$/i }),
    );
    expect(screen.queryByText(/Bloqueada por: Rodar testes/i)).toBeNull();
    expect(
      within(
        screen.getByRole('region', { name: /Próxima melhor tarefa/i }),
      ).getByText('Publicar versão'),
    ).toBeTruthy();

    const botaoLiberado = screen.getByRole('button', {
      name: /^Concluir Publicar versão$/i,
    }) as HTMLButtonElement;
    expect(botaoLiberado.disabled).toBe(false);
  });

  it('reflete a cor efetiva herdada da Meta na Próxima melhor tarefa, em Hoje e em De dias anteriores (#72)', () => {
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    const prazo = dataDaquiADias(5);
    window.location.hash = '#/hoje';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-saude',
            titulo: 'Saúde',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'coral',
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
            id: 'obj-corrida',
            titulo: 'Corrida 5km',
            paiId: 'meta-saude',
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: null,
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Treino',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-atrasada',
            objetivoId: 'obj-corrida',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Alongamento base',
            dataPlanejada: ontem,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-hoje',
            objetivoId: 'obj-corrida',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Treino intervalado',
            dataPlanejada: hoje,
            prioridade: 'alta',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-hoje-feita',
            objetivoId: 'obj-corrida',
            bloqueadaPorIds: [],
            unidade: 3,
            parte: 1,
            titulo: 'Aquecimento leve',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'feita',
            concluidaEm: '2026-12-01T11:00:00.000Z',
          },
          {
            id: 't-hoje-bloqueada',
            objetivoId: 'obj-corrida',
            bloqueadaPorIds: ['t-hoje'],
            unidade: 4,
            parte: 1,
            titulo: 'Desaceleração final',
            dataPlanejada: hoje,
            prioridade: 'media',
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

    const sugestao = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(sugestao.getAttribute('data-cor-categoria')).toBe('coral');
    expect(within(sugestao).getByText('Corrida 5km')).toBeTruthy();

    const listaAtrasadas = screen.getByRole('list', {
      name: /Tarefas de dias anteriores/i,
    });
    const itemAtrasada = within(listaAtrasadas)
      .getByText('Alongamento base')
      .closest('li');
    expect(itemAtrasada?.getAttribute('data-cor-categoria')).toBe('coral');

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    const itemHoje = within(listaHoje)
      .getByText('Treino intervalado')
      .closest('li');
    expect(itemHoje?.getAttribute('data-cor-categoria')).toBe('coral');
    expect(
      within(itemHoje!)
        .getByText('Corrida 5km')
        .closest('[data-cor-categoria]')
        ?.getAttribute('data-cor-categoria'),
    ).toBe('coral');

    // Concluída e bloqueada preservam seus selos de status junto com a cor herdada
    const itemFeita = within(listaHoje)
      .getByText('Aquecimento leve')
      .closest('li');
    expect(itemFeita?.getAttribute('data-cor-categoria')).toBe('coral');
    expect(within(itemFeita!).getByText('Concluída')).toBeTruthy();

    const itemBloqueada = within(listaHoje)
      .getByText('Desaceleração final')
      .closest('li');
    expect(itemBloqueada?.getAttribute('data-cor-categoria')).toBe('coral');
    expect(within(itemBloqueada!).getByText('Bloqueada')).toBeTruthy();
  });

  it('filtra tarefas de Hoje e atrasadas por tags (com herança e lógica OU), atualiza Próxima melhor tarefa e oferece limpar filtro no estado vazio (#71)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    const prazo = dataDaquiADias(6);
    window.location.hash = '#/hoje';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        tags: [
          { id: 'tag-prod', nome: 'Produto', cor: 'indigo' },
          { id: 'tag-estudo', nome: 'Estudo', cor: 'esmeralda' },
          { id: 'tag-vazia', nome: 'Vazia', cor: 'coral' },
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
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T08:00:00.000Z',
          },
          {
            id: 'obj-estudo',
            titulo: 'Ler Arquitetura',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            cor: 'esmeralda',
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Capítulo',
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
            id: 't-prod-hoje',
            objetivoId: 'obj-prod',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Revisar landing',
            dataPlanejada: hoje,
            prioridade: 'alta',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-prod-atrasada',
            objetivoId: 'obj-prod',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Ajustar copy',
            dataPlanejada: ontem,
            prioridade: 'media',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-estudo-hoje',
            objetivoId: 'obj-estudo',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Ler capítulo 3',
            dataPlanejada: hoje,
            prioridade: 'media',
            tagIds: ['tag-estudo'],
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

    const barra = screen.getByRole('region', { name: 'Filtrar por tags' });

    // Filtra por Estudo -> Próxima melhor tarefa passa a ser "Ler capítulo 3" e atrasada de Produto some
    await user.click(within(barra).getByRole('button', { name: 'Estudo' }));
    const sugestao = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(within(sugestao).getByText('Ler capítulo 3')).toBeTruthy();
    expect(screen.queryByText('Revisar landing')).toBeNull();
    expect(screen.queryByText('Ajustar copy')).toBeNull();

    // Filtra por tag sem correspondências -> exibe estado vazio dedicado com Limpar filtro
    await user.click(within(barra).getByRole('button', { name: 'Estudo' }));
    await user.click(within(barra).getByRole('button', { name: 'Vazia' }));
    expect(
      screen.getByText('Nenhuma tarefa de hoje com este filtro.'),
    ).toBeTruthy();

    // Limpa o filtro -> todas voltam
    await user.click(
      within(barra).getByRole('button', { name: 'Limpar filtro' }),
    );
    expect(screen.getAllByText('Revisar landing').length).toBeGreaterThan(0);
    expect(screen.getByText('Ler capítulo 3')).toBeTruthy();
    expect(screen.getByText('Ajustar copy')).toBeTruthy();
  });

  it('exibe visão unificada por padrão em Hoje com origem do mapa, filtra por mapa + tags, conclui/replaneja no mapa correto e desfaz com Ctrl+Z (#92)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    const prazo = dataDaquiADias(5);
    window.location.hash = '#/hoje';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-trabalho',
        tags: [
          { id: 'tag-dev', nome: 'Dev', cor: 'indigo' },
          { id: 'tag-estudo', nome: 'Estudo', cor: 'esmeralda' },
        ],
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
                id: 'obj-trab',
                titulo: 'Backend v2',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: 'indigo',
                tagIds: ['tag-dev'],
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
                id: 't-trab-hoje',
                objetivoId: 'obj-trab',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Subir migração',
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
                id: 'obj-fac',
                titulo: 'Compiladores',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'media',
                cor: 'esmeralda',
                tagIds: ['tag-estudo'],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: 'Capítulo',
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
                id: 't-fac-hoje',
                objetivoId: 'obj-fac',
                bloqueadaPorIds: [],
                unidade: 1,
                parte: 1,
                titulo: 'Ler capítulo de análise léxica',
                dataPlanejada: hoje,
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
              {
                id: 't-fac-atrasada',
                objetivoId: 'obj-fac',
                bloqueadaPorIds: [],
                unidade: 2,
                parte: 1,
                titulo: 'Resolver exercícios atrasados',
                dataPlanejada: ontem,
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
        configuracoes: { limiteDiarioTarefas: 4, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // 1. Abre em Todos os mapas com itens de ambos os mapas e link direto para o mapa de origem
    const filtroMapas = screen.getByRole('region', {
      name: 'Filtrar por mapa',
    });
    expect(
      within(filtroMapas)
        .getByRole('button', { name: /Todos os mapas/i })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Subir migração')).toBeTruthy();
    expect(
      within(listaHoje).getByText('Ler capítulo de análise léxica'),
    ).toBeTruthy();
    expect(
      within(listaHoje)
        .getByRole('link', {
          name: /Abrir Ler capítulo de análise léxica no mapa Faculdade/i,
        })
        .getAttribute('href'),
    ).toBe('#/mapa/mapa-faculdade?objetivo=obj-fac');

    // 2. Combina filtro de mapa com filtro de tags
    await user.click(
      within(filtroMapas).getByRole('button', { name: /^Faculdade$/i }),
    );
    expect(within(listaHoje).queryByText('Subir migração')).toBeNull();
    expect(
      within(listaHoje).getByText('Ler capítulo de análise léxica'),
    ).toBeTruthy();

    const filtroTags = screen.getByRole('region', { name: 'Filtrar por tags' });
    await user.click(within(filtroTags).getByRole('button', { name: 'Dev' }));
    expect(
      screen.getByText('Nenhuma tarefa de hoje com este filtro.'),
    ).toBeTruthy();

    await user.click(
      within(filtroTags).getByRole('button', { name: 'Limpar filtro' }),
    );
    await user.click(
      within(filtroMapas).getByRole('button', { name: /Todos os mapas/i }),
    );

    // 3. Conclui tarefa do mapa INATIVO (Faculdade) na visão unificada e desfaz com Ctrl+Z
    await user.click(
      screen.getByRole('button', {
        name: /^Concluir Ler capítulo de análise léxica$/i,
      }),
    );
    const salvoConcluida = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      salvoConcluida.mapas
        .find((m: { id: string }) => m.id === 'mapa-faculdade')
        .tarefas.find((t: { id: string }) => t.id === 't-fac-hoje').status,
    ).toBe('feita');

    await user.keyboard('{Control>}z{/Control}');
    const salvoUndo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      salvoUndo.mapas
        .find((m: { id: string }) => m.id === 'mapa-faculdade')
        .tarefas.find((t: { id: string }) => t.id === 't-fac-hoje').status,
    ).toBe('pendente');

    // 4. Replaneja tarefa atrasada do mapa INATIVO na visão unificada e verifica atualização no mapa correto
    await user.click(screen.getByRole('button', { name: /^Replanejar$/i }));
    const salvoReplanejado = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    const dataReplanejada = salvoReplanejado.mapas
      .find((m: { id: string }) => m.id === 'mapa-faculdade')
      .tarefas.find((t: { id: string }) => t.id === 't-fac-atrasada')
      .dataPlanejada;
    expect(dataReplanejada >= hoje).toBe(true);
  });
});
