import { describe, expect, it } from 'vitest';
import {
  alocarTarefasDoDia,
  escolherProximaMelhorTarefa,
  migrarImportanciaLegada,
  normalizarPrioridade,
  ordenarTarefasDeHojePorPrioridade,
  pontuar,
  pontuarTarefaNoDia,
  urgencia,
  urgenciaAgregadaObjetivo,
} from './prioridade';
import type {
  DataLocal,
  DiaDaSemana,
  NivelPrioridade,
  Objetivo,
  StatusObjetivo,
  Tarefa,
} from './tipos';

const TODOS_OS_DIAS: readonly DiaDaSemana[] = [0, 1, 2, 3, 4, 5, 6];

function criarObjetivoTeste(params: {
  id: string;
  titulo: string;
  paiId?: string | null;
  bloqueadoPorIds?: readonly string[];
  prioridade?: NivelPrioridade;
  prazo: DataLocal;
  diasAtivos?: readonly DiaDaSemana[];
  status?: StatusObjetivo;
}): Objetivo {
  return {
    id: params.id,
    titulo: params.titulo,
    paiId: params.paiId ?? null,
    bloqueadoPorIds: params.bloqueadoPorIds ?? [],
    prioridade: params.prioridade ?? 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 1,
    tarefasPorUnidade: 1,
    prazo: params.prazo,
    diasAtivos: params.diasAtivos ?? TODOS_OS_DIAS,
    status: params.status ?? 'ativo',
    criadoEm: '2026-12-01T08:00:00.000Z',
  };
}

function criarTarefasPendentes(
  objetivoId: string,
  quantidade: number,
  dataPlanejada: DataLocal | null = '2026-12-01',
  prioridade: NivelPrioridade = 'media',
): Tarefa[] {
  return Array.from({ length: quantidade }, (_, i) => ({
    id: `${objetivoId}-t-${i + 1}`,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: i + 1,
    parte: 1,
    titulo: `Tarefa ${i + 1}`,
    dataPlanejada,
    prioridade,
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente' as const,
    concluidaEm: null,
  }));
}

describe('normalizarPrioridade e migrarImportanciaLegada', () => {
  it('normaliza valores validos e cai para media quando invalido', () => {
    expect(normalizarPrioridade('baixa')).toBe('baixa');
    expect(normalizarPrioridade('media')).toBe('media');
    expect(normalizarPrioridade('alta')).toBe('alta');
    expect(normalizarPrioridade('urgente')).toBe('media');
    expect(normalizarPrioridade(5)).toBe('media');
    expect(normalizarPrioridade(undefined)).toBe('media');
  });

  it('migra importancia legada 1-2 para baixa, 3 para media, 4-5 para alta e invalido para media', () => {
    expect(migrarImportanciaLegada(1)).toBe('baixa');
    expect(migrarImportanciaLegada(2)).toBe('baixa');
    expect(migrarImportanciaLegada(3)).toBe('media');
    expect(migrarImportanciaLegada(4)).toBe('alta');
    expect(migrarImportanciaLegada(5)).toBe('alta');
    expect(migrarImportanciaLegada(0)).toBe('media');
    expect(migrarImportanciaLegada(99)).toBe('media');
    expect(migrarImportanciaLegada(null)).toBe('media');
  });
});

describe('urgencia', () => {
  it('classifica baixa, media, alta e critica conforme ritmo sobre a capacidade diaria', () => {
    expect(
      urgencia({
        tarefasRestantes: 2,
        diasAtivosRestantes: 20,
        capacidadeDiaria: 6,
      }),
    ).toBe('baixa');

    expect(
      urgencia({
        tarefasRestantes: 12,
        diasAtivosRestantes: 6,
        capacidadeDiaria: 6,
      }),
    ).toBe('media');

    expect(
      urgencia({
        tarefasRestantes: 9,
        diasAtivosRestantes: 3,
        capacidadeDiaria: 6,
      }),
    ).toBe('alta');

    expect(
      urgencia({
        tarefasRestantes: 30,
        diasAtivosRestantes: 3,
        capacidadeDiaria: 6,
      }),
    ).toBe('critica');
  });

  it('classifica como critica quando ha tarefas pendentes com prazo vencido ou sem dias ativos', () => {
    expect(
      urgencia({
        tarefasRestantes: 5,
        diasAtivosRestantes: 0,
        capacidadeDiaria: 6,
        prazoVencido: true,
      }),
    ).toBe('critica');

    expect(
      urgencia({
        tarefasRestantes: 3,
        diasAtivosRestantes: 0,
        capacidadeDiaria: 6,
      }),
    ).toBe('critica');
  });

  it('classifica como baixa quando nao ha tarefas pendentes', () => {
    expect(
      urgencia({
        tarefasRestantes: 0,
        diasAtivosRestantes: 0,
        capacidadeDiaria: 6,
        prazoVencido: true,
      }),
    ).toBe('baixa');
  });
});

describe('urgenciaAgregadaObjetivo', () => {
  it('calcula urgencia agregada em Meta pai sem tarefas diretas considerando pendentes da subarvore ativa', () => {
    const meta = criarObjetivoTeste({
      id: 'meta-carreira',
      titulo: 'Carreira',
      prioridade: 'alta',
      prazo: '2026-12-03', // 3 dias ativos: 01, 02, 03
    });
    const filhoAtivo = criarObjetivoTeste({
      id: 'obj-ativo',
      titulo: 'Arquitetura',
      paiId: 'meta-carreira',
      prioridade: 'media',
      prazo: '2026-12-03',
    });
    const filhoPausado = criarObjetivoTeste({
      id: 'obj-pausado',
      titulo: 'Pausado',
      paiId: 'meta-carreira',
      prioridade: 'alta',
      prazo: '2026-12-03',
      status: 'pausado',
    });

    const tarefas: Tarefa[] = [
      ...criarTarefasPendentes('obj-ativo', 9), // 9 / 3 = 3 tarefas/dia -> 50% de cap 6 -> alta
      ...criarTarefasPendentes('obj-pausado', 30), // pausado nao entra na subarvore ativa
    ];

    expect(
      urgenciaAgregadaObjetivo({
        objetivo: meta,
        objetivos: [meta, filhoAtivo, filhoPausado],
        tarefas,
        hoje: '2026-12-01',
        capacidadeDiaria: 6,
      }),
    ).toBe('alta');

    // Meta pausada ou concluida nao exibe urgencia
    expect(
      urgenciaAgregadaObjetivo({
        objetivo: { ...meta, status: 'pausado' },
        objetivos: [{ ...meta, status: 'pausado' }, filhoAtivo],
        tarefas,
        hoje: '2026-12-01',
        capacidadeDiaria: 6,
      }),
    ).toBeNull();
  });

  it('retorna null quando a subarvore ativa nao tem tarefas pendentes', () => {
    const meta = criarObjetivoTeste({
      id: 'meta-vazia',
      titulo: 'Vazia',
      prazo: '2026-12-03',
    });

    expect(
      urgenciaAgregadaObjetivo({
        objetivo: meta,
        objetivos: [meta],
        tarefas: [],
        hoje: '2026-12-01',
        capacidadeDiaria: 6,
      }),
    ).toBeNull();
  });
});

describe('pontuar e pontuarTarefaNoDia', () => {
  it('combina prioridade (baixa 10, media 30, alta 50) com o peso da urgencia (baixa 0, media 10, alta 20, critica 30)', () => {
    expect(pontuar('alta', 'media')).toBe(60);
    expect(pontuar('baixa', 'alta')).toBe(30);
    expect(pontuar('baixa', 'baixa')).toBe(10);
    expect(pontuar('media', 'baixa')).toBe(30);
    expect(pontuar('alta', 'critica')).toBe(80);
  });

  it('aplica ajuste transparente da prioridade propria da tarefa sobre a pontuacao do objetivo', () => {
    expect(pontuarTarefaNoDia(40, 'alta')).toBe(55);
    expect(pontuarTarefaNoDia(40, 'media')).toBe(40);
    expect(pontuarTarefaNoDia(40, 'baixa')).toBe(25);
  });
});

describe('alocarTarefasDoDia', () => {
  it('ordena por pontuacao e entrega a sobra de capacidade ao objetivo de maior prioridade', () => {
    // hoje = 2026-12-01 (terca). A: 12 tarefas em 6 dias ativos (ate 06/12) -> ritmo 2, media, prioridade alta -> 60
    // B: 9 tarefas em 3 dias ativos (ate 03/12) -> ritmo 3, alta, prioridade baixa -> 30
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Arquitetura',
      prioridade: 'alta',
      prazo: '2026-12-06',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Inglês',
      prioridade: 'baixa',
      prazo: '2026-12-03',
    });

    const resultado = alocarTarefasDoDia({
      objetivos: [objetivoB, objetivoA],
      tarefas: [
        ...criarTarefasPendentes('obj-a', 12),
        ...criarTarefasPendentes('obj-b', 9),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    expect(resultado.sobrecarga).toBe(false);
    expect(resultado.totalAlocadas).toBe(6);
    expect(resultado.adiados).toEqual([]);
    expect(resultado.itens.map((item) => item.objetivoId)).toEqual([
      'obj-a',
      'obj-b',
    ]);
    expect(resultado.itens[0]).toMatchObject({
      objetivoId: 'obj-a',
      prioridade: 'alta',
      pontuacao: 60,
      urgencia: 'media',
      ritmo: 2,
      alocadas: 3,
      adiadas: 0,
      motivo: 'prioridade alta, precisa de 2 tarefas por dia',
    });
    expect(resultado.itens[1]).toMatchObject({
      objetivoId: 'obj-b',
      prioridade: 'baixa',
      pontuacao: 30,
      urgencia: 'alta',
      ritmo: 3,
      alocadas: 3,
      adiadas: 0,
      motivo: 'prioridade baixa, precisa de 3 tarefas por dia',
    });
  });

  it('desempata por prazo mais proximo e depois por menos tarefas restantes', () => {
    // Todos prioridade media, ritmo ~0,5 (baixa, 0) -> pontuacao 30
    const prazoLonge = criarObjetivoTeste({
      id: 'longe',
      titulo: 'Longe',
      prioridade: 'media',
      prazo: '2026-12-20',
    });
    const prazoPertoMaisTarefas = criarObjetivoTeste({
      id: 'perto-mais',
      titulo: 'Perto Mais',
      prioridade: 'media',
      prazo: '2026-12-10',
    });
    const prazoPertoMenosTarefas = criarObjetivoTeste({
      id: 'perto-menos',
      titulo: 'Perto Menos',
      prioridade: 'media',
      prazo: '2026-12-10',
    });

    const resultado = alocarTarefasDoDia({
      objetivos: [prazoLonge, prazoPertoMaisTarefas, prazoPertoMenosTarefas],
      tarefas: [
        ...criarTarefasPendentes('longe', 2),
        ...criarTarefasPendentes('perto-mais', 5),
        ...criarTarefasPendentes('perto-menos', 2),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    expect(resultado.itens.map((item) => item.objetivoId)).toEqual([
      'perto-menos',
      'perto-mais',
      'longe',
    ]);
  });

  it('marca sobrecarga e lista objetivos adiados quando capacidade nao cobre todos', () => {
    // Capacidade 4; A (alta) precisa de 3 (9 tarefas em 3 dias); B (baixa) precisa de 3 (9 tarefas em 3 dias)
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Objetivo A',
      prioridade: 'alta',
      prazo: '2026-12-03',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Objetivo B',
      prioridade: 'baixa',
      prazo: '2026-12-03',
    });

    const resultado = alocarTarefasDoDia({
      objetivos: [objetivoB, objetivoA],
      tarefas: [
        ...criarTarefasPendentes('obj-a', 9),
        ...criarTarefasPendentes('obj-b', 9),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 4,
    });

    expect(resultado.sobrecarga).toBe(true);
    expect(resultado.totalAlocadas).toBe(4);
    expect(resultado.itens[0]).toMatchObject({
      objetivoId: 'obj-a',
      alocadas: 3,
      adiadas: 0,
    });
    expect(resultado.itens[1]).toMatchObject({
      objetivoId: 'obj-b',
      alocadas: 1,
      adiadas: 2,
    });
    expect(resultado.adiados).toHaveLength(1);
    expect(resultado.adiados[0]).toMatchObject({
      objetivoId: 'obj-b',
      adiadas: 2,
    });
  });

  it('aloca 0 sem marcar como adiado quando hoje nao esta nos diasAtivos e ignora pausados, concluidos ou sem pendentes', () => {
    const objetivoFolga = criarObjetivoTeste({
      id: 'folga',
      titulo: 'Sem terca',
      prioridade: 'alta',
      prazo: '2026-12-10',
      diasAtivos: [1, 3],
    });
    const objetivoPausado = criarObjetivoTeste({
      id: 'pausado',
      titulo: 'Pausado',
      prioridade: 'alta',
      prazo: '2026-12-03',
      status: 'pausado',
    });
    const objetivoConcluido = criarObjetivoTeste({
      id: 'concluido',
      titulo: 'Concluido',
      prioridade: 'alta',
      prazo: '2026-12-03',
      status: 'concluido',
    });
    const objetivoSemPendentes = criarObjetivoTeste({
      id: 'vazio',
      titulo: 'Sem tarefas pendentes',
      prioridade: 'alta',
      prazo: '2026-12-05',
    });

    const resultado = alocarTarefasDoDia({
      objetivos: [
        objetivoFolga,
        objetivoPausado,
        objetivoConcluido,
        objetivoSemPendentes,
      ],
      tarefas: [
        ...criarTarefasPendentes('folga', 4),
        ...criarTarefasPendentes('pausado', 4),
        ...criarTarefasPendentes('concluido', 2),
        {
          id: 'feita-1',
          objetivoId: 'vazio',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Feita',
          dataPlanejada: '2026-12-01',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'feita',
          concluidaEm: '2026-12-01T10:00:00.000Z',
        },
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    expect(resultado.sobrecarga).toBe(false);
    expect(resultado.adiados).toEqual([]);
    expect(resultado.itens).toHaveLength(1);
    expect(resultado.itens[0]).toMatchObject({
      objetivoId: 'folga',
      hojeEhDiaAtivo: false,
      necessarioHoje: 0,
      alocadas: 0,
      adiadas: 0,
    });
  });

  it('trata ritmo decimal com uma casa e prazo vencido sem divisao por zero', () => {
    const decimal = criarObjetivoTeste({
      id: 'dec',
      titulo: 'Livro',
      prioridade: 'media',
      prazo: '2026-12-02', // 2 dias ativos: 01 e 02
    });
    const vencido = criarObjetivoTeste({
      id: 'venc',
      titulo: 'Entrega atrasada',
      prioridade: 'alta',
      prazo: '2026-11-30',
    });

    const resultado = alocarTarefasDoDia({
      objetivos: [decimal, vencido],
      tarefas: [
        ...criarTarefasPendentes('dec', 3), // ritmo 1.5 -> ceil = 2
        ...criarTarefasPendentes('venc', 5), // vencido -> critica
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    expect(resultado.itens[0]).toMatchObject({
      objetivoId: 'venc',
      urgencia: 'critica',
      prazoVencido: true,
      ritmo: null,
      motivo: 'prioridade alta, prazo vencido com 5 tarefas pendentes',
    });
    expect(resultado.itens[1]).toMatchObject({
      objetivoId: 'dec',
      ritmo: 1.5,
      necessarioHoje: 2,
      motivo: 'prioridade média, precisa de 1,5 tarefas por dia',
    });
  });
});

describe('priorizacao das tarefas de Hoje', () => {
  it('ordena tarefas de hoje pelo ranking sem alterar dataPlanejada e destaca a proxima melhor tarefa pendente', () => {
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Arquitetura',
      prioridade: 'alta',
      prazo: '2026-12-06',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Inglês',
      prioridade: 'baixa',
      prazo: '2026-12-03',
    });

    const tarefasHoje: Tarefa[] = [
      {
        id: 't-b1',
        objetivoId: 'obj-b',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Inglês 1',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-a1',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Arquitetura 1',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'feita',
        concluidaEm: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 't-a2',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 2,
        parte: 1,
        titulo: 'Arquitetura 2',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    const alocacao = alocarTarefasDoDia({
      objetivos: [objetivoB, objetivoA],
      tarefas: [
        ...tarefasHoje,
        ...criarTarefasPendentes('obj-a', 11, '2026-12-02'),
        ...criarTarefasPendentes('obj-b', 8, '2026-12-02'),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    const ordenadas = ordenarTarefasDeHojePorPrioridade(tarefasHoje, alocacao);
    expect(ordenadas.map((t) => t.id)).toEqual(['t-a1', 't-a2', 't-b1']);
    expect(ordenadas.map((t) => t.dataPlanejada)).toEqual([
      '2026-12-01',
      '2026-12-01',
      '2026-12-01',
    ]);

    const proxima = escolherProximaMelhorTarefa(ordenadas, alocacao);
    expect(proxima?.tarefa.id).toBe('t-a2');
    expect(proxima?.item.objetivoId).toBe('obj-a');
    expect(proxima?.motivo).toBe(
      'objetivo com prioridade alta, precisa de 2 tarefas por dia',
    );
  });

  it('sobe tarefas de prioridade alta antes de media e baixa no mesmo objetivo e explica na proxima melhor tarefa', () => {
    const objetivo = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Arquitetura',
      prioridade: 'media',
      prazo: '2026-12-06',
    });

    const tarefasHoje: Tarefa[] = [
      {
        id: 't-baixa',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Leitura opcional',
        dataPlanejada: '2026-12-01',
        prioridade: 'baixa',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-media',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 2,
        parte: 1,
        titulo: 'Capítulo 2',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-alta',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 3,
        parte: 1,
        titulo: 'Entregar resumo',
        dataPlanejada: '2026-12-01',
        prioridade: 'alta',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    const alocacao = alocarTarefasDoDia({
      objetivos: [objetivo],
      tarefas: [...tarefasHoje, ...criarTarefasPendentes('obj-a', 9, '2026-12-02')],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    const ordenadas = ordenarTarefasDeHojePorPrioridade(tarefasHoje, alocacao);
    expect(ordenadas.map((t) => t.id)).toEqual(['t-alta', 't-media', 't-baixa']);

    const proxima = escolherProximaMelhorTarefa(ordenadas, alocacao);
    expect(proxima?.tarefa.id).toBe('t-alta');
    expect(proxima?.motivo).toBe(
      'tarefa de prioridade alta · objetivo com prioridade média, precisa de 2 tarefas por dia',
    );
  });

  it('combina pontuacao do objetivo com prioridade da tarefa entre objetivos distintos e respeita orcamento na sugestao', () => {
    // obj-a: media + media (ritmo 2/6) = 40
    // obj-b: media + baixa (ritmo 1/6) = 30
    // Tarefa alta em obj-b: 30 + 15 = 45 > Tarefa media em obj-a (40 + 0 = 40)
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Estudo A',
      prioridade: 'media',
      prazo: '2026-12-06',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Estudo B',
      prioridade: 'media',
      prazo: '2026-12-12',
    });

    const tarefasHoje: Tarefa[] = [
      {
        id: 't-a-media',
        objetivoId: 'obj-a',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Tarefa A media',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-b-alta',
        objetivoId: 'obj-b',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Tarefa B alta',
        dataPlanejada: '2026-12-01',
        prioridade: 'alta',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    const alocacaoSemSobrecarga = alocarTarefasDoDia({
      objetivos: [objetivoA, objetivoB],
      tarefas: [
        ...tarefasHoje,
        ...criarTarefasPendentes('obj-a', 11, '2026-12-02'),
        ...criarTarefasPendentes('obj-b', 5, '2026-12-02'),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    const ordenadas = ordenarTarefasDeHojePorPrioridade(
      tarefasHoje,
      alocacaoSemSobrecarga,
    );
    expect(ordenadas.map((t) => t.id)).toEqual(['t-b-alta', 't-a-media']);
    expect(
      escolherProximaMelhorTarefa(ordenadas, alocacaoSemSobrecarga)?.tarefa.id,
    ).toBe('t-b-alta');

    // Com sobrecarga onde obj-b fica com 0 alocadas (capacidade 2 toda vai para obj-a):
    // a sugestao respeita os objetivos alocados no orcamento diario
    const alocacaoComSobrecarga = alocarTarefasDoDia({
      objetivos: [objetivoA, objetivoB],
      tarefas: [
        ...tarefasHoje,
        ...criarTarefasPendentes('obj-a', 11, '2026-12-02'),
        ...criarTarefasPendentes('obj-b', 5, '2026-12-02'),
      ],
      hoje: '2026-12-01',
      capacidadeDiaria: 2,
    });
    expect(
      alocacaoComSobrecarga.itens.find((i) => i.objetivoId === 'obj-b')
        ?.alocadas,
    ).toBe(0);
    expect(
      escolherProximaMelhorTarefa(tarefasHoje, alocacaoComSobrecarga)?.tarefa
        .id,
    ).toBe('t-a-media');
  });

  it('ignora tarefas bloqueadas por pré-requisito de tarefa ou de objetivo e escolhe a próxima tarefa liberada (#57)', () => {
    const objetivoBase = criarObjetivoTeste({
      id: 'obj-base',
      titulo: 'Base',
      prioridade: 'baixa',
      prazo: '2026-12-20',
    });
    const objetivoBloqueado = criarObjetivoTeste({
      id: 'obj-bloqueado',
      titulo: 'Entrega',
      prioridade: 'alta',
      prazo: '2026-12-03',
      bloqueadoPorIds: ['obj-base'],
    });

    const tarefas: Tarefa[] = [
      {
        id: 't-bloqueada-obj',
        objetivoId: 'obj-bloqueado',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Publicar produção',
        dataPlanejada: '2026-12-01',
        prioridade: 'alta',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-base-1',
        objetivoId: 'obj-base',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Passo 1 da base',
        dataPlanejada: '2026-12-01',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-base-2',
        objetivoId: 'obj-base',
        bloqueadaPorIds: ['t-base-1'],
        unidade: 2,
        parte: 1,
        titulo: 'Passo 2 da base (bloqueado)',
        dataPlanejada: '2026-12-01',
        prioridade: 'alta',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    const objetivos = [objetivoBase, objetivoBloqueado];
    const alocacao = alocarTarefasDoDia({
      objetivos,
      tarefas,
      hoje: '2026-12-01',
      capacidadeDiaria: 6,
    });

    // t-bloqueada-obj tem pontuação mais alta, mas seu objetivo está bloqueado por obj-base.
    // t-base-2 tem prioridade alta, mas está bloqueada por t-base-1.
    // Logo a próxima melhor tarefa liberada é t-base-1.
    const proxima = escolherProximaMelhorTarefa(tarefas, alocacao, {
      objetivos,
      tarefas,
    });
    expect(proxima?.tarefa.id).toBe('t-base-1');

    // Se todas as tarefas de hoje estiverem bloqueadas, retorna null
    const soBloqueadas = [tarefas[0], tarefas[2]];
    expect(
      escolherProximaMelhorTarefa(soBloqueadas, alocacao, {
        objetivos,
        tarefas,
      }),
    ).toBeNull();
  });
});
