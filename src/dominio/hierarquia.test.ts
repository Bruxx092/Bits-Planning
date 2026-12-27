import { describe, expect, it } from 'vitest';
import {
  calcularImpactoExclusao,
  coletarIdsSubarvore,
  contarTarefasRestantesGlobal,
  contribuicaoDaTarefa,
  listarHierarquiaObjetivos,
  podeSerFilho,
  progressoAgregado,
  ritmoNecessario,
} from './hierarquia';
import type { DiaDaSemana, Objetivo, StatusTarefa, Tarefa } from './tipos';

const TODOS_OS_DIAS: readonly DiaDaSemana[] = [0, 1, 2, 3, 4, 5, 6];

function criarObjetivo(
  id: string,
  titulo: string,
  opcoes: Partial<Objetivo> = {},
): Objetivo {
  return {
    id,
    titulo,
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
    prazo: '2026-12-10',
    diasAtivos: TODOS_OS_DIAS,
    status: 'ativo',
    criadoEm: '2026-12-01T10:00:00.000Z',
    ...opcoes,
  };
}

function criarTarefas(
  objetivoId: string,
  total: number,
  feitas: number,
): Tarefa[] {
  return Array.from({ length: total }, (_, indice) => {
    const status: StatusTarefa = indice < feitas ? 'feita' : 'pendente';
    return {
      id: `${objetivoId}-t-${indice + 1}`,
      objetivoId,
      bloqueadaPorIds: [],
      unidade: indice + 1,
      parte: 1,
      titulo: `Tarefa ${indice + 1}`,
      dataPlanejada: '2026-12-01',
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status,
      concluidaEm: status === 'feita' ? '2026-12-01T12:00:00.000Z' : null,
    };
  });
}

describe('podeSerFilho', () => {
  it('aceita pai valido ou raiz (null) e recusa auto-referencia e ciclos em qualquer profundidade', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objetivoA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const subA = criarObjetivo('subA', 'Sub A', { paiId: 'A' });
    const objetivoB = criarObjetivo('B', 'Objetivo B');
    const objetivos = [carreira, objetivoA, subA, objetivoB];

    expect(podeSerFilho(objetivos, 'B', 'carreira')).toBe(true);
    expect(podeSerFilho(objetivos, 'A', null)).toBe(true);
    expect(podeSerFilho(objetivos, 'A', 'A')).toBe(false);
    expect(podeSerFilho(objetivos, 'carreira', 'A')).toBe(false);
    expect(podeSerFilho(objetivos, 'carreira', 'subA')).toBe(false);
    expect(podeSerFilho(objetivos, 'B', 'inexistente')).toBe(false);
  });
});

describe('coletarIdsSubarvore', () => {
  it('inclui a raiz e descendentes não pausados, ignorando filhos pausados e seus descendentes', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const subA = criarObjetivo('subA', 'Sub A', { paiId: 'A' });
    const objBPausado = criarObjetivo('B', 'Objetivo B', {
      paiId: 'carreira',
      status: 'pausado',
    });
    const netoB = criarObjetivo('B1', 'Neto de B', { paiId: 'B' });
    const objCConcluido = criarObjetivo('C', 'Objetivo C', {
      paiId: 'carreira',
      status: 'concluido',
    });
    const objetivos = [
      carreira,
      objA,
      subA,
      objBPausado,
      netoB,
      objCConcluido,
    ];

    expect(Array.from(coletarIdsSubarvore('carreira', objetivos))).toEqual([
      'carreira',
      'A',
      'C',
      'subA',
    ]);
    expect(Array.from(coletarIdsSubarvore('B', objetivos))).toEqual([
      'B',
      'B1',
    ]);
    expect(Array.from(coletarIdsSubarvore('inexistente', objetivos))).toEqual(
      [],
    );
  });
});

describe('progressoAgregado', () => {
  it('calcula 40% (16 de 40) para Carreira com A (6/24) e B (10/16)', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objetivoA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const objetivoB = criarObjetivo('B', 'Objetivo B', { paiId: 'carreira' });
    const objetivos = [carreira, objetivoA, objetivoB];
    const tarefas = [...criarTarefas('A', 24, 6), ...criarTarefas('B', 16, 10)];

    expect(progressoAgregado('carreira', objetivos, tarefas)).toEqual({
      feitos: 16,
      total: 40,
      percentual: 40,
    });
    expect(progressoAgregado('A', objetivos, tarefas)).toEqual({
      feitos: 6,
      total: 24,
      percentual: 25,
    });
  });

  it('retira objetivos pausados (e seus descendentes) ou excluidos do agregado dos pais', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objetivoA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const objetivoBPausado = criarObjetivo('B', 'Objetivo B', {
      paiId: 'carreira',
      status: 'pausado',
    });
    const netoDeB = criarObjetivo('B1', 'Neto de B', { paiId: 'B' });
    const objetivos = [carreira, objetivoA, objetivoBPausado, netoDeB];
    const tarefas = [
      ...criarTarefas('A', 24, 6),
      ...criarTarefas('B', 16, 10),
      ...criarTarefas('B1', 4, 4),
    ];

    expect(progressoAgregado('carreira', objetivos, tarefas)).toEqual({
      feitos: 6,
      total: 24,
      percentual: 25,
    });

    // O proprio objetivo pausado ainda consegue exibir seu progresso proprio + descendentes nao pausados
    expect(progressoAgregado('B', objetivos, tarefas)).toEqual({
      feitos: 14,
      total: 20,
      percentual: 70,
    });

    // Excluindo B e B1, o agregado de Carreira permanece 6/24
    expect(
      progressoAgregado(
        'carreira',
        [carreira, objetivoA],
        criarTarefas('A', 24, 6),
      ),
    ).toEqual({
      feitos: 6,
      total: 24,
      percentual: 25,
    });
  });
});

describe('contribuicaoDaTarefa', () => {
  it('calcula 4,2% do objetivo A (24 tarefas) e 2,5% da meta Carreira (40 tarefas)', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objetivoA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const objetivoB = criarObjetivo('B', 'Objetivo B', { paiId: 'carreira' });
    const objetivos = [carreira, objetivoA, objetivoB];
    const tarefas = [...criarTarefas('A', 24, 6), ...criarTarefas('B', 16, 10)];

    expect(contribuicaoDaTarefa('A-t-1', objetivos, tarefas)).toEqual([
      {
        objetivoId: 'A',
        titulo: 'Objetivo A',
        percentual: 4.2,
        totalTarefas: 24,
        nivel: 0,
      },
      {
        objetivoId: 'carreira',
        titulo: 'Carreira',
        percentual: 2.5,
        totalTarefas: 40,
        nivel: 1,
      },
    ]);
  });

  it('retorna lista vazia para tarefa solta e interrompe nos ancestrais quando o objetivo esta pausado', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const objetivoAPausado = criarObjetivo('A', 'Objetivo A', {
      paiId: 'carreira',
      status: 'pausado',
    });
    const tarefaSolta: Tarefa = {
      id: 'solta-1',
      objetivoId: null,
      bloqueadaPorIds: [],
      unidade: null,
      parte: null,
      titulo: 'Solta',
      dataPlanejada: null,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    };
    const tarefas = [...criarTarefas('A', 10, 0), tarefaSolta];

    expect(
      contribuicaoDaTarefa('solta-1', [carreira, objetivoAPausado], tarefas),
    ).toEqual([]);
    expect(
      contribuicaoDaTarefa('A-t-1', [carreira, objetivoAPausado], tarefas),
    ).toEqual([
      {
        objetivoId: 'A',
        titulo: 'Objetivo A',
        percentual: 10,
        totalTarefas: 10,
        nivel: 0,
      },
    ]);
  });
});

describe('ritmoNecessario', () => {
  it('calcula 2 tarefas/dia para 12 tarefas pendentes em 6 dias ativos e arredonda para 1 casa decimal', () => {
    expect(
      ritmoNecessario({
        tarefasRestantes: 12,
        prazo: '2026-12-06',
        diasAtivos: TODOS_OS_DIAS,
        hoje: '2026-12-01',
      }),
    ).toEqual({
      tarefasRestantes: 12,
      diasAtivosRestantes: 6,
      prazoVencido: false,
      ritmo: 2,
    });

    expect(
      ritmoNecessario({
        tarefasRestantes: 10,
        prazo: '2026-12-03',
        diasAtivos: TODOS_OS_DIAS,
        hoje: '2026-12-01',
      }),
    ).toEqual({
      tarefasRestantes: 10,
      diasAtivosRestantes: 3,
      prazoVencido: false,
      ritmo: 3.3,
    });
  });

  it('trata divisao por zero quando prazo esta vencido ou nao ha dias ativos restantes', () => {
    expect(
      ritmoNecessario({
        tarefasRestantes: 5,
        prazo: '2026-11-30',
        diasAtivos: TODOS_OS_DIAS,
        hoje: '2026-12-01',
      }),
    ).toEqual({
      tarefasRestantes: 5,
      diasAtivosRestantes: 0,
      prazoVencido: true,
      ritmo: null,
    });

    expect(
      ritmoNecessario({
        tarefasRestantes: 4,
        prazo: '2026-12-02',
        diasAtivos: [0], // domingo nao cai entre terca 01/12 e quarta 02/12
        hoje: '2026-12-01',
      }),
    ).toEqual({
      tarefasRestantes: 4,
      diasAtivosRestantes: 0,
      prazoVencido: false,
      ritmo: null,
    });

    expect(
      ritmoNecessario({
        tarefasRestantes: 0,
        prazo: '2026-11-30',
        diasAtivos: TODOS_OS_DIAS,
        hoje: '2026-12-01',
      }),
    ).toEqual({
      tarefasRestantes: 0,
      diasAtivosRestantes: 0,
      prazoVencido: true,
      ritmo: 0,
    });
  });
});

describe('listarHierarquiaObjetivos e contarTarefasRestantesGlobal', () => {
  it('ordena metas e objetivos em arvore DFS com profundidade e conta tarefas restantes globais sem pausados', () => {
    const carreira = criarObjetivo('carreira', 'Carreira');
    const saude = criarObjetivo('saude', 'Saúde');
    const objA = criarObjetivo('A', 'Objetivo A', { paiId: 'carreira' });
    const subA = criarObjetivo('subA', 'Sub A', { paiId: 'A' });
    const objB = criarObjetivo('B', 'Objetivo B', {
      paiId: 'carreira',
      status: 'pausado',
    });
    const objetivos = [carreira, saude, objA, subA, objB];

    const lista = listarHierarquiaObjetivos(objetivos);
    expect(
      lista.map((item) => ({
        id: item.objetivo.id,
        profundidade: item.profundidade,
        temFilhos: item.temFilhos,
      })),
    ).toEqual([
      { id: 'carreira', profundidade: 0, temFilhos: true },
      { id: 'A', profundidade: 1, temFilhos: true },
      { id: 'subA', profundidade: 2, temFilhos: false },
      { id: 'B', profundidade: 1, temFilhos: false },
      { id: 'saude', profundidade: 0, temFilhos: false },
    ]);

    const tarefas: Tarefa[] = [
      ...criarTarefas('A', 5, 2), // 3 pendentes (ativo)
      ...criarTarefas('B', 4, 1), // 3 pendentes (pausado -> fora)
      {
        id: 'solta-1',
        objetivoId: null,
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: 'Solta',
        dataPlanejada: null,
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      }, // 1 pendente (solta)
    ];

    expect(contarTarefasRestantesGlobal(objetivos, tarefas)).toBe(4);
  });
});

describe('calcularImpactoExclusao (#87)', () => {
  it('calcula objetivos, tarefas vinculadas, tarefas adicionais e filhos soltos sem contar duas vezes', () => {
    const meta = criarObjetivo('meta-1', 'Meta');
    const objA = criarObjetivo('obj-a', 'Objetivo A', { paiId: 'meta-1' });
    const objB = criarObjetivo('obj-b', 'Objetivo B', { paiId: 'meta-1' });
    const objetivos = [meta, objA, objB];

    const tarefas: Tarefa[] = [
      ...criarTarefas('obj-a', 2, 0), // obj-a-t-1, obj-a-t-2
      ...criarTarefas('obj-b', 2, 0), // obj-b-t-1, obj-b-t-2
      {
        id: 'solta-1',
        objetivoId: null,
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: 'Solta 1',
        dataPlanejada: null,
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    // Seleciona meta-1, obj-a, uma tarefa que já é de obj-a (obj-a-t-1), uma tarefa de obj-b e a solta
    // Inclui também duplicatas e IDs inexistentes para garantir dedup e segurança
    const impacto = calcularImpactoExclusao(
      objetivos,
      tarefas,
      ['meta-1', 'obj-a', 'obj-a', 'inexistente'],
      ['obj-a-t-1', 'obj-b-t-1', 'solta-1', 'solta-1', 'nao-existe'],
    );

    expect([...impacto.objetivoIdsRemovidos].sort()).toEqual([
      'meta-1',
      'obj-a',
    ]);
    expect([...impacto.tarefaIdsVinculadas].sort()).toEqual([
      'obj-a-t-1',
      'obj-a-t-2',
    ]);
    expect([...impacto.tarefaIdsAdicionais].sort()).toEqual([
      'obj-b-t-1',
      'solta-1',
    ]);
    expect([...impacto.tarefaIdsRemovidas].sort()).toEqual([
      'obj-a-t-1',
      'obj-a-t-2',
      'obj-b-t-1',
      'solta-1',
    ]);
    // Apenas obj-b fica solto; obj-a já será removido
    expect([...impacto.filhosSoltosIds]).toEqual(['obj-b']);
  });
});
