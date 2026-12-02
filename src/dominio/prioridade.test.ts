import { describe, expect, it } from 'vitest';
import {
  alocarTarefasDoDia,
  escolherProximaMelhorTarefa,
  ordenarTarefasDeHojePorPrioridade,
  pontuar,
  urgencia,
} from './prioridade';
import type {
  DataLocal,
  DiaDaSemana,
  ImportanciaObjetivo,
  Objetivo,
  StatusObjetivo,
  Tarefa,
} from './tipos';

const TODOS_OS_DIAS: readonly DiaDaSemana[] = [0, 1, 2, 3, 4, 5, 6];

function criarObjetivoTeste(params: {
  id: string;
  titulo: string;
  importancia: ImportanciaObjetivo;
  prazo: DataLocal;
  diasAtivos?: readonly DiaDaSemana[];
  status?: StatusObjetivo;
}): Objetivo {
  return {
    id: params.id,
    titulo: params.titulo,
    paiId: null,
    importancia: params.importancia,
    recompensa: null,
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
): Tarefa[] {
  return Array.from({ length: quantidade }, (_, i) => ({
    id: `${objetivoId}-t-${i + 1}`,
    objetivoId,
    unidade: i + 1,
    parte: 1,
    titulo: `Tarefa ${i + 1}`,
    dataPlanejada,
    status: 'pendente' as const,
    concluidaEm: null,
  }));
}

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

describe('pontuar', () => {
  it('combina importancia * 10 com o peso da urgencia (baixa 0, media 10, alta 20, critica 30)', () => {
    expect(pontuar(5, 'media')).toBe(60);
    expect(pontuar(2, 'alta')).toBe(40);
    expect(pontuar(1, 'baixa')).toBe(10);
    expect(pontuar(5, 'critica')).toBe(80);
  });
});

describe('alocarTarefasDoDia', () => {
  it('ordena por pontuacao e entrega a sobra de capacidade ao objetivo de maior prioridade', () => {
    // hoje = 2026-12-01 (terca). A: 12 tarefas em 6 dias ativos (ate 06/12) -> ritmo 2, media, imp 5 -> 60
    // B: 9 tarefas em 3 dias ativos (ate 03/12) -> ritmo 3, alta, imp 2 -> 40
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Arquitetura',
      importancia: 5,
      prazo: '2026-12-06',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'ingles',
      importancia: 2,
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
      pontuacao: 60,
      urgencia: 'media',
      ritmo: 2,
      alocadas: 3,
      adiadas: 0,
      motivo: 'importância 5, precisa de 2 tarefas por dia',
    });
    expect(resultado.itens[1]).toMatchObject({
      objetivoId: 'obj-b',
      pontuacao: 40,
      urgencia: 'alta',
      ritmo: 3,
      alocadas: 3,
      adiadas: 0,
      motivo: 'importância 2, precisa de 3 tarefas por dia',
    });
  });

  it('desempata por prazo mais proximo e depois por menos tarefas restantes', () => {
    // Todos imp 3, ritmo ~0,5 (baixa, 0) -> pontuacao 30
    const prazoLonge = criarObjetivoTeste({
      id: 'longe',
      titulo: 'Longe',
      importancia: 3,
      prazo: '2026-12-20',
    });
    const prazoPertoMaisTarefas = criarObjetivoTeste({
      id: 'perto-mais',
      titulo: 'Perto Mais',
      importancia: 3,
      prazo: '2026-12-10',
    });
    const prazoPertoMenosTarefas = criarObjetivoTeste({
      id: 'perto-menos',
      titulo: 'Perto Menos',
      importancia: 3,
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
    // Capacidade 4; A (imp 5) precisa de 3 (9 tarefas em 3 dias); B (imp 2) precisa de 3 (9 tarefas em 3 dias)
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Objetivo A',
      importancia: 5,
      prazo: '2026-12-03',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Objetivo B',
      importancia: 2,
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
    // 2026-12-01 eh terca (2). Objetivo folga soh funciona seg(1) e qua(3).
    const objetivoFolga = criarObjetivoTeste({
      id: 'folga',
      titulo: 'Sem terca',
      importancia: 5,
      prazo: '2026-12-10',
      diasAtivos: [1, 3],
    });
    const objetivoPausado = criarObjetivoTeste({
      id: 'pausado',
      titulo: 'Pausado',
      importancia: 5,
      prazo: '2026-12-03',
      status: 'pausado',
    });
    const objetivoConcluido = criarObjetivoTeste({
      id: 'concluido',
      titulo: 'Concluido',
      importancia: 5,
      prazo: '2026-12-03',
      status: 'concluido',
    });
    const objetivoSemPendentes = criarObjetivoTeste({
      id: 'vazio',
      titulo: 'Sem tarefas pendentes',
      importancia: 4,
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
          unidade: 1,
          parte: 1,
          titulo: 'Feita',
          dataPlanejada: '2026-12-01',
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
      importancia: 3,
      prazo: '2026-12-02', // 2 dias ativos: 01 e 02
    });
    const vencido = criarObjetivoTeste({
      id: 'venc',
      titulo: 'Entrega atrasada',
      importancia: 4,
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
      motivo: 'importância 4, prazo vencido com 5 tarefas pendentes',
    });
    expect(resultado.itens[1]).toMatchObject({
      objetivoId: 'dec',
      ritmo: 1.5,
      necessarioHoje: 2,
      motivo: 'importância 3, precisa de 1,5 tarefas por dia',
    });
  });
});

describe('priorizacao das tarefas de Hoje', () => {
  it('ordena tarefas de hoje pelo ranking sem alterar dataPlanejada e destaca a proxima melhor tarefa pendente', () => {
    const objetivoA = criarObjetivoTeste({
      id: 'obj-a',
      titulo: 'Arquitetura',
      importancia: 5,
      prazo: '2026-12-06',
    });
    const objetivoB = criarObjetivoTeste({
      id: 'obj-b',
      titulo: 'Ingles',
      importancia: 2,
      prazo: '2026-12-03',
    });

    const tarefasHoje: Tarefa[] = [
      {
        id: 't-b1',
        objetivoId: 'obj-b',
        unidade: 1,
        parte: 1,
        titulo: 'Ingles 1',
        dataPlanejada: '2026-12-01',
        status: 'pendente',
        concluidaEm: null,
      },
      {
        id: 't-a1',
        objetivoId: 'obj-a',
        unidade: 1,
        parte: 1,
        titulo: 'Arquitetura 1',
        dataPlanejada: '2026-12-01',
        status: 'feita',
        concluidaEm: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 't-a2',
        objetivoId: 'obj-a',
        unidade: 2,
        parte: 1,
        titulo: 'Arquitetura 2',
        dataPlanejada: '2026-12-01',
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
    expect(proxima?.item.motivo).toBe(
      'importância 5, precisa de 2 tarefas por dia',
    );
  });
});
