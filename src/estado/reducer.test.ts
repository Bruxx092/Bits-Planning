import { describe, expect, it } from 'vitest';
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
