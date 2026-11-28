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
      criarObjetivoBase({
        nomeUnidade: null,
        primeiraUnidade: null,
        ultimaUnidade: null,
      }),
      '2026-11-24',
      () => 'tar-x',
    );

    expect(tarefas).toEqual([]);
  });

  it('gera 24 tarefas de Capítulo 4 a Capítulo 27 com 1 tarefa por unidade', () => {
    let sequencia = 0;
    const tarefas = gerarTarefas(
      criarObjetivoBase({
        nomeUnidade: 'Capítulo',
        primeiraUnidade: 4,
        ultimaUnidade: 27,
        tarefasPorUnidade: 1,
      }),
      '2026-11-24',
      () => `tar-${++sequencia}`,
    );

    expect(tarefas).toHaveLength(24);
    expect(tarefas[0]).toMatchObject({
      titulo: 'Capítulo 4',
      unidade: 4,
      parte: 1,
      objetivoId: 'obj-1',
    });
    expect(tarefas[23]).toMatchObject({
      titulo: 'Capítulo 27',
      unidade: 27,
      parte: 1,
      objetivoId: 'obj-1',
    });
  });

  it('gera 48 tarefas de Capítulo 4 (parte 1/2) até Capítulo 27 (parte 2/2) com 2 tarefas por unidade', () => {
    let sequencia = 0;
    const tarefas = gerarTarefas(
      criarObjetivoBase({
        nomeUnidade: 'Capítulo',
        primeiraUnidade: 4,
        ultimaUnidade: 27,
        tarefasPorUnidade: 2,
      }),
      '2026-11-24',
      () => `tar-${++sequencia}`,
    );

    expect(tarefas).toHaveLength(48);
    expect(tarefas[0]).toMatchObject({
      titulo: 'Capítulo 4 (parte 1/2)',
      unidade: 4,
      parte: 1,
    });
    expect(tarefas[1]).toMatchObject({
      titulo: 'Capítulo 4 (parte 2/2)',
      unidade: 4,
      parte: 2,
    });
    expect(tarefas[46]).toMatchObject({
      titulo: 'Capítulo 27 (parte 1/2)',
      unidade: 27,
      parte: 1,
    });
    expect(tarefas[47]).toMatchObject({
      titulo: 'Capítulo 27 (parte 2/2)',
      unidade: 27,
      parte: 2,
    });
  });

  it('normaliza espaços no nome da unidade e usa "Tarefa" como padrão quando vazio', () => {
    const tarefas = gerarTarefas(
      criarObjetivoBase({
        nomeUnidade: '   ',
        primeiraUnidade: 1,
        ultimaUnidade: 2,
        tarefasPorUnidade: 1,
      }),
      '2026-11-24',
      () => 'tar-id',
    );

    expect(tarefas.map((t) => t.titulo)).toEqual(['Tarefa 1', 'Tarefa 2']);
  });

  it('lança INTERVALO_UNIDADES_INVALIDO quando a última unidade é menor que a primeira ou o intervalo é incompleto', () => {
    expect(() =>
      gerarTarefas(
        criarObjetivoBase({
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 10,
          ultimaUnidade: 4,
        }),
        '2026-11-24',
      ),
    ).toThrow('INTERVALO_UNIDADES_INVALIDO');

    expect(() =>
      gerarTarefas(
        criarObjetivoBase({
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: null,
        }),
        '2026-11-24',
      ),
    ).toThrow('INTERVALO_UNIDADES_INVALIDO');
  });

  it('lança TAREFAS_POR_UNIDADE_INVALIDO quando tarefasPorUnidade é menor que 1 ou não inteiro', () => {
    expect(() =>
      gerarTarefas(
        criarObjetivoBase({
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: 6,
          tarefasPorUnidade: 0,
        }),
        '2026-11-24',
      ),
    ).toThrow('TAREFAS_POR_UNIDADE_INVALIDO');

    expect(() =>
      gerarTarefas(
        criarObjetivoBase({
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: 6,
          tarefasPorUnidade: 1.5,
        }),
        '2026-11-24',
      ),
    ).toThrow('TAREFAS_POR_UNIDADE_INVALIDO');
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
