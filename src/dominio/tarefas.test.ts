import { describe, expect, it } from 'vitest';
import {
  gerarTarefas,
  listarTarefasAtrasadas,
  listarTarefasDeHoje,
  replanejar,
  replanejarAtrasadas,
  tarefaEstaAtrasada,
} from './tarefas';
import type { Objetivo, Tarefa } from './tipos';

function criarObjetivoBase(sobrescritas: Partial<Objetivo> = {}): Objetivo {
  return {
    id: 'obj-1',
    titulo: 'Ler livro de arquitetura',
    paiId: null,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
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
      bloqueadaPorIds: [],
      unidade: 1,
      parte: 1,
      titulo: 'Tarefa 1',
      dataPlanejada: '2026-11-24',
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    });
    expect(tarefas[23]).toEqual({
      id: 'tar-24',
      objetivoId: 'obj-1',
      bloqueadaPorIds: [],
      unidade: 24,
      parte: 1,
      titulo: 'Tarefa 24',
      dataPlanejada: '2026-12-05',
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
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
    bloqueadaPorIds: [],
    unidade: 1,
    parte: 1,
    titulo: 'Tarefa 1',
    dataPlanejada: '2026-11-28',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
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

describe('replanejar (T06)', () => {
  it('preserva 6 tarefas feitas intactas e redistribui 18 pendentes em 8 dias ativos como [3, 3, 2, 2, 2, 2, 2, 2] na ordem original', () => {
    const objetivo = criarObjetivoBase({
      id: 'obj-1',
      prazo: '2026-12-05',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    });
    let seq = 0;
    const geradas = gerarTarefas(objetivo, '2026-11-24', () => `tar-${++seq}`);

    // Marca 6 tarefas como feitas (incluindo posições intercaladas para provar que ordem e status são preservados)
    const idsFeitas = new Set(['tar-1', 'tar-2', 'tar-3', 'tar-4', 'tar-5', 'tar-6']);
    const tarefasComFeitas: Tarefa[] = geradas.map((tarefa) =>
      idsFeitas.has(tarefa.id)
        ? {
            ...tarefa,
            status: 'feita',
            concluidaEm: '2026-11-26T15:00:00.000Z',
          }
        : tarefa,
    );

    const tarefaOutroObjetivo = criarTarefaBase({
      id: 'tar-outro',
      objetivoId: 'obj-outro',
      titulo: 'Outro objetivo',
      dataPlanejada: '2026-11-25',
    });

    const entrada = [...tarefasComFeitas, tarefaOutroObjetivo];
    // De 2026-11-28 até 2026-12-05 inclusive são 8 dias ativos
    const resultado = replanejar(objetivo, entrada, '2026-11-28');

    expect(resultado).toHaveLength(entrada.length);
    expect(resultado.map((t) => t.id)).toEqual(entrada.map((t) => t.id));

    // Feitas permanecem exatamente intactas (data, status, concluidaEm)
    for (let i = 0; i < 6; i += 1) {
      expect(resultado[i]).toEqual(tarefasComFeitas[i]);
    }

    // Outro objetivo permanece intacto
    expect(resultado[24]).toEqual(tarefaOutroObjetivo);

    // 18 pendentes redistribuídas em 8 dias a partir de 2026-11-28: [3, 3, 2, 2, 2, 2, 2, 2]
    const pendentes = resultado.slice(6, 24);
    expect(pendentes.map((t) => t.id)).toEqual(
      tarefasComFeitas.slice(6).map((t) => t.id),
    );
    expect(pendentes.map((t) => t.dataPlanejada)).toEqual([
      '2026-11-28',
      '2026-11-28',
      '2026-11-28',
      '2026-11-29',
      '2026-11-29',
      '2026-11-29',
      '2026-11-30',
      '2026-11-30',
      '2026-12-01',
      '2026-12-01',
      '2026-12-02',
      '2026-12-02',
      '2026-12-03',
      '2026-12-03',
      '2026-12-04',
      '2026-12-04',
      '2026-12-05',
      '2026-12-05',
    ]);
  });

  it('coloca tarefas sem data no fim da fila e distribui 6 tarefas sem data em 3 dias ativos como 2 por dia', () => {
    const objetivo = criarObjetivoBase({
      id: 'obj-1',
      prazo: '2026-12-02', // seg 30/11, ter 01/12, qua 02/12
      diasAtivos: [1, 2, 3],
    });

    const seisSemData: Tarefa[] = Array.from({ length: 6 }, (_, i) =>
      criarTarefaBase({
        id: `sem-${i + 1}`,
        objetivoId: 'obj-1',
        titulo: `Solta ${i + 1}`,
        dataPlanejada: null,
      }),
    );

    const distribuidas = replanejar(objetivo, seisSemData, '2026-11-30');
    expect(distribuidas.map((t) => t.dataPlanejada)).toEqual([
      '2026-11-30',
      '2026-11-30',
      '2026-12-01',
      '2026-12-01',
      '2026-12-02',
      '2026-12-02',
    ]);

    // Quando há tarefas sem data antes de tarefas com data no array, sem data entram no fim da fila
    const mistas: Tarefa[] = [
      criarTarefaBase({ id: 'sem-data', dataPlanejada: null }),
      criarTarefaBase({ id: 'atrasada', dataPlanejada: '2026-11-28' }),
      criarTarefaBase({ id: 'futura', dataPlanejada: '2026-12-01' }),
    ];

    const resultadoMistas = replanejar(objetivo, mistas, '2026-11-30');
    expect(resultadoMistas.map((t) => [t.id, t.dataPlanejada])).toEqual([
      ['sem-data', '2026-12-02'],
      ['atrasada', '2026-11-30'],
      ['futura', '2026-12-01'],
    ]);
  });

  it('lança PRAZO_INVALIDO quando prazo já passou e SEM_DIAS_DISPONIVEIS quando não há dia ativo até o prazo', () => {
    const objetivoVencido = criarObjetivoBase({
      id: 'obj-vencido',
      prazo: '2026-11-29',
    });
    const tarefa = criarTarefaBase({
      id: 'tar-1',
      objetivoId: 'obj-vencido',
      dataPlanejada: '2026-11-28',
    });

    expect(() => replanejar(objetivoVencido, [tarefa], '2026-11-30')).toThrow(
      'PRAZO_INVALIDO',
    );

    const objetivoSemDiaAtivo = criarObjetivoBase({
      id: 'obj-sem-dia',
      prazo: '2026-12-02', // seg a qua
      diasAtivos: [0, 6], // só fim de semana
    });
    const tarefaSemDia = criarTarefaBase({
      id: 'tar-2',
      objetivoId: 'obj-sem-dia',
      dataPlanejada: '2026-11-28',
    });

    expect(() =>
      replanejar(objetivoSemDiaAtivo, [tarefaSemDia], '2026-11-30'),
    ).toThrow('SEM_DIAS_DISPONIVEIS');
  });

  it('preserva todas as tarefas quando o objetivo não tem pendentes e o prazo é válido', () => {
    const objetivo = criarObjetivoBase({ prazo: '2026-12-05' });
    const feita = criarTarefaBase({
      id: 'tar-feita',
      status: 'feita',
      dataPlanejada: '2026-11-25',
      concluidaEm: '2026-11-25T10:00:00.000Z',
    });

    expect(replanejar(objetivo, [feita], '2026-11-30')).toEqual([feita]);
  });
});

describe('tarefaEstaAtrasada e listarTarefasAtrasadas (T06)', () => {
  it('identifica apenas tarefas pendentes com data anterior a hoje de objetivos não pausados', () => {
    const objetivos: Objetivo[] = [
      criarObjetivoBase({ id: 'obj-ativo', status: 'ativo' }),
      criarObjetivoBase({ id: 'obj-pausado', status: 'pausado' }),
    ];
    const atrasadaAtivo = criarTarefaBase({
      id: 'tar-atrasada',
      objetivoId: 'obj-ativo',
      dataPlanejada: '2026-11-29',
      status: 'pendente',
    });
    const feitaOntem = criarTarefaBase({
      id: 'tar-feita-ontem',
      objetivoId: 'obj-ativo',
      dataPlanejada: '2026-11-29',
      status: 'feita',
      concluidaEm: '2026-11-29T18:00:00.000Z',
    });
    const hojeAtivo = criarTarefaBase({
      id: 'tar-hoje',
      objetivoId: 'obj-ativo',
      dataPlanejada: '2026-11-30',
      status: 'pendente',
    });
    const semData = criarTarefaBase({
      id: 'tar-sem-data',
      objetivoId: 'obj-ativo',
      dataPlanejada: null,
      status: 'pendente',
    });
    const atrasadaPausado = criarTarefaBase({
      id: 'tar-pausado',
      objetivoId: 'obj-pausado',
      dataPlanejada: '2026-11-28',
      status: 'pendente',
    });

    expect(tarefaEstaAtrasada(atrasadaAtivo, '2026-11-30')).toBe(true);
    expect(tarefaEstaAtrasada(feitaOntem, '2026-11-30')).toBe(false);
    expect(tarefaEstaAtrasada(hojeAtivo, '2026-11-30')).toBe(false);
    expect(tarefaEstaAtrasada(semData, '2026-11-30')).toBe(false);

    const atrasadas = listarTarefasAtrasadas(
      objetivos,
      [atrasadaAtivo, feitaOntem, hojeAtivo, semData, atrasadaPausado],
      '2026-11-30',
    );
    expect(atrasadas.map((t) => t.id)).toEqual(['tar-atrasada']);
  });
});

describe('replanejarAtrasadas (T06)', () => {
  it('replaneja objetivos válidos e relata falhas de objetivos vencidos ou sem dias ativos sem interromper os demais', () => {
    const objetivos: Objetivo[] = [
      criarObjetivoBase({
        id: 'obj-valido',
        titulo: 'Arquitetura Limpa',
        prazo: '2026-12-01', // 2 dias a partir de 30/11
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
      criarObjetivoBase({
        id: 'obj-vencido',
        titulo: 'Inglês Técnico',
        prazo: '2026-11-28',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
      criarObjetivoBase({
        id: 'obj-sem-dias',
        titulo: 'Treino de Fim de Semana',
        prazo: '2026-12-02', // seg-qua
        diasAtivos: [0, 6],
      }),
      criarObjetivoBase({
        id: 'obj-pausado',
        titulo: 'Pausado',
        prazo: '2026-11-20',
        status: 'pausado',
      }),
    ];

    const tarefas: Tarefa[] = [
      criarTarefaBase({
        id: 'tar-val-1',
        objetivoId: 'obj-valido',
        dataPlanejada: '2026-11-28',
      }),
      criarTarefaBase({
        id: 'tar-val-2',
        objetivoId: 'obj-valido',
        dataPlanejada: '2026-11-29',
      }),
      criarTarefaBase({
        id: 'tar-vencida',
        objetivoId: 'obj-vencido',
        dataPlanejada: '2026-11-27',
      }),
      criarTarefaBase({
        id: 'tar-sem-dia',
        objetivoId: 'obj-sem-dias',
        dataPlanejada: '2026-11-29',
      }),
      criarTarefaBase({
        id: 'tar-pausada',
        objetivoId: 'obj-pausado',
        dataPlanejada: '2026-11-19',
      }),
    ];

    const resultado = replanejarAtrasadas(objetivos, tarefas, '2026-11-30');

    expect(resultado.replanejados).toEqual(['obj-valido']);
    expect(resultado.falhas).toEqual([
      {
        objetivoId: 'obj-vencido',
        objetivoTitulo: 'Inglês Técnico',
        motivo: 'PRAZO_INVALIDO',
      },
      {
        objetivoId: 'obj-sem-dias',
        objetivoTitulo: 'Treino de Fim de Semana',
        motivo: 'SEM_DIAS_DISPONIVEIS',
      },
    ]);

    // Tarefas do objetivo válido foram redistribuídas; vencidas/sem-dias/pausadas não foram despejadas em hoje
    expect(resultado.tarefas.map((t) => [t.id, t.dataPlanejada])).toEqual([
      ['tar-val-1', '2026-11-30'],
      ['tar-val-2', '2026-12-01'],
      ['tar-vencida', '2026-11-27'],
      ['tar-sem-dia', '2026-11-29'],
      ['tar-pausada', '2026-11-19'],
    ]);
  });

  it('recusa replanejar objetivo quando a redistribuição ultrapassa limiteDiario considerando tarefas já alocadas (#55)', () => {
    const objetivos: Objetivo[] = [
      criarObjetivoBase({
        id: 'obj-a',
        titulo: 'Objetivo A',
        prazo: '2026-12-09',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
      criarObjetivoBase({
        id: 'obj-b',
        titulo: 'Objetivo B',
        prazo: '2026-12-08',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
    ];

    const tarefas: Tarefa[] = [
      criarTarefaBase({
        id: 'tar-a1',
        objetivoId: 'obj-a',
        dataPlanejada: '2026-12-06',
      }),
      criarTarefaBase({
        id: 'tar-a2',
        objetivoId: 'obj-a',
        dataPlanejada: '2026-12-07',
      }),
      criarTarefaBase({
        id: 'tar-b1',
        objetivoId: 'obj-b',
        dataPlanejada: '2026-12-07',
      }),
    ];

    const resultado = replanejarAtrasadas(objetivos, tarefas, '2026-12-08', 1);

    expect(resultado.replanejados).toEqual(['obj-a']);
    expect(resultado.falhas).toEqual([
      {
        objetivoId: 'obj-b',
        objetivoTitulo: 'Objetivo B',
        motivo: 'LIMITE_DIARIO_EXCEDIDO',
        violacoesLimite: [
          {
            data: '2026-12-08',
            existentes: 1,
            adicionadas: 1,
            totalResultante: 2,
            limite: 1,
          },
        ],
      },
    ]);
    expect(resultado.tarefas.map((t) => [t.id, t.dataPlanejada])).toEqual([
      ['tar-a1', '2026-12-08'],
      ['tar-a2', '2026-12-09'],
      ['tar-b1', '2026-12-07'],
    ]);
  });
});
