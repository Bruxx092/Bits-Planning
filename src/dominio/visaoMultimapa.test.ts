import { describe, expect, it } from 'vitest';
import { criarMapaPlanejamento } from './mapas';
import { replanejarAtrasadasNosMapas } from './tarefas';
import type { MapaPlanejamento, Objetivo, Tarefa } from './tipos';
import {
  montarDadosHojeMultimapa,
  montarDadosSemanaMultimapa,
} from './visaoMultimapa';

function criarObjetivo(sobrescritas: Partial<Objetivo> = {}): Objetivo {
  return {
    id: 'obj-1',
    titulo: 'Objetivo 1',
    paiId: null,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: null,
    primeiraUnidade: null,
    ultimaUnidade: null,
    tarefasPorUnidade: 1,
    prazo: '2026-12-20',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-12-01T09:00:00.000Z',
    ...sobrescritas,
  };
}

function criarTarefa(sobrescritas: Partial<Tarefa> = {}): Tarefa {
  return {
    id: 'tar-1',
    objetivoId: 'obj-1',
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: 'Tarefa 1',
    dataPlanejada: '2026-12-08',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
    ...sobrescritas,
  };
}

function criarMapasCenario(): readonly MapaPlanejamento[] {
  const mapaTrabalho = criarMapaPlanejamento({
    id: 'mapa-trabalho',
    titulo: 'Trabalho',
    cor: 'indigo',
    icone: 'trabalho',
    criadoEm: '2026-12-01T09:00:00.000Z',
    objetivos: [
      criarObjetivo({
        id: 'obj-t',
        titulo: 'Entregar API',
        prioridade: 'alta',
        cor: 'indigo',
        tagIds: ['tag-dev'],
        prazo: '2026-12-09',
      }),
    ],
    tarefas: [
      criarTarefa({
        id: 'tar-t1',
        objetivoId: 'obj-t',
        titulo: 'Publicar endpoint',
        dataPlanejada: '2026-12-08',
        prioridade: 'alta',
      }),
      criarTarefa({
        id: 'tar-t-atrasada',
        objetivoId: 'obj-t',
        titulo: 'Corrigir log',
        dataPlanejada: '2026-12-07',
      }),
    ],
  });

  const mapaFaculdade = criarMapaPlanejamento({
    id: 'mapa-faculdade',
    titulo: 'Faculdade',
    cor: 'esmeralda',
    icone: 'formatura',
    criadoEm: '2026-12-01T10:00:00.000Z',
    objetivos: [
      criarObjetivo({
        id: 'obj-f',
        titulo: 'Estudar Algoritmos',
        prioridade: 'media',
        cor: 'esmeralda',
        tagIds: ['tag-estudo'],
        prazo: '2026-12-12',
      }),
    ],
    tarefas: [
      criarTarefa({
        id: 'tar-f1',
        objetivoId: 'obj-f',
        titulo: 'Resolver lista de grafos',
        dataPlanejada: '2026-12-08',
      }),
      criarTarefa({
        id: 'tar-f-amanha',
        objetivoId: 'obj-f',
        titulo: 'Revisar provas antigas',
        dataPlanejada: '2026-12-09',
      }),
    ],
  });

  return [mapaTrabalho, mapaFaculdade];
}

describe('visaoMultimapa (#92)', () => {
  it('monta visão unificada de Hoje combinando mapas, prioridade, origem e filtro de tags', () => {
    const mapas = criarMapasCenario();

    const unificado = montarDadosHojeMultimapa({
      mapas,
      mapaFiltroId: null,
      filtroTagIds: [],
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });

    expect(unificado.mapaFiltroIdEfetivo).toBeNull();
    expect(unificado.exibirOrigemMapa).toBe(true);
    expect(unificado.tarefasDeHoje.map((t) => t.id)).toEqual([
      'tar-t1',
      'tar-f1',
    ]);
    expect(unificado.tarefasAtrasadas.map((t) => t.id)).toEqual([
      'tar-t-atrasada',
    ]);
    expect(unificado.proximaMelhor?.tarefa.id).toBe('tar-t1');
    expect(unificado.mapaPorTarefaId.get('tar-t1')?.id).toBe('mapa-trabalho');
    expect(unificado.mapaPorTarefaId.get('tar-f1')?.id).toBe('mapa-faculdade');

    // Combina visão unificada com filtro de tags (herdada do objetivo)
    const filtradoPorTag = montarDadosHojeMultimapa({
      mapas,
      mapaFiltroId: null,
      filtroTagIds: ['tag-estudo'],
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });
    expect(filtradoPorTag.tarefasDeHoje.map((t) => t.id)).toEqual(['tar-f1']);
    expect(filtradoPorTag.tarefasAtrasadas).toEqual([]);

    // Filtra por um mapa específico
    const somenteFaculdade = montarDadosHojeMultimapa({
      mapas,
      mapaFiltroId: 'mapa-faculdade',
      filtroTagIds: [],
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });
    expect(somenteFaculdade.mapaFiltroIdEfetivo).toBe('mapa-faculdade');
    expect(somenteFaculdade.exibirOrigemMapa).toBe(false);
    expect(somenteFaculdade.tarefasDeHoje.map((t) => t.id)).toEqual(['tar-f1']);
    expect(somenteFaculdade.proximaMelhor?.tarefa.id).toBe('tar-f1');
  });

  it('monta visão de Semana com contagem global do limite diário e foco semanal global entre mapas', () => {
    const mapas = criarMapasCenario();

    const semanaUnificada = montarDadosSemanaMultimapa({
      mapas,
      focosSemanais: {
        '2026-12-07': {
          objetivoId: 'obj-t',
          texto: 'Fechar entrega da semana',
        },
      },
      mapaFiltroId: null,
      filtroTagIds: [],
      dataReferencia: '2026-12-08',
      hoje: '2026-12-08',
      limiteDiario: 2,
    });

    expect(semanaUnificada.exibirOrigemMapa).toBe(true);
    expect(semanaUnificada.focoSemana.modo).toBe('manual');
    expect(semanaUnificada.mapaDoFoco?.id).toBe('mapa-trabalho');
    const tercaUnificada = semanaUnificada.quadro.colunas.find(
      (c) => c.data === '2026-12-08',
    )!;
    expect(tercaUnificada.tarefas.map((t) => t.id)).toEqual([
      'tar-t1',
      'tar-f1',
    ]);
    expect(tercaUnificada.pendentesNoLimite).toBe(2);
    expect(tercaUnificada.atingiuLimite).toBe(true);

    // Ao filtrar para Faculdade, mostra apenas tarefas da Faculdade, mas preserva limite global real (2/2) e foco global (Trabalho)
    const semanaFaculdade = montarDadosSemanaMultimapa({
      mapas,
      focosSemanais: {
        '2026-12-07': {
          objetivoId: 'obj-t',
          texto: 'Fechar entrega da semana',
        },
      },
      mapaFiltroId: 'mapa-faculdade',
      filtroTagIds: [],
      dataReferencia: '2026-12-08',
      hoje: '2026-12-08',
      limiteDiario: 2,
    });

    const tercaFaculdade = semanaFaculdade.quadro.colunas.find(
      (c) => c.data === '2026-12-08',
    )!;
    expect(tercaFaculdade.tarefas.map((t) => t.id)).toEqual(['tar-f1']);
    expect(tercaFaculdade.pendentesNoEscopo).toBe(1);
    expect(tercaFaculdade.pendentesNoLimite).toBe(2);
    expect(tercaFaculdade.atingiuLimite).toBe(true);
    expect(semanaFaculdade.focoSemana.modo).toBe('manual');
    expect(semanaFaculdade.mapaDoFoco?.id).toBe('mapa-trabalho');
  });

  it('replaneja atrasadas entre múltiplos mapas contabilizando o orçamento diário em sequência sem estourar o limite', () => {
    const mapaA = criarMapaPlanejamento({
      id: 'mapa-a',
      titulo: 'Trabalho',
      criadoEm: '2026-12-01T09:00:00.000Z',
      objetivos: [
        criarObjetivo({
          id: 'obj-a',
          titulo: 'Entrega A',
          prazo: '2026-12-08',
        }),
      ],
      tarefas: [
        criarTarefa({
          id: 't-a1',
          objetivoId: 'obj-a',
          dataPlanejada: '2026-12-06',
        }),
      ],
    });

    const mapaB = criarMapaPlanejamento({
      id: 'mapa-b',
      titulo: 'Faculdade',
      criadoEm: '2026-12-01T10:00:00.000Z',
      objetivos: [
        criarObjetivo({
          id: 'obj-b',
          titulo: 'Prova B',
          prazo: '2026-12-08',
        }),
      ],
      tarefas: [
        criarTarefa({
          id: 't-b1',
          objetivoId: 'obj-b',
          dataPlanejada: '2026-12-06',
        }),
      ],
    });

    // Limite diário = 1 e ambos vencem hoje (2026-12-08):
    // Mapa A ocupa o único espaço de hoje; Mapa B deve falhar por LIMITE_DIARIO_EXCEDIDO com mapaId/mapaTitulo!
    const resultado = replanejarAtrasadasNosMapas(
      [mapaA, mapaB],
      '2026-12-08',
      1,
    );

    expect(resultado.replanejados).toEqual(['obj-a']);
    expect(resultado.falhas).toHaveLength(1);
    expect(resultado.falhas[0]).toMatchObject({
      objetivoId: 'obj-b',
      objetivoTitulo: 'Prova B',
      mapaId: 'mapa-b',
      mapaTitulo: 'Faculdade',
      motivo: 'LIMITE_DIARIO_EXCEDIDO',
    });
    expect(resultado.mapasAtualizados[0]?.tarefas[0]?.dataPlanejada).toBe(
      '2026-12-08',
    );
    expect(resultado.mapasAtualizados[1]?.tarefas[0]?.dataPlanejada).toBe(
      '2026-12-06',
    );
  });
});
