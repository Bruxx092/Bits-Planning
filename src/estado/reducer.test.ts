import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import type { EstadoApp } from '../dominio/tipos';
import { estadoReducer } from './reducer';

function criarEstadoComTarefaConcluida(
  statusObjetivo: 'ativo' | 'pausado' | 'concluido' = 'concluido',
): EstadoApp {
  return {
    versao: 1,
    objetivos: [
      {
        id: 'obj-1',
        titulo: 'Aprender TypeScript',
        nomeUnidade: 'Tarefa',
        primeiraUnidade: 1,
        ultimaUnidade: 1,
        tarefasPorUnidade: 1,
        prazo: '2026-12-05',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
        status: statusObjetivo,
        criadoEm: '2026-11-28T10:00:00.000Z',
      },
    ],
    tarefas: [
      {
        id: 'tar-1',
        objetivoId: 'obj-1',
        unidade: 1,
        parte: 1,
        titulo: 'Tarefa 1',
        dataPlanejada: '2026-11-28',
        status: 'feita',
        concluidaEm: '2026-11-28T14:00:00.000Z',
      },
    ],
    mapa: {
      posicoes: {
        'obj:obj-1': { x: 0, y: 0 },
        'tar:tar-1': { x: 320, y: 0 },
      },
    },
    configuracoes: {
      limiteDiarioTarefas: 6,
    },
  };
}

describe('estadoReducer — REABRIR_TAREFA', () => {
  it('reabre tarefa concluída, limpa concluidaEm e retorna objetivo concluído para ativo', () => {
    const inicial = criarEstadoComTarefaConcluida('concluido');

    const proximo = estadoReducer(inicial, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-1' },
    });

    expect(proximo.tarefas[0]).toMatchObject({
      id: 'tar-1',
      status: 'pendente',
      concluidaEm: null,
    });
    expect(proximo.objetivos[0].status).toBe('ativo');
  });

  it('mantém objetivo pausado ao reabrir uma tarefa concluída dele', () => {
    const inicial = criarEstadoComTarefaConcluida('pausado');

    const proximo = estadoReducer(inicial, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-1' },
    });

    expect(proximo.tarefas[0].status).toBe('pendente');
    expect(proximo.objetivos[0].status).toBe('pausado');
  });
});

describe('estadoReducer — CRIAR_OBJETIVO (T04)', () => {
  it('cria objetivo no modo por quantidade mantendo o comportamento do T02 sem campo totalTarefas', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-qtd',
        titulo: 'Estudar TypeScript',
        plano: { modo: 'quantidade', quantidadeTarefas: 3 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(proximo.objetivos[0]).toEqual({
      id: 'obj-qtd',
      titulo: 'Estudar TypeScript',
      nomeUnidade: 'Tarefa',
      primeiraUnidade: 1,
      ultimaUnidade: 3,
      tarefasPorUnidade: 1,
      prazo: '2026-11-30',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      status: 'ativo',
      criadoEm: '2026-11-28T10:00:00.000Z',
    });
    expect('totalTarefas' in proximo.objetivos[0]).toBe(false);
    expect(proximo.tarefas.map((t) => t.titulo)).toEqual([
      'Tarefa 1',
      'Tarefa 2',
      'Tarefa 3',
    ]);
  });

  it('cria objetivo no modo por intervalo de unidades com 2 tarefas por unidade', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-cap',
        titulo: 'Fundamentos de Arquitetura',
        plano: {
          modo: 'unidades',
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: 27,
          tarefasPorUnidade: 2,
        },
        prazo: '2026-12-09',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(proximo.objetivos[0]).toMatchObject({
      nomeUnidade: 'Capítulo',
      primeiraUnidade: 4,
      ultimaUnidade: 27,
      tarefasPorUnidade: 2,
    });
    expect(proximo.tarefas).toHaveLength(48);
    expect(proximo.tarefas[0].titulo).toBe('Capítulo 4 (parte 1/2)');
    expect(proximo.tarefas[1].titulo).toBe('Capítulo 4 (parte 2/2)');
    expect(proximo.tarefas[47].titulo).toBe('Capítulo 27 (parte 2/2)');
  });

  it('cria objetivo no modo livre sem tarefas iniciais e posiciona o nó no Mapa', () => {
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-livre',
        titulo: 'Carreira 2027',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
      },
    });

    expect(proximo.objetivos[0]).toMatchObject({
      id: 'obj-livre',
      titulo: 'Carreira 2027',
      nomeUnidade: null,
      primeiraUnidade: null,
      ultimaUnidade: null,
      tarefasPorUnidade: 1,
      status: 'ativo',
    });
    expect(proximo.tarefas).toEqual([]);
    expect(proximo.mapa.posicoes['obj:obj-livre']).toEqual({ x: 0, y: 0 });
  });
});

describe('estadoReducer — diasAtivos em CRIAR_OBJETIVO (T03)', () => {
  it('persiste diasAtivos normalizados e gera tarefas apenas nos dias escolhidos', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-ter-qui',
        titulo: 'Inglês Técnico',
        plano: { modo: 'quantidade', quantidadeTarefas: 10 },
        prazo: '2026-12-06',
        diasAtivos: [4, 2, 2],
        hoje: '2026-11-23',
        criadoEm: '2026-11-23T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(proximo.objetivos[0].diasAtivos).toEqual([2, 4]);
    expect(proximo.tarefas.map((t) => t.dataPlanejada)).toEqual([
      '2026-11-24',
      '2026-11-24',
      '2026-11-24',
      '2026-11-26',
      '2026-11-26',
      '2026-11-26',
      '2026-12-01',
      '2026-12-01',
      '2026-12-03',
      '2026-12-03',
    ]);
  });
});
