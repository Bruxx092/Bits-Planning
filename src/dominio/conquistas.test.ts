import { describe, expect, it } from 'vitest';
import type { Conquista, Objetivo, Tarefa } from './tipos';
import {
  contarTarefasConcluidas,
  detectarNovasConquistas,
  marcosAtingidos,
  resolverModoAnimacao,
  resumoDaConquista,
  resumoDaConquistaDoObjetivo,
} from './conquistas';

function criarObjetivo(
  id: string,
  titulo: string,
  extras: Partial<Objetivo> = {},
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
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-11-24T12:00:00.000Z',
    ...extras,
  };
}

function criarTarefaFeita(
  id: string,
  concluidaEm: string,
  objetivoId: string | null = 'obj-1',
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada: null,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'feita',
    concluidaEm,
  };
}

function criarTarefaPendente(
  id: string,
  objetivoId: string | null = 'obj-1',
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada: '2026-12-02',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
  };
}

describe('marcosAtingidos', () => {
  it('identifica os marcos cruzados nos exemplos de resposta conhecida', () => {
    expect(marcosAtingidos(20, 30)).toEqual([25]);
    expect(marcosAtingidos(45, 80)).toEqual([50, 75]);
    expect(marcosAtingidos(95, 100)).toEqual([100]);
    expect(marcosAtingidos(30, 30)).toEqual([]);
  });

  it('não dispara marcos quando o progresso recua e captura saltos grandes', () => {
    expect(marcosAtingidos(80, 60)).toEqual([]);
    expect(marcosAtingidos(25, 49)).toEqual([]);
    expect(marcosAtingidos(0, 100)).toEqual([25, 50, 75, 100]);
  });
});

describe('resumoDaConquista', () => {
  it('calcula tarefas, dias distintos e ritmoMedio para 24 tarefas em 12 datas diferentes', () => {
    const tarefas: Tarefa[] = [];
    for (let dia = 1; dia <= 12; dia += 1) {
      const diaTexto = String(dia).padStart(2, '0');
      tarefas.push(
        criarTarefaFeita(`t-${dia}-a`, `2026-11-${diaTexto}T14:00:00`),
        criarTarefaFeita(`t-${dia}-b`, `2026-11-${diaTexto}T16:30:00`),
      );
    }

    expect(resumoDaConquista(tarefas)).toEqual({
      tarefas: 24,
      dias: 12,
      ritmoMedio: 2,
    });
  });

  it('ignora tarefas pendentes, arredonda ritmoMedio para 1 casa decimal e trata lista vazia', () => {
    const tarefas: Tarefa[] = [
      criarTarefaFeita('t-1', '2026-11-24T10:00:00'),
      criarTarefaFeita('t-2', '2026-11-24T11:00:00'),
      criarTarefaFeita('t-3', '2026-11-25T10:00:00'),
      {
        id: 't-pendente',
        objetivoId: 'obj-1',
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: 'Pendente',
        dataPlanejada: '2026-11-26',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ];

    expect(resumoDaConquista(tarefas)).toEqual({
      tarefas: 3,
      dias: 2,
      ritmoMedio: 1.5,
    });
    expect(resumoDaConquista([])).toEqual({
      tarefas: 0,
      dias: 0,
      ritmoMedio: 0,
    });
  });
});

describe('detectarNovasConquistas', () => {
  it('dispara conquistas tanto para o objetivo filho quanto para a meta pai quando ambos fecham 100%', () => {
    const meta = criarObjetivo('meta-carreira', 'Carreira');
    const filhoA = criarObjetivo('obj-a', 'Arquitetura', {
      paiId: 'meta-carreira',
    });
    const filhoB = criarObjetivo('obj-b', 'Portfolio', {
      paiId: 'meta-carreira',
      status: 'concluido',
    });
    const objetivos = [meta, filhoA, filhoB];

    // 9 de 10 tarefas feitas (90% em Carreira e 80% em filhoA: 4 de 5)
    const tarefasAntes: Tarefa[] = [
      ...Array.from({ length: 5 }, (_, i) =>
        criarTarefaFeita(`tb-${i}`, '2026-12-01T10:00:00', 'obj-b'),
      ),
      ...Array.from({ length: 4 }, (_, i) =>
        criarTarefaFeita(`ta-${i}`, '2026-12-01T11:00:00', 'obj-a'),
      ),
      criarTarefaPendente('ta-ultima', 'obj-a'),
    ];
    const tarefasDepois: Tarefa[] = tarefasAntes.map((tarefa) =>
      tarefa.id === 'ta-ultima'
        ? { ...tarefa, status: 'feita', concluidaEm: '2026-12-02T14:00:00' }
        : tarefa,
    );

    let seq = 0;
    const novas = detectarNovasConquistas({
      objetivosAntes: objetivos,
      tarefasAntes,
      objetivosDepois: objetivos,
      tarefasDepois,
      conquistasExistentes: [],
      hoje: '2026-12-02',
      criarId: () => `conq-${++seq}`,
    });

    expect(novas).toEqual([
      {
        id: 'conq-1',
        tipo: 'objetivo',
        objetivoId: 'obj-a',
        marco: 100,
        em: '2026-12-02',
        reflexao: null,
      },
      {
        id: 'conq-2',
        tipo: 'objetivo',
        objetivoId: 'meta-carreira',
        marco: 100,
        em: '2026-12-02',
        reflexao: null,
      },
    ]);
  });

  it('registra marco intermediário e não repete conquistas já gravadas', () => {
    const obj = criarObjetivo('obj-1', 'Livro');
    const tarefasAntes: Tarefa[] = [
      criarTarefaPendente('t-1', 'obj-1'),
      criarTarefaPendente('t-2', 'obj-1'),
      criarTarefaPendente('t-3', 'obj-1'),
      criarTarefaPendente('t-4', 'obj-1'),
    ];
    const tarefasDepois: Tarefa[] = tarefasAntes.map((t) =>
      t.id === 't-1'
        ? { ...t, status: 'feita', concluidaEm: '2026-12-02T10:00:00' }
        : t,
    );

    const primeira = detectarNovasConquistas({
      objetivosAntes: [obj],
      tarefasAntes,
      objetivosDepois: [obj],
      tarefasDepois,
      conquistasExistentes: [],
      hoje: '2026-12-02',
      criarId: () => 'conq-25',
    });

    expect(primeira).toEqual([
      {
        id: 'conq-25',
        tipo: 'marco',
        objetivoId: 'obj-1',
        marco: 25,
        em: '2026-12-02',
        reflexao: null,
      },
    ]);

    const existentes: Conquista[] = [...primeira];
    const repetida = detectarNovasConquistas({
      objetivosAntes: [obj],
      tarefasAntes,
      objetivosDepois: [obj],
      tarefasDepois,
      conquistasExistentes: existentes,
      hoje: '2026-12-02',
      criarId: () => 'conq-dup',
    });

    expect(repetida).toEqual([]);
  });

  it('registra apenas a conquista de 100% quando um objetivo salta de 0% para 100% ou é concluído manualmente', () => {
    const objUnico = criarObjetivo('obj-unico', 'Entrega rápida');
    const livre = criarObjetivo('obj-livre', 'Meta manual');

    const tarefasAntes = [criarTarefaPendente('t-1', 'obj-unico')];
    const tarefasDepois = [
      criarTarefaFeita('t-1', '2026-12-02T10:00:00', 'obj-unico'),
    ];

    let seq = 0;
    const novas = detectarNovasConquistas({
      objetivosAntes: [objUnico, livre],
      tarefasAntes,
      objetivosDepois: [
        { ...objUnico, status: 'concluido' },
        { ...livre, status: 'concluido' },
      ],
      tarefasDepois,
      conquistasExistentes: [],
      hoje: '2026-12-02',
      criarId: () => `c-${++seq}`,
    });

    expect(novas.map((c) => ({ objetivoId: c.objetivoId, tipo: c.tipo, marco: c.marco }))).toEqual([
      { objetivoId: 'obj-unico', tipo: 'objetivo', marco: 100 },
      { objetivoId: 'obj-livre', tipo: 'objetivo', marco: 100 },
    ]);
  });
});

describe('resumoDaConquistaDoObjetivo, contarTarefasConcluidas e resolverModoAnimacao', () => {
  it('resume a subárvore de uma meta pai e conta total acumulado de tarefas concluídas', () => {
    const meta = criarObjetivo('meta-1', 'Carreira');
    const filho = criarObjetivo('obj-1', 'Livro', { paiId: 'meta-1' });
    const tarefas: Tarefa[] = [
      criarTarefaFeita('t-1', '2026-12-01T10:00:00', 'obj-1'),
      criarTarefaFeita('t-2', '2026-12-02T10:00:00', 'obj-1'),
      criarTarefaFeita('t-solta', '2026-12-02T11:00:00', null),
      criarTarefaPendente('t-pendente', 'obj-1'),
    ];

    expect(resumoDaConquistaDoObjetivo('meta-1', [meta, filho], tarefas)).toEqual({
      tarefas: 2,
      dias: 2,
      ritmoMedio: 1,
    });
    expect(contarTarefasConcluidas(tarefas)).toBe(3);
  });

  it('respeita preferência de animações e prefers-reduced-motion', () => {
    expect(resolverModoAnimacao('normal', false)).toBe('normal');
    expect(resolverModoAnimacao('normal', true)).toBe('reduzida');
    expect(resolverModoAnimacao('reduzida', false)).toBe('reduzida');
    expect(resolverModoAnimacao('desligada', false)).toBe('desligada');
    expect(resolverModoAnimacao('desligada', true)).toBe('desligada');
  });
});
