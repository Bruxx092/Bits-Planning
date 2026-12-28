import { describe, expect, it } from 'vitest';
import {
  contarTarefasPendentesPorDia,
  contarTarefasPendentesPorDiaNosMapas,
  verificarLimiteAoAgendarTarefa,
  verificarLimiteAoPlanejarDatas,
} from './limiteDiario';
import type { Objetivo, Tarefa } from './tipos';

function criarObjetivo(
  id: string,
  status: Objetivo['status'] = 'ativo',
): Objetivo {
  return {
    id,
    titulo: `Objetivo ${id}`,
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
    ultimaUnidade: 1,
    tarefasPorUnidade: 1,
    prazo: '2026-12-20',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status,
    criadoEm: '2026-12-07T10:00:00.000Z',
  };
}

function criarTarefa(
  id: string,
  objetivoId: string | null,
  dataPlanejada: string | null,
  status: Tarefa['status'] = 'pendente',
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status,
    concluidaEm: status === 'feita' ? '2026-12-07T12:00:00.000Z' : null,
  };
}

describe('verificador de limite diário de tarefas (#55)', () => {
  it('bloqueia agendar tarefa em um dia que já atingiu o limite diário e permite em dia livre', () => {
    const objetivos = [criarObjetivo('obj-1')];
    const tarefas = [
      criarTarefa('tar-1', 'obj-1', '2026-12-08'),
      criarTarefa('tar-2', 'obj-1', null),
    ];

    const bloqueada = verificarLimiteAoAgendarTarefa({
      objetivos,
      tarefas,
      tarefaId: 'tar-2',
      novaData: '2026-12-08',
      limiteDiario: 1,
    });

    expect(bloqueada).toEqual({
      ok: false,
      violacoes: [
        {
          data: '2026-12-08',
          existentes: 1,
          adicionadas: 1,
          totalResultante: 2,
          limite: 1,
        },
      ],
    });

    const permitida = verificarLimiteAoAgendarTarefa({
      objetivos,
      tarefas,
      tarefaId: 'tar-2',
      novaData: '2026-12-09',
      limiteDiario: 1,
    });

    expect(permitida).toEqual({
      ok: true,
      violacoes: [],
    });
  });

  it('ignora tarefas concluídas e de objetivos pausados, mas conta tarefas livres e de outros objetivos ativos', () => {
    const objetivos = [
      criarObjetivo('obj-ativo', 'ativo'),
      criarObjetivo('obj-pausado', 'pausado'),
    ];
    const tarefas = [
      criarTarefa('tar-feita', 'obj-ativo', '2026-12-08', 'feita'),
      criarTarefa('tar-pausada', 'obj-pausado', '2026-12-08', 'pendente'),
      criarTarefa('tar-livre', null, '2026-12-09', 'pendente'),
      criarTarefa('tar-nova', 'obj-ativo', null, 'pendente'),
    ];

    const contagem = contarTarefasPendentesPorDia({ objetivos, tarefas });
    expect(contagem.get('2026-12-08')).toBeUndefined();
    expect(contagem.get('2026-12-09')).toBe(1);

    expect(
      verificarLimiteAoAgendarTarefa({
        objetivos,
        tarefas,
        tarefaId: 'tar-nova',
        novaData: '2026-12-08',
        limiteDiario: 1,
      }).ok,
    ).toBe(true);

    expect(
      verificarLimiteAoAgendarTarefa({
        objetivos,
        tarefas,
        tarefaId: 'tar-nova',
        novaData: '2026-12-09',
        limiteDiario: 1,
      }),
    ).toEqual({
      ok: false,
      violacoes: [
        {
          data: '2026-12-09',
          existentes: 1,
          adicionadas: 1,
          totalResultante: 2,
          limite: 1,
        },
      ],
    });
  });

  it('permite manter a data atual, mover para dia com vaga ou limpar data mesmo quando o dia atual está sobrecarregado', () => {
    const objetivos = [criarObjetivo('obj-1')];
    const tarefas = [
      criarTarefa('tar-1', 'obj-1', '2026-12-08'),
      criarTarefa('tar-2', 'obj-1', '2026-12-08'),
      criarTarefa('tar-3', 'obj-1', '2026-12-08'),
    ];

    // Limite foi reduzido para 1 depois: manter, limpar e mover para dia livre continuam liberados
    expect(
      verificarLimiteAoAgendarTarefa({
        objetivos,
        tarefas,
        tarefaId: 'tar-1',
        novaData: '2026-12-08',
        limiteDiario: 1,
      }).ok,
    ).toBe(true);

    expect(
      verificarLimiteAoAgendarTarefa({
        objetivos,
        tarefas,
        tarefaId: 'tar-1',
        novaData: null,
        limiteDiario: 1,
      }).ok,
    ).toBe(true);

    expect(
      verificarLimiteAoAgendarTarefa({
        objetivos,
        tarefas,
        tarefaId: 'tar-1',
        novaData: '2026-12-09',
        limiteDiario: 1,
      }).ok,
    ).toBe(true);
  });

  it('valida distribuição em lote somando tarefas existentes de outros objetivos e ignorando as do próprio objetivo', () => {
    const objetivos = [criarObjetivo('obj-a'), criarObjetivo('obj-b')];
    const tarefas = [
      criarTarefa('tar-a1', 'obj-a', '2026-12-08'),
      criarTarefa('tar-b1', 'obj-b', '2026-12-08'),
      criarTarefa('tar-b2', 'obj-b', '2026-12-08'),
    ];

    // Criar novo objetivo com 4 tarefas em 2 dias (2 em 08/12 e 2 em 09/12), limite 2:
    // 08/12 já tem 1 de obj-a + 2 de obj-b = 3 -> somando 2 fica 5 (violação); 09/12 fica 2 (ok)
    const aoCriar = verificarLimiteAoPlanejarDatas({
      objetivos,
      tarefas,
      novasDatas: ['2026-12-09', '2026-12-08', '2026-12-09', '2026-12-08'],
      limiteDiario: 2,
    });

    expect(aoCriar).toEqual({
      ok: false,
      violacoes: [
        {
          data: '2026-12-08',
          existentes: 3,
          adicionadas: 2,
          totalResultante: 5,
          limite: 2,
        },
      ],
    });

    // Redistribuir obj-b (ignorando as antigas de obj-b): 1 em 08/12 (com tar-a1 = 2) e 1 em 09/12 (= 1) -> ok!
    const aoRedistribuirOk = verificarLimiteAoPlanejarDatas({
      objetivos,
      tarefas,
      novasDatas: ['2026-12-08', '2026-12-09'],
      limiteDiario: 2,
      ignorarObjetivoId: 'obj-b',
    });

    expect(aoRedistribuirOk).toEqual({ ok: true, violacoes: [] });

    // Redistribuir obj-b colocando 2 em 08/12 (com tar-a1 = 3 > 2) -> bloqueado!
    const aoRedistribuirExcesso = verificarLimiteAoPlanejarDatas({
      objetivos,
      tarefas,
      novasDatas: ['2026-12-08', '2026-12-08'],
      limiteDiario: 2,
      ignorarObjetivoId: 'obj-b',
    });

    expect(aoRedistribuirExcesso).toEqual({
      ok: false,
      violacoes: [
        {
          data: '2026-12-08',
          existentes: 1,
          adicionadas: 2,
          totalResultante: 3,
          limite: 2,
        },
      ],
    });
  });

  it('soma tarefas pendentes entre múltiplos mapas e respeita o limite global ao agendar ou planejar (#92)', () => {
    const mapaTrabalho = {
      id: 'mapa-trabalho',
      objetivos: [criarObjetivo('obj-t')],
      tarefas: [
        criarTarefa('t-1', 'obj-t', '2026-12-08'),
        criarTarefa('t-2', 'obj-t', '2026-12-08'),
      ],
    };
    const mapaFaculdade = {
      id: 'mapa-faculdade',
      objetivos: [criarObjetivo('obj-f'), criarObjetivo('obj-f-pausado', 'pausado')],
      tarefas: [
        criarTarefa('f-1', 'obj-f', '2026-12-08'),
        criarTarefa('f-2', 'obj-f', '2026-12-09'),
        criarTarefa('f-pausada', 'obj-f-pausado', '2026-12-08'),
        criarTarefa('f-feita', 'obj-f', '2026-12-08', 'feita'),
      ],
    };

    const contagemTotal = contarTarefasPendentesPorDiaNosMapas([
      mapaTrabalho,
      mapaFaculdade,
    ]);
    expect(contagemTotal.get('2026-12-08')).toBe(3);
    expect(contagemTotal.get('2026-12-09')).toBe(1);

    const externosParaFaculdade = contarTarefasPendentesPorDiaNosMapas(
      [mapaTrabalho, mapaFaculdade],
      { ignorarMapaId: 'mapa-faculdade' },
    );
    expect(externosParaFaculdade.get('2026-12-08')).toBe(2);

    // Faculdade tem apenas 1 tarefa em 08/12, mas Trabalho tem 2 -> limite 3 já está cheio!
    const bloqueioAgendar = verificarLimiteAoAgendarTarefa({
      objetivos: mapaFaculdade.objetivos,
      tarefas: mapaFaculdade.tarefas,
      tarefaId: 'f-2',
      novaData: '2026-12-08',
      limiteDiario: 3,
      existentesExternosPorDia: externosParaFaculdade,
    });
    expect(bloqueioAgendar).toEqual({
      ok: false,
      violacoes: [
        {
          data: '2026-12-08',
          existentes: 3,
          adicionadas: 1,
          totalResultante: 4,
          limite: 3,
        },
      ],
    });

    // Planejar novo objetivo em Faculdade colocando 1 em 08/12 também estoura limite 3
    const bloqueioPlanejar = verificarLimiteAoPlanejarDatas({
      objetivos: mapaFaculdade.objetivos,
      tarefas: mapaFaculdade.tarefas,
      novasDatas: ['2026-12-08'],
      limiteDiario: 3,
      existentesExternosPorDia: externosParaFaculdade,
    });
    expect(bloqueioPlanejar.ok).toBe(false);
    if (!bloqueioPlanejar.ok) {
      expect(bloqueioPlanejar.violacoes[0]).toEqual({
        data: '2026-12-08',
        existentes: 3,
        adicionadas: 1,
        totalResultante: 4,
        limite: 3,
      });
    }
  });
});
