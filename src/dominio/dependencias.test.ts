import { describe, expect, it } from 'vitest';
import {
  encadearTarefasDoObjetivo,
  limparEncadeamentoDoObjetivo,
  limparReferenciasOrfas,
  objetivoPodeConcluirEmCascata,
  obterBloqueadoresObjetivo,
  obterBloqueadoresTarefa,
  podeBloquearObjetivo,
  podeBloquearTarefa,
  temEncadeamentoInternoNoObjetivo,
} from './dependencias';
import type { DiaDaSemana, Objetivo, Tarefa } from './tipos';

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
    prazo: '2026-12-20',
    diasAtivos: TODOS_OS_DIAS,
    status: 'ativo',
    criadoEm: '2026-12-01T10:00:00.000Z',
    ...opcoes,
  };
}

function criarTarefa(
  id: string,
  titulo: string,
  opcoes: Partial<Tarefa> = {},
): Tarefa {
  return {
    id,
    objetivoId: 'obj-1',
    bloqueadaPorIds: [],
    unidade: 1,
    parte: 1,
    titulo,
    dataPlanejada: '2026-12-08',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
    ...opcoes,
  };
}

describe('podeBloquearTarefa', () => {
  it('aceita pré-requisito válido e recusa ciclo direto (A -> A), indireto (A -> B -> C -> A) e IDs inexistentes', () => {
    const tA = criarTarefa('A', 'Tarefa A');
    const tB = criarTarefa('B', 'Tarefa B', { bloqueadaPorIds: ['A'] });
    const tC = criarTarefa('C', 'Tarefa C', { bloqueadaPorIds: ['B'] });
    const tD = criarTarefa('D', 'Tarefa D');
    const tarefas = [tA, tB, tC, tD];

    // Válidos
    expect(podeBloquearTarefa(tarefas, 'D', 'C')).toBe(true);
    expect(podeBloquearTarefa(tarefas, 'C', 'A')).toBe(true);

    // Ciclo direto (A -> A)
    expect(podeBloquearTarefa(tarefas, 'A', 'A')).toBe(false);

    // Ciclo indireto (A -> B -> C -> A)
    expect(podeBloquearTarefa(tarefas, 'A', 'B')).toBe(false);
    expect(podeBloquearTarefa(tarefas, 'A', 'C')).toBe(false);
    expect(podeBloquearTarefa(tarefas, 'B', 'C')).toBe(false);

    // IDs inexistentes
    expect(podeBloquearTarefa(tarefas, 'A', 'inexistente')).toBe(false);
    expect(podeBloquearTarefa(tarefas, 'inexistente', 'A')).toBe(false);
  });
});

describe('podeBloquearObjetivo', () => {
  it('aceita objetivos independentes ou irmãos sob a mesma meta e recusa ciclos diretos, indiretos e deadlocks hierárquicos', () => {
    const meta = criarObjetivo('meta', 'Lançar app');
    const objA = criarObjetivo('A', 'Backend', { paiId: 'meta' });
    const objB = criarObjetivo('B', 'Frontend', {
      paiId: 'meta',
      bloqueadoPorIds: ['A'],
    });
    const objC = criarObjetivo('C', 'Deploy', { bloqueadoPorIds: ['B'] });
    const objD = criarObjetivo('D', 'Marketing');
    const objetivos = [meta, objA, objB, objC, objD];

    // Irmãos e independentes válidos
    expect(podeBloquearObjetivo(objetivos, 'D', 'meta')).toBe(true);
    expect(podeBloquearObjetivo(objetivos, 'B', 'A')).toBe(true);
    expect(podeBloquearObjetivo(objetivos, 'C', 'A')).toBe(true);

    // Ciclo direto e indireto
    expect(podeBloquearObjetivo(objetivos, 'A', 'A')).toBe(false);
    expect(podeBloquearObjetivo(objetivos, 'A', 'B')).toBe(false);
    expect(podeBloquearObjetivo(objetivos, 'A', 'C')).toBe(false);

    // Deadlocks hierárquicos (pai/filho e transitivo via meta)
    expect(podeBloquearObjetivo(objetivos, 'meta', 'A')).toBe(false);
    expect(podeBloquearObjetivo(objetivos, 'A', 'meta')).toBe(false);
    expect(podeBloquearObjetivo(objetivos, 'meta', 'C')).toBe(false);

    // IDs inexistentes
    expect(podeBloquearObjetivo(objetivos, 'D', 'inexistente')).toBe(false);
    expect(podeBloquearObjetivo(objetivos, 'inexistente', 'D')).toBe(false);
  });
});

describe('obterBloqueadoresObjetivo e obterBloqueadoresTarefa', () => {
  it('bloqueia tarefa por pré-requisito pendente e destrava automaticamente ao concluir o pré-requisito', () => {
    const obj = criarObjetivo('obj-1', 'Projeto');
    const tA = criarTarefa('A', 'Definir API', { status: 'pendente' });
    const tB = criarTarefa('B', 'Integrar tela', {
      status: 'pendente',
      bloqueadaPorIds: ['A'],
    });

    expect(obterBloqueadoresTarefa('B', [obj], [tA, tB])).toEqual([
      {
        tipo: 'tarefa',
        id: 'A',
        titulo: 'Definir API',
        origem: 'direto',
      },
    ]);

    const tAFeita: Tarefa = {
      ...tA,
      status: 'feita',
      concluidaEm: '2026-12-08T10:00:00.000Z',
    };
    expect(obterBloqueadoresTarefa('B', [obj], [tAFeita, tB])).toEqual([]);
  });

  it('desambigua o título do bloqueador com o nome do objetivo ou Solta quando há tarefas com o mesmo título', () => {
    const objL = criarObjetivo('obj-l', 'L');
    const objTeste6 = criarObjetivo('obj-t6', 'Teste 6');
    const tarefa9DeL = criarTarefa('t-l-9', 'Tarefa 9', {
      objetivoId: 'obj-l',
      status: 'feita',
    });
    const tarefa9DeTeste6 = criarTarefa('t-t6-9', 'Tarefa 9', {
      objetivoId: 'obj-t6',
      status: 'pendente',
    });
    const tarefaSoltaHom = criarTarefa('t-solta-1', 'Revisar', {
      objetivoId: null,
      status: 'pendente',
    });
    const tarefaObjHom = criarTarefa('t-obj-1', 'Revisar', {
      objetivoId: 'obj-l',
      status: 'feita',
    });
    const tarefa10 = criarTarefa('t-10', 'Tarefa 10', {
      objetivoId: null,
      bloqueadaPorIds: ['t-t6-9', 't-solta-1'],
    });

    const bloqueadores = obterBloqueadoresTarefa(
      't-10',
      [objL, objTeste6],
      [tarefa9DeL, tarefa9DeTeste6, tarefaSoltaHom, tarefaObjHom, tarefa10],
    );

    expect(bloqueadores).toEqual([
      {
        tipo: 'tarefa',
        id: 't-t6-9',
        titulo: 'Tarefa 9 (Teste 6)',
        origem: 'direto',
        origemTitulo: 'Teste 6',
      },
      {
        tipo: 'tarefa',
        id: 't-solta-1',
        titulo: 'Revisar (Solta)',
        origem: 'direto',
        origemTitulo: 'Solta',
      },
    ]);
  });

  it('bloqueia objetivo e suas tarefas quando objetivo pré-requisito (direto ou de meta ancestral) não está concluído', () => {
    const objA = criarObjetivo('A', 'Fundamentos', { status: 'ativo' });
    const metaM = criarObjetivo('M', 'Fase 2', {
      status: 'ativo',
      bloqueadoPorIds: ['A'],
    });
    const objB = criarObjetivo('B', 'Módulo prático', {
      paiId: 'M',
      status: 'ativo',
    });
    const objC = criarObjetivo('C', 'Entrega final', {
      status: 'ativo',
      bloqueadoPorIds: ['A'],
    });
    const tarefaDeB = criarTarefa('t-b1', 'Implementar módulo', {
      objetivoId: 'B',
    });
    const tarefaDeC = criarTarefa('t-c1', 'Publicar', {
      objetivoId: 'C',
    });

    const objetivos = [objA, metaM, objB, objC];
    const tarefas = [tarefaDeB, tarefaDeC];

    expect(obterBloqueadoresObjetivo('C', objetivos)).toEqual([
      {
        tipo: 'objetivo',
        id: 'A',
        titulo: 'Fundamentos',
        origem: 'direto',
      },
    ]);

    expect(obterBloqueadoresObjetivo('B', objetivos)).toEqual([
      {
        tipo: 'objetivo',
        id: 'A',
        titulo: 'Fundamentos',
        origem: 'ancestral',
        ancestralTitulo: 'Fase 2',
      },
    ]);

    expect(obterBloqueadoresTarefa('t-c1', objetivos, tarefas)).toEqual([
      {
        tipo: 'objetivo',
        id: 'A',
        titulo: 'Fundamentos',
        origem: 'objetivo',
        origemTitulo: 'Entrega final',
      },
    ]);

    expect(obterBloqueadoresTarefa('t-b1', objetivos, tarefas)).toEqual([
      {
        tipo: 'objetivo',
        id: 'A',
        titulo: 'Fundamentos',
        origem: 'ancestral',
        origemTitulo: 'Fase 2',
      },
    ]);

    // Concluir objetivo A destrava tudo automaticamente
    const objetivosComAConcluido = objetivos.map((o) =>
      o.id === 'A' ? { ...o, status: 'concluido' as const } : o,
    );
    expect(obterBloqueadoresObjetivo('C', objetivosComAConcluido)).toEqual([]);
    expect(obterBloqueadoresObjetivo('B', objetivosComAConcluido)).toEqual([]);
    expect(
      obterBloqueadoresTarefa('t-c1', objetivosComAConcluido, tarefas),
    ).toEqual([]);
    expect(
      obterBloqueadoresTarefa('t-b1', objetivosComAConcluido, tarefas),
    ).toEqual([]);
  });
});

describe('encadearTarefasDoObjetivo e limparEncadeamentoDoObjetivo', () => {
  it('encadeia [T1, T2, T3] em sequência (T2 <- [T1], T3 <- [T2]) preservando bloqueios externos e permite limpar o encadeamento', () => {
    const tExterna = criarTarefa('ext', 'Externa', { objetivoId: 'obj-2' });
    const t1 = criarTarefa('T1', 'Passo 1', { objetivoId: 'obj-1' });
    const t2 = criarTarefa('T2', 'Passo 2', {
      objetivoId: 'obj-1',
      bloqueadaPorIds: ['ext'],
    });
    const t3 = criarTarefa('T3', 'Passo 3', { objetivoId: 'obj-1' });

    const encadeadas = encadearTarefasDoObjetivo('obj-1', [
      tExterna,
      t1,
      t2,
      t3,
    ]);

    expect(encadeadas.find((t) => t.id === 'T1')?.bloqueadaPorIds).toEqual([]);
    expect(encadeadas.find((t) => t.id === 'T2')?.bloqueadaPorIds).toEqual([
      'ext',
      'T1',
    ]);
    expect(encadeadas.find((t) => t.id === 'T3')?.bloqueadaPorIds).toEqual([
      'T2',
    ]);
    expect(encadeadas.find((t) => t.id === 'ext')?.bloqueadaPorIds).toEqual([]);
    expect(temEncadeamentoInternoNoObjetivo('obj-1', encadeadas)).toBe(true);

    const limpas = limparEncadeamentoDoObjetivo('obj-1', encadeadas);
    expect(limpas.find((t) => t.id === 'T1')?.bloqueadaPorIds).toEqual([]);
    expect(limpas.find((t) => t.id === 'T2')?.bloqueadaPorIds).toEqual(['ext']);
    expect(limpas.find((t) => t.id === 'T3')?.bloqueadaPorIds).toEqual([]);
    expect(temEncadeamentoInternoNoObjetivo('obj-1', limpas)).toBe(false);
  });

  it('evita criar ciclo ao encadear quando há dependência externa reversa (T1 depende de ext que depende de T2)', () => {
    const t1 = criarTarefa('T1', 'Passo 1', {
      objetivoId: 'obj-1',
      bloqueadaPorIds: ['ext'],
    });
    const t2 = criarTarefa('T2', 'Passo 2', { objetivoId: 'obj-1' });
    const tExterna = criarTarefa('ext', 'Externa', {
      objetivoId: 'obj-2',
      bloqueadaPorIds: ['T2'],
    });

    const encadeadas = encadearTarefasDoObjetivo('obj-1', [t1, t2, tExterna]);
    // T2 não pode depender de T1 pois T1 -> ext -> T2 fecharia ciclo
    expect(encadeadas.find((t) => t.id === 'T2')?.bloqueadaPorIds).toEqual([]);
  });
});

describe('limparReferenciasOrfas e objetivoPodeConcluirEmCascata', () => {
  it('remove IDs de pré-requisitos órfãos após exclusão de tarefas ou objetivos', () => {
    const objA = criarObjetivo('A', 'Obj A', {
      bloqueadoPorIds: ['inexistente-obj', 'A'],
    });
    const objB = criarObjetivo('B', 'Obj B', {
      bloqueadoPorIds: ['A', 'removido'],
    });
    const t1 = criarTarefa('t1', 'T1', {
      objetivoId: 'A',
      bloqueadaPorIds: ['t-apagada', 't1'],
    });
    const t2 = criarTarefa('t2', 'T2', {
      objetivoId: 'A',
      bloqueadaPorIds: ['t1', 'outra-apagada'],
    });

    const limpo = limparReferenciasOrfas([objA, objB], [t1, t2]);
    expect(limpo.objetivos.find((o) => o.id === 'A')?.bloqueadoPorIds).toEqual(
      [],
    );
    expect(limpo.objetivos.find((o) => o.id === 'B')?.bloqueadoPorIds).toEqual([
      'A',
    ]);
    expect(limpo.tarefas.find((t) => t.id === 't1')?.bloqueadaPorIds).toEqual(
      [],
    );
    expect(limpo.tarefas.find((t) => t.id === 't2')?.bloqueadaPorIds).toEqual([
      't1',
    ]);
  });

  it('permite concluir objetivo em cascata com encadeamento interno, mas recusa quando há bloqueador externo pendente', () => {
    const objExt = criarObjetivo('ext', 'Base', { status: 'ativo' });
    const objA = criarObjetivo('A', 'Curso', { status: 'ativo' });
    const tExt = criarTarefa('t-ext', 'Tarefa externa', {
      objetivoId: 'ext',
      status: 'pendente',
    });
    const t1 = criarTarefa('t1', 'Aula 1', { objetivoId: 'A' });
    const t2 = criarTarefa('t2', 'Aula 2', {
      objetivoId: 'A',
      bloqueadaPorIds: ['t1'],
    });

    // Encadeamento apenas interno: pode concluir objetivo em cascata
    expect(objetivoPodeConcluirEmCascata('A', [objExt, objA], [tExt, t1, t2])).toBe(
      true,
    );

    // Tarefa interna bloqueada por tarefa externa pendente: recusa
    const t2ComExt = { ...t2, bloqueadaPorIds: ['t1', 't-ext'] };
    expect(
      objetivoPodeConcluirEmCascata('A', [objExt, objA], [tExt, t1, t2ComExt]),
    ).toBe(false);

    // Objetivo bloqueado por objetivo externo ativo: recusa
    const objABloqueado = { ...objA, bloqueadoPorIds: ['ext'] };
    expect(
      objetivoPodeConcluirEmCascata('A', [objExt, objABloqueado], [tExt, t1, t2]),
    ).toBe(false);
  });
});
