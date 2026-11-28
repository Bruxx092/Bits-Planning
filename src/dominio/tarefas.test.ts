import { describe, expect, it } from 'vitest';
import { gerarTarefas, listarTarefasDeHoje } from './tarefas';
import type { Objetivo, Tarefa } from './tipos';

function criarObjetivoBase(sobrescritas: Partial<Objetivo> = {}): Objetivo {
  return {
    id: 'obj-1',
    titulo: 'Ler livro de arquitetura',
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 24,
    tarefasPorUnidade: 1,
    prazo: '2026-12-05',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-11-24T12:00:00.000Z',
    ...sobrescritas,
  };
}

describe('gerarTarefas', () => {
  it('gera 24 tarefas numeradas de Tarefa 1 a Tarefa 24 com 2 tarefas no dia inicial', () => {
    let sequencia = 0;
    const tarefas = gerarTarefas(
      criarObjetivoBase(),
      '2026-11-24',
      () => `tar-${++sequencia}`,
    );

    expect(tarefas).toHaveLength(24);
    expect(tarefas[0]).toEqual({
      id: 'tar-1',
      objetivoId: 'obj-1',
      unidade: 1,
      parte: 1,
      titulo: 'Tarefa 1',
      dataPlanejada: '2026-11-24',
      status: 'pendente',
      concluidaEm: null,
    });
    expect(tarefas[23]).toEqual({
      id: 'tar-24',
      objetivoId: 'obj-1',
      unidade: 24,
      parte: 1,
      titulo: 'Tarefa 24',
      dataPlanejada: '2026-12-05',
      status: 'pendente',
      concluidaEm: null,
    });

    const tarefasDeHoje = tarefas.filter(
      (tarefa) => tarefa.dataPlanejada === '2026-11-24',
    );
    expect(tarefasDeHoje).toHaveLength(2);
  });

  it('retorna lista vazia quando o objetivo não tem intervalo de unidades', () => {
    const tarefas = gerarTarefas(
      criarObjetivoBase({ primeiraUnidade: null, ultimaUnidade: null }),
      '2026-11-24',
      () => 'tar-x',
    );

    expect(tarefas).toEqual([]);
  });
});

function criarTarefaBase(sobrescritas: Partial<Tarefa> = {}): Tarefa {
  return {
    id: 'tar-1',
    objetivoId: 'obj-1',
    unidade: 1,
    parte: 1,
    titulo: 'Tarefa 1',
    dataPlanejada: '2026-11-28',
    status: 'pendente',
    concluidaEm: null,
    ...sobrescritas,
  };
}

describe('listarTarefasDeHoje', () => {
  it('retorna somente tarefas planejadas para hoje de objetivos não pausados', () => {
    const objetivos: Objetivo[] = [
      criarObjetivoBase({ id: 'obj-ativo', status: 'ativo' }),
      criarObjetivoBase({ id: 'obj-pausado', status: 'pausado' }),
      criarObjetivoBase({ id: 'obj-concluido', status: 'concluido' }),
    ];

    const tarefas: Tarefa[] = [
      criarTarefaBase({
        id: 'tar-hoje-ativo',
        objetivoId: 'obj-ativo',
        dataPlanejada: '2026-11-28',
      }),
      criarTarefaBase({
        id: 'tar-amanha-ativo',
        objetivoId: 'obj-ativo',
        dataPlanejada: '2026-11-29',
      }),
      criarTarefaBase({
        id: 'tar-ontem-ativo',
        objetivoId: 'obj-ativo',
        dataPlanejada: '2026-11-27',
      }),
      criarTarefaBase({
        id: 'tar-sem-data',
        objetivoId: 'obj-ativo',
        dataPlanejada: null,
      }),
      criarTarefaBase({
        id: 'tar-hoje-pausado',
        objetivoId: 'obj-pausado',
        dataPlanejada: '2026-11-28',
      }),
      criarTarefaBase({
        id: 'tar-hoje-concluido',
        objetivoId: 'obj-concluido',
        dataPlanejada: '2026-11-28',
        status: 'feita',
        concluidaEm: '2026-11-28T15:00:00.000Z',
      }),
      criarTarefaBase({
        id: 'tar-solta',
        objetivoId: null,
        dataPlanejada: '2026-11-28',
      }),
    ];

    const resultado = listarTarefasDeHoje(objetivos, tarefas, '2026-11-28');

    expect(resultado.map((tarefa) => tarefa.id)).toEqual([
      'tar-hoje-ativo',
      'tar-hoje-concluido',
    ]);
  });
});
