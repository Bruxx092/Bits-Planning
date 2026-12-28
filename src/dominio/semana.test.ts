import { describe, expect, it } from 'vitest';
import {
  deslocarSemana,
  formatarIntervaloSemana,
  inicioDaSemana,
  montarQuadroSemanal,
  resolverFocoSemanal,
} from './semana';
import type { FocoSemanal, Objetivo, Tarefa } from './tipos';

function criarObjetivo(parcial: Partial<Objetivo> & { id: string }): Objetivo {
  return {
    titulo: `Objetivo ${parcial.id}`,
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
    ultimaUnidade: 3,
    tarefasPorUnidade: 1,
    prazo: '2026-12-20',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-12-01T10:00:00.000Z',
    ...parcial,
  };
}

function criarTarefa(parcial: Partial<Tarefa> & { id: string }): Tarefa {
  return {
    objetivoId: 'obj-1',
    bloqueadaPorIds: [],
    unidade: 1,
    parte: 1,
    titulo: `Tarefa ${parcial.id}`,
    dataPlanejada: '2026-12-07',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
    ...parcial,
  };
}

describe('semana — cálculo de segunda a domingo e deslocamento', () => {
  it('retorna a segunda-feira da mesma semana para segunda, meio da semana e domingo', () => {
    expect(inicioDaSemana('2026-12-07')).toBe('2026-12-07'); // segunda
    expect(inicioDaSemana('2026-12-09')).toBe('2026-12-07'); // quarta
    expect(inicioDaSemana('2026-12-13')).toBe('2026-12-07'); // domingo
  });

  it('trata virada de mês e de ano ao calcular o início da semana', () => {
    expect(inicioDaSemana('2026-01-01')).toBe('2025-12-29'); // quinta-feira 01/01/2026 -> seg 29/12/2025
    expect(inicioDaSemana('2026-03-01')).toBe('2026-02-23'); // domingo 01/03/2026 -> seg 23/02/2026
  });

  it('desloca semanas para frente e para trás normalizando pela segunda-feira', () => {
    expect(deslocarSemana('2026-12-09', 0)).toBe('2026-12-07');
    expect(deslocarSemana('2026-12-07', 1)).toBe('2026-12-14');
    expect(deslocarSemana('2026-12-07', -1)).toBe('2026-11-30');
    expect(deslocarSemana('2025-12-29', 1)).toBe('2026-01-05');
  });

  it('formata o intervalo da semana no padrão brasileiro', () => {
    expect(formatarIntervaloSemana('2026-12-07')).toBe('07/12 – 13/12/2026');
    expect(formatarIntervaloSemana('2025-12-29')).toBe(
      '29/12/2025 – 04/01/2026',
    );
  });
});

describe('montarQuadroSemanal', () => {
  it('monta 7 colunas de segunda a domingo, oculta objetivos pausados, inclui ativos, concluídos e tarefas soltas, e calcula a carga de limite diário', () => {
    const objetivos: Objetivo[] = [
      criarObjetivo({ id: 'obj-ativo', titulo: 'Ativo', prioridade: 'alta' }),
      criarObjetivo({
        id: 'obj-pausado',
        titulo: 'Pausado',
        status: 'pausado',
      }),
      criarObjetivo({
        id: 'obj-concluido',
        titulo: 'Concluído',
        status: 'concluido',
      }),
    ];

    const tarefas: Tarefa[] = [
      criarTarefa({
        id: 't-feita',
        objetivoId: 'obj-ativo',
        titulo: 'Já feita na segunda',
        dataPlanejada: '2026-12-07',
        status: 'feita',
        concluidaEm: '2026-12-07T09:00:00.000Z',
      }),
      criarTarefa({
        id: 't-baixa',
        objetivoId: 'obj-ativo',
        titulo: 'Pendente baixa',
        dataPlanejada: '2026-12-07',
        prioridade: 'baixa',
      }),
      criarTarefa({
        id: 't-alta',
        objetivoId: 'obj-ativo',
        titulo: 'Pendente alta',
        dataPlanejada: '2026-12-07',
        prioridade: 'alta',
      }),
      criarTarefa({
        id: 't-pausada',
        objetivoId: 'obj-pausado',
        titulo: 'Do objetivo pausado',
        dataPlanejada: '2026-12-07',
        status: 'pendente',
      }),
      criarTarefa({
        id: 't-livre',
        objetivoId: null,
        titulo: 'Solta na terça',
        dataPlanejada: '2026-12-08',
        status: 'pendente',
      }),
      criarTarefa({
        id: 't-concluido',
        objetivoId: 'obj-concluido',
        titulo: 'Do objetivo concluído',
        dataPlanejada: '2026-12-08',
        status: 'feita',
        concluidaEm: '2026-12-08T10:00:00.000Z',
      }),
      criarTarefa({
        id: 't-fora',
        objetivoId: 'obj-ativo',
        titulo: 'Na semana seguinte',
        dataPlanejada: '2026-12-14',
      }),
      criarTarefa({
        id: 't-sem-data',
        objetivoId: 'obj-ativo',
        titulo: 'Sem data',
        dataPlanejada: null,
      }),
    ];

    const quadro = montarQuadroSemanal({
      objetivos,
      tarefas,
      dataReferencia: '2026-12-09',
      hoje: '2026-12-08',
      limiteDiario: 2,
    });

    expect(quadro.inicioSemana).toBe('2026-12-07');
    expect(quadro.fimSemana).toBe('2026-12-13');
    expect(quadro.colunas).toHaveLength(7);
    expect(quadro.colunas.map((c) => c.rotuloCurto)).toEqual([
      'Seg',
      'Ter',
      'Qua',
      'Qui',
      'Sex',
      'Sáb',
      'Dom',
    ]);
    expect(quadro.colunas[0].dataCurta).toBe('07/12');
    expect(quadro.colunas[0].ehHoje).toBe(false);
    expect(quadro.colunas[1].ehHoje).toBe(true);

    // Segunda: pendentes primeiro (alta antes de baixa), pausada oculta, feita por último
    expect(quadro.colunas[0].tarefas.map((t) => t.id)).toEqual([
      't-alta',
      't-baixa',
      't-feita',
    ]);
    // Limite diário conta apenas pendentes de objetivos ativos + tarefas livres (ignora feita e pausada)
    expect(quadro.colunas[0].pendentesNoLimite).toBe(2);
    expect(quadro.colunas[0].atingiuLimite).toBe(true);
    expect(quadro.colunas[0].acimaDoLimite).toBe(false);

    // Terça: tarefa solta + tarefa de objetivo concluído; carga = 1
    expect(quadro.colunas[1].tarefas.map((t) => t.id)).toEqual([
      't-livre',
      't-concluido',
    ]);
    expect(quadro.colunas[1].pendentesNoLimite).toBe(1);
    expect(quadro.colunas[1].atingiuLimite).toBe(false);

    // Outras colunas vazias e tarefas fora da semana/sem data não entram
    expect(quadro.colunas[2].tarefas).toEqual([]);
    expect(quadro.colunas[6].data).toBe('2026-12-13');
  });
});

describe('resolverFocoSemanal', () => {
  it('escolhe automaticamente o objetivo ativo de maior prioridade com tarefas planejadas na semana, ignorando pausados e objetivos sem tarefas na semana', () => {
    const objetivos: Objetivo[] = [
      criarObjetivo({
        id: 'obj-pausado-alta',
        titulo: 'Pausado urgente',
        prioridade: 'alta',
        prazo: '2026-12-08',
        status: 'pausado',
      }),
      criarObjetivo({
        id: 'obj-fora-semana',
        titulo: 'Alta fora da semana',
        prioridade: 'alta',
        prazo: '2026-12-20',
      }),
      criarObjetivo({
        id: 'obj-media',
        titulo: 'Leitura',
        prioridade: 'media',
        prazo: '2026-12-20',
      }),
      criarObjetivo({
        id: 'obj-alta',
        titulo: 'Entrega principal',
        prioridade: 'alta',
        prazo: '2026-12-12',
      }),
    ];

    const tarefas: Tarefa[] = [
      criarTarefa({
        id: 't-pausado',
        objetivoId: 'obj-pausado-alta',
        dataPlanejada: '2026-12-08',
      }),
      criarTarefa({
        id: 't-fora',
        objetivoId: 'obj-fora-semana',
        dataPlanejada: '2026-12-16',
      }),
      criarTarefa({
        id: 't-media',
        objetivoId: 'obj-media',
        dataPlanejada: '2026-12-08',
      }),
      criarTarefa({
        id: 't-alta-1',
        objetivoId: 'obj-alta',
        dataPlanejada: '2026-12-08',
      }),
      criarTarefa({
        id: 't-alta-2',
        objetivoId: 'obj-alta',
        dataPlanejada: '2026-12-10',
      }),
    ];

    const foco = resolverFocoSemanal({
      objetivos,
      tarefas,
      focosSemanais: {},
      dataReferencia: '2026-12-09',
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });

    expect(foco.modo).toBe('automatico');
    if (foco.modo === 'automatico') {
      expect(foco.inicioSemana).toBe('2026-12-07');
      expect(foco.objetivo.id).toBe('obj-alta');
      expect(foco.tarefasNaSemana).toBe(2);
      expect(foco.pendentesNaSemana).toBe(2);
      expect(foco.motivo).toMatch(/prioridade alta/i);
    }
  });

  it('usa o foco manual salvo para aquela semana quando definido (objetivo, frase ou ambos)', () => {
    const objetivos: Objetivo[] = [
      criarObjetivo({ id: 'obj-alta', titulo: 'Alta', prioridade: 'alta' }),
      criarObjetivo({ id: 'obj-baixa', titulo: 'Baixa', prioridade: 'baixa' }),
    ];
    const tarefas: Tarefa[] = [
      criarTarefa({
        id: 't-1',
        objetivoId: 'obj-alta',
        dataPlanejada: '2026-12-08',
      }),
    ];
    const focosSemanais: Record<string, FocoSemanal> = {
      '2026-12-07': {
        objetivoId: 'obj-baixa',
        texto: 'Fechar a revisão sem acumular atrasos',
      },
    };

    const foco = resolverFocoSemanal({
      objetivos,
      tarefas,
      focosSemanais,
      dataReferencia: '2026-12-10',
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });

    expect(foco).toEqual({
      modo: 'manual',
      inicioSemana: '2026-12-07',
      objetivo: objetivos[1],
      texto: 'Fechar a revisão sem acumular atrasos',
    });
  });

  it('retorna vazio quando não há foco manual nem objetivo ativo com tarefas na semana', () => {
    const foco = resolverFocoSemanal({
      objetivos: [
        criarObjetivo({ id: 'obj-1', status: 'pausado' }),
      ],
      tarefas: [
        criarTarefa({
          id: 't-1',
          objetivoId: 'obj-1',
          dataPlanejada: '2026-12-08',
        }),
      ],
      focosSemanais: {
        '2026-12-07': { objetivoId: 'inexistente', texto: null },
      },
      dataReferencia: '2026-12-08',
      hoje: '2026-12-08',
      capacidadeDiaria: 4,
    });

    expect(foco).toEqual({
      modo: 'vazio',
      inicioSemana: '2026-12-07',
    });
  });

  it('usa contagemGlobalPorDia no quadro semanal e objetivosReferenciaManual no foco global (#92)', () => {
    const objMapaA = criarObjetivo({ id: 'obj-a', titulo: 'Meta Trabalho', prioridade: 'alta' });
    const objMapaB = criarObjetivo({ id: 'obj-b', titulo: 'Meta Faculdade', prioridade: 'baixa' });

    const quadro = montarQuadroSemanal({
      objetivos: [objMapaB],
      tarefas: [
        criarTarefa({
          id: 't-b1',
          objetivoId: 'obj-b',
          dataPlanejada: '2026-12-08',
        }),
      ],
      dataReferencia: '2026-12-08',
      hoje: '2026-12-08',
      limiteDiario: 3,
      contagemGlobalPorDia: new Map([['2026-12-08', 3]]),
    });

    const terca = quadro.colunas.find((c) => c.data === '2026-12-08')!;
    expect(terca.pendentesNoEscopo).toBe(1);
    expect(terca.pendentesNoLimite).toBe(3);
    expect(terca.atingiuLimite).toBe(true);
    expect(terca.acimaDoLimite).toBe(false);

    // Foco manual aponta para obj-a (de outro mapa) mesmo quando o escopo está filtrado em obj-b
    const foco = resolverFocoSemanal({
      objetivos: [objMapaB],
      tarefas: [],
      focosSemanais: {
        '2026-12-07': { objetivoId: 'obj-a', texto: 'Foco global' },
      },
      dataReferencia: '2026-12-08',
      hoje: '2026-12-08',
      capacidadeDiaria: 3,
      objetivosReferenciaManual: [objMapaA, objMapaB],
    });

    expect(foco).toEqual({
      modo: 'manual',
      inicioSemana: '2026-12-07',
      objetivo: objMapaA,
      texto: 'Foco global',
    });
  });
});
